'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrder } = require('../src/handlers/createOrder');
const { getOrderStatus } = require('../src/handlers/orderStatus');
const { markPaidFromSession } = require('../src/handlers/payment');
const { checkinUrl, checkinPng, itemsToHandOut } = require('../src/checkin');
const { buildConfirmationEmail, createMailer, CHECKIN_CID } = require('../src/email');
const { makeConfig, makeStripe, makeStore, validOrder, makeMailer, day } = require('./helpers');

const OPEN_DAY = day('2027-02-10');
const items = [{ id: 7, Title: 'Conference T-shirt', Price: 20, Options: 'M,XL', StockByOption: 'M:10,XL:10' }, { id: 8, Title: 'Tote bag', Price: 12 }];

test('the check-in link holds only the registration number, on the desk page', () => {
  assert.equal(checkinUrl({ siteUrl: 'https://www.naacus.org' }, 'NAACUS27-7KQ2MD'), 'https://www.naacus.org/2027/checkin?r=NAACUS27-7KQ2MD');
  assert.equal(checkinUrl({ checkinUrl: 'https://x.test/c?o={number}' }, 'NAACUS27-AB'), 'https://x.test/c?o=NAACUS27-AB');
});

test('the QR code is a PNG', async () => {
  const png = await checkinPng('https://example.test/x');
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});

test('items to hand out: paid items in one line', () => {
  assert.equal(itemsToHandOut([
    { quantity: 2, label: 'Conference T-shirt · M', status: 'paid' },
    { quantity: 1, label: 'Tote bag', status: 'paid' },
    { quantity: 1, label: 'Rosary', status: 'cancelled' },
  ]), '2 × Conference T-shirt · M, 1 × Tote bag');
});

test('payment writes the items on the first person; the status gives the check-in link once paid', async () => {
  const store = makeStore({ items });
  const stripe = makeStripe();
  const config = makeConfig();
  const body = validOrder({ items: [{ id: 7, option: 'M', quantity: 2 }, { id: 8, quantity: 1 }] });
  const { body: created } = await createOrder({ config, stripe, store, body, now: OPEN_DAY });
  const before = await getOrderStatus({ config, stripe, store, sendConfirmation: makeMailer(), number: created.number, sessionId: created.session, now: OPEN_DAY });
  assert.equal(before.body.checkinUrl, null);
  const session = { id: created.session, payment_status: 'paid', status: 'complete', amount_total: 1, metadata: { registrationNumber: created.number } };
  await markPaidFromSession({ config, store, sendConfirmation: makeMailer(), session, now: OPEN_DAY });
  const people = await store.getAttendees(created.number);
  assert.equal(people[0].itemsToHandOut, '2 × Conference T-shirt · M, 1 × Tote bag');
  assert.equal(people[1].itemsToHandOut, undefined);
  const after = await getOrderStatus({ config, stripe, store, sendConfirmation: makeMailer(), number: created.number, sessionId: created.session, now: OPEN_DAY });
  assert.match(after.body.checkinUrl, /\/2027\/checkin\?r=NAACUS27-/);
});

test('a failed items write never blocks the payment', async () => {
  const store = makeStore({ items });
  store.setItemsToHandOut = async () => { throw new Error('column missing'); };
  const config = makeConfig();
  const { body: created } = await createOrder({ config, stripe: makeStripe(), store, body: validOrder({ items: [{ id: 8, quantity: 1 }] }), now: OPEN_DAY });
  const session = { id: created.session, payment_status: 'paid', status: 'complete', amount_total: 1, metadata: { registrationNumber: created.number } };
  const mail = makeMailer();
  await markPaidFromSession({ config, store, sendConfirmation: mail, session, now: OPEN_DAY });
  assert.equal((await store.getOrder(created.number)).status, 'paid');
  assert.equal(mail.sent.length, 1);
});

test('the email shows the check-in code as an inline image, in the payer\'s language', async () => {
  const order = { number: 'NAACUS27-7KQ2MD', language: 'fr', payerFirstName: 'Marie', payerEmail: 'm@example.com', totalCents: 100, currency: 'usd', pass: 'full' };
  const html = buildConfirmationEmail(order, [], { siteUrl: 'https://www.naacus.org', withCheckin: true }).html;
  assert.match(html, new RegExp(`cid:${CHECKIN_CID}`));
  assert.match(html, /Votre code d’accueil/);
  const sent = [];
  const graph = async (path, req) => { sent.push(req.body.message); };
  await createMailer(graph, { from: 'conference@naacus.org', replyTo: 'info@naacus.org' }, { checkinUrl: (n) => `https://x.test/${n}` })(order, [], { siteUrl: 'https://www.naacus.org', choices: [], items: [] });
  const inline = sent[0].attachments.find((a) => a.isInline && a.contentId === CHECKIN_CID);
  assert.ok(inline, 'the check-in code is attached inline');
  assert.equal(inline.contentType, 'image/png');
  assert.ok(sent[0].attachments.some((a) => a.isInline && a.contentId === 'naacus-emblem'), 'and so is the NAACUS emblem');
});
