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
const { FREQUENCIES, LANGUAGES } = require('./schema');

const CONFIRM_DAYS = 7;
const RESEND_AFTER_MS = 2 * 60 * 1000;
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
const SIGNUP_FREQUENCIES = FREQUENCIES.filter((f) => f !== 'None');

const newToken = () => crypto.randomBytes(24).toString('base64url');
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

async function subscribeConference(body, email, deps) {
  const { store, send, now } = deps;
  const at = iso(new Date(now()));
  const existing = await store.findByEmail(email);
  let sub;
  if (!existing) {
    sub = await store.create({
      email, firstName: cleanName(body.firstName), language: cleanLanguage(body.language),
      frequency: 'None', announcements: false, conference2027: true, status: 'Active',
      token: newToken(), source: cleanSource(body.source || 'conference'), subscribedAt: at, confirmedAt: at,
    });
  } else if (existing.status === 'Unsubscribed') {
    // Asked again for conference news only: nothing else comes back on.
    const changes = { frequency: 'None', announcements: false, conference2027: true, status: 'Active', subscribedAt: at, unsubscribedAt: null };
    await store.update(existing.id, changes);
    sub = { ...existing, ...changes };
  } else if (!existing.conference2027) {
    await store.update(existing.id, { conference2027: true });
    sub = { ...existing, conference2027: true };
  } else {
    return { status: 200, body: { status: 'subscribed' } };
  }
  await send('welcome', sub);
  return { status: 200, body: { status: 'subscribed' } };
}

async function subscribe({ body, ...deps }) {
  if (!body || typeof body !== 'object') return bad('invalid_body');
  // A field people never see: filled in only by bots. Look like it worked, save nothing.
  if (typeof body.website === 'string' && body.website.trim()) {
    return body.topic === 'conference2027' ? { status: 200, body: { status: 'subscribed' } } : CHECK_EMAIL;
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
  subscribe, confirm, getPreferences, savePreferences, unsubscribe, resubscribe, resend,
  cleanEmail, preferencesOf, CONFIRM_DAYS,
};
