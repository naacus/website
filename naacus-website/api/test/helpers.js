'use strict';

const Stripe = require('stripe');
const { loadConfig } = require('../src/config');
const { createMemoryStore } = require('../src/store/memory');
const { clearEventDataCache } = require('../src/eventData');
const { LIST_SETTINGS } = require('../src/config');

const realStripe = new Stripe('sk_test_dummy');
const WEBHOOK_SECRET = 'whsec_test_secret';

const SETTINGS = {
  REGISTRATION_ENABLED: 'true',
  STRIPE_SECRET_KEY: 'sk_test_dummy',
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  GRAPH_TENANT_ID: 't',
  GRAPH_CLIENT_ID: 'c',
  GRAPH_CLIENT_SECRET: 's',
  SHAREPOINT_SITE_ID: 'site',
  ...Object.fromEntries(Object.values(LIST_SETTINGS).map((name) => [name, name.toLowerCase()])),
  REGISTRATION_MAIL_FROM: 'conference@naacus.org',
};

const makeConfig = (overrides = {}) => loadConfig({ ...SETTINGS, ...overrides });

// Noon in Philadelphia on a given day.
const day = (yyyyMmDd) => new Date(`${yyyyMmDd}T17:00:00Z`);

const PRICE_TABLE = {
  adult: 18000, senior: 15000, young_adult: 14000, youth: 9000, child: 5000, clergy: 12000,
};

const SAMPLE_SETTINGS = {
  RegistrationOpensOn: '2027-01-15',
  EarlyBirdEndsOn: '2027-03-31',
  RegularPriceEndsOn: '2027-06-30',
  RegistrationClosesOn: '2027-07-15',
  TotalCapacity: '',
  DayPassDays: '',
  TermsVersion: '2027-1',
};

/** SharePoint rows for the committee lists, as Graph returns them (prices in dollars). */
/** A Philadelphia day + clock time as the UTC moment stored in Starts/Ends (test fixtures). */
function at(dayValue, hhmm) {
  const { venueMoment } = require('../src/venueTime');
  const { sharePointDay, parseTime } = require('../src/eventData');
  const day = sharePointDay(dayValue) || dayValue;
  const time = parseTime(hhmm);
  return time ? venueMoment(day, time).toISOString() : undefined;
}

function eventLists({ settings = {}, prices = PRICE_TABLE, dayPrices = {}, sessions = [], items = [], unpublished = [] } = {}) {
  const all = { ...SAMPLE_SETTINGS, ...settings };
  const types = ['adult', 'senior', 'young_adult', 'youth', 'child', 'infant', 'clergy'];
  return {
    settings: Object.entries(all).map(([Title, Value], i) => ({ id: String(i + 1), Title, Value })),
    ticketPrices: types.map((type, i) => {
      const amount = type === 'infant' ? 0 : prices[type];
      const dollars = amount === undefined ? null : amount / 100;
      return {
        id: String(i + 1),
        TicketType: type,
        EarlyBirdPrice: dollars,
        RegularPrice: dollars,
        LatePrice: dollars,
        DayPassPrice: type === 'infant' ? 0 : (dayPrices[type] === undefined ? null : dayPrices[type] / 100),
        SortOrder: i + 1,
        Status: unpublished.includes(type) ? 'Draft' : 'Published',
      };
    }),
    sessions: sessions.map((row) => ({ Status: 'Published', OpenTo: ['Everyone'], ...row, id: String(row.id) })),
    items: items.map((row) => ({ Status: 'Published', ...row, id: String(row.id) })),
  };
}

function makeStore(options) {
  clearEventDataCache();
  return createMemoryStore(eventLists(options));
}

/** A fake Stripe client: real webhook signatures, scripted promo codes and sessions. */
function makeStripe({ promo = null, paidSessions = {}, failCheckout = false, expireFails = false, intents = {} } = {}) {
  const calls = { sessions: [], expired: [], products: [] };
  const products = new Map();
  return {
    calls,
    // The name a Checkout line shows: its product's, or its own when sent by name.
    nameOf: (line) => line.price_data.product_data?.name || products.get(line.price_data.product)?.name,
    products: {
      async retrieve(id) {
        if (!products.has(id)) throw Object.assign(new Error('No such product'), { statusCode: 404, code: 'resource_missing' });
        return products.get(id);
      },
      async create(params) { calls.products.push(['create', params.id]); products.set(params.id, { active: true, ...params }); return products.get(params.id); },
      async update(id, params) { calls.products.push(['update', id]); products.set(id, { ...products.get(id), ...params }); return products.get(id); },
    },
    webhooks: realStripe.webhooks,
    promotionCodes: {
      async list({ code }) {
        return { data: promo && promo.code === code ? [{ id: promo.id }] : [] };
      },
    },
    checkout: {
      sessions: {
        async create(params, options) {
          if (failCheckout) throw new Error('stripe down');
          const id = `cs_test_${String(calls.sessions.length + 1).padStart(12, '0')}`;
          calls.sessions.push({ params, options, id });
          return { id, url: `https://checkout.stripe.com/c/pay/${id}` };
        },
        async retrieve(id) {
          return paidSessions[id] || { id, payment_status: 'unpaid', metadata: {} };
        },
        // The session behind a refunded payment (none here: registration refunds go to the orders).
        async list() { return { data: [] }; },
        async expire(id) {
          if (expireFails) throw new Error('session is complete');
          calls.expired.push(id);
          return { id, status: 'expired' };
        },
      },
    },
    paymentIntents: {
      async retrieve(id) {
        return intents[id] || { id, metadata: {} };
      },
    },
  };
}

function signedEvent(type, object) {
  const payload = JSON.stringify({ id: `evt_${Math.random().toString(36).slice(2)}`, type, data: { object } });
  const signature = realStripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });
  return { rawBody: payload, signature };
}

function validOrder(overrides = {}) {
  return {
    pass: 'full',
    tickets: { adult: 2, youth: 1, child: 1 },
    attendees: [
      { type: 'adult', firstName: 'Joseph', lastName: 'Okafor', email: 'joseph@example.com', dietary: 'none' },
      { type: 'adult', firstName: 'Grace', lastName: 'Okafor', email: 'grace@example.com', dietary: 'vegetarian' },
      { type: 'youth', firstName: 'Daniel', lastName: 'Okafor' },
      { type: 'child', firstName: 'Ruth', lastName: 'Okafor' },
    ],
    payer: {
      firstName: 'Joseph',
      lastName: 'Okafor',
      email: 'joseph@example.com',
      phone: '(215) 555-0142',
      country: 'US',
      region: 'PA',
      city: 'Philadelphia',
      language: 'en',
      attending: true,
    },
    emergency: { name: 'Mary Okafor', phone: '(215) 555-0199' },
    photoConsent: 'yes',
    termsAccepted: true,
    ...overrides,
  };
}

function makeMailer() {
  const sent = [];
  const send = async (order, attendees, extra) => { sent.push({ order, attendees, ...extra }); };
  send.sent = sent;
  return send;
}

module.exports = {
  at, makeConfig, makeStripe, makeStore, eventLists, signedEvent, validOrder, makeMailer, createMemoryStore, day, PRICE_TABLE };
