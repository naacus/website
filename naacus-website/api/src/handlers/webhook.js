'use strict';

const { markPaidFromSession } = require('./payment');
const { releaseOrder } = require('./createOrder');

/**
 * POST /api/registration/stripe-webhook: the only place an order becomes paid, expired or
 * refunded. Stripe signs each event; an unsigned or altered request is refused.
 */
async function handleWebhook({ config, stripe, store, sendConfirmation, rawBody, signature, now = new Date(), log = () => {} }) {
  if (!config.stripe.webhookSecret) return { status: 503, body: { code: 'unavailable' } };
  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature || '', config.stripe.webhookSecret);
  } catch (error) {
    log(`webhook signature refused: ${error.message}`);
    return { status: 400, body: { code: 'bad_signature' } };
  }

  const object = event.data?.object || {};
  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await markPaidFromSession({ config, store, sendConfirmation, session: object, now, log });
        break;
      case 'checkout.session.expired': {
        const number = object.metadata?.registrationNumber || object.client_reference_id;
        const order = number ? await store.getOrder(number) : null;
        if (order && order.status === 'pending') await releaseOrder(store, number, 'expired');
        break;
      }
      case 'charge.refunded': {
        const paymentIntent = typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id;
        const order = paymentIntent ? await store.findOrderByPaymentIntent(paymentIntent) : null;
        if (order) {
          await store.updateOrder(order.number, {
            refundedCents: object.amount_refunded,
            ...(object.refunded ? { status: 'refunded' } : {}),
          });
          // A full refund gives the seats back; a partial refund changes nothing else.
          if (object.refunded) {
            await store.setSessionChoiceStatus(order.number, ['confirmed', 'waiting'], 'cancelled');
            await store.setItemOrderStatus(order.number, ['paid'], 'refunded');
          }
        }
        break;
      }
      default:
        break;
    }
  } catch (error) {
    // A 500 makes Stripe send the event again later; every step above is safe to repeat.
    log(`webhook ${event.type} failed: ${error.message}`);
    return { status: 500, body: { code: 'retry' } };
  }
  return { status: 200, body: { received: true } };
}

module.exports = { handleWebhook };
