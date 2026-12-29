'use strict';

// The newsletter's server side: sign up, confirm, change choices, unsubscribe.
//
// Two ways in:
//  - the newsletter (Weekly or Monthly, plus special announcements): saved as Pending,
//    and nothing is sent until the person clicks the link in the confirmation email;
//  - NAACUS 2027 conference updates ("Keep me posted"): active at once, with a welcome email.
// The answer never says whether an address was already on the list.
//
// Every handler takes { store, send, now, siteUrl, log } and returns { status, body }.

const crypto = require('crypto');
const { findDiocese, stateFor, regionFor, STATE_CODES, DEFAULT_REGIONS } = require('../outreach/core');

const REGION_CHOICES = Object.keys(DEFAULT_REGIONS);
const { openSomewhere, loadOutreach } = require('../outreach/handlers');
const { FREQUENCIES, LANGUAGES } = require('./schema');

const CONFIRM_DAYS = 7;
const RESEND_AFTER_MS = 2 * 60 * 1000;
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
const SIGNUP_FREQUENCIES = FREQUENCIES.filter((f) => f !== 'None');

const newToken = () => crypto.randomBytes(24).toString('base64url');
const hashKey = (key) => crypto.createHash('sha256').update(key).digest('base64url');
const PROFILE_KEY_MINUTES = 60;
// SharePoint's answer when a filter names a column the list doesn't have yet.
const isMissingColumn = (error) => error?.status === 400
  && /ProfileKey|not recognized|does not exist|cannot be found/i.test(`${error.message || ''} ${error.detail || ''}`);
const PROFILE_KEY_RE = /^[A-Za-z0-9_-]{32}$/;

// Campaign source sent with a conference sign-up: short plain values only, no personal data.
const CHANNELS = ['Google Ads', 'Facebook', 'Instagram', 'YouTube', 'WhatsApp', 'Email', 'Parish', 'Search', 'Referral', 'Direct'];
const cleanUtm = (value) => (typeof value === 'string'
  ? value.replace(/[^\p{L}\p{N} ._+\-/:]/gu, '').trim().slice(0, 100)
  : '');
function cleanAttribution(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {
    utmSource: cleanUtm(raw.utmSource),
    utmMedium: cleanUtm(raw.utmMedium),
    utmCampaign: cleanUtm(raw.utmCampaign),
    utmContent: cleanUtm(raw.utmContent),
    utmTerm: cleanUtm(raw.utmTerm),
    channel: CHANNELS.includes(raw.channel) ? raw.channel : '',
    adClick: raw.adClick === true,
  };
  return Object.values(out).some(Boolean) ? out : null;
}

const cleanText = (value, max) => (typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max)
  : '');
const iso = (date) => date.toISOString();

function cleanEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

const cleanName = (value) => (typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 80)
  : '');
const cleanLanguage = (value) => (LANGUAGES.includes(value) ? value : 'en');
const cleanSource = (value) => (typeof value === 'string' && /^[a-z0-9-]{1,40}$/.test(value) ? value : 'website');
const cleanToken = (value) => (typeof value === 'string' && TOKEN_RE.test(value) ? value : null);

/** What the browser may see of a subscriber: never the token or row id. */
const preferencesOf = (sub) => ({
  email: sub.email,
  firstName: sub.firstName || '',
  language: cleanLanguage(sub.language),
  frequency: FREQUENCIES.includes(sub.frequency) ? sub.frequency : 'None',
  announcements: Boolean(sub.announcements),
  conference2027: Boolean(sub.conference2027),
  status: sub.status,
});

const CHECK_EMAIL = { status: 202, body: { status: 'check_email' } };
const bad = (code) => ({ status: 400, body: { code } });
const NOT_FOUND = { status: 404, body: { code: 'not_found' } };

const recentlySent = (sub, now) => sub.confirmSentAt && now() - new Date(sub.confirmSentAt).getTime() < RESEND_AFTER_MS;

/** Sends a confirmation or manage-link email, at most once every 2 minutes per address. */
async function sendLink(kind, sub, { store, send, now }) {
  if (recentlySent(sub, now)) return;
  await send(kind, sub);
  await store.update(sub.id, { confirmSentAt: iso(new Date(now())) });
}

async function subscribeNewsletter(body, email, deps) {
  // The committee's outreach switch (Program availability) can close sign-ups everywhere.
  if (!(await openSomewhere({ store: deps.outreachStore || deps.outreach, program: 'newsletter', log: deps.log }))) {
    return { status: 409, body: { code: 'not_open' } };
  }
  const { store, now } = deps;
  const frequency = SIGNUP_FREQUENCIES.includes(body.frequency) ? body.frequency : null;
  if (!frequency) return bad('invalid_frequency');
  const choices = {
    firstName: cleanName(body.firstName),
    language: cleanLanguage(body.language),
    frequency,
    announcements: body.announcements !== false,
  };
  const at = iso(new Date(now()));
  const existing = await store.findByEmail(email);

  if (!existing) {
    const sub = await store.create({
      email, ...choices, conference2027: false, status: 'Pending', token: newToken(),
      source: cleanSource(body.source), subscribedAt: at,
    });
    await sendLink('confirm', sub, deps);
    return CHECK_EMAIL;
  }
  if (existing.status === 'Active') {
    // Someone else may be typing this address: change nothing, send its owner the manage link.
    await sendLink('manage', existing, deps);
    return CHECK_EMAIL;
  }
  // Pending (not confirmed yet) or Unsubscribed: take the new choices, confirm again.
  const changes = { ...choices, status: 'Pending', subscribedAt: at, source: cleanSource(body.source) };
  // Coming back from Unsubscribed: conference news stays off until they ask for it again.
  if (existing.status === 'Unsubscribed') Object.assign(changes, { conference2027: false, unsubscribedAt: null });
  await store.update(existing.id, changes);
  await sendLink('confirm', { ...existing, ...changes }, deps);
  return CHECK_EMAIL;
}

/**
 * Best effort, after the sign-up is saved: the campaign source, and for a new row the hashed key
 * of the optional details step. A list without these columns yet keeps the sign-up working.
 */
async function saveExtras(sub, changes, { store, log = () => {} }) {
  if (!Object.keys(changes).length) return;
  try {
    await store.update(sub.id, changes);
  } catch (error) {
    log(`newsletter: extra details for a conference sign-up not saved: ${error.message}`);
  }
}

// Every successful answer carries a key for the optional step, so it looks the same whether the
// address was new or already on the list; only a key given to a new row can save anything.
const subscribed = (profileKey) => ({ status: 200, body: { status: 'subscribed', profileKey } });

async function subscribeConference(body, email, deps) {
  const { store, send, now } = deps;
  const at = iso(new Date(now()));
  const existing = await store.findByEmail(email);
  const attribution = cleanAttribution(body.attribution);
  const profileKey = newToken();
  let sub;
  if (!existing) {
    sub = await store.create({
      email, firstName: cleanName(body.firstName), language: cleanLanguage(body.language),
      frequency: 'None', announcements: false, conference2027: true, status: 'Active',
      token: newToken(), source: cleanSource(body.source || 'conference'), subscribedAt: at, confirmedAt: at,
    });
    await saveExtras(sub, {
      ...(attribution || {}),
      profileKey: hashKey(profileKey),
      profileKeyExpires: iso(new Date(now() + PROFILE_KEY_MINUTES * 60 * 1000)),
    }, deps);
  } else if (existing.status === 'Unsubscribed') {
    // Asked again for conference news only: nothing else comes back on.
    const changes = { frequency: 'None', announcements: false, conference2027: true, status: 'Active', subscribedAt: at, unsubscribedAt: null };
    await store.update(existing.id, changes);
    sub = { ...existing, ...changes };
  } else if (!existing.conference2027) {
    await store.update(existing.id, { conference2027: true });
    sub = { ...existing, conference2027: true };
  } else {
    return subscribed(profileKey);
  }
  // Coming back to conference news: where they came from this time (no details step: the row
  // was already someone's, so a stranger typing the address can't change its name or parish).
  if (existing && attribution) await saveExtras(sub, attribution, deps);
  await send('welcome', sub);
  return subscribed(profileKey);
}

/**
 * POST /api/newsletter/profile: the optional "Help us plan" step after a conference sign-up.
 * The answer is the same whatever the key, so it never tells whether an address was new.
 */
async function saveProfile({ body, store, now, outreachStore, log = () => {} }) {
  const SAVED = { status: 200, body: { status: 'saved' } };
  if (!body || typeof body !== 'object') return bad('invalid_body');
  if (typeof body.website === 'string' && body.website.trim()) return SAVED;
  const key = typeof body.profileKey === 'string' && PROFILE_KEY_RE.test(body.profileKey) ? body.profileKey : null;
  if (!key) return bad('invalid_key');
  // The diocese must be one from the official list (optional here); it sets the state.
  const givenDiocese = cleanText(body.diocese, 160);
  const entry = givenDiocese ? findDiocese(givenDiocese) : null;
  if (givenDiocese && !entry) return bad('invalid_diocese');
  const typed = typeof body.state === 'string' ? body.state.toUpperCase() : '';
  const state = entry ? stateFor(entry, typed) : (STATE_CODES.has(typed) ? typed : '');
  const changes = {
    firstName: cleanName(body.firstName),
    lastName: cleanName(body.lastName),
    state,
    diocese: entry ? entry.name : '',
    parish: cleanText(body.parish, 120),
  };
  // The outreach region (the committee's Regions list), so sign-ups count in Outreach insights.
  // 'None' only for a known place outside the four regions (outside the U.S., a territory); an
  // eparchy or the military archdiocese without a state is unknown, so Region stays empty.
  // The column's choices are the four default names: any other name is left out, not rejected.
  if (entry || state) {
    const { regions } = await loadOutreach(outreachStore, now(), log);
    const region = regionFor({ diocese: entry, state }, regions);
    if (region && REGION_CHOICES.includes(region)) changes.region = region;
    else if (region) log(`newsletter: region "${region}" is not a Region column choice; left empty`);
    else if (entry?.kind === 'outside' || state) changes.region = 'None';
  }
  if (LANGUAGES.includes(body.language)) changes.language = body.language;
  // Only what was filled in is written; empty fields leave the row as it is.
  Object.keys(changes).forEach((k) => { if (!changes[k]) delete changes[k]; });
  let sub = null;
  try {
    sub = await store.findByProfileKey(hashKey(key));
  } catch (error) {
    // Before the list has the new columns, the step quietly saves nothing; any other failure
    // (an outage, throttling) is reported so the visitor can try again.
    if (!isMissingColumn(error)) throw error;
    log(`newsletter: details step skipped, list columns missing: ${error.message}`);
    return SAVED;
  }
  if (!sub || !sub.profileKeyExpires || new Date(sub.profileKeyExpires).getTime() < now()) return SAVED;
  // One use: the key is cleared with the save, and only if the row is unchanged since it was read,
  // so two requests with the same key can't both save.
  try {
    await store.update(sub.id, { ...changes, profileKey: '', profileKeyExpires: null }, sub.etag);
  } catch (error) {
    if (!error.conflict) throw error;
  }
  return SAVED;
}

async function subscribe({ body, ...deps }) {
  if (!body || typeof body !== 'object') return bad('invalid_body');
  // A field people never see: filled in only by bots. Look like it worked, save nothing.
  if (typeof body.website === 'string' && body.website.trim()) {
    return body.topic === 'conference2027' ? subscribed(newToken()) : CHECK_EMAIL;
  }
  const email = cleanEmail(body.email);
  if (!email) return bad('invalid_email');
  if (body.topic === 'conference2027') return subscribeConference(body, email, deps);
  return subscribeNewsletter(body, email, deps);
}

async function confirm({ body, store, now }) {
  const token = cleanToken(body?.token);
  if (!token) return NOT_FOUND;
  const sub = await store.findByToken(token);
  if (!sub || sub.status === 'Unsubscribed') return NOT_FOUND;
  if (sub.status === 'Pending') {
    const sentAt = new Date(sub.confirmSentAt || sub.subscribedAt || 0).getTime();
    if (now() - sentAt > CONFIRM_DAYS * 24 * 60 * 60 * 1000) return { status: 410, body: { code: 'expired' } };
    const changes = { status: 'Active', confirmedAt: iso(new Date(now())) };
    await store.update(sub.id, changes);
    Object.assign(sub, changes);
  }
  return { status: 200, body: { status: 'confirmed', preferences: preferencesOf(sub) } };
}

async function getPreferences({ token: raw, store }) {
  const token = cleanToken(raw);
  const sub = token ? await store.findByToken(token) : null;
  return sub ? { status: 200, body: { preferences: preferencesOf(sub) } } : NOT_FOUND;
}

async function savePreferences({ body, store, now }) {
  const token = cleanToken(body?.token);
  const sub = token ? await store.findByToken(token) : null;
  if (!sub) return NOT_FOUND;
  if (!FREQUENCIES.includes(body.frequency)) return bad('invalid_frequency');
  const changes = {
    frequency: body.frequency,
    announcements: Boolean(body.announcements),
    conference2027: Boolean(body.conference2027),
    language: cleanLanguage(body.language),
    firstName: cleanName(body.firstName),
  };
  // The link came by email, so saving from it proves the address: a Pending or Unsubscribed
  // row becomes Active, unless nothing at all is left to send.
  const wantsSomething = changes.frequency !== 'None' || changes.announcements || changes.conference2027;
  if (sub.status !== 'Active' && wantsSomething) {
    changes.status = 'Active';
    changes.confirmedAt = sub.confirmedAt || iso(new Date(now()));
    changes.unsubscribedAt = null;
  }
  await store.update(sub.id, changes);
  return { status: 200, body: { status: 'saved', preferences: preferencesOf({ ...sub, ...changes }) } };
}

async function unsubscribe({ body, store, now }) {
  const token = cleanToken(body?.token);
  const sub = token ? await store.findByToken(token) : null;
  if (!sub) return NOT_FOUND;
  // Choices are kept, so "Subscribe again" can bring them back in one click.
  if (sub.status !== 'Unsubscribed') {
    await store.update(sub.id, { status: 'Unsubscribed', unsubscribedAt: iso(new Date(now())) });
  }
  return { status: 200, body: { status: 'unsubscribed' } };
}

async function resubscribe({ body, store, now }) {
  const token = cleanToken(body?.token);
  const sub = token ? await store.findByToken(token) : null;
  if (!sub) return NOT_FOUND;
  const changes = { status: 'Active', unsubscribedAt: null, confirmedAt: sub.confirmedAt || iso(new Date(now())) };
  await store.update(sub.id, changes);
  return { status: 200, body: { status: 'saved', preferences: preferencesOf({ ...sub, ...changes }) } };
}

/** "Send a new link": a fresh confirmation for Pending, the manage link otherwise. */
async function resend({ body, ...deps }) {
  const email = cleanEmail(body?.email);
  if (!email) return bad('invalid_email');
  const sub = await deps.store.findByEmail(email);
  if (sub && sub.status !== 'Unsubscribed') await sendLink(sub.status === 'Pending' ? 'confirm' : 'manage', sub, deps);
  return CHECK_EMAIL;
}

module.exports = {
  subscribe, saveProfile, confirm, getPreferences, savePreferences, unsubscribe, resubscribe, resend,
  cleanEmail, cleanAttribution, CHANNELS, preferencesOf, CONFIRM_DAYS,
};
