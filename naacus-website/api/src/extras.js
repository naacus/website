'use strict';

// Session choices and conference items, checked on the server against the committee's lists.
//
// Sessions: only sessions with "Sign up" ticked are chosen; Masses, prayer, keynotes and meals
// are for everyone and never stored. A person picks at most one session per time slot (same day
// and start time) and may pick none ("No session"). A session must be open to the person's age
// group and, on a day pass, fall on one of the chosen days. When a session is full, the person
// joins its waiting list if it has one; otherwise the order is refused with session_full.
//
// Items: sold only with registration; option (size) required when the item has options;
// stock counts items held by unpaid orders as well as paid ones.

const { groupOf, todayInPhiladelphia } = require('./catalog');

const MAX_ITEM_LINES = 20;
const MAX_ITEM_QUANTITY = 99;

const slotKey = (session) => `${session.day} ${session.start}`;
const optionKey = (itemId, option) => `${itemId}|${option || ''}`;

/** Sessions a person may choose, given their type and the days they attend (null = every day). */
function sessionsOpenTo(event, typeId, days) {
  const group = groupOf(typeId);
  if (!group) return [];
  // Children have their own programme: they choose only sessions the committee opens to Children.
  const openToGroup = (s) => s.openTo.includes(group) || (group !== 'children' && s.openTo.includes('everyone'));
  return event.sessions.filter((s) => s.signUp
    && openToGroup(s)
    && (!days || days.includes(s.day)));
}

/** Seats left in a session; null = no limit. */
function sessionLeft(session, sessionsTaken) {
  return session.capacity ? Math.max(0, session.capacity - (sessionsTaken[session.id] || 0)) : null;
}

/**
 * Checks body.attendees[i].sessions and body.items against the lists and today's stock.
 * Returns { errors, choices: [{ position, session, status }], items: [{ item, option, quantity }] }.
 */
function validateExtras(body, order, event, { sessionsTaken = {}, now = new Date() } = {}) {
  const errors = [];
  const add = (field, code) => errors.push({ field, code });
  const rawAttendees = Array.isArray(body?.attendees) ? body.attendees : [];
  const days = order.pass === 'day' ? order.days : null;

  // ---- sessions ----
  const choices = [];
  const seatsWanted = {};
  order.attendees.forEach((attendee, i) => {
    const raw = rawAttendees[i]?.sessions;
    if (raw === undefined || raw === null) return;
    const field = `attendees.${i}.sessions`;
    if (!Array.isArray(raw) || raw.length > 40) { add(field, 'invalid'); return; }
    const allowed = sessionsOpenTo(event, attendee.type, days);
    const slots = new Set();
    [...new Set(raw)].forEach((id) => {
      const session = allowed.find((s) => s.id === id);
      if (!session) { add(field, 'not_offered'); return; }
      if (slots.has(slotKey(session))) { add(field, 'same_time'); return; }
      slots.add(slotKey(session));
      choices.push({ position: attendee.position, session });
      seatsWanted[session.id] = (seatsWanted[session.id] || 0) + 1;
    });
  });
  // Seats are given in attendee order; the rest of a full session goes to its waiting list.
  const seatsGiven = {};
  choices.forEach((choice) => {
    const left = sessionLeft(choice.session, sessionsTaken);
    const given = seatsGiven[choice.session.id] || 0;
    if (left === null || given < left) {
      choice.status = 'held';
      seatsGiven[choice.session.id] = given + 1;
    } else if (choice.session.waitingList) {
      choice.status = 'waiting';
    } else {
      add(`sessions.${choice.session.id}`, 'session_full');
    }
  });

  // ---- items ----
  const items = [];
  const rawItems = body?.items;
  if (rawItems !== undefined && rawItems !== null) {
    if (!Array.isArray(rawItems) || rawItems.length > MAX_ITEM_LINES) {
      add('items', 'invalid');
    } else {
      const today = todayInPhiladelphia(now);
      const wanted = {};
      rawItems.forEach((raw, i) => {
        const field = `items.${i}`;
        const item = event.items.find((it) => it.id === raw?.id);
        if (!item || (item.salesEnd && today > item.salesEnd)) { add(field, 'not_offered'); return; }
        const option = item.options.length ? raw.option : '';
        if (item.options.length && !item.options.includes(option)) { add(field, 'option_required'); return; }
        const quantity = raw.quantity;
        if (!Number.isInteger(quantity) || quantity < 1) { add(field, 'invalid'); return; }
        const key = optionKey(item.id, option);
        wanted[key] = (wanted[key] || 0) + quantity;
        // Items are pre-orders, made in the quantities ordered: no stock and no per-order limit,
        // only a guard against a mistyped quantity.
        const perItem = Object.entries(wanted).filter(([k]) => k.startsWith(`${item.id}|`)).reduce((sum, [, n]) => sum + n, 0);
        if (perItem > MAX_ITEM_QUANTITY) { add(field, 'too_many'); return; }
        const line = items.find((l) => l.item.id === item.id && l.option === option);
        if (line) line.quantity += quantity;
        else items.push({ item, option, quantity });
      });
    }
  }

  return { errors, choices, items };
}

module.exports = { validateExtras, sessionsOpenTo, sessionLeft, optionKey, slotKey, MAX_ITEM_QUANTITY };
