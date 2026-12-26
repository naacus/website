'use strict';

// Attendee types, passes and price windows. Prices and dates live in the committee's SharePoint
// lists (see eventData.js); this file holds only the rules that never change.

const TYPES = [
  { id: 'adult', adult: true },
  { id: 'senior', adult: true },
  { id: 'young_adult', adult: true },
  { id: 'youth', adult: false },
  { id: 'child', adult: false },
  { id: 'infant', adult: false, free: true },
  { id: 'clergy', adult: true },
];

const TYPE_IDS = TYPES.map((type) => type.id);
const typeById = (id) => TYPES.find((type) => type.id === id) || null;

const PASSES = ['full', 'day'];
const WINDOWS = ['early', 'regular', 'late'];
const MAX_TICKETS = 20;

/** Today's calendar date in Philadelphia, as YYYY-MM-DD. */
function todayInPhiladelphia(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Where registration stands on a given day.
 * state: 'not_configured' | 'not_open' | 'open' | 'closed'; window: 'early' | 'regular' | 'late' | null.
 * Deadlines are inclusive: the early-bird price still applies on its last day.
 */
function registrationWindow(config, now = new Date()) {
  if (!config.opensOn || !config.closesOn) return { state: 'not_configured', window: null };
  const today = todayInPhiladelphia(now);
  if (today < config.opensOn) return { state: 'not_open', window: null };
  if (today > config.closesOn) return { state: 'closed', window: null };
  if (config.earlyBirdEndsOn && today <= config.earlyBirdEndsOn) return { state: 'open', window: 'early' };
  if (!config.regularEndsOn || today <= config.regularEndsOn) return { state: 'open', window: 'regular' };
  return { state: 'open', window: 'late' };
}

/** Group used by a session's "Open to" column. Infants do not choose sessions. */
const GROUP_BY_TYPE = { adult: 'adults', senior: 'adults', young_adult: 'adults', clergy: 'adults', youth: 'youth', child: 'children' };
const groupOf = (typeId) => GROUP_BY_TYPE[typeId] || null;

/** Unit price in cents for a type, pass and window; null when not sold. */
function priceFor(type, pass, window) {
  if (!type) return null;
  const amount = pass === 'day' ? type.prices.day : type.prices[window];
  return Number.isInteger(amount) ? amount : null;
}

/** Day passes are offered when the committee lists the days and gives at least one paid type a day price. */
function offeredPasses(event) {
  const day = event.dayPassDays.length > 0 && event.types.some((type) => priceFor(type, 'day') > 0);
  return day ? PASSES : ['full'];
}

module.exports = {
  TYPES,
  TYPE_IDS,
  typeById,
  PASSES,
  WINDOWS,
  MAX_TICKETS,
  todayInPhiladelphia,
  registrationWindow,
  groupOf,
  priceFor,
  offeredPasses,
};
