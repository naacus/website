'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateOrder } = require('../src/validation');
const { validOrder } = require('./helpers');

const fields = (result) => result.errors.map((e) => `${e.field}:${e.code}`);

test('a complete family order passes', () => {
  const result = validateOrder(validOrder());
  assert.deepEqual(result.errors, []);
  assert.equal(result.order.ticketCount, 4);
  assert.deepEqual(result.order.tickets, { adult: 2, youth: 1, child: 1 });
  assert.equal(result.order.attendees[1].dietary, 'vegetarian');
});

test('amounts sent by the browser are ignored', () => {
  const result = validateOrder(validOrder({ total: 1, amount: 1, price: 1 }));
  assert.equal(result.order.total, undefined);
  assert.equal(result.order.amount, undefined);
});

test('names, email and phone are required, and checked', () => {
  const order = validOrder();
  order.attendees[2].lastName = '  ';
  order.attendees[0].email = 'not-an-email';
  order.attendees[1].email = '';
  order.payer.phone = 'call me';
  const result = fields(validateOrder(order));
  assert.ok(result.includes('attendees.2.lastName:required'));
  assert.ok(result.includes('attendees.0.email:invalid'));
  assert.ok(result.includes('attendees.1.email:required'));
  assert.ok(result.includes('payer.phone:invalid'));
});

test('minors need an adult in the same order', () => {
  const result = fields(validateOrder(validOrder({
    tickets: { youth: 1 },
    attendees: [{ type: 'youth', firstName: 'Daniel', lastName: 'Okafor' }],
  })));
  assert.ok(result.includes('tickets:guardian_required'));
});

test('one attendee card per ticket, with the ticket types', () => {
  assert.ok(fields(validateOrder(validOrder({ tickets: { adult: 3, youth: 1, child: 1 } }))).includes('attendees:count_mismatch'));
  assert.ok(fields(validateOrder(validOrder({ tickets: { adult: 3, child: 1 } }))).includes('attendees:type_mismatch'));
});

test('ticket counts are whole numbers up to 20', () => {
  assert.ok(fields(validateOrder(validOrder({ tickets: { adult: 2.5 } }))).includes('tickets.adult:invalid'));
  assert.ok(fields(validateOrder(validOrder({ tickets: { adult: 21 } }))).includes('tickets.adult:invalid'));
  assert.ok(fields(validateOrder(validOrder({ tickets: {} , attendees: [] }))).includes('tickets:required'));
});

test('lengths are limited', () => {
  const order = validOrder();
  order.attendees[0].badgeName = 'x'.repeat(31);
  order.attendees[0].accessibility = 'x'.repeat(201);
  const result = fields(validateOrder(order));
  assert.ok(result.includes('attendees.0.badgeName:too_long'));
  assert.ok(result.includes('attendees.0.accessibility:too_long'));
});

test('an allergy needs a short note', () => {
  const order = validOrder();
  order.attendees[0].dietary = 'allergy';
  assert.ok(fields(validateOrder(order)).includes('attendees.0.dietaryNote:required'));
});

test('US and Canadian addresses need a known state or province', () => {
  const order = validOrder();
  order.payer.region = 'ZZ';
  assert.ok(fields(validateOrder(order)).includes('payer.region:invalid'));
  order.payer.country = 'CA';
  order.payer.region = 'QC';
  assert.ok(!fields(validateOrder(order)).some((f) => f.startsWith('payer.region')));
  order.payer.country = 'OTHER';
  order.payer.region = 'Kinshasa';
  assert.ok(!fields(validateOrder(order)).some((f) => f.startsWith('payer.region')));
});

test('the emergency contact differs from the payer when the payer is the only adult', () => {
  const order = validOrder({
    tickets: { adult: 1, child: 1 },
    attendees: [
      { type: 'adult', firstName: 'Joseph', lastName: 'Okafor', email: 'joseph@example.com' },
      { type: 'child', firstName: 'Ruth', lastName: 'Okafor' },
    ],
  });
  order.emergency.phone = '215-555-0142';
  assert.ok(fields(validateOrder(order)).includes('emergency.phone:same_as_payer'));
});

test('the terms must be accepted; the photo answer is no longer asked', () => {
  const result = fields(validateOrder(validOrder({ photoConsent: undefined, termsAccepted: 'yes' })));
  assert.ok(!result.some((f) => f.startsWith('photoConsent')));
  assert.ok(result.includes('termsAccepted:required'));
});

test('without a photo answer the order is valid and stores none', () => {
  const { errors, order } = validateOrder(validOrder({ photoConsent: undefined }));
  assert.deepEqual(errors, []);
  assert.equal(order.photoConsent, null);
});

test('an answer from a page loaded before the change is kept', () => {
  assert.equal(validateOrder(validOrder({ photoConsent: 'no' })).order.photoConsent, 'no');
  assert.equal(validateOrder(validOrder({ photoConsent: 'maybe' })).order.photoConsent, null);
});

test('day passes need at least one offered day', () => {
  const options = { passes: ['full', 'day'], dayPassDays: ['2027-07-30', '2027-07-31'] };
  assert.ok(fields(validateOrder(validOrder({ pass: 'day', days: ['2027-08-05'] }), options)).includes('days:required'));
  const ok = validateOrder(validOrder({ pass: 'day', days: ['2027-07-31', '2027-07-30', '2027-07-31'] }), options);
  assert.deepEqual(ok.order.days, ['2027-07-30', '2027-07-31']);
  assert.ok(fields(validateOrder(validOrder({ pass: 'day' }))).includes('pass:invalid'));
});

test('promo codes are short codes only', () => {
  assert.ok(fields(validateOrder(validOrder({ promoCode: 'DROP TABLE;' }))).includes('promoCode:invalid'));
  assert.deepEqual(validateOrder(validOrder({ promoCode: 'CLERGY27' })).errors, []);
});

test('control characters are stripped from text', () => {
  const order = validOrder();
  order.attendees[0].firstName = 'Jo\u0000seph\n';
  assert.equal(validateOrder(order).order.attendees[0].firstName, 'Jo seph');
});

test('a senior counts as the adult for children in the order', () => {
  const result = validateOrder(validOrder({
    tickets: { senior: 1, child: 1 },
    attendees: [
      { type: 'senior', firstName: 'Agnes', lastName: 'Okafor', email: 'agnes@example.com' },
      { type: 'child', firstName: 'Ruth', lastName: 'Okafor' },
    ],
  }));
  assert.deepEqual(result.errors, []);
});

test('ethnic community is optional, from the list, with own words only for "other"', () => {
  const order = validOrder();
  order.attendees[0].community = 'CD';
  order.attendees[1].community = 'other';
  order.attendees[1].communityOther = '  Haitian  ';
  order.attendees[2].community = 'Atlantis';
  order.attendees[3].community = 'GH';
  order.attendees[3].communityOther = 'ignored';
  const result = validateOrder(order);
  assert.deepEqual(result.errors, []);
  const got = result.order.attendees.map((a) => [a.community, a.communityOther]);
  assert.deepEqual(got, [['CD', ''], ['other', 'Haitian'], ['', ''], ['GH', '']]);
});

test('own words for "other" community are limited in length', () => {
  const order = validOrder();
  order.attendees[0].community = 'other';
  order.attendees[0].communityOther = 'x'.repeat(61);
  assert.ok(fields(validateOrder(order)).includes('attendees.0.communityOther:too_long'));
});
