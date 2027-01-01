'use strict';

// Every rule from the spec's field table, checked on the server. The browser runs the same
// checks only to make the form faster to fill; this file is the one that decides.

const { TYPE_IDS, typeById, MAX_TICKETS } = require('./catalog');
const { COUNTRIES, isRegionOf } = require('./regions');
const { COMMUNITY_CHOICES, OTHER: COMMUNITY_OTHER } = require('./communities');

const DIETARY = ['none', 'vegetarian', 'vegan', 'halal', 'gluten_free', 'allergy'];
const LANGUAGES = ['en', 'fr'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[0-9+().\-\s]{7,30}$/;
// Allowed characters, and at least seven of them digits.
const isPhone = (value) => PHONE_RE.test(value) && (value.match(/[0-9]/g) || []).length >= 7;
const PROMO_RE = /^[A-Za-z0-9_-]{1,40}$/;

const LIMITS = {
  name: 60,
  badgeName: 30,
  email: 254,
  parish: 80,
  diocese: 80,
  communityOther: 60,
  dietaryNote: 120,
  accessibility: 200,
  city: 80,
  chapter: 80,
  groupName: 80,
  emergencyName: 80,
};

// Strips control characters and collapses spaces; never trusts a non-string.
const clean = (value) => (typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  : '');

const digits = (value) => clean(value).replace(/\D/g, '');

function validateOrder(input, { passes = ['full'], dayPassDays = [] } = {}) {
  const errors = [];
  const add = (field, code) => errors.push({ field, code });
  const body = input && typeof input === 'object' ? input : {};

  const text = (field, value, { required = false, max }) => {
    const v = clean(value);
    if (!v) {
      if (required) add(field, 'required');
      return '';
    }
    if (max && v.length > max) add(field, 'too_long');
    return v;
  };

  // Pass and days
  const pass = passes.includes(body.pass) ? body.pass : null;
  if (!pass) add('pass', 'invalid');
  let days = [];
  if (pass === 'day') {
    days = Array.isArray(body.days) ? [...new Set(body.days.filter((d) => dayPassDays.includes(d)))].sort() : [];
    if (!days.length) add('days', 'required');
  }

  // Tickets
  const tickets = {};
  let ticketCount = 0;
  const rawTickets = body.tickets && typeof body.tickets === 'object' ? body.tickets : {};
  TYPE_IDS.forEach((id) => {
    const n = rawTickets[id] === undefined ? 0 : rawTickets[id];
    if (!Number.isInteger(n) || n < 0 || n > MAX_TICKETS) {
      add(`tickets.${id}`, 'invalid');
      return;
    }
    if (n > 0) tickets[id] = n;
    ticketCount += n;
  });
  if (ticketCount === 0) add('tickets', 'required');
  if (ticketCount > MAX_TICKETS) add('tickets', 'too_many');
  const adults = TYPE_IDS.filter((id) => typeById(id).adult).reduce((sum, id) => sum + (tickets[id] || 0), 0);
  const minors = ticketCount - adults;
  if (minors > 0 && adults === 0) add('tickets', 'guardian_required');
  const paying = TYPE_IDS.filter((id) => !typeById(id).free).reduce((sum, id) => sum + (tickets[id] || 0), 0);
  if (ticketCount > 0 && paying === 0) add('tickets', 'guardian_required');

  // Attendees: one per ticket, with the ticket's type
  const rawAttendees = Array.isArray(body.attendees) ? body.attendees.slice(0, MAX_TICKETS + 1) : [];
  if (rawAttendees.length !== ticketCount) add('attendees', 'count_mismatch');
  const seen = {};
  const attendees = rawAttendees.map((raw, i) => {
    const a = raw && typeof raw === 'object' ? raw : {};
    const f = (name) => `attendees.${i}.${name}`;
    const type = typeById(a.type) ? a.type : null;
    if (!type) add(f('type'), 'invalid');
    else seen[type] = (seen[type] || 0) + 1;
    const isAdult = type ? typeById(type).adult : false;
    const email = text(f('email'), a.email, { required: isAdult, max: LIMITS.email }).toLowerCase();
    if (email && !EMAIL_RE.test(email)) add(f('email'), 'invalid');
    const dietary = DIETARY.includes(a.dietary) ? a.dietary : 'none';
    const dietaryNote = text(f('dietaryNote'), a.dietaryNote, { required: dietary === 'allergy', max: LIMITS.dietaryNote });
    return {
      position: i + 1,
      type,
      firstName: text(f('firstName'), a.firstName, { required: true, max: LIMITS.name }),
      lastName: text(f('lastName'), a.lastName, { required: true, max: LIMITS.name }),
      badgeName: text(f('badgeName'), a.badgeName, { max: LIMITS.badgeName }),
      email,
      parish: text(f('parish'), a.parish, { max: LIMITS.parish }),
      diocese: text(f('diocese'), a.diocese, { max: LIMITS.diocese }),
      // Optional; an unknown value is treated as not answered.
      community: COMMUNITY_CHOICES.includes(a.community) ? a.community : '',
      communityOther: a.community === COMMUNITY_OTHER ? text(f('communityOther'), a.communityOther, { max: LIMITS.communityOther }) : '',
      dietary,
      dietaryNote: dietary === 'allergy' ? dietaryNote : '',
      accessibility: text(f('accessibility'), a.accessibility, { max: LIMITS.accessibility }),
    };
  });
  if (rawAttendees.length === ticketCount && TYPE_IDS.some((id) => (seen[id] || 0) !== (tickets[id] || 0))) {
    add('attendees', 'type_mismatch');
  }

  // Payer
  const p = body.payer && typeof body.payer === 'object' ? body.payer : {};
  const payer = {
    firstName: text('payer.firstName', p.firstName, { required: true, max: LIMITS.name }),
    lastName: text('payer.lastName', p.lastName, { required: true, max: LIMITS.name }),
    email: text('payer.email', p.email, { required: true, max: LIMITS.email }).toLowerCase(),
    phone: text('payer.phone', p.phone, { required: true, max: 30 }),
    country: COUNTRIES.includes(p.country) ? p.country : null,
    region: clean(p.region),
    city: text('payer.city', p.city, { required: true, max: LIMITS.city }),
    chapter: text('payer.chapter', p.chapter, { max: LIMITS.chapter }),
    groupName: text('payer.groupName', p.groupName, { max: LIMITS.groupName }),
    language: LANGUAGES.includes(p.language) ? p.language : 'en',
    attending: p.attending === true,
  };
  if (payer.email && !EMAIL_RE.test(payer.email)) add('payer.email', 'invalid');
  if (payer.phone && !isPhone(payer.phone)) add('payer.phone', 'invalid');
  if (!payer.country) add('payer.country', 'required');
  if (payer.country === 'US' || payer.country === 'CA') {
    if (!payer.region) add('payer.region', 'required');
    else if (!isRegionOf(payer.country, payer.region)) add('payer.region', 'invalid');
  } else {
    payer.region = text('payer.region', p.region, { max: 80 });
  }

  // Emergency contact: someone else when the payer is the only adult
  const e = body.emergency && typeof body.emergency === 'object' ? body.emergency : {};
  const emergency = {
    name: text('emergency.name', e.name, { required: true, max: LIMITS.emergencyName }),
    phone: text('emergency.phone', e.phone, { required: true, max: 30 }),
  };
  if (emergency.phone && !isPhone(emergency.phone)) add('emergency.phone', 'invalid');
  if (payer.attending && adults === 1 && emergency.phone && digits(emergency.phone) === digits(payer.phone)) {
    add('emergency.phone', 'same_as_payer');
  }

  // Terms, which include the photo notice. The form no longer asks a photo question (photos are taken
  // and used for NAACUS purposes); an answer from a page loaded before that change is still kept.
  const photoConsent = body.photoConsent === 'yes' || body.photoConsent === 'no' ? body.photoConsent : null;
  if (body.termsAccepted !== true) add('termsAccepted', 'required');

  // Promo code (Stripe decides whether it applies)
  const promoCode = clean(body.promoCode);
  if (promoCode && !PROMO_RE.test(promoCode)) add('promoCode', 'invalid');

  return {
    errors,
    order: {
      pass,
      days,
      tickets,
      ticketCount,
      attendees,
      payer,
      emergency,
      photoConsent,
      termsAccepted: body.termsAccepted === true,
      promoCode,
    },
  };
}

module.exports = { validateOrder, DIETARY, LANGUAGES, LIMITS };
