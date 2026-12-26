'use strict';

// Marking an order paid, shared by the webhook and the status check. Only ever called with a
// Checkout session the server itself read from Stripe (signed event or API call).

async function markPaidFromSession({ config, store, sendConfirmation, session, now = new Date(), log = () => {} }) {
  const number = session.metadata?.registrationNumber || session.client_reference_id;
  if (!number) return { handled: false, reason: 'no registration number' };
  const order = await store.getOrder(number);
  if (!order) return { handled: false, reason: 'order not found' };
  if (order.stripeSessionId && order.stripeSessionId !== session.id) {
    log(`session mismatch for ${number}`);
    return { handled: false, reason: 'session mismatch' };
  }
  // A free order (free tickets, or a 100% promo code) completes with no_payment_required.
  const settled = session.payment_status === 'paid'
    || (session.payment_status === 'no_payment_required' && session.status === 'complete');
  if (!settled) return { handled: false, reason: 'not paid yet' };

  let current = order;
  if (order.status !== 'paid' && order.status !== 'refunded') {
    const patch = {
      status: 'paid',
      paidAt: now.toISOString(),
      amountPaidCents: session.amount_total || 0,
      stripeSessionId: session.id,
      stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id,
    };
    await store.updateOrder(number, patch);
    current = { ...order, ...patch };
  }

  if (current.status === 'paid') {
    // Held seats and items become the payer's; waiting-list places stay on the waiting list.
    // Both steps only move rows that are still held, so a repeated event changes nothing.
    await store.setSessionChoiceStatus(number, ['held'], 'confirmed');
    await store.setItemOrderStatus(number, ['held'], 'paid');
  }

  // The webhook and the confirmation page can get here at the same moment, and each event may
  // arrive twice: only the call that claims the order sends the email.
  if (!current.confirmationSentAt && current.status === 'paid' && await store.claimConfirmation(number, new Date().toISOString())) {
    try {
      const [attendees, choices, items] = await Promise.all([
        store.getAttendees(number), store.getSessionChoices(number), store.getItemOrders(number),
      ]);
      await sendConfirmation(current, attendees, { siteUrl: config.siteUrl, choices, items });
    } catch (error) {
      // Give the claim back so the next attempt (Stripe's retry) sends it.
      await store.releaseConfirmation(number).catch(() => {});
      throw error;
    }
  }
  return { handled: true, number };
}

module.exports = { markPaidFromSession };
