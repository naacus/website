'use strict';

const { isRegistrationNumber } = require('../registrationNumber');
const { releaseOrder } = require('./createOrder');

const SESSION_RE = /^cs_[A-Za-z0-9_]{10,200}$/;

/**
 * POST /api/registration/orders/{number}/cancel with { session }: the payer pressed "Back" at
 * Stripe. Closes their Checkout session and gives their places and items back at once, instead
 * of 35 minutes later. Only the browser that opened the session knows its id.
 */
async function cancelOrder({ stripe, store, number, sessionId, log = () => {} }) {
  if (!isRegistrationNumber(number) || !SESSION_RE.test(sessionId || '')) return { status: 404, body: { code: 'not_found' } };
  const order = await store.getOrder(number);
  if (!order || order.stripeSessionId !== sessionId) return { status: 404, body: { code: 'not_found' } };
  if (order.status !== 'pending') return { status: 200, body: { status: order.status } };

  try {
    await stripe.checkout.sessions.expire(sessionId);
  } catch (error) {
    // A session that was paid (or is being paid) in the meantime cannot be closed: keep the order.
    log(`could not close checkout for ${number}: ${error.message}`);
    return { status: 409, body: { code: 'not_cancelled' } };
  }
  await releaseOrder(store, number, 'cancelled');
  return { status: 200, body: { status: 'cancelled' } };
}

module.exports = { cancelOrder };
