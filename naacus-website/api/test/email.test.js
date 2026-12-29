'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildConfirmationEmail, TEXT } = require('../src/email');

const order = {
  number: 'NAACUS27-7KQ2MD',
  payerFirstName: 'Joseph',
  payerEmail: 'joseph@example.com',
  language: 'en',
  currency: 'usd',
  amountPaidCents: 50000,
};
const attendees = [
  { firstName: 'Joseph', lastName: 'Okafor', type: 'adult', pass: 'full' },
  { firstName: '<script>', lastName: 'Okafor', type: 'child', pass: 'full' },
];
const options = { siteUrl: 'https://www.naacus.org', replyTo: 'info@naacus.org' };

test('the confirmation carries the number, the amount and every attendee', () => {
  const mail = buildConfirmationEmail(order, attendees, options);
  assert.equal(mail.subject, 'Your NAACUS 2027 registration: NAACUS27-7KQ2MD');
  assert.ok(mail.html.includes('NAACUS27-7KQ2MD'));
  assert.ok(mail.html.includes('$500.00'));
  assert.ok(mail.html.includes('Joseph Okafor · Adult · Full conference'));
  assert.ok(mail.ics.includes('DTSTART;VALUE=DATE:20270729'));
  assert.ok(mail.ics.includes('DTEND;VALUE=DATE:20270802'));
});

test('names typed by visitors are escaped', () => {
  const mail = buildConfirmationEmail(order, attendees, options);
  assert.equal(mail.html.includes('<script>'), false);
  assert.ok(mail.html.includes('&lt;script&gt;'));
});

test('French payers get the French email', () => {
  const mail = buildConfirmationEmail({ ...order, language: 'fr' }, attendees, options);
  assert.equal(mail.subject, 'Votre inscription NAACUS 2027 : NAACUS27-7KQ2MD');
  assert.ok(mail.html.includes('Bonjour Joseph,'));
  assert.ok(mail.html.includes('Conférence complète'));
});

test('English and French texts have the same parts', () => {
  assert.deepEqual(Object.keys(TEXT.fr).sort(), Object.keys(TEXT.en).sort());
  assert.deepEqual(Object.keys(TEXT.fr.types).sort(), Object.keys(TEXT.en.types).sort());
});

test('the registration confirmation has the NAACUS look and says who it was sent to', () => {
  const { buildConfirmationEmail } = require('../src/email');
  const mail = buildConfirmationEmail(
    { number: 'NAACUS27-AAAAAA', language: 'en', payerFirstName: 'Ada', payerEmail: 'ada@x.org', pass: 'full', totalCents: 100, currency: 'usd' },
    [], { siteUrl: 'https://www.naacus.org', replyTo: 'info@naacus.org' },
  );
  assert.ok(mail.html.includes('src="https://www.naacus.org/images/naacus-logo.jpg"'));
  assert.match(mail.html, /<h1[^>]*>2027 National Conference<\/h1>/, 'the title stays a heading for screen readers');
  assert.ok(mail.html.includes('This email was sent to ada@x.org.'));
});

test('in test mode the email says so, in the subject and at the top, in both languages', () => {
  const en = buildConfirmationEmail(order, attendees, { ...options, testMode: true });
  assert.equal(en.subject, 'TEST · Your NAACUS 2027 registration: NAACUS27-7KQ2MD');
  const notice = en.html.indexOf(TEXT.en.testText);
  assert.ok(notice !== -1);
  assert.ok(notice < en.html.indexOf('Dear Joseph'));
  const fr = buildConfirmationEmail({ ...order, language: 'fr' }, attendees, { ...options, testMode: true });
  assert.equal(fr.subject, 'TEST · Votre inscription NAACUS 2027 : NAACUS27-7KQ2MD');
  assert.ok(fr.html.includes('Test uniquement'));
  const real = buildConfirmationEmail(order, attendees, options);
  assert.equal(real.html.includes(TEXT.en.testTitle), false);
});

test('session times in the email say they are Philadelphia time, in both languages', () => {
  const people = [{ firstName: 'Joseph', lastName: 'Okafor', type: 'adult', pass: 'full', position: 1 }];
  const choices = [{ position: 1, day: '2027-07-30', start: '10:00', sessionTitle: 'Workshop', status: 'confirmed' }];
  assert.ok(buildConfirmationEmail(order, people, { ...options, choices }).html.includes('Sessions chosen (Philadelphia time)'));
  assert.ok(buildConfirmationEmail({ ...order, language: 'fr' }, people, { ...options, choices }).html.includes('Sessions choisies (heure de Philadelphie)'));
});
