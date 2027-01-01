// Conference registration (/2027/register): server calls, the draft kept while the visitor
// fills the steps, and the browser-side checks. The server (api/src/validation.js) runs every
// rule again and decides; these checks only make the form quicker to fill.

import { COMMUNITY_OTHER } from './communities2027';

export const REGISTRATION_PATH = '/2027/register';
export const CONFIRMATION_PATH = '/2027/register/confirmation';
const DRAFT_KEY = 'naacus27-registration-draft';

export const TYPE_ORDER = ['adult', 'senior', 'young_adult', 'youth', 'child', 'infant', 'clergy'];
export const DIETARY = ['none', 'vegetarian', 'vegan', 'halal', 'gluten_free', 'allergy'];
export const LIMITS = {
  name: 60, badgeName: 30, email: 254, parish: 80, diocese: 80, communityOther: 60, dietaryNote: 120,
  accessibility: 200, city: 80, chapter: 80, groupName: 80, emergencyName: 80, region: 80,
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[0-9+().\-\s]{7,30}$/;
// Allowed characters, and at least seven of them digits (same as the server).
const isPhone = (value) => PHONE_RE.test(value) && (value.match(/[0-9]/g) || []).length >= 7;
const PROMO_RE = /^[A-Za-z0-9_-]{1,40}$/;

async function request(path, options = {}) {
  try {
    const res = await fetch(path, {
      ...options,
      headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    });
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, body };
  } catch {
    return { ok: false, status: 0, body: { code: 'network' } };
  }
}

export const fetchCatalog = () => request('/api/registration/catalog');
export const submitOrder = (payload) => request('/api/registration/orders', { method: 'POST', body: JSON.stringify(payload) });
export const fetchOrderStatus = (number, session) => request(
  `/api/registration/orders/${encodeURIComponent(number)}?session=${encodeURIComponent(session)}`,
);
export const cancelOrder = (number, session) => request(
  `/api/registration/orders/${encodeURIComponent(number)}/cancel`,
  { method: 'POST', body: JSON.stringify({ session }) },
);

// The Checkout session the payer is at, so "Back" at Stripe can release their places at once.
const CHECKOUT_KEY = 'naacus27-open-checkout';
export function rememberCheckout(number, session) {
  try { window.sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify({ number, session })); } catch { /* ignore */ }
}
/** The Checkout the payer left for, if its outcome isn't known yet (kept until it is). */
export function openCheckout() {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(CHECKOUT_KEY) || 'null');
    return saved && typeof saved.number === 'string' && typeof saved.session === 'string' ? saved : null;
  } catch {
    return null;
  }
}
export function forgetCheckout() {
  try { window.sessionStorage.removeItem(CHECKOUT_KEY); } catch { /* ignore */ }
}
/** Hands the order lookup to the confirmation page without putting it in the address. */
export function handOverLookup(number, session) {
  window.__naacusOrderLookup = { order: number, session };
  try { window.sessionStorage.setItem(LOOKUP_KEY, JSON.stringify(window.__naacusOrderLookup)); } catch { /* memory copy */ }
}

// public/index.html moves ?order=&session= off the confirmation page's address before Google
// Analytics starts, so the lookup credential never reaches analytics. It is read back here.
const LOOKUP_KEY = 'naacus27-order-lookup';
export function readOrderLookup(search) {
  const params = new URLSearchParams(search);
  if (params.get('order') && params.get('session')) return { number: params.get('order'), session: params.get('session') };
  const valid = (saved) => saved && typeof saved.order === 'string' && typeof saved.session === 'string';
  if (valid(window.__naacusOrderLookup)) return { number: window.__naacusOrderLookup.order, session: window.__naacusOrderLookup.session };
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(LOOKUP_KEY) || 'null');
    if (valid(saved)) return { number: saved.order, session: saved.session };
  } catch {
    // ignore
  }
  return { number: '', session: '' };
}

export const emptyAttendee = (type) => ({
  type, firstName: '', lastName: '', badgeName: '', email: '', parish: '', diocese: '',
  // Ethnic community (optional): a country code from communities2027.js, 'other' or 'prefer_not'.
  community: '', communityOther: '',
  dietary: 'none', dietaryNote: '', accessibility: '',
  // Session answers by time slot: { '2027-07-30-1100': 12 }, or 'none' for no session at that time.
  sessionAnswers: {},
});

/**
 * Which wording of the terms a draft's acceptance refers to. Raise it when the terms text changes, so a
 * draft saved before the change asks for the box to be ticked again (2: photo notice, January 2027).
 */
export const TERMS_TEXT = 2;

export const emptyDraft = (language = 'en') => ({
  pass: 'full',
  days: [],
  tickets: {},
  attendees: [],
  payer: {
    firstName: '', lastName: '', email: '', phone: '', country: 'US', region: '', city: '',
    chapter: '', groupName: '', language, attending: false,
  },
  emergency: { name: '', phone: '' },
  termsAccepted: false,
  termsText: TERMS_TEXT,
  promoCode: '',
  items: [],
});

/** The draft survives Back, reloads and the round trip to Stripe, until the tab is closed. */
export function loadDraft(language) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) || 'null');
    if (saved && typeof saved === 'object' && saved.payer) {
      const { photoConsent, ...rest } = saved; // asked before January 2027, no longer part of the form
      const draft = { ...emptyDraft(language), ...rest };
      if (rest.termsText !== TERMS_TEXT) return { ...draft, termsAccepted: false, termsText: TERMS_TEXT };
      return draft;
    }
  } catch {
    // ignore unreadable drafts
  }
  return emptyDraft(language);
}

export function saveDraft(draft) {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // storage full or blocked: the form still works, it just won't survive a reload
  }
}

export function clearDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

export const ticketCount = (tickets) => TYPE_ORDER.reduce((sum, id) => sum + (tickets[id] || 0), 0);

/**
 * One attendee card per ticket, in ticket-type order. Cards already filled in keep their
 * details when the visitor changes the counts.
 */
export function syncAttendees(tickets, attendees) {
  const pool = {};
  attendees.forEach((a) => { (pool[a.type] = pool[a.type] || []).push(a); });
  const next = [];
  TYPE_ORDER.forEach((type) => {
    for (let i = 0; i < (tickets[type] || 0); i += 1) {
      next.push((pool[type] && pool[type][i]) || emptyAttendee(type));
    }
  });
  return next;
}

const unitPrice = (catalog, type, pass) => catalog?.types?.find((t) => t.id === type)?.prices?.[pass] ?? null;

/** Order lines and total from the server's price list (display only; the server recomputes). */
export function orderLines(catalog, draft) {
  const lines = TYPE_ORDER
    .filter((type) => (draft.tickets[type] || 0) > 0)
    .map((type) => {
      const quantity = draft.tickets[type];
      // A day pass costs the day price for each day chosen (same as the server).
      const days = draft.pass === 'day' ? Math.max(1, (draft.days || []).length) : 1;
      const unit = (unitPrice(catalog, type, draft.pass) || 0) * days;
      return { type, quantity, unit, amount: unit * quantity };
    });
  const itemLines = itemOrderLines(catalog, draft);
  const ticketTotal = lines.reduce((sum, line) => sum + line.amount, 0);
  return {
    lines,
    itemLines,
    total: ticketTotal + itemLines.reduce((sum, line) => sum + line.amount, 0),
    count: ticketCount(draft.tickets),
    itemCount: itemLines.reduce((sum, line) => sum + line.quantity, 0),
  };
}

/**
 * A saved draft checked against today's catalog: ticket types, passes, days and items the
 * committee no longer offers are taken out. Returns { draft, removed }.
 */
export function reconcileDraft(draft, catalog) {
  let removed = false;
  const passes = catalog?.passes || [];
  let { pass } = draft;
  if (passes.length && !passes.includes(pass)) { pass = passes[0]; removed = true; }
  const days = pass === 'day' ? (draft.days || []).filter((d) => (catalog.dayPassDays || []).includes(d)) : (draft.days || []);
  if (days.length !== (draft.days || []).length) removed = true;
  const tickets = { ...draft.tickets };
  TYPE_ORDER.forEach((type) => {
    if ((tickets[type] || 0) > 0 && unitPrice(catalog, type, pass) === null) { tickets[type] = 0; removed = true; }
  });
  const items = (draft.items || []).filter((line) => {
    const item = catalog?.items?.find((it) => it.id === line.id);
    const option = item?.options?.find((o) => o.value === line.option);
    const ok = item && (item.options.length ? Boolean(option) : !line.option);
    if (!ok) removed = true;
    return ok;
  });
  if (!removed) return { draft, removed };
  return { removed, draft: { ...draft, pass, days, tickets, items, attendees: syncAttendees(tickets, draft.attendees) } };
}

/** Conference items in the draft, priced from the server's list (display only). */
export function itemOrderLines(catalog, draft) {
  return (draft.items || [])
    .map((line) => {
      const item = catalog?.items?.find((it) => it.id === line.id);
      return item ? { ...line, item, unit: item.priceCents, amount: item.priceCents * line.quantity } : null;
    })
    .filter(Boolean);
}

/** Items in the order of one item, all options together. */
export const itemTotal = (draft, id) => (draft.items || []).filter((l) => l.id === id).reduce((sum, l) => sum + l.quantity, 0);

/** How many of one item and option are in the order. */
export const itemQuantity = (draft, id, option = '') => (draft.items || [])
  .filter((l) => l.id === id && (l.option || '') === (option || '')).reduce((sum, l) => sum + l.quantity, 0);

/** Items are pre-orders: no stock and no per-order limit, only the server's guard against a mistyped quantity. */
export const MAX_ITEM_QUANTITY = 99;

/** Whether one more of this item (and option) may be added. */
export function canAddItem(catalog, draft, id, option = '') {
  const item = catalog?.items?.find((it) => it.id === id);
  if (!item) return false;
  if (item.options.length && !item.options.some((o) => o.value === option)) return false;
  return itemTotal(draft, id) < MAX_ITEM_QUANTITY;
}

/** The order's item lines with one line set to a quantity, keeping the lines' order (0 removes it). */
export function setItemLine(lines, id, option, quantity) {
  const key = (l) => l.id === id && (l.option || '') === (option || '');
  const at = (lines || []).findIndex(key);
  if (quantity <= 0) return (lines || []).filter((l) => !key(l));
  const line = { id, option: option || '', quantity };
  if (at === -1) return [...(lines || []), line];
  return lines.map((l, i) => (i === at ? line : l));
}

/** Whole days from today in Philadelphia to a YYYY-MM-DD day (0 = today). */
export function daysUntil(yyyyMmDd, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return Math.round((Date.parse(`${yyyyMmDd}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

// ---- sessions ----

const GROUP_BY_TYPE = { adult: 'adults', senior: 'adults', young_adult: 'adults', clergy: 'adults', youth: 'youth', child: 'children' };

/** A DOM-safe key for a time slot: 2027-07-30-1100. */
export const slotId = (session) => `${session.day}-${session.start.replace(':', '')}`;

/**
 * The time slots a person answers: sessions with sign-up, open to their age group, on the days
 * they attend, grouped by day and start time. Same rules as api/src/extras.js. Children choose
 * only sessions the committee opened to Children; infants choose nothing.
 */
export function slotsFor(catalog, attendee, draft) {
  const group = GROUP_BY_TYPE[attendee.type];
  if (!group) return [];
  const days = draft.pass === 'day' ? draft.days : null;
  const open = (s) => s.openTo.includes(group) || (group !== 'children' && s.openTo.includes('everyone'));
  const slots = [];
  (catalog?.sessions || [])
    .filter((s) => s.signUp && open(s) && (!days || days.includes(s.day)))
    .forEach((s) => {
      const id = slotId(s);
      let slot = slots.find((x) => x.id === id);
      if (!slot) {
        slot = { id, day: s.day, start: s.start, end: s.end, sessions: [] };
        slots.push(slot);
      }
      slot.sessions.push(s);
      // The slot ends with its latest session; an end at or before the start is after midnight.
      const endKey = (end) => (end && end <= s.start ? `~${end}` : end); // "~" sorts after any HH:MM
      if (s.end && (!slot.end || endKey(s.end) > endKey(slot.end))) slot.end = s.end;
    });
  return slots.sort((a, b) => a.id.localeCompare(b.id));
}

/** A person's valid answer for a slot: a session id, 'none', or null when unanswered. */
export function answerOf(attendee, slot) {
  const answer = attendee.sessionAnswers?.[slot.id];
  if (answer === 'none') return 'none';
  const session = slot.sessions.find((x) => x.id === answer);
  if (!session) return null;
  return session.full && !session.waitingList ? null : session.id;
}

/** How many of a person's slots are answered, and how many there are. */
export function sessionProgress(catalog, attendee, draft) {
  const slots = slotsFor(catalog, attendee, draft);
  return { answered: slots.filter((slot) => answerOf(attendee, slot) !== null).length, total: slots.length };
}

/** The sessions a person chose, in schedule order. */
export function chosenSessions(catalog, attendee, draft) {
  return slotsFor(catalog, attendee, draft)
    .map((slot) => {
      const id = answerOf(attendee, slot);
      return typeof id === 'number' ? slot.sessions.find((x) => x.id === id) : null;
    })
    .filter(Boolean);
}

export const formatMoney = (cents, currency = 'usd', language = 'en') => new Intl.NumberFormat(
  language.startsWith('fr') ? 'fr-CA' : 'en-US',
  { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 },
).format(cents / 100);

const typeIsAdult = (catalog, type) => Boolean(catalog?.types?.find((t) => t.id === type)?.adult);

/** Browser-side checks for one step: { 'attendees.2.lastName': 'required', ... } */
export function validateStep(step, draft, catalog) {
  const errors = {};
  const add = (field, code) => { if (!errors[field]) errors[field] = code; };
  const text = (field, value, max, required) => {
    const v = (value || '').trim();
    if (!v && required) add(field, 'required');
    else if (v.length > max) add(field, 'too_long');
    return v;
  };

  if (step === 1) {
    const count = ticketCount(draft.tickets);
    if (count === 0) add('tickets', 'required');
    else if (count > (catalog?.maxTickets || 20)) add('tickets', 'too_many');
    const adults = TYPE_ORDER.filter((t) => typeIsAdult(catalog, t)).reduce((s, t) => s + (draft.tickets[t] || 0), 0);
    if (count > adults && adults === 0) add('tickets', 'guardian_required');
    if (draft.pass === 'day' && !draft.days.length) add('days', 'required');
  }

  if (step === 2) {
    draft.attendees.forEach((a, i) => {
      const f = (name) => `attendees.${i}.${name}`;
      text(f('firstName'), a.firstName, LIMITS.name, true);
      text(f('lastName'), a.lastName, LIMITS.name, true);
      text(f('badgeName'), a.badgeName, LIMITS.badgeName, false);
      const email = text(f('email'), a.email, LIMITS.email, typeIsAdult(catalog, a.type));
      if (email && !EMAIL_RE.test(email)) add(f('email'), 'invalid');
      text(f('parish'), a.parish, LIMITS.parish, false);
      text(f('diocese'), a.diocese, LIMITS.diocese, false);
      if (a.community === COMMUNITY_OTHER) text(f('communityOther'), a.communityOther, LIMITS.communityOther, false);
      if (a.dietary === 'allergy') text(f('dietaryNote'), a.dietaryNote, LIMITS.dietaryNote, true);
      text(f('accessibility'), a.accessibility, LIMITS.accessibility, false);
    });
  }

  if (step === 3) {
    draft.attendees.forEach((a, i) => {
      slotsFor(catalog, a, draft).forEach((slot) => {
        if (answerOf(a, slot) === null) add(`attendees.${i}.slot.${slot.id}`, 'choose_session');
      });
    });
  }

  if (step === 4) {
    const p = draft.payer;
    text('payer.firstName', p.firstName, LIMITS.name, true);
    text('payer.lastName', p.lastName, LIMITS.name, true);
    const email = text('payer.email', p.email, LIMITS.email, true);
    if (email && !EMAIL_RE.test(email)) add('payer.email', 'invalid');
    const phone = text('payer.phone', p.phone, 30, true);
    if (phone && !isPhone(phone)) add('payer.phone', 'invalid');
    if (!p.country) add('payer.country', 'required');
    if ((p.country === 'US' || p.country === 'CA') && !p.region) add('payer.region', 'required');
    if (p.country === 'OTHER') text('payer.region', p.region, LIMITS.region, false);
    text('payer.city', p.city, LIMITS.city, true);
    text('payer.chapter', p.chapter, LIMITS.chapter, false);
    text('payer.groupName', p.groupName, LIMITS.groupName, false);
    text('emergency.name', draft.emergency.name, LIMITS.emergencyName, true);
    const ePhone = text('emergency.phone', draft.emergency.phone, 30, true);
    if (ePhone && !isPhone(ePhone)) add('emergency.phone', 'invalid');
    const adults = TYPE_ORDER.filter((t) => typeIsAdult(catalog, t)).reduce((s, t) => s + (draft.tickets[t] || 0), 0);
    const digits = (v) => (v || '').replace(/\D/g, '');
    if (p.attending && adults === 1 && ePhone && digits(ePhone) === digits(phone)) add('emergency.phone', 'same_as_payer');
  }

  if (step === 5) {
    if (!draft.termsAccepted) add('termsAccepted', 'required');
    const code = (draft.promoCode || '').trim();
    if (code && !PROMO_RE.test(code)) add('promoCode', 'invalid');
  }

  return errors;
}

/** Which step a server error belongs to, so the visitor lands where the fix is. */
export function stepOfField(field) {
  if (field.startsWith('tickets') || field === 'pass' || field === 'days') return 1;
  if (field.startsWith('sessions') || /^attendees\.\d+\.(sessions|slot)/.test(field)) return 3;
  if (field.startsWith('attendees')) return 2;
  if (field === 'promoCode' || field === 'termsAccepted' || field.startsWith('items')) return 5;
  return 4;
}

/** What the browser sends: choices and details only, never an amount. */
export function toPayload(draft, catalog) {
  return {
    pass: draft.pass,
    days: draft.pass === 'day' ? draft.days : [],
    tickets: Object.fromEntries(TYPE_ORDER.filter((t) => draft.tickets[t] > 0).map((t) => [t, draft.tickets[t]])),
    attendees: draft.attendees.map((attendee) => {
      const { sessionAnswers, ...a } = attendee;
      return {
        ...a,
        community: a.community || '',
        communityOther: a.community === COMMUNITY_OTHER ? a.communityOther : '',
        dietaryNote: a.dietary === 'allergy' ? a.dietaryNote : '',
        sessions: chosenSessions(catalog, attendee, draft).map((session) => session.id),
      };
    }),
    items: (draft.items || []).filter((line) => line.quantity > 0).map(({ id, option, quantity }) => ({ id, option: option || '', quantity })),
    payer: draft.payer,
    emergency: draft.emergency,
    termsAccepted: draft.termsAccepted,
    promoCode: (draft.promoCode || '').trim(),
  };
}

/** A DOM id for a field path: attendees.2.lastName → reg-attendees-2-lastName */
export const fieldId = (field) => `reg-${field.replace(/\./g, '-')}`;
