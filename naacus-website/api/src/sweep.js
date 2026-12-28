'use strict';

// Holds that nothing else will release: an order whose clean-up failed, or whose Checkout
// session id was never saved, has no Stripe event coming. Static Web Apps has no timers, so
// the order and catalog requests run this check, at most once every few minutes.

const { releaseOrder } = require('./handlers/createOrder');
const { markPaidFromSession } = require('./handlers/payment');

const STALE_MINUTES = 45; // Checkout sessions expire after 35 minutes.
const EVERY_MS = 5 * 60 * 1000;
const lastRun = new WeakMap();

/** When Stripe took the payment (its charge), or null when that can't be read. */
async function chargeTime(stripe, session) {
  const id = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  if (!id) return null;
  try {
    const intent = await stripe.paymentIntents.retrieve(id, { expand: ['latest_charge'] });
    const created = intent?.latest_charge?.created;
    return created ? new Date(created * 1000) : null;
  } catch {
    return null;
  }
}

async function sweepStaleOrders({ config, stripe, store, sendConfirmation, now = new Date(), log = () => {}, force = false }) {
  if (!store?.findStalePending) return 0;
  const last = lastRun.get(store) || 0;
  if (!force && now.getTime() - last < EVERY_MS) return 0;
  lastRun.set(store, now.getTime());
  const stale = await store.findStalePending(new Date(now.getTime() - STALE_MINUTES * 60 * 1000).toISOString());
  let released = 0;
  for (const order of stale) {
    try {
      if (!order.stripeSessionId) {
        // eslint-disable-next-line no-await-in-loop
        await releaseOrder(store, order.number, 'cancelled');
        released += 1;
        continue;
      }
      // Ask Stripe before releasing: a session that was paid is confirmed instead.
      // eslint-disable-next-line no-await-in-loop
      const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
      if (session.status === 'complete') {
        // eslint-disable-next-line no-await-in-loop
        await markPaidFromSession({ config, store, sendConfirmation, session, now, paidAt: await chargeTime(stripe, session), log });
      } else {
        // eslint-disable-next-line no-await-in-loop
        if (session.status === 'open') await stripe.checkout.sessions.expire(order.stripeSessionId);
        // eslint-disable-next-line no-await-in-loop
        await releaseOrder(store, order.number, 'expired');
        released += 1;
      }
    } catch (error) {
      log(`stale order ${order.number} not released yet: ${error.message}`);
    }
  }
  return released;
}

module.exports = { sweepStaleOrders, STALE_MINUTES };
