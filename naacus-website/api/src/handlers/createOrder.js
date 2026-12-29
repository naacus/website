'use strict';

const { registrationWindow, offeredPasses, priceFor } = require('../catalog');
const { communityText } = require('../communities');
const { missingSettings } = require('../config');
const { loadEventData } = require('../eventData');
const { validateOrder } = require('../validation');
const { validateExtras } = require('../extras');
const { newRegistrationNumber } = require('../registrationNumber');
const { checkoutLine, ticketProduct, itemProduct } = require('../stripeProducts');

const TYPE_NAMES = {
  adult: 'Adult',
  senior: 'Senior',
  young_adult: 'Young adult',
  youth: 'Youth',
  child: 'Child',
  infant: 'Infant',
  clergy: 'Religious and seminarians',
};
// Unpaid orders hold seats and items for at most this long (Stripe's minimum is 30 minutes).
const CHECKOUT_MINUTES = 35;

/**
 * POST /api/registration/orders: checks the order against the committee's SharePoint lists,
 * prices it by today's date, saves it as pending (holding session seats and items) and opens a
 * Stripe Checkout session. The browser never sends an amount.
 */
async function createOrder({
  config, stripe, store, sendConfirmation, body, outreachStore = null, now = new Date(), log = () => {},
}) {
  if (missingSettings(config).length) return { status: 503, body: { code: 'unavailable' } };
  // Free any places left behind by orders that never finished (at most every few minutes).
  // Required here, not at the top: sweep.js requires this file.
  await require('../sweep').sweepStaleOrders({ config, stripe, store, sendConfirmation, now, log })
    .catch((error) => log(`stale-order sweep failed: ${error.message}`));

  let event;
  try {
    event = await loadEventData(store, { now: now.getTime() });
  } catch (error) {
    log(`SharePoint lists could not be read: ${error.message}`);
    return { status: 503, body: { code: 'unavailable' } };
  }
  const { state, window } = registrationWindow(event, now);
  if (state !== 'open') return { status: 409, body: { code: state === 'closed' ? 'closed' : 'not_open' } };
  // The committee's outreach switch (Program availability) can also close registration everywhere.
  // Required here, not at the top, like sweep.js.
  if (!(await require('../outreach/handlers').openSomewhere({ store: outreachStore, program: 'registration', now, log }))) {
    return { status: 409, body: { code: 'not_open' } };
  }

  const passes = offeredPasses(event);
  const { errors, order } = validateOrder(body, { passes, dayPassDays: event.dayPassDays });
  if (errors.length) return { status: 400, body: { code: 'invalid', errors } };

  // A day pass is priced per day: each ticket costs the day price times the days chosen.
  const dayCount = order.pass === 'day' ? order.days.length : 1;
  const lines = [];
  const priceErrors = [];
  Object.entries(order.tickets).forEach(([typeId, quantity]) => {
    const price = priceFor(event.types.find((t) => t.id === typeId), order.pass, window);
    if (price === null) priceErrors.push({ field: `tickets.${typeId}`, code: 'not_offered' });
    // period: the price period it was sold in (early, regular, late), for the committee's accounts.
    else lines.push({ type: typeId, quantity, unitAmount: price * dayCount, period: window, ...(order.pass === 'day' ? { days: dayCount } : {}) });
  });
  if (priceErrors.length) return { status: 400, body: { code: 'invalid', errors: priceErrors } };

  if (event.capacity) {
    const taken = await store.countTakenPlaces();
    if (taken + order.ticketCount > event.capacity) return { status: 409, body: { code: 'sold_out' } };
  }

  const sessionsTaken = await store.countSessionsTaken();
  const extras = validateExtras(body, order, event, { sessionsTaken, now });
  if (extras.errors.length) return { status: 400, body: { code: 'invalid', errors: extras.errors } };

  let discounts;
  if (order.promoCode) {
    const found = await stripe.promotionCodes.list({ code: order.promoCode, active: true, limit: 1 });
    if (!found.data.length) return { status: 400, body: { code: 'invalid', errors: [{ field: 'promoCode', code: 'unknown' }] } };
    discounts = [{ promotion_code: found.data[0].id }];
  }

  const fr = order.payer.language === 'fr';
  const number = newRegistrationNumber();
  const createdAt = now.toISOString();
  const days = order.days.join(',');
  const payerName = `${order.payer.firstName} ${order.payer.lastName}`;
  const itemLines = extras.items.map(({ item, option, quantity }) => ({
    id: item.id,
    title: item.title.en,
    option,
    quantity,
    unitAmount: item.priceCents,
  }));
  const record = {
    number,
    status: 'pending',
    createdAt,
    payerFirstName: order.payer.firstName,
    payerLastName: order.payer.lastName,
    payerEmail: order.payer.email,
    payerPhone: order.payer.phone,
    country: order.payer.country,
    region: order.payer.region,
    city: order.payer.city,
    chapter: order.payer.chapter,
    groupName: order.payer.groupName,
    language: order.payer.language,
    payerAttending: order.payer.attending,
    emergencyName: order.emergency.name,
    emergencyPhone: order.emergency.phone,
    photoConsent: order.photoConsent,
    termsVersion: event.termsVersion,
    termsAcceptedAt: createdAt,
    pass: order.pass,
    days,
    ticketCount: order.ticketCount,
    ticketsJson: JSON.stringify(lines),
    itemsJson: JSON.stringify(itemLines),
    currency: config.currency,
    totalCents: [...lines, ...itemLines].reduce((sum, line) => sum + line.unitAmount * line.quantity, 0),
    promoCode: order.promoCode,
  };
  const people = order.attendees.map((a) => ({
    fullName: `${a.firstName} ${a.lastName}`,
    position: a.position,
    type: a.type,
    pass: order.pass,
    days,
    firstName: a.firstName,
    lastName: a.lastName,
    badgeName: a.badgeName || a.firstName,
    email: a.email,
    parish: a.parish,
    diocese: a.diocese,
    ethnicCommunity: communityText(a.community, a.communityOther),
    dietary: a.dietary,
    dietaryNote: a.dietaryNote,
    accessibility: a.accessibility,
  }));
  const nameAt = (position) => people.find((p) => p.position === position)?.fullName || '';

  try {
    await store.createOrder(record, people);
    await store.createSessionChoices(extras.choices.map(({ position, session, status }) => ({
      attendeeName: nameAt(position),
      orderNumber: number,
      position,
      sessionId: session.id,
      sessionTitle: session.title.en,
      day: session.day,
      start: session.start,
      startsAt: session.startsAt || null,
      room: session.room,
      status,
    })));
    await store.createItemOrders(extras.items.map(({ item, option, quantity }) => ({
      label: option ? `${item.title.en} · ${option}` : item.title.en,
      orderNumber: number,
      payerName,
      itemId: item.id,
      option,
      quantity,
      unitPriceCents: item.priceCents,
      status: 'held',
      pickedUp: false,
    })));
  } catch (error) {
    // A half-written order must not keep holding places: no Checkout session exists yet, so
    // no Stripe event would ever release it.
    log(`saving order ${number} failed: ${error.message}`);
    await releaseOrder(store, number, 'cancelled').catch(() => {});
    return { status: 503, body: { code: 'unavailable' } };
  }

  // Two people can take the last place at the same moment. Count again now that this order's
  // rows exist and step back if a limit is passed: both may step back, neither oversells.
  let conflict;
  try {
    conflict = await overbooked(store, event, order, extras, body);
  } catch (error) {
    log(`recount for ${number} failed: ${error.message}`);
    conflict = { status: 503, body: { code: 'unavailable' } };
  }
  if (conflict) {
    await releaseOrder(store, number, 'cancelled').catch(() => {});
    return conflict;
  }

  const passName = order.pass === 'day'
    ? (fr ? `pass journée · ${dayCount} jour${dayCount > 1 ? 's' : ''}` : `day pass · ${dayCount} day${dayCount > 1 ? 's' : ''}`)
    : (fr ? 'conférence complète' : 'full conference');
  // Free tickets stay as $0 lines, so an order of free tickets still reaches Checkout (Stripe
  // completes it with payment_status "no_payment_required").
  const language = fr ? 'fr' : 'en';
  const lineItems = await Promise.all([
    ...lines.map((line) => checkoutLine(stripe, {
      product: ticketProduct({ type: line.type, pass: order.pass, days: dayCount, language, name: `NAACUS 2027 · ${TYPE_NAMES[line.type]} · ${passName}` }),
      quantity: line.quantity,
      currency: config.currency,
      unitAmount: line.unitAmount,
    }, log)),
    ...extras.items.map(({ item, option, quantity }) => checkoutLine(stripe, {
      product: itemProduct({ item, option, language, name: `${fr ? item.title.fr : item.title.en}${option ? ` · ${option}` : ''}` }),
      quantity,
      currency: config.currency,
      unitAmount: item.priceCents,
    }, log)),
  ]);

  let session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      // Cards (with Apple Pay and Google Pay) settle at once. Delayed methods such as bank debits
      // would keep places held for days before failing or succeeding. Since Stripe API 2026-12-16
      // this is allowed_payment_method_types (payment_method_types is refused).
      allowed_payment_method_types: ['card'],
      line_items: lineItems,
      customer_email: record.payerEmail,
      client_reference_id: number,
      metadata: { registrationNumber: number },
      payment_intent_data: { metadata: { registrationNumber: number }, description: `NAACUS 2027 registration ${number}` },
      locale: fr ? 'fr' : 'en',
      expires_at: Math.floor(now.getTime() / 1000) + CHECKOUT_MINUTES * 60,
      ...(discounts ? { discounts } : {}),
      success_url: `${config.siteUrl}/2027/register/confirmation?order=${number}&session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.siteUrl}/2027/register?cancelled=1`,
    }, { idempotencyKey: `create-${number}` });
  } catch (error) {
    log(`checkout session failed for ${number}: ${error.message}`);
    await releaseOrder(store, number, 'cancelled').catch(() => {});
    return { status: 503, body: { code: 'unavailable' } };
  }

  try {
    await store.updateOrder(number, { stripeSessionId: session.id });
  } catch (error) {
    // The payer can't be sent to a session the order doesn't know: close it and free the places.
    // If that fails too, the stale-order sweep releases the order once the session has expired.
    log(`saving the session for ${number} failed: ${error.message}`);
    await stripe.checkout.sessions.expire(session.id).catch(() => {});
    await releaseOrder(store, number, 'cancelled').catch(() => {});
    return { status: 503, body: { code: 'unavailable' } };
  }
  // The browser keeps the session id while the payer is at Stripe, so "Back" can release the order.
  return { status: 201, body: { number, checkoutUrl: session.url, session: session.id } };
}

/** After this order's rows are written: a conflict answer if it pushed any limit over, else null. */
async function overbooked(store, event, order, extras, body) {
  if (event.capacity && await store.countTakenPlaces() > event.capacity) return { status: 409, body: { code: 'sold_out' } };
  const sessionsTaken = await store.countSessionsTaken();
  const errors = [];
  new Set(extras.choices.filter((c) => c.status === 'held').map((c) => c.session)).forEach((session) => {
    if (session.capacity && (sessionsTaken[session.id] || 0) > session.capacity) {
      errors.push({ field: `sessions.${session.id}`, code: 'session_full' });
    }
  });
  return errors.length ? { status: 400, body: { code: 'invalid', errors } } : null;
}

/** An unpaid order ends: its seats, waiting-list places and items go back on sale. */
async function releaseOrder(store, number, status) {
  const order = await store.getOrder(number);
  if (order && (order.status === 'paid' || order.status === 'refunded')) return;
  // Rows first, order last: if a step fails, the order keeps its old status and the next
  // attempt (Stripe's retry, the payer's "Back", or the stale-order sweep) runs every step again.
  await store.setSessionChoiceStatus(number, ['held', 'waiting'], 'cancelled');
  await store.setItemOrderStatus(number, ['held'], 'cancelled');
  if (order) await store.changeOrder(number, (o) => (o.status === 'paid' || o.status === 'refunded' ? null : { status }));
}

module.exports = { createOrder, releaseOrder };
