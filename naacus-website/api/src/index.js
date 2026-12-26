'use strict';

// Azure Functions entry point (Node programming model v4), deployed with the Static Web App.
// Routes are served under /api by Static Web Apps.

const { app } = require('@azure/functions');
const { loadConfig } = require('./config');
const { createGraphClient } = require('./graph');
const { createSharePointStore } = require('./store/sharepoint');
const { createMailer } = require('./email');
const { getCatalog } = require('./handlers/catalog');
const { createOrder } = require('./handlers/createOrder');
const { handleWebhook } = require('./handlers/webhook');
const { getOrderStatus } = require('./handlers/orderStatus');
const { cancelOrder } = require('./handlers/cancelOrder');
const { checkinUrl } = require('./checkin');
const { createRateLimiter } = require('./rateLimit');

let deps = null;

// Built on first use, so a missing setting never stops the app from starting.
function getDeps() {
  if (deps) return deps;
  const config = loadConfig();
  const Stripe = require('stripe');
  const stripe = config.stripe.secretKey ? new Stripe(config.stripe.secretKey) : null;
  const graphReady = config.graph.tenantId && config.graph.clientId && config.graph.clientSecret;
  const graph = graphReady ? createGraphClient(config.graph) : null;
  deps = {
    config,
    stripe,
    store: graph ? createSharePointStore(graph, config.graph) : null,
    sendConfirmation: graph && config.mail.from ? createMailer(graph, config.mail, { checkinUrl: (number) => checkinUrl(config, number) }) : async () => { throw new Error('mail not configured'); },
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
    }));
  },
});
