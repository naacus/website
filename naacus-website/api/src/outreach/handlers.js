'use strict';

// Outreach by region on the website:
//   GET  /api/outreach         regions, and each program's state in each region today
//   POST /api/outreach/notify  "Notify me" when a program is not open in the person's region yet
// and checkPlace(), used by the membership, volunteer and newsletter forms: the diocese must be one
// from the official list, and the server (never the browser) works out the region.

const {
  PROGRAMS, findDiocese, regionsFrom, regionFor, stateFor, availabilityFrom, programState,
} = require('./core');
const { email: cleanEmail } = require('../members/forms');

const CACHE_MS = 60 * 1000;
let cache = { at: 0, data: null };
const clearOutreachCache = () => { cache = { at: 0, data: null }; };

/** The committee's switches and regions (cached a minute); defaults when the store or lists are missing. */
async function loadOutreach(store, now = Date.now(), log = () => {}) {
  if (cache.data && now - cache.at < CACHE_MS) return cache.data;
  let raw = {};
  if (store) {
    try {
      raw = await store.readConfig();
    } catch (error) {
      // An outage keeps the last known switches; with none yet, everything stays open.
      log(`outreach: lists unavailable: ${error.message}`);
      if (cache.data) return cache.data;
    }
  }
  const data = {
    regions: regionsFrom(raw.regions),
    availability: availabilityFrom(raw.availability),
    leaders: raw.leaders || [],
    campaigns: raw.campaigns || [],
  };
  cache = { at: now, data };
  return data;
}

/** { membership: { Northeast: 'open', …, '': 'open' } }: '' = people with no region (outside the U.S.). */
function statesByRegion(data, now) {
  const out = {};
  Object.keys(PROGRAMS).forEach((key) => {
    out[key] = {};
    [...Object.keys(data.regions), ''].forEach((region) => {
      out[key][region] = programState(data.availability[key], region, now);
    });
  });
  return out;
}

async function getOutreach({ store, now = new Date(), log }) {
  const data = await loadOutreach(store, now.getTime(), log);
  return {
    status: 200,
    body: {
      regions: data.regions,
      programs: statesByRegion(data, now),
      // Dates the forms show ("Opens March 1"): only the programs that have one.
      opens: Object.fromEntries(Object.entries(data.availability).filter(([, r]) => r.opens).map(([k, r]) => [k, r.opens])),
    },
  };
}

/**
 * Checks where a form's person is, for one program. Returns { diocese, state, region } with the
 * official diocese name and the state it sets, or { error } ('invalid_diocese' | 'choose_state' |
 * 'not_open'). `required`: the diocese must be given.
 */
async function checkPlace({ store, program, diocese, state, required = true, now = new Date(), log }) {
  const given = typeof diocese === 'string' ? diocese.trim() : '';
  const entry = given ? findDiocese(given) : null;
  if (given && !entry) return { error: 'invalid_diocese' };
  if (!entry && required) return { error: 'invalid_diocese' };
  // A diocese over two states, or with none of its own (eparchies, the military archdiocese),
  // needs the person's state.
  const place = stateFor(entry, state);
  if (entry && entry.kind !== 'outside' && !place) return { error: 'choose_state' };
  const data = await loadOutreach(store, now.getTime(), log);
  const region = regionFor({ diocese: entry, state: place }, data.regions);
  if (program) {
    const s = programState(data.availability[program], region, now);
    if (s !== 'open') return { error: 'not_open', state: s, region };
  }
  return { diocese: entry ? entry.name : '', state: place, region };
}

/**
 * For programs whose forms don't ask where the person is (conference registration, the newsletter):
 * true unless the program is open nowhere today (switched off, not opened yet, or past its closing
 * date). A program open in some regions stays open here; its regions drive the campaigns.
 */
async function openSomewhere({ store, program, now = new Date(), log }) {
  if (!store) return true;
  const data = await loadOutreach(store, now.getTime(), log);
  return Object.values(statesByRegion(data, now)[program]).some((s) => s === 'open');
}

const bad = (error, extra = {}) => ({ status: 400, body: { error, ...extra } });

async function notifyMe({ store, body, now = new Date(), log }) {
  const SAVED = { status: 200, body: { status: 'saved' } };
  if (!body || typeof body !== 'object') return bad('invalid_body');
  if (typeof body.website === 'string' && body.website.trim()) return SAVED;
  const email = cleanEmail(body.email);
  if (!email) return bad('invalid_email');
  // Only the programs whose forms offer Notify me, and that get the opening email (followups.js).
  const program = ['membership', 'volunteer'].includes(body.program) ? body.program : null;
  if (!program) return bad('invalid_program');
  const place = await checkPlace({ store, diocese: body.diocese, state: body.state, now, log });
  if (place.error) return bad(place.error);
  const data = await loadOutreach(store, now.getTime(), log);
  if (programState(data.availability[program], place.region, now) === 'open') return bad('already_open');
  if (!store) return { status: 503, body: { error: 'unavailable' } };
  const title = PROGRAMS[program];
  // Asking twice changes nothing, and says the same: it never tells whether an address was known.
  if (await store.hasNotify(email, title)) return SAVED;
  const saved = await store.addNotify({
    email,
    program: title,
    diocese: place.diocese,
    region: place.region,
    state: place.state,
    language: body.language === 'fr' ? 'fr' : 'en',
    askedOn: now.toISOString(),
  });
  if (!saved) {
    log?.('outreach: Notify me list missing');
    return { status: 503, body: { error: 'unavailable' } };
  }
  return SAVED;
}

module.exports = {
  openSomewhere, getOutreach, notifyMe, checkPlace, loadOutreach, clearOutreachCache, statesByRegion };
