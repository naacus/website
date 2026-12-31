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

test('a printed badge records the time and the volunteer, again on a reprint; false or nothing is refused', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const at = Date.parse('2027-07-29T13:42:00Z');
  const printed = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true }, now: at });
  assert.equal(printed.status, 200);
  assert.equal(printed.body.attendee.badgePrintedAt, '2027-07-29T13:42:00.000Z');
  assert.equal(printed.body.attendee.badgePrintedBy, 'helper@naacus.org');
  assert.ok(!printed.body.attendee.checkedIn, 'printing does not check the person in');
  const again = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true }, now: at + 60000 });
  assert.equal(again.body.attendee.badgePrintedAt, '2027-07-29T13:43:00.000Z');
  assert.equal(printed.body.attendee.badgePrints, 1);
  assert.equal(again.body.attendee.badgePrints, 2, 'a reprint counts one more badge');
  const logged = await desk.listActivity({ store, principal: volunteer, now: at + 120000 });
  assert.deepEqual(logged.body.activity.map((r) => r.action), ['badgeReprinted', 'badgePrinted'], 'both prints are in Activity, newest first');
  // A print that didn't come out takes one badge back; the last one goes back to unprinted.
  const back = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true }, now: at + 180000 });
  assert.equal(back.body.attendee.badgePrints, 1);
  assert.equal(back.body.attendee.badgePrintedAt, '2027-07-29T13:43:00.000Z');
  const none = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true }, now: at + 240000 });
  assert.equal(none.body.attendee.badgePrints, 0);
  assert.equal(none.body.attendee.badgePrintedAt, null);
  const after = await desk.listActivity({ store, principal: volunteer, now: at + 300000 });
  assert.deepEqual(after.body.activity.slice(0, 2).map((r) => r.action), ['badgeCancelled', 'badgeCancelled']);
  const nothing = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true }, now: at + 360000 });
  assert.equal(nothing.status, 200, 'cancelling with no badge printed changes nothing');
  assert.equal((await desk.listActivity({ store, principal: volunteer, now: at + 400000 })).body.activity.length, 4);
  const listed = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.id === first.id);
  assert.equal(listed.badgePrintedAt, null, 'both prints were cancelled: back to unprinted in the list too');
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: false } })).status, 400);
  assert.equal((await desk.updateAttendee({ store, principal: { email: 'someone@gmail.com' }, id: first.id, body: { badgePrinted: true } })).status, 403);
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

test('"paid" comes from the Orders list, not the copy on the attendee rows', async () => {
  const store = deskStore();
  const { body: created } = await createOrder({ config: makeConfig(), stripe: makeStripe(), store, body: validOrder(), now: OPEN_DAY });
  // The attendee rows say paid (written first) but the order write never happened.
  const rows = await store.listCheckin(created.number);
  rows.forEach((r) => { r.orderStatus = 'paid'; });
  store.listCheckin = async () => rows;
  store.getCheckin = async (id) => rows.find((r) => r.id === id) || null;
  assert.deepEqual((await desk.listAttendees({ store, principal: volunteer })).body.attendees, []);
  assert.deepEqual((await desk.listAttendees({ store, principal: volunteer, number: created.number })).body.attendees, []);
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: rows[0].id, body: { checkedIn: true } })).status, 404);
});

test('checking in someone already checked in keeps the first time and volunteer', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true }, now: Date.parse('2027-07-29T13:42:00Z') });
  const again = await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: true }, now: Date.parse('2027-07-29T15:00:00Z') });
  assert.equal(again.status, 200);
  assert.equal(again.body.attendee.checkedInAt, '2027-07-29T13:42:00.000Z');
  assert.equal(again.body.attendee.checkedInBy, 'helper@naacus.org');
});

test('a missing items line is worked out from the paid item orders, on the first person only', async () => {
  const store = deskStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 2 }] }));
  const listCheckin = store.listCheckin.bind(store);
  store.listCheckin = async (n) => (await listCheckin(n)).map((r) => ({ ...r, itemsToHandOut: undefined }));
  const people = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const holders = people.filter((p) => p.itemsToHandOut);
  assert.equal(holders.length, 1);
  assert.equal(holders[0].itemsToHandOut, '2 × Tote bag');
  assert.equal((await desk.listAttendees({ store, principal: volunteer })).body.attendees.filter((p) => p.itemsToHandOut).length, 1);
  const other = people.find((p) => !p.itemsToHandOut);
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: other.id, body: { itemsGiven: true } })).status, 409);
  const given = await desk.updateAttendee({ store, principal: volunteer, id: holders[0].id, body: { itemsGiven: true } });
  assert.equal(given.body.attendee.itemsGiven, true);
  assert.equal(given.body.attendee.itemsToHandOut, '2 × Tote bag');
});

// ---- item by item (approved mockup "hand out item by item") ----

function twoItemStore() {
  return deskStore({ items: [{ id: 8, Title: 'Tote bag', Price: 12 }, { id: 9, Title: 'Cap', Price: 10 }] });
}

test('items: each paid line comes with the first person, and is handed out on its own', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 2 }, { id: 9, quantity: 1 }] }));
  const people = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const holder = people.find((p) => p.itemLines);
  assert.equal(people.filter((p) => p.itemLines).length, 1);
  assert.deepEqual(holder.itemLines.map((l) => [l.label, l.quantity, l.pickedUp]), [['Cap', 1, false], ['Tote bag', 2, false]]);

  const [cap, tote] = holder.itemLines;
  const one = await desk.updateItemLine({ store, principal: volunteer, id: tote.id, body: { pickedUp: true } });
  assert.equal(one.status, 200);
  assert.equal(one.body.line.pickedUp, true);
  assert.ok(one.body.line.pickedUpAt);
  // One line still owed: the registration isn't "items given" yet.
  assert.equal(Boolean(one.body.attendee.itemsGiven), false);
  const two = await desk.updateItemLine({ store, principal: volunteer, id: cap.id, body: { pickedUp: true } });
  assert.equal(two.body.attendee.itemsGiven, true);
  assert.equal(two.body.attendee.itemsGivenBy, 'helper@naacus.org');
  // Undo one: owed again.
  const undo = await desk.updateItemLine({ store, principal: volunteer, id: cap.id, body: { pickedUp: false } });
  assert.equal(undo.body.line.pickedUpAt, null);
  assert.equal(undo.body.attendee.itemsGiven, false);
});

test('items: handing out a line already handed out keeps its time', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const [line] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines).itemLines;
  const first = await desk.updateItemLine({ store, principal: volunteer, id: line.id, body: { pickedUp: true } });
  await new Promise((r) => setTimeout(r, 1100)); // times are kept to the second
  const again = await desk.updateItemLine({ store, principal: volunteer, id: line.id, body: { pickedUp: true } });
  assert.equal(again.body.line.pickedUpAt, first.body.line.pickedUpAt);
});

test('items: only listed volunteers, only paid lines of paid registrations, only true or false', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const [line] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines).itemLines;
  assert.equal((await desk.updateItemLine({ store, principal: { email: 'x@y.org' }, id: line.id, body: { pickedUp: true } })).status, 403);
  assert.equal((await desk.updateItemLine({ store, principal: volunteer, id: line.id, body: { pickedUp: 'yes' } })).status, 400);
  assert.equal((await desk.updateItemLine({ store, principal: volunteer, id: 'abc', body: { pickedUp: true } })).status, 400);
  assert.equal((await desk.updateItemLine({ store, principal: volunteer, id: '99999', body: { pickedUp: true } })).status, 404);
  const { body: pending } = await createOrder({ config: makeConfig(), stripe: makeStripe(), store, body: validOrder({ items: [{ id: 8, quantity: 1 }] }), now: OPEN_DAY });
  const unpaid = (await store.getItemOrders(pending.number))[0];
  assert.equal((await desk.updateItemLine({ store, principal: volunteer, id: unpaid.id, body: { pickedUp: true } })).status, 404);
});

test('items: the older "all items given" switch hands out every line', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }, { id: 9, quantity: 1 }] }));
  const holder = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  await desk.updateAttendee({ store, principal: volunteer, id: holder.id, body: { itemsGiven: true } });
  const after = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  assert.ok(after.itemLines.every((l) => l.pickedUp));
});

test('items: the older switch turned off takes back every line, even with the flag still off', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }, { id: 9, quantity: 1 }] }));
  const holder = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  await desk.updateItemLine({ store, principal: volunteer, id: holder.itemLines[0].id, body: { pickedUp: true } });
  await desk.updateAttendee({ store, principal: volunteer, id: holder.id, body: { itemsGiven: false } });
  const after = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  assert.ok(after.itemLines.every((l) => !l.pickedUp));
});

test('items: "items given" as listed follows the lines, even if the saved flag is behind', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const holder = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  // The flag says given (another volunteer's save landed last) but the line is owed.
  await store.updateCheckin(holder.id, { itemsGiven: true });
  const listed = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  assert.equal(listed.itemsGiven, false);
  // The next line save puts the saved flag right too.
  const res = await desk.updateItemLine({ store, principal: volunteer, id: holder.itemLines[0].id, body: { pickedUp: false } });
  assert.equal(res.body.attendee.itemsGiven, false);
  assert.equal(Boolean((await store.getCheckin(holder.id)).itemsGiven), false);
});

test('items: the older switch ends with the flag the lines say, and returns it', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const holder = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  await desk.updateItemLine({ store, principal: volunteer, id: holder.itemLines[0].id, body: { pickedUp: true } });
  // Turned off from an older app while another volunteer hands the line out again: the line wins.
  store.setItemPickedUp = async () => {};
  const res = await desk.updateAttendee({ store, principal: volunteer, id: holder.id, body: { itemsGiven: false } });
  assert.equal(res.body.attendee.itemsGiven, true);
  assert.equal((await store.getCheckin(holder.id)).itemsGiven, true);
});

test('items: a saved hand-out is reported saved even if keeping "items given" in step fails', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const [line] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines).itemLines;
  store.updateCheckin = async () => { throw Object.assign(new Error('Graph PATCH failed: 503'), { status: 503 }); };
  const res = await desk.updateItemLine({ store, principal: volunteer, id: line.id, body: { pickedUp: true } });
  assert.equal(res.status, 200);
  assert.equal(res.body.line.pickedUp, true);
  assert.equal(res.body.attendee, null);
});

test('items: the hand-out time is the PickedUpAt time, not a later edit of the row', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const [line] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines).itemLines;
  const given = await desk.updateItemLine({ store, principal: volunteer, id: line.id, body: { pickedUp: true } });
  // Someone corrects the label in SharePoint later.
  const rows = await store.getItemOrders(number);
  const getItemOrders = store.getItemOrders.bind(store);
  store.getItemOrders = async (n) => (await getItemOrders(n)).map((r) => ({ ...r, changedAt: '2027-08-15T12:00:00.000Z' }));
  const [after] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines).itemLines;
  assert.ok(rows.length);
  assert.equal(after.pickedUpAt, given.body.line.pickedUpAt);
});

test('item lines: SharePoint rows keep their hand-out state and time', async () => {
  const { createSharePointStore } = require('../src/store/sharepoint');
  const item = (id, fields) => ({ id, lastModifiedDateTime: '2027-07-29T14:00:00Z', fields: { Title: 'T-shirt', OrderNumber: 'NAACUS27-7KQ2MD', ItemId: 1, Quantity: 1, UnitPriceCents: 2000, Status: 'paid', ...fields } });
  const graph = async () => ({ value: [item(1, { PickedUp: true, PickedUpAt: '2027-07-29T13:55:00Z' }), item(2, { PickedUp: false })] });
  const rows = await createSharePointStore(graph, { siteId: 's', itemOrdersListId: 'i' }).getItemOrders('NAACUS27-7KQ2MD');
  assert.deepEqual(rows.map((r) => [r.id, r.pickedUp, r.pickedUpAt]), [['1', true, '2027-07-29T13:55:00Z'], ['2', false, null]]);
});

test('who did it: each item line keeps the volunteer who handed it out', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const holder = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  const saved = await desk.updateItemLine({ store, principal: volunteer, id: holder.itemLines[0].id, body: { pickedUp: true } });
  assert.equal(saved.body.line.pickedUpBy, 'helper@naacus.org');
  const listed = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  assert.equal(listed.itemLines[0].pickedUpBy, 'helper@naacus.org');
  const undone = await desk.updateItemLine({ store, principal: { email: 'a@x.org' }, id: holder.itemLines[0].id, body: { pickedUp: false } });
  assert.equal(undone.body.line.pickedUpBy, null);
});

test('activity: every switch is logged with who and when, undone ones too, newest first', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const people = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const first = people.find((p) => p.itemLines);
  const t0 = Date.parse('2027-07-29T18:00:00Z');
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true }, now: t0 });
  await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: false }, now: t0 + 60000 });
  await desk.updateItemLine({ store, principal: volunteer, id: first.itemLines[0].id, body: { pickedUp: true }, now: t0 + 120000 });
  // Asking again for what is already saved logs nothing.
  await desk.updateItemLine({ store, principal: volunteer, id: first.itemLines[0].id, body: { pickedUp: true }, now: t0 + 180000 });
  const res = await desk.listActivity({ store, principal: volunteer, now: t0 + 240000 });
  assert.equal(res.status, 200);
  assert.equal(res.body.available, true);
  assert.deepEqual(res.body.activity.map((a) => [a.action, a.by, a.orderNumber]), [
    ['itemHandedOut', 'helper@naacus.org', number],
    ['checkInUndone', 'a@x.org', number],
    ['checkedIn', 'helper@naacus.org', number],
  ]);
  assert.equal(res.body.activity[0].item, '1 × Tote bag');
  assert.equal(res.body.activity[2].person, first.fullName);
  assert.equal((await desk.listActivity({ store, principal: { email: 'someone@gmail.com' } })).status, 403);
});

test('activity: a log that can\'t be written never stops the check-in', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const person = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees[0];
  store.appendCheckinLog = async () => { throw new Error('Graph POST failed: 503'); };
  const logged = [];
  const res = await desk.updateAttendee({ store, principal: volunteer, id: person.id, body: { checkedIn: true }, log: (m) => logged.push(m) });
  assert.equal(res.status, 200);
  assert.equal(res.body.attendee.checkedIn, true);
  assert.match(logged[0], /check-in log not written/);
});

test('activity: without the Check-in log list, the screen says so and nothing fails', async () => {
  const store = deskStore();
  store.listCheckinLog = async () => null;
  const res = await desk.listActivity({ store, principal: volunteer });
  assert.deepEqual(res.body, { available: false, activity: [], truncated: false, full: true });
});

test('who did it on SharePoint: PickedUpBy is written, and left out while the column is missing', async () => {
  const { createSharePointStore } = require('../src/store/sharepoint');
  const patches = [];
  const graph = async (path, opts = {}) => {
    if (opts.method === 'PATCH') {
      patches.push(Object.keys(opts.body).sort().join(','));
      if ('PickedUpBy' in opts.body) throw Object.assign(new Error('Graph PATCH failed: invalidRequest'), { status: 400 });
      return null;
    }
    return { id: 5, fields: { Title: 'Cap', OrderNumber: 'NAACUS27-7KQ2MD', ItemId: 9, Quantity: 1, UnitPriceCents: 1, Status: 'paid', PickedUp: true } };
  };
  await createSharePointStore(graph, { siteId: 's', itemOrdersListId: 'i' }).setItemPickedUp('5', true, 'helper@naacus.org');
  assert.deepEqual(patches, ['PickedUp,PickedUpAt,PickedUpBy', 'PickedUp,PickedUpAt']);
});

test('the Check-in log on SharePoint: one row per change, read back newest first', async () => {
  const { createSharePointStore } = require('../src/store/sharepoint');
  const posted = [];
  const graph = async (path, opts = {}) => {
    if (opts.method === 'POST') { posted.push(opts.body.fields); return {}; }
    return { value: [
      { id: 1, fields: { At: '2027-07-29T18:00:00Z', By: 'a@x.org', Action: 'checkedIn', OrderNumber: 'N', Person: 'P' } },
      { id: 2, fields: { At: '2027-07-29T18:05:00Z', By: 'b@x.org', Action: 'itemHandedOut', OrderNumber: 'N', Item: '1 × Cap' } },
    ] };
  };
  const sp = createSharePointStore(graph, { siteId: 's', checkinLogListId: 'log' });
  await sp.appendCheckinLog({ summary: 'P checked in', at: '2027-07-29T18:00:00Z', by: 'a@x.org', action: 'checkedIn', orderNumber: 'N', person: 'P' });
  assert.equal(posted[0].Title, 'P checked in');
  assert.equal(posted[0].By, 'a@x.org');
  const rows = await sp.listCheckinLog('2027-07-22T00:00:00Z');
  assert.deepEqual(rows.map((r) => r.id), ['2', '1']);
  assert.equal(await createSharePointStore(graph, { siteId: 's' }).listCheckinLog('x'), null);
});

test('activity: the older switch turned off logs the undo even when only lines changed', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }, { id: 9, quantity: 1 }] }));
  const first = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  // One of two lines handed out: the registration's "items given" is still off.
  await desk.updateItemLine({ store, principal: volunteer, id: first.itemLines[0].id, body: { pickedUp: true } });
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { itemsGiven: false } });
  const actions = (await desk.listActivity({ store, principal: volunteer })).body.activity.map((a) => a.action);
  assert.deepEqual(actions.slice(0, 2).sort(), ['itemHandedOut', 'itemsUndone']);
});

test('activity: "only me" is chosen before the limit, and a cut list says so', async () => {
  const store = deskStore();
  const rows = [];
  for (let i = 0; i < 1003; i += 1) rows.push({ id: String(i), at: new Date(Date.UTC(2027, 6, 29, 18, 0, i)).toISOString(), by: 'b@x.org', action: 'checkedIn', orderNumber: 'N', person: 'P' });
  rows.push({ id: 'mine', at: '2027-07-29T17:00:00.000Z', by: 'helper@naacus.org', action: 'checkedIn', orderNumber: 'N', person: 'Q' });
  const asked = [];
  store.listCheckinLog = async (since, { by = '', limit = 0 } = {}) => {
    asked.push({ by, limit });
    const out = rows.filter((r) => !by || r.by === by).sort((a, b) => b.at.localeCompare(a.at));
    return limit ? out.slice(0, limit) : out;
  };
  const now = Date.parse('2027-07-30T00:00:00Z');
  const all = await desk.listActivity({ store, principal: volunteer, now });
  assert.equal(all.body.activity.length, 1000);
  assert.equal(all.body.truncated, true);
  const mine = await desk.listActivity({ store, principal: volunteer, mine: true, now });
  assert.deepEqual(mine.body.activity.map((a) => a.id), ['mine']);
  assert.equal(mine.body.truncated, false);
  // SharePoint is asked for one volunteer's rows, and never for more than it can show.
  assert.deepEqual(asked, [{ by: '', limit: 1001 }, { by: 'helper@naacus.org', limit: 1001 }]);
});

test('activity: a slow log write doesn\'t hold up the save', async () => {
  const logged = [];
  const store = { appendCheckinLog: () => new Promise((resolve) => { setTimeout(resolve, 200); }) };
  const started = Date.now();
  await desk.record(store, { action: 'checkedIn', person: 'P', orderNumber: 'N' }, (m) => logged.push(m), 20);
  assert.ok(Date.now() - started < 150);
  assert.match(logged[0], /check-in log slow/);
});

test('activity: lines saved before a failure are logged; the failed one is not', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }, { id: 9, quantity: 1 }] }));
  const first = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  const real = store.setItemPickedUp.bind(store);
  let calls = 0;
  store.setItemPickedUp = async (...args) => { calls += 1; if (calls === 2) throw Object.assign(new Error('Graph PATCH failed: 503'), { status: 503 }); return real(...args); };
  await assert.rejects(desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { itemsGiven: true } }));
  const activity = (await desk.listActivity({ store, principal: volunteer })).body.activity;
  assert.equal(activity.length, 1);
  assert.equal(activity[0].action, 'itemHandedOut');
});

test('activity: phones share one copy, topped up with only the new rows', async () => {
  const store = deskStore();
  const t0 = Date.parse('2027-07-29T18:00:00Z');
  const row = (id, sec, by = 'b@x.org') => ({ id, at: new Date(t0 + sec * 1000).toISOString(), by, action: 'checkedIn', orderNumber: 'N', person: `P${id}`, item: '' });
  const log = [row('1', 0), row('2', 10)];
  const asked = [];
  store.listCheckinLog = async (since, { by = '', limit = 0 } = {}) => {
    asked.push(since);
    return log.filter((r) => r.at >= since && (!by || r.by === by)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit || undefined);
  };
  const ask = (now, after) => desk.listActivity({ store, principal: volunteer, now, after });

  const first = await ask(t0 + 20000);
  assert.deepEqual(first.body.activity.map((a) => a.id), ['2', '1']);
  assert.equal(first.body.full, true);
  // Three more phones within 10 seconds: no SharePoint read.
  await ask(t0 + 21000); await ask(t0 + 22000); await ask(t0 + 25000);
  assert.equal(asked.length, 1);

  // A new row, then a top-up: SharePoint is asked only from shortly before the newest row.
  log.push(row('3', 40));
  const later = await ask(t0 + 45000, new Date(t0 + 10000).toISOString());
  assert.equal(asked.length, 2);
  assert.equal(asked[1], new Date(t0 + 10000 - 2 * 60 * 1000).toISOString());
  assert.equal(later.body.full, false);
  assert.deepEqual(later.body.activity.map((a) => a.id), ['3', '2']);

  // A row written late with an earlier time is still picked up by the overlap.
  log.push(row('late', 35));
  const again = await ask(t0 + 60000);
  assert.deepEqual(again.body.activity.map((a) => a.id), ['3', 'late', '2', '1']);
});

test('activity: a switch saved here is shown at the next read, not 10 seconds later', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const first = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees.find((p) => p.itemLines);
  const t0 = Date.parse('2027-07-29T18:00:00Z');
  const before = await desk.listActivity({ store, principal: volunteer, now: t0 });
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true }, now: t0 + 1000 });
  const after = await desk.listActivity({ store, principal: volunteer, now: t0 + 2000 });
  assert.equal(after.body.activity.length, before.body.activity.length + 1);
  assert.equal(after.body.activity[0].action, 'checkedIn');
});

test('activity: a bad or too old "after" gives the full list', async () => {
  const store = deskStore();
  const now = Date.now();
  for (const after of ['nonsense', '2000-01-01T00:00:00Z']) {
    // eslint-disable-next-line no-await-in-loop
    const res = await desk.listActivity({ store, principal: volunteer, now, after });
    assert.equal(res.body.full, true);
  }
});

test('activity: phones asking at the same moment share one SharePoint read', async () => {
  const store = deskStore();
  let reads = 0;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  store.listCheckinLog = async () => { reads += 1; await gate; return [{ id: '1', at: new Date().toISOString(), by: 'b@x.org', action: 'checkedIn', orderNumber: 'N', person: 'P', item: '' }]; };
  const now = Date.now();
  const asks = [1, 2, 3, 4].map(() => desk.listActivity({ store, principal: volunteer, now }));
  await new Promise((r) => setImmediate(r));
  release();
  const answers = await Promise.all(asks);
  assert.equal(reads, 1);
  answers.forEach((a) => assert.equal(a.body.activity.length, 1));
});

test('activity: a switch saved during a read is topped up at the next read', async () => {
  const store = deskStore();
  const t0 = Date.parse('2027-07-29T18:00:00Z');
  const log = [{ id: '1', at: new Date(t0).toISOString(), by: 'b@x.org', action: 'checkedIn', orderNumber: 'N', person: 'P', item: '' }];
  let release = () => {};
  let hold = false;
  store.listCheckinLog = async (since) => {
    // What the log held when the read started: a row written during a slow read isn't in it.
    const snapshot = log.filter((r) => r.at >= since).sort((a, b) => b.at.localeCompare(a.at));
    if (hold) await new Promise((resolve) => { release = resolve; });
    return snapshot;
  };
  store.appendCheckinLog = async (entry) => { log.push({ id: String(log.length + 1), at: entry.at, by: entry.by, action: entry.action, orderNumber: entry.orderNumber, person: entry.person, item: '' }); };
  await desk.listActivity({ store, principal: volunteer, now: t0 + 1000 });
  hold = true;
  const slow = desk.listActivity({ store, principal: volunteer, now: t0 + 20000 });
  await new Promise((r) => setImmediate(r));
  await desk.record(store, { action: 'checkedIn', at: new Date(t0 + 20500).toISOString(), by: 'helper@naacus.org', orderNumber: 'N', person: 'Q' });
  release();
  assert.equal((await slow).body.activity.length, 1);
  hold = false;
  const next = await desk.listActivity({ store, principal: volunteer, now: t0 + 21000 });
  assert.equal(next.body.activity.length, 2);
});

test('details corrected at the desk: only names, badge name, parish, diocese; logged old → new; a printed badge waits again', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const at = Date.parse('2027-07-29T13:42:00Z');
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true }, now: at });
  const res = await desk.correctDetails({
    store, principal: volunteer, id: first.id, now: at + 60000,
    body: { details: { lastName: '  Mbala  ', badgeName: 'Jo', type: 'clergy', email: 'x@y.org' }, before: { lastName: first.lastName, badgeName: first.badgeName } },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.attendee.lastName, 'Mbala', 'spaces trimmed');
  assert.equal(res.body.attendee.badgeName, 'Jo');
  assert.equal(res.body.attendee.fullName, `${first.firstName} Mbala`);
  assert.equal(res.body.attendee.type, first.type, 'type is never changed here');
  assert.equal(res.body.attendee.email, first.email, 'email is never changed here');
  assert.equal(res.body.attendee.badgePrintedAt, null, 'the printed badge goes back to waiting');
  assert.equal(res.body.attendee.badgePrints, 1, 'its count is kept: the next print is a reprint');
  const logged = (await desk.listActivity({ store, principal: volunteer, now: at + 120000 })).body.activity[0];
  assert.equal(logged.action, 'detailsCorrected');
  assert.match(logged.item, /Last name: .* → Mbala/);
  assert.match(logged.item, /Badge name: .* → Jo/);
});

test('correcting details: empty names, too long a badge name and changes made meanwhile are refused', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const empty = await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { firstName: '   ' } } });
  assert.equal(empty.status, 400);
  assert.equal(empty.body.errors.firstName, 'required');
  const long = await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { badgeName: 'A'.repeat(31) } } });
  assert.equal(long.body.errors.badgeName, 'too_long');
  const meanwhile = await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { parish: 'St. Paul' }, before: { parish: 'Somewhere else' } } });
  assert.equal(meanwhile.status, 409);
  assert.equal(meanwhile.body.attendee.parish, first.parish, 'the latest comes back');
  const same = await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { parish: first.parish || '' } } });
  assert.deepEqual(same.body.changed, [], 'nothing changed, nothing saved');
  assert.equal((await desk.correctDetails({ store, principal: { email: 'someone@gmail.com' }, id: first.id, body: { details: { parish: 'X' } } })).status, 403);
});

test('a reprint keeps its reason in Activity; a first print or an unknown reason keeps none', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const at = Date.parse('2027-07-29T13:42:00Z');
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, reason: 'lost' }, now: at });
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, reason: 'lost' }, now: at + 1000 });
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, reason: 'stolen<script>' }, now: at + 2000 });
  const rows = (await desk.listActivity({ store, principal: volunteer, now: at + 60000 })).body.activity;
  assert.deepEqual(rows.map((r) => [r.action, r.item || '']), [['badgeReprinted', ''], ['badgeReprinted', 'lost'], ['badgePrinted', '']]);
});

test('two corrections at once: the second, based on the same read, is refused with the latest', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  // Both read the row before either writes.
  const realGet = store.getCheckin.bind(store);
  const snapshot = await realGet(first.id);
  store.getCheckin = async () => ({ ...snapshot });
  const a = await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { parish: 'St. Paul' } } });
  const b = await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { parish: 'St. Peter' } } });
  store.getCheckin = realGet;
  assert.equal(a.status, 200);
  assert.equal(b.status, 409);
  assert.equal((await realGet(first.id)).parish, 'St. Paul', 'the first correction is kept');
  assert.equal(b.body.attendee.etag, undefined, 'the version tag stays on the server');
});

test('a long correction keeps every change whole in Activity', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const details = { firstName: 'F'.repeat(60), lastName: 'L'.repeat(60), parish: 'P'.repeat(80), diocese: 'D'.repeat(80) };
  assert.equal((await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details } })).status, 200);
  const rows = (await desk.listActivity({ store, principal: volunteer, now: Date.now() + 60000 })).body.activity.filter((r) => r.action === 'detailsCorrected');
  assert.ok(rows.length > 1, 'split over several rows');
  assert.ok(rows.every((r) => r.item.length <= 255));
  const all = rows.map((r) => r.item).join(' · ');
  ['F'.repeat(60), 'L'.repeat(60), 'P'.repeat(80), 'D'.repeat(80)].forEach((v) => assert.ok(all.includes(`→ ${v}`)));
});

test('prints: a retried save counts once; a badge corrected meanwhile stays waiting; a cancel restores the state before', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const at = Date.parse('2027-07-29T13:42:00Z');
  const one = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0 }, now: at });
  const again = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0 }, now: at + 1000 });
  assert.equal(one.body.attendee.badgePrints, 1);
  assert.equal(again.status, 200);
  assert.equal(again.body.attendee.badgePrints, 1, 'the retry is not a second badge');
  // Corrected after the badge was printed with the old details: the print counts, the badge waits.
  const printed = { firstName: first.firstName, lastName: first.lastName, badgeName: first.badgeName, parish: first.parish, diocese: first.diocese };
  await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { badgeName: 'Jo' } }, now: at + 2000 });
  const old = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 1, printed }, now: at + 3000 });
  assert.equal(old.body.attendee.badgePrints, 2);
  assert.equal(old.body.attendee.badgePrintedAt, null, 'still waiting with the new details');
  // That failed replacement is cancelled: back to waiting, not to a print with old details.
  const back = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true, prints: 2, previous: { badgePrintedAt: null, badgePrintedBy: null } }, now: at + 4000 });
  assert.equal(back.body.attendee.badgePrints, 1);
  assert.equal(back.body.attendee.badgePrintedAt, null);
});

test('a print saved while a correction lands in between is decided again on the corrected row', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const printed = { firstName: first.firstName, lastName: first.lastName, badgeName: first.badgeName, parish: first.parish, diocese: first.diocese };
  // The correction commits right after the print request read the row.
  const realGet = store.getCheckin.bind(store);
  let once = true;
  store.getCheckin = async (id) => {
    const row = await realGet(id);
    if (once) { once = false; await desk.correctDetails({ store: { ...store, getCheckin: realGet }, principal: volunteer, id, body: { details: { badgeName: 'Jo' } } }); }
    return row;
  };
  const res = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0, printed } });
  store.getCheckin = realGet;
  assert.equal(res.status, 200);
  assert.equal(res.body.attendee.badgePrints, 1, 'the print counts once');
  assert.ok(!res.body.attendee.badgePrintedAt, 'the corrected badge still waits');
});

test('putting back a reprint after a correction keeps the badge waiting', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const at = Date.parse('2027-07-29T13:42:00Z');
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0 }, now: at });
  const second = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 1 }, now: at + 1000 });
  await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { badgeName: 'Jo' } }, now: at + 2000 });
  const back = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true, prints: 2, previous: { badgePrintedAt: new Date(at).toISOString(), badgePrintedBy: volunteer.email } }, now: at + 3000 });
  assert.equal(second.body.attendee.badgePrints, 2);
  assert.equal(back.body.attendee.badgePrints, 1);
  assert.equal(back.body.attendee.badgePrintedAt, null, 'still waiting with the corrected details');
});

test('a retried "put back" never cancels a later print', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const at = Date.parse('2027-07-29T13:42:00Z');
  const one = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0 }, now: at });
  const cancel = { badgeCancelled: true, prints: 1, previous: { badgePrintedAt: null, badgePrintedBy: null }, printedAt: one.body.attendee.badgePrintedAt };
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: cancel, now: at + 1000 })).body.attendee.badgePrints, 0);
  // Printed again; then the first "put back" is retried (its answer was lost).
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0 }, now: at + 2000 });
  const retry = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: cancel, now: at + 3000 });
  assert.equal(retry.status, 409);
  const row = await store.getCheckin(first.id);
  assert.equal(row.badgePrints, 1, 'the new badge is kept');
  assert.ok(row.badgePrintedAt, 'and still printed');
});

test('two Badges computers printing the same person: both prints count; a print mixed with a switch is refused', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const at = Date.parse('2027-07-29T13:42:00Z');
  const other = { email: 'a@x.org' };
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0 }, now: at });
  const second = await desk.updateAttendee({ store, principal: other, id: first.id, body: { badgePrinted: true, prints: 0 }, now: at + 5000 });
  assert.equal(second.body.attendee.badgePrints, 2, 'the other computer printed one too');
  const mixed = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, checkedIn: true } });
  assert.equal(mixed.status, 400);
  assert.equal(mixed.body.code, 'mixed');
});

test('print IDs: a retried print counts once, a retried put back is acknowledged, and an old put back never touches a newer print, even after a correction', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const at = Date.parse('2027-07-29T13:42:00Z');
  const A = 'aaaaaaaa-1111', B = 'bbbbbbbb-2222';
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0, printId: A }, now: at });
  const again = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0, printId: A }, now: at + 600000 });
  assert.equal(again.body.attendee.badgePrints, 1, 'same ID: counted once, even 10 minutes later');
  const cancelA = { badgeCancelled: true, prints: 1, printId: A, previous: { badgePrintedAt: null, badgePrintedBy: null, badgePrintId: '' } };
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: cancelA, now: at + 1000 })).body.attendee.badgePrints, 0);
  const retry1 = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: cancelA, now: at + 2000 });
  assert.equal(retry1.status, 200, 'a put back already done is acknowledged');
  assert.equal(retry1.body.attendee.badgePrints, 0);
  // Printed again (B), details corrected, then the old put back is retried once more.
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0, printId: B }, now: at + 3000 });
  await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { badgeName: 'Jo' } }, now: at + 4000 });
  const retry2 = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: cancelA, now: at + 5000 });
  assert.equal(retry2.status, 409);
  assert.equal((await store.getCheckin(first.id)).badgePrints, 1, 'print B is kept');
});

test('a late print retry after its put back changes nothing', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const A = 'aaaaaaaa-3333';
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0, printId: A } });
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true, prints: 1, printId: A, previous: { badgePrintedAt: null, badgePrintedBy: null, badgePrintId: '' } } });
  const late = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0, printId: A } });
  assert.equal(late.status, 200);
  assert.equal(late.body.attendee.badgePrints, 0, 'still waiting to print');
  assert.ok(!late.body.attendee.badgePrintedAt);
});

test('a switch already saved by someone else reports changed: false (no Undo offered)', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const one = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true } });
  const two = await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: true } });
  assert.equal(one.body.changed, true);
  assert.equal(two.body.changed, false);
});

test('two volunteers at once: only one save counts as changed (check-in and hand-out)', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const both = await Promise.all([
    desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true } }),
    desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: true } }),
  ]);
  assert.deepEqual(both.map((r) => r.status), [200, 200]);
  assert.equal(both.filter((r) => r.body.changed).length, 1);
  const withItems = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const line = (await desk.listAttendees({ store, principal: volunteer, number: withItems })).body.attendees.find((p) => p.itemLines).itemLines[0];
  {
    const two = await Promise.all([
      desk.updateItemLine({ store, principal: volunteer, id: line.id, body: { pickedUp: true } }),
      desk.updateItemLine({ store, principal: { email: 'a@x.org' }, id: line.id, body: { pickedUp: true } }),
    ]);
    assert.deepEqual(two.map((r) => r.status), [200, 200]);
    assert.equal(two.filter((r) => r.body.changed).length, 1);
  }
});

// Restored times are kept to the second (SharePoint's precision).
const toSecond = (iso) => Math.floor(Date.parse(iso) / 1000);

test('two computers print A then B, B is put back: A stays the valid badge (restored from the server)', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const A = 'aaaaaaaa-5555', B = 'bbbbbbbb-6666';
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0, printId: A } });
  const a = await store.getCheckin(first.id);
  await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { badgePrinted: true, prints: 0, printId: B } });
  const back = await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { badgeCancelled: true, prints: 2, printId: B, previous: { badgePrintedAt: null, badgePrintedBy: null, badgePrintId: '' } } });
  assert.equal(back.status, 200);
  const now = await store.getCheckin(first.id);
  assert.equal(now.badgePrints, 1);
  assert.equal(toSecond(now.badgePrintedAt), toSecond(a.badgePrintedAt), 'A is still the badge on record');
  assert.equal(now.badgePrintedBy, volunteer.email);
  // A can still be put back afterwards.
  const backA = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true, prints: 1, printId: A } });
  assert.equal(backA.status, 200);
  assert.equal((await store.getCheckin(first.id)).badgePrints, 0);
});

test('an Undo is refused when someone else cleared and redid the action meanwhile', async () => {
  const store = deskStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const people = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const first = people[0];
  const mine = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true }, now: Date.parse('2027-07-29T13:00:00Z') });
  await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: false } });
  await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: true }, now: Date.parse('2027-07-29T13:00:05Z') });
  const undo = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: false, undoOf: { checkedInAt: mine.body.attendee.checkedInAt } } });
  assert.equal(undo.status, 409);
  assert.equal((await store.getCheckin(first.id)).checkedIn, true);
  const line = people.find((p) => p.itemLines).itemLines[0];
  const handed = await desk.updateItemLine({ store, principal: volunteer, id: line.id, body: { pickedUp: true } });
  await desk.updateItemLine({ store, principal: { email: 'a@x.org' }, id: line.id, body: { pickedUp: false } });
  await new Promise((r) => setTimeout(r, 1100)); // times are kept to the second
  await desk.updateItemLine({ store, principal: { email: 'a@x.org' }, id: line.id, body: { pickedUp: true } });
  const undoLine = await desk.updateItemLine({ store, principal: volunteer, id: line.id, body: { pickedUp: false, undoOf: { pickedUpAt: handed.body.line.pickedUpAt } } });
  assert.equal(undoLine.status, 409);
  // The Undo of an action still current works.
  const ok = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: false, undoOf: { checkedInAt: (await store.getCheckin(first.id)).checkedInAt } } });
  assert.equal(ok.status, 200);
});

test('A valid, B and C reprinted then both put back: A is the badge on record again', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const [A, B, C] = ['aaaaaaaa-7777', 'bbbbbbbb-8888', 'cccccccc-9999'];
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 0, printId: A } });
  const atA = (await store.getCheckin(first.id)).badgePrintedAt;
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 1, printId: B, reason: 'lost' } });
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: 2, printId: C, reason: 'lost' } });
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true, prints: 3, printId: C } })).status, 200);
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true, prints: 2, printId: B } })).status, 200);
  const now = await store.getCheckin(first.id);
  assert.equal(now.badgePrints, 1);
  assert.equal(toSecond(now.badgePrintedAt), toSecond(atA));
  assert.ok(now.badgePrintId.length <= 255);
});

test('Undo of an "off" is refused once the row changed since (version)', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true } });
  const off = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: false } });
  assert.ok(off.body.version);
  await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: true } });
  await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: false } });
  const undo = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true, undoOf: { version: off.body.version } } });
  assert.equal(undo.status, 409);
  const off2 = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true } });
  const off3 = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: false } });
  assert.ok(off2.body.changed);
  assert.equal((await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true, undoOf: { version: off3.body.version } } })).status, 200);
});

test('print IDs: a retry of any earlier print is recognised; badges made before a correction are never restored', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const [A, B, C] = ['aaaaaaaa-1212', 'bbbbbbbb-3434', 'cccccccc-5656'];
  const print = (id, prints) => desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints, printId: id, reason: prints ? 'lost' : undefined } });
  await print(A, 0); await print(B, 1); await print(C, 2);
  const retryA = await print(A, 0);
  assert.equal(retryA.status, 200);
  assert.equal((await store.getCheckin(first.id)).badgePrints, 3, 'A counted once');
  // A and B valid, details corrected, C printed then put back: back to Waiting to print.
  const store2 = deskStore();
  const n2 = await paidOrder(store2);
  const [p2] = (await desk.listAttendees({ store: store2, principal: volunteer, number: n2 })).body.attendees;
  const print2 = (id, prints) => desk.updateAttendee({ store: store2, principal: volunteer, id: p2.id, body: { badgePrinted: true, prints, printId: id } });
  await print2(A, 0); await print2(B, 1);
  await desk.correctDetails({ store: store2, principal: volunteer, id: p2.id, body: { details: { badgeName: 'Jo' } } });
  await print2(C, 2);
  await desk.updateAttendee({ store: store2, principal: volunteer, id: p2.id, body: { badgeCancelled: true, prints: 3, printId: C } });
  const now = await store2.getCheckin(p2.id);
  assert.equal(now.badgePrints, 2);
  assert.ok(!now.badgePrintedAt, 'waiting to print with the corrected details');
});

test('a hand-out that fails part way logs the check-in and the lines actually saved, and keeps "items given" in step', async () => {
  const store = twoItemStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }, { id: 9, quantity: 1 }] }));
  const people = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const holder = people.find((p) => p.itemLines);
  const real = store.setItemPickedUp.bind(store);
  let calls = 0;
  store.setItemPickedUp = async (...args) => { calls += 1; if (calls === 2) throw Object.assign(new Error('boom'), { status: 500 }); return real(...args); };
  await assert.rejects(desk.updateAttendee({ store, principal: volunteer, id: holder.id, body: { checkedIn: true, itemsGiven: true } }));
  const logRows = await store.listCheckinLog('2000-01-01T00:00:00Z');
  assert.deepEqual(logRows.map((r) => r.action).sort(), ['checkedIn', 'itemHandedOut']);
  const after = await store.getCheckin(holder.id);
  assert.equal(after.checkedIn, true);
  assert.notEqual(after.itemsGiven, true, 'one item is still owed');
});

test('a version-checked write whose answer was lost (then 412) counts as saved when the row holds it', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const real = store.updateCheckin.bind(store);
  store.updateCheckin = async (...args) => { await real(...args); throw Object.assign(new Error('412'), { status: 412, unsure: true }); };
  const res = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true } });
  assert.equal(res.status, 200);
  assert.equal(res.body.changed, true);
  const log = await store.listCheckinLog('2000-01-01T00:00:00Z');
  assert.ok(log.some((r) => r.action === 'checkedIn'));
  const fix = await desk.correctDetails({ store, principal: volunteer, id: first.id, body: { details: { badgeName: 'Jo' } } });
  assert.equal(fix.status, 200);
});

test('times are compared at the stored precision (SharePoint drops the milliseconds)', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const res = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true }, now: Date.parse('2027-07-29T13:00:00.123Z') });
  const sent = res.body.attendee.checkedInAt;
  await store.updateCheckin(first.id, { checkedInAt: sent.replace(/\.\d+Z$/, 'Z') });
  const undo = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: false, undoOf: { checkedInAt: sent } } });
  assert.equal(undo.status, 200);
});

test('an Undo of a check-in is refused when another volunteer redid it within the same second; a failed line read saves nothing', async () => {
  const store = deskStore();
  const number = await paidOrder(store, validOrder({ items: [{ id: 8, quantity: 1 }] }));
  const people = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const first = people[0];
  const at = Date.parse('2027-07-29T13:00:00.100Z');
  const mine = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: true }, now: at });
  await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: false }, now: at + 200 });
  await desk.updateAttendee({ store, principal: { email: 'a@x.org' }, id: first.id, body: { checkedIn: true }, now: at + 600 });
  const undo = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { checkedIn: false, undoOf: { checkedInAt: mine.body.attendee.checkedInAt, checkedInBy: mine.body.attendee.checkedInBy } } });
  assert.equal(undo.status, 409);
  const holder = people.find((p) => p.itemLines);
  store.getItemOrders = async () => { throw new Error('read failed'); };
  await assert.rejects(desk.updateAttendee({ store, principal: volunteer, id: holder.id, body: { itemsGiven: true } }));
  assert.notEqual((await store.getCheckin(holder.id)).itemsGiven, true);
});

test('UUID print IDs: A valid, reprints B, C and D all put back, A is on record again; print and cancel together refused', async () => {
  const store = deskStore();
  const number = await paidOrder(store);
  const [first] = (await desk.listAttendees({ store, principal: volunteer, number })).body.attendees;
  const ids = ['a', 'b', 'c', 'd', 'e'].map((x) => `${x.repeat(8)}-1111-4111-8111-${x.repeat(12)}`);
  for (let i = 0; i < 5; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, prints: i, printId: ids[i], ...(i ? { reason: 'lost' } : {}) } });
    // eslint-disable-next-line no-await-in-loop
    if (i === 0) var atA = (await store.getCheckin(first.id)).badgePrintedAt; // eslint-disable-line no-var, vars-on-top
  }
  assert.ok((await store.getCheckin(first.id)).badgePrintId.length <= 255);
  for (let i = 4; i >= 1; i -= 1) {
    // eslint-disable-next-line no-await-in-loop
    const back = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgeCancelled: true, prints: i + 1, printId: ids[i] } });
    assert.equal(back.status, 200, `put back ${i}`);
  }
  const now = await store.getCheckin(first.id);
  assert.equal(now.badgePrints, 1);
  assert.equal(toSecond(now.badgePrintedAt), toSecond(atA));
  const both = await desk.updateAttendee({ store, principal: volunteer, id: first.id, body: { badgePrinted: true, badgeCancelled: true } });
  assert.equal(both.status, 400);
});
