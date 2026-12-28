'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeConfig, day } = require('./helpers');
const { createMemoryStore } = require('../src/store/memory');
const { clearEventDataCache } = require('../src/eventData');
const { getWebsiteStatus, getWebsiteContent, getSpeakerPhoto, clearWebsiteCache } = require('../src/handlers/website');

const settings = (extra = {}) => Object.entries({
  RegistrationOpensOn: '2027-01-15', RegistrationClosesOn: '2027-07-15', ShowRegisterButton: 'Yes', ...extra,
}).map(([Title, Value], i) => ({ id: String(i + 1), Title, Value }));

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

test('the Register button shows only with Yes, between the open and close dates', async () => {
  const config = makeConfig();
  const on = await getWebsiteStatus({ config, store: storeWith({ settings: settings() }), now: day('2027-03-01') });
  assert.deepEqual(on.body, { registerButton: true });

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
    const off = await getWebsiteStatus({ config, store: storeWith({ settings: settings(extra) }), now: day(when) });
    assert.equal(off.body.registerButton, false, JSON.stringify({ extra, when }));
  }
});

test('the Register button stays off when registration is not set up or SharePoint fails', async () => {
  const missing = await getWebsiteStatus({ config: makeConfig({ STRIPE_SECRET_KEY: '' }), store: storeWith({ settings: settings() }), now: day('2027-03-01') });
  assert.equal(missing.body.registerButton, false);
  clearEventDataCache();
  const broken = { readEventLists: async () => { throw new Error('down'); } };
  const failed = await getWebsiteStatus({ config: makeConfig(), store: broken, now: day('2027-03-01') });
  assert.deepEqual(failed, { status: 200, body: { registerButton: false } });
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
