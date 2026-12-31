'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { registrationWindow, todayInPhiladelphia, offeredPasses, priceFor } = require('../src/catalog');
const { parseEventData, sharePointDay } = require('../src/eventData');
const { eventLists, day, at } = require('./helpers');

const event = (options) => parseEventData(eventLists(options));

test('price window follows the dates in the settings list, deadlines included', () => {
  const e = event();
  assert.deepEqual(registrationWindow(e, day('2027-01-14')), { state: 'not_open', window: null });
  assert.deepEqual(registrationWindow(e, day('2027-01-15')), { state: 'open', window: 'early' });
  assert.deepEqual(registrationWindow(e, day('2027-03-31')), { state: 'open', window: 'early' });
  assert.deepEqual(registrationWindow(e, day('2027-04-01')), { state: 'open', window: 'regular' });
  assert.deepEqual(registrationWindow(e, day('2027-06-30')), { state: 'open', window: 'regular' });
  assert.deepEqual(registrationWindow(e, day('2027-07-01')), { state: 'open', window: 'late' });
  assert.deepEqual(registrationWindow(e, day('2027-07-15')), { state: 'open', window: 'late' });
  assert.deepEqual(registrationWindow(e, day('2027-07-16')), { state: 'closed', window: null });
});

test('without an early-bird or late deadline, the regular price applies', () => {
  const e = event({ settings: { EarlyBirdEndsOn: '', RegularPriceEndsOn: '' } });
  assert.deepEqual(registrationWindow(e, day('2027-02-01')), { state: 'open', window: 'regular' });
  assert.deepEqual(registrationWindow(e, day('2027-07-10')), { state: 'open', window: 'regular' });
});

test('missing or badly written dates keep registration unconfigured', () => {
  assert.equal(registrationWindow(event({ settings: { RegistrationOpensOn: '' } }), day('2027-02-01')).state, 'not_configured');
  assert.equal(registrationWindow(event({ settings: { RegistrationOpensOn: '15/01/2027' } }), day('2027-02-01')).state, 'not_configured');
});

test('the day changes at midnight in Philadelphia, not in UTC', () => {
  // 03:30 UTC on April 1 is still March 31 in Philadelphia (EDT, UTC-4).
  assert.equal(todayInPhiladelphia(new Date('2027-04-01T03:30:00Z')), '2027-03-31');
  assert.equal(registrationWindow(event(), new Date('2027-04-01T03:30:00Z')).window, 'early');
});

test('ticket prices: dollars become cents, Draft rows and empty prices are not sold', () => {
  const e = event({ unpublished: ['clergy'], prices: { adult: 18000, senior: 15000, youth: 9000, child: 5000, clergy: 12000 } });
  assert.equal(e.types.find((t) => t.id === 'clergy'), undefined);
  const adult = e.types.find((t) => t.id === 'adult');
  assert.equal(priceFor(adult, 'full', 'early'), 18000);
  assert.equal(priceFor(e.types.find((t) => t.id === 'young_adult'), 'full', 'early'), null);
  assert.equal(priceFor(e.types.find((t) => t.id === 'infant'), 'full', 'late'), 0);
});

test('day passes are offered only with listed days and at least one day price', () => {
  assert.deepEqual(offeredPasses(event({ settings: { DayPassDays: '2027-07-30, 2027-07-31' } })), ['full']);
  const e = event({ settings: { DayPassDays: '2027-07-31,2027-07-30,bad' }, dayPrices: { adult: 7000 } });
  assert.deepEqual(offeredPasses(e), ['full', 'day']);
  assert.deepEqual(e.dayPassDays, ['2027-07-30', '2027-07-31']);
});

test('SharePoint date-only values give the right calendar day', () => {
  assert.equal(sharePointDay('2027-07-30T04:00:00Z'), '2027-07-30'); // site on New York time
  assert.equal(sharePointDay('2027-07-30T07:00:00Z'), '2027-07-30'); // site on Pacific time
  assert.equal(sharePointDay('2027-07-29T22:00:00Z'), '2027-07-30'); // site on Central Africa time
  assert.equal(sharePointDay('2027-07-30'), '2027-07-30');
  assert.equal(sharePointDay(''), null);
});

test('sessions and items: only Published rows with the needed fields, in schedule order', () => {
  const e = event({
    sessions: [
      { id: 3, Title: 'Afternoon', Starts: at('2027-07-30T04:00:00Z', '14:00'), SignUp: true, Capacity: 40, OpenTo: ['Adults', 'Youth'] },
      { id: 1, Title: 'Morning prayer', Starts: at('2027-07-30T04:00:00Z', '07:30'), SignUp: false },
      { id: 2, Title: 'Draft talk', Starts: at('2027-07-30T04:00:00Z', '10:00'), SignUp: true, Status: 'Draft' },
      { id: 4, Title: 'No time', Starts: at('2027-07-30T04:00:00Z', ''), SignUp: true },
    ],
    items: [
      { id: 7, Title: 'T-shirt', Price: 20, Options: 'S, M, L', StockByOption: 'S:5,M:0,XL:9' },
      { id: 8, Title: 'Free?', Price: null },
    ],
  });
  assert.deepEqual(e.sessions.map((s) => s.id), [1, 3]);
  assert.deepEqual(e.sessions[1].openTo, ['adults', 'youth']);
  assert.equal(e.sessions[1].capacity, 40);
  assert.equal(e.items.length, 1);
  assert.equal(e.items[0].priceCents, 2000);
  assert.deepEqual(e.items[0].options, ['S', 'M', 'L']);
  assert.equal(e.items[0].stockByOption, undefined);
});

test('session times: the committee may type 12-hour times; unreadable ones are left out', () => {
  const { parseTime } = require('../src/eventData');
  const cases = {
    '14:30': '14:30', '07:30': '07:30', '9:45': '09:45',
    '10:00 AM': '10:00', '6:00 PM': '18:00', '8:00PM': '20:00', '12:00 PM': '12:00', '12:00 AM': '00:00',
    '10.00 AM': '10:00', '10;00 AM': '10:00', '9 am': '09:00', '4:30 p.m.': '16:30',
    '': null, '10': null, '13:00 PM': null, '25:00': null, 'noon': null,
  };
  Object.entries(cases).forEach(([typed, expected]) => assert.equal(parseTime(typed), expected, typed));
  const e = event({ sessions: [{ id: 1, Title: 'Reception', Starts: at('2027-07-29T07:00:00Z', '6:00 PM'), Ends: at('2027-07-29T07:00:00Z', '8:00PM'), SignUp: true }] });
  assert.equal(e.sessions[0].start, '18:00');
  assert.equal(e.sessions[0].end, '20:00');
  assert.equal(e.sessions[0].day, '2027-07-29');
});

test('ticket types carry the committee\'s "who it is for" text when given', () => {
  const lists = eventLists();
  lists.ticketPrices.find((r) => r.TicketType === 'clergy').WhoEn = 'Deacons, sisters, brothers, seminarians';
  const e = parseEventData(lists);
  assert.deepEqual(e.types.find((t) => t.id === 'clergy').who, { en: 'Deacons, sisters, brothers, seminarians', fr: 'Deacons, sisters, brothers, seminarians' });
  assert.equal(e.types.find((t) => t.id === 'adult').who.en, '');
});

test('catalog: sends the committee\'s "who" text, even when only the French is filled in', async () => {
  const { getCatalog } = require('../src/handlers/catalog');
  const { createMemoryStore } = require('../src/store/memory');
  const { clearEventDataCache } = require('../src/eventData');
  const { makeConfig, makeStripe } = require('./helpers');
  const lists = eventLists();
  lists.ticketPrices.find((r) => r.TicketType === 'clergy').WhoFr = 'Diacres, religieuses, religieux, séminaristes';
  clearEventDataCache();
  const result = await getCatalog({ config: makeConfig(), stripe: makeStripe(), store: createMemoryStore(lists), now: day('2027-02-10') });
  const types = result.body.types;
  assert.deepEqual(types.find((t) => t.id === 'clergy').who, { en: '', fr: 'Diacres, religieuses, religieux, séminaristes' });
  assert.equal(types.find((t) => t.id === 'adult').who, null);
});

test('session times are read from Starts/Ends (UTC), and Philadelphia clock time comes from them', () => {
  const e = event({ sessions: [{ id: 1, Title: 'Keynote', Starts: '2027-07-30T13:00:00Z', Ends: '2027-07-30T14:30:00Z', SignUp: false }] });
  assert.equal(e.sessions[0].startsAt, '2027-07-30T13:00:00.000Z');
  assert.equal(e.sessions[0].endsAt, '2027-07-30T14:30:00.000Z');
  assert.equal(e.sessions[0].day, '2027-07-30');
  assert.equal(e.sessions[0].start, '09:00');
  assert.equal(e.sessions[0].end, '10:30');
});

test('a session without Starts is left out of the schedule', () => {
  const e = event({ sessions: [{ id: 1, Title: 'No time yet', SignUp: true }, { id: 2, Title: 'Reception', Starts: at('2027-07-29T07:00:00Z', '6:00 PM'), SignUp: true }] });
  assert.deepEqual(e.sessions.map((x) => x.id), [2]);
  assert.equal(e.sessions[0].startsAt, '2027-07-29T22:00:00.000Z');
});

test('venue time: Philadelphia clock time <-> UTC, summer and winter', () => {
  const { venueMoment, venueClock } = require('../src/venueTime');
  assert.equal(venueMoment('2027-07-29', '09:00').toISOString(), '2027-07-29T13:00:00.000Z');
  assert.equal(venueMoment('2027-01-15', '09:00').toISOString(), '2027-01-15T14:00:00.000Z');
  assert.equal(venueMoment('2027-07-29', '9am'), null);
  assert.deepEqual(venueClock('2027-07-30T00:30:00Z'), { day: '2027-07-29', time: '20:30' });
  assert.equal(venueClock('nope'), null);
});

test('date-only values read as the right day: site midnight (Pacific, Eastern, east of UTC) and noon UTC', () => {
  assert.equal(sharePointDay('2027-07-29T07:00:00Z'), '2027-07-29');
  assert.equal(sharePointDay('2027-07-29T04:00:00Z'), '2027-07-29');
  assert.equal(sharePointDay('2027-07-29T12:00:00Z'), '2027-07-29');
  assert.equal(sharePointDay('2027-07-28T23:00:00Z'), '2027-07-29');
});

test('a session ending at midnight keeps its next-day end, and 00:00 as its Philadelphia clock time', () => {
  const e = event({ sessions: [{ id: 1, Title: 'Gala', Starts: '2027-08-01T00:00:00Z', Ends: '2027-08-01T04:00:00Z', SignUp: false }] });
  assert.equal(e.sessions[0].day, '2027-07-31');
  assert.equal(e.sessions[0].start, '20:00');
  assert.equal(e.sessions[0].end, '00:00');
  assert.equal(e.sessions[0].endsAt, '2027-08-01T04:00:00.000Z');
});

test('SharePoint: a session choice takes its Philadelphia day and time from Starts (UTC)', async () => {
  const { createSharePointStore } = require('../src/store/sharepoint');
  const graph = async (path) => (path.includes('/lists/c/items?')
    ? { value: [
      { id: '1', fields: { OrderNumber: 'NAACUS27-AAAA', SessionId: 3, AttendeePosition: 1, Starts: '2027-07-31T16:30:00Z', Status: 'confirmed' } },
      { id: '2', fields: { OrderNumber: 'NAACUS27-AAAA', SessionId: 4, AttendeePosition: 1, Starts: '2027-08-01T00:00:00Z', Status: 'confirmed' } },
    ] }
    : { value: [] });
  const store = createSharePointStore(graph, { siteId: 's', sessionChoicesListId: 'c' });
  const choices = await store.getSessionChoices('NAACUS27-AAAA');
  assert.deepEqual(choices.map((c) => [c.sessionId, c.day, c.start]), [[3, '2027-07-31', '12:30'], [4, '2027-07-31', '20:00']]);
});

test('the programme lists published sessions whatever the registration state, without seat counts', async () => {
  const { getProgramme } = require('../src/handlers/catalog');
  const { clearEventDataCache } = require('../src/eventData');
  const { makeConfig, createMemoryStore } = require('./helpers');
  clearEventDataCache();
  // July 31: registration closed weeks ago, the programme still answers.
  const lists = eventLists({ sessions: [
    { id: 1, Title: 'Morning Prayer', Starts: '2027-07-31T13:00:00Z', Ends: '2027-07-31T13:45:00Z' },
    { id: 2, Title: 'Workshop', Starts: '2027-07-31T15:45:00Z', Ends: '2027-07-31T16:30:00Z', OpenTo: ['Adults'], SignUp: true, Capacity: 40 },
  ] });
  const result = await getProgramme({ config: makeConfig(), store: createMemoryStore(lists), now: day('2027-07-31') });
  assert.equal(result.status, 200);
  assert.equal(result.body.sessions.length, 2);
  const first = result.body.sessions[0];
  assert.ok(first.title && first.day && first.start);
  assert.equal('left' in first, false);
  assert.equal('capacity' in result.body.sessions[1], false);
  assert.equal(result.body.sessions[1].signUp, true);
  clearEventDataCache();
});

test('the programme stays up with registration switched off, and says unavailable without SharePoint settings', async () => {
  const { getProgramme } = require('../src/handlers/catalog');
  const { clearEventDataCache } = require('../src/eventData');
  const { makeConfig, createMemoryStore } = require('./helpers');
  const lists = eventLists({ sessions: [{ id: 1, Title: 'Morning Prayer', Starts: '2027-07-31T13:00:00Z' }] });
  clearEventDataCache();
  const off = await getProgramme({ config: makeConfig({ REGISTRATION_ENABLED: 'false', STRIPE_SECRET_KEY: '' }), store: createMemoryStore(lists) });
  assert.equal(off.status, 200);
  assert.equal(off.body.sessions.length, 1);
  clearEventDataCache();
  const none = await getProgramme({ config: makeConfig({ SHAREPOINT_SESSIONS_LIST_ID: '' }), store: createMemoryStore(lists) });
  assert.equal(none.status, 503);
  clearEventDataCache();
});
