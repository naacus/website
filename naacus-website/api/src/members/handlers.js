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

async function checkout(stripe, { member, lines, metadata, siteUrl, language, now }) {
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
    cancel_url: metadata.purpose === 'dues' ? `${siteUrl}/dues-registration?cancelled=1` : `${siteUrl}/membership?cancelled=1#join`,
  });
}

/** POST /api/membership/join: saves the application, then opens Stripe Checkout. */
async function join({ config, stripe, store, body, now = new Date(), testMode = false, log = () => {} }) {
  if (!store || !stripe) return { status: 503, body: { code: 'unavailable' } };
  if (isRobot(body)) return { status: 201, body: { number: newMemberNumber(), checkoutUrl: `${config.siteUrl}/membership` } };
  const { record, missing, wrongSize } = cleanMembership(body);
  if (missing.length) return bad('missing_fields', { fields: missing });
  if (wrongSize) return bad('group_size', { fields: ['groupMemberCount'] });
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

/**
 * Records a paid membership session: one Membership payments row per session, the member's new
 * status and dues date, then the welcome or thank-you email. Safe to repeat: each step is marked
 * on the payment row (MemberUpdatedAt, EmailSentAt) and a failed step throws, so Stripe retries
 * the webhook and the next try finishes what is missing.
 * sendEmail is false for the welcome-page lookup: only the webhook sends, so one email goes out.
 */
async function markMembershipPaid({ store, send, session, now = new Date(), testMode = false, sendEmail = true }) {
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

    let payment = await store.findPayment(session.id);
    if (!payment) {
      await store.createPayment({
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
      // Two servers may record the same session at once: the oldest row wins, later copies go.
      const rows = (await store.findPayments(session.id)).sort((x, y) => Number(x.id) - Number(y.id));
      [payment] = rows;
      for (const extra of rows.slice(1)) {
        // eslint-disable-next-line no-await-in-loop
        await store.deletePayment(extra.id).catch(() => {});
      }
    }

    if (!payment.memberUpdatedAt) {
      const { settings } = await loadRules(store);
      // A late payment for an earlier period never shortens a date a newer renewal already set.
      const through = later(dateOnly(member.duesPaidThrough), paidThrough);
      const changes = { duesPaidThrough: through, remindersSent: '', duesToken: null, duesTokenExpires: null, reminderToken: null, reminderTokenExpires: null };
      if (meta.purpose === 'join' && !member.joinedOn) changes.joinedOn = payment.paidAt || now.toISOString();
      changes.status = member.status === 'Cancelled' ? 'Cancelled' : statusFor({ duesPaidThrough: through }, settings, today(now));
      await store.updateMember(member.id, changes);
      await store.updatePayment(payment.id, { memberUpdatedAt: new Date().toISOString() });
      Object.assign(member, changes);
    }

    if (sendEmail && !payment.emailSentAt) {
      await send(meta.purpose === 'dues' ? 'renewed' : 'welcome', {
        member,
        paidThrough: dateOnly(member.duesPaidThrough),
        firstYearIncluded: meta.firstYearIncluded === 'yes',
        payment: { paidAt: payment.paidAt, amountCents: session.amount_total || 0, lines },
      });
      await store.updatePayment(payment.id, { emailSentAt: new Date().toISOString() });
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
      log(`membership status for ${number} failed: ${error.message}`);
    }
    if (!payment && session?.metadata?.memberNumber !== number) return NOT_FOUND;
    if (session) {
      try {
        const result = await markMembershipPaid({ store, send, session, now, testMode, sendEmail: false });
        if (result.handled) {
          member = await store.findMember(number);
          payment = await store.findPayment(sessionId);
        }
      } catch (error) {
        log(`membership status for ${number}: ${error.message}`);
      }
    }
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

const duesUrl = (siteUrl, token, lang) => `${siteUrl}/dues-registration?link=${encodeURIComponent(token)}&lang=${lang === 'fr' ? 'fr' : 'en'}`;

/**
 * Gives a member a dues link they asked for: kept if one is still good for an hour, otherwise
 * new (24 hours). A link from a reminder stays valid alongside it.
 */
async function issueDuesLink(store, member, now, extra = {}) {
  const keep = member.duesToken && new Date(member.duesTokenExpires || 0).getTime() > now.getTime() + 3600 * 1000;
  const token = keep ? member.duesToken : newToken();
  const changes = {
    ...(keep ? {} : { duesToken: token, duesTokenExpires: new Date(now.getTime() + LINK_HOURS * 3600 * 1000).toISOString() }),
    ...extra,
  };
  if (Object.keys(changes).length) await store.updateMember(member.id, changes);
  return token;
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
  // Holds back a repeat only while the link just sent still works (paying cancels it).
  const recent = members.some((m) => m.duesLinkSentAt && isLive(m.duesTokenExpires, now) && m.duesToken
    && now.getTime() - new Date(m.duesLinkSentAt).getTime() < LINK_COOLDOWN_MINUTES * 60 * 1000);
  if (recent) return answer;

  // The language of the page they asked from wins, and becomes the one used for their next emails.
  const asked = body?.language === 'fr' || body?.language === 'en' ? body.language : null;
  const lang = asked || members[0].language;
  const links = [];
  for (const found of members) {
    // eslint-disable-next-line no-await-in-loop
    const token = await issueDuesLink(store, found, now, {
      duesLinkSentAt: now.toISOString(),
      ...(asked && asked !== found.language ? { language: asked } : {}),
    });
    links.push({ id: found.id, number: found.number, groupName: found.groupName || '', url: duesUrl(config.siteUrl, token, lang) });
  }
  const member = { ...members[0], language: lang };
  try {
    await send('duesLink', { member, url: links[0].url, links });
  } catch (error) {
    log(`dues link for ${address.replace(/^(.).*@/, '$1…@')} not sent, will retry: ${error.message}`);
    await Promise.all(links.map((l) => store.updateMember(l.id, { duesLinkPending: true }).catch(() => {})));
  }
  return answer;
}

async function memberFromLink(store, token, now) {
  if (!TOKEN_RE.test(token || '')) return null;
  const member = await store.findMemberByToken(token);
  if (!member || !RENEWABLE.includes(member.status)) return null;
  const asked = member.duesToken === token && isLive(member.duesTokenExpires, now);
  const reminded = member.reminderToken === token && isLive(member.reminderTokenExpires, now);
  return asked || reminded ? member : null;
}

async function renewalFor(store, member, now) {
  const { renewalFees, settings } = await loadRules(store);
  const fee = renewalFees.find((f) => f.label === member.type);
  return renewalPlan(member, fee, settings, today(now));
}

/** GET /api/membership/dues?link=…: what the renewal page shows. */
async function getDues({ store, token, now = new Date(), testMode = false }) {
  if (!store) return { status: 503, body: { code: 'unavailable' } };
  const member = await memberFromLink(store, token, now);
  if (!member) return LINK_GONE;
  const plan = await renewalFor(store, member, now);
  if (!plan) return LINK_GONE;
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

/** POST /api/membership/dues: opens Stripe Checkout for one year of dues. */
async function payDues({ config, stripe, store, body, now = new Date(), log = () => {} }) {
  if (!store || !stripe) return { status: 503, body: { code: 'unavailable' } };
  const member = await memberFromLink(store, body?.link, now);
  if (!member) return LINK_GONE;
  const plan = await renewalFor(store, member, now);
  if (!plan) return LINK_GONE;
  const lang = member.language === 'fr' ? 'fr' : 'en';
  // One payable page at a time: an open one for the same period is reused; a paid one is recorded.
  if (member.stripeSessionId) {
    let previous = null;
    try {
      previous = await stripe.checkout.sessions.retrieve(member.stripeSessionId);
    } catch (error) {
      log(`dues: earlier session for ${member.number} unreadable: ${error.message}`);
    }
    // Paid for this same period (the webhook not in yet): record it rather than charge again.
    // A paid session for an earlier period is history and doesn't block the next renewal.
    if (previous && settled(previous) && previous.metadata?.purpose === 'dues' && previous.metadata?.periodThrough === plan.periodThrough) {
      await markMembershipPaid({ store, session: previous, now, sendEmail: false }).catch(() => {});
      return { status: 409, body: { code: 'already_paid' } };
    }
    if (previous?.status === 'open' && previous.metadata?.purpose === 'dues' && previous.metadata?.periodThrough === plan.periodThrough && previous.url) {
      return { status: 201, body: { number: member.number, checkoutUrl: previous.url } };
    }
    if (previous?.status === 'open') {
      try {
        await stripe.checkout.sessions.expire(previous.id);
      } catch (error) {
        log(`dues: could not close the earlier session for ${member.number}: ${error.message}`);
        return { status: 503, body: { code: 'unavailable' } };
      }
    }
  }
  let session;
  try {
    session = await checkout(stripe, {
      member, language: lang, siteUrl: config.siteUrl, now,
      lines: [lineItem(ITEM_NAMES[lang].dues(longDate(plan.periodThrough, lang)), plan.cents)],
      metadata: {
        purpose: 'dues', paymentKind: 'Annual dues', periodFrom: plan.periodFrom, periodThrough: plan.periodThrough,
        lines: JSON.stringify([['dues', plan.cents, plan.periodThrough]]),
      },
    });
  } catch (error) {
    log(`dues checkout failed for ${member.number}: ${error.message}`);
    return { status: 503, body: { code: 'unavailable' } };
  }
  await store.updateMember(member.id, { stripeSessionId: session.id });
  return { status: 201, body: { number: member.number, checkoutUrl: session.url } };
}

/** POST /api/volunteer: saves the application (Status New) and sends the "we received it" email. */
async function applyToVolunteer({ store, send, body, now = new Date(), log = () => {} }) {
  if (!store) return { status: 503, body: { code: 'unavailable' } };
  if (isRobot(body)) return { status: 201, body: { reference: newVolunteerReference() } };
  const { record, missing } = cleanVolunteer(body);
  if (missing.length) return bad('missing_fields', { fields: missing });
  const volunteer = await store.createVolunteer({ ...record, reference: newVolunteerReference(), status: 'New', submittedOn: now.toISOString() });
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
      if (status !== member.status) {
        // eslint-disable-next-line no-await-in-loop
        await store.updateMember(member.id, { status });
        report.statusChanges += 1;
      }
      const due = reminderDue(member, settings, day);
      const fee = renewalFees.find((f) => f.label === member.type);
      if (due && fee?.duesCents) {
        // Both reminders share one link, valid 45 days from the latest reminder.
        const keep = member.reminderToken && isLive(member.reminderTokenExpires, now);
        const token = keep ? member.reminderToken : newToken();
        const expires = new Date(Math.max(new Date(member.reminderTokenExpires || 0).getTime(), now.getTime() + REMINDER_LINK_DAYS * 86400 * 1000)).toISOString();
        // eslint-disable-next-line no-await-in-loop
        await store.updateMember(member.id, { reminderToken: token, reminderTokenExpires: expires });
        // eslint-disable-next-line no-await-in-loop
        await send('reminder', { member, when: due.kind, cents: fee.duesCents, url: duesUrl(config.siteUrl, token, member.language) });
        // eslint-disable-next-line no-await-in-loop
        await store.updateMember(member.id, { remindersSent: [member.remindersSent, due.key].filter(Boolean).join(',') });
        report.reminders += 1;
      }
      if (member.duesLinkPending) {
        // A dues link email that failed when asked for: send it again (a fresh link if it ran out).
        // eslint-disable-next-line no-await-in-loop
        const token = await issueDuesLink(store, member, now);
        // eslint-disable-next-line no-await-in-loop
        await send('duesLink', { member, url: duesUrl(config.siteUrl, token, member.language) });
        // eslint-disable-next-line no-await-in-loop
        await store.updateMember(member.id, { duesLinkPending: false });
        report.linksResent += 1;
      }
    } catch (error) {
      report.errors += 1;
      log(`membership task for ${member.number} failed: ${error.message}`);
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
