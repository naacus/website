'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isDonation, recordDonation, refundDonation } = require('../src/outreach/donations');
const { handleWebhook } = require('../src/handlers/webhook');
const { createMemoryOutreachStore } = require('../src/outreach/store');
const { clearOutreachCache } = require('../src/outreach/handlers');

const NOW = new Date('2027-03-01T15:00:00Z');
// Stripe: the line items, and the Checkout Session behind a payment (pi_1… = gifts, pi_order = an order).
const stripe = {
  checkout: {
    sessions: {
      listLineItems: async () => ({ data: [{ description: '2027 Convention' }] }),
      list: async ({ payment_intent: pi }) => ({ data: [{ id: 'cs', client_reference_id: pi === 'pi_order' ? 'NAACUS-2027-ABC' : 'donation-TX' }] }),
    },
  },
};
const session = (ref, extra = {}) => ({
  id: 'cs_1', client_reference_id: ref, payment_status: 'paid', amount_total: 5000, payment_intent: 'pi_1', created: 1803000000, livemode: true, ...extra,
});

test('isDonation: only the Donate page references', () => {
  assert.equal(isDonation({ client_reference_id: 'donation' }), true);
  assert.equal(isDonation({ client_reference_id: 'donation-PA' }), true);
  assert.equal(isDonation({ client_reference_id: 'donation-OUT' }), true);
  assert.equal(isDonation({ client_reference_id: 'NAACUS-2027-ABC' }), false);
  assert.equal(isDonation({ client_reference_id: 'donation-pa' }), false);
  assert.equal(isDonation({}), false);
});

test('recordDonation: amount from Stripe, region from the state, once per payment', async () => {
  clearOutreachCache();
  const outreachStore = createMemoryOutreachStore();
  await recordDonation({ stripe, outreachStore, session: session('donation-PA'), now: NOW });
  await recordDonation({ stripe, outreachStore, session: session('donation-PA'), now: NOW });
  assert.equal(outreachStore.donations.length, 1);
  const [d] = outreachStore.donations;
  assert.deepEqual([d.payment, d.initiative, d.amount, d.state, d.region, d.test], ['pi_1', '2027 Convention', 50, 'PA', 'Northeast', false]);
  clearOutreachCache();
});

test('recordDonation: outside the U.S. = None; no state or a territory; test mode; unpaid waits', async () => {
  clearOutreachCache();
  const outreachStore = createMemoryOutreachStore();
  await recordDonation({ stripe, outreachStore, session: session('donation-OUT', { payment_intent: 'pi_a' }), now: NOW });
  await recordDonation({ stripe, outreachStore, session: session('donation', { payment_intent: 'pi_b', livemode: false }), now: NOW });
  await recordDonation({ stripe, outreachStore, session: session('donation-PR', { payment_intent: 'pi_c' }), now: NOW });
  const res = await recordDonation({ stripe, outreachStore, session: session('donation-TX', { payment_intent: 'pi_d', payment_status: 'unpaid' }), now: NOW });
  assert.equal(res.handled, false);
  assert.deepEqual(outreachStore.donations.map((d) => [d.state, d.region, d.test]), [['OUT', 'None', false], ['', '', true], ['PR', 'None', false]]);
  clearOutreachCache();
});

test('refundDonation keeps the largest refund; other payments are not gifts; an unrecorded gift is retried', async () => {
  clearOutreachCache();
  const outreachStore = createMemoryOutreachStore();
  await recordDonation({ stripe, outreachStore, session: session('donation-TX'), now: NOW });
  assert.equal(await refundDonation({ stripe, outreachStore, charge: { payment_intent: 'pi_1', amount_refunded: 2000 } }), true);
  await refundDonation({ stripe, outreachStore, charge: { payment_intent: 'pi_1', amount_refunded: 1000 } });
  assert.equal(outreachStore.donations[0].refunded, 20);
  assert.equal(await refundDonation({ stripe, outreachStore, charge: { payment_intent: 'pi_order', amount_refunded: 1 } }), false);
  // A gift's refund that arrives before the gift itself: Stripe must send it again.
  await assert.rejects(refundDonation({ stripe, outreachStore, charge: { payment_intent: 'pi_new', amount_refunded: 1 } }), /not recorded yet/);
  clearOutreachCache();
});

test('recordDonation retries (throws) rather than saving an incomplete or wrong row', async () => {
  const bad = (over) => recordDonation({ stripe: over.stripe || stripe, outreachStore: over.store, session: session('donation-PA'), now: NOW });
  await assert.rejects(bad({ store: null }), /not available/);
  const failingItems = { checkout: { sessions: { listLineItems: async () => { throw new Error('Stripe down'); } } } };
  const store1 = createMemoryOutreachStore();
  await assert.rejects(bad({ stripe: failingItems, store: store1 }), /Stripe down/);
  assert.equal(store1.donations.length, 0);
  const store2 = { ...createMemoryOutreachStore(), readConfig: async () => { throw new Error('Regions not read'); } };
  await assert.rejects(bad({ store: store2 }), /Regions not read/);
});

test('recordDonation keeps a region the committee named', async () => {
  const outreachStore = createMemoryOutreachStore({ regions: [{ name: 'Mid-Atlantic', states: 'PA, NJ, DE' }] });
  await recordDonation({ stripe, outreachStore, session: session('donation-PA'), now: NOW });
  await recordDonation({ stripe, outreachStore, session: session('donation-TX', { payment_intent: 'pi_tx' }), now: NOW });
  assert.deepEqual(outreachStore.donations.map((d) => d.region), ['Mid-Atlantic', 'None']);
});

test('the webhook records a donation, never as an order, and asks Stripe to retry when the list is missing', async () => {
  clearOutreachCache();
  const event = (type, object) => JSON.stringify({ type, data: { object } });
  const s = {
    ...stripe,
    webhooks: { constructEvent: (raw) => JSON.parse(raw) },
  };
  const store = { getOrder: async () => { throw new Error('orders must not be read'); } };
  const outreachStore = createMemoryOutreachStore();
  const base = { config: { stripe: { webhookSecret: 'x' } }, stripe: s, store, signature: 'sig', now: NOW };
  const ok = await handleWebhook({ ...base, outreachStore, rawBody: event('checkout.session.completed', session('donation-CA')) });
  assert.equal(ok.status, 200);
  assert.equal(outreachStore.donations[0].region, 'West');
  assert.equal(outreachStore.donations[0].givenOn, NOW.toISOString());
  const later = createMemoryOutreachStore();
  await handleWebhook({ ...base, outreachStore: later, rawBody: JSON.stringify({ type: 'checkout.session.async_payment_succeeded', created: 1803100000, data: { object: session('donation') } }) });
  assert.equal(later.donations[0].givenOn, new Date(1803100000 * 1000).toISOString());
  const expired = await handleWebhook({ ...base, outreachStore, rawBody: event('checkout.session.expired', session('donation-CA')) });
  assert.equal(expired.status, 200);
  const noList = { ...createMemoryOutreachStore(), addDonation: async () => false };
  const retry = await handleWebhook({ ...base, outreachStore: noList, rawBody: event('checkout.session.completed', session('donation')) });
  assert.equal(retry.status, 500);
  // A gift's refund is handled without reading the registration orders.
  const refund = await handleWebhook({ ...base, outreachStore, rawBody: event('charge.refunded', { payment_intent: 'pi_1', amount_refunded: 500 }) });
  assert.equal(refund.status, 200);
  assert.equal(outreachStore.donations[0].refunded, 5);
  clearOutreachCache();
});

test('readDonations counts one row per payment, with its largest refund', async () => {
  const { createOutreachStore } = require('../src/outreach/store');
  const items = [
    { Title: 'pi_1', Payment: 'pi_1', Region: 'West', Amount: 50, Refunded: 0 },
    { Title: 'pi_1', Payment: 'pi_1', Region: 'West', Amount: 50, Refunded: 20 },
    { Title: 'pi_2', Payment: 'pi_2', Region: 'None', Amount: 10, Test: true },
  ];
  const graph = async (path) => (path.includes('/lists?')
    ? { value: [{ id: 'L1', displayName: 'Donations' }] }
    : { value: items.map((fields, i) => ({ id: String(i), fields })) });
  const store = createOutreachStore(graph, { siteId: 's' });
  assert.deepEqual(await store.readDonations(), [
    { region: 'West', amount: 50, refunded: 20, test: false },
    { region: '', amount: 10, refunded: 0, test: true },
  ]);
});
