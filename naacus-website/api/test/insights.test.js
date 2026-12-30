'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildInsights, refreshInsights, tallyByRegion, graphTallies } = require('../src/outreach/insights');
const { createMemoryOutreachStore } = require('../src/outreach/store');
const { clearOutreachCache } = require('../src/outreach/handlers');
const { DEFAULT_REGIONS } = require('../src/outreach/core');

const NOW = new Date('2027-03-01T15:00:00Z');

test('tallyByRegion counts rows by Region across pages, with the keep rule; no Region counts as None', async () => {
  const pages = {
    '/items?$expand=fields($select=Region,Status,TestMode)&$top=500': {
      value: [
        { fields: { Region: 'South', Status: 'Active' } },
        { fields: { Region: 'South', Status: 'Active', TestMode: true } },
        { fields: { Status: 'Active' } },
      ],
      '@odata.nextLink': 'https://graph.microsoft.com/v1.0/next',
    },
    '/next': { value: [{ fields: { Region: 'West', Status: 'Active' } }, { fields: { Region: 'West', Status: 'Cancelled' } }] },
  };
  const graph = async (path) => pages[path];
  const out = await tallyByRegion(graph, '/items', (f) => f.Status === 'Active' && f.TestMode !== true, ['TestMode']);
  assert.deepEqual(out, { South: 1, None: 1, West: 1 });
});

test('graphTallies: members are paying and not test, volunteers not "Not now", subscribers confirmed', async () => {
  const rows = {
    M: [{ Region: 'South', Status: 'Active' }, { Region: 'South', Status: 'Awaiting payment' }, { Region: 'South', Status: 'Lapsed', TestMode: true }],
    V: [{ Region: 'West', Status: 'New' }, { Region: 'West', Status: 'Not now' }],
    N: [{ Region: 'Midwest', Status: 'Active' }, { Region: 'Midwest', Status: 'Pending' }],
  };
  const graph = async (path) => ({ value: rows[path.match(/lists\/(\w)/)[1]].map((fields) => ({ fields })) });
  const t = graphTallies(graph, { membership: { siteId: 's', membersListId: 'M', volunteersListId: 'V' }, newsletter: { siteId: 's', subscribersListId: 'N' } });
  assert.deepEqual([await t.members(), await t.volunteers(), await t.newsletter()], [{ South: 1 }, { West: 1 }, { Midwest: 1 }]);
  assert.equal(graphTallies(graph, {}).members(), null);
});

test('buildInsights: one row per region, open programs, open Notify me requests, dioceses with an active leader', () => {
  const data = {
    regions: DEFAULT_REGIONS,
    availability: { volunteer: { scope: 'Regions', regions: ['South'] }, registration: { scope: 'Closed' } },
    leaders: [
      { diocese: 'Diocese of Arlington', region: 'South', active: true },
      { diocese: 'Diocese of Arlington', region: 'South', active: true },
      { diocese: 'Archdiocese of Atlanta', region: 'South', active: false },
    ],
  };
  const notify = [{ region: 'West', told: false }, { region: 'West', told: true }, { region: '', told: false }];
  const rows = buildInsights({ data, members: { South: 2 }, volunteers: null, newsletter: {}, notify, now: NOW });
  assert.deepEqual(rows.map((r) => r.region), ['Northeast', 'Midwest', 'South', 'West']);
  const south = rows.find((r) => r.region === 'South');
  assert.equal(south.openNow, 'Membership, Volunteer applications, Newsletter');
  assert.equal(south.members, 2);
  assert.equal(south.volunteers, undefined, 'a list that could not be read is left as it was');
  assert.equal(south.newsletter, 0);
  assert.equal(south.leaders, '1', 'distinct dioceses with an active leader');
  assert.equal(rows.find((r) => r.region === 'West').leaders, '0');
  assert.equal(rows.find((r) => r.region === 'West').notifyMe, 1);
  assert.equal(rows.find((r) => r.region === 'West').openNow, 'Membership, Newsletter');
  assert.equal(buildInsights({ data: { regions: DEFAULT_REGIONS, availability: {} }, now: NOW })[0].openNow, 'All programs');
  assert.equal(south.updatedAt, NOW.toISOString());
  assert.equal(south.raised, undefined, 'no Donations list read: no figures are invented');
  assert.equal(south.gifts, undefined);
});

test('refreshInsights writes the rows; a count that fails is skipped, not fatal', async () => {
  clearOutreachCache();
  const outreachStore = createMemoryOutreachStore();
  const logs = [];
  const n = await refreshInsights({
    outreachStore,
    tallies: { members: async () => ({ Northeast: 4 }), volunteers: async () => { throw new Error('boom'); }, newsletter: null },
    now: NOW,
    log: (m) => logs.push(m),
  });
  assert.equal(n, 4);
  const ne = outreachStore.insights.find((r) => r.region === 'Northeast');
  assert.deepEqual([ne.members, ne.volunteers, ne.newsletter, ne.notifyMe], [4, undefined, undefined, 0]);
  assert.match(logs.join(' '), /volunteers not counted: boom/);
  assert.equal(await refreshInsights({ outreachStore: null }), 0);
  clearOutreachCache();
});

test('refreshInsights: a failed config read throws and writes nothing (stored rows kept)', async () => {
  const outreachStore = createMemoryOutreachStore();
  outreachStore.readConfig = async () => { throw new Error('503'); };
  await assert.rejects(refreshInsights({ outreachStore, tallies: null, now: NOW }), /503/);
  assert.deepEqual(outreachStore.insights, []);
});

test('buildInsights: Raised (net of refunds) and Gifts per region; test and fully refunded gifts left out', () => {
  const data = { regions: DEFAULT_REGIONS, availability: {} };
  const donations = [
    { region: 'South', amount: 50, refunded: 0, test: false },
    { region: 'South', amount: 25.5, refunded: 5, test: false },
    { region: 'South', amount: 40, refunded: 40, test: false },
    { region: 'South', amount: 999, refunded: 0, test: true },
    { region: '', amount: 10, refunded: 0, test: false },
  ];
  const south = buildInsights({ data, donations, now: NOW }).find((r) => r.region === 'South');
  assert.deepEqual([south.raised, south.gifts], [70.5, 2]);
});
