'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { graphColumn, LISTS } = require('../src/store/schema');
const { OUTREACH_LISTS } = require('../src/outreach/schema');
const { MEMBERSHIP_LISTS } = require('../src/members/schema');
const { provision } = require('../scripts/provision-sharepoint');

test('a column check becomes a Graph validation with its message', () => {
  const price = LISTS.find((l) => l.key === 'items').columns.find((c) => c.name === 'Price');
  assert.deepEqual(graphColumn(price).validation, {
    formula: '=OR(ISBLANK([Price]),[Price]>=0)', defaultLanguage: 'en-US', descriptions: [{ languageTag: 'en-US', displayName: "A price can't be negative." }],
  });
});

test('the agreed checks are on the committee lists (Registration settings stays repeatable)', () => {
  const all = [...LISTS, ...OUTREACH_LISTS, ...MEMBERSHIP_LISTS];
  const by = (key) => all.find((l) => l.key === key);
  assert.equal(by('settings').titleUnique, undefined); // one CheckinVolunteer row per volunteer
  ['programAvailability', 'outreachRegions', 'membershipSettings', 'membershipFees'].forEach((k) => assert.equal(by(k).titleUnique, true, k));
  ['ticketPrices', 'sessions', 'programAvailability', 'fundraisingCampaigns'].forEach((k) => assert.ok(by(k).rowCheck?.formula, k));
  assert.equal(by('ticketPrices').columns.filter((c) => c.check).length, 4);
  assert.match(by('ticketPrices').rowCheck.formula, /\[EarlyBirdPrice\]<=\[LatePrice\]/);
  // Every list made by the site is left alone.
  all.filter((l) => l.editedBy === 'site').forEach((l) => assert.ok(!l.rowCheck && !l.titleUnique && !l.columns.some((c) => c.check), l.key));
});

test('setup puts checks on existing columns, makes Title unique, and leaves the row check to do by hand', async () => {
  const calls = [];
  const graph = async (path, opts = {}) => {
    calls.push([opts.method || 'GET', path, opts.body]);
    if (path.startsWith('/sites/naacus.sharepoint.com:')) return { id: 'S', displayName: 'Site', webUrl: 'u' };
    if (path.includes('/lists?')) return { value: [{ id: 'L', displayName: 'Fundraising campaigns' }] };
    if (path.includes('/columns?')) return { value: [{ id: 'cT', name: 'Title' }, { id: 'cG', name: 'Goal' }, ...['Scope', 'Regions', 'Starts', 'Ends'].map((name) => ({ id: name, name }))] };
    return {};
  };
  const list = { ...OUTREACH_LISTS.find((l) => l.key === 'fundraisingCampaigns'), titleUnique: true };
  const report = await provision(graph, 'https://naacus.sharepoint.com/sites/X', { lists: [list], log: () => {} });
  const patches = calls.filter(([m]) => m === 'PATCH');
  assert.deepEqual(patches.map(([, p]) => p.split('/').pop()), ['cG', 'cT']);
  assert.equal(patches[0][2].validation.formula, '=OR(ISBLANK([Goal]),[Goal]>=0)');
  assert.deepEqual(patches[1][2], { indexed: true, enforceUniqueValues: true });
  assert.match(report.warnings.join(' '), /Validation settings .*\[Ends\]>=\[Starts\]/);
});

test('setup skips a check already up to date, and fixes one whose message differs', async () => {
  const goal = "A goal can't be negative.";
  const run = async (description) => {
    const calls = [];
    const graph = async (path, opts = {}) => {
      calls.push([opts.method || 'GET', path]);
      if (path.startsWith('/sites/naacus.sharepoint.com:')) return { id: 'S', displayName: 'Site', webUrl: 'u' };
      if (path.includes('/lists?')) return { value: [{ id: 'L', displayName: 'Fundraising campaigns' }] };
      if (path.includes('/columns?')) {
        return { value: [{ id: 'cG', name: 'Goal', validation: { formula: '=OR(ISBLANK([Goal]),[Goal]>=0)', descriptions: [{ languageTag: 'en-US', displayName: description }] } }, ...['Title', 'Scope', 'Regions', 'Starts', 'Ends'].map((name) => ({ id: name, name }))] };
      }
      return {};
    };
    await provision(graph, 'https://naacus.sharepoint.com/sites/X', { lists: [OUTREACH_LISTS.find((l) => l.key === 'fundraisingCampaigns')], log: () => {} });
    return calls.filter(([m]) => m === 'PATCH').length;
  };
  assert.equal(await run(goal), 0);
  assert.equal(await run('old message'), 1);
});
