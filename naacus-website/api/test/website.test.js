'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeConfig, day, eventLists, makeStripe } = require('./helpers');
const { createMemoryStore } = require('../src/store/memory');
const { clearEventDataCache } = require('../src/eventData');
const { getWebsiteStatus, getWebsiteContent, getSpeakerPhoto, clearWebsiteCache } = require('../src/handlers/website');

const speaker = (id, extra = {}) => ({
  id: String(id), Title: `Speaker ${id}`, RoleEn: 'Keynote speaker', RoleFr: 'Conférencier principal',
  TitleEn: 'Pastor', TitleFr: 'Curé', SortOrder: id, Status: 'Published', ...extra,
});
const question = (id, extra = {}) => ({
  id: String(id), Title: `Question ${id}?`, QuestionFr: `Question ${id} ?`, AnswerEn: 'Yes.', AnswerFr: 'Oui.', SortOrder: id, Status: 'Published', ...extra,
});

function storeWith(lists, files) {
  clearEventDataCache();
  clearWebsiteCache();
  return createMemoryStore({ settings: [], ticketPrices: [], sessions: [], items: [], ...lists }, files);
}

// Lists the registration form can sell from (ticket prices for every period), plus the switch.
const sellable = ({ settings: extra = {}, ...options } = {}) => {
  const lists = eventLists({ settings: { ShowRegisterButton: 'Yes', ...extra }, ...options });
  return storeWith({ settings: lists.settings, ticketPrices: lists.ticketPrices });
};

test('the Register button shows only with Yes, when the form can take an order', async () => {
  const config = makeConfig();
  const on = await getWebsiteStatus({ config, store: sellable(), now: day('2027-03-01') });
  assert.deepEqual(on.body, { registerButton: true, registration: 'open', photoNotice: null });

  for (const [extra, when] of [
    [{ ShowRegisterButton: 'No' }, '2027-03-01'],
    [{ ShowRegisterButton: '' }, '2027-03-01'],
    [{}, '2027-01-14'],
    [{}, '2027-07-16'],
    [{ RegistrationOpensOn: '' }, '2027-03-01'],
    [{ RegistrationClosesOn: '' }, '2027-03-01'],
    [{ RegistrationClosesOn: '2027/07/15' }, '2027-03-01'],
  ]) {
    // eslint-disable-next-line no-await-in-loop
    const off = await getWebsiteStatus({ config, store: sellable({ settings: extra }), now: day(when) });
    assert.equal(off.body.registerButton, false, JSON.stringify({ extra, when }));
  }
});

test('the Register button stays off when no paid ticket is priced for today, or no place is left', async () => {
  const config = makeConfig();
  // Only early-bird prices: after the early-bird date the form says "not open", so no button.
  const lists = eventLists({ settings: { ShowRegisterButton: 'Yes' } });
  const earlyOnly = lists.ticketPrices.map((row) => ({ ...row, RegularPrice: null, LatePrice: null }));
  const early = () => storeWith({ settings: lists.settings, ticketPrices: earlyOnly });
  assert.equal((await getWebsiteStatus({ config, store: early(), now: day('2027-03-01') })).body.registerButton, true);
  assert.equal((await getWebsiteStatus({ config, store: early(), now: day('2027-05-01') })).body.registerButton, false);
  // Sold out.
  const full = sellable({ settings: { TotalCapacity: '1' } });
  await full.createOrder({ number: 'NAACUS27-FULL01', status: 'paid', total: 18000, ticketCount: 1 }, [{ ticketType: 'adult', position: 1, fullName: 'A' }]);
  assert.equal((await getWebsiteStatus({ config, store: full, now: day('2027-03-01') })).body.registerButton, false);
  const room = sellable({ settings: { TotalCapacity: '2' } });
  await room.createOrder({ number: 'NAACUS27-ROOM01', status: 'paid', total: 18000, ticketCount: 1 }, [{ ticketType: 'adult', position: 1, fullName: 'A' }]);
  assert.equal((await getWebsiteStatus({ config, store: room, now: day('2027-03-01') })).body.registerButton, true);
});

test('the Register button stays off when registration is not set up or SharePoint fails', async () => {
  const missing = await getWebsiteStatus({ config: makeConfig({ STRIPE_SECRET_KEY: '' }), store: sellable(), now: day('2027-03-01') });
  assert.equal(missing.body.registerButton, false);
  clearEventDataCache();
  const broken = { readEventLists: async () => { throw new Error('down'); } };
  const failed = await getWebsiteStatus({ config: makeConfig(), store: broken, now: day('2027-03-01') });
  assert.deepEqual(failed, { status: 200, body: { registerButton: false, registration: 'soon', photoNotice: null } });
  assert.equal((await getWebsiteStatus({ config: makeConfig(), store: null })).body.registerButton, false);
});

test('content gives Published rows with both languages, in Sort order', async () => {
  const store = storeWith({
    speakers: [
      speaker(1, { SortOrder: 3 }),
      speaker(2, { SortOrder: 1 }),
      speaker(3, { Status: 'Draft' }),
      speaker(4, { RoleFr: '' }),
      speaker(5, { SortOrder: '' }),
    ],
    faq: [
      question(1, { SortOrder: 2, AnswerOpenEn: 'Open.', AnswerOpenFr: 'Ouvert.' }),
      question(2, { SortOrder: 1, AnswerOpenEn: 'Open, English only.' }),
      question(3, { AnswerFr: '' }),
      question(4, { Status: 'Draft' }),
    ],
  });
  const { status, body } = await getWebsiteContent({ store });
  assert.equal(status, 200);
  assert.deepEqual(body.speakers.map((s) => s.id), [2, 1, 5]);
  assert.deepEqual(body.speakers[0], {
    id: 2, name: 'Speaker 2', role: { en: 'Keynote speaker', fr: 'Conférencier principal' }, title: { en: 'Pastor', fr: 'Curé' }, photo: null,
  });
  assert.deepEqual(body.faq.map((q) => q.id), [2, 1]);
  assert.equal(body.faq[0].answerOpen, null, 'an answer in one language only is not used');
  assert.deepEqual(body.faq[1].answerOpen, { en: 'Open.', fr: 'Ouvert.' });
});

test('a list that does not exist reads as null, an empty one as []; a failing read is a 503', async () => {
  const missing = await getWebsiteContent({ store: storeWith({}) });
  assert.deepEqual(missing.body, { speakers: null, faq: null });
  clearWebsiteCache();
  const empty = await getWebsiteContent({ store: storeWith({ speakers: [], faq: [question(1, { Status: 'Draft' })] }) });
  assert.deepEqual(empty.body, { speakers: [], faq: [] });
  clearWebsiteCache();
  const failed = await getWebsiteContent({ store: { readWebsiteLists: async () => { throw new Error('down'); } } });
  assert.equal(failed.status, 503);
  assert.equal((await getWebsiteContent({ store: null })).status, 503);
});

test('a speaker photo comes through the API with a versioned address; others are 404', async () => {
  const url = '/sites/NAACUS2027/SiteAssets/Lists/x/fr-cornelius.jpg';
  const store = storeWith(
    { speakers: [speaker(7, { Photo: JSON.stringify({ serverRelativeUrl: url }) }), speaker(8), speaker(9, { Status: 'Draft', Photo: { serverRelativeUrl: url } })] },
    { photos: { [url]: Buffer.from('jpeg') } },
  );
  const { body } = await getWebsiteContent({ store });
  assert.match(body.speakers[0].photo, /^\/api\/website\/speakers\/7\/photo\?v=[0-9a-f]{10}$/);
  assert.ok(!JSON.stringify(body).includes('/sites/'), 'SharePoint paths stay on the server');

  const ok = await getSpeakerPhoto({ store, id: '7' });
  assert.equal(ok.status, 200);
  assert.equal(ok.contentType, 'image/jpeg');
  assert.equal((await getSpeakerPhoto({ store, id: '8' })).status, 404);
  assert.equal((await getSpeakerPhoto({ store, id: '9' })).status, 404);
  assert.equal((await getSpeakerPhoto({ store, id: '../x' })).status, 404);
});

test('the content lists are found on any page of the site\'s lists', async () => {
  const { createSharePointStore } = require('../src/store/sharepoint');
  const calls = [];
  const graph = async (path) => {
    calls.push(path);
    if (path.includes('$skiptoken=2')) return { value: [{ id: 'sp', displayName: 'Speakers' }, { id: 'qa', displayName: 'Questions and answers' }] };
    if (path.includes('/lists?')) return { value: [{ id: 'a', displayName: 'Orders' }], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/sites/s/lists?$skiptoken=2' };
    if (path.includes('/lists/sp/items')) return { value: [{ id: '1', fields: { Title: 'A' } }] };
    if (path.includes('/lists/qa/items')) return { value: [] };
    throw new Error(`unexpected ${path}`);
  };
  const lists = await createSharePointStore(graph, { siteId: 's' }).readWebsiteLists();
  assert.deepEqual(lists, { speakers: [{ Title: 'A', id: '1' }], faq: [] });
});

test('the Register button releases an abandoned unpaid order before counting places, as the form does', async () => {
  const config = makeConfig();
  const now = day('2027-03-01');
  const store = sellable({ settings: { TotalCapacity: '1' } });
  const old = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  await store.createOrder({ number: 'NAACUS27-LEFT01', status: 'pending', createdAt: old, ticketCount: 1 }, []);
  assert.equal((await getWebsiteStatus({ config, store, now })).body.registerButton, false);
  const res = await getWebsiteStatus({ config, store, stripe: makeStripe(), now: new Date(now.getTime() + 20000) });
  assert.equal((await store.getOrder('NAACUS27-LEFT01')).status, 'cancelled');
  assert.equal(res.body.registerButton, true);
});

test('/2027 is told where registration stands: soon, open, closed or full, once the committee said Yes', async () => {
  const config = makeConfig();
  const state = async (store, when) => (await getWebsiteStatus({ config, store, now: day(when) })).body;
  assert.deepEqual(await state(sellable(), '2027-01-14'), { registerButton: false, registration: 'soon', photoNotice: null });
  assert.deepEqual(await state(sellable(), '2027-03-01'), { registerButton: true, registration: 'open', photoNotice: null });
  assert.deepEqual(await state(sellable(), '2027-07-16'), { registerButton: false, registration: 'closed', photoNotice: null });
  const full = sellable({ settings: { TotalCapacity: '1' } });
  await full.createOrder({ number: 'NAACUS27-FULL02', status: 'paid', total: 18000, ticketCount: 1 }, [{ ticketType: 'adult', position: 1, fullName: 'A' }]);
  assert.deepEqual(await state(full, '2027-03-01'), { registerButton: false, registration: 'full', photoNotice: null });
  // Still No: the site keeps "opens soon", even after the closing date or with every place taken.
  assert.deepEqual(await state(sellable({ settings: { ShowRegisterButton: 'No' } }), '2027-07-16'), { registerButton: false, registration: 'soon', photoNotice: null });
  // Open dates but no paid ticket priced for today: the form says "not open", so "soon".
  const lists = eventLists({ settings: { ShowRegisterButton: 'Yes' } });
  const unpriced = storeWith({ settings: lists.settings, ticketPrices: lists.ticketPrices.map((r) => ({ ...r, EarlyBirdPrice: null, RegularPrice: null, LatePrice: null })) });
  assert.equal((await state(unpriced, '2027-03-01')).registration, 'soon');
});

test('the Photos and video notice comes from the PhotoNotice row, in both languages or not at all', async () => {
  const withNotice = (en, fr, extra = {}) => {
    const lists = eventLists({ settings: extra });
    const settings = [...lists.settings, { id: '99', Title: 'PhotoNotice', MessageEn: en, MessageFr: fr }];
    return storeWith({ settings, ticketPrices: lists.ticketPrices });
  };
  const status = async (store) => (await getWebsiteStatus({ config: makeConfig(), store, now: day('2027-03-01') })).body;
  // Shown even while the Register button is off: the Privacy page needs it.
  assert.deepEqual((await status(withNotice(' We film. ', ' Nous filmons. '))).photoNotice, { en: 'We film.', fr: 'Nous filmons.' });
  assert.deepEqual((await status(withNotice('We film.', 'Nous filmons.', { ShowRegisterButton: 'Yes' }))).photoNotice, { en: 'We film.', fr: 'Nous filmons.' });
  assert.equal((await status(withNotice('We film.', ''))).photoNotice, null);
  assert.equal((await status(withNotice('', ''))).photoNotice, null);
  assert.equal((await status(sellable())).photoNotice, null);
  // Checkout not set up (no Stripe or mail settings): the button stays off, the notice still comes.
  const unconfigured = await getWebsiteStatus({ config: makeConfig({ STRIPE_SECRET_KEY: '' }), store: withNotice('We film.', 'Nous filmons.', { ShowRegisterButton: 'Yes' }), now: day('2027-03-01') });
  assert.deepEqual(unconfigured.body, { registerButton: false, registration: 'soon', photoNotice: { en: 'We film.', fr: 'Nous filmons.' } });
  // Counting places fails after the settings were read: the button goes off, the notice stays.
  const store = withNotice('We film.', 'Nous filmons.', { ShowRegisterButton: 'Yes', TotalCapacity: '100' });
  const down = async () => { throw new Error('down'); };
  const broken = { ...store, countTakenPlaces: down, countSessionsTaken: down };
  const failed = await getWebsiteStatus({ config: makeConfig(), store: broken, now: day('2027-03-01') });
  assert.equal(failed.body.registerButton, false);
  assert.deepEqual(failed.body.photoNotice, { en: 'We film.', fr: 'Nous filmons.' });
  // The other registration lists can't be read: the notice still comes from Registration settings alone.
  const settingsOnly = { ...store, readEventLists: down };
  clearEventDataCache();
  const partial = await getWebsiteStatus({ config: makeConfig(), store: settingsOnly, now: day('2027-03-01') });
  assert.deepEqual(partial.body, { registerButton: false, registration: 'soon', photoNotice: { en: 'We film.', fr: 'Nous filmons.' } });
  // Kept for a minute: the next page load doesn't read the settings again.
  let reads = 0;
  const counted = { ...settingsOnly, readSettings: async () => { reads += 1; return store.readSettings(); } };
  clearWebsiteCache();
  clearEventDataCache();
  await getWebsiteStatus({ config: makeConfig(), store: counted, now: day('2027-03-01') });
  clearEventDataCache();
  const again = await getWebsiteStatus({ config: makeConfig(), store: counted, now: day('2027-03-01') });
  assert.equal(reads, 1);
  assert.deepEqual(again.body.photoNotice, { en: 'We film.', fr: 'Nous filmons.' });
});
