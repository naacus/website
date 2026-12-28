'use strict';

// Writes the accounting columns (Registration fees, Items, Ticket price, Line total...) on paid and
// refunded orders, for orders from before they existed or a write that failed. Safe to run more than once. Needs the same settings as the website:
// the Graph app and the SHAREPOINT_* list ids, set in this terminal, and STRIPE_SECRET_KEY to
// recover what was paid on orders refunded before their payment was recorded.
//
//   node scripts/backfill-accounting.js            (all paid orders)
//   node scripts/backfill-accounting.js --dry-run  (counts them, writes nothing)

const { loadConfig } = require('../src/config');
const { createGraphClient } = require('../src/graph');
const { createSharePointStore } = require('../src/store/sharepoint');
const { recordAccounting } = require('../src/accounting');

const intentOf = (value) => (typeof value === 'string' ? value : value?.id) || null;

/**
 * Orders refunded before their payment was recorded (older versions) have no amount paid or
 * payment time: read them from Stripe's charge, so their Amount paid and Month paid are right.
 */
async function recoverPayment(store, stripe, number, log) {
  const order = await store.getOrder(number);
  if (!order || (order.paidAt && order.amountPaidCents != null)) return;
  if (!stripe) {
    log(`${number}: amount paid or payment time missing; set STRIPE_SECRET_KEY to recover them`);
    return;
  }
  try {
    let intentId = order.stripePaymentIntentId;
    if (!intentId && order.stripeSessionId) intentId = intentOf((await stripe.checkout.sessions.retrieve(order.stripeSessionId)).payment_intent);
    if (!intentId) return;
    const intent = await stripe.paymentIntents.retrieve(intentId, { expand: ['latest_charge'] });
    const charge = typeof intent.latest_charge === 'object' ? intent.latest_charge : null;
    const amount = charge?.amount ?? intent.amount_received;
    const created = charge?.created ?? intent.created;
    await store.changeOrder(number, (o) => (o.paidAt && o.amountPaidCents != null ? null : {
      ...(o.amountPaidCents == null && Number.isInteger(amount) ? { amountPaidCents: amount } : {}),
      ...(!o.paidAt && created ? { paidAt: new Date(created * 1000).toISOString() } : {}),
      ...(!o.stripePaymentIntentId ? { stripePaymentIntentId: intentId } : {}),
    }));
  } catch (error) {
    log(`${number}: payment not read from Stripe: ${error.message}`);
  }
}

async function backfill(store, { dryRun = false, log = console.log, stripe = null } = {}) {
  const numbers = [...await store.listAccountingOrderNumbers()];
  log(`${numbers.length} paid or refunded orders`);
  if (dryRun) return { done: 0, failed: 0, total: numbers.length };
  let done = 0;
  let failed = 0;
  for (const number of numbers) {
    // eslint-disable-next-line no-await-in-loop
    await recoverPayment(store, stripe, number, log);
    // eslint-disable-next-line no-await-in-loop
    if (await recordAccounting(store, number, log)) done += 1; else failed += 1;
  }
  log(`Written: ${done}. Not written: ${failed}.`);
  return { done, failed, total: numbers.length };
}

async function main() {
  const config = loadConfig();
  const g = config.graph;
  const needed = {
    GRAPH_TENANT_ID: g.tenantId, GRAPH_CLIENT_ID: g.clientId, GRAPH_CLIENT_SECRET: g.clientSecret,
    SHAREPOINT_SITE_ID: g.siteId, SHAREPOINT_ORDERS_LIST_ID: g.ordersListId,
    SHAREPOINT_ATTENDEES_LIST_ID: g.attendeesListId, SHAREPOINT_ITEM_ORDERS_LIST_ID: g.itemOrdersListId,
  };
  const missing = Object.keys(needed).filter((name) => !needed[name]);
  if (missing.length) {
    console.error(`Set ${missing.join(', ')} first (see docs/registration/setup.md).`);
    process.exit(2);
  }
  const store = createSharePointStore(createGraphClient(g), g);
  // eslint-disable-next-line global-require
  const stripe = config.stripe?.secretKey ? new (require('stripe'))(config.stripe.secretKey) : null;
  const { failed } = await backfill(store, { dryRun: process.argv.includes('--dry-run'), stripe });
  if (failed) process.exit(1);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Stopped: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { backfill, recoverPayment };
