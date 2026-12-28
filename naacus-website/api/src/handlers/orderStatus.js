'use strict';

const { isRegistrationNumber } = require('../registrationNumber');
const { markPaidFromSession, chargeTime, inLanguage } = require('./payment');
const { checkinUrl } = require('../checkin');

const SESSION_RE = /^cs_[A-Za-z0-9_]{10,200}$/;

/**
 * GET /api/registration/orders/{number}?session=cs_...: what the confirmation page shows.
 * Answers only with the Checkout session id Stripe gave the payer, so nobody can look up
 * someone else's order by guessing a registration number.
 */
async function getOrderStatus({ config, stripe, store, sendConfirmation, number, sessionId, now = new Date(), log = () => {} }) {
  if (!isRegistrationNumber(number) || !SESSION_RE.test(sessionId || '')) return { status: 404, body: { code: 'not_found' } };
  let order = await store.getOrder(number);
  if (!order || order.stripeSessionId !== sessionId) return { status: 404, body: { code: 'not_found' } };

  // The webhook can lag a few seconds behind the payer: ask Stripe directly while pending.
  if (order.status === 'pending') {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      // The charge's own time, so a payment made just before midnight at month end counts in its month.
      const paidAt = session.payment_status === 'paid' ? await chargeTime(stripe, session) : null;
      const result = await markPaidFromSession({ config, store, sendConfirmation, session, now, paidAt, log });
      if (result.handled) order = await store.getOrder(number);
    } catch (error) {
      log(`status check for ${number} failed: ${error.message}`);
    }
  }

  const [attendees, rawChoices, rawItems] = await Promise.all([
    store.getAttendees(number), store.getSessionChoices(number), store.getItemOrders(number),
  ]);
  const { choices, items } = await inLanguage(store, order.language, rawChoices, rawItems, now);
  const live = (row) => row.status !== 'cancelled' && row.status !== 'refunded';
  return {
    status: 200,
    body: {
      number: order.number,
      status: order.status,
      email: order.payerEmail,
      language: order.language,
      pass: order.pass,
      // The check-in code's link, only once the registration is paid.
      checkinUrl: order.status === 'paid' ? checkinUrl(config, order.number) : null,
      days: order.pass === 'day' && order.days ? String(order.days).split(',').filter(Boolean) : [],
      ticketCount: order.ticketCount,
      currency: order.currency,
      amountCents: order.amountPaidCents ?? order.totalCents,
      attendees: attendees.map((a) => ({
        firstName: a.firstName,
        lastName: a.lastName,
        type: a.type,
        sessions: choices.filter((c) => c.position === a.position && live(c))
          .map((c) => ({ id: c.sessionId, title: c.sessionTitle, day: c.day, start: c.start, room: c.room, waiting: c.status === 'waiting' })),
      })),
      items: items.filter(live).map((i) => ({ id: i.itemId, title: i.label, option: i.option, quantity: i.quantity })),
    },
  };
}

module.exports = { getOrderStatus };
