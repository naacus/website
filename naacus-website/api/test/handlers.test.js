'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getCatalog } = require('../src/handlers/catalog');
const { createOrder } = require('../src/handlers/createOrder');
const { handleWebhook } = require('../src/handlers/webhook');
const { getOrderStatus } = require('../src/handlers/orderStatus');
const {
  makeConfig, makeStripe, makeStore, signedEvent, validOrder, makeMailer, day, PRICE_TABLE,
} = require('./helpers');

const OPEN_DAY = day('2027-02-10');

async function placeOrder({ config = makeConfig(), stripe = makeStripe(), store = makeStore(), body = validOrder() } = {}) {
  const result = await createOrder({ config, stripe, store, body, now: OPEN_DAY });
  return { result, config, stripe, store };
}

test('catalog: not open when settings are missing, without saying which', async () => {
  const result = await getCatalog({ config: makeConfig({ STRIPE_SECRET_KEY: '' }), stripe: makeStripe(), store: makeStore(), now: OPEN_DAY });
  assert.equal(result.body.state, 'not_open');
  assert.equal(JSON.stringify(result.body).includes('STRIPE'), false);
});

test('catalog: open with the SharePoint prices for the current period', async () => {
  const result = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store: makeStore(), now: OPEN_DAY });
  assert.equal(result.body.state, 'open');
  assert.equal(result.body.window, 'early');
  assert.equal(result.body.earlyBirdEndsOn, '2027-03-31');
  assert.deepEqual(result.body.passes, ['full']);
  const adult = result.body.types.find((t) => t.id === 'adult');
  assert.deepEqual(adult.prices, { full: 18000 });
  assert.equal(result.body.types.find((t) => t.id === 'infant').free, true);
});

test('catalog: says it is a test while Stripe uses test keys, and not with live keys', async () => {
  const testing = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store: makeStore(), now: OPEN_DAY });
  assert.equal(testing.body.testMode, true);
  const live = await getCatalog({ config: makeConfig({ STRIPE_SECRET_KEY: 'sk_live_dummy' }), stripe: makeStripe(), store: makeStore(), now: OPEN_DAY });
  assert.equal(live.body.testMode, false);
});

test('catalog: closed after the closing date, sold out at capacity', async () => {
  const closed = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store: makeStore(), now: day('2027-07-20') });
  assert.equal(closed.body.state, 'closed');
  const store = makeStore({ settings: { TotalCapacity: '5' } });
  await store.createOrder({ number: 'NAACUS27-AAAAAA', status: 'paid', ticketCount: 5 }, []);
  const full = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store, now: OPEN_DAY });
  assert.equal(full.body.state, 'sold_out');
});

test('create order: prices come from SharePoint, never from the browser', async () => {
  const { result, stripe, store } = await placeOrder({ body: validOrder({ total: 1 }) });
  assert.equal(result.status, 201);
  assert.match(result.body.number, /^NAACUS27-[A-Z2-9]{6}$/);
  assert.match(result.body.checkoutUrl, /^https:\/\/checkout\.stripe\.com\//);
  const order = await store.getOrder(result.body.number);
  assert.equal(order.status, 'pending');
  assert.equal(order.totalCents, 2 * 18000 + 9000 + 5000);
  assert.equal(order.stripeSessionId, stripe.calls.sessions[0].id);
  const { params } = stripe.calls.sessions[0];
  assert.deepEqual(params.line_items.map((l) => [l.price_data.unit_amount, l.quantity, l.price_data.currency]), [
    [18000, 2, 'usd'], [9000, 1, 'usd'], [5000, 1, 'usd'],
  ]);
  assert.equal(params.line_items[0].price_data.product_data.name, 'NAACUS 2027 · Adult · full conference');
  assert.ok(params.expires_at > OPEN_DAY.getTime() / 1000 + 30 * 60);
  assert.equal(params.client_reference_id, result.body.number);
  assert.match(params.success_url, /\/2027\/register\/confirmation\?order=NAACUS27-[A-Z2-9]{6}&session=\{CHECKOUT_SESSION_ID\}$/);
  const people = await store.getAttendees(result.body.number);
  assert.equal(people.length, 4);
  assert.equal(people[0].badgeName, 'Joseph');
});

test('create order: the late price applies after the regular deadline', async () => {
  const config = makeConfig();
  const stripe = makeStripe();
  const store = makeStore();
  store.lists.ticketPrices.find((r) => r.TicketType === 'adult').LatePrice = 210;
  const result = await createOrder({ config, stripe, store, body: validOrder(), now: day('2027-07-05') });
  assert.equal(result.status, 201);
  assert.equal(stripe.calls.sessions[0].params.line_items[0].price_data.unit_amount, 21000);
});

test('create order: refused before opening and after closing', async () => {
  const early = await createOrder({ config: makeConfig(), stripe: makeStripe(), store: makeStore(), body: validOrder(), now: day('2027-01-01') });
  assert.deepEqual([early.status, early.body.code], [409, 'not_open']);
  const late = await createOrder({ config: makeConfig(), stripe: makeStripe(), store: makeStore(), body: validOrder(), now: day('2027-07-16') });
  assert.deepEqual([late.status, late.body.code], [409, 'closed']);
});

test('create order: field errors come back with their fields, and nothing is saved', async () => {
  const store = makeStore();
  const body = validOrder();
  body.attendees[2].lastName = '';
  const { result } = await placeOrder({ store, body });
  assert.equal(result.status, 400);
  assert.deepEqual(result.body.errors, [{ field: 'attendees.2.lastName', code: 'required' }]);
  assert.equal(await store.countTakenPlaces(), 0);
});

test('create order: a ticket type without a price is not sold', async () => {
  const { child, ...prices } = PRICE_TABLE;
  const { result } = await placeOrder({ store: makeStore({ prices }) });
  assert.equal(result.status, 400);
  assert.deepEqual(result.body.errors, [{ field: 'tickets.child', code: 'not_offered' }]);
});

test('create order: unknown promo codes are refused, known ones passed to Stripe', async () => {
  const bad = await placeOrder({ body: validOrder({ promoCode: 'NOPE' }) });
  assert.deepEqual(bad.result.body.errors, [{ field: 'promoCode', code: 'unknown' }]);
  const good = await placeOrder({ stripe: makeStripe({ promo: { code: 'CLERGY27', id: 'promo_1' } }), body: validOrder({ promoCode: 'CLERGY27' }) });
  assert.equal(good.result.status, 201);
  assert.deepEqual(good.stripe.calls.sessions[0].params.discounts, [{ promotion_code: 'promo_1' }]);
});

test('create order: refused when it would pass the capacity', async () => {
  const store = makeStore({ settings: { TotalCapacity: '10' } });
  await store.createOrder({ number: 'NAACUS27-AAAAAA', status: 'pending', ticketCount: 8 }, []);
  const { result } = await placeOrder({ store });
  assert.deepEqual([result.status, result.body.code], [409, 'sold_out']);
});

function paidSession(number, sessionId, extra = {}) {
  return {
    id: sessionId,
    payment_status: 'paid',
    amount_total: 50000,
    payment_intent: 'pi_123',
    client_reference_id: number,
    metadata: { registrationNumber: number },
    ...extra,
  };
}

test('webhook: an unsigned or altered event is refused', async () => {
  const { store, config, stripe } = await placeOrder();
  const event = signedEvent('checkout.session.completed', {});
  const result = await handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), rawBody: `${event.rawBody} `, signature: event.signature });
  assert.equal(result.status, 400);
});

test('webhook: payment marks the order paid and sends one email, even if Stripe sends it twice', async () => {
  const { result, store, config, stripe } = await placeOrder();
  const { number } = result.body;
  const sessionId = (await store.getOrder(number)).stripeSessionId;
  const mailer = makeMailer();
  const event = signedEvent('checkout.session.completed', paidSession(number, sessionId));
  assert.equal((await handleWebhook({ config, stripe, store, sendConfirmation: mailer, ...event })).status, 200);
  assert.equal((await handleWebhook({ config, stripe, store, sendConfirmation: mailer, ...event })).status, 200);
  const order = await store.getOrder(number);
  assert.equal(order.status, 'paid');
  assert.equal(order.amountPaidCents, 50000);
  assert.equal(order.stripePaymentIntentId, 'pi_123');
  assert.ok(order.confirmationSentAt);
  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0].attendees.length, 4);
});

test('webhook: a session that is not this order\'s is ignored', async () => {
  const { result, store, config, stripe } = await placeOrder();
  const { number } = result.body;
  const event = signedEvent('checkout.session.completed', paidSession(number, 'cs_test_somebodyelse00'));
  await handleWebhook({ config, stripe, store, sendConfirmation: makeMailer(), ...event });
  assert.equal((await store.getOrder(number)).status, 'pending');
});

test('webhook: a failed email is retried on the next delivery, without paying twice', async () => {
  const { result, store, config, stripe } = await placeOrder();
  const { number } = result.body;
  const sessionId = (await store.getOrder(number)).stripeSessionId;
  const event = signedEvent('checkout.session.completed', paidSession(number, sessionId));
  const failing = async () => { throw new Error('mailbox down'); };
  assert.equal((await handleWebhook({ config, stripe, store, sendConfirmation: failing, ...event })).status, 500);
  assert.equal((await store.getOrder(number)).status, 'paid');
  const mailer = makeMailer();
  assert.equal((await handleWebhook({ config, stripe, store, sendConfirmation: mailer, ...event })).status, 200);
  assert.equal(mailer.sent.length, 1);
});

test('webhook: expired sessions and refunds update the order', async () => {
  const first = await placeOrder();
  const n1 = first.result.body.number;
  await handleWebhook({ ...first, sendConfirmation: makeMailer(), ...signedEvent('checkout.session.expired', { id: 'x', metadata: { registrationNumber: n1 } }) });
  assert.equal((await first.store.getOrder(n1)).status, 'expired');

  const second = await placeOrder();
  const n2 = second.result.body.number;
  const sid = (await second.store.getOrder(n2)).stripeSessionId;
  await handleWebhook({ ...second, sendConfirmation: makeMailer(), ...signedEvent('checkout.session.completed', paidSession(n2, sid)) });
  await handleWebhook({ ...second, sendConfirmation: makeMailer(), ...signedEvent('charge.refunded', { payment_intent: 'pi_123', amount_refunded: 50000, refunded: true }) });
  const refunded = await second.store.getOrder(n2);
  assert.equal(refunded.status, 'refunded');
  assert.equal(refunded.refundedCents, 50000);
});

test('status: answers only with the payer\'s own Checkout session', async () => {
  const { result, store, config, stripe } = await placeOrder();
  const { number } = result.body;
  const wrong = await getOrderStatus({ config, stripe, store, sendConfirmation: makeMailer(), number, sessionId: 'cs_test_notthisone000' });
  assert.equal(wrong.status, 404);
  const sessionId = (await store.getOrder(number)).stripeSessionId;
  const right = await getOrderStatus({ config, stripe, store, sendConfirmation: makeMailer(), number, sessionId });
  assert.equal(right.status, 200);
  assert.equal(right.body.status, 'pending');
  assert.equal(right.body.attendees.length, 4);
  assert.equal(right.body.attendees[0].email, undefined);
});

test('status: while pending, the server asks Stripe and confirms a paid session itself', async () => {
  const store = makeStore();
  const config = makeConfig();
  const stripe = makeStripe();
  const { result } = await placeOrder({ store, config, stripe });
  const { number } = result.body;
  const sessionId = (await store.getOrder(number)).stripeSessionId;
  const paidStripe = { ...stripe, checkout: { sessions: { retrieve: async () => paidSession(number, sessionId) } } };
  const mailer = makeMailer();
  const status = await getOrderStatus({ config, stripe: paidStripe, store, sendConfirmation: mailer, number, sessionId });
  assert.equal(status.body.status, 'paid');
  assert.equal(mailer.sent.length, 1);
});

// ---- sessions and conference items ----

const FRIDAY = '2027-07-30T04:00:00Z';
const SESSIONS = [
  { id: 1, Title: 'Morning prayer', Day: FRIDAY, StartTime: '07:30', SignUp: false },
  { id: 11, Title: 'Marriage enrichment', Day: FRIDAY, StartTime: '14:00', SignUp: true, Capacity: 2, WaitingList: true, OpenTo: ['Adults'] },
  { id: 12, Title: 'Youth track', Day: FRIDAY, StartTime: '14:00', SignUp: true, Capacity: 50, OpenTo: ['Youth'] },
  { id: 13, Title: 'Liturgy workshop', Day: FRIDAY, StartTime: '14:00', SignUp: true, Capacity: 1, OpenTo: ['Adults'] },
  { id: 14, Title: 'Evening talk', Day: FRIDAY, StartTime: '19:00', SignUp: true, OpenTo: ['Everyone'] },
];
const ITEMS = [
  { id: 21, Title: 'T-shirt', TitleFr: 'T-shirt', Price: 20, Options: 'S,M,L', StockByOption: 'S:1,M:10,L:10', MaxPerOrder: 4 },
  { id: 22, Title: 'Rosary', Price: 8, Stock: 2 },
  { id: 23, Title: 'Program book', Price: 10, Stock: 0 },
];
const extrasStore = () => makeStore({ sessions: SESSIONS, items: ITEMS });

function withSessions(bySeat, items) {
  const body = validOrder(items ? { items } : {});
  Object.entries(bySeat).forEach(([i, ids]) => { body.attendees[i].sessions = ids; });
  return body;
}

test('catalog: the schedule and items, without capacity numbers', async () => {
  const store = extrasStore();
  const { body } = await getCatalog({ config: makeConfig(), store, now: OPEN_DAY });
  assert.equal(body.sessions.length, 5);
  const prayer = body.sessions.find((s) => s.id === 1);
  assert.equal(prayer.signUp, false);
  assert.equal(JSON.stringify(body.sessions).includes('capacity'), false);
  assert.equal(body.sessions.find((s) => s.id === 12).left, 50);
  assert.equal(prayer.left, null);
  const shirt = body.items.find((i) => i.id === 21);
  // Pre-orders: no stock, sold-out mark or per-order limit is shown.
  assert.deepEqual(shirt.options.find((o) => o.value === 'S'), { value: 'S' });
  assert.equal(body.items.find((i) => i.id === 23).soldOut, undefined);
  assert.equal(shirt.maxPerOrder, undefined);
});

test('create order: session choices and items are saved, priced and held', async () => {
  const store = extrasStore();
  const body = withSessions({ 0: [11, 14], 1: [13], 2: [12] }, [{ id: 21, option: 'M', quantity: 2 }, { id: 22, quantity: 1 }]);
  const { result, stripe } = await placeOrder({ store, body });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  const order = await store.getOrder(result.body.number);
  assert.equal(order.totalCents, 2 * 18000 + 9000 + 5000 + 2 * 2000 + 800);
  const choices = await store.getSessionChoices(result.body.number);
  assert.deepEqual(choices.map((c) => [c.position, c.sessionId, c.status]), [[1, 11, 'held'], [1, 14, 'held'], [2, 13, 'held'], [3, 12, 'held']]);
  const items = await store.getItemOrders(result.body.number);
  assert.deepEqual(items.map((i) => [i.label, i.quantity, i.status]), [['T-shirt · M', 2, 'held'], ['Rosary', 1, 'held']]);
  const names = stripe.calls.sessions[0].params.line_items.map((l) => l.price_data.product_data.name);
  assert.ok(names.includes('T-shirt · M'));
});

test('create order: one session per time slot, open to the person, and never the everyone items', async () => {
  const cases = [
    [{ 0: [11, 13] }, 'same_time'],
    [{ 2: [11] }, 'not_offered'], // youth in an adults-only session
    [{ 3: [14] }, 'not_offered'], // children have their own programme
    [{ 0: [1] }, 'not_offered'], // morning prayer needs no sign-up
    [{ 0: [999] }, 'not_offered'],
  ];
  for (const [bySeat, code] of cases) {
    // eslint-disable-next-line no-await-in-loop
    const { result } = await placeOrder({ store: extrasStore(), body: withSessions(bySeat) });
    assert.equal(result.status, 400);
    assert.equal(result.body.errors[0].code, code, JSON.stringify(bySeat));
  }
});

test('create order: a full session puts people on its waiting list, or refuses without one', async () => {
  const store = extrasStore();
  const first = await placeOrder({ store, body: withSessions({ 0: [11], 1: [11] }) });
  assert.equal(first.result.status, 201);
  const second = await placeOrder({ store, body: withSessions({ 0: [11] }) });
  assert.equal(second.result.status, 201);
  const choices = await store.getSessionChoices(second.result.body.number);
  assert.equal(choices[0].status, 'waiting');

  const store2 = extrasStore();
  const refused = await placeOrder({ store: store2, body: withSessions({ 0: [13], 1: [13] }) });
  assert.deepEqual(refused.result.body.errors, [{ field: 'sessions.13', code: 'session_full' }]);
  assert.equal(await store2.countTakenPlaces(), 0);
});

test('create order: item options and quantities are checked; pre-orders have no stock or per-order limit', async () => {
  const cases = [
    [[{ id: 21, quantity: 1 }], 'option_required'],
    [[{ id: 21, option: 'M', quantity: 60 }, { id: 21, option: 'L', quantity: 40 }], 'too_many'],
    [[{ id: 22, quantity: 0 }], 'invalid'],
    [[{ id: 99, quantity: 1 }], 'not_offered'],
  ];
  for (const [items, code] of cases) {
    // eslint-disable-next-line no-await-in-loop
    const { result } = await placeOrder({ store: extrasStore(), body: withSessions({}, items) });
    assert.equal(result.status, 400);
    assert.equal(result.body.errors[0].code, code, JSON.stringify(items));
  }
  // Past the old stock and per-order numbers: still accepted.
  const store = extrasStore();
  await placeOrder({ store, body: withSessions({}, [{ id: 22, quantity: 2 }]) });
  const again = await placeOrder({ store, body: withSessions({}, [{ id: 22, quantity: 12 }, { id: 23, quantity: 1 }, { id: 21, option: 'S', quantity: 5 }]) });
  assert.equal(again.result.status, 201);
});

test('payment confirms seats and items; expiry and refunds give them back', async () => {
  const store = extrasStore();
  const body = withSessions({ 0: [11], 1: [11] }, [{ id: 22, quantity: 2 }]);
  const paid = await placeOrder({ store, body });
  const n = paid.result.body.number;
  const waiting = await placeOrder({ store, body: withSessions({ 0: [11] }) });
  const sid = (await store.getOrder(n)).stripeSessionId;
  const mailer = makeMailer();
  await handleWebhook({ ...paid, sendConfirmation: mailer, ...signedEvent('checkout.session.completed', paidSession(n, sid)) });
  assert.deepEqual((await store.getSessionChoices(n)).map((c) => c.status), ['confirmed', 'confirmed']);
  assert.deepEqual((await store.getItemOrders(n)).map((i) => i.status), ['paid']);
  assert.equal(mailer.sent[0].choices.length, 2);
  assert.equal(mailer.sent[0].items.length, 1);

  const w = waiting.result.body.number;
  await handleWebhook({ ...paid, sendConfirmation: makeMailer(), ...signedEvent('checkout.session.expired', { id: 'x', metadata: { registrationNumber: w } }) });
  assert.deepEqual((await store.getSessionChoices(w)).map((c) => c.status), ['cancelled']);

  await handleWebhook({ ...paid, sendConfirmation: makeMailer(), ...signedEvent('charge.refunded', { payment_intent: 'pi_123', amount_refunded: 50000, refunded: true }) });
  assert.deepEqual(await store.countSessionsTaken(), {});
  assert.deepEqual(await store.countItemsTaken(), {});
});

test('create order: when Stripe fails, seats and items are released at once', async () => {
  const store = extrasStore();
  const { result } = await placeOrder({ store, stripe: makeStripe({ failCheckout: true }), body: withSessions({ 0: [13] }, [{ id: 22, quantity: 2 }]) });
  assert.equal(result.status, 503);
  assert.deepEqual(await store.countSessionsTaken(), {});
  assert.deepEqual(await store.countItemsTaken(), {});
});

test('status: shows each person\'s sessions and the items to pick up', async () => {
  const store = extrasStore();
  const { result, config, stripe } = await placeOrder({ store, body: withSessions({ 0: [14] }, [{ id: 21, option: 'L', quantity: 1 }]) });
  const { number } = result.body;
  const sessionId = (await store.getOrder(number)).stripeSessionId;
  const status = await getOrderStatus({ config, stripe, store, sendConfirmation: makeMailer(), number, sessionId });
  assert.deepEqual(status.body.attendees[0].sessions.map((s) => s.title), ['Evening talk']);
  assert.deepEqual(status.body.items, [{ id: 21, title: 'T-shirt · L', option: 'L', quantity: 1 }]);
});

test('create order: each person’s ethnic community is saved as readable text', async () => {
  const body = validOrder();
  body.attendees[0].community = 'NG';
  body.attendees[1].community = 'other';
  body.attendees[1].communityOther = 'Haitian';
  body.attendees[2].community = 'prefer_not';
  const { result, store } = await placeOrder({ body });
  assert.equal(result.status, 201);
  const people = await store.getAttendees(result.body.number);
  assert.deepEqual(people.map((p) => p.ethnicCommunity), ['Nigerian', 'Other: Haitian', 'Prefer not to say', '']);
});
