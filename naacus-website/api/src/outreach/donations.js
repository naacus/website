'use strict';

// Gifts from the Donate page's Stripe Buy Buttons. The page gives each button a reference
// (client-reference-id): "donation", or "donation-PA" with the state the donor chose (OUT = outside
// the U.S.). Stripe's signed notice is the only thing that records a gift; the amount comes from
// Stripe. Only the payment reference, initiative, amount, state and region are kept: no names.

const { DEFAULT_REGIONS, regionFor, cleanState } = require('./core');
const { loadOutreach } = require('./handlers');

const REF_RE = /^donation(?:-([A-Z]{2}|OUT))?$/;
const REGION_CHOICES = Object.keys(DEFAULT_REGIONS);

const isDonation = (object) => typeof object?.client_reference_id === 'string' && REF_RE.test(object.client_reference_id);
const paymentOf = (object) => (typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id) || object.id;

/** The donor's state and region from the reference: OUT = None; an unknown state = no region. */
async function placeOf(ref, outreachStore, now, log) {
  const code = ref.match(REF_RE)[1] || '';
  if (code === 'OUT') return { state: 'OUT', region: 'None' };
  const state = cleanState(code);
  if (!state) return { state: '', region: '' };
  const { regions } = await loadOutreach(outreachStore, now.getTime(), log);
  const region = regionFor({ state }, regions);
  if (region && REGION_CHOICES.includes(region)) return { state, region };
  return { state, region: region ? '' : 'None' };
}

/** checkout.session.completed / async_payment_succeeded for a donation. Safe to repeat. */
async function recordDonation({ stripe, outreachStore, session, now = new Date(), log = () => {} }) {
  if (session.payment_status !== 'paid') return { handled: false, reason: 'not paid yet' };
  if (!outreachStore?.addDonation) return { handled: false, reason: 'no store' };
  const { state, region } = await placeOf(session.client_reference_id, outreachStore, now, log);
  let initiative = '';
  try {
    const items = await stripe.checkout.sessions.listLineItems(session.id, { limit: 1 });
    initiative = String(items?.data?.[0]?.description || '').slice(0, 120);
  } catch (error) {
    log(`donation ${session.id}: initiative not read: ${error.message}`);
  }
  const saved = await outreachStore.addDonation({
    payment: paymentOf(session),
    initiative,
    amount: (Number(session.amount_total) || 0) / 100,
    state,
    region,
    givenOn: new Date((session.created || now.getTime() / 1000) * 1000).toISOString(),
    test: session.livemode === false,
  });
  // No Donations list yet: a 500 makes Stripe send the notice again once it exists.
  if (!saved) throw new Error('Donations list missing');
  return { handled: true };
}

/** charge.refunded: marks the gift; false when the payment isn't a recorded gift. */
async function refundDonation({ outreachStore, charge }) {
  if (!outreachStore?.refundDonation) return false;
  const payment = paymentOf(charge);
  return outreachStore.refundDonation(payment, (Number(charge.amount_refunded) || 0) / 100);
}

module.exports = { isDonation, recordDonation, refundDonation, REF_RE };
