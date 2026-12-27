'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildConfirmationEmail, createMailer, MAX_ATTACHMENT_BYTES } = require('../src/email');
const { buildReceiptPdf, receiptLines, printable, TEXT: RECEIPT } = require('../src/receipt');
const { TEXT } = require('../src/email');
const { parsePhoto, clearEventDataCache } = require('../src/eventData');
const { getItemPhoto } = require('../src/handlers/itemPhoto');
const { getCatalog } = require('../src/handlers/catalog');
const { createMemoryStore } = require('../src/store/memory');
const { eventLists, makeConfig, day } = require('./helpers');

const PHOTO_URL = '/sites/NAACUS2027/SiteAssets/Lists/abc/shirt.jpg';
const PHOTO_JSON = JSON.stringify({ type: 'thumbnail', fileName: 'shirt.jpg', serverUrl: 'https://naacus.sharepoint.com', serverRelativeUrl: PHOTO_URL });
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const ITEMS = [
  { id: 41, Title: 'Conference T-shirt', TitleFr: 'T-shirt de la conférence', Price: 20, Options: 'S,M', StockByOption: 'S:5,M:5', Photo: PHOTO_JSON },
  { id: 42, Title: 'Tote bag', TitleFr: 'Sac en toile', Price: 12 },
];
const storeWith = (files = {}) => createMemoryStore(eventLists({ items: ITEMS }), { photos: { [PHOTO_URL]: JPEG }, ...files });

const order = {
  number: 'NAACUS27-7KQ2MD',
  language: 'en',
  payerFirstName: 'Joseph',
  payerLastName: 'Okafor',
  payerEmail: 'joseph@example.com',
  pass: 'full',
  currency: 'usd',
  paidAt: '2026-12-27T18:00:00Z',
  ticketsJson: JSON.stringify([{ type: 'adult', quantity: 2, unitAmount: 18000 }]),
  totalCents: 40000,
  amountPaidCents: 40000,
};
const bought = [
  { itemId: 41, option: 'M', quantity: 2, unitPriceCents: 2000, label: 'Conference T-shirt · M', status: 'paid' },
  { itemId: 41, option: 'S', quantity: 1, unitPriceCents: 2000, label: 'Conference T-shirt · S', status: 'paid' },
  { itemId: 42, option: '', quantity: 1, unitPriceCents: 1200, label: 'Tote bag', status: 'cancelled' },
];

test('the Photo column gives the file path and a version, and ignores anything else', () => {
  const photo = parsePhoto(PHOTO_JSON);
  assert.equal(photo.url, PHOTO_URL);
  assert.match(photo.version, /^[0-9a-f]{10}$/);
  assert.equal(parsePhoto({ serverRelativeUrl: PHOTO_URL }).url, PHOTO_URL);
  assert.equal(parsePhoto(''), null);
  assert.equal(parsePhoto('not json'), null);
  assert.equal(parsePhoto(JSON.stringify({ serverRelativeUrl: 'https://evil.test/x.jpg' })), null);
  assert.equal(parsePhoto(JSON.stringify({ serverRelativeUrl: '/sites/NAACUS2027/doc.pdf' })), null);
});

test('the catalog gives photo addresses only for items that have one', async () => {
  clearEventDataCache();
  const result = await getCatalog({ config: makeConfig(), store: storeWith(), now: day('2027-02-01') });
  const [shirt, bag] = result.body.items;
  assert.match(shirt.photo.small, /^\/api\/registration\/items\/41\/photo\?size=small&v=[0-9a-f]{10}$/);
  assert.match(shirt.photo.large, /size=large/);
  assert.equal(bag.photo, null);
});

test('the photo endpoint serves a published item\'s photo and nothing else', async () => {
  clearEventDataCache();
  const store = storeWith();
  const ok = await getItemPhoto({ store, id: '41', size: 'large' });
  assert.equal(ok.status, 200);
  assert.equal(ok.contentType, 'image/jpeg');
  assert.deepEqual(ok.body, JPEG);
  assert.equal((await getItemPhoto({ store, id: '42' })).status, 404);
  assert.equal((await getItemPhoto({ store, id: '999' })).status, 404);
  assert.equal((await getItemPhoto({ store: null, id: '41' })).status, 503);
});

test('receipt lines: tickets by type, live items, and a discount when Stripe took less', () => {
  const { lines, paid } = receiptLines({ ...order, amountPaidCents: 40000, promoCode: 'TEST27' }, bought, TEXT.en, 'en');
  assert.deepEqual(lines.map((l) => [l.description, l.quantity, l.cents]), [
    ['Full conference · Adult', 2, 36000],
    ['Conference T-shirt · M', 2, 4000],
    ['Conference T-shirt · S', 1, 2000],
    ['Discount (TEST27)', null, -2000],
  ]);
  assert.equal(paid, 40000);
});

test('the receipt is a PDF named after the registration, in the payer\'s language', async () => {
  const en = await buildReceiptPdf(order, bought, { names: TEXT.en, testMode: true });
  assert.equal(en.name, 'Receipt-NAACUS27-7KQ2MD.pdf');
  assert.equal(en.body.subarray(0, 5).toString(), '%PDF-');
  const fr = await buildReceiptPdf({ ...order, language: 'fr', payerLastName: 'Ọkafọ' }, bought, { names: TEXT.fr });
  assert.equal(fr.name, 'Recu-NAACUS27-7KQ2MD.pdf');
  assert.ok(RECEIPT.fr.test.startsWith('TEST'));
});

test('letters the PDF fonts lack lose their accents rather than breaking the receipt', async () => {
  const { PDFDocument, StandardFonts } = require('pdf-lib');
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  assert.equal(printable(font, 'Ọkafọ Ngozi'), 'Okafo Ngozi');
  assert.equal(printable(font, 'Société · 2 × T-shirt'), 'Société · 2 × T-shirt');
  assert.equal(printable(font, '中'), '?');
});

test('the email lines about the receipt and the photos appear only when those files are attached', () => {
  const items = [{ quantity: 1, label: 'Tote bag', status: 'paid' }];
  const options = { siteUrl: 'https://www.naacus.org', replyTo: 'info@naacus.org', items };
  const plain = buildConfirmationEmail(order, [], options).html;
  assert.equal(plain.includes(TEXT.en.receipt), false);
  assert.equal(plain.includes(TEXT.en.photos), false);
  assert.ok(plain.includes('naacus-2027.ics file'));
  const full = buildConfirmationEmail(order, [], { ...options, withReceipt: true, withPhotos: true }).html;
  assert.ok(full.includes(TEXT.en.receipt));
  assert.ok(full.includes(TEXT.en.photos));
  const fr = buildConfirmationEmail({ ...order, language: 'fr' }, [], { ...options, withReceipt: true, withPhotos: true }).html;
  assert.ok(fr.includes('Votre reçu est joint en PDF.'));
  assert.ok(fr.includes('Les photos de vos articles sont jointes.'));
});

const send = async (store, { log = () => {}, items = bought } = {}) => {
  clearEventDataCache();
  const sent = [];
  const graph = async (path, req) => { sent.push(req.body.message); };
  await createMailer(graph, { from: 'conference@naacus.org', replyTo: 'info@naacus.org', filesFolder: 'Confirmation email files' }, { store, log })(
    order, [], { siteUrl: 'https://www.naacus.org', choices: [], items },
  );
  return sent[0];
};

test('the confirmation carries the receipt, one photo per item bought, the committee files and the calendar', async () => {
  const program = Buffer.from('%PDF-1.4 program');
  const message = await send(storeWith({ email: [{ name: 'NAACUS 2027 Program.pdf', contentType: 'application/pdf', body: program }] }));
  const names = message.attachments.map((a) => a.name);
  assert.deepEqual(names, ['Receipt-NAACUS27-7KQ2MD.pdf', 'Conference T-shirt.jpg', 'NAACUS 2027 Program.pdf', 'naacus-2027.ics']);
  assert.equal(message.attachments[2].contentBytes, program.toString('base64'));
  assert.ok(message.body.content.includes(TEXT.en.receipt));
  assert.ok(message.body.content.includes(TEXT.en.photos));
});

test('committee files that would pass the size limit are left out, and the email still goes', async () => {
  const logs = [];
  const big = Buffer.alloc(MAX_ATTACHMENT_BYTES, 1);
  const message = await send(storeWith({ email: [{ name: 'Huge map.pdf', contentType: 'application/pdf', body: big }] }), { log: (m) => logs.push(m) });
  assert.equal(message.attachments.some((a) => a.name === 'Huge map.pdf'), false);
  assert.ok(message.attachments.some((a) => a.name.startsWith('Receipt-')));
  assert.match(logs.join('\n'), /Huge map\.pdf/);
});

test('a SharePoint problem with photos or files never stops the confirmation', async () => {
  const store = storeWith();
  store.readPhoto = async () => { throw new Error('throttled'); };
  store.listEmailFiles = async () => { throw new Error('throttled'); };
  const logs = [];
  const message = await send(store, { log: (m) => logs.push(m) });
  assert.deepEqual(message.attachments.map((a) => a.name), ['Receipt-NAACUS27-7KQ2MD.pdf', 'naacus-2027.ics']);
  assert.equal(message.body.content.includes(TEXT.en.photos), false);
  assert.equal(logs.length, 2);
});

test('one committee file that fails to download doesn\'t stop the others', async () => {
  const store = storeWith({ email: [
    { name: 'A broken.pdf', contentType: 'application/pdf', body: Buffer.from('a') },
    { name: 'B program.pdf', contentType: 'application/pdf', body: Buffer.from('b') },
  ] });
  const read = store.readEmailFile;
  store.readEmailFile = async (id) => { if (id === '0') throw new Error('timeout'); return read(id); };
  const logs = [];
  const message = await send(store, { log: (m) => logs.push(m) });
  assert.ok(message.attachments.some((a) => a.name === 'B program.pdf'));
  assert.equal(message.attachments.some((a) => a.name === 'A broken.pdf'), false);
  assert.match(logs.join('\n'), /A broken\.pdf/);
});

test('the SharePoint store follows every page of the email files folder', async () => {
  const { createSharePointStore } = require('../src/store/sharepoint');
  const pages = {
    first: { value: [{ id: '1', name: 'a.pdf', size: 1, file: { mimeType: 'application/pdf' } }], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/next-page' },
    next: { value: [{ id: '2', name: 'b.pdf', size: 1, file: {} }, { id: '3', name: 'folder' }] },
  };
  const graph = async (path) => (path === '/next-page' ? pages.next : pages.first);
  const files = await createSharePointStore(graph, { siteId: 'site' }).listEmailFiles('Confirmation email files');
  assert.deepEqual(files.map((f) => [f.id, f.contentType]), [['1', 'application/pdf'], ['2', 'application/octet-stream']]);
});
