'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { migrate, plan } = require('../scripts/migrate-session-times');

const SITE = 'https://naacus.sharepoint.com/sites/NAACUS2027';

/** A fake Graph with the two lists; `pageSize` splits item reads into pages. */
function fakeGraph({ sessions = [], choices = [], pageSize = 2 } = {}) {
  const lists = { S: sessions.map((f, i) => ({ id: String(i + 1), fields: { ...f } })), C: choices.map((f, i) => ({ id: String(i + 1), fields: { ...f } })) };
  const calls = [];
  const graph = async (path, { method = 'GET', body } = {}) => {
    calls.push({ method, path, body });
    if (path.startsWith('/sites/naacus.sharepoint.com:')) return { id: 'SITE' };
    if (path.startsWith('/sites/SITE/lists?')) return { value: [{ id: 'S', displayName: 'Sessions' }, { id: 'C', displayName: 'Session choices' }] };
    let m = path.match(/^\/sites\/SITE\/lists\/(\w)\/items\/(\d+)\/fields$/);
    if (m && method === 'PATCH') { Object.assign(lists[m[1]].find((r) => r.id === m[2]).fields, body); return {}; }
    m = path.match(/^\/sites\/SITE\/lists\/(\w)\/items\?.*?(?:&skip=(\d+))?$/);
    if (m && method === 'GET') {
      const from = Number(m[2] || 0);
      const page = lists[m[1]].slice(from, from + pageSize);
      const more = from + pageSize < lists[m[1]].length;
      return { value: page, ...(more ? { '@odata.nextLink': `https://graph.microsoft.com/v1.0/sites/SITE/lists/${m[1]}/items?x=1&skip=${from + pageSize}` } : {}) };
    }
    throw new Error(`unexpected ${method} ${path}`);
  };
  return { graph, calls, lists };
}

const sessions = [
  { Title: 'Keynote', Day: '2027-07-30T07:00:00Z', StartTime: '9:00 AM', EndTime: '10:30 AM' },
  { Title: 'Gala', Day: '2027-07-31T07:00:00Z', StartTime: '8:00 PM', EndTime: '12:00 AM' },
  { Title: 'Typo', Day: '2027-07-31T07:00:00Z', StartTime: 'ten', EndTime: '' },
];
const choices = [{ Title: 'A', Day: '2027-07-30T12:00:00Z', StartTime: '09:00' }, { Title: 'B', Day: '2027-07-31T12:00:00Z', StartTime: '20:00' }, { Title: 'C', Day: '2027-07-31T12:00:00Z', StartTime: '20:00' }];

test('migration: a dry run sends no PATCH', async () => {
  const f = fakeGraph({ sessions, choices });
  const report = await migrate(f.graph, SITE, { dryRun: true, log: () => {} });
  assert.equal(f.calls.filter((c) => c.method === 'PATCH').length, 0);
  assert.deepEqual(report, { written: 5, skipped: 1 });
});

test('migration: writes UTC moments across every page, skips an unreadable row, and a rerun changes nothing', async () => {
  const f = fakeGraph({ sessions, choices, pageSize: 2 });
  const lines = [];
  await migrate(f.graph, SITE, { dryRun: false, log: (l) => lines.push(l) });
  assert.deepEqual(f.lists.S.map((r) => [r.fields.Starts, r.fields.Ends]), [
    ['2027-07-30T13:00:00.000Z', '2027-07-30T14:30:00.000Z'],
    ['2027-08-01T00:00:00.000Z', '2027-08-01T04:00:00.000Z'],
    [undefined, undefined],
  ]);
  assert.deepEqual(f.lists.C.map((r) => r.fields.Starts), ['2027-07-30T13:00:00.000Z', '2027-08-01T00:00:00.000Z', '2027-08-01T00:00:00.000Z']);
  assert.ok(lines.some((l) => /Sessions #3: skipped/.test(l)));

  const before = f.calls.filter((c) => c.method === 'PATCH').length;
  const again = await migrate(f.graph, SITE, { dryRun: false, log: () => {} });
  assert.equal(f.calls.filter((c) => c.method === 'PATCH').length, before);
  assert.deepEqual(again, { written: 0, skipped: 6 });
});

test('migration: an Ends already filled in is kept', () => {
  const p = plan({ Day: '2027-07-30T07:00:00Z', StartTime: '9:00 AM', EndTime: '10:30 AM', Ends: '2027-07-30T15:00:00Z' }, true);
  assert.deepEqual(p, { write: { Starts: '2027-07-30T13:00:00.000Z' } });
});
