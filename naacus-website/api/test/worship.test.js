'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getWorshipAid, parseParts, clearWorshipCache } = require('../src/worship/handler');
const { clearEventDataCache } = require('../src/eventData');
const { makeConfig, createMemoryStore, eventLists } = require('./helpers');
const { WORSHIP_LISTS } = require('../src/worship/schema');
const { graphColumn } = require('../src/store/schema');

const fresh = () => { clearEventDataCache(); clearWorshipCache(); };
const sessions = [
  { id: 1, Title: 'Opening Mass', TitleFr: 'Messe d’ouverture', Starts: '2027-07-30T23:00:00Z', Room: 'Main hall', Speaker: 'Bishop' },
  { id: 2, Title: 'Keynote', Starts: '2027-07-31T14:30:00Z' },
];
const row = (id, extra) => ({ id: String(id), Status: 'Published', MassLookupId: '1', Section: 'Liturgy of the Word', Kind: 'Reading', Title: 'First reading', PartFr: 'Première lecture', ...extra });

test('each Mass gets its published parts, by section then order', async () => {
  fresh();
  const lists = eventLists({ sessions });
  lists.worship = [
    row(1, { SortOrder: 2, Title: 'Gospel', PartFr: 'Évangile', ReferenceEn: 'John 15:1-8', ReferenceFr: 'Jean 15, 1-8' }),
    row(2, { SortOrder: 1, ReferenceEn: 'Isaiah 55:1-3' }),
    row(3, { Section: 'Introductory Rites', Kind: 'Hymn', Title: 'Entrance hymn', PartFr: 'Chant d’entrée', Hymnal: '512' }),
    row(4, { Status: 'Draft' }),
    row(5, { PartFr: '' }),
  ];
  const res = await getWorshipAid({ config: makeConfig(), store: createMemoryStore(lists) });
  assert.equal(res.status, 200);
  assert.equal(res.body.masses.length, 1);
  const mass = res.body.masses[0];
  assert.equal(mass.title.fr, 'Messe d’ouverture');
  assert.deepEqual(mass.sections.map((s) => s.key), ['introductory', 'word']);
  assert.deepEqual(mass.sections[1].parts.map((p) => p.part.en), ['First reading', 'Gospel']);
  assert.deepEqual(mass.sections[1].parts[0].reference, { en: 'Isaiah 55:1-3', fr: 'Isaiah 55:1-3' });
  assert.equal(mass.sections[0].parts[0].hymnal, '512');
  assert.equal(mass.sections[0].parts[0].kind, 'hymn');
  fresh();
});

test('a text shows only with both languages; the lookup may come as an object', () => {
  const parts = parseParts([
    row(1, { TextEn: 'Response: Lord, hear our prayer.', TextFr: '' }),
    row(2, { MassLookupId: undefined, Mass: { LookupId: 1 }, TextEn: 'Alleluia', TextFr: 'Alléluia' }),
  ]);
  assert.equal(parts[0].text, null);
  assert.equal(parts[1].massId, 1);
  assert.deepEqual(parts[1].text, { en: 'Alleluia', fr: 'Alléluia' });
});

test('no list yet: no Masses; missing settings: unavailable', async () => {
  fresh();
  const store = createMemoryStore(eventLists({ sessions }));
  assert.deepEqual((await getWorshipAid({ config: makeConfig(), store })).body, { masses: [] });
  fresh();
  assert.equal((await getWorshipAid({ config: makeConfig({ SHAREPOINT_SITE_ID: '' }), store })).status, 503);
  fresh();
});

test('the list definition gives Graph columns (the Mass lookup once Sessions is known)', () => {
  const [list] = WORSHIP_LISTS;
  const mass = list.columns.find((c) => c.name === 'Mass');
  assert.equal(graphColumn(mass), null);
  assert.equal(graphColumn(mass, () => 'sessions-id').lookup.listId, 'sessions-id');
  list.columns.filter((c) => c.type !== 'lookup').forEach((c) => assert.ok(graphColumn(c), c.name));
});

test('requests arriving together share one read of the list, and a failed read is retried', async () => {
  fresh();
  const lists = eventLists({ sessions });
  lists.worship = [row(1, {})];
  const store = createMemoryStore(lists);
  const real = store.readWorshipAid.bind(store);
  let reads = 0;
  let fail = true;
  store.readWorshipAid = async () => {
    reads += 1;
    await new Promise((r) => setTimeout(r, 10));
    if (fail) throw new Error('Graph down');
    return real();
  };
  const failed = await Promise.all([1, 2, 3].map(() => getWorshipAid({ config: makeConfig(), store })));
  assert.deepEqual(failed.map((r) => r.status), [503, 503, 503]);
  assert.equal(reads, 1);
  fail = false;
  const ok = await Promise.all([1, 2, 3].map(() => getWorshipAid({ config: makeConfig(), store })));
  assert.deepEqual(ok.map((r) => r.body.masses.length), [1, 1, 1]);
  assert.equal(reads, 2);
  fresh();
});
