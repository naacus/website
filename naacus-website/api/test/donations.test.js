'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isDonation, recordDonation, refundDonation } = require('../src/outreach/donations');
const { handleWebhook } = require('../src/handlers/webhook');
const { createMemoryOutreachStore } = require('../src/outreach/store');
const { clearOutreachCache } = require('../src/outreach/handlers');

const NOW = new Date('2027-03-01T15:00:00Z');
const stripe = { checkout: { sessions: { listLineItems: async () => ({ data: [{ description: '2027 Convention' }] }) } } };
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

test('refundDonation keeps the largest refund; unknown payments are not gifts', async () => {
  clearOutreachCache();
  const outreachStore = createMemoryOutreachStore();
  await recordDonation({ stripe, outreachStore, session: session('donation-TX'), now: NOW });
  assert.equal(await refundDonation({ outreachStore, charge: { payment_intent: 'pi_1', amount_refunded: 2000 } }), true);
  await refundDonation({ outreachStore, charge: { payment_intent: 'pi_1', amount_refunded: 1000 } });
  assert.equal(outreachStore.donations[0].refunded, 20);
  assert.equal(await refundDonation({ outreachStore, charge: { payment_intent: 'pi_x', amount_refunded: 1 } }), false);
  clearOutreachCache();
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
  const expired = await handleWebhook({ ...base, outreachStore, rawBody: event('checkout.session.expired', session('donation-CA')) });
  assert.equal(expired.status, 200);
  const noList = { ...createMemoryOutreachStore(), addDonation: async () => false };
  const retry = await handleWebhook({ ...base, outreachStore: noList, rawBody: event('checkout.session.completed', session('donation')) });
  assert.equal(retry.status, 500);
  clearOutreachCache();
});
