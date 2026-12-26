'use strict';

// Pull request #133 review: day passes, free orders, races, retries and the "Back" button.

const test = require('node:test');
const assert = require('node:assert/strict');
const { getCatalog } = require('../src/handlers/catalog');
const { createOrder } = require('../src/handlers/createOrder');
const { cancelOrder } = require('../src/handlers/cancelOrder');
const { handleWebhook } = require('../src/handlers/webhook');
const { markPaidFromSession } = require('../src/handlers/payment');
const { validateOrder } = require('../src/validation');
const {
  makeConfig, makeStripe, makeStore, signedEvent, validOrder, makeMailer, day,
} = require('./helpers');

const OPEN_DAY = day('2027-02-10');
const order = async ({ config = makeConfig(), stripe = makeStripe(), store = makeStore(), body = validOrder() } = {}) => {
  const result = await createOrder({ config, stripe, store, body, now: OPEN_DAY });
  return { result, config, stripe, store };
};
const paid = (number, id, extra = {}) => ({
  id, payment_status: 'paid', status: 'complete', amount_total: 100, payment_intent: 'pi_1', metadata: { registrationNumber: number }, ...extra,
});

test('a day pass costs the day price for each day chosen', async () => {
  const store = makeStore({ settings: { DayPassDays: '2027-07-30,2027-07-31' }, dayPrices: { adult: 7000, youth: 3000, child: 2000 } });
  const body = validOrder({ pass: 'day', days: ['2027-07-30', '2027-07-31'] });
  const { result, stripe } = await order({ store, body });
  assert.equal(result.status, 201);
  const lines = stripe.calls.sessions[0].params.line_items;
  assert.equal(lines[0].price_data.unit_amount, 14000);
  assert.equal(lines[0].price_data.product_data.name, 'NAACUS 2027 · Adult · day pass · 2 days');
  assert.equal((await store.getOrder(result.body.number)).totalCents, 2 * 14000 + 6000 + 4000);
});

test('free tickets still reach Checkout, and a no-payment-required session confirms the order', async () => {
  const store = makeStore();
  const body = validOrder({
    tickets: { adult: 1, infant: 1 },
    attendees: [
      { type: 'adult', firstName: 'Joseph', lastName: 'Okafor', email: 'joseph@example.com' },
      { type: 'infant', firstName: 'Ruth', lastName: 'Okafor' },
    ],
  });
  const { result, stripe, config } = await order({ store, body });
  assert.equal(result.status, 201);
  const amounts = stripe.calls.sessions[0].params.line_items.map((l) => l.price_data.unit_amount);
  assert.deepEqual(amounts, [18000, 0]);
  const mail = makeMailer();
  const free = paid(result.body.number, result.body.session, { payment_status: 'no_payment_required', amount_total: 0, payment_intent: null });
  await markPaidFromSession({ config, store, sendConfirmation: mail, session: free });
  assert.equal((await store.getOrder(result.body.number)).status, 'paid');
  assert.equal(mail.sent.length, 1);
});

test('a failed SharePoint write releases what was already written', async () => {
  const store = makeStore({ sessions: [{ id: 1, Title: 'Vocations', Day: '2027-07-30T12:00:00Z', StartTime: '11:00', SignUp: true, Capacity: 10, OpenTo: ['Adults'] }] });
  store.createItemOrders = async () => { throw new Error('throttled'); };
  const body = validOrder({ attendees: validOrder().attendees.map((a, i) => (i === 0 ? { ...a, sessions: [1] } : a)) });
  const { result } = await order({ store, body });
  assert.equal(result.status, 503);
  assert.deepEqual(await store.countSessionsTaken(), {});
  assert.equal(await store.countTakenPlaces(), 0);
});

test('two orders racing for the last place: neither oversells', async () => {
  const store = makeStore({ settings: { TotalCapacity: '5' } });
  // The other order lands between this order's check and its write.
  const count = store.countTakenPlaces.bind(store);
  let calls = 0;
  store.countTakenPlaces = async () => {
    calls += 1;
    if (calls === 2) await store.createOrder({ number: 'NAACUS27-RACE22', status: 'pending', ticketCount: 4 }, []);
    return count();
  };
  const { result } = await order({ store });
  assert.equal(result.status, 409);
  assert.equal(result.body.code, 'sold_out');
  assert.equal(await count(), 4);
});

test('"Back" at Stripe closes the session and gives places back at once', async () => {
  const sessions = [{ id: 1, Title: 'Vocations', Day: '2027-07-30T12:00:00Z', StartTime: '11:00', SignUp: true, Capacity: 10, OpenTo: ['Adults'] }];
  const store = makeStore({ sessions });
  const body = validOrder({ attendees: validOrder().attendees.map((a, i) => (i === 0 ? { ...a, sessions: [1] } : a)) });
  const { result, stripe } = await order({ store, body });
  const { number, session } = result.body;
  assert.equal((await cancelOrder({ stripe, store, number, sessionId: 'cs_test_wrongwrongwrong' })).status, 404);
  const done = await cancelOrder({ stripe, store, number, sessionId: session });
  assert.equal(done.status, 200);
  assert.deepEqual(stripe.calls.expired, [session]);
  assert.equal((await store.getOrder(number)).status, 'cancelled');
  assert.deepEqual(await store.countSessionsTaken(), {});

  const second = await order({ store, stripe: makeStripe({ expireFails: true }) });
  const kept = await cancelOrder({ stripe: second.stripe, store, number: second.result.body.number, sessionId: second.result.body.session });
  assert.equal(kept.status, 409);
  assert.equal((await store.getOrder(second.result.body.number)).status, 'pending');
});

test('a failed bank payment releases the order; a retried expiry finishes the cleanup', async () => {
  const { result, store, config, stripe } = await order();
  const { number } = result.body;
  await handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), ...signedEvent('checkout.session.async_payment_failed', { id: 'x', metadata: { registrationNumber: number } }) });
  assert.equal((await store.getOrder(number)).status, 'cancelled');

  const next = await order({ store });
  const n2 = next.result.body.number;
  await store.updateOrder(n2, { status: 'expired' });
  await handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), ...signedEvent('checkout.session.expired', { id: 'x', metadata: { registrationNumber: n2 } }) });
  assert.equal(await store.countTakenPlaces(), 0);
});

test('a refund that comes before the payment is recorded is matched by the registration number', async () => {
  const { result, store, config } = await order();
  const { number } = result.body;
  const stripe = makeStripe({ intents: { pi_early: { id: 'pi_early', metadata: { registrationNumber: number } } } });
  const res = await handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), ...signedEvent('charge.refunded', { payment_intent: 'pi_early', amount_refunded: 100, refunded: true }) });
  assert.equal(res.status, 200);
  assert.equal((await store.getOrder(number)).status, 'refunded');

  const unknown = makeStripe({ intents: { pi_x: { id: 'pi_x', metadata: { registrationNumber: 'NAACUS27-ZZZZZZ' } } } });
  const retry = await handleWebhook({ config, stripe: unknown, store, sendConfirmation: makeMailer(), ...signedEvent('charge.refunded', { payment_intent: 'pi_x', amount_refunded: 100, refunded: true }) });
  assert.equal(retry.status, 500);
});

test('the webhook and the status check at the same moment send one email', async () => {
  const { result, store, config } = await order();
  const mail = makeMailer();
  const session = paid(result.body.number, result.body.session);
  await Promise.all([
    markPaidFromSession({ config, store, sendConfirmation: mail, session }),
    markPaidFromSession({ config, store, sendConfirmation: mail, session }),
  ]);
  assert.equal(mail.sent.length, 1);
});

test('phone numbers need seven digits, not just seven allowed characters', () => {
  const errors = validateOrder(validOrder({ payer: { ...validOrder().payer, phone: '-------' } })).errors.map((e) => e.field);
  assert.ok(errors.includes('payer.phone'));
  assert.equal(validateOrder(validOrder()).errors.length, 0);
});

test('items whose sales have ended are not offered', async () => {
  const store = makeStore({ items: [
    { id: 1, Title: 'Tote bag', Price: 12, SalesEnd: '2027-01-31T12:00:00Z' },
    { id: 2, Title: 'Rosary', Price: 15 },
  ] });
  const result = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store, now: OPEN_DAY });
  assert.deepEqual(result.body.items.map((i) => i.id), [2]);
});
