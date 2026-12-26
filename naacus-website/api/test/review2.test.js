'use strict';

// Pull request #133, second review: races with refunds, interrupted emails, throttling,
// orders left behind, day-pass dates and French names.

const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrder } = require('../src/handlers/createOrder');
const { handleWebhook } = require('../src/handlers/webhook');
const { getOrderStatus } = require('../src/handlers/orderStatus');
const { getCatalog } = require('../src/handlers/catalog');
const { markPaidFromSession, claimValue } = require('../src/handlers/payment');
const { sweepStaleOrders } = require('../src/sweep');
const { retryDelay, createGraphClient } = require('../src/graph');
const { buildConfirmationEmail } = require('../src/email');
const {
  makeConfig, makeStripe, makeStore, signedEvent, validOrder, makeMailer, day,
} = require('./helpers');

const OPEN_DAY = day('2027-02-10');
const order = async ({ config = makeConfig(), stripe = makeStripe(), store = makeStore(), body = validOrder(), sendConfirmation } = {}) => {
  const result = await createOrder({ config, stripe, store, body, sendConfirmation, now: OPEN_DAY });
  return { result, config, stripe, store };
};
const paid = (number, id) => ({ id, payment_status: 'paid', status: 'complete', amount_total: 100, payment_intent: 'pi_1', metadata: { registrationNumber: number } });

test('a full refund that lands first is never turned back into paid', async () => {
  const { result, store, config } = await order();
  const { number, session } = result.body;
  await store.updateOrder(number, { status: 'refunded' });
  const mail = makeMailer();
  await markPaidFromSession({ config, store, sendConfirmation: mail, session: paid(number, session) });
  assert.equal((await store.getOrder(number)).status, 'refunded');
  assert.equal(mail.sent.length, 0);
});

test('refund totals never go down when events arrive out of order', async () => {
  const { result, store, config, stripe } = await order();
  const { number, session } = result.body;
  await markPaidFromSession({ config, store, sendConfirmation: makeMailer(), session: paid(number, session) });
  const send = (amount, refunded) => handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), ...signedEvent('charge.refunded', { payment_intent: 'pi_1', amount_refunded: amount, refunded }) });
  await send(50000, true);
  await send(20000, false);
  const o = await store.getOrder(number);
  assert.equal(o.refundedCents, 50000);
  assert.equal(o.status, 'refunded');
});

test('an email claim left by a stopped call is taken over after ten minutes', async () => {
  const { result, store, config } = await order();
  const { number, session } = result.body;
  const mail = makeMailer();
  await store.updateOrder(number, { confirmationSentAt: claimValue(new Date(OPEN_DAY.getTime() - 60 * 1000)) });
  await markPaidFromSession({ config, store, sendConfirmation: mail, session: paid(number, session), now: OPEN_DAY });
  assert.equal(mail.sent.length, 0, 'a fresh claim is respected');
  const later = new Date(OPEN_DAY.getTime() + 11 * 60 * 1000);
  await markPaidFromSession({ config, store, sendConfirmation: mail, session: paid(number, session), now: later });
  assert.equal(mail.sent.length, 1);
  assert.ok(new Date((await store.getOrder(number)).confirmationSentAt).getUTCFullYear() >= 2000);
});

test('throttled calls wait and try again; an ambiguous POST failure does not', async () => {
  const res = (status, after) => ({ status, headers: { get: (h) => (h === 'Retry-After' ? after : null) } });
  assert.equal(retryDelay(res(429, '2'), 'POST', 1), 2000);
  assert.equal(retryDelay(res(503), 'POST', 1), null);
  assert.ok(retryDelay(res(503), 'GET', 1) > 0);
  assert.equal(retryDelay(res(429), 'GET', 4), null);

  let calls = 0;
  const fetchImpl = async (url) => {
    if (new URL(url).hostname === 'login.microsoftonline.com') return { ok: true, status: 200, json: async () => ({ access_token: 't', expires_in: 3600 }) };
    calls += 1;
    return calls < 3 ? { ok: false, status: 429, headers: { get: () => '1' }, json: async () => ({}) } : { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ value: [] }) };
  };
  const graph = createGraphClient({ tenantId: 'x', clientId: 'y', clientSecret: 'z' }, fetchImpl, { wait: async () => {} });
  assert.deepEqual(await graph('/sites/x/lists'), { value: [] });
  assert.equal(calls, 3);
});

test('orders left behind are released, after asking Stripe; paid ones are confirmed', async () => {
  const store = makeStore();
  const stripe = makeStripe();
  const config = makeConfig();
  const old = new Date(OPEN_DAY.getTime() - 60 * 60 * 1000).toISOString();
  await store.createOrder({ number: 'NAACUS27-NOSESS', status: 'pending', createdAt: old, ticketCount: 2 }, []);
  await store.createOrder({ number: 'NAACUS27-PAIDXX', status: 'pending', createdAt: old, ticketCount: 1, stripeSessionId: 'cs_test_paidpaidpaid' }, []);
  stripe.checkout.sessions.retrieve = async (id) => paid('NAACUS27-PAIDXX', id);
  const mail = makeMailer();
  await sweepStaleOrders({ config, stripe, store, sendConfirmation: mail, now: OPEN_DAY, force: true });
  assert.equal((await store.getOrder('NAACUS27-NOSESS')).status, 'cancelled');
  assert.equal((await store.getOrder('NAACUS27-PAIDXX')).status, 'paid');
  assert.equal(mail.sent.length, 1);
});

test('if saving the session fails, the session is closed and the places freed', async () => {
  const store = makeStore();
  const stripe = makeStripe();
  const update = store.updateOrder.bind(store);
  store.updateOrder = async (number, patch) => {
    if (patch.stripeSessionId) throw new Error('throttled');
    return update(number, patch);
  };
  const { result } = await order({ store, stripe });
  assert.equal(result.status, 503);
  assert.equal(stripe.calls.expired.length, 1);
  assert.equal(await store.countTakenPlaces(), 0);
});

test('Checkout takes only methods that settle at once', async () => {
  const { stripe } = await order();
  assert.deepEqual(stripe.calls.sessions[0].params.allowed_payment_method_types, ['card']);
  assert.equal(stripe.calls.sessions[0].params.payment_method_types, undefined);
});

test('day-pass dates and French names reach the confirmation page and the email', async () => {
  const sessions = [{ id: 1, Title: 'Vocations', TitleFr: 'Les vocations', Day: '2027-07-30T12:00:00Z', StartTime: '11:00', SignUp: true, OpenTo: ['Adults'] }];
  const store = makeStore({ settings: { DayPassDays: '2027-07-30,2027-07-31' }, dayPrices: { adult: 7000, youth: 3000, child: 2000 }, sessions });
  const base = validOrder({ pass: 'day', days: ['2027-07-30', '2027-07-31'] });
  const body = { ...base, payer: { ...base.payer, language: 'fr' }, attendees: base.attendees.map((a, i) => (i === 0 ? { ...a, sessions: [1] } : a)) };
  const { result, config, stripe } = await order({ store, body });
  const { number, session } = result.body;
  stripe.checkout.sessions.retrieve = async (id) => paid(number, id);
  const status = await getOrderStatus({ config, stripe, store, sendConfirmation: makeMailer(), number, sessionId: session, now: OPEN_DAY });
  assert.deepEqual(status.body.days, ['2027-07-30', '2027-07-31']);
  assert.equal(status.body.attendees[0].sessions[0].title, 'Les vocations');
  const o = await store.getOrder(number);
  const email = buildConfirmationEmail(o, await store.getAttendees(number), { siteUrl: 'https://www.naacus.org' });
  assert.match(email.html, /Pass journée \(ven\. 30 juil\. · sam\. 31 juil\.\)/);
});

test('the catalog keeps its public counts for a few seconds', async () => {
  const store = makeStore();
  let reads = 0;
  const count = store.countTakenPlaces.bind(store);
  store.countTakenPlaces = async () => { reads += 1; return count(); };
  await getCatalog({ config: makeConfig(), store, now: OPEN_DAY });
  await getCatalog({ config: makeConfig(), store, now: new Date(OPEN_DAY.getTime() + 5000) });
  assert.equal(reads, 1);
  await getCatalog({ config: makeConfig(), store, now: new Date(OPEN_DAY.getTime() + 20000) });
  assert.equal(reads, 2);
});
