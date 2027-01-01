'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { LISTS, graphColumn, listByKey } = require('../src/store/schema');
const {
  ORDER_COLUMNS, ATTENDEE_COLUMNS, ORDER_ACCOUNTING_COLUMNS, ATTENDEE_ACCOUNTING_COLUMNS, ITEM_ACCOUNTING_COLUMNS, ITEM_ORDER_COLUMNS,
} = require('../src/store/sharepoint');
const { TYPE_IDS } = require('../src/catalog');
const { provision, parseSite, envName, WEBSITE_LISTS } = require('../scripts/provision-sharepoint');

const columnNames = (key) => new Set(['Title', ...listByKey(key).columns.map((c) => c.name)]);

test('there are 11 lists with unique names and columns', () => {
  assert.equal(LISTS.length, 11);
  assert.equal(new Set(LISTS.map((l) => l.displayName)).size, 11);
  for (const list of LISTS) {
    const names = list.columns.map((c) => c.name);
    assert.equal(new Set(names).size, names.length, `${list.displayName} has a duplicate column`);
    assert.ok(!names.includes('Title'), `${list.displayName} redefines Title`);
    list.columns.forEach((c) => assert.match(c.name, /^[A-Z][A-Za-z]+$/, `${c.name} is not a safe internal name`));
  }
});

test('every column the server writes exists in the lists', () => {
  const orders = columnNames('orders');
  Object.values(ORDER_COLUMNS).forEach((name) => assert.ok(orders.has(name), `Orders is missing ${name}`));
  const attendees = columnNames('attendees');
  Object.values(ATTENDEE_COLUMNS).forEach((name) => assert.ok(attendees.has(name), `Attendees is missing ${name}`));
  Object.values(ORDER_ACCOUNTING_COLUMNS).forEach((name) => assert.ok(orders.has(name), `Orders is missing ${name}`));
  Object.values(ATTENDEE_ACCOUNTING_COLUMNS).forEach((name) => assert.ok(attendees.has(name), `Attendees is missing ${name}`));
  const itemOrders = columnNames('itemOrders');
  [...Object.values(ITEM_ORDER_COLUMNS), ...Object.values(ITEM_ACCOUNTING_COLUMNS)].forEach((name) => assert.ok(itemOrders.has(name), `Item orders is missing ${name}`));
});

test('every ticket type the server sells has a row in Ticket prices', () => {
  const seeded = listByKey('ticketPrices').seed.map((r) => r.TicketType).sort();
  assert.deepEqual(seeded, [...TYPE_IDS].sort());
});

test('every column turns into a Graph column definition, except pictures added by hand', () => {
  for (const list of LISTS) list.columns.forEach((c) => (c.type === 'image' ? assert.equal(graphColumn(c), null) : assert.ok(graphColumn(c).name)));
  assert.deepEqual(graphColumn({ name: 'Day', type: 'date' }).dateTime, { format: 'dateOnly', displayAs: 'standard' });
  assert.equal(graphColumn({ name: 'OpenTo', type: 'choices', choices: ['a'] }).choice.displayAs, 'checkBoxes');
});

test('the site address is checked', () => {
  assert.deepEqual(parseSite('https://naacus.sharepoint.com/sites/NAACUS2027/Lists/x'), { host: 'naacus.sharepoint.com', path: '/sites/NAACUS2027' });
  assert.throws(() => parseSite('https://example.com/sites/a'));
  assert.throws(() => parseSite('http://naacus.sharepoint.com/sites/a'));
  assert.equal(envName('sessionChoices'), 'SHAREPOINT_SESSION_CHOICES_LIST_ID');
  assert.equal(envName('orders'), 'SHAREPOINT_ORDERS_LIST_ID');
});

function fakeGraph(existingLists = []) {
  const calls = [];
  const lists = existingLists.map((l, i) => ({ id: `L${i}`, columns: [], items: [], ...l }));
  const graph = async (path, { method = 'GET', body } = {}) => {
    calls.push({ method, path, body });
    if (path.startsWith('/sites/naacus.sharepoint.com:')) return { id: 'SITE', displayName: 'NAACUS 2027', webUrl: 'https://x' };
    let m;
    if (method === 'GET' && /^\/sites\/SITE\/lists\?/.test(path)) return { value: lists.map(({ id, displayName }) => ({ id, displayName })) };
    if (method === 'POST' && path === '/sites/SITE/lists') {
      const created = { id: `L${lists.length}`, displayName: body.displayName, columns: body.columns.map((c) => ({ name: c.name })), items: [] };
      lists.push(created);
      return created;
    }
    if ((m = path.match(/^\/sites\/SITE\/lists\/(L\d+)\/columns/))) {
      const list = lists.find((l) => l.id === m[1]);
      if (method === 'GET') return { value: [{ id: 't', name: 'Title', indexed: false }, ...list.columns] };
      if (method === 'POST') { list.columns.push({ name: body.name }); return body; }
      return {};
    }
    if ((m = path.match(/^\/sites\/SITE\/lists\/(L\d+)\/items/))) {
      const list = lists.find((l) => l.id === m[1]);
      if (method === 'GET') return { value: list.items.map((fields) => ({ fields })) };
      list.items.push(body.fields); return body;
    }
    throw new Error(`unexpected ${method} ${path}`);
  };
  return { graph, calls, lists };
}

test('setup creates all lists with starting rows, then changes nothing on a second run', async () => {
  const fake = fakeGraph();
  const first = await provision(fake.graph, 'https://naacus.sharepoint.com/sites/NAACUS2027', { log: () => {} });
  assert.equal(first.created.length, 9);
  assert.equal(fake.lists.find((l) => l.displayName === 'Ticket prices').items.length, 7);
  assert.equal(fake.lists.find((l) => l.displayName === 'Registration settings').items.length, 10);
  assert.equal(first.env.SHAREPOINT_SITE_ID, 'SITE');
  assert.equal(Object.keys(first.env).length, 10);

  const start = fake.calls.length;
  const second = await provision(fake.graph, 'https://naacus.sharepoint.com/sites/NAACUS2027', { log: () => {} });
  assert.equal(second.created.length, 0);
  assert.equal(second.columnsAdded.length, 0);
  // The fake never remembers the Title index, so only that PATCH may repeat; nothing is added.
  const writes = fake.calls.slice(start).filter((c) => c.method === 'POST');
  assert.deepEqual(writes, []);
});

test('an interrupted seeding run is finished on the next run, keeping committee values', async () => {
  const fake = fakeGraph([{ displayName: 'Ticket prices', columns: [], items: [{ Title: 'Adult', TicketType: 'adult', RegularPrice: 999 }] }]);
  await provision(fake.graph, 'https://naacus.sharepoint.com/sites/NAACUS2027', { log: () => {} });
  const rows = fake.lists.find((l) => l.displayName === 'Ticket prices').items;
  assert.equal(rows.length, 7);
  assert.equal(rows.filter((r) => r.TicketType === 'adult').length, 1);
  assert.equal(rows.find((r) => r.TicketType === 'adult').RegularPrice, 999);
});

test('setup adds only missing columns to an existing list and keeps its rows', async () => {
  const fake = fakeGraph([{ displayName: 'Orders', columns: [{ name: 'Status' }], items: [{ Title: 'NAACUS27-AAAAAA' }] }]);
  const report = await provision(fake.graph, 'https://naacus.sharepoint.com/sites/NAACUS2027', { log: () => {} });
  assert.ok(!report.created.includes('Orders'));
  assert.ok(report.columnsAdded.includes('Orders.PayerEmail'));
  assert.ok(!report.columnsAdded.includes('Orders.Status'));
  assert.equal(fake.calls.filter((c) => c.method === 'DELETE').length, 0);
});

test('a dry run sends nothing', async () => {
  const lines = [];
  await provision(null, 'https://naacus.sharepoint.com/sites/NAACUS2027', { dryRun: true, log: (l) => lines.push(l) });
  assert.ok(lines.some((l) => l.startsWith('Session choices')));
});

test('--website adds the two content lists and only the missing ShowRegisterButton row', async () => {
  const settings = listByKey('settings').seed.filter((r) => r.Title !== 'ShowRegisterButton').map((r) => ({ ...r, Value: 'kept' }));
  const fake = fakeGraph([{ displayName: 'Registration settings', columns: [{ name: 'Value' }, { name: 'Notes' }], items: settings.map((r) => ({ ...r })) }]);
  const report = await provision(fake.graph, 'https://naacus.sharepoint.com/sites/NAACUS2027', { log: () => {}, lists: WEBSITE_LISTS });
  assert.deepEqual(report.created.sort(), ['Questions and answers', 'Speakers']);
  const rows = fake.lists.find((l) => l.displayName === 'Registration settings').items;
  assert.equal(rows.length, settings.length + 1);
  assert.equal(rows.find((r) => r.Title === 'ShowRegisterButton').Value, 'No');
  assert.ok(rows.filter((r) => r.Title !== 'ShowRegisterButton').every((r) => r.Value === 'kept'));
  assert.equal(fake.lists.find((l) => l.displayName === 'Speakers').items.length, 3);
  assert.equal(fake.lists.find((l) => l.displayName === 'Questions and answers').items.length, 8);
  assert.ok(report.warnings.some((w) => w.includes('Speakers › Photo')));
});

test('starting content has both languages on every row', () => {
  for (const row of listByKey('speakers').seed) ['Title', 'RoleEn', 'RoleFr', 'TitleEn', 'TitleFr'].forEach((k) => assert.ok(row[k], `speaker ${row.Title} lacks ${k}`));
  for (const row of listByKey('faq').seed) ['Title', 'QuestionFr', 'AnswerEn', 'AnswerFr'].forEach((k) => assert.ok(row[k], `question ${row.Title} lacks ${k}`));
});
