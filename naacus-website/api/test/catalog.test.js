'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { registrationWindow, todayInPhiladelphia, offeredPasses, priceFor } = require('../src/catalog');
const { parseEventData, sharePointDay } = require('../src/eventData');
const { eventLists, day } = require('./helpers');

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
      { id: 3, Title: 'Afternoon', Day: '2027-07-30T04:00:00Z', StartTime: '14:00', SignUp: true, Capacity: 40, OpenTo: ['Adults', 'Youth'] },
      { id: 1, Title: 'Morning prayer', Day: '2027-07-30T04:00:00Z', StartTime: '07:30', SignUp: false },
      { id: 2, Title: 'Draft talk', Day: '2027-07-30T04:00:00Z', StartTime: '10:00', SignUp: true, Status: 'Draft' },
      { id: 4, Title: 'No time', Day: '2027-07-30T04:00:00Z', StartTime: '', SignUp: true },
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
  assert.deepEqual(e.items[0].stockByOption, { S: 5, M: 0 });
});
