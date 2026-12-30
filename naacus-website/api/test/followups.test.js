'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const f = require('../src/outreach/followups');
const { createMemoryOutreachStore } = require('../src/outreach/store');
const { createMemoryMembershipStore } = require('../src/members/store');

const SITE = 'https://www.naacus.org';
const STP = 'Archdiocese of St. Paul and Minneapolis';

// ---- E1: "Now open in your region" ----

function notifyStore(availability, rows) {
  const store = createMemoryOutreachStore({ availability });
  rows.forEach((r) => store.notify.push(r));
  return store;
}

test('opening email goes once to each person whose program opened in their region, then Told is ticked', async () => {
  const store = notifyStore([{ program: 'Membership', scope: 'Regions', regions: ['Midwest'] }], [
    { id: '1', email: 'a@example.com', program: 'Membership', region: 'Midwest', language: 'en' },
    { id: '2', email: 'a@example.com', program: 'Membership', region: 'Midwest', language: 'en' }, // same person twice
    { id: '3', email: 'b@example.com', program: 'Membership', region: 'South', language: 'en' }, // not open there
    { id: '4', email: 'c@example.com', program: 'Membership', region: 'Midwest', language: 'fr', told: true }, // already told
  ]);
  const sent = [];
  const report = await f.sendOpenings({ outreachStore: store, sendMail: async (msg) => sent.push(msg), siteUrl: SITE });
  assert.deepEqual(report, { openings: 1, errors: 0 });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'a@example.com');
  assert.equal(sent[0].subject, 'Membership is now open in the Midwest');
  assert.match(sent[0].html, /href="https:\/\/www\.naacus\.org\/membership\?lang=en"/);
  assert.deepEqual(store.notify.map((n) => n.told === true), [true, true, false, true]);
  // A second run sends nothing.
  assert.deepEqual(await f.sendOpenings({ outreachStore: store, sendMail: async (msg) => sent.push(msg), siteUrl: SITE }), { openings: 0, errors: 0 });
});

test('opening email in French, for volunteers, with the French region name', async () => {
  const store = notifyStore([{ program: 'Volunteer applications', scope: 'Nationwide' }], [
    { id: '1', email: 'v@example.com', program: 'Volunteer applications', region: 'Northeast', language: 'fr' },
  ]);
  const sent = [];
  await f.sendOpenings({ outreachStore: store, sendMail: async (msg) => sent.push(msg), siteUrl: SITE });
  assert.equal(sent[0].subject, 'Les candidatures de bénévoles sont maintenant ouvertes dans la région Nord-Est');
  assert.match(sent[0].html, /Devenir bénévole/);
  assert.match(sent[0].html, /volunteer\?lang=fr/);
});

test('a failed email leaves the row untold for the next run', async () => {
  const store = notifyStore(null, [{ id: '1', email: 'a@example.com', program: 'Membership', region: 'West', language: 'en' }]);
  const report = await f.sendOpenings({ outreachStore: store, sendMail: async () => { throw new Error('mail down'); }, siteUrl: SITE });
  assert.deepEqual(report, { openings: 0, errors: 1 });
  assert.notEqual(store.notify[0].told, true); // claim put back for the next run
});

test('closed or not-yet programs send nothing', async () => {
  const store = notifyStore([{ program: 'Membership', scope: 'Nationwide', opens: '2099-01-01' }], [
    { id: '1', email: 'a@example.com', program: 'Membership', region: 'West', language: 'en' },
  ]);
  const report = await f.sendOpenings({ outreachStore: store, sendMail: async () => assert.fail('no email'), siteUrl: SITE });
  assert.equal(report.openings, 0);
});

// ---- E2: the weekly digest ----

test('digest week: Monday 8 a.m. Eastern starts a new week', () => {
  // Monday 2027-01-11, 7 a.m. Eastern (12:00 UTC): still last week's digest.
  assert.deepEqual(f.digestWeek(new Date('2027-01-11T12:00:00Z')), { week: '2027-01-04', from: '2026-12-28' });
  // 9 a.m. Eastern: this week's.
  assert.deepEqual(f.digestWeek(new Date('2027-01-11T14:00:00Z')), { week: '2027-01-11', from: '2027-01-04' });
  // Thursday: still this week's (a late run still sends it).
  assert.deepEqual(f.digestWeek(new Date('2027-01-14T20:00:00Z')), { week: '2027-01-11', from: '2027-01-04' });
});

function digestSetup() {
  const leaders = [
    { id: '7', name: 'Leader One', diocese: STP, role: 'Diocesan leader', active: true, account: 'leader@example.com', language: 'en', lastDigest: '' },
    { id: '8', name: 'Coordinator', diocese: '', role: 'Regional coordinator', active: true, account: 'coord@example.com' },
    { id: '9', name: 'Former', diocese: STP, role: 'Diocesan leader', active: false, account: 'old@example.com' },
  ];
  const outreachStore = createMemoryOutreachStore({ leaders });
  const membershipStore = createMemoryMembershipStore({
    members: [
      { status: 'Active', firstName: 'Ada', lastName: 'One', email: 'ada@example.com', phone: '555-0100', parishName: 'Saint Peter', parishCity: 'Saint Paul', diocese: STP, joinedOn: '2027-01-06T15:00:00Z', shareWithLeader: true },
      { status: 'Active', firstName: 'No', lastName: 'Consent', email: 'no@example.com', diocese: STP, joinedOn: '2027-01-06T15:00:00Z', shareWithLeader: false },
      { status: 'Active', firstName: 'Test', lastName: 'Row', email: 't@example.com', diocese: STP, joinedOn: '2027-01-06T15:00:00Z', shareWithLeader: true, testMode: true },
      { status: 'Awaiting payment', firstName: 'Un', lastName: 'Paid', email: 'u@example.com', diocese: STP, joinedOn: '2027-01-06T15:00:00Z', shareWithLeader: true },
      { status: 'Active', firstName: 'Last', lastName: 'Week', email: 'lw@example.com', diocese: STP, joinedOn: '2027-01-02T15:00:00Z', shareWithLeader: true },
      { status: 'Active', firstName: 'Other', lastName: 'Diocese', email: 'od@example.com', diocese: 'Diocese of Winona-Rochester', joinedOn: '2027-01-06T15:00:00Z', shareWithLeader: true },
    ],
    volunteers: [
      { status: 'New', firstName: 'Vic', lastName: 'Two', email: 'vic@example.com', city: 'Minneapolis', place: { Diocese: STP, Parish: 'Ascension', ShareWithLeader: true }, submittedOn: '2027-01-08T15:00:00Z' },
    ],
  });
  return { leaders, outreachStore, membershipStore };
}

test('digest lists only new people in the leader’s diocese who agreed to share, once per week', async () => {
  const { leaders, outreachStore, membershipStore } = digestSetup();
  const now = new Date('2027-01-11T14:00:00Z'); // Monday 9 a.m. Eastern
  const sent = [];
  const report = await f.sendDigests({ outreachStore, membershipStore, sendMail: async (m) => sent.push(m), now });
  assert.deepEqual(report, { digests: 1, errors: 0 });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'leader@example.com');
  assert.equal(sent[0].subject, `2 new people in the ${STP}`);
  assert.match(sent[0].html, /Ada One/);
  assert.match(sent[0].html, /Vic Two/);
  ['No Consent', 'Test Row', 'Un Paid', 'Last Week', 'Other Diocese'].forEach((n) => assert.doesNotMatch(sent[0].html, new RegExp(n)));
  assert.equal(leaders[0].lastDigest, '2027-01-11');
  // The same week again: nothing.
  assert.deepEqual(await f.sendDigests({ outreachStore, membershipStore, sendMail: async (m) => sent.push(m), now }), { digests: 0, errors: 0 });
  assert.equal(sent.length, 1);
});

test('a quiet week sends no email but records the week', async () => {
  const { leaders, outreachStore, membershipStore } = digestSetup();
  const sent = [];
  await f.sendDigests({ outreachStore, membershipStore, sendMail: async (m) => sent.push(m), now: new Date('2027-02-15T14:00:00Z') });
  assert.equal(sent.length, 0);
  assert.equal(leaders[0].lastDigest, '2027-02-15');
});

test('digest in French', () => {
  const msg = f.digestEmail({ name: 'Leader One', diocese: STP, account: 'l@example.com', language: 'fr' }, [
    { kind: 'member', name: 'Ada One', email: 'ada@example.com', phone: '', parish: 'Saint Peter', city: 'Saint Paul' },
  ]);
  assert.equal(msg.subject, `1 nouvelle personne dans l’archidiocèse de St. Paul and Minneapolis`);
  assert.match(msg.html, /Ces personnes de l’archidiocèse de St\. Paul and Minneapolis/);
  assert.match(msg.html, /Nouveau membre/);
  assert.match(msg.html, /responsable diocésain NAACUS de l’archidiocèse/);
});

test('names in the digest are escaped', () => {
  const msg = f.digestEmail({ name: 'L', diocese: STP, account: 'l@example.com' }, [
    { kind: 'volunteer', name: '<b>x</b>', email: 'x@example.com', phone: '', parish: '', city: '' },
  ]);
  assert.doesNotMatch(msg.html, /<b>x<\/b>/);
  assert.match(msg.html, /&lt;b&gt;x&lt;\/b&gt;/);
});

test('the digest is never sent when its week can’t be recorded', async () => {
  const { outreachStore, membershipStore } = digestSetup();
  outreachStore.markDigestSent = async () => { throw new Error('no LastDigest column'); };
  const sent = [];
  const report = await f.sendDigests({ outreachStore, membershipStore, sendMail: async (m) => sent.push(m), now: new Date('2027-01-11T14:00:00Z') });
  assert.deepEqual(report, { digests: 0, errors: 1 });
  assert.equal(sent.length, 0);
});

// ---- more than 10 people: the 10 most recent in the email, everyone in a CSV file ----

const many = (count) => Array.from({ length: count }, (_, i) => ({
  kind: i % 4 === 3 ? 'volunteer' : 'member', name: `Person ${i + 1}`, email: `p${i + 1}@example.com`, phone: i === 0 ? '+1 555-0100' : '',
  parish: 'Notre-Dame', city: 'Saint Paul', on: new Date(Date.UTC(2027, 0, 10, 15) - i * 3600000).toISOString(),
}));
const csvOf = (msg) => Buffer.from(msg.attachments[0].contentBytes, 'base64').toString('utf8');

test('10 people: all in the email, no file', () => {
  const msg = f.digestEmail({ name: 'L', diocese: STP, account: 'l@example.com' }, many(10), '2027-01-11');
  assert.equal(msg.attachments, undefined);
  assert.match(msg.html, /Person 10/);
});

test('more than 10: totals, the 10 most recent, and everyone in the CSV', () => {
  const msg = f.digestEmail({ name: 'L', diocese: STP, account: 'l@example.com' }, many(100), '2027-01-11');
  assert.equal(msg.subject, `100 new people in the ${STP}`);
  assert.match(msg.html, />75<\/div>New members/);
  assert.match(msg.html, />25<\/div>Volunteers/);
  assert.match(msg.html, /All 100 are in the attached file/);
  assert.match(msg.html, /Person 10</);
  assert.doesNotMatch(msg.html, /Person 11</);
  const [att] = msg.attachments;
  assert.equal(att.name, 'naacus-new-people-2027-01-11.csv');
  assert.equal(att.contentType, 'text/csv');
  const csv = csvOf(msg);
  assert.ok(csv.startsWith('\uFEFF"Type","Name","Email","Phone","Parish","City","Date"\r\n'));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 101);
  assert.equal(lines[1], '"New member","Person 1","p1@example.com","+1 555-0100","Notre-Dame","Saint Paul","2027-01-10"');
});

test('the CSV in French, and formulas defused', () => {
  const people = many(11);
  people[1].name = '=HYPERLINK("http://x")';
  const msg = f.digestEmail({ name: 'L', diocese: STP, account: 'l@example.com', language: 'fr' }, people, '2027-01-11');
  assert.equal(msg.attachments[0].name, 'naacus-nouvelles-personnes-2027-01-11.csv');
  const csv = csvOf(msg);
  assert.ok(csv.includes('"Type","Nom","Courriel","Téléphone","Paroisse","Ville","Date"'));
  assert.ok(csv.includes('"Nouveau membre","Person 1"'));
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.match(msg.html, /Les 11 figurent dans le fichier joint/);
});

test('the mailer sends the attachment', async () => {
  const { createMembershipMailer } = require('../src/members/emails');
  const calls = [];
  const send = createMembershipMailer(async (url, opts) => { calls.push(opts.body); return {}; }, { from: 'conference@naacus.org', replyTo: 'info@naacus.org', siteUrl: SITE });
  const msg = f.digestEmail({ name: 'L', diocese: STP, account: 'l@example.com' }, many(12), '2027-01-11');
  await send('prepared', msg);
  assert.equal(calls[0].message.attachments[0].name, 'naacus-new-people-2027-01-11.csv');
  assert.equal(calls[0].message.toRecipients[0].emailAddress.address, 'l@example.com');
});

// ---- review fixes: claims, roles, programs ----

test('another run that already claimed the row means no second opening email', async () => {
  const store = notifyStore(null, [{ id: '1', email: 'a@example.com', program: 'Membership', region: 'West', language: 'en' }]);
  store.markNotifyTold = async () => false; // 412: changed since read
  const report = await f.sendOpenings({ outreachStore: store, sendMail: async () => assert.fail('no email'), siteUrl: SITE });
  assert.deepEqual(report, { openings: 0, errors: 0 });
});

test('Told is ticked before the email, so a failure after sending never resends', async () => {
  const store = notifyStore(null, [{ id: '1', email: 'a@example.com', program: 'Membership', region: 'West', language: 'en' }]);
  const order = [];
  const mark = store.markNotifyTold.bind(store);
  store.markNotifyTold = async (id, told, etag) => { order.push(`told:${told}`); return mark(id, told, etag); };
  await f.sendOpenings({ outreachStore: store, sendMail: async () => { order.push('email'); }, siteUrl: SITE });
  assert.deepEqual(order, ['told:true', 'email']);
});

test('a row with no role gets no digest', async () => {
  const { leaders, outreachStore, membershipStore } = digestSetup();
  leaders[0].role = '';
  const report = await f.sendDigests({ outreachStore, membershipStore, sendMail: async () => assert.fail('no email'), now: new Date('2027-01-11T14:00:00Z') });
  assert.deepEqual(report, { digests: 0, errors: 0 });
});

test('a digest week claimed by another run is not sent again', async () => {
  const { outreachStore, membershipStore } = digestSetup();
  outreachStore.markDigestSent = async () => false;
  const report = await f.sendDigests({ outreachStore, membershipStore, sendMail: async () => assert.fail('no email'), now: new Date('2027-01-11T14:00:00Z') });
  assert.deepEqual(report, { digests: 0, errors: 0 });
});

test('Notify me takes only membership and volunteer', async () => {
  const { notifyMe, clearOutreachCache } = require('../src/outreach/handlers');
  clearOutreachCache();
  const store = createMemoryOutreachStore({ availability: [{ program: 'Newsletter', scope: 'Regions', regions: ['South'] }] });
  const res = await notifyMe({ store, body: { email: 'a@example.com', program: 'newsletter', diocese: 'Archdiocese of Chicago' } });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'invalid_program');
});

test('SharePoint store claims with If-Match and reads a 412 as taken', async () => {
  const { createOutreachStore } = require('../src/outreach/store');
  const calls = [];
  const graph = async (url, opts = {}) => {
    if (url.includes('/lists?')) return { value: [{ id: 'L1', displayName: 'Notify me' }, { id: 'L2', displayName: 'Diocesan leaders' }] };
    calls.push({ url, opts });
    if (opts.headers?.['If-Match'] === '"stale"') throw Object.assign(new Error('changed'), { status: 412 });
    return {};
  };
  const store = createOutreachStore(graph, { siteId: 'site' });
  assert.equal(await store.markNotifyTold('5', true, '"v1"'), true);
  assert.equal(calls[0].opts.headers['If-Match'], '"v1"');
  assert.deepEqual(calls[0].opts.body, { Told: true });
  assert.equal(await store.markDigestSent('3', '2027-01-11', '"stale"'), false);
});

test('staggered overlapping runs send one opening email for two rows of the same person', async () => {
  // Shared rows with versions: a tick with a stale version fails (412).
  const rows = { 1: { v: 1, told: false }, 2: { v: 1, told: false } };
  const shared = {
    readConfig: async () => ({ availability: [] }),
    markNotifyTold: async (id, told, etag) => {
      if (etag != null && rows[id].v !== etag) return false;
      rows[id].told = told; rows[id].v += 1; return true;
    },
  };
  const row = (id) => ({ id, etag: rows[id].v, email: 'a@example.com', program: 'Membership', region: 'West', language: 'en' });
  const snapA = [row('1'), row('2')]; // run A reads both
  let sent = 0;
  const sendMail = async () => { sent += 1; };
  // Run A ticks row 1, then run B reads (row 2 only), claims and sends, then A goes on.
  const storeA = { ...shared, listNotifyPending: async () => snapA,
    markNotifyTold: async (id, told, etag) => {
      const ok = await shared.markNotifyTold(id, told, etag);
      if (id === '1' && told) {
        await f.sendOpenings({ outreachStore: { ...shared, listNotifyPending: async () => [row('2')] }, sendMail, siteUrl: SITE });
      }
      return ok;
    } };
  await f.sendOpenings({ outreachStore: storeA, sendMail, siteUrl: SITE });
  assert.equal(sent, 1);
  assert.equal(rows[1].told, true);
  assert.equal(rows[2].told, true);
});
