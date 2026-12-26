'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrder } = require('../src/handlers/createOrder');
const { markPaidFromSession } = require('../src/handlers/payment');
const desk = require('../src/handlers/checkinDesk');
const { makeConfig, makeStripe, makeStore, validOrder, makeMailer, day } = require('./helpers');

const OPEN_DAY = day('2027-02-10');
const header = (p) => Buffer.from(JSON.stringify(p)).toString('base64');
const volunteer = { email: 'helper@naacus.org' };

async function paidOrder(store, body = validOrder()) {
  const config = makeConfig();
  const { body: created } = await createOrder({ config, stripe: makeStripe(), store, body, now: OPEN_DAY });
  const session = { id: created.session, payment_status: 'paid', status: 'complete', amount_total: 1, metadata: { registrationNumber: created.number } };
  await markPaidFromSession({ config, store, sendConfirmation: makeMailer(), session, now: OPEN_DAY });
  return created.number;
}

function deskStore(extra = {}) {
  const store = makeStore({ items: [{ id: 8, Title: 'Tote bag', Price: 12 }], ...extra });
  const rows = store.lists.settings;
  rows.push({ Title: 'CheckinVolunteer', Value: 'Helper@naacus.org' }, { Title: 'CheckinVolunteer', Value: 'a@x.org, b@x.org' });
  desk.clearVolunteerCache(store);
  return store;
}

test('the signed-in person comes only from the Microsoft (aad) principal', () => {
  assert.deepEqual(desk.principalOf(header({ identityProvider: 'aad', userDetails: 'Helper@NAACUS.org' })), { email: 'helper@naacus.org' });
  assert.equal(desk.principalOf(header({ identityProvider: 'github', userDetails: 'helper' })), null);
  assert.equal(desk.principalOf('not base64 json'), null);
  assert.equal(desk.principalOf(null), null);
});

test('volunteers: one or several emails per CheckinVolunteer row, any case', () => {
  const set = desk.volunteersOf([{ Title: 'CheckinVolunteer', Value: 'A@x.org; b@x.org' }, { Title: 'Other', Value: 'c@x.org' }]);
  assert.deepEqual([...set].sort(), ['a@x.org', 'b@x.org']);
});

test('not signed in → 401; signed in but not listed → 403 with the email; listed → data', async () => {
  const store = deskStore();
  await paidOrder(store);
  assert.equal((await desk.listAttendees({ store, principal: null })).status, 401);
  const stranger = await desk.listAttendees({ store, principal: { email: 'someone@gmail.com' } });
  assert.equal(stranger.status, 403);
  assert.equal(stranger.body.email, 'someone@gmail.com');
  assert.equal(stranger.body.attendees, undefined);
  const me = await desk.whoAmI({ store, principal: { email: 'someone@gmail.com' } });
  assert.deepEqual(me.body, { email: 'someone@gmail.com', allowed: false });
  const ok = await desk.listAttendees({ store, principal: volunteer });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.attendees.length, 4);
});

test('only paid registrations are listed, and one registration can be asked for by number', async () => {
  const store = deskStore();
  const paid = await paidOrder(store);
  await createOrder({ config: makeConfig(), stripe: makeStripe(), store, body: validOrder(), now: OPEN_DAY }); // pending
  const all = await desk.listAttendees({ store, principal: volunteer });
  assert.ok(all.body.attendees.every((a) => a.orderNumber === paid));
  const one = await desk.listAttendees({ store, principal: volunteer, number: paid.toLowerCase() });
  assert.equal(one.body.attendees.length, 4);
  assert.equal((await desk.listAttendees({ store, principal: volunteer, number: 'x' })).status, 400);
});

test('checking in records the time and the volunteer; unticking clears them', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const now = Date.parse('2027-07-29T13:42:00Z');
  const on = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true }, now });
  assert.equal(on.status, 200);
  assert.equal(on.body.attendee.checkedIn, true);
  assert.equal(on.body.attendee.checkedInAt, '2027-07-29T13:42:00.000Z');
  assert.equal(on.body.attendee.checkedInBy, 'helper@naacus.org');
  const off = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: false }, now });
  assert.equal(off.body.attendee.checkedIn, false);
  assert.equal(off.body.attendee.checkedInAt, null);
});

test('items given only where there are items; strangers and unpaid people can\'t be changed', async () => {
  const store = deskStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const people = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const first = people.find((p) => p.itemsToHandOut);
  const other = people.find((p) => !p.itemsToHandOut);
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { itemsGiven: true } })).body.attendee.itemsGiven, true);
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: other.id, body: { itemsGiven: true } })).status, 409);
  assert.equal((await desk.updateAttendee({ store, principal: { email: 'x@y.org' }, id: first.id, body: { checkedIn: true } })).status, 403);
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: {} })).status, 400);
  const { body: pending } = await createOrder({ config: makeConfig(), stripe: makeStripe(), store, body: validOrder(), now: OPEN_DAY });
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: `${pending.number}-1`, body: { checkedIn: true } })).status, 404);
});
