'use strict';

// Conference items are pre-orders: one common last day (ItemPreorderEndsOn) for every item.

const test = require('node:test');
const assert = require('node:assert/strict');
const { getCatalog } = require('../src/handlers/catalog');
const { createOrder } = require('../src/handlers/createOrder');
const { makeConfig, makeStripe, makeStore, validOrder, day } = require('./helpers');

const ITEMS = [
  { id: 1, Title: 'Tote bag', Price: 12 },
  { id: 2, Title: 'Rosary', Price: 15, SalesEnd: '2027-02-28T05:00:00Z' },
];

test('before the pre-order date, the catalog gives the date and offers the items', async () => {
  const store = makeStore({ settings: { ItemPreorderEndsOn: '2027-03-15' }, items: ITEMS });
  const { body } = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store, now: day('2027-02-10') });
  assert.equal(body.itemsPreorderEndsOn, '2027-03-15');
  assert.equal(body.itemsClosedOn, null);
  assert.deepEqual(body.items.map((i) => i.id), [1, 2]);
});

test('the pre-order date itself is still open, Philadelphia time', async () => {
  const store = makeStore({ settings: { ItemPreorderEndsOn: '2027-03-15' }, items: ITEMS });
  // 11 pm in Philadelphia on March 15 is already March 16 in UTC.
  const { body } = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store, now: new Date('2027-03-16T03:00:00Z') });
  assert.equal(body.itemsPreorderEndsOn, '2027-03-15');
  assert.deepEqual(body.items.map((i) => i.id), [1]);
});

test('after the pre-order date, no items are offered and the catalog says when they closed', async () => {
  const store = makeStore({ settings: { ItemPreorderEndsOn: '2027-03-15' }, items: ITEMS });
  const { body } = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store, now: day('2027-03-16') });
  assert.equal(body.state, 'open');
  assert.equal(body.itemsPreorderEndsOn, null);
  assert.equal(body.itemsClosedOn, '2027-03-15');
  assert.deepEqual(body.items, []);
});

test('after the pre-order date, an order with an item is refused but tickets alone still work', async () => {
  const store = makeStore({ settings: { ItemPreorderEndsOn: '2027-03-15' }, items: ITEMS });
  const late = day('2027-03-16');
  const refused = await createOrder({ config: makeConfig(), stripe: makeStripe(), store, body: validOrder({ items: [{ id: 1, quantity: 1 }] }), now: late });
  assert.equal(refused.status, 400);
  assert.ok(refused.body.errors.some((e) => e.field === 'items.0' && e.code === 'not_offered'));
  const tickets = await createOrder({ config: makeConfig(), stripe: makeStripe(), store, body: validOrder(), now: late });
  assert.equal(tickets.status, 201);
});

test('an item’s own SalesEnd still stops it earlier than the common date', async () => {
  const store = makeStore({ settings: { ItemPreorderEndsOn: '2027-03-15' }, items: ITEMS });
  const { body } = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store, now: day('2027-03-01') });
  assert.deepEqual(body.items.map((i) => i.id), [1]);
});

test('with no pre-order date, items follow their own SalesEnd as before', async () => {
  const store = makeStore({ items: ITEMS });
  const { body } = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store, now: day('2027-03-16') });
  assert.equal(body.itemsPreorderEndsOn, null);
  assert.equal(body.itemsClosedOn, null);
  assert.deepEqual(body.items.map((i) => i.id), [1]);
});

test('a pre-order date that is not a real day offers no items, rather than none closing', async () => {
  const warn = console.warn; console.warn = () => {};
  try {
    for (const typed of ['2027/06/30', '2027-13-01', '2027-02-30']) {
      const store = makeStore({ settings: { ItemPreorderEndsOn: typed }, items: ITEMS });
      const { body } = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store, now: day('2027-02-10') });
      assert.equal(body.state, 'open', typed);
      assert.deepEqual(body.items, [], typed);
      assert.equal(body.itemsPreorderEndsOn, null, typed);
      assert.equal(body.itemsClosedOn, null, typed);
    }
  } finally { console.warn = warn; }
});
