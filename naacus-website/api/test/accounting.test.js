'use strict';

// Accounting columns for the committee's views: amounts on each paid line, in dollars.

const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrder } = require('../src/handlers/createOrder');
const { markPaidFromSession } = require('../src/handlers/payment');
const { handleWebhook } = require('../src/handlers/webhook');
const { accountingFor } = require('../src/accounting');
const { makeConfig, makeStripe, makeStore, validOrder, makeMailer, signedEvent, day } = require('./helpers');

const ITEMS = [{ id: 7, Title: 'Conference T-shirt', Price: 20, Options: 'M,XL' }, { id: 8, Title: 'Tote bag', Price: 12 }];

async function paidOrder({ now = day('2027-02-10'), amountTotal } = {}) {
  const store = makeStore({ items: ITEMS });
  const config = makeConfig();
  const stripe = makeStripe();
  const body = validOrder({ items: [{ id: 7, option: 'M', quantity: 2 }, { id: 7, option: 'XL', quantity: 1 }, { id: 8, quantity: 1 }] });
  const { body: created } = await createOrder({ config, stripe, store, body, now });
  const order = await store.getOrder(created.number);
  const session = {
    id: created.session, payment_status: 'paid', status: 'complete', amount_total: amountTotal ?? order.totalCents, payment_intent: 'pi_123', metadata: { registrationNumber: created.number },
  };
  await markPaidFromSession({ config, store, sendConfirmation: makeMailer(), session, now });
  return { store, config, stripe, number: created.number, order: await store.getOrder(created.number) };
}

test('once paid: fees and items at list price, each ticket with its price and period, each item line with its total', async () => {
  const { store, number, order } = await paidOrder();
  const tickets = JSON.parse(order.ticketsJson);
  assert.ok(tickets.every((l) => l.period === 'early'));
  const feeCents = tickets.reduce((s, l) => s + l.unitAmount * l.quantity, 0);
  assert.deepEqual(order.accounting, {
    ticketsTotal: feeCents / 100, itemsTotal: 72, discountTotal: 0, amountPaid: (feeCents + 7200) / 100, refunded: 0, paidMonth: '2027-02',
  });
  const people = await store.getAttendees(number);
  const adult = tickets.find((l) => l.type === 'adult').unitAmount / 100;
  assert.deepEqual(people.map((p) => p.accounting.pricePeriod), ['Early-bird', 'Early-bird', 'Early-bird', 'Early-bird']);
  assert.equal(people[0].accounting.ticketPrice, adult);
  assert.equal(people.reduce((s, p) => s + p.accounting.ticketPrice, 0), feeCents / 100);
  const lines = await store.getItemOrders(number);
  assert.deepEqual(lines.map((l) => [l.accounting.itemName, l.option, l.accounting.lineTotal]), [
    ['Conference T-shirt', 'M', 40], ['Conference T-shirt', 'XL', 20], ['Tote bag', '', 12],
  ]);
});

test('a promo code shows as a discount; fees and items stay at list price', async () => {
  const { order } = await paidOrder({ amountTotal: 10000 });
  assert.equal(order.accounting.amountPaid, 100);
  assert.equal(order.accounting.discountTotal, order.accounting.ticketsTotal + order.accounting.itemsTotal - 100);
});

test('the month paid is Philadelphia time, and later prices carry their period', async () => {
  // 11 pm on April 30 in Philadelphia is already May 1 in UTC; regular prices by then.
  const { store, number, order } = await paidOrder({ now: new Date('2027-05-01T03:00:00Z') });
  assert.equal(order.accounting.paidMonth, '2027-04');
  assert.ok((await store.getAttendees(number)).every((p) => p.accounting.pricePeriod === 'Regular'));
});

test('a refund updates the refunded amount', async () => {
  const { store, config, stripe, number } = await paidOrder();
  await handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), ...signedEvent('charge.refunded', { payment_intent: 'pi_123', amount_refunded: 5000, refunded: false }) });
  assert.equal((await store.getOrder(number)).accounting.refunded, 50);
});

test('a failed accounting write never blocks the payment', async () => {
  const store = makeStore({ items: ITEMS });
  store.setAccounting = async () => { throw new Error('column missing'); };
  const config = makeConfig();
  const { body: created } = await createOrder({ config, stripe: makeStripe(), store, body: validOrder(), now: day('2027-02-10') });
  const mail = makeMailer();
  const session = { id: created.session, payment_status: 'paid', status: 'complete', amount_total: 1, metadata: { registrationNumber: created.number } };
  await markPaidFromSession({ config, store, sendConfirmation: mail, session, now: day('2027-02-10') });
  assert.equal((await store.getOrder(created.number)).status, 'paid');
  assert.equal(mail.sent.length, 1);
});

test('orders saved before this change: the item name comes from the line label, no period', () => {
  const result = accountingFor(
    { ticketsJson: JSON.stringify([{ type: 'adult', quantity: 1, unitAmount: 18000 }]), itemsJson: '', status: 'paid', amountPaidCents: 20000 },
    [{ position: 0, type: 'adult' }],
    [{ id: '1', itemId: 7, option: 'M', label: 'Conference T-shirt · M', quantity: 1, unitPriceCents: 2000 }],
  );
  assert.deepEqual(result.attendees, [{ position: 0, ticketPrice: 180, pricePeriod: '' }]);
  assert.deepEqual(result.items, [{ id: '1', itemName: 'Conference T-shirt', lineTotal: 20 }]);
  assert.equal(result.order.paidMonth, '');
});

// ---- Stripe products ----

test('each ticket and item size is a Stripe product, in the payer\'s language; amounts stay on the server', async () => {
  const store = makeStore({ items: ITEMS });
  const stripe = makeStripe();
  const body = validOrder({ items: [{ id: 7, option: 'M', quantity: 2 }, { id: 8, quantity: 1 }] });
  await createOrder({ config: makeConfig(), stripe, store, body, now: day('2027-02-10') });
  const lines = stripe.calls.sessions[0].params.line_items;
  assert.deepEqual(lines.map((l) => l.price_data.product), [
    'naacus27_ticket_adult_full', 'naacus27_ticket_youth_full', 'naacus27_ticket_child_full', 'naacus27_item_7_m', 'naacus27_item_8',
  ]);
  assert.ok(lines.every((l) => Number.isInteger(l.price_data.unit_amount) && !l.price_data.product_data));
  assert.equal(lines[3].price_data.unit_amount, 2000);
  const french = validOrder({ items: [{ id: 7, option: 'M', quantity: 1 }] });
  french.payer.language = 'fr';
  await createOrder({ config: makeConfig(), stripe, store, body: french, now: day('2027-02-10') });
  assert.ok(stripe.calls.sessions[1].params.line_items.every((l) => /_fr$/.test(l.price_data.product)));
  // Made once: the second order reuses the English products it shares (none here) and makes the French ones.
  assert.equal(stripe.calls.products.filter(([, id]) => id === 'naacus27_item_7_m').length, 1);
});

test('a renamed item renames its Stripe product', async () => {
  const stripe = makeStripe();
  await createOrder({ config: makeConfig(), stripe, store: makeStore({ items: ITEMS }), body: validOrder({ items: [{ id: 8, quantity: 1 }] }), now: day('2027-02-10') });
  const renamed = [ITEMS[0], { ...ITEMS[1], Title: 'Canvas tote bag' }];
  await createOrder({ config: makeConfig(), stripe, store: makeStore({ items: renamed }), body: validOrder({ items: [{ id: 8, quantity: 1 }] }), now: day('2027-02-10') });
  assert.deepEqual(stripe.calls.products.filter(([, id]) => id === 'naacus27_item_8'), [['create', 'naacus27_item_8'], ['update', 'naacus27_item_8']]);
});

test('when Stripe can\'t make a product, the line goes by name and the order still opens Checkout', async () => {
  const stripe = makeStripe();
  stripe.products.retrieve = async () => { throw Object.assign(new Error('restricted key'), { statusCode: 403 }); };
  const { status } = await createOrder({ config: makeConfig(), stripe, store: makeStore({ items: ITEMS }), body: validOrder({ items: [{ id: 8, quantity: 1 }] }), now: day('2027-02-10') });
  assert.equal(status, 201);
  const lines = stripe.calls.sessions[0].params.line_items;
  assert.ok(lines.every((l) => l.price_data.product_data && !l.price_data.product));
  assert.equal(lines.at(-1).price_data.product_data.name, 'Tote bag');
});

test('the backfill writes accounting on every paid order, once more changing nothing', async () => {
  const { backfill } = require('../scripts/backfill-accounting');
  const { store, number } = await paidOrder();
  const before = (await store.getOrder(number)).accounting;
  const result = await backfill(store, { log: () => {} });
  assert.deepEqual(result, { done: 1, failed: 0, total: 1 });
  assert.deepEqual((await store.getOrder(number)).accounting, before);
});
