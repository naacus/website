'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Stripe = require('stripe');
const handlers = require('../src/members/handlers');
// The dues page sends the amount it showed; calls that leave it out here pay today's amount. The
// amount is read as the page would show it, without the page's own Stripe checks (they may record
// or close a session), so every call here still exercises the POST handler itself.
const quoteStore = (store) => new Proxy(store, {
  get(target, key) {
    if (key === 'findMemberByToken' || key === 'findMember') return async (arg) => { const found = await target[key](arg); return found && { ...found, stripeSessionId: null }; };
    const value = target[key];
    return typeof value === 'function' ? value.bind(target) : value;
  },
});
const m = {
  ...handlers,
  async payDues(args) {
    if (!args.body?.link || 'cents' in args.body) return handlers.payDues(args);
    const shown = await handlers.getDues({ ...args, store: quoteStore(args.store), token: args.body.link });
    return handlers.payDues({ ...args, body: { ...args.body, cents: shown.body?.cents, through: shown.body?.newThrough } });
  },
};
const dues = require('../src/members/dues');
const { cleanMembership, cleanVolunteer } = require('../src/members/forms');
const { createMemoryMembershipStore, MEMBER_COLUMNS, PAYMENT_COLUMNS, VOLUNTEER_COLUMNS, FEE_COLUMNS, SETTING_COLUMNS } = require('../src/members/store');
const { MEMBERSHIP_LISTS, membershipListByKey } = require('../src/members/schema');
const { build, membershipReceipt } = require('../src/members/emails');
const { handleWebhook } = require('../src/handlers/webhook');
const { graphColumn } = require('../src/store/schema');
const { createGraphClient } = require('../src/graph');
const { createMembershipStore } = require('../src/members/store');
const { loadConfig } = require('../src/config');
const { envName } = require('../scripts/provision-sharepoint');

const config = loadConfig({ SITE_URL: 'https://www.naacus.org', STRIPE_WEBHOOK_SECRET: 'whsec_test' });
const NOW = new Date('2026-12-27T17:00:00Z');

const FEES = [
  { type: 'Individual', registrationFee: 20, annualDues: 10, status: 'Published' },
  { type: 'Group 2 to 100', registrationFee: 200, annualDues: null, status: 'Published' },
  { type: 'Group more than 100', registrationFee: 300, annualDues: null, status: 'Draft' },
];

function fakeStripe() {
  const sessions = [];
  return {
    sessions,
    checkout: {
      sessions: {
        async create(params) {
          const s = { id: `cs_test_${String(sessions.length + 1).padStart(12, '0')}`, url: `https://checkout.stripe.com/c/${sessions.length + 1}`, status: 'open', ...params };
          sessions.push(s);
          return s;
        },
        async retrieve(id) { return sessions.find((s) => s.id === id); },
        async expire(id) { const s = sessions.find((x) => x.id === id); s.status = 'expired'; return s; },
        async list({ status } = {}) { return { data: sessions.filter((s) => !status || s.status === status) }; },
      },
    },
  };
}

function setup({ settings = [], members = [], volunteers = [] } = {}) {
  const store = createMemoryMembershipStore({ fees: FEES.map((f) => ({ ...f })), settings, members, volunteers });
  const stripe = fakeStripe();
  const sent = [];
  const send = async (kind, data) => { sent.push({ kind, data }); };
  const deps = { config, stripe, store, send, now: NOW, log: () => {} };
  return { store, stripe, sent, deps };
}

const APPLICANT = {
  membershipType: 'individual', firstName: ' Joseph ', lastName: 'Okafor', email: 'Joseph@Example.com', phone: '(215) 555-0134',
  ministryInterests: ['Youth Ministry', 'Music & Liturgy'], language: 'en', unknownField: 'dropped', diocese: 'Archdiocese of Philadelphia', state: 'PA', parishName: 'St. Charles', parishCity: 'Philadelphia',
};
const paidSession = (session) => ({ ...session, payment_status: 'paid', status: 'complete', amount_total: session.line_items.reduce((s, l) => s + l.price_data.unit_amount, 0), payment_intent: 'pi_1' });

// ---- dues rules ----

test('dues: 12 months by default, the first year paid at joining', () => {
  const s = dues.readSettings([]);
  assert.deepEqual(s, { duesPeriod: '12 months', firstYearDues: 'Paid at joining', reminderDays: 30 });
  const plan = dues.joinPlan({ registrationCents: 2000, duesCents: 1000 }, s, '2026-12-27');
  assert.equal(plan.totalCents, 3000);
  assert.equal(plan.kind, 'Registration and first dues');
  assert.equal(plan.periodThrough, '2027-12-27');
});

test('dues: the committee can switch to the calendar year and include the first year', () => {
  const s = dues.readSettings([{ name: 'DuesPeriod', value: 'Calendar year' }, { name: 'FirstYearDues', value: 'included in registration fee' }, { name: 'ReminderDaysBefore', value: '45' }]);
  assert.equal(s.duesPeriod, 'Calendar year');
  assert.equal(s.reminderDays, 45);
  const plan = dues.joinPlan({ registrationCents: 2000, duesCents: 1000 }, s, '2027-03-01');
  assert.equal(plan.totalCents, 2000);
  assert.equal(plan.periodThrough, '2027-12-31');
  assert.equal(plan.firstYearIncluded, true);
  // Late in the year, the payment covers next year too.
  assert.equal(dues.joinPlan({ registrationCents: 2000, duesCents: 1000 }, s, '2027-12-01').periodThrough, '2028-12-31');
});

test('dues: mistyped settings fall back to the defaults', () => {
  assert.deepEqual(dues.readSettings([{ name: 'DuesPeriod', value: 'yearly' }, { name: 'ReminderDaysBefore', value: 'soon' }]), dues.DEFAULT_SETTINGS);
});

test('dues: types with no dues pay the registration fee only and never expire', () => {
  const plan = dues.joinPlan({ registrationCents: 20000, duesCents: null }, dues.readSettings([]), '2026-12-27');
  assert.equal(plan.totalCents, 20000);
  assert.equal(plan.periodThrough, null);
  assert.equal(dues.statusFor({ duesPaidThrough: null }, dues.DEFAULT_SETTINGS, '2030-01-01'), 'Active');
});

test('dues: renewing early adds a year; renewing late starts today; Feb 29 becomes Feb 28', () => {
  const fee = { duesCents: 1000 };
  const s = dues.DEFAULT_SETTINGS;
  assert.equal(dues.renewalPlan({ duesPaidThrough: '2027-12-27' }, fee, s, '2027-12-01').periodThrough, '2028-12-27');
  assert.equal(dues.renewalPlan({ duesPaidThrough: '2027-03-01' }, fee, s, '2028-02-29').periodThrough, '2029-02-28');
  const cal = { ...s, duesPeriod: 'Calendar year' };
  assert.equal(dues.renewalPlan({ duesPaidThrough: '2027-12-31' }, fee, cal, '2027-11-15').periodThrough, '2028-12-31');
  assert.equal(dues.renewalPlan({ duesPaidThrough: null }, { duesCents: null }, s, '2027-01-01'), null);
});

test('dues: status and reminders follow ReminderDaysBefore', () => {
  const s = dues.DEFAULT_SETTINGS;
  const member = { duesPaidThrough: '2027-12-27', remindersSent: '' };
  assert.equal(dues.statusFor(member, s, '2027-11-01'), 'Active');
  assert.equal(dues.statusFor(member, s, '2027-11-27'), 'Dues due');
  assert.equal(dues.statusFor(member, s, '2027-12-28'), 'Lapsed');
  assert.equal(dues.reminderDue(member, s, '2027-11-26'), null);
  assert.equal(dues.reminderDue(member, s, '2027-11-27').kind, 'before');
  assert.equal(dues.reminderDue({ ...member, remindersSent: '2027-12-27:before' }, s, '2027-12-01'), null);
  assert.equal(dues.reminderDue({ ...member, remindersSent: '2027-12-27:before' }, s, '2027-12-27').kind, 'day');
});

test('fees: only Published types with a registration fee', () => {
  assert.deepEqual(dues.readFees(FEES).map((f) => [f.key, f.registrationCents, f.duesCents]), [['individual', 2000, 1000], ['group_small', 20000, null]]);
});

// ---- forms ----

test('forms: required answers, cleaned text, groups need a name and a size', () => {
  const ok = cleanMembership(APPLICANT);
  assert.deepEqual(ok.missing, []);
  assert.equal(ok.record.firstName, 'Joseph');
  assert.equal(ok.record.email, 'joseph@example.com');
  assert.equal(ok.record.ministryInterests, 'Youth Ministry; Music & Liturgy');
  assert.equal('unknownField' in ok.record, false);
  assert.deepEqual(cleanMembership({ ...APPLICANT, membershipType: 'group_small' }).missing, ['groupName', 'groupMemberCount']);
  assert.deepEqual(cleanMembership({ ...APPLICANT, email: 'nope', phone: '12' }).missing, ['email', 'phone']);
  assert.equal(cleanMembership({ ...APPLICANT, whyJoin: '<script>x</script>' }).record.whyJoin, 'scriptx/script');
  const v = cleanVolunteer({ firstName: 'Grace' });
  assert.ok(v.missing.includes('volunteerInterests') && v.missing.includes('whyVolunteer'));
});

// ---- joining and paying ----

test('join saves the application as Awaiting payment and opens Checkout with server amounts', async () => {
  const { store, stripe, deps } = setup();
  const res = await m.join({ ...deps, body: { ...APPLICANT, amount: 1 } });
  assert.equal(res.status, 201);
  assert.match(res.body.number, m.MEMBER_RE);
  const row = store.tables.members[0];
  assert.equal(row.status, 'Awaiting payment');
  assert.equal(row.type, 'Individual');
  assert.equal(row.stripeSessionId, stripe.sessions[0].id);
  const s = stripe.sessions[0];
  assert.deepEqual(s.line_items.map((l) => l.price_data.unit_amount), [2000, 1000]);
  assert.equal(s.line_items[1].price_data.product_data.name, 'NAACUS annual dues · through December 27, 2027');
  assert.equal(s.metadata.kind, 'membership');
  assert.equal(s.metadata.purpose, 'join');
  assert.match(s.success_url, /\/membership\/welcome\?member=NAACUS-M-/);
});

test('join refuses a type the committee has not published; each application is its own row', async () => {
  const { store, deps } = setup();
  assert.equal((await m.join({ ...deps, body: { ...APPLICANT, membershipType: 'group_large', organization: 'X', groupMemberCount: 150 } })).body.code, 'type_unavailable');
  await m.join({ ...deps, body: APPLICANT });
  await m.join({ ...deps, body: { ...APPLICANT, firstName: 'Ada', phone: '215 555 0199' } });
  assert.equal(store.tables.members.length, 2);
  assert.deepEqual(store.tables.members.map((r) => r.firstName), ['Joseph', 'Ada']);
  assert.notEqual(store.tables.members[0].number, store.tables.members[1].number);
});

test('join: the group size must fit the type, and the parish location is kept', async () => {
  const { store, deps } = setup();
  const group = { ...APPLICANT, membershipType: 'group_small', organization: 'St. Martin choir' };
  const tooBig = await m.join({ ...deps, body: { ...group, groupMemberCount: 150 } });
  assert.equal(tooBig.status, 400);
  assert.equal(tooBig.body.code, 'group_size');
  assert.equal((await m.join({ ...deps, body: { ...group, groupMemberCount: 1 } })).body.code, 'group_size');
  // "2e2" is 200, not 2: anything but a plain whole number is no count at all.
  for (const bad of ['2e2', '40.5', '12abc', '-5']) {
    assert.equal(cleanMembership({ ...group, groupMemberCount: bad }).record.groupMemberCount, null, bad);
  }
  assert.equal(cleanMembership({ ...group, groupMemberCount: ' 40 ' }).record.groupMemberCount, 40);
  const ok = await m.join({ ...deps, body: { ...group, groupMemberCount: 40, parishName: 'St. Cyprian', parishCity: 'Philadelphia', parishState: 'PA' } });
  assert.equal(ok.status, 201);
  assert.deepEqual([store.tables.members[0].parishCity, store.tables.members[0].parishState], ['Philadelphia', 'PA']);
});

test('the hidden bot field looks like success and saves nothing', async () => {
  const { store, stripe, deps } = setup();
  assert.equal((await m.join({ ...deps, body: { ...APPLICANT, website: 'spam' } })).status, 201);
  assert.equal((await m.applyToVolunteer({ ...deps, body: { website: 'spam' } })).status, 201);
  assert.equal(store.tables.members.length + store.tables.volunteers.length + stripe.sessions.length, 0);
});

test('payment: Active with dues date, one payment row, one welcome email with the receipt data; repeat is safe', async () => {
  const { store, stripe, sent, deps } = setup();
  const { body } = await m.join({ ...deps, body: APPLICANT });
  const session = paidSession(stripe.sessions[0]);
  await m.markMembershipPaid({ ...deps, session });
  await m.markMembershipPaid({ ...deps, session });
  const row = store.tables.members[0];
  assert.equal(row.status, 'Active');
  assert.equal(row.duesPaidThrough, '2027-12-27');
  assert.ok(row.joinedOn);
  assert.equal(store.tables.payments.length, 1);
  assert.equal(store.tables.payments[0].kind, 'Registration and first dues');
  assert.equal(store.tables.payments[0].amountPaid, 30);
  assert.ok(store.tables.payments[0].emailSentAt);
  assert.deepEqual(sent.map((s) => s.kind), ['welcome']);
  assert.deepEqual(sent[0].data.payment.lines.map((l) => l.cents), [2000, 1000]);
  assert.equal(body.number, row.number);
});

test('payment: an unpaid session changes nothing', async () => {
  const { store, stripe, deps } = setup();
  await m.join({ ...deps, body: APPLICANT });
  await m.markMembershipPaid({ ...deps, session: { ...stripe.sessions[0], payment_status: 'unpaid' } });
  assert.equal(store.tables.members[0].status, 'Awaiting payment');
  assert.equal(store.tables.payments.length, 0);
});

test('welcome page answers only with the payer\'s session, and asks Stripe while the webhook lags', async () => {
  const { stripe, deps } = setup();
  const { body } = await m.join({ ...deps, body: APPLICANT });
  const id = stripe.sessions[0].id;
  assert.equal((await m.getMemberStatus({ ...deps, number: body.number, sessionId: 'cs_test_wrongwrongwrong' })).status, 404);
  const pending = await m.getMemberStatus({ ...deps, number: body.number, sessionId: id });
  assert.equal(pending.body.paid, false);
  Object.assign(stripe.sessions[0], paidSession(stripe.sessions[0]));
  const paid = await m.getMemberStatus({ ...deps, number: body.number, sessionId: id });
  assert.equal(paid.body.paid, true);
  assert.equal(paid.body.duesPaidThrough, '2027-12-27');
  assert.equal(paid.body.type, 'individual');
});

test('webhook: membership sessions go to the membership handler and never to orders', async () => {
  const stripe = new Stripe('sk_test_dummy');
  const payload = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', data: { object: { id: 'cs_x', metadata: { kind: 'membership', memberNumber: 'NAACUS-M-ABCDEF' } } } });
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_test' });
  const seen = [];
  const store = { getOrder: async () => { throw new Error('orders must not be read'); } };
  const res = await handleWebhook({ config, stripe, store, rawBody: payload, signature, onMembershipPaid: async (s) => seen.push(s.id) });
  assert.equal(res.status, 200);
  assert.deepEqual(seen, ['cs_x']);
  const retry = await handleWebhook({ config, stripe, store, rawBody: payload, signature, onMembershipPaid: async () => { throw new Error('SharePoint down'); } });
  assert.equal(retry.status, 500);
});

// ---- dues renewal ----

const ACTIVE = { number: 'NAACUS-M-ABCDEF', type: 'Individual', status: 'Dues due', firstName: 'Joseph', lastName: 'Okafor', email: 'joseph@example.com', language: 'fr', duesPaidThrough: '2027-01-10' };

test('dues link: same answer whether or not the email is on file; only members with dues get a link', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }, { ...ACTIVE, number: 'NAACUS-M-GROUPX', type: 'Group 2 to 100', email: 'group@example.com' }] });
  const known = await m.sendDuesLink({ ...deps, body: { email: 'JOSEPH@example.com' } });
  const unknown = await m.sendDuesLink({ ...deps, body: { email: 'nobody@example.com' } });
  const group = await m.sendDuesLink({ ...deps, body: { email: 'group@example.com' } });
  assert.deepEqual(known, unknown);
  assert.deepEqual(group, unknown);
  assert.deepEqual(sent.map((s) => s.kind), ['duesLink']);
  assert.match(sent[0].data.url, /^https:\/\/www\.naacus\.org\/dues-registration\?link=[A-Za-z0-9_-]{32}&lang=fr$/);
  assert.ok(store.tables.members[0].duesToken);
});

test('dues link: comes in the language of the page it was asked from, which is kept for later emails', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email, language: 'en' } });
  assert.match(sent[0].data.url, /&lang=en$/);
  assert.equal(sent[0].data.member.language, 'en');
  assert.equal(store.tables.members[0].language, 'en');
});

test('dues page and payment: one more year, then Active; expired links are refused', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const info = await m.getDues({ ...deps, token: link });
  assert.equal(info.status, 200);
  assert.equal(info.body.paidThrough, '2027-01-10');
  assert.equal(info.body.newThrough, '2028-01-10');
  assert.equal(info.body.cents, 1000);
  const pay = await m.payDues({ ...deps, body: { link } });
  assert.equal(pay.status, 201);
  assert.equal(stripe.sessions[0].metadata.purpose, 'dues');
  await m.markMembershipPaid({ ...deps, session: paidSession(stripe.sessions[0]) });
  const row = store.tables.members[0];
  assert.equal(row.duesPaidThrough, '2028-01-10');
  assert.equal(row.status, 'Active');
  assert.equal(row.duesToken, null);
  assert.equal(sent.at(-1).kind, 'renewed');
  assert.equal((await m.getDues({ ...deps, token: link })).status, 404);
  assert.equal((await m.getDues({ ...deps, token: 'x'.repeat(32), now: new Date('2030-01-01') })).body.code, 'link_expired');
});

test('dues: a late payment for a period already covered leaves the next renewal\'s link working', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  await m.payDues({ ...deps, body: { link } });
  const first = paidSession(stripe.sessions[0]);
  await m.markMembershipPaid({ ...deps, session: first });
  // A new link for the next year, then the same period's payment arrives again (another session).
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email }, now: new Date(NOW.getTime() + 3600e3) });
  const next = store.tables.members[0].duesToken;
  assert.ok(next);
  await m.markMembershipPaid({ ...deps, session: { ...first, id: 'cs_test_late', payment_intent: 'pi_2' } });
  assert.equal(store.tables.members[0].duesToken, next);
  assert.equal(store.tables.members[0].duesPaidThrough, '2028-01-10');
});

test('dues: a saved session Stripe no longer knows (test keys before live) is treated as none', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE, stripeSessionId: 'cs_test_from_before' }] });
  stripe.checkout.sessions.retrieve = async () => { throw Object.assign(new Error('No such checkout.session'), { code: 'resource_missing' }); };
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  assert.equal((await m.payDues({ ...deps, body: { link } })).status, 201);
  // Any other error still stops: it may be open or paid.
  store.tables.members[0].stripeSessionId = 'cs_test_unknown';
  stripe.checkout.sessions.retrieve = async () => { throw Object.assign(new Error('timeout'), { code: 'api_connection_error' }); };
  assert.equal((await m.payDues({ ...deps, body: { link } })).status, 503);
});

test('dues: a session that can\'t be saved is closed, never left payable', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const create = stripe.checkout.sessions.create;
  // Another request takes over the reservation while Stripe is answering.
  stripe.checkout.sessions.create = async (params, opts) => {
    store.tables.members[0].stripeSessionId = 'pending:2026-12-27T17:00:00.000Z|other';
    return create(params, opts);
  };
  const pay = await m.payDues({ ...deps, body: { link } });
  assert.equal(pay.status, 503);
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.equal(store.tables.members[0].stripeSessionId, 'pending:2026-12-27T17:00:00.000Z|other');
});

test('dues link: two requests at once send the same working link', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  const stale = await store.findMember(ACTIVE.number);
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const saved = store.tables.members[0].duesToken;
  // The second request read the row before the first saved its link.
  store.findMembersByEmail = async () => [stale];
  store.tables.members[0].duesLinkSentAt = null;
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  assert.equal(store.tables.members[0].duesToken, saved);
  assert.equal(new URL(sent.at(-1).data.url).searchParams.get('link'), saved);
});

test('tasks: a dues link paid for during the run gets no new link; a stopped email is resent whole', async () => {
  const two = [{ ...ACTIVE, duesLinkPending: true }, { ...ACTIVE, number: 'NAACUS-M-GHJKLM', duesLinkPending: false }];
  const { store, sent, deps } = setup({ members: two });
  await m.runTasks({ ...deps });
  const resent = sent.filter((x) => x.kind === 'duesLink');
  assert.equal(resent.length, 1);
  assert.equal(resent[0].data.links.length, 2);
  assert.ok(store.tables.members.every((r) => !r.duesLinkPending));
  // Paid meanwhile: the note is cleared before the resend pass reads it again.
  store.tables.members[0].duesLinkPending = true;
  const list = store.listMembersByStatus.bind(store);
  store.listMembersByStatus = async (s) => { const rows = await list(s); store.tables.members[0].duesLinkPending = false; return rows; };
  sent.length = 0;
  await m.runTasks({ ...deps });
  assert.equal(sent.filter((x) => x.kind === 'duesLink').length, 0);
});

test('dues: a page Stripe made but whose answer was lost is closed before another opens', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const create = stripe.checkout.sessions.create;
  const list = stripe.checkout.sessions.list;
  // Stripe makes the page, the answer times out, and Stripe can't be asked right then either.
  stripe.checkout.sessions.create = async (params, opts) => { await create(params, opts); throw new Error('timeout'); };
  stripe.checkout.sessions.list = async () => { throw new Error('timeout'); };
  assert.equal((await m.payDues({ ...deps, body: { link } })).status, 503);
  assert.match(store.tables.members[0].stripeSessionId, /^pending:/);
  assert.equal(stripe.sessions[0].status, 'open');
  // Within two minutes: wait. After: the lost page is closed, then one new page opens.
  stripe.checkout.sessions.create = create;
  stripe.checkout.sessions.list = list;
  assert.equal((await m.payDues({ ...deps, body: { link }, now: new Date(NOW.getTime() + 60e3) })).status, 503);
  const pay = await m.payDues({ ...deps, body: { link }, now: new Date(NOW.getTime() + 3 * 60e3) });
  assert.equal(pay.status, 201);
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.deepEqual(stripe.sessions.filter((s) => s.status === 'open').map((s) => s.url), [pay.body.checkoutUrl]);
});

test('dues: a paid session not yet applied blocks a second charge, even after the period moved', async () => {
  const lapsed = { ...ACTIVE, status: 'Lapsed', duesPaidThrough: '2026-06-01' };
  const { stripe, sent, deps } = setup({ members: [lapsed] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  await m.payDues({ ...deps, body: { link } });
  // Paid at Stripe; the webhook hasn't come; the next day the period has moved on.
  Object.assign(stripe.sessions[0], { status: 'complete', payment_status: 'paid', amount_total: 1000, payment_intent: 'pi_1' });
  const nextDay = new Date(NOW.getTime() + 13 * 3600e3); // the next morning, link still live
  const again = await m.payDues({ ...deps, body: { link }, now: nextDay });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'already_paid');
  assert.equal(stripe.sessions.length, 1);
});

test('tasks: a resend leaves out cancelled memberships and stops if the member paid meanwhile', async () => {
  const rows = [{ ...ACTIVE, duesLinkPending: true }, { ...ACTIVE, number: 'NAACUS-M-CNCLDX', status: 'Cancelled', duesPaidThrough: '2027-01-10' }];
  const { store, sent, deps } = setup({ members: rows });
  await m.runTasks({ ...deps });
  const mail = sent.filter((x) => x.kind === 'duesLink');
  assert.equal(mail.length, 1);
  assert.deepEqual(mail[0].data.links.map((l) => l.number), [ACTIVE.number]);
  // Paid between the read and the link: no email.
  store.tables.members[0].duesLinkPending = true;
  const find = store.findMember.bind(store);
  store.findMember = async (n) => { const r = await find(n); return r && { ...r, duesPaidThrough: '2028-01-10' }; };
  const upd = store.updateMember.bind(store);
  let first = true;
  store.updateMember = async (id, ch, etag) => { if (first && ch.duesToken) { first = false; throw Object.assign(new Error('412'), { conflict: true }); } return upd(id, ch, etag); };
  sent.length = 0;
  await m.runTasks({ ...deps });
  assert.equal(sent.filter((x) => x.kind === 'duesLink').length, 0);
});

test('dues link: a link already promised for longer keeps its later deadline', async () => {
  const later = new Date(NOW.getTime() + 30 * 3600e3).toISOString();
  const { store, deps } = setup({ members: [{ ...ACTIVE, duesToken: 'a'.repeat(32), duesTokenExpires: later }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  assert.equal(store.tables.members[0].duesToken, 'a'.repeat(32));
  assert.equal(store.tables.members[0].duesTokenExpires, later);
});

test('payments: the session id column is unique in SharePoint, and a duplicate insert reads the row already there', async () => {
  const col = membershipListByKey('membershipPayments').columns.find((c) => c.name === 'StripeSessionId');
  assert.equal(graphColumn(col).enforceUniqueValues, true);
  assert.equal(graphColumn(col).indexed, true);
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  await m.payDues({ ...deps, body: { link: new URL(sent[0].data.url).searchParams.get('link') } });
  // Another server adds the row first; SharePoint refuses this one.
  const create = store.createPayment.bind(store);
  store.createPayment = async (record) => { await create(record); throw Object.assign(new Error('Graph POST failed: 409'), { status: 409, duplicate: true }); };
  await m.markMembershipPaid({ ...deps, session: paidSession(stripe.sessions[0]) });
  assert.equal(store.tables.payments.length, 1);
  assert.equal(store.tables.members[0].duesPaidThrough, '2028-01-10');
});

test('dues: an open page at an old amount is closed when the committee changed the dues', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const first = await m.payDues({ ...deps, body: { link } });
  assert.equal((await m.payDues({ ...deps, body: { link } })).body.checkoutUrl, first.body.checkoutUrl);
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 15;
  const second = await m.payDues({ ...deps, body: { link } });
  assert.notEqual(second.body.checkoutUrl, first.body.checkoutUrl);
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.equal(stripe.sessions[1].line_items[0].price_data.unit_amount, 1500);
});

test('tasks: a resend greets the member of the first link it carries', async () => {
  const rows = [
    { ...ACTIVE, firstName: 'Joseph', language: 'en', duesLinkPending: true },
    { ...ACTIVE, number: 'NAACUS-M-GHJKLM', firstName: 'Ada', language: 'fr', duesLinkPending: true },
  ];
  const { store, sent, deps } = setup({ members: rows });
  // Joseph paid between the read and his link.
  const find = store.findMember.bind(store);
  store.findMember = async (n) => { const r = await find(n); return r && n === ACTIVE.number ? { ...r, duesPaidThrough: '2028-01-10' } : r; };
  const upd = store.updateMember.bind(store);
  let first = true;
  store.updateMember = async (id, ch, etag) => { if (first && ch.duesToken) { first = false; throw Object.assign(new Error('412'), { conflict: true }); } return upd(id, ch, etag); };
  await m.runTasks({ ...deps });
  const mail = sent.filter((x) => x.kind === 'duesLink');
  assert.equal(mail.length, 1);
  assert.deepEqual(mail[0].data.links.map((l) => l.number), ['NAACUS-M-GHJKLM']);
  assert.equal(mail[0].data.member.firstName, 'Ada');
  // In Ada's language, not that of the membership left out.
  assert.equal(mail[0].data.member.language, 'fr');
  assert.match(mail[0].data.links[0].url, /&lang=fr$/);
});

// ---- volunteers ----

const VOLUNTEER = {
  firstName: 'Grace', lastName: 'Mensah', email: 'grace@example.com', phone: '215-555-0100', city: 'Philadelphia', state: 'PA',
  volunteerInterests: ['Youth Programs', 'Translation Services'], availability: ['Saturday'], timePreference: 'Morning',
  hoursPerMonth: '6-10', emergencyName: 'Kofi Mensah', emergencyRelationship: 'Spouse', emergencyPhone: '215-555-0101',
  whyVolunteer: 'To serve.', backgroundCheckConsent: true, language: 'fr', diocese: 'archdiocese of philadelphia', parishName: 'St. Charles', zipCode: '19103',
};

test('volunteer: saved as New with a reference, and the applicant is emailed', async () => {
  const { store, sent, deps } = setup();
  const res = await m.applyToVolunteer({ ...deps, body: VOLUNTEER });
  assert.equal(res.status, 201);
  assert.match(res.body.reference, /^NAACUS-V-[A-Z2-9]{6}$/);
  const row = store.tables.volunteers[0];
  assert.equal(row.status, 'New');
  assert.equal(row.volunteerInterests, 'Youth Programs; Translation Services');
  assert.equal(row.backgroundCheckConsent, true);
  assert.deepEqual(sent.map((s) => s.kind), ['volunteerReceived']);
  assert.equal((await m.applyToVolunteer({ ...deps, body: { ...VOLUNTEER, whyVolunteer: '' } })).body.code, 'missing_fields');
});

test('volunteer: the application is kept even when the email fails', async () => {
  const { store, deps } = setup();
  const res = await m.applyToVolunteer({ ...deps, send: async () => { throw new Error('mail down'); }, body: VOLUNTEER });
  assert.equal(res.status, 201);
  assert.equal(res.body.emailed, false);
  assert.equal(store.tables.volunteers.length, 1);
});

// ---- hourly tasks ----

test('tasks: reminder once, Dues due then Lapsed, volunteer welcome once', async () => {
  const members = [{ ...ACTIVE, status: 'Active', duesPaidThrough: '2027-01-20' }, { ...ACTIVE, number: 'NAACUS-M-LATEXX', status: 'Active', duesPaidThrough: '2026-12-01' }];
  const volunteers = [{ reference: 'NAACUS-V-AAAAAA', status: 'Accepted', firstName: 'Grace', email: 'g@example.com', language: 'en' }, { reference: 'NAACUS-V-BBBBBB', status: 'New', email: 'n@example.com' }];
  const { store, sent, deps } = setup({ members, volunteers });
  const first = await m.runTasks(deps);
  assert.deepEqual(first.body, { reminders: 1, statusChanges: 2, linksResent: 0, welcomes: 1, errors: 0 });
  assert.equal(store.tables.members[0].status, 'Dues due');
  assert.equal(store.tables.members[1].status, 'Lapsed');
  assert.equal(store.tables.members[0].remindersSent, '2027-01-20:before');
  assert.ok(store.tables.volunteers[0].welcomeSentOn);
  assert.deepEqual(sent.map((s) => s.kind), ['reminder', 'volunteerWelcome']);
  const again = await m.runTasks(deps);
  assert.deepEqual(again.body, { reminders: 0, statusChanges: 0, linksResent: 0, welcomes: 0, errors: 0 });
});

test('tasks: the status is saved even when the reminder email fails, and the reminder is tried again', async () => {
  const { store, deps } = setup({ members: [{ ...ACTIVE, status: 'Active', duesPaidThrough: '2027-01-20' }] });
  const failing = await m.runTasks({ ...deps, send: async () => { throw new Error('mail down'); } });
  assert.equal(failing.body.errors, 1);
  assert.equal(store.tables.members[0].status, 'Dues due');
  assert.ok(!store.tables.members[0].remindersSent);
  const retry = await m.runTasks(deps);
  assert.equal(retry.body.reminders, 1);
});

test('tasks: both reminders share one link that stays valid, and a requested link does not cancel it', async () => {
  const { sent, deps } = setup({ members: [{ ...ACTIVE, status: 'Active', duesPaidThrough: '2027-01-20' }] });
  await m.runTasks(deps);
  const firstLink = new URL(sent[0].data.url).searchParams.get('link');
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const asked = new URL(sent[1].data.url).searchParams.get('link');
  assert.notEqual(asked, firstLink);
  assert.equal((await m.getDues({ ...deps, token: firstLink })).status, 200);
  assert.equal((await m.getDues({ ...deps, token: asked })).status, 200);
  await m.runTasks({ ...deps, now: new Date('2027-01-20T15:00:00Z') });
  const dayLink = new URL(sent[2].data.url).searchParams.get('link');
  assert.equal(dayLink, firstLink);
  assert.equal((await m.getDues({ ...deps, token: firstLink, now: new Date('2027-02-10T15:00:00Z') })).status, 200);
});

test('tasks key: compared exactly', () => {
  assert.equal(m.tasksKeyMatches('secret-key', 'secret-key'), true);
  assert.equal(m.tasksKeyMatches('secret-key', 'secret-kez'), false);
  assert.equal(m.tasksKeyMatches('', ''), false);
  assert.equal(m.tasksKeyMatches('secret-key', undefined), false);
});

// ---- emails, receipt, lists ----

test('emails: English and French, test notice only in test mode, volunteer summary', () => {
  const member = { ...ACTIVE, language: 'en' };
  const welcome = build('welcome', { member, paidThrough: '2027-12-27' }, { siteUrl: 'https://www.naacus.org', testMode: true });
  assert.equal(welcome.subject, 'TEST · Welcome to NAACUS · NAACUS-M-ABCDEF');
  assert.match(welcome.html, /Dues paid through/);
  assert.match(welcome.html, /December 27, 2027/);
  const fr = build('reminder', { member: { ...ACTIVE }, when: 'before', cents: 1000, url: 'https://x' }, { siteUrl: 'https://www.naacus.org', testMode: false });
  assert.equal(fr.subject, 'Votre cotisation NAACUS arrive à échéance le 10 janvier 2027');
  assert.match(fr.html, /Payer ma cotisation de 10/);
  const v = build('volunteerReceived', { volunteer: { ...VOLUNTEER, language: 'en', reference: 'NAACUS-V-AAAAAA', volunteerInterests: 'Youth Programs' } }, { siteUrl: '', testMode: false });
  assert.equal(v.subject, 'We received your volunteer application');
  assert.match(v.html, /NAACUS-V-AAAAAA/);
  assert.match(v.html, /Youth Programs/);
});

test('receipt: membership lines and the member number', async () => {
  const pdf = await membershipReceipt({ ...ACTIVE, language: 'fr' }, { paidAt: NOW.toISOString(), amountCents: 3000, lines: [{ kind: 'registration', cents: 2000 }, { kind: 'dues', cents: 1000, through: '2027-12-27' }] }, { testMode: true, replyTo: 'info@naacus.org' });
  assert.equal(pdf.name, 'Recu-NAACUS-M-ABCDEF.pdf');
  assert.equal(pdf.body.subarray(0, 5).toString(), '%PDF-');
});

test('lists: every column the server writes exists, and the setup script can create them all', () => {
  const maps = { members: MEMBER_COLUMNS, membershipPayments: PAYMENT_COLUMNS, volunteerApplications: VOLUNTEER_COLUMNS, membershipFees: FEE_COLUMNS, membershipSettings: SETTING_COLUMNS };
  Object.entries(maps).forEach(([key, map]) => {
    const names = new Set(['Title', ...membershipListByKey(key).columns.map((c) => c.name)]);
    Object.values(map).forEach((c) => assert.ok(names.has(c), `${key} is missing ${c}`));
  });
  MEMBERSHIP_LISTS.forEach((list) => list.columns.forEach((c) => assert.ok(graphColumn(c), `${list.key}.${c.name}`)));
  const env = MEMBERSHIP_LISTS.map((l) => envName(l.key));
  assert.deepEqual(env, ['SHAREPOINT_MEMBERSHIP_SETTINGS_LIST_ID', 'SHAREPOINT_MEMBERSHIP_FEES_LIST_ID', 'SHAREPOINT_MEMBERS_LIST_ID', 'SHAREPOINT_MEMBERSHIP_PAYMENTS_LIST_ID', 'SHAREPOINT_VOLUNTEER_APPLICATIONS_LIST_ID']);
  const cfg = loadConfig(Object.fromEntries(env.map((e) => [e, e.toLowerCase()])));
  assert.deepEqual(Object.values(cfg.membership).slice(1, 6), env.map((e) => e.toLowerCase()));
});

// ---- review fixes: payments that are safe to retry ----

test('payment: a failed member update or email is finished by the next try, never skipped', async () => {
  const { store, stripe, sent, deps } = setup();
  await m.join({ ...deps, body: APPLICANT });
  const session = paidSession(stripe.sessions[0]);
  const realUpdate = store.updateMember;
  store.updateMember = async () => { throw new Error('SharePoint busy'); };
  await assert.rejects(m.markMembershipPaid({ ...deps, session }));
  store.updateMember = realUpdate;
  assert.equal(store.tables.payments.length, 1);
  assert.equal(store.tables.members[0].status, 'Awaiting payment');
  await assert.rejects(m.markMembershipPaid({ ...deps, session, send: async () => { throw new Error('mail down'); } }));
  assert.equal(store.tables.members[0].status, 'Active');
  assert.ok(!store.tables.payments[0].emailSentAt);
  await m.markMembershipPaid({ ...deps, session });
  assert.deepEqual(sent.map((s) => s.kind), ['welcome']);
  assert.ok(store.tables.payments[0].emailSentAt);
});

test('payment: a copy of the payment row made by another server is removed', async () => {
  const { store, stripe, deps } = setup();
  await m.join({ ...deps, body: APPLICANT });
  const session = paidSession(stripe.sessions[0]);
  const realCreate = store.createPayment;
  store.createPayment = async (record) => { await realCreate(record); return realCreate(record); };
  await m.markMembershipPaid({ ...deps, session });
  assert.equal(store.tables.payments.length, 1);
});

test('payment: a late payment for an earlier period never shortens the paid-through date', async () => {
  const { store, deps } = setup({ members: [{ ...ACTIVE, status: 'Active', duesPaidThrough: '2029-01-10' }] });
  const session = { id: 'cs_test_latelatelate1', payment_status: 'paid', status: 'complete', amount_total: 1000, metadata: { kind: 'membership', memberNumber: ACTIVE.number, purpose: 'dues', paymentKind: 'Annual dues', periodThrough: '2028-01-10' } };
  await m.markMembershipPaid({ ...deps, session });
  assert.equal(store.tables.members[0].duesPaidThrough, '2029-01-10');
});

test('welcome page: the lookup records the payment but leaves the email to the webhook', async () => {
  const { store, stripe, sent, deps } = setup();
  const { body } = await m.join({ ...deps, body: APPLICANT });
  Object.assign(stripe.sessions[0], paidSession(stripe.sessions[0]));
  const res = await m.getMemberStatus({ ...deps, number: body.number, sessionId: stripe.sessions[0].id });
  assert.equal(res.body.paid, true);
  assert.equal(sent.length, 0);
  await m.markMembershipPaid({ ...deps, session: stripe.sessions[0] });
  assert.deepEqual(sent.map((s) => s.kind), ['welcome']);
  assert.equal(store.tables.payments.length, 1);
});

// ---- review fixes: dues ----

test('dues page: an open payment page is reused, a paid one is recorded instead of charging twice', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const first = await m.payDues({ ...deps, body: { link } });
  const second = await m.payDues({ ...deps, body: { link } });
  assert.equal(second.body.checkoutUrl, first.body.checkoutUrl);
  assert.equal(stripe.sessions.length, 1);
  Object.assign(stripe.sessions[0], { payment_status: 'paid', status: 'complete', amount_total: 1000 });
  const third = await m.payDues({ ...deps, body: { link } });
  assert.equal(third.status, 409);
  assert.equal(third.body.code, 'already_paid');
  assert.equal(store.tables.members[0].duesPaidThrough, '2028-01-10');
  assert.equal(stripe.sessions.length, 1);
});

test('dues page: after a renewal is paid, the next year can be paid too', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  await m.payDues({ ...deps, body: { link: new URL(sent[0].data.url).searchParams.get('link') } });
  await m.markMembershipPaid({ ...deps, session: { ...stripe.sessions[0], payment_status: 'paid', status: 'complete', amount_total: 1000 } });
  Object.assign(stripe.sessions[0], { payment_status: 'paid', status: 'complete' });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const next = await m.payDues({ ...deps, body: { link: new URL(sent[sent.length - 1].data.url).searchParams.get('link') } });
  assert.equal(next.status, 201);
  assert.equal(stripe.sessions[1].metadata.periodThrough, '2029-01-10');
  assert.equal(store.tables.members[0].duesPaidThrough, '2028-01-10');
});

test('dues: members of a type set to Draft can still renew', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  store.tables.fees[0].status = 'Draft';
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  assert.equal(sent.length, 1);
  const link = new URL(sent[0].data.url).searchParams.get('link');
  assert.equal((await m.getDues({ ...deps, token: link })).body.cents, 1000);
  assert.equal((await m.getFees(deps)).body.types.some((t) => t.key === 'individual'), false);
});

test('dues link: one email for every membership on the address, and none again within 10 minutes', async () => {
  const members = [0, 1, 2, 3].map((i) => ({ ...ACTIVE, id: String(i + 1), number: `NAACUS-M-ABCDE${'FGHJ'[i]}` }));
  const { sent, deps } = setup({ members });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].data.links.length, 4);
  const html = build('duesLink', sent[0].data, { siteUrl: 'https://www.naacus.org', testMode: false }).html;
  assert.match(html, /NAACUS-M-ABCDEJ/);
  const again = await m.sendDuesLink({ ...deps, now: new Date(NOW.getTime() + 5 * 60 * 1000), body: { email: ACTIVE.email } });
  assert.equal(again.status, 202);
  assert.equal(sent.length, 1);
  await m.sendDuesLink({ ...deps, now: new Date(NOW.getTime() + 11 * 60 * 1000), body: { email: ACTIVE.email } });
  assert.equal(sent.length, 2);
});

test('dues link: a failed email is sent again by the hourly task, with the same link', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE, status: 'Active', duesPaidThrough: '2027-06-10' }] });
  const failed = await m.sendDuesLink({ ...deps, send: async () => { throw new Error('mail down'); }, body: { email: ACTIVE.email } });
  assert.equal(failed.status, 202);
  assert.equal(store.tables.members[0].duesLinkPending, true);
  const token = store.tables.members[0].duesToken;
  const report = await m.runTasks(deps);
  assert.equal(report.body.linksResent, 1);
  assert.equal(new URL(sent[0].data.url).searchParams.get('link'), token);
  assert.equal(store.tables.members[0].duesLinkPending, false);
});

// ---- review fixes: dates ----

test('dates: written to SharePoint at noon UTC, read back as the calendar day; emails accept either', async () => {
  const { createMembershipStore } = require('../src/members/store');
  const calls = [];
  const graph = async (path, opts = {}) => {
    calls.push({ path, opts });
    if (opts.method === 'POST') return { id: 7 };
    return { value: [{ id: 7, fields: { Title: ACTIVE.number, DuesPaidThrough: '2027-01-10T05:00:00Z', DateOfBirth: '1980-03-02T12:00:00Z' } }] };
  };
  const s = createMembershipStore(graph, { siteId: 'site', membersListId: 'members' });
  await s.createMember({ number: ACTIVE.number, duesPaidThrough: '2027-01-10', dateOfBirth: '1980-03-02' });
  assert.equal(calls[0].opts.body.fields.DuesPaidThrough, '2027-01-10T12:00:00Z');
  assert.equal(calls[0].opts.body.fields.DateOfBirth, '1980-03-02T12:00:00Z');
  const row = await s.findMember(ACTIVE.number);
  assert.equal(row.duesPaidThrough, '2027-01-10');
  assert.equal(row.dateOfBirth, '1980-03-02');
  const reminder = build('reminder', { member: { ...ACTIVE, language: 'en', duesPaidThrough: '2027-01-10T05:00:00Z' }, when: 'before', cents: 1000, url: 'https://x' }, { siteUrl: '', testMode: false });
  assert.match(reminder.subject, /January 10, 2027/);
});

// ---- safe across servers and retries (review of #152) ----

const linkOf = (mail) => new URL(mail.data.url).searchParams.get('link');
async function paidDuesSession(deps, sent) {
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  await m.payDues({ ...deps, body: { link: linkOf(sent[sent.length - 1]) } });
  const s = deps.stripe.sessions[deps.stripe.sessions.length - 1];
  return { ...s, payment_status: 'paid', status: 'complete', amount_total: 1000 };
}

test('payment: a member row changed meanwhile is read again, and the later date wins', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  const session = await paidDuesSession(deps, sent);
  const update = store.updateMember.bind(store);
  let first = true;
  store.updateMember = async (id, changes, etag) => {
    if (first && etag) {
      // Another payment lands between this one's read and its write.
      first = false;
      await update(id, { duesPaidThrough: '2030-01-10' });
    }
    return update(id, changes, etag);
  };
  await m.markMembershipPaid({ ...deps, session });
  assert.equal(store.tables.members[0].duesPaidThrough, '2030-01-10');
});

test('payment: a receipt another server has claimed is never sent twice', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  const session = await paidDuesSession(deps, sent);
  await m.markMembershipPaid({ ...deps, session, sendEmail: false });
  const before = sent.length;
  // Another server claimed it a minute ago and is sending: this try is told to retry.
  store.tables.payments[0].emailClaimedAt = new Date(NOW.getTime() - 60000).toISOString();
  await assert.rejects(m.markMembershipPaid({ ...deps, session }), (e) => e.retry === true);
  // Claimed long ago and never confirmed: taken as sent, not sent again.
  store.tables.payments[0].emailClaimedAt = new Date(NOW.getTime() - 3600000).toISOString();
  const r = await m.markMembershipPaid({ ...deps, session });
  assert.equal(r.handled, true);
  assert.equal(sent.length, before);
});

test('payment: of two claims at once, only the one on the unchanged row wins', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  const session = await paidDuesSession(deps, sent);
  await m.markMembershipPaid({ ...deps, session, sendEmail: false });
  const update = store.updatePayment.bind(store);
  store.updatePayment = async (id, changes, etag) => {
    // Another server's claim lands between this one's read and its write.
    if (changes.emailClaimedAt && etag) await update(id, { emailClaimedAt: NOW.toISOString() });
    return update(id, changes, etag);
  };
  const before = sent.length;
  await assert.rejects(m.markMembershipPaid({ ...deps, session }), (e) => e.retry === true);
  assert.equal(sent.length, before);
});

test('payment: a failed receipt releases its claim, so the retry sends it', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  const session = await paidDuesSession(deps, sent);
  await assert.rejects(m.markMembershipPaid({ ...deps, send: async () => { throw new Error('mail down'); }, session }));
  assert.equal(store.tables.payments[0].emailClaimedAt, null);
  await m.markMembershipPaid({ ...deps, session });
  assert.equal(sent[sent.length - 1].kind, 'renewed');
});

test('payment: copies of the row are cleaned up on every try, keeping their marks; a failed delete retries', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  const session = await paidDuesSession(deps, sent);
  await store.createPayment({ number: ACTIVE.number, stripeSessionId: session.id, memberUpdatedAt: '2026-12-27T17:00:00Z' });
  await store.createPayment({ number: ACTIVE.number, stripeSessionId: session.id });
  const remove = store.deletePayment.bind(store);
  store.deletePayment = async () => { throw new Error('SharePoint busy'); };
  await assert.rejects(m.markMembershipPaid({ ...deps, session }));
  store.deletePayment = remove;
  await m.markMembershipPaid({ ...deps, session });
  assert.equal(store.tables.payments.length, 1);
  assert.equal(store.tables.payments[0].memberUpdatedAt, '2026-12-27T17:00:00Z');
});

test('payment clears a pending dues-link email, so no new link follows', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE, duesLinkPending: true }] });
  const session = await paidDuesSession(deps, sent);
  store.tables.members[0].duesLinkPending = true;
  await m.markMembershipPaid({ ...deps, session });
  assert.equal(store.tables.members[0].duesLinkPending, false);
  const report = await m.runTasks(deps);
  assert.equal(report.body.linksResent, 0);
});

test('welcome page: Stripe unreachable, or the member not updated yet, means "ask again"', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  const session = await paidDuesSession(deps, sent);
  Object.assign(stripe.sessions[0], { payment_status: 'paid', status: 'complete', amount_total: 1000 });
  const retrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async () => { throw new Error('timeout'); };
  const down = await m.getMemberStatus({ ...deps, number: ACTIVE.number, sessionId: session.id });
  assert.equal(down.status, 503);
  assert.equal(down.body.retry, true);
  stripe.checkout.sessions.retrieve = retrieve;
  const update = store.updateMember.bind(store);
  store.updateMember = async () => { throw new Error('SharePoint busy'); };
  const busy = await m.getMemberStatus({ ...deps, number: ACTIVE.number, sessionId: session.id });
  assert.equal(busy.status, 503);
  store.updateMember = update;
  const ok = await m.getMemberStatus({ ...deps, number: ACTIVE.number, sessionId: session.id });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.paid, true);
});

test('dues: the earlier payment page unreadable means "try again", never a second page', async () => {
  const { stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  await m.payDues({ ...deps, body: { link: linkOf(sent[0]) } });
  stripe.checkout.sessions.retrieve = async () => { throw new Error('timeout'); };
  const again = await m.payDues({ ...deps, body: { link: linkOf(sent[0]) } });
  assert.equal(again.status, 503);
  assert.equal(stripe.sessions.length, 1);
});

test('dues: two requests at once open one payment page, with an idempotency key', async () => {
  const { stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const keys = [];
  const create = stripe.checkout.sessions.create;
  stripe.checkout.sessions.create = async (params, opts) => { keys.push(opts?.idempotencyKey); await new Promise((r) => setTimeout(r, 10)); return create(params); };
  const [a, b] = await Promise.all([
    m.payDues({ ...deps, body: { link: linkOf(sent[0]) } }),
    m.payDues({ ...deps, body: { link: linkOf(sent[0]) } }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 503]);
  assert.equal(stripe.sessions.length, 1);
  assert.match(keys[0], /^dues-NAACUS-M-ABCDEF-[0-9a-f]{16}$/);
});

test('dues: a payment recorded from the dues page keeps test mode', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  await m.payDues({ ...deps, testMode: true, body: { link: linkOf(sent[0]) } });
  Object.assign(stripe.sessions[0], { payment_status: 'paid', status: 'complete', amount_total: 1000 });
  await m.sendDuesLink({ ...deps, now: new Date(NOW.getTime() + 11 * 60000), body: { email: ACTIVE.email } });
  const r = await m.payDues({ ...deps, testMode: true, body: { link: linkOf(sent[sent.length - 1]) } });
  assert.equal(r.status, 409);
  assert.equal(store.tables.payments[0].testMode, true);
});

test('dues link: asking again keeps the link and gives it 24 hours from the new email', async () => {
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const later = new Date(NOW.getTime() + 22 * 3600 * 1000);
  await m.sendDuesLink({ ...deps, now: later, body: { email: ACTIVE.email } });
  assert.equal(linkOf(sent[1]), linkOf(sent[0]));
  assert.equal(store.tables.members[0].duesTokenExpires, new Date(later.getTime() + 24 * 3600 * 1000).toISOString());
});

test('dues link: one paid membership on a shared address doesn\'t hold back the other\'s new link', async () => {
  const other = { ...ACTIVE, number: 'NAACUS-M-SECOND' };
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }, other] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  // The first membership pays: its link is cancelled.
  Object.assign(store.tables.members[0], { duesToken: null, duesTokenExpires: null });
  await m.sendDuesLink({ ...deps, now: new Date(NOW.getTime() + 60000), body: { email: ACTIVE.email } });
  assert.equal(sent.length, 2);
});

test('dues link: a failed email is noted before sending and resent as one email for the address', async () => {
  const other = { ...ACTIVE, number: 'NAACUS-M-SECOND' };
  const { store, sent, deps } = setup({ members: [{ ...ACTIVE }, other] });
  await m.sendDuesLink({ ...deps, send: async () => { throw new Error('mail down'); }, body: { email: ACTIVE.email } });
  assert.deepEqual(store.tables.members.map((r) => r.duesLinkPending), [true, true]);
  assert.ok(store.tables.members.every((r) => !r.duesLinkSentAt));
  const report = await m.runTasks(deps);
  assert.equal(report.body.linksResent, 1);
  const mails = sent.filter((s) => s.kind === 'duesLink');
  assert.equal(mails.length, 1);
  assert.equal(mails[0].data.links.length, 2);
  assert.deepEqual(store.tables.members.map((r) => r.duesLinkPending), [false, false]);
});

test('dues: cancelling at Stripe comes back to the same pay page', async () => {
  const { stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  await m.payDues({ ...deps, body: { link: linkOf(sent[0]) } });
  const back = new URL(stripe.sessions[0].cancel_url);
  assert.equal(back.pathname, '/dues-registration');
  assert.equal(back.searchParams.get('cancelled'), '1');
  assert.equal(back.searchParams.get('link'), linkOf(sent[0]));
});

test('dues: a page showing an old amount gets the new one back and opens nothing', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 15;
  const stale = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(stale.status, 409);
  assert.deepEqual(stale.body, { code: 'price_changed', cents: 1500, newThrough: shown.newThrough });
  assert.equal((await handlers.payDues({ ...deps, body: { link } })).body.code, 'price_changed');
  // The right amount with an old renewal date is refused too.
  assert.equal((await handlers.payDues({ ...deps, body: { link, cents: 1500, through: '2020-12-31' } })).body.code, 'price_changed');
  assert.equal(stripe.sessions.length, 0);
  const confirmed = await handlers.payDues({ ...deps, body: { link, cents: 1500, through: shown.newThrough } });
  assert.equal(confirmed.status, 201);
  assert.equal(stripe.sessions.length, 1);
});

test('payments: the SharePoint store marks only unique-column refusals as duplicates', async () => {
  const reply = (status, body) => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => body });
  const answers = [];
  const fetchImpl = async (url) => (new URL(url).hostname === 'login.microsoftonline.com'
    ? reply(200, { access_token: 't', expires_in: 3600 })
    : answers.shift());
  const graph = createGraphClient({ tenantId: 'x', clientId: 'y', clientSecret: 'z' }, fetchImpl, { wait: async () => {} });
  const store = createMembershipStore(graph, { siteId: 's', paymentsListId: 'p' });
  const attempt = async (status, body) => {
    answers.push(reply(status, body));
    try { await store.createPayment({ stripeSessionId: 'cs_1' }); } catch (error) { return error; }
    return null;
  };
  assert.equal((await attempt(409, { error: { code: 'nameAlreadyExists', message: 'Conflict' } })).duplicate, true);
  assert.equal((await attempt(400, { error: { code: 'invalidRequest', message: 'The list item could not be added or updated because duplicate values were found in the following field(s) in the list: [StripeSessionId].' } })).duplicate, true);
  const other400 = await attempt(400, { error: { code: 'invalidRequest', message: 'Field Amount is not recognized' } });
  assert.equal(other400.status, 400);
  assert.equal(other400.duplicate, undefined);
  const server = await attempt(500, { error: { code: 'generalException', message: 'duplicate key in cache' } });
  assert.equal(server.status, 500);
  assert.equal(server.duplicate, undefined);
  assert.equal(await attempt(201, { id: '7' }), null);
});

test('dues: a payment made at the old amount is recorded, not refused as a changed quote', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  // Paid at Stripe, the webhook not in yet; the committee then changes the dues.
  Object.assign(stripe.sessions[0], { status: 'complete', payment_status: 'paid', amount_total: 1000, payment_intent: 'pi_1' });
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 15;
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'already_paid');
  assert.equal(stripe.sessions.length, 1);
});

test('dues: a changed price closes the page opened at the old price, even when the request is refused', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(stripe.sessions[0].status, 'open');
  // The committee raises the dues; the member presses Pay again on the page showing the old amount.
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 15;
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'price_changed');
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.equal(stripe.sessions.length, 1);
});

test('dues: when the committee clears the dues, a page already open stops being payable', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(stripe.sessions[0].status, 'open');
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 0;
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(again.status, 404);
  assert.equal(stripe.sessions[0].status, 'expired');
});

test('dues: when the committee clears the dues, a payment already made is still recorded', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  Object.assign(stripe.sessions[0], { status: 'complete', payment_status: 'paid', amount_total: 1000, payment_intent: 'pi_1' });
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 0;
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'already_paid');
});

test('dues cleared: a young reservation answers "try again"; a stale one is closed and released', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const row = store.tables.members[0];
  row.stripeSessionId = `pending:${NOW.toISOString()}|abcd`;
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 0;
  assert.equal((await m.getDues({ ...deps, token: link })).status, 503);
  // Opened by that attempt before its answer was lost.
  stripe.sessions.push({ id: 'cs_lost', status: 'open', client_reference_id: ACTIVE.number, metadata: { attempt: 'abcd', purpose: 'dues' } });
  const later = new Date(NOW.getTime() + 10 * 60 * 1000);
  const res = await handlers.payDues({ ...deps, now: later, body: { link, cents: 0, through: '' } });
  assert.equal(res.status, 404);
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.equal(store.tables.members[0].stripeSessionId, null);
});

test('dues cleared: Stripe unreachable or a payment not recorded answers "try again", not "link expired"', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 0;
  const realRetrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async () => { throw Object.assign(new Error('timeout'), { code: 'api_connection_error' }); };
  assert.equal((await m.getDues({ ...deps, token: link })).status, 503);
  assert.equal(stripe.sessions[0].status, 'open');
  stripe.checkout.sessions.retrieve = realRetrieve;
  Object.assign(stripe.sessions[0], { status: 'complete', payment_status: 'paid', amount_total: 1000, payment_intent: 'pi_1' });
  const realUpdate = store.updateMember.bind(store);
  store.updateMember = async () => { throw new Error('SharePoint 503'); };
  assert.equal((await m.getDues({ ...deps, token: link })).status, 503);
  store.updateMember = realUpdate;
  const ok = await m.getDues({ ...deps, token: link });
  assert.equal(ok.status, 409);
  assert.equal(ok.body.code, 'already_paid');
});

test('dues: reloading the page after the dues were cleared closes a page still open', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 0;
  assert.equal((await m.getDues({ ...deps, token: link })).status, 404);
  assert.equal(stripe.sessions[0].status, 'expired');
});

test('dues: a quote changed while Stripe made the page closes that page and says so', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  const realCreate = stripe.checkout.sessions.create;
  stripe.checkout.sessions.create = async (params) => {
    store.tables.fees.find((f) => f.type === 'Individual').annualDues = 0; // cleared meanwhile
    return realCreate(params);
  };
  const res = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(res.status, 404);
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.equal(store.tables.members[0].stripeSessionId, null);
});

test('dues: reloading the page after a price change closes the page opened at the old price', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  store.tables.fees.find((f) => f.type === 'Individual').annualDues = 15;
  const reloaded = await m.getDues({ ...deps, token: link });
  assert.equal(reloaded.body.cents, 1500);
  assert.equal(stripe.sessions[0].status, 'expired');
  // Same dues: reloading leaves the open page alone.
  await handlers.payDues({ ...deps, body: { link, cents: 1500, through: reloaded.body.newThrough } });
  await m.getDues({ ...deps, token: link });
  assert.equal(stripe.sessions[1].status, 'open');
});

test('dues: a price change while Stripe answers is caught before the open page is handed out', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  const retrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (id) => {
    const found = await retrieve(id);
    store.tables.fees.find((f) => f.type === 'Individual').annualDues = 15; // changed meanwhile
    return found;
  };
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.deepEqual(again.body, { code: 'price_changed', cents: 1500, newThrough: shown.newThrough });
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.equal(stripe.sessions.length, 1);
});

test('dues: a payment recorded while Stripe answers is caught before the open page is handed out again', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  const retrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (id) => {
    const found = await retrieve(id);
    // Another payment (a webhook) moves the member's paid-through date on meanwhile.
    const row = store.tables.members[0];
    row.duesPaidThrough = shown.newThrough;
    return found;
  };
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.notEqual(again.status, 201);
  assert.equal(stripe.sessions[0].status, 'expired');
});

test('dues page: dues changed while Stripe answers are shown, and the old page is closed', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  const retrieve = stripe.checkout.sessions.retrieve;
  let changed = false;
  stripe.checkout.sessions.retrieve = async (id) => {
    const found = await retrieve(id);
    if (!changed) { changed = true; store.tables.fees.find((f) => f.type === 'Individual').annualDues = 15; }
    return found;
  };
  const page = await m.getDues({ ...deps, token: link });
  assert.equal(page.status, 200);
  assert.equal(page.body.cents, 1500);
  assert.equal(stripe.sessions[0].status, 'expired');
});

test('dues page: a link used up or a membership cancelled while Stripe answers shows the link as gone', async () => {
  for (const change of [(row) => { row.duesToken = null; }, (row) => { row.status = 'Cancelled'; }]) {
    const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
    // eslint-disable-next-line no-await-in-loop
    await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
    const link = new URL(sent[0].data.url).searchParams.get('link');
    // eslint-disable-next-line no-await-in-loop
    const shown = (await m.getDues({ ...deps, token: link })).body;
    // eslint-disable-next-line no-await-in-loop
    await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
    const retrieve = stripe.checkout.sessions.retrieve;
    stripe.checkout.sessions.retrieve = async (id) => {
      const found = await retrieve(id);
      change(store.tables.members[0]);
      return found;
    };
    // eslint-disable-next-line no-await-in-loop
    const page = await m.getDues({ ...deps, token: link });
    assert.deepEqual([page.status, page.body.code], [404, 'link_expired']);
    // The page opened before is closed too, so it can't take a payment any more.
    assert.equal(stripe.sessions[0].status, 'expired');
  }
});

test('dues: an old quote sent while the dues change again gets today\'s quote, and the old page is closed', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  const retrieve = stripe.checkout.sessions.retrieve;
  let changed = false;
  stripe.checkout.sessions.retrieve = async (id) => {
    const found = await retrieve(id);
    if (!changed) { changed = true; store.tables.fees.find((f) => f.type === 'Individual').annualDues = 15; }
    return found;
  };
  // A tab still holding an even older amount.
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents + 100, through: shown.newThrough } });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'price_changed');
  assert.equal(again.body.cents, 1500);
  assert.equal(stripe.sessions[0].status, 'expired');
});

test('dues: a payment that keeps the same amount and renewal date but uses up the link is caught', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  const retrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (id) => {
    const found = await retrieve(id);
    // A payment recorded meanwhile clears the link; the page's amount and date are unchanged.
    store.tables.members[0].duesToken = null;
    return found;
  };
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.notEqual(again.status, 201);
  assert.equal(stripe.sessions[0].status, 'expired');
});

test('dues: a link used up or a membership cancelled while Stripe answers closes the open page', async () => {
  for (const change of [(row) => { row.duesToken = null; }, (row) => { row.status = 'Cancelled'; }]) {
    const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
    // eslint-disable-next-line no-await-in-loop
    await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
    const link = new URL(sent[0].data.url).searchParams.get('link');
    // eslint-disable-next-line no-await-in-loop
    const shown = (await m.getDues({ ...deps, token: link })).body;
    // eslint-disable-next-line no-await-in-loop
    await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
    const retrieve = stripe.checkout.sessions.retrieve;
    stripe.checkout.sessions.retrieve = async (id) => {
      const found = await retrieve(id);
      change(store.tables.members[0]);
      return found;
    };
    // eslint-disable-next-line no-await-in-loop
    const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
    assert.deepEqual([again.status, again.body.code], [404, 'link_expired']);
    assert.equal(stripe.sessions[0].status, 'expired');
  }
});

test('dues: dues changed again while the old page closes are answered with today\'s quote', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  const fee = store.tables.fees.find((f) => f.type === 'Individual');
  const retrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (id) => { const found = await retrieve(id); fee.annualDues = 15; return found; };
  const expire = stripe.checkout.sessions.expire;
  stripe.checkout.sessions.expire = async (id) => { const done = await expire(id); fee.annualDues = 20; return done; };
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.deepEqual(again.body, { code: 'price_changed', cents: 2000, newThrough: shown.newThrough });
  assert.equal(stripe.sessions[0].status, 'expired');
});

test('dues page: a replacement page saved by another request is closed too when the membership ends meanwhile', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  const retrieve = stripe.checkout.sessions.retrieve;
  let once = false;
  stripe.checkout.sessions.retrieve = async (id) => {
    const found = await retrieve(id);
    if (!once) {
      once = true;
      // Meanwhile: another request closes the first page and saves a new one, then the membership ends.
      stripe.sessions[0].status = 'expired';
      const replacement = await stripe.checkout.sessions.create({ mode: 'payment', client_reference_id: ACTIVE.number, metadata: { purpose: 'dues', periodThrough: shown.newThrough }, line_items: [{ price_data: { unit_amount: shown.cents }, quantity: 1 }] });
      const row = store.tables.members[0];
      row.stripeSessionId = replacement.id;
      row.status = 'Cancelled';
    }
    return found;
  };
  const page = await m.getDues({ ...deps, token: link });
  assert.deepEqual([page.status, page.body.code], [404, 'link_expired']);
  assert.ok(stripe.sessions.every((x) => x.status !== 'open'));
});

test('dues: a new page opened by another request while the old one closes answers "try again"', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  const fee = store.tables.fees.find((f) => f.type === 'Individual');
  const retrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (id) => { const found = await retrieve(id); fee.annualDues = 15; return found; };
  const expire = stripe.checkout.sessions.expire;
  stripe.checkout.sessions.expire = async (id) => {
    const done = await expire(id);
    store.tables.members[0].stripeSessionId = 'cs_saved_by_another_request';
    fee.annualDues = 20;
    return done;
  };
  const again = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.equal(again.body.code, 'unavailable');
});

test('dues: another member with the same number keeps their open page when this link goes', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  // A second row with the same number (a data-entry duplicate) has its own open page, listed first.
  const other = await stripe.checkout.sessions.create({ mode: 'payment', client_reference_id: ACTIVE.number, metadata: { purpose: 'dues' }, line_items: [] });
  store.tables.members.unshift({ ...store.tables.members[0], id: 'dup', email: 'other@example.com', duesToken: null, reminderToken: null, stripeSessionId: other.id });
  const retrieve = stripe.checkout.sessions.retrieve;
  stripe.checkout.sessions.retrieve = async (id) => {
    const found = await retrieve(id);
    store.tables.members.find((r) => r.id !== 'dup').status = 'Cancelled';
    return found;
  };
  const page = await m.getDues({ ...deps, token: link });
  assert.deepEqual([page.status, page.body.code], [404, 'link_expired']);
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.equal(stripe.sessions.find((x) => x.id === other.id).status, 'open');
});

test('dues: a link used up while Stripe makes the page closes that page and releases the reservation', async () => {
  const { store, stripe, sent, deps } = setup({ members: [{ ...ACTIVE }] });
  await m.sendDuesLink({ ...deps, body: { email: ACTIVE.email } });
  const link = new URL(sent[0].data.url).searchParams.get('link');
  const shown = (await m.getDues({ ...deps, token: link })).body;
  const create = stripe.checkout.sessions.create;
  stripe.checkout.sessions.create = async (...args) => {
    const made = await create(...args);
    store.tables.members[0].status = 'Cancelled'; // cancelled meanwhile
    return made;
  };
  const res = await handlers.payDues({ ...deps, body: { link, cents: shown.cents, through: shown.newThrough } });
  assert.deepEqual([res.status, res.body.code], [404, 'link_expired']);
  assert.equal(stripe.sessions[0].status, 'expired');
  assert.equal(store.tables.members[0].stripeSessionId, null);
});
