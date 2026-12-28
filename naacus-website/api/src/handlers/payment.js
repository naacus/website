'use strict';

// Marking an order paid, shared by the webhook, the status check and the stale-order sweep.
// Only ever called with a Checkout session the server itself read from Stripe (signed event or
// API call).

const { loadEventData } = require('../eventData');
const { itemsToHandOut } = require('../checkin');
const { recordAccounting } = require('../accounting');

// The email claim: while the email is being sent, ConfirmationSentAt holds the claim time moved
// back 100 years (a date before 2000). Once sent it holds the real time. A claim older than ten
// minutes belongs to a call that stopped (timeout, restart): another call may take it over.
const CLAIM_SHIFT_YEARS = 100;
const CLAIM_LIFETIME_MS = 10 * 60 * 1000;
const claimValue = (now) => {
  const d = new Date(now);
  d.setUTCFullYear(d.getUTCFullYear() - CLAIM_SHIFT_YEARS);
  return d.toISOString();
};
function claimState(value, now) {
  if (!value) return 'free';
  const d = new Date(value);
  if (Number.isNaN(d.getTime()) || d.getUTCFullYear() >= 2000) return 'sent';
  d.setUTCFullYear(d.getUTCFullYear() + CLAIM_SHIFT_YEARS);
  return now.getTime() - d.getTime() > CLAIM_LIFETIME_MS ? 'free' : 'claimed';
}

/** Session and item names in the payer's language, from the committee's lists when they still exist. */
async function inLanguage(store, language, choices, items, now) {
  if (language !== 'fr') return { choices, items };
  let event = null;
  try {
    event = await loadEventData(store, { now: now.getTime() });
  } catch {
    return { choices, items };
  }
  return {
    choices: choices.map((c) => {
      const s = event.sessions.find((x) => x.id === c.sessionId);
      return s?.title?.fr ? { ...c, sessionTitle: s.title.fr } : c;
    }),
    items: items.map((i) => {
      const it = event.items.find((x) => x.id === i.itemId);
      return it?.title?.fr ? { ...i, label: i.option ? `${it.title.fr} · ${i.option}` : it.title.fr } : i;
    }),
  };
}

const CHARGE_TIME_TIMEOUT_MS = 3000;

/** When Stripe took the payment (its charge), or null when that can't be read in time. */
async function chargeTime(stripe, session) {
  const id = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  if (!id || !stripe?.paymentIntents) return null;
  try {
    // Quick or not at all: the caller then uses its own time, and the payment is never held up.
    const intent = await stripe.paymentIntents.retrieve(id, { expand: ['latest_charge'] }, { timeout: CHARGE_TIME_TIMEOUT_MS, maxNetworkRetries: 0 });
    const created = intent?.latest_charge?.created;
    return created ? new Date(created * 1000) : null;
  } catch {
    return null;
  }
}

// paidAt: when Stripe took the payment (the webhook event's time), so a late pickup after midnight
// still counts in the right month; now when not known.
async function markPaidFromSession({ config, store, sendConfirmation, session, now = new Date(), paidAt = null, log = () => {} }) {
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

  // Paid only if still unpaid when written: a refund that lands first is final.
  const { order: current } = await store.changeOrder(number, (o) => (o.status === 'paid' || o.status === 'refunded' ? null : {
    status: 'paid',
    paidAt: (paidAt || now).toISOString(),
    amountPaidCents: session.amount_total || 0,
    stripeSessionId: session.id,
    stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id,
  }));
  if (current.status !== 'paid') return { handled: true, number };

  // Held seats and items become the payer's; waiting-list places stay on the waiting list.
  // Both steps only move rows that are still held, so a repeated event changes nothing.
  await store.setSessionChoiceStatus(number, ['held'], 'confirmed');
  await store.setItemOrderStatus(number, ['held'], 'paid');
  // For the check-in desk; never blocks the payment (the column may not exist yet).
  try {
    const text = itemsToHandOut(await store.getItemOrders(number));
    if (text) await store.setItemsToHandOut(number, text);
  } catch (error) {
    log(`items to hand out not written for ${number}: ${error.message}`);
  }

  // The webhook and the confirmation page can get here at the same moment, and each event may
  // arrive twice: only the call that claims the order sends the email.
  const claim = await store.changeOrder(number, (o) => (o.status === 'paid' && claimState(o.confirmationSentAt, now) === 'free'
    ? { confirmationSentAt: claimValue(now) } : null));
  if (claim.changed) {
    try {
      const [attendees, choices, items] = await Promise.all([
        store.getAttendees(number), store.getSessionChoices(number), store.getItemOrders(number),
      ]);
      const named = await inLanguage(store, current.language, choices, items, now);
      await sendConfirmation(claim.order, attendees, { siteUrl: config.siteUrl, ...named });
    } catch (error) {
      // Give the claim back so the next attempt (Stripe's retry) sends it. The payment itself is
      // done, so its accounting is written now all the same.
      await store.changeOrder(number, () => ({ confirmationSentAt: null })).catch(() => {});
      await recordAccounting(store, number, log);
      throw error;
    }
    await store.changeOrder(number, () => ({ confirmationSentAt: new Date().toISOString() }));
  }
  // For the committee's accounts, after the email so it never delays it; never blocks the payment.
  // A step that fails is written again by the next event for the order or by the backfill script.
  await recordAccounting(store, number, log);
  return { handled: true, number };
}

module.exports = { markPaidFromSession, chargeTime, inLanguage, claimState, claimValue };
