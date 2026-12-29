'use strict';

// Membership and volunteering, server side. Every handler takes its dependencies and returns
// { status, body }. Amounts come only from the committee's SharePoint lists; a member becomes
// Active only from a Checkout session the server read from Stripe (signed webhook or API call).

const crypto = require('crypto');
const { randomInt } = require('crypto');
const {
  readFees, readSettings, typeByKey, typeByLabel, today, joinPlan, renewalPlan, statusFor, reminderDue, dateOnly,
} = require('./dues');
const { cleanMembership, cleanVolunteer, isRobot, email: cleanEmail } = require('./forms');
const { longDate, money } = require('./emails');
const { checkPlace } = require('../outreach/handlers');
const { OUTSIDE_US } = require('../outreach/core');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
const newMemberNumber = () => `NAACUS-M-${code()}`;
const newVolunteerReference = () => `NAACUS-V-${code()}`;
const MEMBER_RE = /^NAACUS-M-[A-HJ-NP-Z2-9]{6}$/;
const SESSION_RE = /^cs_[A-Za-z0-9_]{10,200}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
const newToken = () => crypto.randomBytes(24).toString('base64url');

const LINK_HOURS = 24;
const LINK_COOLDOWN_MINUTES = 10;
const REMINDER_LINK_DAYS = 45;
const CHECKOUT_MINUTES = 60;
const RENEWABLE = ['Active', 'Dues due', 'Lapsed'];
const PAID = ['Active', 'Dues due', 'Lapsed'];

const bad = (code_, extra = {}) => ({ status: 400, body: { code: code_, ...extra } });
const NOT_FOUND = { status: 404, body: { code: 'not_found' } };
const LINK_GONE = { status: 404, body: { code: 'link_expired' } };

async function loadRules(store) {
  const [feeRows, settingRows] = await Promise.all([store.listFees(), store.listSettings()]);
  return { fees: readFees(feeRows), renewalFees: readFees(feeRows, { renewals: true }), settings: readSettings(settingRows) };
}

const later = (a, b) => (!a ? b || null : !b ? a : a > b ? a : b);
const isLive = (expires, now) => Boolean(expires) && new Date(expires).getTime() > now.getTime();

const ITEM_NAMES = {
  en: { registration: (type) => `NAACUS membership registration · ${type}`, dues: (through) => `NAACUS annual dues · through ${through}` },
  fr: { registration: (type) => `Inscription à la NAACUS · ${type}`, dues: (through) => `Cotisation annuelle NAACUS · jusqu’au ${through}` },
};
const TYPE_NAMES = {
  en: { individual: 'Individual', group_small: 'Group of 2 to 100', group_large: 'Group of more than 100' },
  fr: { individual: 'Individuelle', group_small: 'Groupe de 2 à 100', group_large: 'Groupe de plus de 100' },
};
const lineItem = (name, cents) => ({ quantity: 1, price_data: { currency: 'usd', unit_amount: cents, product_data: { name } } });

/** GET /api/membership/fees: what the form shows, worked out on the server. */
async function getFees({ store, now = new Date(), testMode = false }) {
  if (!store) return { status: 503, body: { code: 'unavailable' } };
  const { fees, settings } = await loadRules(store);
  const day = today(now);
  return {
    status: 200,
    body: {
      testMode,
      types: fees.map((fee) => {
        const plan = joinPlan(fee, settings, day);
        return {
          key: fee.key,
          registrationCents: fee.registrationCents,
          duesCents: fee.duesCents,
          todayCents: plan.totalCents,
          duesThrough: plan.periodThrough,
          firstYearIncluded: Boolean(plan.firstYearIncluded),
        };
      }),
      duesPeriod: settings.duesPeriod === 'Calendar year' ? 'calendar' : 'year',
    },
  };
}

async function checkout(stripe, { member, lines, metadata, siteUrl, language, now, idempotencyKey, cancelUrl }) {
  return stripe.checkout.sessions.create({
    mode: 'payment',
    allowed_payment_method_types: ['card'],
    line_items: lines,
    customer_email: member.email,
    client_reference_id: member.number,
    metadata: { kind: 'membership', memberNumber: member.number, ...metadata },
    payment_intent_data: { metadata: { kind: 'membership', memberNumber: member.number }, description: `NAACUS membership ${member.number}` },
    locale: language === 'fr' ? 'fr' : 'en',
    expires_at: Math.floor(now.getTime() / 1000) + CHECKOUT_MINUTES * 60,
    success_url: `${siteUrl}/membership/welcome?member=${member.number}&session={CHECKOUT_SESSION_ID}`,
    cancel_url: cancelUrl || `${siteUrl}/membership?cancelled=1#join`,
  }, idempotencyKey ? { idempotencyKey } : undefined);
}

/** POST /api/membership/join: saves the application, then opens Stripe Checkout. */
/**
 * The diocese must come from the official list; the server works out the region and refuses a
 * program that is not open there. Answers { place } or { refusal } (a reply for the form).
 */
async function placeOf({ outreach, program, diocese, state, now, log }) {
  const place = await checkPlace({ store: outreach, program, diocese, state, now, log });
  if (place.error === 'invalid_diocese') return { refusal: bad('invalid_diocese', { fields: ['diocese'] }) };
  if (place.error === 'choose_state') return { refusal: bad('choose_state', { fields: ['state'] }) };
  if (place.error === 'not_open') return { refusal: { status: 409, body: { code: 'not_open', region: place.region } } };
  return { place };
}

/** Region and consent go on the row once it exists; a list without those columns yet only logs it. */
async function tag(store, table, row, fields, log) {
  try {
    await store.tagPlace?.(table, row.id, fields);
  } catch (error) {
    log(`outreach columns not written on ${table} ${row.id}: ${error.message}`);
  }
}

async function join({ config, stripe, store, outreach, body, now = new Date(), testMode = false, log = () => {} }) {
  if (!store || !stripe) return { status: 503, body: { code: 'unavailable' } };
  if (isRobot(body)) return { status: 201, body: { number: newMemberNumber(), checkoutUrl: `${config.siteUrl}/membership` } };
  const { record, missing, wrongSize } = cleanMembership(body);
  if (missing.length) return bad('missing_fields', { fields: missing });
  if (wrongSize) return bad('group_size', { fields: ['groupMemberCount'] });
  if (!record.parishName) return bad('missing_fields', { fields: ['parishName'] });
  const { place, refusal } = await placeOf({ outreach, program: 'membership', diocese: record.diocese, state: record.parishState, now, log });
  if (refusal) return refusal;
  record.diocese = place.diocese;
  record.parishState = place.state;
  const { fees, settings } = await loadRules(store);
  const fee = fees.find((f) => f.key === record.typeKey);
  if (!fee) return bad('type_unavailable');
  const day = today(now);
  const plan = joinPlan(fee, settings, day);
  const type = typeByKey(record.typeKey).label;
  const { typeKey, ...fields } = record;

  // Every application is its own row: nobody can change another person's unpaid application by
  // knowing their email, and family members sharing an address stay separate. Unpaid rows stay
  // "Awaiting payment" for the committee to tidy.
  const member = await store.createMember({ ...fields, number: newMemberNumber(), type, status: 'Awaiting payment', testMode });
  await tag(store, 'members', member, { region: place.region, shareWithLeader: body.shareWithLeader === true }, log);

  const n = ITEM_NAMES[record.language];
  const lines = plan.lines.map((l) => lineItem(
    l.kind === 'dues' ? n.dues(longDate(l.through, record.language)) : n.registration(TYPE_NAMES[record.language][typeKey]),
    l.cents,
  ));
  let session;
  try {
    session = await checkout(stripe, {
      member, lines, language: record.language, siteUrl: config.siteUrl, now,
      metadata: {
        purpose: 'join', paymentKind: plan.kind, periodFrom: plan.periodFrom || '', periodThrough: plan.periodThrough || '',
        lines: JSON.stringify(plan.lines.map((l) => [l.kind, l.cents, l.through || ''])),
        firstYearIncluded: plan.firstYearIncluded ? 'yes' : '',
      },
    });
  } catch (error) {
    log(`membership checkout failed for ${member.number}: ${error.message}`);
    return { status: 503, body: { code: 'unavailable' } };
  }
  await store.updateMember(member.id, { stripeSessionId: session.id });
  return { status: 201, body: { number: member.number, checkoutUrl: session.url } };
}

const settled = (session) => session.payment_status === 'paid'
  || (session.payment_status === 'no_payment_required' && session.status === 'complete');
const linesOf = (metadata) => {
  try {
    return JSON.parse(metadata.lines || '[]').map(([kind, cents, through]) => ({ kind, cents: Number(cents) || 0, through: through || null }));
  } catch {
    return [];
  }
};

const inFlight = new Set();
const CLAIM_MINUTES = 10;
const RESERVE_MINUTES = 2;
const tryAgain = (message) => Object.assign(new Error(message), { retry: true });
const minutesSince = (iso, now) => (now.getTime() - new Date(iso).getTime()) / 60000;

/** Runs fn again when SharePoint refuses a write because the row changed meanwhile (If-Match). */
async function onConflictRetry(fn, tries = 5) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      return await fn();
    } catch (error) {
      if (!error.conflict || attempt >= tries) throw error;
    }
  }
}

/**
 * Two servers may record the same session at once: the oldest row wins, the progress marks of
 * any copy move onto it, and the copies go. Runs on every try; a failed delete throws, so Stripe
 * retries the clean-up.
 */
/** Adds the payment row; another server having just added it (unique session id) is fine. */
async function createPaymentOnce(store, record) {
  try {
    await store.createPayment(record);
  } catch (error) {
    if (!error.duplicate) throw error;
  }
}

async function onePaymentRow(store, sessionId) {
  const rows = (await store.findPayments(sessionId)).sort((x, y) => Number(x.id) - Number(y.id));
  if (rows.length < 2) return rows[0] || null;
  const [keep, ...copies] = rows;
  const carry = {};
  ['memberUpdatedAt', 'emailClaimedAt', 'emailSentAt'].forEach((key) => {
    const mark = !keep[key] && copies.find((r) => r[key])?.[key];
    if (mark) carry[key] = mark;
  });
  if (Object.keys(carry).length) await store.updatePayment(keep.id, carry);
  for (const copy of copies) {
    // eslint-disable-next-line no-await-in-loop
    await store.deletePayment(copy.id);
  }
  return (await store.findPayments(sessionId)).find((r) => r.id === keep.id) || keep;
}

/**
 * Records a paid membership session: one Membership payments row per session, the member's new
 * status and dues date, then the welcome or thank-you email. Safe to repeat: each step is marked
 * on the payment row (MemberUpdatedAt, EmailSentAt) and a failed step throws, so Stripe retries
 * the webhook and the next try finishes what is missing.
 * sendEmail is false for the welcome-page lookup: only the webhook sends, so one email goes out.
 */
async function markMembershipPaid({ store, send, session, now = new Date(), testMode = false, sendEmail = true, log = () => {} }) {
  const meta = session.metadata || {};
  if (meta.kind !== 'membership' || !MEMBER_RE.test(meta.memberNumber || '')) return { handled: false, reason: 'not membership' };
  if (!settled(session)) return { handled: false, reason: 'not paid yet' };
  if (inFlight.has(session.id)) {
    // Another request on this instance is recording it: answer "try again" rather than success.
    const error = new Error(`membership session ${session.id} is already being recorded`);
    error.retry = true;
    throw error;
  }
  inFlight.add(session.id);
  try {
    const member = await store.findMember(meta.memberNumber);
    if (!member) throw new Error(`member ${meta.memberNumber} not found`);
    const lines = linesOf(meta);
    const paidThrough = meta.periodThrough || null;

    let payment = await onePaymentRow(store, session.id);
    if (!payment) {
      await createPaymentOnce(store, {
        number: member.number,
        kind: meta.paymentKind || (meta.purpose === 'dues' ? 'Annual dues' : 'Registration'),
        amountPaid: (session.amount_total || 0) / 100,
        periodFrom: meta.periodFrom || null,
        periodThrough: paidThrough,
        paidAt: now.toISOString(),
        stripeSessionId: session.id,
        stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || '',
        testMode,
      });
      payment = await onePaymentRow(store, session.id);
    }

    if (!payment.memberUpdatedAt) {
      const { settings } = await loadRules(store);
      // Read, compute and write only if the row is unchanged since: another payment saved at the
      // same moment is read again, so a late payment never shortens a newer paid-through date.
      await onConflictRetry(async () => {
        const fresh = await store.findMember(meta.memberNumber);
        const before = dateOnly(fresh.duesPaidThrough);
        const through = later(before, paidThrough);
        // Links and reminders end only when this payment moves the date on: a late or repeated
        // payment for a period already covered leaves the next renewal's links working.
        const changes = through === before ? {} : {
          duesPaidThrough: through, remindersSent: '', duesLinkPending: false,
          duesToken: null, duesTokenExpires: null, reminderToken: null, reminderTokenExpires: null,
        };
        if (meta.purpose === 'join' && !fresh.joinedOn) changes.joinedOn = payment.paidAt || now.toISOString();
        changes.status = fresh.status === 'Cancelled' ? 'Cancelled' : statusFor({ duesPaidThrough: through }, settings, today(now));
        if (changes.status === fresh.status) delete changes.status;
        if (Object.keys(changes).length) await store.updateMember(fresh.id, changes, fresh.etag);
        Object.assign(member, fresh, changes);
      });
      await store.updatePayment(payment.id, { memberUpdatedAt: new Date().toISOString() });
      payment = await onePaymentRow(store, session.id);
    }

    if (sendEmail && !payment.emailSentAt) {
      if (payment.emailClaimedAt) {
        // Another try is sending it, or sent it and couldn't note it: never send it twice.
        if (minutesSince(payment.emailClaimedAt, now) < CLAIM_MINUTES) throw tryAgain(`receipt for ${session.id} is being sent`);
        log(`receipt for ${session.id} was claimed at ${payment.emailClaimedAt} and not confirmed: not sent again`);
        return { handled: true, number: member.number };
      }
      // Claim the email: only one server's write succeeds (the row must be unchanged since read).
      try {
        await store.updatePayment(payment.id, { emailClaimedAt: now.toISOString() }, payment.etag);
      } catch (error) {
        if (error.conflict) throw tryAgain(`receipt for ${session.id} claimed elsewhere`);
        throw error;
      }
      try {
        await send(meta.purpose === 'dues' ? 'renewed' : 'welcome', {
          member,
          paidThrough: dateOnly(member.duesPaidThrough),
          firstYearIncluded: meta.firstYearIncluded === 'yes',
          payment: { paidAt: payment.paidAt, amountCents: session.amount_total || 0, lines },
        });
      } catch (error) {
        // Not sent: release the claim so Stripe's retry sends it.
        await store.updatePayment(payment.id, { emailClaimedAt: null }).catch(() => {});
        throw error;
      }
      // Sent. If this note fails, the claim already stops a second send.
      await store.updatePayment(payment.id, { emailSentAt: new Date().toISOString() })
        .catch((error) => log(`receipt for ${session.id} sent, not noted: ${error.message}`));
    }
    return { handled: true, number: member.number };
  } finally {
    inFlight.delete(session.id);
  }
}

/** GET /api/membership/members/{number}?session=cs_…: the welcome page, only with the payer's own session id. */
async function getMemberStatus({ stripe, store, send, number, sessionId, now = new Date(), testMode = false, log = () => {} }) {
  if (!store || !stripe) return { status: 503, body: { code: 'unavailable' } };
  if (!MEMBER_RE.test(number || '') || !SESSION_RE.test(sessionId || '')) return NOT_FOUND;
  let member = await store.findMember(number);
  if (!member) return NOT_FOUND;
  let payment = await store.findPayment(sessionId);
  if (payment && payment.number !== number) return NOT_FOUND;
  if (!payment || !payment.memberUpdatedAt) {
    // Stripe's message can lag a few seconds behind the payer: ask Stripe directly. The session
    // must be this member's (an older one of theirs counts too, so its welcome page still works).
    let session;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch (error) {
      // Stripe unreachable: not an answer either way, so the page asks again.
      log(`membership status for ${number} failed: ${error.message}`);
      return UNAVAILABLE;
    }
    if (!payment && session?.metadata?.memberNumber !== number) return NOT_FOUND;
    try {
      const result = await markMembershipPaid({ store, send, session, now, testMode, sendEmail: false, log });
      if (result.handled) {
        member = await store.findMember(number);
        payment = await store.findPayment(sessionId);
      }
    } catch (error) {
      log(`membership status for ${number}: ${error.message}`);
      return UNAVAILABLE;
    }
    // Paid but the member row not updated yet: still in progress, the page asks again.
    if (payment && !payment.memberUpdatedAt) return UNAVAILABLE;
  }
  return {
    status: 200,
    body: {
      number: member.number,
      paid: Boolean(payment),
      firstName: member.firstName,
      email: member.email,
      type: typeByLabel(member.type)?.key || null,
      duesPaidThrough: dateOnly(member.duesPaidThrough),
      renewal: payment ? payment.kind === 'Annual dues' : null,
    },
  };
}

const UNAVAILABLE = { status: 503, body: { code: 'unavailable', retry: true } };

const duesUrl = (siteUrl, token, lang) => `${siteUrl}/dues-registration?link=${encodeURIComponent(token)}&lang=${lang === 'fr' ? 'fr' : 'en'}`;

/**
 * Gives a member a dues link they asked for, good for 24 hours from this email: a link still
 * valid is kept (so an earlier email keeps working) and its deadline moves to 24 hours from now.
 * A link from a reminder stays valid alongside it.
 */
async function issueDuesLink(store, member, now, extra = {}, stillWanted = () => true) {
  // Written only over the row as read: a request at the same moment that already saved a link
  // makes this one read again and send that same link, so neither email's link is cancelled.
  // stillWanted says, after each read, whether the link is still to go (null: not sent).
  let current = member;
  return onConflictRetry(async () => {
    if (!stillWanted(current)) return null;
    const keep = current.duesToken && isLive(current.duesTokenExpires, now);
    const token = keep ? current.duesToken : newToken();
    // A deadline already promised for this link is never brought forward.
    const deadline = Math.max(now.getTime() + LINK_HOURS * 3600 * 1000, keep ? new Date(current.duesTokenExpires).getTime() : 0);
    try {
      await store.updateMember(current.id, {
        duesToken: token, duesTokenExpires: new Date(deadline).toISOString(), ...extra,
      }, current.etag);
    } catch (error) {
      if (error.conflict) current = (await store.findMember(current.number)) || current;
      throw error;
    }
    return token;
  });
}

/**
 * One email with a link for each membership on the address (one button per member number).
 * lang: the language asked for on the page; without one (hourly resend), the language of the
 * first membership that gets a link.
 */
async function emailDuesLinks({ config, store, send, members, now, extra = () => ({}), lang: asked = null, stillWanted }) {
  const links = [];
  for (const found of members) {
    // The email still to send is noted with the link, so the hourly task resends it if this stops.
    // eslint-disable-next-line no-await-in-loop
    const token = await issueDuesLink(store, found, now, { duesLinkPending: true, ...extra(found) }, stillWanted && ((row) => stillWanted(found, row)));
    if (!token) continue;
    links.push({ id: found.id, number: found.number, groupName: found.groupName || '', token });
  }
  if (!links.length) return 0;
  // Greets the member of the first link in the email (a membership left out isn't named).
  const greeted = members.find((m) => m.id === links[0].id) || members[0];
  const lang = asked || (greeted.language === 'fr' ? 'fr' : 'en');
  links.forEach((l) => { l.url = duesUrl(config.siteUrl, l.token, lang); delete l.token; });
  await send('duesLink', { member: { ...greeted, language: lang }, url: links[0].url, links });
  // Sent: clear the note and start the 10-minute pause.
  await Promise.all(links.map((l) => store.updateMember(l.id, { duesLinkPending: false, duesLinkSentAt: now.toISOString() })));
  return links.length;
}

/**
 * POST /api/membership/dues-link: emails a payment link. Never says whether the email is on file.
 * One email covers every membership on the address; asking again within 10 minutes sends nothing
 * more (the same answer comes back). If the email fails, the hourly task sends it again.
 */
async function sendDuesLink({ config, store, send, body, now = new Date(), log = () => {} }) {
  if (!store) return { status: 503, body: { code: 'unavailable' } };
  const address = cleanEmail(body?.email);
  if (!address) return bad('invalid_email');
  const answer = { status: 202, body: { status: 'check_email' } };
  if (isRobot(body)) return answer;
  const { renewalFees } = await loadRules(store);
  const members = (await store.findMembersByEmail(address))
    .filter((m) => RENEWABLE.includes(m.status) && renewalFees.find((f) => f.label === m.type)?.duesCents);
  if (!members.length) return answer;
  // Holds back a repeat only while every membership's link just sent still works (paying cancels it).
  const recentAndLive = (m) => m.duesLinkSentAt && m.duesToken && isLive(m.duesTokenExpires, now)
    && minutesSince(m.duesLinkSentAt, now) < LINK_COOLDOWN_MINUTES;
  if (members.every(recentAndLive)) return answer;

  // The language of the page they asked from wins, and becomes the one used for their next emails.
  const asked = body?.language === 'fr' || body?.language === 'en' ? body.language : null;
  const lang = asked || members[0].language;
  try {
    await emailDuesLinks({
      config, store, send, members, now, lang, extra: (found) => (asked && asked !== found.language ? { language: asked } : {}),
    });
  } catch (error) {
    log(`dues link for ${address.replace(/^(.).*@/, '$1…@')} not sent, will retry: ${error.message}`);
  }
  return answer;
}

/** Whether this member row still honours the link: renewable, and the link theirs and not expired. */
function linkValidFor(member, token, now) {
  if (!member || !RENEWABLE.includes(member.status)) return false;
  const asked = member.duesToken === token && isLive(member.duesTokenExpires, now);
  const reminded = member.reminderToken === token && isLive(member.reminderTokenExpires, now);
  return asked || reminded;
}

async function memberFromLink(store, token, now) {
  if (!TOKEN_RE.test(token || '')) return null;
  const member = await store.findMemberByToken(token);
  return linkValidFor(member, token, now) ? member : null;
}

async function renewalFor(store, member, now) {
  const { renewalFees, settings } = await loadRules(store);
  const fee = renewalFees.find((f) => f.label === member.type);
  return renewalPlan(member, fee, settings, today(now));
}

/**
 * The member and the dues read again through the link itself (still live, still renewable, the
 * same row), after a Stripe call: a payment, a cancelled membership or new dues may have landed
 * meanwhile. same: nothing that matters changed (amount, renewal date, paid-through date, page).
 */
async function recheck(store, token, member, plan, now) {
  const fresh = await memberFromLink(store, token, now);
  const next = fresh ? await renewalFor(store, fresh, now) : null;
  const same = Boolean(fresh && next && plan) && fresh.number === member.number && fresh.stripeSessionId === member.stripeSessionId
    && next.cents === plan.cents && next.periodThrough === plan.periodThrough && next.current === plan.current;
  return { fresh, next, same };
}

/** GET /api/membership/dues?link=…: what the renewal page shows. */
async function getDues({ stripe, store, token, now = new Date(), testMode = false, log = () => {} }) {
  if (!store) return { status: 503, body: { code: 'unavailable' } };
  let member = await memberFromLink(store, token, now);
  if (!member) return LINK_GONE;
  let plan = await renewalFor(store, member, now);
  // An earlier page at another amount or for another period is closed before the new quote is
  // shown, so it can't be paid from an old tab; one already paid is recorded instead. The member
  // and the dues are read again afterwards (they may have changed while Stripe answered), and the
  // check runs again on what is shown.
  for (let round = 0; ; round += 1) {
    // No dues any more: an earlier page is settled here too, as the Pay button that would do it is gone.
    // eslint-disable-next-line no-await-in-loop
    if (!plan) return (await settleWithoutPlan({ stripe, store, member, now, testMode, log })) || LINK_GONE;
    // eslint-disable-next-line no-await-in-loop
    const stale = await settleOtherQuote({ stripe, store, member, plan, now, testMode, log });
    if (stale) return stale;
    // eslint-disable-next-line no-await-in-loop
    const { fresh, next, same } = await recheck(store, token, member, plan, now);
    // The link was used up (a payment) or the membership ended while Stripe answered: a page
    // still open for it is settled (a payment recorded) or closed, so nothing stays payable.
    // eslint-disable-next-line no-await-in-loop
    if (!fresh) return settleGone({ stripe, store, member, now, testMode, log });
    member = fresh;
    plan = next;
    if (same) break;
    if (round >= 2) return UNAVAILABLE;
  }
  return {
    status: 200,
    body: {
      number: member.number,
      name: [member.firstName, member.lastName].join(' ').trim(),
      groupName: member.groupName || '',
      type: typeByLabel(member.type)?.key || null,
      status: member.status,
      paidThrough: plan.current,
      newThrough: plan.periodThrough,
      cents: plan.cents,
      language: member.language === 'fr' ? 'fr' : 'en',
      testMode,
    },
  };
}

/**
 * Closes any page Stripe made for an earlier attempt whose answer never arrived (timeout, or the
 * server stopped). Pages carry their attempt in metadata. Throws if Stripe can't be asked, so the
 * caller never opens a second payable page blind.
 */
async function closeAttempt(stripe, member, attempt) {
  const found = /^pending:([^|]+)\|(.+)$/.exec(attempt || '');
  if (!found) return;
  const since = Math.floor(new Date(found[1]).getTime() / 1000) - 60;
  const { data } = await stripe.checkout.sessions.list({ created: { gte: since }, status: 'open', limit: 100 });
  const mine = data.filter((s) => s.client_reference_id === member.number && s.metadata?.attempt === found[2]);
  await Promise.all(mine.map((s) => stripe.checkout.sessions.expire(s.id)));
}

/**
 * No dues to pay any more (the committee cleared the amount): a payment already made is recorded,
 * and a page still open is closed, so nothing stays payable. Returns a reply, or null.
 */
const unknownToStripe = (error) => error?.code === 'resource_missing' || error?.raw?.code === 'resource_missing';

async function settleWithoutPlan({ stripe, store, member, now, testMode, log = () => {} }) {
  const id = member.stripeSessionId || '';
  if (!id) return null;
  if (!stripe) return UNAVAILABLE;
  const reserved = /^pending:([^|]+)\|/.exec(id);
  if (reserved) {
    // Another request may still be opening a page: wait until it has finished or gone stale.
    if (minutesSince(reserved[1], now) < RESERVE_MINUTES) return UNAVAILABLE;
    try {
      await closeAttempt(stripe, member, id);
      const fresh = await store.getMember(member.id);
      if (fresh?.stripeSessionId === id) await store.updateMember(fresh.id, { stripeSessionId: null }, fresh.etag);
    } catch (error) {
      log(`dues: earlier attempt for ${member.number} not closed: ${error.message}`);
      return UNAVAILABLE;
    }
    return null;
  }
  let previous;
  try {
    previous = await stripe.checkout.sessions.retrieve(id);
  } catch (error) {
    // Only a session Stripe doesn't know is no session; otherwise it may still be payable.
    if (unknownToStripe(error)) return null;
    log(`dues: earlier session for ${member.number} unreadable: ${error.message}`);
    return UNAVAILABLE;
  }
  if (settled(previous) && previous.metadata?.purpose === 'dues' && !(await store.findPayment(previous.id))?.memberUpdatedAt) {
    try {
      await markMembershipPaid({ store, session: previous, now, testMode, sendEmail: false, log });
    } catch (error) {
      log(`dues: payment ${previous.id} for ${member.number} not recorded yet: ${error.message}`);
      return UNAVAILABLE;
    }
    return { status: 409, body: { code: 'already_paid' } };
  }
  if (previous?.status === 'open') {
    try {
      await stripe.checkout.sessions.expire(previous.id);
    } catch (error) {
      log(`dues: earlier session for ${member.number} not closed: ${error.message}`);
      return UNAVAILABLE;
    }
  }
  return null;
}

/**
 * The link went (used up or membership ended) while Stripe answered: the member row is read again
 * by its id, and its current page or reservation is settled or closed, as well as the page the
 * request started from, so nothing stays payable. Returns a reply.
 */
async function settleGone({ stripe, store, member, now, testMode, log }) {
  const current = await store.getMember(member.id);
  if (current && current.stripeSessionId && current.stripeSessionId !== member.stripeSessionId) {
    const reply = await settleWithoutPlan({ stripe, store, member: current, now, testMode, log });
    if (reply) return reply;
  }
  return (await settleWithoutPlan({ stripe, store, member, now, testMode, log })) || LINK_GONE;
}

const sessionCents = (session) => session?.amount_total
  ?? (session?.line_items || []).reduce((n, l) => n + (l.price_data?.unit_amount || 0) * (l.quantity || 1), 0);

/**
 * Dues still offered: closes an open dues page whose amount or period differs from the plan, and
 * records one already paid (answering already_paid). Null when there is nothing to do.
 */
async function settleOtherQuote({ stripe, store, member, plan, now, testMode, log = () => {} }) {
  const id = member.stripeSessionId || '';
  if (!id || id.startsWith('pending:')) return null; // an attempt in progress is handled when paying
  if (!stripe) return UNAVAILABLE;
  let previous;
  try {
    previous = await stripe.checkout.sessions.retrieve(id);
  } catch (error) {
    if (unknownToStripe(error)) return null;
    log(`dues: earlier session for ${member.number} unreadable: ${error.message}`);
    return UNAVAILABLE;
  }
  if (previous?.metadata?.purpose !== 'dues') return null;
  if (settled(previous) && !(await store.findPayment(previous.id))?.memberUpdatedAt) {
    try {
      await markMembershipPaid({ store, session: previous, now, testMode, sendEmail: false, log });
    } catch (error) {
      log(`dues: payment ${previous.id} for ${member.number} not recorded yet: ${error.message}`);
      return UNAVAILABLE;
    }
    return { status: 409, body: { code: 'already_paid' } };
  }
  const same = previous.metadata?.periodThrough === plan.periodThrough && sessionCents(previous) === plan.cents;
  if (previous.status === 'open' && !same) {
    try {
      await stripe.checkout.sessions.expire(previous.id);
    } catch (error) {
      log(`dues: earlier session for ${member.number} not closed: ${error.message}`);
      return UNAVAILABLE;
    }
  }
  return null;
}

/** POST /api/membership/dues: opens Stripe Checkout for one year of dues. */
async function payDues({ config, stripe, store, body, now = new Date(), testMode = false, log = () => {} }) {
  if (!store || !stripe) return { status: 503, body: { code: 'unavailable' } };
  const member = await memberFromLink(store, body?.link, now);
  if (!member) return LINK_GONE;
  const plan = await renewalFor(store, member, now);
  if (!plan) return (await settleWithoutPlan({ stripe, store, member, now, testMode, log })) || LINK_GONE;
  // Charged only for the quote the member was shown (amount and renewal date): a change since the
  // page loaded sends it back, to be confirmed before any page is opened or reused. A payment
  // already made is recorded first, whatever the quote.
  const quoteChanged = body?.cents !== plan.cents || body?.through !== plan.periodThrough;
  const lang = member.language === 'fr' ? 'fr' : 'en';
  // One payable page at a time: an open one for the same period is reused; a paid one is recorded.
  const reserved = /^pending:([^|]+)\|/.exec(member.stripeSessionId || '');
  if (reserved && minutesSince(reserved[1], now) < RESERVE_MINUTES) return UNAVAILABLE; // another request is opening it
  if (reserved) {
    // An attempt that never finished: a page Stripe made for it is closed before another opens.
    try {
      await closeAttempt(stripe, member, member.stripeSessionId);
    } catch (error) {
      log(`dues: earlier attempt for ${member.number} not checked: ${error.message}`);
      return UNAVAILABLE;
    }
  }
  if (member.stripeSessionId && !reserved) {
    let previous;
    try {
      previous = await stripe.checkout.sessions.retrieve(member.stripeSessionId);
    } catch (error) {
      // A session Stripe doesn't know (made with the test keys before going live) is no session.
      // Anything else leaves it unknown whether it is open or paid: never open a second one blind.
      if (!unknownToStripe(error)) {
        log(`dues: earlier session for ${member.number} unreadable: ${error.message}`);
        return UNAVAILABLE;
      }
      log(`dues: earlier session for ${member.number} unknown to Stripe: treated as none`);
    }
    // Paid for this same period (the webhook not in yet): record it rather than charge again.
    // A paid session for an earlier period is history and doesn't block the next renewal.
    // A paid dues session not yet applied to the member (the webhook not in yet) counts too, for
    // whatever period: a lapsed member's period moves each day, so it may no longer match.
    const unapplied = previous && settled(previous) && previous.metadata?.purpose === 'dues'
      && !(await store.findPayment(previous.id))?.memberUpdatedAt;
    if (previous && settled(previous) && previous.metadata?.purpose === 'dues' && (unapplied || previous.metadata?.periodThrough === plan.periodThrough)) {
      await markMembershipPaid({ store, session: previous, now, testMode, sendEmail: false, log }).catch(() => {});
      return { status: 409, body: { code: 'already_paid' } };
    }
    // Reused only at today's amount: dues the committee changed since close the old page (below),
    // even when the request itself is refused for a stale quote, so no old-price page stays payable.
    const previousCents = sessionCents(previous);
    const reusable = previous?.status === 'open' && previous.metadata?.purpose === 'dues' && previous.metadata?.periodThrough === plan.periodThrough
      && previousCents === plan.cents && previous.url;
    if (reusable) {
      // The member and the dues may have changed while Stripe answered (a payment recorded, the
      // link used up, new dues): read both again through the link before handing the page out,
      // even for a request that is already refused for an old quote, so no old-price page stays payable.
      const { fresh, next, same } = await recheck(store, body.link, member, plan, now);
      if (fresh && fresh.number === member.number && fresh.stripeSessionId !== member.stripeSessionId) return UNAVAILABLE; // another request moved on
      if (same && !quoteChanged) return { status: 201, body: { number: member.number, checkoutUrl: previous.url } };
      // Link used up or membership ended meanwhile: the page is settled or closed, never left open.
      if (!fresh) return settleGone({ stripe, store, member, now, testMode, log });
      let latest = next;
      if (!same) {
        try {
          await stripe.checkout.sessions.expire(previous.id);
        } catch (error) {
          log(`dues: could not close the earlier session for ${member.number}: ${error.message}`);
          return UNAVAILABLE;
        }
        // Today's quote, read again: the dues or the link may have changed during that call too,
        // and another request may have opened a new page meanwhile.
        const after = await recheck(store, body.link, member, plan, now);
        if (!after.fresh) return settleGone({ stripe, store, member, now, testMode, log });
        if (after.fresh.stripeSessionId !== member.stripeSessionId) return UNAVAILABLE;
        latest = after.next;
      }
      return latest ? { status: 409, body: { code: 'price_changed', cents: latest.cents, newThrough: latest.periodThrough } } : LINK_GONE;
    }
    if (previous?.status === 'open' && !reusable) {
      try {
        await stripe.checkout.sessions.expire(previous.id);
      } catch (error) {
        log(`dues: could not close the earlier session for ${member.number}: ${error.message}`);
        return { status: 503, body: { code: 'unavailable' } };
      }
    }
  }
  if (quoteChanged) {
    // Answered with today's quote, read again (a Stripe call above may have taken a while).
    const { fresh, next } = await recheck(store, body.link, member, plan, now);
    if (!fresh) return settleGone({ stripe, store, member, now, testMode, log });
    // Another request opened a page meanwhile (perhaps at the older price): try again shortly.
    if (fresh.stripeSessionId !== member.stripeSessionId) return UNAVAILABLE;
    return next ? { status: 409, body: { code: 'price_changed', cents: next.cents, newThrough: next.periodThrough } } : LINK_GONE;
  }
  // Reserve the attempt on the member row: of two requests at once, only one write succeeds.
  const attempt = `pending:${now.toISOString()}|${crypto.randomBytes(8).toString('hex')}`;
  try {
    await store.updateMember(member.id, { stripeSessionId: attempt }, member.etag);
  } catch (error) {
    if (error.conflict) return UNAVAILABLE;
    throw error;
  }
  let session;
  try {
    session = await checkout(stripe, {
      member, language: lang, siteUrl: config.siteUrl, now, idempotencyKey: `dues-${member.number}-${attempt.split('|')[1]}`,
      // Back from Stripe to the same pay page (its link is taken off the address again on arrival).
      cancelUrl: duesUrl(config.siteUrl, body.link, lang).replace('?link=', '?cancelled=1&link='),
      lines: [lineItem(ITEM_NAMES[lang].dues(longDate(plan.periodThrough, lang)), plan.cents)],
      metadata: {
        attempt: attempt.split('|')[1],
        purpose: 'dues', paymentKind: 'Annual dues', periodFrom: plan.periodFrom, periodThrough: plan.periodThrough,
        lines: JSON.stringify([['dues', plan.cents, plan.periodThrough]]),
      },
    });
  } catch (error) {
    log(`dues checkout failed for ${member.number}: ${error.message}`);
    // Stripe may have made the page and only its answer was lost (timeout). The reservation is
    // released only once any such page is closed; otherwise it stays, and the next request after
    // two minutes closes the page first.
    try {
      await closeAttempt(stripe, member, attempt);
      // Put back only while this attempt still holds the row: a page saved since by another
      // request is kept.
      const fresh = await store.getMember(member.id);
      if (fresh?.stripeSessionId === attempt) {
        await store.updateMember(fresh.id, { stripeSessionId: reserved ? null : member.stripeSessionId || null }, fresh.etag);
      }
    } catch (cleanup) {
      log(`dues: attempt for ${member.number} left reserved: ${cleanup.message}`);
    }
    return { status: 503, body: { code: 'unavailable' } };
  }
  // Saved only while this request still holds the reservation. If it can't be saved, the page is
  // closed: its address was never given to anyone, so no second payable page is left open.
  try {
    const fresh = await store.getMember(member.id);
    if (fresh?.stripeSessionId !== attempt) throw Object.assign(new Error('reservation taken over'), { conflict: true });
    // The link used up or the membership ended while Stripe made the page: it is closed and the
    // reservation released, never handed out.
    if (!linkValidFor(fresh, body.link, now)) {
      await stripe.checkout.sessions.expire(session.id);
      await store.updateMember(fresh.id, { stripeSessionId: null }, fresh.etag).catch(() => {});
      log(`dues: link for ${member.number} gone while opening the page; closed`);
      return LINK_GONE;
    }
    // The dues may have changed while Stripe made the page: a page at an old quote is never handed out.
    const latest = await renewalFor(store, fresh, now);
    if (!latest || latest.cents !== plan.cents || latest.periodThrough !== plan.periodThrough) {
      await stripe.checkout.sessions.expire(session.id);
      await store.updateMember(fresh.id, { stripeSessionId: reserved ? null : member.stripeSessionId || null }, fresh.etag).catch(() => {});
      log(`dues: quote for ${member.number} changed while opening the page; closed`);
      return latest ? { status: 409, body: { code: 'price_changed', cents: latest.cents, newThrough: latest.periodThrough } } : LINK_GONE;
    }
    await store.updateMember(fresh.id, { stripeSessionId: session.id }, fresh.etag);
  } catch (error) {
    log(`dues: session for ${member.number} not saved, closed: ${error.message}`);
    await stripe.checkout.sessions.expire(session.id).catch(() => {});
    return UNAVAILABLE;
  }
  return { status: 201, body: { number: member.number, checkoutUrl: session.url } };
}

/** POST /api/volunteer: saves the application (Status New) and sends the "we received it" email. */
async function applyToVolunteer({ store, outreach, send, body, now = new Date(), log = () => {} }) {
  if (!store) return { status: 503, body: { code: 'unavailable' } };
  if (isRobot(body)) return { status: 201, body: { reference: newVolunteerReference() } };
  const { record, missing } = cleanVolunteer(body);
  if (missing.length) return bad('missing_fields', { fields: missing });
  const { place, refusal } = await placeOf({ outreach, program: 'volunteer', diocese: body.diocese, state: record.state, now, log });
  if (refusal) return refusal;
  record.state = place.state;
  if (!record.zipCode && place.diocese !== OUTSIDE_US) return bad('missing_fields', { fields: ['zipCode'] });
  // Parish is an outreach column (written with Region): kept off the row's own columns.
  const { parishName, ...row } = record;
  const volunteer = await store.createVolunteer({ ...row, reference: newVolunteerReference(), status: 'New', submittedOn: now.toISOString() });
  await tag(store, 'volunteers', volunteer, {
    region: place.region, shareWithLeader: body.shareWithLeader === true, diocese: place.diocese, parish: parishName,
  }, log);
  let emailed = true;
  try {
    await send('volunteerReceived', { volunteer });
  } catch (error) {
    emailed = false;
    log(`volunteer email for ${volunteer.reference} not sent: ${error.message}`);
  }
  return { status: 201, body: { reference: volunteer.reference, firstName: volunteer.firstName, email: volunteer.email, emailed } };
}

/**
 * POST /api/membership/tasks (hourly, with the tasks key): dues reminders, member statuses and
 * volunteer welcome emails. Each step is recorded on the row, so a repeated run sends nothing twice.
 */
async function runTasks({ config, store, send, now = new Date(), log = () => {} }) {
  if (!store) return { status: 503, body: { code: 'unavailable' } };
  const day = today(now);
  const { renewalFees, settings } = await loadRules(store);
  const report = { reminders: 0, statusChanges: 0, linksResent: 0, welcomes: 0, errors: 0 };
  const members = await store.listMembersByStatus(PAID);
  for (const member of members) {
    try {
      // The status is saved first, so a mail outage never holds up a member's status.
      const status = statusFor(member, settings, day);
      // Writes go only over the row as read: a renewal or cancellation saved meanwhile wins, and
      // the next hourly run works from it.
      if (status !== member.status) {
        // eslint-disable-next-line no-await-in-loop
        await store.updateMember(member.id, { status }, member.etag);
        report.statusChanges += 1;
        // eslint-disable-next-line no-await-in-loop
        Object.assign(member, await store.findMember(member.number));
      }
      const due = reminderDue(member, settings, day);
      const fee = renewalFees.find((f) => f.label === member.type);
      if (due && fee?.duesCents) {
        // Both reminders share one link, valid 45 days from the latest reminder.
        const keep = member.reminderToken && isLive(member.reminderTokenExpires, now);
        const token = keep ? member.reminderToken : newToken();
        const expires = new Date(Math.max(new Date(member.reminderTokenExpires || 0).getTime(), now.getTime() + REMINDER_LINK_DAYS * 86400 * 1000)).toISOString();
        // eslint-disable-next-line no-await-in-loop
        await store.updateMember(member.id, { reminderToken: token, reminderTokenExpires: expires }, member.etag);
        // eslint-disable-next-line no-await-in-loop
        await send('reminder', { member, when: due.kind, cents: fee.duesCents, url: duesUrl(config.siteUrl, token, member.language) });
        // eslint-disable-next-line no-await-in-loop
        await store.updateMember(member.id, { remindersSent: [member.remindersSent, due.key].filter(Boolean).join(',') });
        report.reminders += 1;
      }
    } catch (error) {
      if (error.conflict) {
        log(`membership task for ${member.number}: changed meanwhile, left for the next run`);
      } else {
        report.errors += 1;
        log(`membership task for ${member.number} failed: ${error.message}`);
      }
    }
  }
  // Dues-link emails that didn't go out: one email again per address, with every link on it.
  const pendingByEmail = new Map();
  members.filter((m) => m.duesLinkPending).forEach((m) => pendingByEmail.set(m.email, true));
  for (const address of pendingByEmail.keys()) {
    try {
      // Read again: a payment during this run clears the note, and that member gets no new link.
      // Every renewable membership on the address goes in, so an email stopped halfway is whole.
      // eslint-disable-next-line no-await-in-loop
      const fresh = await store.findMembersByEmail(address);
      if (!fresh.some((m) => m.duesLinkPending)) continue;
      // Only memberships whose own status can renew (as for a link asked for on the page).
      const group = fresh.filter((m) => RENEWABLE.includes(m.status) && RENEWABLE.includes(statusFor(m, settings, day))
        && renewalFees.find((f) => f.label === m.type)?.duesCents);
      if (!group.length) continue;
      // eslint-disable-next-line no-await-in-loop
      const sentLinks = await emailDuesLinks({
        config, store, send, members: group, now, // in the language of the first membership that gets a link
        // A payment saved meanwhile (paid-through moved, or status no longer renewable) stops it.
        stillWanted: (read, row) => dateOnly(row.duesPaidThrough) === dateOnly(read.duesPaidThrough) && RENEWABLE.includes(row.status),
      });
      if (sentLinks) report.linksResent += 1;
    } catch (error) {
      report.errors += 1;
      log(`dues link resend for ${String(address).replace(/^(.).*@/, '$1…@')} failed: ${error.message}`);
    }
  }
  const accepted = await store.listAcceptedVolunteers();
  for (const volunteer of accepted.filter((v) => !v.welcomeSentOn)) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await send('volunteerWelcome', { volunteer });
      // eslint-disable-next-line no-await-in-loop
      await store.updateVolunteer(volunteer.id, { welcomeSentOn: now.toISOString() });
      report.welcomes += 1;
    } catch (error) {
      report.errors += 1;
      log(`volunteer welcome for ${volunteer.reference} failed: ${error.message}`);
    }
  }
  return { status: 200, body: report };
}

/** Compares the tasks key without leaking its length or content through timing. */
function tasksKeyMatches(expected, given) {
  if (!expected || typeof given !== 'string') return false;
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(given).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = {
  getFees, join, markMembershipPaid, getMemberStatus, sendDuesLink, getDues, payDues, applyToVolunteer, runTasks,
  tasksKeyMatches, newMemberNumber, newVolunteerReference, MEMBER_RE, money,
};
