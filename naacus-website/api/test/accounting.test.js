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
  const productIdM = lines[3].price_data.product;
  assert.match(productIdM, /^naacus27_item_7_m-[0-9a-f]{6}$/);
  assert.deepEqual(lines.map((l) => l.price_data.product), [
    'naacus27_ticket_adult_full', 'naacus27_ticket_youth_full', 'naacus27_ticket_child_full', productIdM, 'naacus27_item_8',
  ]);
  assert.ok(lines.every((l) => Number.isInteger(l.price_data.unit_amount) && !l.price_data.product_data));
  assert.equal(lines[3].price_data.unit_amount, 2000);
  const french = validOrder({ items: [{ id: 7, option: 'M', quantity: 1 }] });
  french.payer.language = 'fr';
  await createOrder({ config: makeConfig(), stripe, store, body: french, now: day('2027-02-10') });
  assert.ok(stripe.calls.sessions[1].params.line_items.every((l) => /_fr$/.test(l.price_data.product)));
  // Made once: the second order reuses the English products it shares (none here) and makes the French ones.
  assert.equal(stripe.calls.products.filter(([, id]) => id === productIdM).length, 1);
});

test('a product renamed or archived in Stripe by someone else is put right on the next order', async () => {
  const { ensureProduct } = require('../src/stripeProducts');
  const stripe = makeStripe();
  const product = { id: 'naacus27_item_8', name: 'Tote bag', metadata: {} };
  await ensureProduct(stripe, product);
  // Another server, or someone in the Stripe dashboard, renames and archives it.
  await stripe.products.update('naacus27_item_8', { name: 'Canvas', active: false });
  assert.equal(await ensureProduct(stripe, product), 'naacus27_item_8');
  const now = await stripe.products.retrieve('naacus27_item_8');
  assert.equal(now.name, 'Tote bag');
  assert.equal(now.active, true);
});

test('a slow Products answer never holds up Checkout: the line goes by name after the deadline', async () => {
  const { ensureProduct } = require('../src/stripeProducts');
  const stripe = makeStripe();
  stripe.products.retrieve = () => new Promise(() => {}); // never answers
  const logged = [];
  const started = Date.now();
  assert.equal(await ensureProduct(stripe, { id: 'naacus27_item_8', name: 'Tote bag', metadata: {} }, (m) => logged.push(m), 30), null);
  assert.ok(Date.now() - started < 1000);
  assert.match(logged[0], /no answer within 30 ms/);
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

test('sizes that read the same once simplified ("S/M", "S-M") stay separate products', () => {
  const { itemProduct } = require('../src/stripeProducts');
  const a = itemProduct({ item: { id: 7 }, option: 'S/M', language: 'en', name: 'x' }).id;
  const b = itemProduct({ item: { id: 7 }, option: 'S-M', language: 'en', name: 'x' }).id;
  assert.notEqual(a, b);
  assert.match(a, /^naacus27_item_7_s-m-[0-9a-f]{6}$/);
});

test('a product made by another order at the same moment is used, not skipped', async () => {
  const { ensureProduct } = require('../src/stripeProducts');
  const stripe = makeStripe();
  const create = stripe.products.create;
  stripe.products.create = async (params) => {
    await create(params); // the other order wins the race
    throw Object.assign(new Error('Product already exists.'), { code: 'resource_already_exists' });
  };
  assert.equal(await ensureProduct(stripe, { id: 'naacus27_item_9', name: 'Pin', metadata: {} }), 'naacus27_item_9');
});

test('renaming an item and renaming it back renames the product both times', async () => {
  const { ensureProduct } = require('../src/stripeProducts');
  const stripe = makeStripe();
  for (const name of ['Tote bag', 'Canvas tote bag', 'Tote bag']) {
    // eslint-disable-next-line no-await-in-loop
    await ensureProduct(stripe, { id: 'naacus27_item_8', name, metadata: {} });
  }
  assert.equal((await stripe.products.retrieve('naacus27_item_8')).name, 'Tote bag');
  assert.equal(stripe.calls.products.filter(([op]) => op === 'update').length, 2);
});

test('a full refund recorded before the payment keeps what was paid and when, so no discount appears', async () => {
  const store = makeStore({ items: ITEMS });
  const config = makeConfig();
  const stripe = makeStripe({ intents: { pi_9: { id: 'pi_9', metadata: {} } } });
  const { body: created } = await createOrder({ config, stripe, store, body: validOrder(), now: day('2027-02-10') });
  stripe.paymentIntents.retrieve = async () => ({ id: 'pi_9', metadata: { registrationNumber: created.number } });
  const total = (await store.getOrder(created.number)).totalCents;
  const charge = { payment_intent: 'pi_9', amount: total, amount_refunded: total, refunded: true, created: Math.floor(new Date('2027-02-11T15:00:00Z').getTime() / 1000) };
  await handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), ...signedEvent('charge.refunded', charge) });
  const order = await store.getOrder(created.number);
  assert.equal(order.status, 'refunded');
  assert.deepEqual([order.accounting.amountPaid, order.accounting.refunded, order.accounting.discountTotal, order.accounting.paidMonth], [total / 100, total / 100, 0, '2027-02']);
});

test('the month paid is when Stripe took the payment, not when the site picked it up', async () => {
  const store = makeStore({ items: ITEMS });
  const config = makeConfig();
  const stripe = makeStripe();
  const { body: created } = await createOrder({ config, stripe, store, body: validOrder(), now: day('2027-03-31') });
  const session = { id: created.session, payment_status: 'paid', status: 'complete', amount_total: 1000, payment_intent: 'pi_1', metadata: { registrationNumber: created.number } };
  // Paid at 11 pm on March 31 (Philadelphia); the event is handled after midnight.
  const event = signedEvent('checkout.session.completed', session);
  const parsed = JSON.parse(event.rawBody);
  parsed.created = Math.floor(new Date('2027-04-01T03:00:00Z').getTime() / 1000);
  const rawBody = JSON.stringify(parsed);
  const signature = require('stripe').webhooks.generateTestHeaderString({ payload: rawBody, secret: 'whsec_test_secret' });
  await handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), rawBody, signature, now: new Date('2027-04-01T09:00:00Z') });
  assert.equal((await store.getOrder(created.number)).accounting.paidMonth, '2027-03');
});

test('a refund recorded while the payment\'s accounting was being written ends with the refund shown', async () => {
  const { store, number } = await paidOrder();
  const { recordAccounting } = require('../src/accounting');
  const set = store.setAccounting;
  let first = true;
  store.setAccounting = async (n, data) => {
    if (first) { first = false; await store.changeOrder(n, () => ({ refundedCents: 2500 })); } // refund lands mid-write
    return set(n, data);
  };
  await recordAccounting(store, number);
  assert.equal((await store.getOrder(number)).accounting.refunded, 25);
});

test('the backfill includes refunded orders', async () => {
  const { backfill } = require('../scripts/backfill-accounting');
  const { store, number } = await paidOrder();
  await store.changeOrder(number, () => ({ status: 'refunded', refundedCents: 100 }));
  assert.equal((await backfill(store, { log: () => {} })).total, 1);
});

// ---- Review follow-ups: payment time, failed emails, the backfill, SharePoint writes ----

test('a failed confirmation email still leaves the paid order\'s accounting written', async () => {
  const store = makeStore({ items: ITEMS });
  const config = makeConfig();
  const stripe = makeStripe();
  const { body: created } = await createOrder({ config, stripe, store, body: validOrder(), now: day('2027-02-10') });
  const order = await store.getOrder(created.number);
  const session = { id: created.session, payment_status: 'paid', status: 'complete', amount_total: order.totalCents, payment_intent: 'pi_1', metadata: { registrationNumber: created.number } };
  const failing = async () => { throw new Error('mail down'); };
  await assert.rejects(markPaidFromSession({ config, store, sendConfirmation: failing, session, now: day('2027-02-10') }), /mail down/);
  const after = await store.getOrder(created.number);
  assert.equal(after.status, 'paid');
  assert.equal(after.confirmationSentAt, null); // Stripe's retry still sends the email
  assert.equal(after.accounting.amountPaid, order.totalCents / 100);
});

test('the confirmation page, finding the payment first, saves the charge time (its month)', async () => {
  const { getOrderStatus } = require('../src/handlers/orderStatus');
  const store = makeStore({ items: ITEMS });
  const config = makeConfig();
  const charged = Math.floor(new Date('2027-04-01T03:30:00Z').getTime() / 1000); // 11:30 pm March 31, Philadelphia
  const stripe = makeStripe({ intents: { pi_7: { id: 'pi_7', latest_charge: { id: 'ch_7', created: charged } } } });
  const { body: created } = await createOrder({ config, stripe, store, body: validOrder(), now: day('2027-03-31') });
  stripe.checkout.sessions.retrieve = async (id) => ({ id, payment_status: 'paid', status: 'complete', amount_total: 1000, payment_intent: 'pi_7', metadata: { registrationNumber: created.number } });
  await getOrderStatus({ config, stripe, store, sendConfirmation: makeMailer(), number: created.number, sessionId: created.session, now: new Date('2027-04-01T04:10:00Z') });
  const order = await store.getOrder(created.number);
  assert.equal(order.paidAt, new Date(charged * 1000).toISOString());
  assert.equal(order.accounting.paidMonth, '2027-03');
});

async function staleOrder(intents) {
  const { sweepStaleOrders } = require('../src/sweep');
  const store = makeStore({ items: ITEMS });
  const config = makeConfig();
  const stripe = makeStripe({ intents });
  const { body: created } = await createOrder({ config, stripe, store, body: validOrder(), now: day('2027-03-31') });
  // Made an hour before the sweep looks, and paid, but its webhook never came.
  await store.changeOrder(created.number, () => ({ createdAt: '2027-04-01T02:00:00.000Z' }));
  stripe.checkout.sessions.retrieve = async (id) => ({ id, payment_status: 'paid', status: 'complete', amount_total: 1000, payment_intent: 'pi_8', metadata: { registrationNumber: created.number } });
  const now = new Date('2027-04-01T05:00:00Z');
  await sweepStaleOrders({ config, stripe, store, sendConfirmation: makeMailer(), now, force: true });
  return { order: await store.getOrder(created.number), now };
}

test('the sweep confirms a payment found after midnight with the charge time, in its own month', async () => {
  const charged = Math.floor(new Date('2027-04-01T03:45:00Z').getTime() / 1000); // 11:45 pm March 31, Philadelphia
  const { order } = await staleOrder({ pi_8: { id: 'pi_8', latest_charge: { id: 'ch_8', created: charged } } });
  assert.equal(order.status, 'paid');
  assert.equal(order.paidAt, new Date(charged * 1000).toISOString());
  assert.equal(order.accounting.paidMonth, '2027-03');
});

test('the sweep still confirms the order, at its own time, when the payment can\'t be read', async () => {
  const intents = new Proxy({}, { get() { throw new Error('restricted key'); } });
  const { order, now } = await staleOrder(intents);
  assert.equal(order.status, 'paid');
  assert.equal(order.paidAt, now.toISOString());
  assert.equal(order.accounting.paidMonth, '2027-04');
});

test('the backfill recovers what was paid, and when, on an old order refunded before its payment was saved', async () => {
  const { backfill } = require('../scripts/backfill-accounting');
  const store = makeStore({ items: ITEMS });
  const config = makeConfig();
  const charged = Math.floor(new Date('2027-02-11T15:00:00Z').getTime() / 1000);
  const stripe = makeStripe({ intents: { pi_old: { id: 'pi_old', amount_received: 5000, latest_charge: { id: 'ch_old', amount: 5000, created: charged } } } });
  const { body: created } = await createOrder({ config, stripe, store, body: validOrder(), now: day('2027-02-10') });
  // As the old handler left it: refunded, with no amount paid or payment time.
  await store.changeOrder(created.number, () => ({ status: 'refunded', refundedCents: 5000, stripePaymentIntentId: 'pi_old', amountPaidCents: null, paidAt: null }));
  const result = await backfill(store, { stripe, log: () => {} });
  assert.deepEqual(result, { done: 1, failed: 0, total: 1 });
  const order = await store.getOrder(created.number);
  assert.equal(order.amountPaidCents, 5000);
  assert.equal(order.paidAt, new Date(charged * 1000).toISOString());
  assert.deepEqual([order.accounting.amountPaid, order.accounting.refunded, order.accounting.paidMonth], [50, 50, '2027-02']);
  // Without a Stripe key it says what is missing and still writes the rest.
  const logged = [];
  await store.changeOrder(created.number, () => ({ amountPaidCents: null, paidAt: null }));
  await backfill(store, { log: (m) => logged.push(m) });
  assert.ok(logged.some((m) => /STRIPE_SECRET_KEY/.test(m)));
});

test('SharePoint: accounting goes on each attendee by position and each item line, then on the order row', async () => {
  const { createSharePointStore } = require('../src/store/sharepoint');
  const calls = [];
  const graph = async (path, options = {}) => {
    calls.push([options.method || 'GET', decodeURIComponent(path), options.body]);
    if (path.includes('/lists/o/items?')) return { value: [{ id: '50', fields: { Title: 'NAACUS27-7KQ2MD', Status: 'paid' } }] };
    if (path.includes('/lists/a/items?')) return { value: [{ id: '61', fields: { OrderNumber: 'NAACUS27-7KQ2MD', Position: 2 } }, { id: '60', fields: { OrderNumber: 'NAACUS27-7KQ2MD', Position: 1 } }] };
    return {};
  };
  const store = createSharePointStore(graph, { siteId: 's', ordersListId: 'o', attendeesListId: 'a', itemOrdersListId: 'i' });
  await store.setAccounting('NAACUS27-7KQ2MD', {
    order: { ticketsTotal: 300, itemsTotal: 32, discountTotal: 0, amountPaid: 332, refunded: 0, paidMonth: '2027-02' },
    attendees: [{ position: 1, ticketPrice: 200, pricePeriod: 'Early-bird' }, { position: 2, ticketPrice: 100, pricePeriod: 'Early-bird' }],
    items: [{ id: '90', itemName: 'Tote bag', lineTotal: 12 }, { id: '91', itemName: 'Conference T-shirt · M', lineTotal: 20 }],
  });
  const patches = calls.filter(([m]) => m === 'PATCH');
  assert.deepEqual(patches.map(([, p, body]) => [p, body]), [
    ['/sites/s/lists/a/items/61/fields', { TicketPrice: 100, PricePeriod: 'Early-bird' }],
    ['/sites/s/lists/a/items/60/fields', { TicketPrice: 200, PricePeriod: 'Early-bird' }],
    ['/sites/s/lists/i/items/90/fields', { ItemName: 'Tote bag', LineTotal: 12 }],
    ['/sites/s/lists/i/items/91/fields', { ItemName: 'Conference T-shirt · M', LineTotal: 20 }],
    ['/sites/s/lists/o/items/50/fields', { TicketsTotal: 300, ItemsTotal: 32, DiscountTotal: 0, AmountPaid: 332, Refunded: 0, PaidMonth: '2027-02' }],
  ]);
  // The order row is written last, once every line has its figures.
  assert.equal(patches.at(-1)[1], '/sites/s/lists/o/items/50/fields');
});

test('SharePoint: the backfill lists paid and refunded orders only, by number', async () => {
  const { createSharePointStore } = require('../src/store/sharepoint');
  let asked = '';
  const graph = async (path) => {
    asked = decodeURIComponent(path);
    return { value: [{ id: '1', fields: { Title: 'NAACUS27-AAAAAA' } }, { id: '2', fields: { Title: 'NAACUS27-BBBBBB' } }] };
  };
  const numbers = await createSharePointStore(graph, { siteId: 's', ordersListId: 'o' }).listAccountingOrderNumbers();
  assert.deepEqual(numbers, ['NAACUS27-AAAAAA', 'NAACUS27-BBBBBB']);
  assert.match(asked, /^\/sites\/s\/lists\/o\/items\?/);
  assert.match(asked, /\$filter=fields\/Status eq 'paid' or fields\/Status eq 'refunded'/);
  assert.match(asked, /fields\(\$select=Title\)/);
});

test('a product request that missed its deadline changes nothing in Stripe when its answer finally comes', async () => {
  const { ensureProduct } = require('../src/stripeProducts');
  const stripe = makeStripe();
  await ensureProduct(stripe, { id: 'naacus27_item_8', name: 'Tote bag', metadata: {} });
  let answer;
  const retrieve = stripe.products.retrieve;
  stripe.products.retrieve = (id) => new Promise((resolve) => { answer = () => resolve(retrieve(id)); });
  // An old request, with the old name, misses its deadline...
  assert.equal(await ensureProduct(stripe, { id: 'naacus27_item_8', name: 'Old name', metadata: {} }, () => {}, 20), null);
  answer();
  await new Promise((r) => setTimeout(r, 20));
  // ...and when Stripe finally answers it, the product keeps its name.
  assert.equal((await retrieve('naacus27_item_8')).name, 'Tote bag');
  assert.equal(stripe.calls.products.filter(([op]) => op === 'update').length, 0);
});

test('the charge-time lookup asks Stripe once, quickly, with no retries', async () => {
  const { chargeTime } = require('../src/handlers/payment');
  let options;
  const stripe = { paymentIntents: { retrieve: async (id, params, opts) => { options = opts; return { latest_charge: { created: 1 } }; } } };
  await chargeTime(stripe, { payment_intent: 'pi_1' });
  assert.deepEqual(options, { timeout: 3000, maxNetworkRetries: 0 });
});

test('an update Stripe finishes after the deadline is followed by the newer name', async () => {
  const { ensureProduct } = require('../src/stripeProducts');
  const stripe = makeStripe();
  await ensureProduct(stripe, { id: 'naacus27_item_9', name: 'Cap', metadata: {} });
  const update = stripe.products.update;
  let finish;
  stripe.products.update = (id, params) => new Promise((resolve) => { finish = () => resolve(update(id, params)); });
  // An old request sends its rename before the deadline, but Stripe finishes it late...
  const old = ensureProduct(stripe, { id: 'naacus27_item_9', name: 'Old cap', metadata: {} }, () => {}, 20);
  await new Promise((r) => setTimeout(r, 5));
  const oldFinish = finish;
  assert.equal(await old, null);
  // ...after a newer order has renamed the product.
  stripe.products.update = update;
  assert.equal(await ensureProduct(stripe, { id: 'naacus27_item_9', name: 'NAACUS cap', metadata: {} }), 'naacus27_item_9');
  oldFinish();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal((await stripe.products.retrieve('naacus27_item_9')).name, 'NAACUS cap');
});
