'use strict';

// Azure Functions entry point (Node programming model v4), deployed with the Static Web App.
// Routes are served under /api by Static Web Apps.

const { app } = require('@azure/functions');
const { loadConfig, isTestMode } = require('./config');
const { createGraphClient } = require('./graph');
const { createSharePointStore } = require('./store/sharepoint');
const { createMailer } = require('./email');
const { getCatalog, getProgramme } = require('./handlers/catalog');
const { getWorshipAid } = require('./worship/handler');
const { getItemPhoto } = require('./handlers/itemPhoto');
const website = require('./handlers/website');
const { createOrder } = require('./handlers/createOrder');
const { handleWebhook } = require('./handlers/webhook');
const { getOrderStatus } = require('./handlers/orderStatus');
const { cancelOrder } = require('./handlers/cancelOrder');
const { checkinUrl } = require('./checkin');
const checkinDesk = require('./handlers/checkinDesk');
const { createRateLimiter } = require('./rateLimit');
const newsletter = require('./newsletter/handlers');
const { createNewsletterStore } = require('./newsletter/store');
const { createNewsletterMailer } = require('./newsletter/emails');
const members = require('./members/handlers');
const { createMembershipStore } = require('./members/store');
const { createMembershipMailer } = require('./members/emails');
const outreach = require('./outreach/handlers');
const { newsletterDeps } = require('./newsletter/deps');
const { refreshInsights, graphTallies } = require('./outreach/insights');
const { sendOpenings, sendDigests } = require('./outreach/followups');
const { createOutreachStore } = require('./outreach/store');

let deps = null;

// Built on first use, so a missing setting never stops the app from starting.
function getDeps() {
  if (deps) return deps;
  const config = loadConfig();
  const Stripe = require('stripe');
  const stripe = config.stripe.secretKey ? new Stripe(config.stripe.secretKey) : null;
  const graphReady = config.graph.tenantId && config.graph.clientId && config.graph.clientSecret;
  const graph = graphReady ? createGraphClient(config.graph) : null;
  const store = graph ? createSharePointStore(graph, config.graph) : null;
  deps = {
    config,
    stripe,
    store,
    sendConfirmation: graph && config.mail.from
      ? createMailer(graph, config.mail, { checkinUrl: (number) => checkinUrl(config, number), testMode: isTestMode(config), store })
      : async () => { throw new Error('mail not configured'); },
    newsletterStore: graph && config.newsletter.subscribersListId ? createNewsletterStore(graph, config.newsletter) : null,
    sendNewsletterMail: graph && config.newsletter.from
      ? createNewsletterMailer(graph, { ...config.newsletter, siteUrl: config.siteUrl })
      : async () => { throw new Error('newsletter mail not configured'); },
    // Outreach lists sit on the website content site (next to Speakers), found by display name.
    outreachStore: graph && config.graph.siteId ? createOutreachStore(graph, { siteId: config.graph.siteId }) : null,
    // For the hourly Outreach insights counts (outreach/insights.js).
    graph,
    membershipStore: graph && config.membership.membersListId ? createMembershipStore(graph, config.membership) : null,
    sendMembershipMail: graph && config.membership.from
      ? createMembershipMailer(graph, { ...config.membership, siteUrl: config.siteUrl, testMode: isTestMode(config) })
      : async () => { throw new Error('membership mail not configured'); },
  };
  return deps;
}

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const reply = ({ status, body }) => ({ status, headers: JSON_HEADERS, jsonBody: body });

const orderLimiter = createRateLimiter({ limit: 10, windowMs: 10 * 60 * 1000 });
const clientIp = (request) => (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';

app.http('registrationCatalog', {
  route: 'registration/catalog',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    return reply(await getCatalog({ ...d, log: (m) => context.log(m) }));
  },
});

app.http('conferenceWorship', {
  route: 'conference/worship',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    return reply(await getWorshipAid({ ...d, log: (m) => context.log(m) }));
  },
});

app.http('conferenceProgramme', {
  route: 'conference/programme',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    return reply(await getProgramme({ ...d, log: (m) => context.log(m) }));
  },
});

// Photos change rarely and their address carries a version: browsers may keep them an hour.
app.http('registrationItemPhoto', {
  route: 'registration/items/{id}/photo',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    const result = await getItemPhoto({
      store: d.store, id: request.params.id, size: request.query.get('size'), log: (m) => context.log(m),
    });
    if (result.status !== 200) return { status: result.status, headers: { 'Cache-Control': 'no-store' } };
    return {
      status: 200,
      headers: { 'Content-Type': result.contentType, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
      body: result.body,
    };
  },
});

// The conference page's Register button (live) and its speakers and questions (read by the build).
app.http('websiteStatus', {
  route: 'website/status',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    return reply(await website.getWebsiteStatus({ ...d, log: (m) => context.log(m) }));
  },
});

app.http('websiteContent', {
  route: 'website/content',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    return reply(await website.getWebsiteContent({ store: d.store, log: (m) => context.log(m) }));
  },
});

app.http('websiteSpeakerPhoto', {
  route: 'website/speakers/{id}/photo',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    const result = await website.getSpeakerPhoto({ store: d.store, id: request.params.id, log: (m) => context.log(m) });
    if (result.status !== 200) return { status: result.status, headers: { 'Cache-Control': 'no-store' } };
    return {
      status: 200,
      headers: { 'Content-Type': result.contentType, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
      body: result.body,
    };
  },
});

app.http('registrationCreateOrder', {
  route: 'registration/orders',
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    if (!orderLimiter.allow(clientIp(request))) return reply({ status: 429, body: { code: 'too_many_requests' } });
    const text = await request.text();
    if (text.length > 64 * 1024) return reply({ status: 413, body: { code: 'too_large' } });
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return reply({ status: 400, body: { code: 'invalid_json' } });
    }
    const d = getDeps();
    try {
      return reply(await createOrder({ ...d, body, log: (m) => context.log(m) }));
    } catch (error) {
      context.error(`create order failed: ${error.message}`);
      return reply({ status: 503, body: { code: 'unavailable' } });
    }
  },
});

app.http('registrationOrderStatus', {
  route: 'registration/orders/{number}',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    if (!d.store || !d.stripe) return reply({ status: 404, body: { code: 'not_found' } });
    try {
      return reply(await getOrderStatus({
        ...d,
        number: request.params.number,
        sessionId: request.query.get('session'),
        log: (m) => context.log(m),
      }));
    } catch (error) {
      context.error(`order status failed: ${error.message}`);
      return reply({ status: 503, body: { code: 'unavailable' } });
    }
  },
});

app.http('registrationCancelOrder', {
  route: 'registration/orders/{number}/cancel',
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    if (!orderLimiter.allow(clientIp(request))) return reply({ status: 429, body: { code: 'too_many_requests' } });
    const d = getDeps();
    if (!d.store || !d.stripe) return reply({ status: 404, body: { code: 'not_found' } });
    let body = {};
    try {
      body = JSON.parse((await request.text()) || '{}');
    } catch {
      return reply({ status: 400, body: { code: 'invalid_json' } });
    }
    try {
      return reply(await cancelOrder({
        ...d,
        number: request.params.number,
        sessionId: typeof body.session === 'string' ? body.session : '',
        log: (m) => context.log(m),
      }));
    } catch (error) {
      context.error(`cancel order failed: ${error.message}`);
      return reply({ status: 503, body: { code: 'unavailable' } });
    }
  },
});

// ---- Check-in desk (www.naacus.org/2027/checkin): Microsoft sign-in, volunteers only ----
const principal = (request) => checkinDesk.principalOf(request.headers.get('x-ms-client-principal'));
const deskRoute = (name, route, methods, run) => app.http(name, {
  route,
  methods,
  authLevel: 'anonymous',
  handler: async (request, context) => {
    try {
      return reply(await run(request, { ...getDeps(), principal: principal(request), log: (m) => context.log(m) }));
    } catch (error) {
      context.error(`check-in desk failed: ${error.message}`);
      return reply({ status: 503, body: { code: 'unavailable' } });
    }
  },
});
deskRoute('checkinMe', 'checkin/me', ['GET'], (request, d) => checkinDesk.whoAmI(d));
deskRoute('checkinAttendees', 'checkin/attendees', ['GET'], (request, d) => checkinDesk.listAttendees({ ...d, number: request.query.get('number') || '' }));
deskRoute('checkinUpdate', 'checkin/attendees/{id}', ['POST'], async (request, d) => {
  const body = await request.json().catch(() => ({}));
  return checkinDesk.updateAttendee({ ...d, id: request.params.id, body });
});
deskRoute('checkinDetails', 'checkin/attendees/{id}/details', ['POST'], async (request, d) => {
  const body = await request.json().catch(() => ({}));
  return checkinDesk.correctDetails({ ...d, id: request.params.id, body });
});
deskRoute('checkinActivity', 'checkin/activity', ['GET'], (request, d) => checkinDesk.listActivity({ ...d, mine: request.query.get('mine') === '1', after: (request.query.get('after') || '').slice(0, 40) }));
deskRoute('checkinItemLine', 'checkin/items/{id}', ['POST'], async (request, d) => {
  const body = await request.json().catch(() => ({}));
  return checkinDesk.updateItemLine({ ...d, id: request.params.id, body });
});

app.http('registrationStripeWebhook', {
  route: 'registration/stripe-webhook',
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    const d = getDeps();
    if (!d.store || !d.stripe) return reply({ status: 503, body: { code: 'unavailable' } });
    const rawBody = await request.text();
    return reply(await handleWebhook({
      ...d,
      rawBody,
      signature: request.headers.get('stripe-signature'),
      log: (m) => context.log(m),
      onMembershipPaid: d.membershipStore
        ? (session) => members.markMembershipPaid({
          store: d.membershipStore, send: d.sendMembershipMail, session, testMode: isTestMode(d.config), log: (m) => context.log(m),
        })
        : null,
    }));
  },
});

// ---- Newsletter (www.naacus.org/newsletters, /newsletter/confirm, /newsletter/manage) ----
const signupLimiter = createRateLimiter({ limit: 10, windowMs: 10 * 60 * 1000 });
// The optional details step after a conference sign-up: its own budget, so finishing it doesn't
// use up sign-ups for people sharing a network (a parish hall, a hotel).
const profileLimiter = createRateLimiter({ limit: 20, windowMs: 10 * 60 * 1000 });
const linkLimiter = createRateLimiter({ limit: 60, windowMs: 10 * 60 * 1000 });
const newsletterRoute = (name, route, methods, limiter, run) => app.http(name, {
  route,
  methods,
  authLevel: 'anonymous',
  handler: async (request, context) => {
    if (!limiter.allow(clientIp(request))) return reply({ status: 429, body: { code: 'too_many_requests' } });
    const d = getDeps();
    if (!d.newsletterStore) return reply({ status: 503, body: { code: 'unavailable' } });
    let body = {};
    if (request.method === 'POST') {
      const text = await request.text();
      if (text.length > 8 * 1024) return reply({ status: 413, body: { code: 'too_large' } });
      try {
        body = JSON.parse(text || '{}');
      } catch {
        return reply({ status: 400, body: { code: 'invalid_json' } });
      }
    }
    try {
      return reply(await run(request, body, newsletterDeps(d, (m) => context.log(m))));
    } catch (error) {
      context.error(`newsletter ${name} failed: ${error.message}`);
      return reply({ status: 503, body: { code: 'unavailable' } });
    }
  },
});
newsletterRoute('newsletterSubscribe', 'newsletter/subscribe', ['POST'], signupLimiter, (r, body, d) => newsletter.subscribe({ ...d, body }));
newsletterRoute('newsletterProfile', 'newsletter/profile', ['POST'], profileLimiter, (r, body, d) => newsletter.saveProfile({ ...d, body }));
newsletterRoute('newsletterResend', 'newsletter/resend', ['POST'], signupLimiter, (r, body, d) => newsletter.resend({ ...d, body }));
newsletterRoute('newsletterConfirm', 'newsletter/confirm', ['POST'], linkLimiter, (r, body, d) => newsletter.confirm({ ...d, body }));
newsletterRoute('newsletterGetPreferences', 'newsletter/preferences', ['GET'], linkLimiter, (r, body, d) => newsletter.getPreferences({ ...d, token: r.query.get('token') }));
newsletterRoute('newsletterSavePreferences', 'newsletter/preferences', ['POST'], linkLimiter, (r, body, d) => newsletter.savePreferences({ ...d, body }));
newsletterRoute('newsletterUnsubscribe', 'newsletter/unsubscribe', ['POST'], linkLimiter, (r, body, d) => newsletter.unsubscribe({ ...d, body }));
newsletterRoute('newsletterResubscribe', 'newsletter/resubscribe', ['POST'], linkLimiter, (r, body, d) => newsletter.resubscribe({ ...d, body }));

// ---- Membership and volunteering (www.naacus.org/membership, /dues-registration, /volunteer) ----
const formLimiter = createRateLimiter({ limit: 10, windowMs: 10 * 60 * 1000 });
const readLimiter = createRateLimiter({ limit: 120, windowMs: 10 * 60 * 1000 });
const membershipRoute = (name, route, methods, limiter, run) => app.http(name, {
  route,
  methods,
  authLevel: 'anonymous',
  handler: async (request, context) => {
    if (limiter && !limiter.allow(clientIp(request))) return reply({ status: 429, body: { code: 'too_many_requests' } });
    const d = getDeps();
    let body = {};
    if (request.method === 'POST') {
      const text = await request.text();
      if (text.length > 32 * 1024) return reply({ status: 413, body: { code: 'too_large' } });
      try {
        body = JSON.parse(text || '{}');
      } catch {
        return reply({ status: 400, body: { code: 'invalid_json' } });
      }
    }
    try {
      return reply(await run(request, body, {
        config: d.config,
        stripe: d.stripe,
        store: d.membershipStore,
        outreach: d.outreachStore,
        send: d.sendMembershipMail,
        testMode: isTestMode(d.config),
        now: new Date(),
        log: (m) => context.log(m),
      }));
    } catch (error) {
      context.error(`membership ${name} failed: ${error.message}`);
      return reply({ status: 503, body: { code: 'unavailable' } });
    }
  },
});
membershipRoute('membershipFees', 'membership/fees', ['GET'], readLimiter, (r, body, d) => members.getFees(d));
membershipRoute('membershipJoin', 'membership/join', ['POST'], formLimiter, (r, body, d) => members.join({ ...d, body }));
membershipRoute('membershipStatus', 'membership/members/{number}', ['GET'], readLimiter, (r, body, d) => members.getMemberStatus({
  ...d, number: r.params.number, sessionId: r.query.get('session'),
}));
membershipRoute('membershipDuesLink', 'membership/dues-link', ['POST'], formLimiter, (r, body, d) => members.sendDuesLink({ ...d, body }));
membershipRoute('membershipDues', 'membership/dues', ['GET'], readLimiter, (r, body, d) => members.getDues({ ...d, token: r.query.get('link') }));
membershipRoute('membershipPayDues', 'membership/dues', ['POST'], formLimiter, (r, body, d) => members.payDues({ ...d, body }));
membershipRoute('volunteerApply', 'volunteer/applications', ['POST'], formLimiter, (r, body, d) => members.applyToVolunteer({ ...d, body }));
// Hourly, from the GitHub job: refused without the shared key.
membershipRoute('membershipTasks', 'membership/tasks', ['POST'], null, (r, body, d) => {
  if (!d.config.membership.tasksKey) return { status: 503, body: { code: 'unavailable' } };
  if (!members.tasksKeyMatches(d.config.membership.tasksKey, r.headers.get('x-tasks-key'))) return { status: 401, body: { code: 'unauthorized' } };
  return members.runTasks(d).then(async (res) => {
    // Then the Outreach insights counts (one row per region); a failure is counted, never fatal.
    if (res.status !== 200) return res;
    const deps = getDeps();
    try {
      const insights = await refreshInsights({
        outreachStore: deps.outreachStore, tallies: deps.graph ? graphTallies(deps.graph, d.config) : null, now: d.now, log: d.log,
      });
      Object.assign(res.body, { insights });
    } catch (error) {
      d.log(`insights refresh failed: ${error.message}`);
      Object.assign(res.body, { insights: 0, errors: (res.body.errors || 0) + 1 });
    }
    // Outreach follow-ups: "Now open in your region" and the Monday digest to diocesan leaders.
    const sendMail = (message) => d.send('prepared', message);
    for (const [name, step] of [
      ['opening emails', () => sendOpenings({ outreachStore: deps.outreachStore, sendMail, siteUrl: d.config.siteUrl, now: d.now, log: d.log })],
      ['weekly digests', () => sendDigests({ outreachStore: deps.outreachStore, membershipStore: d.store, sendMail, now: d.now, log: d.log })],
    ]) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const out = await step();
        res.body.errors = (res.body.errors || 0) + out.errors;
        Object.entries(out).forEach(([k, v]) => { if (k !== 'errors') res.body[k] = v; });
      } catch (error) {
        d.log(`${name} failed: ${error.message}`);
        res.body.errors = (res.body.errors || 0) + 1;
      }
    }
    return res;
  });
});

// ---- Outreach by region: where each program is open, and "Notify me" ----
app.http('outreachStatus', {
  route: 'outreach',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    if (!readLimiter.allow(clientIp(request))) return reply({ status: 429, body: { error: 'too_many_requests' } });
    const res = await outreach.getOutreach({ store: getDeps().outreachStore, log: (m) => context.log(m) });
    // Public and the same for everyone: browsers may keep it a minute.
    return { status: res.status, headers: { ...JSON_HEADERS, 'Cache-Control': 'public, max-age=60' }, jsonBody: res.body };
  },
});

app.http('outreachNotify', {
  route: 'outreach/notify',
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    if (!formLimiter.allow(clientIp(request))) return reply({ status: 429, body: { error: 'too_many_requests' } });
    const text = await request.text();
    if (text.length > 8 * 1024) return reply({ status: 413, body: { error: 'too_large' } });
    let body;
    try {
      body = JSON.parse(text || '{}');
    } catch {
      return reply({ status: 400, body: { error: 'invalid_json' } });
    }
    try {
      return reply(await outreach.notifyMe({ store: getDeps().outreachStore, body, log: (m) => context.log(m) }));
    } catch (error) {
      context.error(`outreach notify failed: ${error.message}`);
      return reply({ status: 503, body: { error: 'unavailable' } });
    }
  },
});
