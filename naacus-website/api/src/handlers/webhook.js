'use strict';

const { markPaidFromSession } = require('./payment');
const { releaseOrder } = require('./createOrder');
const { recordAccounting } = require('../accounting');
const { isDonation, recordDonation, refundDonation, REF_RE } = require('../outreach/donations');

/**
 * POST /api/registration/stripe-webhook: the only place an order becomes paid, expired or
 * refunded. Stripe signs each event; an unsigned or altered request is refused.
 */
// An unpaid order that ended: also accepts orders already released, so a retry after a failed
// step finishes the job.
const ENDED = ['pending', 'expired', 'cancelled'];
async function endUnpaid(store, object, status) {
  const number = object.metadata?.registrationNumber || object.client_reference_id;
  const order = number ? await store.getOrder(number) : null;
  if (order && ENDED.includes(order.status)) await releaseOrder(store, number, order.status === 'pending' ? status : order.status);
}

async function handleWebhook({
  config, stripe, store, sendConfirmation, rawBody, signature, now = new Date(), log = () => {}, onMembershipPaid = null,
  outreachStore = null,
}) {
  if (!config.stripe.webhookSecret) return { status: 503, body: { code: 'unavailable' } };
  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature || '', config.stripe.webhookSecret);
  } catch (error) {
    log(`webhook signature refused: ${error.message}`);
    return { status: 400, body: { code: 'bad_signature' } };
  }

  const object = event.data?.object || {};
  // Gifts through the Donate page's payment links: recorded in Donations only.
  const donationLinks = config.stripe.donationLinks || [];
  if (isDonation(object, donationLinks)) {
    if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      return { status: 200, body: { received: true } };
    }
    try {
      await recordDonation({ stripe, outreachStore, session: object, paidAt: event.created ? new Date(event.created * 1000) : null, now });
    } catch (error) {
      log(`webhook donation ${event.type} failed: ${error.message}`);
      return { status: 500, body: { code: 'retry' } };
    }
    return { status: 200, body: { received: true } };
  }
  // Membership sessions share the Stripe account and this address; they never touch orders.
  if (object.metadata?.kind === 'membership') {
    if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      return { status: 200, body: { received: true } };
    }
    if (!onMembershipPaid) return { status: 500, body: { code: 'retry' } };
    try {
      await onMembershipPaid(object);
    } catch (error) {
      log(`webhook membership ${event.type} failed: ${error.message}`);
      return { status: 500, body: { code: 'retry' } };
    }
    return { status: 200, body: { received: true } };
  }
  // A Donate-page reference on a payment that isn't a recorded gift (gifts not switched on yet, or
  // another link): never a registration order, so it isn't looked up as one.
  if (REF_RE.test(object.client_reference_id || '') && !object.metadata?.registrationNumber) {
    return { status: 200, body: { received: true } };
  }
  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await markPaidFromSession({ config, store, sendConfirmation, session: object, now, paidAt: event.created ? new Date(event.created * 1000) : null, log });
        break;
      case 'checkout.session.expired':
        await endUnpaid(store, object, 'expired');
        break;
      // A delayed payment (US bank account) that fails: the session is complete, so it never expires.
      case 'checkout.session.async_payment_failed':
        await endUnpaid(store, object, 'cancelled');
        break;
      case 'charge.refunded': {
        // A gift from the Donate page is found from its Checkout Session first, so its refund
        // never depends on the registration lists (and orders never on the Donations list).
        if (await refundDonation({ stripe, outreachStore, charge: object, links: donationLinks })) break;
        const paymentIntent = typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id;
        let order = paymentIntent ? await store.findOrderByPaymentIntent(paymentIntent) : null;
        if (!order && paymentIntent) {
          // The refund can come before the payment was recorded: find the order from the
          // registration number Stripe keeps on the payment. Unknown orders are retried.
          const intent = await stripe.paymentIntents.retrieve(paymentIntent);
          const number = intent?.metadata?.registrationNumber;
          if (number) {
            order = await store.getOrder(number);
            if (!order) throw new Error(`refund for unknown order ${number}`);
          }
        }
        if (order) {
          // Refund events can arrive out of order: keep the largest total, and a full refund is final.
          await store.changeOrder(order.number, (o) => {
            const refundedCents = Math.max(Number(o.refundedCents) || 0, Number(object.amount_refunded) || 0);
            const status = object.refunded ? 'refunded' : o.status;
            // A refund can land before the payment was recorded: the charge (signed by Stripe) gives
            // what was paid and when, so the accounts don't show the whole price as a discount.
            const paid = o.paidAt ? {} : {
              ...(Number.isInteger(object.amount) ? { amountPaidCents: object.amount } : {}),
              ...(object.created ? { paidAt: new Date(object.created * 1000).toISOString() } : {}),
            };
            if (refundedCents === Number(o.refundedCents) && status === o.status && !Object.keys(paid).length) return null;
            return { refundedCents, status, ...paid };
          });
          // A full refund gives the seats back; a partial refund changes nothing else.
          if (object.refunded) {
            await store.setSessionChoiceStatus(order.number, ['held', 'confirmed', 'waiting'], 'cancelled');
            await store.setItemOrderStatus(order.number, ['held', 'paid'], 'refunded');
          }
          await recordAccounting(store, order.number, log);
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
