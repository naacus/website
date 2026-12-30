'use strict';

// Gifts from the Donate page's Stripe Buy Buttons. The page gives each button a reference
// (client-reference-id): "donation", or "donation-PA" with the state the donor chose (OUT = outside
// the U.S.). Stripe's signed notice is the only thing that records a gift; the amount comes from
// Stripe. Only the payment reference, initiative, amount, state and region are kept: no names.

const { regionFor, cleanState, regionsFrom } = require('./core');

const REF_RE = /^donation(?:-([A-Z]{2}|OUT))?$/;

/**
 * A gift = a payment through one of the Donate page's payment links (checked on Stripe's side:
 * the payer can't change it). The reference the payer could edit only gives the optional state;
 * a missing or altered one records the gift without a state.
 */
const isDonation = (object, links = []) => typeof object?.payment_link === 'string' && links.includes(object.payment_link);
const refOf = (object) => (typeof object?.client_reference_id === 'string' && REF_RE.test(object.client_reference_id) ? object.client_reference_id : 'donation');
const paymentOf = (object) => (typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id) || object.id;

/**
 * The donor's state and region from the reference: OUT = None; an unknown state = no region.
 * The Regions list is read strictly (no fallback to the default regions), so a failed read makes
 * the webhook fail and Stripe retry, rather than saving the gift under the wrong region.
 */
async function placeOf(ref, outreachStore) {
  const code = ref.match(REF_RE)[1] || '';
  if (code === 'OUT') return { state: 'OUT', region: 'None' };
  const state = cleanState(code);
  if (!state) return { state: '', region: '' };
  const raw = await outreachStore.readConfig();
  const region = regionFor({ state }, regionsFrom(raw.regions));
  return { state, region: region || 'None' };
}

/** checkout.session.completed / async_payment_succeeded for a donation. Safe to repeat. */
async function recordDonation({ stripe, outreachStore, session, paidAt = null, now = new Date() }) {
  if (session.payment_status !== 'paid') return { handled: false, reason: 'not paid yet' };
  // Every failure below throws: the webhook answers 500 and Stripe sends the notice again,
  // since a saved row is never rewritten.
  if (!outreachStore?.addDonation) throw new Error('Donations store not available');
  const { state, region } = await placeOf(refOf(session), outreachStore);
  const items = await stripe.checkout.sessions.listLineItems(session.id, { limit: 1 });
  const initiative = String(items?.data?.[0]?.description || '').slice(0, 120);
  const saved = await outreachStore.addDonation({
    payment: paymentOf(session),
    initiative,
    amount: (Number(session.amount_total) || 0) / 100,
    state,
    region,
    // When Stripe reported the payment (the signed event's time), not when checkout was opened.
    givenOn: (paidAt || now).toISOString(),
    test: session.livemode === false,
  });
  // No Donations list yet: a 500 makes Stripe send the notice again once it exists.
  if (!saved) throw new Error('Donations list missing');
  return { handled: true };
}

/**
 * charge.refunded. The Checkout Session behind the payment says whether it may be a gift: through a
 * current Donate link, or carrying a Donate reference (an older link since replaced). A recorded gift
 * gets the refund whatever its link; a gift through a current link with no row yet (refund first, or
 * a gift from before recording was switched on) is first recorded from that session. Anything else
 * returns false, and registration orders go on as before. Off (no links set) = always false.
 */
async function refundDonation({ stripe, outreachStore, charge, links = [] }) {
  const paymentIntent = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
  if (!paymentIntent || !links.length) return false;
  const sessions = await stripe.checkout.sessions.list({ payment_intent: paymentIntent, limit: 1 });
  const session = sessions?.data?.[0];
  const current = Boolean(session) && isDonation(session, links);
  if (!session || (!current && !REF_RE.test(session.client_reference_id || ''))) return false;
  if (!outreachStore?.refundDonation) throw new Error('Donations store not available');
  const refunded = (Number(charge.amount_refunded) || 0) / 100;
  const payment = paymentOf(charge);
  const done = await outreachStore.refundDonation(payment, refunded);
  // No Donations list: retry later (a gift's refund must not be lost); registration refunds never get here.
  if (done === null) throw new Error('Donations list missing');
  if (done) return true;
  if (!current) return false;
  await recordDonation({
    stripe, outreachStore, session, paidAt: charge.created ? new Date(charge.created * 1000) : null,
  });
  if (!(await outreachStore.refundDonation(payment, refunded))) throw new Error(`gift ${paymentIntent} not saved`);
  return true;
}

module.exports = { isDonation, recordDonation, refundDonation, REF_RE };
