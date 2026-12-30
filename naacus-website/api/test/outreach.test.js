'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/outreach/core');
const { getOutreach, notifyMe, checkPlace, clearOutreachCache } = require('../src/outreach/handlers');
const { createMemoryOutreachStore, createOutreachStore } = require('../src/outreach/store');
const { OUTREACH_LISTS } = require('../src/outreach/schema');
const { graphColumn } = require('../src/store/schema');
const m = require('../src/members/handlers');
const { createMemoryMembershipStore } = require('../src/members/store');
const { loadConfig } = require('../src/config');

const NOW = new Date('2027-02-10T15:00:00Z');
const SOUTH_ONLY = { availability: [{ program: 'Volunteer applications', scope: 'Regions', regions: ['South'] }] };

test.beforeEach(() => clearOutreachCache());

// ---- the diocese list and regions ----

test('only a whole diocese name from the list is accepted; accents, case and St./Saint are ignored', () => {
  assert.equal(core.DIOCESES.length >= 200, true);
  assert.equal(core.findDiocese('diocese of arlington').name, 'Diocese of Arlington');
  assert.equal(core.findDiocese('diocese of saint augustine')?.name, 'Diocese of St. Augustine');
  assert.equal(core.findDiocese('Arlington'), null);
  assert.equal(core.findDiocese('St Marys Arlingtn'), null);
  assert.equal(core.findDiocese(''), null);
  assert.equal(core.findDiocese('outside the united states').kind, 'outside');
});

test('the region comes from the diocese; eparchies and military use the state; outside the U.S. has none', () => {
  assert.equal(core.regionFor({ diocese: 'Diocese of Arlington', state: 'MD' }), 'South');
  assert.equal(core.regionFor({ diocese: 'Archdiocese of Washington', state: '' }), 'South');
  assert.equal(core.regionFor({ diocese: 'Archdiocese of Chicago' }), 'Midwest');
  const military = core.DIOCESES.find((d) => !d.states.length);
  assert.equal(core.regionFor({ diocese: military.name, state: 'ca' }), 'West');
  assert.equal(core.regionFor({ diocese: military.name, state: '' }), '');
  assert.equal(core.regionFor({ diocese: core.OUTSIDE_US, state: 'PA' }), '');
  assert.equal(core.stateMismatch('Diocese of Arlington', 'MD'), true);
  assert.equal(core.stateMismatch('Diocese of Arlington', 'VA'), false);
});

test('the committee\'s Regions list replaces the Census regions only when it has rows', () => {
  assert.equal(core.regionsFrom(null), core.DEFAULT_REGIONS);
  assert.deepEqual(core.regionsFrom([{ name: 'Mid-Atlantic', states: 'pa, NJ; de' }, { name: 'Empty', states: '' }]), { 'Mid-Atlantic': ['PA', 'NJ', 'DE'] });
});

test('programs: no row = nationwide; regions, opening and closing dates (Philadelphia dates)', () => {
  const a = core.availabilityFrom([
    { program: 'Volunteer applications', scope: 'Regions', regions: ['South', 'Northeast'] },
    { program: 'Membership', scope: 'Nationwide', opens: '2027-03-01' },
    { program: 'Newsletter', scope: 'Closed' },
    { program: 'Conference 2027 registration', scope: 'Nationwide', closes: '2027-02-09' },
  ]);
  assert.equal(core.programState(a.volunteer, 'South', NOW), 'open');
  assert.equal(core.programState(a.volunteer, 'West', NOW), 'not_in_region');
  assert.equal(core.programState(a.volunteer, '', NOW), 'not_in_region');
  assert.equal(core.programState(a.membership, 'West', NOW), 'not_yet');
  assert.equal(core.programState(a.newsletter, 'South', NOW), 'closed');
  assert.equal(core.programState(a.registration, 'South', NOW), 'closed');
  assert.equal(core.programState(core.availabilityFrom([]).volunteer, '', NOW), 'open');
  // 11:30 pm in Philadelphia on Feb 28 is still before a March 1 opening.
  assert.equal(core.programState(a.membership, 'South', new Date('2027-03-01T04:30:00Z')), 'not_yet');
  assert.equal(core.programState(a.membership, 'South', new Date('2027-03-01T05:30:00Z')), 'open');
});

// ---- GET /api/outreach and the server check ----

test('GET /api/outreach: every program by region; everything open while the lists are missing or down', async () => {
  const open = await getOutreach({ store: null, now: NOW });
  assert.deepEqual(Object.keys(open.body.regions), ['Northeast', 'Midwest', 'South', 'West']);
  assert.equal(open.body.programs.volunteer.West, 'open');
  clearOutreachCache();
  const res = await getOutreach({ store: createMemoryOutreachStore(SOUTH_ONLY), now: NOW });
  assert.equal(res.body.programs.volunteer.South, 'open');
  assert.equal(res.body.programs.volunteer.West, 'not_in_region');
  assert.equal(res.body.programs.membership.West, 'open');
  clearOutreachCache();
  const logs = [];
  const down = { async readConfig() { throw new Error('Graph 503'); } };
  assert.equal((await getOutreach({ store: down, now: NOW, log: (l) => logs.push(l) })).body.programs.volunteer.West, 'open');
  assert.match(logs[0], /lists unavailable/);
});

test('checkPlace: refuses text not on the list, gives the official name and the region, enforces the switches', async () => {
  const store = createMemoryOutreachStore(SOUTH_ONLY);
  assert.equal((await checkPlace({ store, program: 'volunteer', diocese: 'Arlington', state: 'VA', now: NOW })).error, 'invalid_diocese');
  assert.equal((await checkPlace({ store, program: 'volunteer', diocese: '', state: 'VA', now: NOW })).error, 'invalid_diocese');
  assert.deepEqual(await checkPlace({ store, program: 'volunteer', diocese: 'diocese of arlington', state: 'MD', now: NOW }), { diocese: 'Diocese of Arlington', state: 'VA', region: 'South' });
  const west = await checkPlace({ store, program: 'volunteer', diocese: 'Archdiocese of Los Angeles', now: NOW });
  assert.equal(west.error, 'not_open');
  assert.equal(west.state, 'not_in_region');
  assert.deepEqual(await checkPlace({ store, diocese: '', required: false, now: NOW }), { diocese: '', state: '', region: '' });
});

// ---- Notify me ----

test('Notify me: saved once per person and program; refused when already open; never says who is known', async () => {
  const store = createMemoryOutreachStore(SOUTH_ONLY);
  const body = { email: ' Ada@Example.com ', program: 'volunteer', diocese: 'Archdiocese of Los Angeles', state: 'CA', language: 'fr' };
  assert.equal((await notifyMe({ store, body, now: NOW })).body.status, 'saved');
  assert.equal((await notifyMe({ store, body, now: NOW })).body.status, 'saved');
  assert.equal(store.notify.length, 1);
  assert.deepEqual(store.notify[0], {
    email: 'ada@example.com', program: 'Volunteer applications', diocese: 'Archdiocese of Los Angeles', region: 'West', state: 'CA', language: 'fr', askedOn: NOW.toISOString(),
  });
  assert.equal((await notifyMe({ store, body: { ...body, diocese: 'Diocese of Dallas' }, now: NOW })).body.error, 'already_open');
  assert.equal((await notifyMe({ store, body: { ...body, diocese: 'Los Angeles' }, now: NOW })).body.error, 'invalid_diocese');
  assert.equal((await notifyMe({ store, body: { ...body, program: 'donation' }, now: NOW })).body.error, 'invalid_program');
  assert.equal((await notifyMe({ store, body: { ...body, email: 'nope' }, now: NOW })).body.error, 'invalid_email');
  assert.equal((await notifyMe({ store, body: { ...body, email: 'bot@example.com', website: 'x' }, now: NOW })).body.status, 'saved');
  assert.equal(store.notify.length, 1);
});

// ---- the forms ----

const config = loadConfig({ SITE_URL: 'https://www.naacus.org', STRIPE_WEBHOOK_SECRET: 'whsec_test' });
const VOLUNTEER = {
  firstName: 'Grace', lastName: 'Mensah', email: 'grace@example.com', phone: '215-555-0100', city: 'Los Angeles', state: 'CA',
  volunteerInterests: ['Youth Programs'], availability: ['Saturday'], timePreference: 'Morning', hoursPerMonth: '6-10',
  emergencyName: 'Kofi Mensah', emergencyRelationship: 'Spouse', emergencyPhone: '215-555-0101', whyVolunteer: 'To serve.', language: 'en',
  parishName: 'St. Brendan', zipCode: '90020',
};

test('volunteer form: needs a diocese from the list, refused where not open, and tagged with region and consent', async () => {
  const store = createMemoryMembershipStore();
  const outreach = createMemoryOutreachStore(SOUTH_ONLY);
  const deps = { config, store, outreach, send: async () => {}, now: NOW, log: () => {} };
  const typed = await m.applyToVolunteer({ ...deps, body: { ...VOLUNTEER, diocese: 'St Marys Arlingtn' } });
  assert.deepEqual([typed.status, typed.body], [400, { code: 'invalid_diocese', fields: ['diocese'] }]);
  const west = await m.applyToVolunteer({ ...deps, body: { ...VOLUNTEER, diocese: 'Archdiocese of Los Angeles' } });
  assert.deepEqual([west.status, west.body], [409, { code: 'not_open', region: 'West' }]);
  assert.equal(store.tables.volunteers.length, 0);
  const ok = await m.applyToVolunteer({ ...deps, body: { ...VOLUNTEER, state: 'TX', diocese: 'diocese of dallas', shareWithLeader: true } });
  assert.equal(ok.status, 201);
  assert.deepEqual(store.tables.volunteers[0].place, { Region: 'South', ShareWithLeader: true, Diocese: 'Diocese of Dallas', Parish: 'St. Brendan' });
  assert.equal((await m.applyToVolunteer({ ...deps, body: { ...VOLUNTEER, diocese: 'Diocese of Dallas', parishName: '' } })).body.code, 'missing_fields');
  assert.equal((await m.applyToVolunteer({ ...deps, body: { ...VOLUNTEER, diocese: 'Diocese of Dallas', zipCode: '' } })).body.code, 'missing_fields');
  assert.equal((await m.applyToVolunteer({ ...deps, body: { ...VOLUNTEER, diocese: 'Outside the United States', zipCode: '' } })).status, 409);
});

test('a list without the new columns yet keeps the application and only logs it', async () => {
  const store = createMemoryMembershipStore();
  store.tagPlace = async () => { throw new Error('Field not recognized'); };
  const logs = [];
  const res = await m.applyToVolunteer({ config, store, send: async () => {}, now: NOW, log: (l) => logs.push(l), body: { ...VOLUNTEER, diocese: 'Archdiocese of Los Angeles' } });
  assert.equal(res.status, 201);
  assert.match(logs.join('\n'), /outreach columns not written/);
});

// ---- SharePoint ----

test('the outreach lists are valid SharePoint columns, seeded with every program and the Census regions', () => {
  OUTREACH_LISTS.forEach((list) => list.columns.forEach((c) => assert.ok(graphColumn(c, (name) => `id-${name}`), `${list.displayName}.${c.name}`)));
  const programs = OUTREACH_LISTS.find((l) => l.key === 'programAvailability');
  assert.deepEqual(programs.seed.map((r) => r.Title), Object.values(core.PROGRAMS));
  const regions = OUTREACH_LISTS.find((l) => l.key === 'outreachRegions');
  assert.equal(regions.seed.find((r) => r.Title === 'South').States.split(', ').length, 17);
});

test('the Graph store finds the lists by name and reads the committee\'s choices', async () => {
  const calls = [];
  const graph = async (path, opts = {}) => {
    calls.push([opts.method || 'GET', path]);
    if (path.includes('/lists?')) return { value: [{ id: 'L1', displayName: 'Program availability' }, { id: 'L2', displayName: 'Regions' }] };
    if (path.includes('/lists/L1/items')) return { value: [{ id: '1', fields: { Title: 'Volunteer applications', Scope: 'Regions', Regions: [{ LookupId: 3, LookupValue: 'South' }] } }] };
    if (path.includes('/lists/L2/items')) return { value: [] };
    throw new Error(`unexpected ${path}`);
  };
  const cfg = await createOutreachStore(graph, { siteId: 'site' }).readConfig();
  assert.deepEqual(cfg.availability, [{ program: 'Volunteer applications', scope: 'Regions', regions: ['South'], opens: undefined, closes: undefined }]);
  assert.deepEqual(cfg.regions, []);
  assert.equal(cfg.leaders, null);
  assert.equal(calls.filter(([, p]) => p.includes('/lists?')).length, 1);
});

test('the state comes from the diocese; asked only for a diocese over two states or with none', async () => {
  assert.equal(core.stateFor('Diocese of Arlington', 'MD'), 'VA');
  assert.equal(core.stateFor('Diocese of Arlington', ''), 'VA');
  assert.equal(core.stateFor('Archdiocese of Washington', 'md'), 'MD');
  assert.equal(core.stateFor('Archdiocese of Washington', 'VA'), '');
  const military = core.DIOCESES.find((d) => !d.states.length);
  assert.equal(core.stateFor(military.name, 'tx'), 'TX');
  assert.equal(core.stateFor(core.OUTSIDE_US, 'PA'), '');
  const store = createMemoryOutreachStore();
  assert.equal((await checkPlace({ store, diocese: 'Archdiocese of Washington', state: '', now: NOW })).error, 'choose_state');
  assert.deepEqual(await checkPlace({ store, diocese: 'Archdiocese of Washington', state: 'DC', now: NOW }), { diocese: 'Archdiocese of Washington', state: 'DC', region: 'South' });

  const members = createMemoryMembershipStore();
  const deps = { config, store: members, outreach: store, send: async () => {}, now: NOW, log: () => {} };
  const { state, ...noState } = VOLUNTEER; // eslint-disable-line no-unused-vars
  assert.equal((await m.applyToVolunteer({ ...deps, body: { ...noState, diocese: 'Diocese of Arlington' } })).status, 201);
  assert.equal(members.tables.volunteers[0].state, 'VA');
  assert.deepEqual((await m.applyToVolunteer({ ...deps, body: { ...noState, diocese: 'Archdiocese of Washington' } })).body, { code: 'choose_state', fields: ['state'] });
});

test('membership: the parish is required; diocese and state come from the server check', async () => {
  const store = createMemoryMembershipStore({ fees: [{ type: 'Individual', registrationFee: 20, annualDues: 10, status: 'Published' }] });
  const stripe = { checkout: { sessions: { async create(p) { return { id: 'cs_test_000000000001', url: 'https://checkout.stripe.com/c/1', ...p }; } } } };
  const outreach = createMemoryOutreachStore({ availability: [{ program: 'Membership', scope: 'Regions', regions: ['Northeast'] }] });
  const deps = { config, stripe, store, outreach, now: NOW, log: () => {} };
  const body = { membershipType: 'individual', firstName: 'Ada', lastName: 'Obi', email: 'ada@example.com', phone: '215 555 0100', language: 'en' };
  assert.equal((await m.join({ ...deps, body: { ...body, diocese: 'Archdiocese of Philadelphia' } })).body.code, 'missing_fields');
  assert.deepEqual((await m.join({ ...deps, body: { ...body, parishName: 'St. Brendan', diocese: 'Archdiocese of Los Angeles' } })).body, { code: 'not_open', region: 'West' });
  const ok = await m.join({ ...deps, body: { ...body, parishName: 'St. Charles', parishState: 'NJ', diocese: 'archdiocese of philadelphia', shareWithLeader: true } });
  assert.equal(ok.status, 201);
  const row = store.tables.members[0];
  assert.deepEqual([row.diocese, row.parishState, row.place], ['Archdiocese of Philadelphia', 'PA', { Region: 'Northeast', ShareWithLeader: true }]);
});

test('an eparchy or the military archdiocese needs the person\'s state', async () => {
  clearOutreachCache();
  const store = createMemoryOutreachStore();
  const eparchy = core.DIOCESES.find((d) => !d.states.length && d.kind !== 'outside');
  assert.ok(eparchy, 'the list has a diocese with no state of its own');
  assert.equal((await checkPlace({ store, diocese: eparchy.name, state: '', now: NOW })).error, 'choose_state');
  const ok = await checkPlace({ store, diocese: eparchy.name, state: 'TX', now: NOW });
  assert.deepEqual([ok.state, ok.region], ['TX', 'South']);
  assert.equal((await checkPlace({ store, diocese: core.OUTSIDE_US, state: '', now: NOW })).error, undefined);
});

test('registration and the newsletter close only when the switch closes them everywhere', async () => {
  const { openSomewhere } = require('../src/outreach/handlers');
  const cases = [
    [{ availability: [{ program: 'Conference 2027 registration', scope: 'Closed' }] }, 'registration', false],
    [{ availability: [{ program: 'Newsletter', scope: 'Nationwide', opens: '2027-03-01' }] }, 'newsletter', false],
    [{ availability: [{ program: 'Newsletter', scope: 'Regions', regions: ['West'] }] }, 'newsletter', true],
    [{}, 'registration', true],
  ];
  for (const [config, program, open] of cases) {
    clearOutreachCache();
    assert.equal(await openSomewhere({ store: createMemoryOutreachStore(config), program, now: NOW }), open, `${program} ${JSON.stringify(config)}`);
  }
  assert.equal(await openSomewhere({ store: null, program: 'newsletter', now: NOW }), true);
});

test('a closed newsletter refuses sign-ups; a closed registration refuses orders', async () => {
  const nl = require('../src/newsletter/handlers');
  const { createMemoryNewsletterStore } = require('../src/newsletter/store');
  clearOutreachCache();
  const closedNl = createMemoryOutreachStore({ availability: [{ program: 'Newsletter', scope: 'Closed' }] });
  const res = await nl.subscribe({
    store: createMemoryNewsletterStore([]), send: async () => {}, now: () => NOW.getTime(), log: () => {}, outreachStore: closedNl,
    body: { email: 'e@x.org', frequency: 'Weekly' },
  });
  assert.deepEqual([res.status, res.body.code], [409, 'not_open']);

  const { createOrder } = require('../src/handlers/createOrder');
  const { makeConfig, makeStripe, makeStore, validOrder, day } = require('./helpers');
  clearOutreachCache();
  const closedReg = createMemoryOutreachStore({ availability: [{ program: 'Conference 2027 registration', scope: 'Closed' }] });
  const order = await createOrder({ config: makeConfig(), stripe: makeStripe(), store: makeStore({}), body: validOrder(), outreachStore: closedReg, now: day('2027-02-10') });
  assert.deepEqual([order.status, order.body.code], [409, 'not_open']);
  clearOutreachCache();
});

test('the newsletter adapter passes the outreach store, so a closed Newsletter refuses sign-ups', async () => {
  const { newsletterDeps } = require('../src/newsletter/deps');
  const nl = require('../src/newsletter/handlers');
  const { createMemoryNewsletterStore } = require('../src/newsletter/store');
  const outreachStore = createMemoryOutreachStore({ availability: [{ program: 'Newsletter', scope: 'Closed' }] });
  const deps = newsletterDeps({ newsletterStore: createMemoryNewsletterStore([]), sendNewsletterMail: async () => {}, outreachStore });
  assert.equal(deps.outreachStore, outreachStore);
  clearOutreachCache();
  const res = await nl.subscribe({ ...deps, body: { email: 'e@x.org', frequency: 'Weekly' } });
  assert.deepEqual([res.status, res.body.code], [409, 'not_open']);
  clearOutreachCache();
});

test('a made-up state code is no state: an eparchy with "ZZ" still needs a state', async () => {
  clearOutreachCache();
  assert.equal(core.cleanState('zz'), '');
  assert.equal(core.cleanState('pr'), 'PR');
  const eparchy = core.DIOCESES.find((d) => !d.states.length && d.kind !== 'outside');
  assert.equal((await checkPlace({ store: createMemoryOutreachStore(), diocese: eparchy.name, state: 'ZZ', now: NOW })).error, 'choose_state');
});

test('Notify me rows added twice at the same moment are counted once', async () => {
  const graph = async (path) => {
    if (path.includes('/lists?')) return { value: [{ id: 'N1', displayName: 'Notify me' }] };
    if (path.includes('/lists/N1/items')) {
      return { value: [
        { id: '1', fields: { Title: 'a@x.org', Program: 'Volunteer applications', Region: 'West' } },
        { id: '2', fields: { Title: 'A@x.org', Program: 'Volunteer applications', Region: 'West' } },
        { id: '3', fields: { Title: 'a@x.org', Program: 'Membership', Region: 'None' } },
      ] };
    }
    throw new Error(`unexpected ${path}`);
  };
  const rows = await createOutreachStore(graph, { siteId: 'site' }).readNotify();
  assert.deepEqual(rows, [
    { program: 'Volunteer applications', region: 'West', told: false },
    { program: 'Membership', region: '', told: false },
  ]);
});

test('region columns look up the Regions list, and a lookup is added once that list exists', async () => {
  const leaders = OUTREACH_LISTS.find((l) => l.key === 'diocesanLeaders').columns.find((c) => c.name === 'Region');
  assert.deepEqual(graphColumn(leaders, (name) => (name === 'Regions' ? 'R' : null)).lookup, { listId: 'R', columnName: 'Title', allowMultipleValues: false });
  assert.equal(graphColumn(leaders), null);
  const { provision } = require('../scripts/provision-sharepoint');
  const posts = [];
  const graph = async (path, opts = {}) => {
    if (opts.method === 'POST') { posts.push([path, opts.body]); return { id: `new-${opts.body.displayName}` }; }
    if (path.startsWith('/sites/naacus.sharepoint.com:')) return { id: 'S', displayName: 'Site', webUrl: 'u' };
    if (path.includes('/lists?')) return { value: [] };
    return { value: [] };
  };
  const lists = OUTREACH_LISTS.filter((l) => ['programAvailability', 'outreachRegions'].includes(l.key)).map(({ seed, ...l }) => l);
  await provision(graph, 'https://naacus.sharepoint.com/sites/X', { lists, log: () => {} });
  const created = posts.find(([p, b]) => p.endsWith('/lists') && b.displayName === 'Program availability')[1];
  assert.ok(!created.columns.some((c) => c.name === 'Regions'), 'not in the first create (Regions comes later)');
  const lookup = posts.find(([p, b]) => p.includes('/new-Program availability/columns') && b.name === 'Regions')[1];
  assert.deepEqual(lookup.lookup, { listId: 'new-Regions', columnName: 'Title', allowMultipleValues: true });
});

test('a leader\'s region (one lookup, given by id) is read as its name', async () => {
  const graph = async (path) => {
    if (path.includes('/lists?')) return { value: [{ id: 'L2', displayName: 'Regions' }, { id: 'L3', displayName: 'Diocesan leaders' }] };
    if (path.includes('/lists/L2/items')) return { value: [{ id: '4', fields: { Title: 'West', States: 'CA' } }] };
    if (path.includes('/lists/L3/items')) return { value: [{ id: '9', fields: { Title: 'A leader', RegionLookupId: '4' } }] };
    return { value: [] };
  };
  const { createOutreachStore } = require('../src/outreach/store');
  const cfg = await createOutreachStore(graph, { siteId: 'S' }).readConfig();
  assert.equal(cfg.leaders[0].region, 'West');
});
