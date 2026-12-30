'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { graphColumn, LISTS } = require('../src/store/schema');
const { OUTREACH_LISTS } = require('../src/outreach/schema');
const { MEMBERSHIP_LISTS } = require('../src/members/schema');
const { provision } = require('../scripts/provision-sharepoint');

test('checks are not sent to Graph (it refuses them) and name columns as SharePoint shows them', () => {
  const prices = LISTS.find((l) => l.key === 'ticketPrices');
  const early = prices.columns.find((c) => c.name === 'EarlyBirdPrice');
  assert.equal(graphColumn(early).validation, undefined);
  assert.equal(early.check.formula, '=OR(ISBLANK([Early-bird price]),[Early-bird price]>=0)');
  // Every column a formula names is a displayed name of that list.
  [...LISTS, ...OUTREACH_LISTS, ...MEMBERSHIP_LISTS].forEach((list) => {
    const shown = new Set(['Title', ...list.columns.map((c) => c.displayName || c.name)]);
    [list.rowCheck, ...list.columns.map((c) => c.check)].filter(Boolean).forEach(({ formula }) => {
      (formula.match(/\[[^\]]+\]/g) || []).forEach((ref) => assert.ok(shown.has(ref.slice(1, -1)), `${list.displayName}: ${ref}`));
    });
  });
});

test('the agreed checks are on the committee lists (Registration settings stays repeatable)', () => {
  const all = [...LISTS, ...OUTREACH_LISTS, ...MEMBERSHIP_LISTS];
  const by = (key) => all.find((l) => l.key === key);
  assert.equal(by('settings').titleUnique, undefined); // one CheckinVolunteer row per volunteer
  ['programAvailability', 'outreachRegions', 'membershipSettings', 'membershipFees'].forEach((k) => assert.equal(by(k).titleUnique, true, k));
  ['ticketPrices', 'sessions', 'programAvailability', 'fundraisingCampaigns'].forEach((k) => assert.ok(by(k).rowCheck?.formula, k));
  assert.equal(by('ticketPrices').columns.filter((c) => c.check).length, 4);
  assert.match(by('ticketPrices').rowCheck.formula, /\[Early-bird price\]<=\[Late price\]/);
  // Every list made by the site is left alone.
  all.filter((l) => l.editedBy === 'site').forEach((l) => assert.ok(!l.rowCheck && !l.titleUnique && !l.columns.some((c) => c.check), l.key));
});

test('setup makes Title unique and lists every check to do by hand', async () => {
  const calls = [];
  const graph = async (path, opts = {}) => {
    calls.push([opts.method || 'GET', path, opts.body]);
    if (path.startsWith('/sites/naacus.sharepoint.com:')) return { id: 'S', displayName: 'Site', webUrl: 'u' };
    if (path.includes('/lists?')) return { value: [{ id: 'L', displayName: 'Fundraising campaigns' }] };
    if (path.includes('/columns?')) return { value: [{ id: 'cT', name: 'Title' }, ...['Goal', 'Scope', 'Regions', 'Starts', 'Ends'].map((name) => ({ id: name, name }))] };
    return {};
  };
  const list = { ...OUTREACH_LISTS.find((l) => l.key === 'fundraisingCampaigns'), titleUnique: true };
  const report = await provision(graph, 'https://naacus.sharepoint.com/sites/X', { lists: [list], log: () => {} });
  const patches = calls.filter(([m]) => m === 'PATCH');
  assert.deepEqual(patches.map(([, p, b]) => [p.split('/').pop(), b]), [['cT', { indexed: true, enforceUniqueValues: true }]]);
  const text = report.warnings.join('\n');
  assert.match(text, /column Goal › Column Validation › formula =OR\(ISBLANK\(\[Goal\]\),\[Goal\]>=0\)/);
  assert.match(text, /Validation settings .*\[Ends\]>=\[Starts\]/);
});

test('formulas are printed with the names an older list still shows', async () => {
  const graph = async (path) => {
    if (path.startsWith('/sites/naacus.sharepoint.com:')) return { id: 'S', displayName: 'Site', webUrl: 'u' };
    if (path.includes('/lists?')) return { value: [{ id: 'L', displayName: 'Ticket prices' }] };
    if (path.includes('/columns?')) return { value: [{ id: 'cT', name: 'Title', displayName: 'Title' }, ...['EarlyBirdPrice', 'RegularPrice', 'LatePrice', 'DayPassPrice'].map((name) => ({ id: name, name, displayName: name }))] };
    return {};
  };
  const list = { ...LISTS.find((l) => l.key === 'ticketPrices'), seed: undefined };
  const report = await provision(graph, 'https://naacus.sharepoint.com/sites/X', { lists: [list], log: () => {} });
  const text = report.warnings.join('\n');
  assert.match(text, /column EarlyBirdPrice › Column Validation › formula =OR\(ISBLANK\(\[EarlyBirdPrice\]\),\[EarlyBirdPrice\]>=0\)/);
  assert.match(text, /Validation settings .*\[EarlyBirdPrice\]<=\[LatePrice\]/);
  assert.doesNotMatch(text, /Early-bird price/);
});

test('swapped shown names are each replaced once', async () => {
  const shown = { EarlyBirdPrice: 'Regular price', RegularPrice: 'Early-bird price', LatePrice: 'Late price', DayPassPrice: 'Day pass price' };
  const graph = async (path) => {
    if (path.startsWith('/sites/naacus.sharepoint.com:')) return { id: 'S', displayName: 'Site', webUrl: 'u' };
    if (path.includes('/lists?')) return { value: [{ id: 'L', displayName: 'Ticket prices' }] };
    if (path.includes('/columns?')) return { value: [{ id: 'cT', name: 'Title', displayName: 'Title' }, ...Object.entries(shown).map(([name, displayName]) => ({ id: name, name, displayName }))] };
    return {};
  };
  const report = await provision(graph, 'https://naacus.sharepoint.com/sites/X', { lists: [{ ...LISTS.find((l) => l.key === 'ticketPrices'), seed: undefined }], log: () => {} });
  const row = report.warnings.find((w) => w.includes('Validation settings'));
  assert.match(row, /\[Regular price\]<=\[Early-bird price\]/);
  assert.doesNotMatch(row, /\[Regular price\]<=\[Regular price\]|\[Early-bird price\]<=\[Early-bird price\]/);
});
