'use strict';

const { MAX_TICKETS, registrationWindow, offeredPasses, priceFor, todayInPhiladelphia } = require('../catalog');
const { REGIONS } = require('../regions');
const { missingSettings, isTestMode } = require('../config');
const { loadEventData } = require('../eventData');
const { sessionLeft } = require('../extras');

/** Public view of the schedule: places left (as in the approved design), never the capacity itself. */
function publicSessions(event, sessionsTaken) {
  return event.sessions.map((s) => {
    const left = s.signUp ? sessionLeft(s, sessionsTaken) : null;
    return {
      id: s.id,
      title: s.title,
      description: s.description,
      day: s.day,
      start: s.start,
      end: s.end,
      startsAt: s.startsAt || null,
      endsAt: s.endsAt || null,
      speaker: s.speaker,
      room: s.room,
      openTo: s.openTo,
      signUp: s.signUp,
      left,
      full: left === 0,
      waitingList: s.signUp && s.waitingList,
      fewLeft: left !== null && left > 0 && left <= Math.max(3, Math.ceil(s.capacity * 0.1)),
    };
  });
}

/** Public view of the items: pre-orders, so no stock and no per-order limit. */
function publicItems(event, now) {
  // Same rule as the order check (extras.js): sales stop after SalesEnd, Philadelphia time.
  const today = todayInPhiladelphia(now);
  return event.items.filter((item) => !item.salesEnd || today <= item.salesEnd).map((item) => {
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      priceCents: item.priceCents,
      photo: item.photo ? {
        small: `/api/registration/items/${item.id}/photo?size=small&v=${item.photo.version}`,
        large: `/api/registration/items/${item.id}/photo?size=large&v=${item.photo.version}`,
      } : null,
      options: item.options.map((value) => ({ value })),
    };
  });
}

function preorderDates(event, now) {
  const end = event.itemPreorderEndsOn;
  if (!end) return { itemsPreorderEndsOn: null, itemsClosedOn: null };
  return todayInPhiladelphia(now) <= end ? { itemsPreorderEndsOn: end, itemsClosedOn: null } : { itemsPreorderEndsOn: null, itemsClosedOn: end };
}

/**
 * GET /api/registration/catalog: what the registration form may offer right now.
 * Visitors only ever see open / not_open / closed / sold_out; missing settings read as not_open.
 */
// Public counts change constantly but only need to be roughly right for display: they are
// kept 15 seconds per store, so a busy catalog doesn't read every order each time. Orders
// always count afresh before reserving (createOrder.js).
const COUNTS_MS = 15 * 1000;
const countsCache = new WeakMap();
async function publicCounts(store, now) {
  const hit = countsCache.get(store);
  if (hit && now.getTime() - hit.at < COUNTS_MS) return hit.value;
  const [places, sessionsTaken] = await Promise.all([store.countTakenPlaces(), store.countSessionsTaken()]);
  const value = { places, sessionsTaken };
  countsCache.set(store, { at: now.getTime(), value });
  return value;
}

/** The ticket types sold in a price period, with their prices per pass (those with none left out). */
function ticketTypes(event, window) {
  const passes = offeredPasses(event);
  const types = event.types.map((type) => {
    const prices = {};
    passes.forEach((pass) => { prices[pass] = priceFor(type, pass, window); });
    return { id: type.id, adult: type.adult, who: type.who?.en || type.who?.fr ? type.who : null, free: Object.values(prices).every((p) => p === 0), prices };
  }).filter((type) => Object.values(type.prices).some((amount) => amount !== null));
  return { passes, types };
}

/**
 * Where registration stands today, by the registration form's own rules: soon (not open yet, or
 * no paid ticket priced for this period), open, closed (after the closing date) or full (no
 * place left). The website uses it, so the Register button never leads to a form that says
 * "not open" or "sold out", and /2027 says what is true once registration ends.
 */
async function registrationState(event, store, now, { config, stripe, sendConfirmation, log = () => {} } = {}) {
  const { state, window } = registrationWindow(event, now);
  if (state === 'closed') return 'closed';
  if (state !== 'open') return 'soon';
  if (!ticketTypes(event, window).types.some((type) => !type.free)) return 'soon';
  if (!event.capacity) return 'open';
  // As the form does: abandoned unpaid orders are released (throttled) before places are counted.
  if (stripe) {
    await require('../sweep').sweepStaleOrders({ config, stripe, store, sendConfirmation, now, log })
      .catch((error) => log(`stale-order sweep failed: ${error.message}`));
  }
  const { places } = await publicCounts(store, now);
  return event.capacity - places > 0 ? 'open' : 'full';
}

async function getCatalog({ config, store, stripe, sendConfirmation, now = new Date(), log = () => {} }) {
  const base = { currency: config.currency, maxTickets: MAX_TICKETS, regions: REGIONS };
  const missing = missingSettings(config);
  if (missing.length) {
    log(`registration not configured: ${missing.join(', ')}`);
    return { status: 200, body: { ...base, state: 'not_open' } };
  }

  let event;
  try {
    event = await loadEventData(store, { now: now.getTime() });
  } catch (error) {
    log(`SharePoint lists could not be read: ${error.message}`);
    return { status: 503, body: { ...base, state: 'unavailable' } };
  }
  const dated = { ...base, opensOn: event.opensOn, closesOn: event.closesOn, photoNotice: event.photoNotice };
  const { state, window } = registrationWindow(event, now);
  if (state !== 'open') return { status: 200, body: { ...dated, state: state === 'not_configured' ? 'not_open' : state } };

  const { passes, types } = ticketTypes(event, window);
  if (!types.some((type) => !type.free)) {
    log(`no published ticket prices for the ${window} period`);
    return { status: 200, body: { ...dated, state: 'not_open' } };
  }

  if (stripe) {
    await require('../sweep').sweepStaleOrders({ config, stripe, store, sendConfirmation, now, log })
      .catch((error) => log(`stale-order sweep failed: ${error.message}`));
  }
  const { places, sessionsTaken } = await publicCounts(store, now);
  let placesLeft = null;
  if (event.capacity) {
    placesLeft = Math.max(0, event.capacity - places);
    if (placesLeft === 0) return { status: 200, body: { ...dated, state: 'sold_out' } };
  }

  return {
    status: 200,
    body: {
      ...dated,
      state: 'open',
      testMode: isTestMode(config),
      window,
      earlyBirdEndsOn: window === 'early' ? event.earlyBirdEndsOn : null,
      passes,
      dayPassDays: passes.includes('day') ? event.dayPassDays : [],
      types,
      // Shown as "few places left" under 10% of capacity; the exact number stays private.
      fewPlacesLeft: placesLeft !== null && placesLeft < event.capacity * 0.1,
      sessions: publicSessions(event, sessionsTaken),
      items: publicItems(event, now),
      // The common pre-order date: shown while it is ahead, and as "closed on" once it has passed.
      ...preorderDates(event, now),
    },
  };
}

/**
 * GET /api/conference/programme: the published sessions, whatever the registration state, for the
 * "Today" programme during the conference (registration is closed by then). No seat counts.
 */
// The lists loadEventData reads.
const PROGRAMME_LISTS = ['settingsListId', 'ticketPricesListId', 'sessionsListId', 'itemsListId'];

/** True when the SharePoint settings that reading the event lists needs are all there. */
function canReadEventLists(config) {
  const g = config.graph || {};
  return [g.tenantId, g.clientId, g.clientSecret, g.siteId, ...PROGRAMME_LISTS.map((key) => g[key])].every(Boolean);
}

async function getProgramme({ config, store, now = new Date(), log = () => {} }) {
  // Only what reading the lists needs: the programme stays up when registration is switched off.
  if (!canReadEventLists(config)) {
    log('conference programme: SharePoint settings missing');
    return { status: 503, body: { state: 'unavailable' } };
  }
  let event;
  try {
    event = await loadEventData(store, { now: now.getTime() });
  } catch (error) {
    log(`SharePoint lists could not be read: ${error.message}`);
    return { status: 503, body: { state: 'unavailable' } };
  }
  return {
    status: 200,
    body: {
      sessions: event.sessions.map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        day: s.day,
        start: s.start,
        end: s.end,
        startsAt: s.startsAt || null,
        endsAt: s.endsAt || null,
        speaker: s.speaker,
        room: s.room,
        openTo: s.openTo,
        signUp: s.signUp,
      })),
    },
  };
}

module.exports = {
  getCatalog, getProgramme, canReadEventLists, registrationState,
};
