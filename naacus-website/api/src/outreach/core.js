'use strict';

// Outreach by region: which diocese a form may name, which region it belongs to, and whether a
// program is open there. The committee keeps the switches and the regions in SharePoint
// (schema.js); the defaults below are used until those lists exist or when a row is empty.

const { dioceses: DIOCESES } = require('../../data/us-dioceses.json');

/** The last choice of the diocese picker: no U.S. diocese, so no region (nationwide programs only). */
const OUTSIDE_US = 'Outside the United States';

const PROGRAMS = {
  membership: 'Membership',
  volunteer: 'Volunteer applications',
  registration: 'Conference 2027 registration',
  newsletter: 'Newsletter',
};

// The four U.S. Census regions, until the committee's Regions list says otherwise.
const DEFAULT_REGIONS = {
  Northeast: ['CT', 'ME', 'MA', 'NH', 'NJ', 'NY', 'PA', 'RI', 'VT'],
  Midwest: ['IA', 'IL', 'IN', 'KS', 'MI', 'MN', 'MO', 'ND', 'NE', 'OH', 'SD', 'WI'],
  South: ['AL', 'AR', 'DC', 'DE', 'FL', 'GA', 'KY', 'LA', 'MD', 'MS', 'NC', 'OK', 'SC', 'TN', 'TX', 'VA', 'WV'],
  West: ['AK', 'AZ', 'CA', 'CO', 'HI', 'ID', 'MT', 'NM', 'NV', 'OR', 'UT', 'WA', 'WY'],
};

// Accents, case, punctuation and "St." / "Saint" ignored: "st. augustine" finds "Diocese of Saint Augustine".
const fold = (value) => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\bst\b\.?/g, 'saint')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const BY_NAME = new Map(DIOCESES.map((d) => [fold(d.name), d]));

/**
 * The official entry for a diocese name, or null. Only a whole name from the list counts (the
 * picker sends it exactly); "Outside the United States" is accepted too.
 */
function findDiocese(name) {
  const key = fold(name);
  if (!key) return null;
  if (key === fold(OUTSIDE_US)) return { name: OUTSIDE_US, states: [], kind: 'outside' };
  return BY_NAME.get(key) || null;
}

// U.S. states, D.C. and territories: anything else (say "ZZ") is no state.
const STATE_CODES = new Set(('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ '
  + 'NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI').split(' '));
const cleanState = (value) => {
  const s = String(value || '').trim().toUpperCase();
  return STATE_CODES.has(s) ? s : '';
};

/** The committee's Regions rows ({ name, states }) as { Northeast: ['CT', …] }, or the defaults. */
function regionsFrom(rows) {
  const out = {};
  (rows || []).forEach((row) => {
    const name = String(row.name || '').trim();
    const states = String(row.states || '').split(/[\s,;]+/).map(cleanState).filter(Boolean);
    if (name && states.length) out[name] = states;
  });
  return Object.keys(out).length ? out : DEFAULT_REGIONS;
}

const regionOfState = (state, regions) => Object.keys(regions).find((r) => regions[r].includes(state)) || '';

/**
 * The region of a person: from their diocese's state when it has one region, otherwise (military,
 * Eastern Catholic eparchies, territories, outside the U.S.) from the state they gave. '' = none.
 */
function regionFor({ diocese, state }, regions = DEFAULT_REGIONS) {
  const entry = typeof diocese === 'string' ? findDiocese(diocese) : diocese;
  if (entry && entry.kind === 'outside') return '';
  const fromDiocese = [...new Set((entry?.states || []).map((s) => regionOfState(s, regions)).filter(Boolean))];
  if (fromDiocese.length === 1) return fromDiocese[0];
  return regionOfState(cleanState(state), regions);
}

/**
 * The person's state, from their diocese: its only state; for a diocese over two states, the one
 * they chose of those ('' if none); for one with no state (military, eparchies), the one they chose.
 */
function stateFor(diocese, given) {
  const entry = typeof diocese === 'string' ? findDiocese(diocese) : diocese;
  if (!entry || entry.kind === 'outside') return '';
  const s = cleanState(given);
  if (entry.states.length === 1) return entry.states[0];
  if (entry.states.length > 1) return entry.states.includes(s) ? s : '';
  return s;
}

/** True when the diocese has states and the given state is not one of them (the form asks to confirm). */
function stateMismatch(diocese, state) {
  const entry = typeof diocese === 'string' ? findDiocese(diocese) : diocese;
  const s = cleanState(state);
  return Boolean(entry && entry.states.length && s && !entry.states.includes(s));
}

const day = (value) => {
  const s = String(value || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
};

/**
 * The committee's Program availability rows as { membership: { scope, regions, opens, closes } }.
 * A program with no row is open nationwide, as the site was before the switches existed.
 */
function availabilityFrom(rows) {
  const out = {};
  Object.entries(PROGRAMS).forEach(([key, title]) => {
    const row = (rows || []).find((r) => String(r.program || '').trim() === title);
    if (!row) { out[key] = { scope: 'Nationwide', regions: [], opens: '', closes: '' }; return; }
    const regions = Array.isArray(row.regions) ? row.regions : String(row.regions || '').split(/[,;]+/);
    out[key] = {
      scope: row.scope === 'Regions' ? 'Regions' : row.scope === 'Closed' ? 'Closed' : 'Nationwide',
      regions: regions.map((r) => String(r).trim()).filter(Boolean),
      opens: day(row.opens),
      closes: day(row.closes),
    };
  });
  return out;
}

/** Today's date (YYYY-MM-DD) in Philadelphia, where the committee sets the dates. */
const todayEastern = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);

/**
 * Whether a program takes sign-ups from someone in this region today: 'open', 'not_yet' (its
 * opening date is ahead), 'closed' (closing date passed, or switched off) or 'not_in_region'.
 */
function programState(rule, region, now = new Date()) {
  if (!rule) return 'open';
  const today = todayEastern(now);
  if (rule.scope === 'Closed') return 'closed';
  if (rule.closes && today > rule.closes) return 'closed';
  if (rule.opens && today < rule.opens) return 'not_yet';
  if (rule.scope === 'Regions' && !rule.regions.includes(region)) return 'not_in_region';
  return 'open';
}

module.exports = {
  DIOCESES, OUTSIDE_US, PROGRAMS, DEFAULT_REGIONS, STATE_CODES,
  fold, findDiocese, cleanState, regionsFrom, regionFor, stateFor, stateMismatch, availabilityFrom, programState, todayEastern,
};
