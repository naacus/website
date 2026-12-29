'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const nl = require('../src/newsletter/handlers');
const { createMemoryNewsletterStore, SUBSCRIBER_COLUMNS, EXTRA_COLUMNS } = require('../src/newsletter/store');
const { NEWSLETTER_LISTS, newsletterListByKey } = require('../src/newsletter/schema');
const { buildConfirmEmail, buildWelcomeEmail, buildManageEmail } = require('../src/newsletter/emails');
const { graphColumn } = require('../src/store/schema');
const { loadConfig } = require('../src/config');
const { envName } = require('../scripts/provision-sharepoint');

const T0 = Date.parse('2027-01-10T15:00:00Z');

function setup(rows = []) {
  const store = createMemoryNewsletterStore(rows);
  const sent = [];
  let clock = T0;
  const deps = {
    store,
    send: async (kind, sub) => { sent.push({ kind, email: sub.email, token: sub.token, language: sub.language }); },
    now: () => clock,
    log: () => {},
  };
  return { store, sent, deps, tick: (ms) => { clock += ms; } };
}

const signup = (deps, body) => nl.subscribe({ ...deps, body: { frequency: 'Weekly', ...body } });

test('newsletter signup saves Pending and sends one confirmation; nothing else', async () => {
  const { store, sent, deps } = setup();
  const res = await signup(deps, { email: '  Maria@Example.COM ', firstName: 'Maria', language: 'fr', frequency: 'Monthly', announcements: true, source: 'newsletters' });
  assert.deepEqual(res, { status: 202, body: { status: 'check_email' } });
  assert.equal(store.rows.length, 1);
  const row = store.rows[0];
  assert.equal(row.email, 'maria@example.com');
  assert.equal(row.status, 'Pending');
  assert.equal(row.frequency, 'Monthly');
  assert.equal(row.language, 'fr');
  assert.equal(row.conference2027, false);
  assert.match(row.token, /^[A-Za-z0-9_-]{32}$/);
  assert.ok(row.confirmSentAt);
  assert.deepEqual(sent.map((s) => s.kind), ['confirm']);
});

test('signup refuses a bad email or frequency, and "None" is not a signup choice', async () => {
  const { deps, store } = setup();
  assert.equal((await signup(deps, { email: 'maria@gmail' })).body.code, 'invalid_email');
  assert.equal((await signup(deps, { email: 'a b@c.org' })).body.code, 'invalid_email');
  assert.equal((await signup(deps, { email: 'm@x.org', frequency: 'None' })).body.code, 'invalid_frequency');
  assert.equal((await signup(deps, { email: 'm@x.org', frequency: 'Hourly' })).body.code, 'invalid_frequency');
  assert.equal(store.rows.length, 0);
});

test('the hidden bot field looks like success and saves nothing', async () => {
  const { deps, store, sent } = setup();
  const res = await signup(deps, { email: 'bot@x.org', website: 'http://spam' });
  assert.equal(res.status, 202);
  assert.equal(store.rows.length, 0);
  assert.equal(sent.length, 0);
});

test('an address already Active gets the manage link, and its choices stay as they were', async () => {
  const { deps, store, sent } = setup([{ email: 'a@x.org', status: 'Active', frequency: 'Monthly', announcements: true, token: 'A'.repeat(32) }]);
  const res = await signup(deps, { email: 'a@x.org', frequency: 'Weekly', announcements: false });
  assert.equal(res.status, 202);
  assert.equal(store.rows[0].frequency, 'Monthly');
  assert.deepEqual(sent.map((s) => s.kind), ['manage']);
});

test('repeating a signup within 2 minutes sends no second email', async () => {
  const { deps, sent, tick } = setup();
  await signup(deps, { email: 'b@x.org' });
  await signup(deps, { email: 'b@x.org' });
  assert.equal(sent.length, 1);
  tick(3 * 60 * 1000);
  await signup(deps, { email: 'b@x.org', frequency: 'Monthly' });
  assert.equal(sent.length, 2);
});

test('confirming makes the row Active; an old link has expired; a wrong token is not found', async () => {
  const { deps, store, tick } = setup();
  await signup(deps, { email: 'c@x.org' });
  const { token } = store.rows[0];
  const ok = await nl.confirm({ ...deps, body: { token } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.preferences.status, 'Active');
  assert.equal(ok.body.preferences.token, undefined, 'the token never goes back to the browser');
  assert.equal(store.rows[0].status, 'Active');
  // Clicking again is fine.
  assert.equal((await nl.confirm({ ...deps, body: { token } })).status, 200);

  await signup(deps, { email: 'd@x.org' });
  tick(8 * 24 * 60 * 60 * 1000);
  const late = await nl.confirm({ ...deps, body: { token: store.rows[1].token } });
  assert.equal(late.status, 410);
  assert.equal(store.rows[1].status, 'Pending');

  assert.equal((await nl.confirm({ ...deps, body: { token: 'x'.repeat(32) } })).status, 404);
  assert.equal((await nl.confirm({ ...deps, body: { token: "' or 1 eq 1" } })).status, 404);
});

test('conference signup is active at once, sends a welcome, and only once', async () => {
  const { deps, store, sent } = setup();
  const res = await nl.subscribe({ ...deps, body: { email: 'e@x.org', topic: 'conference2027', source: 'conference' } });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'subscribed');
  assert.match(res.body.profileKey, /^[A-Za-z0-9_-]{32}$/);
  const row = store.rows[0];
  assert.equal(row.status, 'Active');
  assert.equal(row.conference2027, true);
  assert.equal(row.frequency, 'None');
  assert.equal(row.announcements, false);
  await nl.subscribe({ ...deps, body: { email: 'e@x.org', topic: 'conference2027' } });
  assert.deepEqual(sent.map((s) => s.kind), ['welcome']);
});

test('conference signup on a newsletter subscriber adds the topic and keeps the rest', async () => {
  const { deps, store, sent } = setup([{ email: 'f@x.org', status: 'Pending', frequency: 'Weekly', announcements: true, conference2027: false, token: 'F'.repeat(32) }]);
  await nl.subscribe({ ...deps, body: { email: 'f@x.org', topic: 'conference2027' } });
  assert.equal(store.rows[0].status, 'Pending', 'the newsletter still waits for its confirmation');
  assert.equal(store.rows[0].conference2027, true);
  assert.equal(store.rows[0].frequency, 'Weekly');
  assert.deepEqual(sent.map((s) => s.kind), ['welcome']);
});

test('conference signup after unsubscribing brings back conference news only', async () => {
  const { deps, store } = setup([{ email: 'g@x.org', status: 'Unsubscribed', frequency: 'Monthly', announcements: true, conference2027: false, token: 'G'.repeat(32) }]);
  await nl.subscribe({ ...deps, body: { email: 'g@x.org', topic: 'conference2027' } });
  assert.equal(store.rows[0].status, 'Active');
  assert.equal(store.rows[0].frequency, 'None');
  assert.equal(store.rows[0].announcements, false);
});

test('preferences: read, save, unsubscribe and subscribe again', async () => {
  const token = 'H'.repeat(32);
  const { deps, store } = setup([{ email: 'h@x.org', status: 'Active', frequency: 'Weekly', announcements: true, conference2027: true, language: 'en', token }]);
  const got = await nl.getPreferences({ ...deps, token });
  assert.equal(got.body.preferences.frequency, 'Weekly');

  const saved = await nl.savePreferences({ ...deps, body: { token, frequency: 'Monthly', announcements: false, conference2027: true, language: 'fr', firstName: 'Hélène<script>' } });
  assert.equal(saved.status, 200);
  assert.equal(store.rows[0].frequency, 'Monthly');
  assert.equal(store.rows[0].language, 'fr');
  assert.equal(store.rows[0].firstName, 'Hélènescript');

  assert.equal((await nl.savePreferences({ ...deps, body: { token, frequency: 'Hourly' } })).status, 400);

  await nl.unsubscribe({ ...deps, body: { token } });
  assert.equal(store.rows[0].status, 'Unsubscribed');
  assert.equal(store.rows[0].frequency, 'Monthly', 'choices are kept for “Subscribe again”');

  const back = await nl.resubscribe({ ...deps, body: { token } });
  assert.equal(back.body.preferences.status, 'Active');
  assert.equal(store.rows[0].frequency, 'Monthly');
});

test('saving from the manage link confirms a Pending row', async () => {
  const token = 'P'.repeat(32);
  const { deps, store } = setup([{ email: 'p@x.org', status: 'Pending', frequency: 'Weekly', token }]);
  await nl.savePreferences({ ...deps, body: { token, frequency: 'Monthly', announcements: true } });
  assert.equal(store.rows[0].status, 'Active');
  assert.ok(store.rows[0].confirmedAt);
});

test('resend: a new confirmation for Pending, the manage link for Active, nothing for strangers', async () => {
  const { deps, sent } = setup([
    { email: 'p@x.org', status: 'Pending', token: 'P'.repeat(32) },
    { email: 'a@x.org', status: 'Active', token: 'A'.repeat(32) },
  ]);
  for (const email of ['p@x.org', 'a@x.org', 'nobody@x.org']) {
    // eslint-disable-next-line no-await-in-loop
    assert.equal((await nl.resend({ ...deps, body: { email } })).status, 202);
  }
  assert.deepEqual(sent.map((s) => `${s.kind}:${s.email}`), ['confirm:p@x.org', 'manage:a@x.org']);
});

test('the list has every column the server writes, with safe names', () => {
  const subs = newsletterListByKey('newsletterSubscribers');
  const names = new Set(['Title', ...subs.columns.map((c) => c.name)]);
  Object.values({ ...SUBSCRIBER_COLUMNS, ...EXTRA_COLUMNS }).forEach((c) => assert.ok(names.has(c), `missing ${c}`));
  NEWSLETTER_LISTS.forEach((list) => list.columns.forEach((c) => {
    assert.match(c.name, /^[A-Z][A-Za-z0-9]+$/);
    assert.ok(graphColumn(c));
  }));
  assert.equal(graphColumn({ name: 'BodyEn', type: 'richnote' }).text.textType, 'richText');
});

test('the setup script prints the setting the server reads', () => {
  const name = envName('newsletterSubscribers');
  assert.equal(name, 'SHAREPOINT_NEWSLETTER_SUBSCRIBERS_LIST_ID');
  const config = loadConfig({ SHAREPOINT_SITE_ID: 's', [name]: 'L', NEWSLETTER_MAIL_FROM: 'newsletter@naacus.org' });
  assert.equal(config.newsletter.subscribersListId, 'L');
  assert.equal(config.newsletter.siteId, 's');
});

test('emails link to the right pages, in the right language, and escape names', () => {
  const sub = { email: 'm@x.org', token: 'T'.repeat(32), firstName: '<b>Maria</b>', language: 'fr', frequency: 'Weekly', announcements: true };
  const opts = { siteUrl: 'https://www.naacus.org', contact: 'info@naacus.org' };
  const c = buildConfirmEmail(sub, opts);
  assert.match(c.subject, /confirmer/);
  assert.ok(c.html.includes('https://www.naacus.org/newsletter/confirm?token=TTTT'));
  assert.ok(c.html.includes('&amp;lang=fr'), 'links open the pages in the subscriber’s language');
  assert.ok(c.html.includes('Chaque semaine'));
  assert.ok(!c.html.includes('<b>Maria</b>'));
  assert.ok(c.html.includes('mailto:info@naacus.org'), 'the footer gives info@ as the contact');
  const w = buildWelcomeEmail({ ...sub, language: 'en' }, opts);
  assert.ok(w.html.includes('/newsletter/manage?token='));
  assert.ok(w.html.includes('/2027'));
  assert.match(buildManageEmail(sub, opts).html, /Modifier mes choix/);
});

test('every newsletter email carries the NAACUS logo and the address it was sent to', async () => {
  const sub = { email: 'maria@x.org', firstName: 'Maria', language: 'en', frequency: 'Weekly', announcements: true, token: 'T'.repeat(32) };
  const opts = { siteUrl: 'https://www.naacus.org', contact: 'info@naacus.org' };
  for (const build of [buildConfirmEmail, buildManageEmail, buildWelcomeEmail]) {
    const { html } = build(sub, opts);
    assert.ok(html.includes('src="https://www.naacus.org/images/naacus-logo.jpg"'), `${build.name}: logo`);
    assert.ok(!html.includes('emblem'), `${build.name}: never the emblem`);
    assert.ok(html.includes('This email was sent to maria@x.org.'), `${build.name}: recipient`);
    assert.ok(html.includes('mailto:info@naacus.org'), `${build.name}: contact`);
  }
});

test('the Power Automate template is the shared layout, regenerated (no drift)', () => {
  const fs = require('fs');
  const path = require('path');
  const { powerAutomateTemplate } = require('../src/emailBrand');
  const file = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'newsletter', 'email-template.html'), 'utf8');
  assert.equal(file, powerAutomateTemplate(), 'run: node scripts/build-email-template.js');
  for (const key of ['{{LANG}}', '{{TITLE}}', '{{GREETING}}', '{{CONTENT}}', '{{FOOTER}}', '{{SENTTO}}']) assert.ok(file.includes(key), key);
});

test('the footer always points readers to info@naacus.org, whatever the reply-to', () => {
  const sub = { email: 'a@x.org', language: 'en', frequency: 'Weekly', token: 'T'.repeat(32) };
  const { html } = buildConfirmEmail(sub, { siteUrl: 'https://www.naacus.org', contact: 'someone-else@naacus.org' });
  assert.ok(html.includes('mailto:info@naacus.org'));
  assert.ok(!html.includes('someone-else@naacus.org'));
});

// ---- Conference 2027 campaign: attribution and the optional "Help us plan" step ----

const conf = (deps, body) => nl.subscribe({ ...deps, body: { topic: 'conference2027', source: 'conference-hero', ...body } });
const ATTR = { utmSource: 'google', utmMedium: 'cpc', utmCampaign: 'naacus-2027-updates', utmContent: 'ad-a', utmTerm: 'african catholic conference', channel: 'Google Ads', adClick: true };

test('conference sign-up saves where it came from, cleaned, and a hashed one-time key', async () => {
  const { deps, store } = setup();
  const res = await conf(deps, { email: 'a@x.org', attribution: { ...ATTR, utmCampaign: '<script>naacus</script>', channel: 'Spam', extra: 'x' } });
  const row = store.rows[0];
  assert.equal(row.utmSource, 'google');
  assert.equal(row.utmCampaign, 'scriptnaacus/script');
  assert.equal(row.channel, '');
  assert.equal(row.adClick, true);
  assert.equal(row.extra, undefined);
  assert.ok(row.profileKey && row.profileKey !== res.body.profileKey, 'only the hash is stored');
  assert.equal(new Date(row.profileKeyExpires).getTime(), T0 + 60 * 60 * 1000);
});

test('the answer looks the same for a new address, one already on the list, and a bot', async () => {
  const { deps } = setup([{ email: 'old@x.org', status: 'Active', conference2027: true, token: 't'.repeat(32) }]);
  const shape = (r) => [r.status, Object.keys(r.body).sort().join(','), r.body.status, /^[A-Za-z0-9_-]{32}$/.test(r.body.profileKey)];
  const fresh = await conf(deps, { email: 'new@x.org' });
  const known = await conf(deps, { email: 'old@x.org' });
  const bot = await conf(deps, { email: 'bot@x.org', website: 'http://spam' });
  assert.deepEqual(shape(known), shape(fresh));
  assert.deepEqual(shape(bot), shape(fresh));
});

test('a sign-up still succeeds when the list has no campaign columns yet', async () => {
  const { deps, store, sent } = setup();
  const update = store.update;
  store.update = async (id, changes) => { if ('utmSource' in changes || 'profileKey' in changes) throw new Error('Field not recognized'); return update(id, changes); };
  const res = await conf(deps, { email: 'a@x.org', attribution: ATTR });
  assert.equal(res.status, 200);
  assert.equal(store.rows[0].status, 'Active');
  assert.deepEqual(sent.map((s) => s.kind), ['welcome']);
});

test('details step: saves only what was filled in, once, with a valid key', async () => {
  const { deps, store } = setup();
  const { body } = await conf(deps, { email: 'a@x.org', language: 'en' });
  const res = await nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, firstName: ' Ngozi ', lastName: 'Okafor', state: 'pa', language: 'fr', diocese: 'Archdiocese of Philadelphia', parish: 'St. Cyprian <b>' } });
  assert.deepEqual(res, { status: 200, body: { status: 'saved' } });
  const row = store.rows[0];
  assert.deepEqual([row.firstName, row.lastName, row.state, row.language, row.diocese, row.parish], ['Ngozi', 'Okafor', 'PA', 'fr', 'Archdiocese of Philadelphia', 'St. Cyprian b']);
  assert.equal(row.profileKey, '');
  assert.equal(row.region, 'Northeast', 'the region comes from the diocese');
  // The key works once.
  await nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, firstName: 'Changed' } });
  assert.equal(store.rows[0].firstName, 'Ngozi');
});

test('details step: a diocese not on the official list is refused; the diocese sets the state', async () => {
  const { deps, store } = setup();
  const { body } = await conf(deps, { email: 'b@x.org', language: 'en' });
  const typed = await nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, diocese: 'St Marys Arlingtn' } });
  assert.deepEqual(typed, { status: 400, body: { code: 'invalid_diocese' } });
  await nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, diocese: 'diocese of arlington', state: 'MD' } });
  assert.deepEqual([store.rows[0].diocese, store.rows[0].state], ['Diocese of Arlington', 'VA']);
});

test('details step: an unknown state is dropped and empty fields change nothing', async () => {
  const { deps, store } = setup();
  const { body } = await conf(deps, { email: 'a@x.org', language: 'fr', firstName: 'Ama' });
  await nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, state: 'Ontario', firstName: '', language: 'de' } });
  const row = store.rows[0];
  assert.equal(row.state, undefined);
  assert.equal(row.firstName, 'Ama');
  assert.equal(row.language, 'fr');
});

test('details step: a key for an address already on the list, an expired key or a wrong key saves nothing, and says the same', async () => {
  const { deps, store, tick } = setup([{ email: 'old@x.org', firstName: 'Joseph', status: 'Active', conference2027: false, token: 't'.repeat(32) }]);
  const known = await conf(deps, { email: 'old@x.org' });
  const r1 = await nl.saveProfile({ ...deps, body: { profileKey: known.body.profileKey, firstName: 'Stranger' } });
  assert.equal(store.rows[0].firstName, 'Joseph');
  const fresh = await conf(deps, { email: 'new@x.org' });
  tick(61 * 60 * 1000);
  const r2 = await nl.saveProfile({ ...deps, body: { profileKey: fresh.body.profileKey, firstName: 'Late' } });
  assert.equal(store.rows[1].firstName, '');
  const r3 = await nl.saveProfile({ ...deps, body: { profileKey: 'x'.repeat(32), firstName: 'Guess' } });
  [r1, r2, r3].forEach((r) => assert.deepEqual(r, { status: 200, body: { status: 'saved' } }));
  assert.deepEqual((await nl.saveProfile({ ...deps, body: { profileKey: 'short' } })).body, { code: 'invalid_key' });
});

test('returning to conference news records the new source, but never offers the details step', async () => {
  const { deps, store } = setup([{ email: 'back@x.org', status: 'Unsubscribed', conference2027: false, token: 't'.repeat(32) }]);
  await conf(deps, { email: 'back@x.org', attribution: { utmSource: 'facebook', channel: 'Facebook' } });
  const row = store.rows[0];
  assert.equal(row.channel, 'Facebook');
  assert.equal(row.profileKey, undefined);
});

test('details step: two requests with the same key at once save only one', async () => {
  const { deps, store } = setup();
  const { body } = await conf(deps, { email: 'b@x.org', language: 'en' });
  const results = await Promise.all([
    nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, firstName: 'First' } }),
    nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, firstName: 'Second' } }),
  ]);
  results.forEach((r) => assert.equal(r.status, 200));
  assert.equal(store.rows[0].firstName, 'First');
  assert.equal(store.rows[0].profileKey, '');
});

test('details step: missing columns save nothing quietly; an outage is reported for a retry', async () => {
  const { deps, store } = setup();
  const { body } = await conf(deps, { email: 'c@x.org', language: 'en' });
  store.findByProfileKey = async () => { throw Object.assign(new Error("Field 'ProfileKey' is not recognized"), { status: 400 }); };
  assert.deepEqual(await nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, firstName: 'A' } }), { status: 200, body: { status: 'saved' } });
  store.findByProfileKey = async () => { throw Object.assign(new Error('Service unavailable'), { status: 503 }); };
  await assert.rejects(nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, firstName: 'A' } }), /Service unavailable/);
});

const EPARCHY = require('../src/outreach/core').DIOCESES.find((d) => !d.states.length && d.kind !== 'outside').name;

test('details step: the region follows the place (state alone, outside the U.S., or no place)', async () => {
  const cases = [
    [{ state: 'tx' }, 'South'],
    [{ diocese: 'Outside the United States' }, 'None'],
    [{ state: 'PR' }, 'None'],
    [{ firstName: 'Ada' }, undefined],
    [{ diocese: EPARCHY }, undefined],
    [{ diocese: EPARCHY, state: 'OH' }, 'Midwest'],
  ];
  for (const [given, region] of cases) {
    const { deps, store } = setup();
    // eslint-disable-next-line no-await-in-loop
    const { body } = await conf(deps, { email: 'r@x.org', language: 'en' });
    // eslint-disable-next-line no-await-in-loop
    await nl.saveProfile({ ...deps, body: { profileKey: body.profileKey, ...given } });
    assert.equal(store.rows[0].region, region, JSON.stringify(given));
  }
});

test('details step: a custom region name (not a Region column choice) is left out, not rejected', async () => {
  const { createMemoryOutreachStore } = require('../src/outreach/store');
  const { clearOutreachCache } = require('../src/outreach/handlers');
  clearOutreachCache();
  const { deps, store } = setup();
  const outreachStore = createMemoryOutreachStore({ regions: [{ name: 'Mid-Atlantic', states: 'PA, NJ' }] });
  const { body } = await conf(deps, { email: 'm@x.org', language: 'en' });
  const res = await nl.saveProfile({ ...deps, outreachStore, body: { profileKey: body.profileKey, state: 'PA' } });
  assert.equal(res.status, 200);
  assert.equal(store.rows[0].state, 'PA');
  assert.equal(store.rows[0].region, undefined);
  clearOutreachCache();
});
