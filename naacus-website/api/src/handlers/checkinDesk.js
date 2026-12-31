'use strict';

// The check-in desk at www.naacus.org/2027/checkin. Volunteers sign in with a Microsoft account
// (Static Web Apps' built-in Microsoft Entra ID sign-in); the committee lists who may use the desk
// in the "Registration settings" list, one row per volunteer: Title "CheckinVolunteer", Value the
// volunteer's sign-in email. Data stays in the Attendees list, so the SharePoint views keep working.

const VOLUNTEER_SETTING = 'CheckinVolunteer';
const VOLUNTEERS_MS = 60 * 1000;
const NUMBER_RE = /^NAACUS27-[A-Z0-9]{4,10}$/;
const volunteerCache = new WeakMap();
const { itemsToHandOut } = require('../checkin');

/** Who is signed in, from the header Static Web Apps adds (clients can't set it themselves). */
function principalOf(header) {
  if (!header) return null;
  try {
    const p = JSON.parse(Buffer.from(header, 'base64').toString('utf8'));
    const email = String(p.userDetails || '').trim().toLowerCase();
    if (p.identityProvider !== 'aad' || !email) return null;
    return { email };
  } catch {
    return null;
  }
}

/** Volunteer emails from the settings rows (several emails in one row are allowed). */
const volunteersOf = (rows) => new Set(rows
  .filter((row) => String(row.Title || '').trim() === VOLUNTEER_SETTING)
  .flatMap((row) => String(row.Value || '').toLowerCase().split(/[\s,;]+/))
  .filter((email) => email.includes('@')));

async function volunteers(store, now) {
  const hit = volunteerCache.get(store);
  if (hit && now - hit.at < VOLUNTEERS_MS) return hit.set;
  const set = volunteersOf(await store.readSettings());
  volunteerCache.set(store, { at: now, set });
  return set;
}

/** null when allowed, otherwise the reply. */
async function refuse({ store, principal, now = Date.now() }) {
  if (!store) return { status: 503, body: { code: 'unavailable' } };
  if (!principal) return { status: 401, body: { code: 'sign_in' } };
  if (!(await volunteers(store, now)).has(principal.email)) return { status: 403, body: { code: 'not_volunteer', email: principal.email } };
  return null;
}

/** GET /api/checkin/me */
async function whoAmI({ store, principal, now }) {
  const no = await refuse({ store, principal, now });
  if (no && no.status !== 403) return no;
  return { status: 200, body: { email: principal.email, allowed: !no } };
}

/** One paid item line as the desk shows it: handed out (PickedUp), when, and by which volunteer. */
const itemLine = (row) => ({
  id: row.id, label: row.label, itemId: row.itemId, option: row.option || '', quantity: row.quantity,
  pickedUp: Boolean(row.pickedUp), pickedUpAt: row.pickedUp ? row.pickedUpAt || row.changedAt || null : null,
  pickedUpBy: row.pickedUp ? row.pickedUpBy || null : null,
});

const ACTIVITY_DAYS = 7;
const SUMMARY = {
  checkedIn: (e) => `${e.person} checked in`,
  checkInUndone: (e) => `Check-in undone: ${e.person}`,
  itemHandedOut: (e) => `${e.item} handed out`,
  itemUndone: (e) => `Hand-out undone: ${e.item}`,
  itemsGiven: (e) => `Items given: ${e.person}`,
  itemsUndone: (e) => `Items given undone: ${e.person}`,
  badgePrinted: (e) => `Badge printed: ${e.person}`,
  badgeReprinted: (e) => `Badge reprinted: ${e.person}`,
  badgeCancelled: (e) => `Print cancelled: ${e.person}`,
  detailsCorrected: (e) => `Details corrected: ${e.person}`,
};

/**
 * One row in the Check-in log (who, what, when), after the change is saved. Never stops the save:
 * a log that can't be written leaves the check-in or hand-out as it is.
 */
const LOG_WAIT_MS = 3000;
async function record(store, entry, log = () => {}, waitMs = LOG_WAIT_MS) {
  if (!store.appendCheckinLog) return;
  let timer;
  // The save is answered within waitMs even if SharePoint is slow: the write goes on meanwhile.
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve('late'), waitMs); });
  const write = store.appendCheckinLog({ ...entry, summary: SUMMARY[entry.action](entry) })
    .then(() => staleActivity(store))
    .catch((error) => log(`check-in log not written (${entry.action} ${entry.orderNumber}): ${error.message}`));
  if (await Promise.race([write.then(() => 'done'), late]) === 'late') {
    log(`check-in log slow (${entry.action} ${entry.orderNumber}): answered before it finished`);
  }
  clearTimeout(timer);
}

const firstPerson = (people) => people.reduce((a, p) => (!a || Number(p.position) < Number(a.position) ? p : a), null);

/**
 * Each registration's first person carries its items: the one-line summary (payment writes it but
 * never lets a failure there block the payment, so a missing one is worked out again) and the
 * paid lines, each handed out on its own (approved mockup "hand out item by item").
 */
function withItems(people, itemOrders) {
  const byOrder = new Map();
  itemOrders.filter((i) => i.status === 'paid')
    .forEach((item) => byOrder.set(item.orderNumber, [...(byOrder.get(item.orderNumber) || []), item]));
  const first = new Map();
  people.forEach((p) => {
    const holder = first.get(p.orderNumber);
    if (!holder || Number(p.position) < Number(holder.position)) first.set(p.orderNumber, p);
  });
  return people.map((p) => {
    const lines = byOrder.get(p.orderNumber) || [];
    if (first.get(p.orderNumber) !== p || !lines.length) return p;
    // "Items given" follows the lines as read now, whatever the saved flag says.
    return {
      ...p,
      itemsToHandOut: p.itemsToHandOut || itemsToHandOut(lines),
      itemsGiven: lines.every((l) => l.pickedUp),
      itemLines: lines.map(itemLine).sort((a, b) => a.label.localeCompare(b.label)),
    };
  });
}

/**
 * The first person's "Items given" follows the lines: ticked once every line is handed out. Read
 * again after writing, so two volunteers saving lines at once end on what the lines say.
 */
async function syncItemsSummary(store, number, principal, at) {
  let result = null;
  for (let pass = 0; pass < 3; pass += 1) {
    // eslint-disable-next-line no-await-in-loop
    const [people, rows] = await Promise.all([store.listCheckin(number), store.getItemOrders(number)]);
    const holder = firstPerson(people);
    const lines = rows.filter((r) => r.status === 'paid');
    if (!holder || !lines.length) return null;
    const all = lines.every((r) => r.pickedUp);
    const patch = {};
    if (!holder.itemsToHandOut) patch.itemsToHandOut = itemsToHandOut(lines);
    if (all !== Boolean(holder.itemsGiven)) {
      Object.assign(patch, all ? { itemsGiven: true, itemsGivenAt: at, itemsGivenBy: principal.email } : { itemsGiven: false, itemsGivenAt: null, itemsGivenBy: null });
    }
    result = { ...holder, ...patch, itemLines: lines.map(itemLine).sort((a, b) => a.label.localeCompare(b.label)) };
    if (!Object.keys(patch).length) return result;
    // eslint-disable-next-line no-await-in-loop
    await store.updateCheckin(holder.id, patch);
  }
  return result;
}

/**
 * GET /api/checkin/attendees[?number=] — paid registrations only. "Paid" is read from the Orders
 * list: the copy on each attendee row is written first and may be ahead of the order.
 */
async function listAttendees({ store, principal, number = '', now }) {
  const no = await refuse({ store, principal, now });
  if (no) return no;
  const wanted = String(number || '').trim().toUpperCase();
  if (wanted && !NUMBER_RE.test(wanted)) return { status: 400, body: { code: 'invalid_number' } };
  if (wanted) {
    const [order, people, items] = await Promise.all([store.getOrder(wanted), store.listCheckin(wanted), store.getItemOrders(wanted)]);
    return { status: 200, body: { attendees: order?.status === 'paid' ? withItems(people, items) : [] } };
  }
  const [paid, people, items] = await Promise.all([store.listPaidOrderNumbers(), store.listCheckin(null), store.listPaidItemOrders()]);
  return { status: 200, body: { attendees: withItems(people.filter((p) => paid.has(p.orderNumber)), items) } };
}

/**
 * POST /api/checkin/attendees/{id} with { checkedIn?: boolean, itemsGiven?: boolean, badgePrinted?: true }.
 * badgePrinted: the desk computer printed this person's badge (again, for a reprint): the time and
 * volunteer are saved each time. reason (a reprint only): lost, damaged, details, printing or other.
 */
const REPRINT_REASONS = ['lost', 'damaged', 'details', 'printing', 'other'];
const PRINTED_FIELDS = ['firstName', 'lastName', 'badgeName', 'parish', 'diocese'];
const RETRY_MS = 2 * 60 * 1000;
const PRINT_ID_RE = /^[A-Za-z0-9-]{8,40}$/;
// BadgePrintId holds "current~lastCancelled~history": the print now on record, the last one put
// back, and the badges before it, newest first ("id|time|volunteer" joined by "^"): putting prints
// back one after another restores each earlier badge in turn. "=" ends the value when nothing was
// printed since the last put back. Kept within SharePoint's 255 characters (oldest dropped first,
// after a dozen or so reprints).
// An entry without a time is a badge made before a details correction: its ID still recognises a
// retry, but it is never restored as a valid badge.
// Stored compactly so a long run of reprints fits: print IDs by their first 12 characters (random
// enough to tell a person's prints apart) and times as seconds in base 36.
const shortId = (id) => String(id || '').slice(0, 12);
const sameId = (a, b) => Boolean(a && b) && shortId(a) === shortId(b);
const packTime = (iso) => (iso ? Math.floor(Date.parse(iso) / 1000).toString(36) : '');
const unpackTime = (text) => {
  if (ISO_RE.test(text)) return text;
  if (!/^[0-9a-z]{5,8}$/.test(text)) return '';
  return new Date(parseInt(text, 36) * 1000).toISOString();
};
const parseEntry = (text) => {
  const [id = '', at = '', by = ''] = String(text || '').split('|');
  if (!PRINT_ID_RE.test(id)) return null;
  const time = unpackTime(at);
  return time ? { id, at: time, by } : { id, at: '', by: '' };
};
const printIds = (value) => {
  const [current = '', cancelled = '', rest = '', mark = ''] = String(value || '').split('~');
  const history = rest === '=' ? [] : rest.split('^').map(parseEntry).filter(Boolean);
  return { current, cancelled, history, before: history[0] || null, justCancelled: rest === '=' || mark === '=' };
};
const packIds = (current, cancelled, history, justCancelled = false) => {
  const list = history.map((h) => `${shortId(h.id)}|${packTime(h.at)}|${h.at ? h.by || '' : ''}`);
  const make = () => `${shortId(current)}~${shortId(cancelled)}~${list.join('^')}${justCancelled ? '~=' : ''}`;
  // Still over 255 characters (a very long run of reprints): the oldest go first.
  while (list.length && make().length > 255) list.pop();
  return make().replace(/~~$/, '').replace(/~$/, '');
};
// Times compared at SharePoint's precision (whole seconds): "…:00Z" and "…:00.000Z" are the same.
const ISO_LIKE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const sameTime = (a, b) => {
  if (!a || !b) return !a && !b;
  const [x, y] = [Date.parse(a), Date.parse(b)];
  return Number.isFinite(x) && Number.isFinite(y) ? Math.floor(x / 1000) === Math.floor(y / 1000) : String(a) === String(b);
};
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const EMAIL_RE = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}$/;
// The row as the desk sees it: the store's version tag stays on the server.
const shown = ({ etag, ...person }) => person;

// A version-checked write whose answer was lost (503/504, then 412 on the repeat): if the row now
// holds exactly what was written, it was this write and it counts as saved.
async function landed(error, reread, patch) {
  if (!error?.unsure) return false;
  const row = await reread().catch(() => null);
  return Boolean(row) && Object.entries(patch).every(([key, value]) => (ISO_LIKE.test(String(value ?? '')) ? sameTime(row[key], value) : String(row[key] ?? '') === String(value ?? '')));
}

async function updateAttendee(args) {
  const { body } = args;
  const badge = body?.badgePrinted === true || body?.badgeCancelled === true;
  // Prints and cancels travel alone, so each is version-checked; mixed with a switch, or with each
  // other, they are refused.
  if ((body?.badgePrinted === true && body?.badgeCancelled === true) || (badge && (typeof body?.checkedIn === 'boolean' || typeof body?.itemsGiven === 'boolean'))) {
    return { status: 400, body: { code: 'mixed' } };
  }
  // A check-in switch alone is saved only on the row it was read from: two volunteers tapping at
  // once get one "changed" (and one Undo); the other sees it already done.
  // The same for "items given" (and their Undo).
  if (!badge) return conditionally({ ...args, conditional: true });
  // A print or cancel is saved only on the row it was decided from: if a correction or another
  // print landed in between, it is decided again on the latest row (the print itself still counts).
  return conditionally({ ...args, conditional: true });
}

async function conditionally(args) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      return await updateAttendeeOnce(args);
    } catch (error) {
      if (error.status !== 412) throw error;
    }
  }
  return { status: 409, body: { code: 'changed' } };
}

async function updateAttendeeOnce({ store, principal, id, body, now = Date.now(), log, conditional = false }) {
  const no = await refuse({ store, principal, now });
  if (no) return no;
  if (!/^[A-Za-z0-9-]{1,40}$/.test(String(id || ''))) return { status: 400, body: { code: 'invalid_id' } };
  const wantsCheckin = typeof body?.checkedIn === 'boolean';
  const wantsItems = typeof body?.itemsGiven === 'boolean';
  const wantsBadge = body?.badgePrinted === true;
  // A print that didn't come out (jam, wrong sheet): one badge fewer, and none at all goes back to unprinted.
  const cancelsBadge = body?.badgeCancelled === true;
  if (!wantsCheckin && !wantsItems && !wantsBadge && !cancelsBadge) return { status: 400, body: { code: 'nothing_to_change' } };

  const person = await store.getCheckin(id);
  const order = person && await store.getOrder(person.orderNumber);
  if (!person || order?.status !== 'paid') return { status: 404, body: { code: 'not_found' } };
  // An Undo names the action it reverses (its time): if another volunteer cleared and redid it
  // since, theirs stays.
  const undoOf = body?.undoOf && typeof body.undoOf === 'object' ? body.undoOf : null;
  if (undoOf && ((body.checkedIn === false && 'checkedInAt' in undoOf && (!sameTime(person.checkedInAt, undoOf.checkedInAt) || ('checkedInBy' in undoOf && (person.checkedInBy || null) !== undoOf.checkedInBy)))
    || (body.itemsGiven === false && 'itemsGivenAt' in undoOf && (!sameTime(person.itemsGivenAt, undoOf.itemsGivenAt) || ('itemsGivenBy' in undoOf && (person.itemsGivenBy || null) !== undoOf.itemsGivenBy)))
    // Undoing an "off": the row must be as that change left it (its version).
    || (typeof undoOf.version === 'string' && undoOf.version && person.etag !== undoOf.version))) {
    return { status: 409, body: { code: 'changed', attendee: shown(person) } };
  }
  const prints = Number(person.badgePrints) || (person.badgePrintedAt ? 1 : 0);
  // "prints": how many badges the desk saw before this print or cancel. A retry after a lost answer
  // finds the count already moved on and changes nothing, so one print is never counted twice.
  const seen = Number.isInteger(body?.prints) && body.prints >= 0 ? body.prints : null;
  // With a print ID (this desk's prints): a retried print is recognised by its ID, and a cancel
  // applies only to the print it names; a retry of a cancel already done is acknowledged.
  const printId = PRINT_ID_RE.test(String(body?.printId || '')) ? body.printId : '';
  const ids = printIds(person.badgePrintId);
  // A print already on record, or already put back, is never recorded again by a late retry.
  if (printId && wantsBadge && (sameId(ids.current, printId) || sameId(ids.cancelled, printId) || ids.history.some((h) => sameId(h.id, printId)))) return { status: 200, body: { attendee: shown(person) } };
  if (printId && cancelsBadge) {
    // A retry of the last put back, with nothing printed since: already done.
    if (sameId(ids.cancelled, printId) && ids.justCancelled) return { status: 200, body: { attendee: shown(person) } };
    if (!sameId(ids.current, printId)) return { status: 409, body: { code: 'changed', attendee: shown(person) } };
  }
  // Without one (an older page): a cancel names its print by the time saved for it.
  if (!printId && cancelsBadge && body && 'printedAt' in body && !wantsCheckin && !wantsItems) {
    const target = body.printedAt === null || ISO_RE.test(String(body.printedAt)) ? body.printedAt : undefined;
    const same = target === undefined ? false
      : target === null ? !person.badgePrintedAt && seen === prints
        : sameTime(person.badgePrintedAt, target) || (!person.badgePrintedAt && seen === prints);
    if (!same) return { status: 409, body: { code: 'changed', attendee: shown(person) } };
  }
  // A retry is the same volunteer's own print, saved moments ago; another computer printing the same
  // person counts as a print of its own.
  const ownRecent = person.badgePrintedBy === principal.email && person.badgePrintedAt && now - Date.parse(person.badgePrintedAt) < RETRY_MS;
  const otherPrint = wantsBadge && seen !== null && prints === seen + 1 && (!ownRecent || Boolean(printId));
  if ((wantsBadge || cancelsBadge) && seen !== null && seen !== prints && !otherPrint && !(printId && cancelsBadge)) {
    const done = wantsBadge ? prints === seen + 1 : prints === seen - 1;
    return done ? { status: 200, body: { attendee: shown(person) } } : { status: 409, body: { code: 'changed', attendee: shown(person) } };
  }

  const patch = {};
  if (wantsItems && !person.itemsToHandOut) {
    // A missing items line is filled in from the paid item orders, on the first person only.
    const [people, items] = await Promise.all([store.listCheckin(person.orderNumber), store.getItemOrders(person.orderNumber)]);
    const holder = withItems(people, items).find((p) => p.id === person.id);
    if (!holder?.itemsToHandOut) return { status: 409, body: { code: 'no_items' } };
    patch.itemsToHandOut = holder.itemsToHandOut;
  }
  // Asking for the state already saved changes nothing: the first time and volunteer are kept.
  const at = new Date(now).toISOString();
  if (wantsCheckin && body.checkedIn !== Boolean(person.checkedIn)) {
    Object.assign(patch, body.checkedIn
      ? { checkedIn: true, checkedInAt: at, checkedInBy: principal.email }
      : { checkedIn: false, checkedInAt: null, checkedInBy: null });
  }
  if (wantsItems && body.itemsGiven !== Boolean(person.itemsGiven)) {
    Object.assign(patch, body.itemsGiven
      ? { itemsGiven: true, itemsGivenAt: at, itemsGivenBy: principal.email }
      : { itemsGiven: false, itemsGivenAt: null, itemsGivenBy: null });
  }
  // The last print's time and volunteer, and how many badges the person has had (reprints included).
  // "printed": the details on the badge that came out. Corrected meanwhile, the print counts but
  // the badge stays in "Waiting to print" with the new details.
  const printed = body?.printed && typeof body.printed === 'object' ? body.printed : null;
  const stale = printed && PRINTED_FIELDS.some((f) => f in printed && String(printed[f] ?? '') !== String(person[f] ?? ''));
  if (wantsBadge) Object.assign(patch, stale ? { badgePrints: prints + 1 } : { badgePrintedAt: at, badgePrintedBy: principal.email, badgePrints: prints + 1 });
  if (wantsBadge && printId) {
    // The valid badge this print follows (if any) is kept on the row, so putting this one back
    // restores it from what the server saved, not from a desk's older copy.
    // The print it follows keeps its ID (a retry of it is recognised); its time only if it is still
    // a valid badge (not one made before a correction).
    const history = ids.current
      ? [{ id: ids.current, at: person.badgePrintedAt || '', by: person.badgePrintedAt ? person.badgePrintedBy || '' : '' }, ...ids.history] : ids.history;
    patch.badgePrintId = packIds(printId, ids.cancelled, history);
  }
  if (cancelsBadge && printId && prints > 0) {
    // The print before it becomes the one on record again (when it was a valid badge), and this
    // one is remembered as put back.
    const [before, ...older] = ids.history;
    patch.badgePrintId = packIds(before?.id || '', printId, older, true);
    if (!person.badgePrintedAt && prints > 1) Object.assign(patch, { badgePrints: prints - 1 });
    else if (before?.at) Object.assign(patch, { badgePrints: prints - 1, badgePrintedAt: before.at, badgePrintedBy: before.by || null });
    else Object.assign(patch, { badgePrints: prints - 1, badgePrintedAt: null, badgePrintedBy: null });
  }
  if (cancelsBadge && !printId && prints > 0) {
    // "previous": the badge's state before the print that failed (time and volunteer, or none), so
    // a failed replacement goes back to waiting instead of looking printed.
    const prev = body?.previous && typeof body.previous === 'object' ? body.previous : null;
    const prevAt = prev && (prev.badgePrintedAt === null || ISO_RE.test(String(prev.badgePrintedAt))) ? prev.badgePrintedAt : undefined;
    const prevBy = prev && (prev.badgePrintedBy === null || EMAIL_RE.test(String(prev.badgePrintedBy))) ? prev.badgePrintedBy : undefined;
    if (!person.badgePrintedAt && prints > 1) {
      // Already back in "Waiting to print" (details corrected since): it stays there, one badge fewer.
      Object.assign(patch, { badgePrints: prints - 1 });
    } else if (prevAt !== undefined && prevBy !== undefined) {
      Object.assign(patch, { badgePrints: prints - 1, badgePrintedAt: prints > 1 ? prevAt : null, badgePrintedBy: prints > 1 && prevAt ? prevBy : null });
    } else {
      Object.assign(patch, prints > 1 ? { badgePrints: prints - 1 } : { badgePrintedAt: null, badgePrintedBy: null, badgePrints: 0 });
    }
  }
  // The person's row first, on the version read; then the item lines, each on its own version.
  // The item lines are read before anything is saved: a failed read leaves nothing half done.
  const pending = wantsItems ? (await store.getItemOrders(person.orderNumber)).filter((r) => r.status === 'paid' && Boolean(r.pickedUp) !== body.itemsGiven) : [];
  let written = null;
  if (Object.keys(patch).length) {
    try {
      written = await store.updateCheckin(id, patch, conditional ? { ifMatch: person.etag } : {});
    } catch (error) {
      if (!(await landed(error, () => store.getCheckin(id), patch))) throw error;
    }
  }
  let linesChanged = 0;
  const savedLines = [];
  const entry = { at, by: principal.email, orderNumber: person.orderNumber, person: person.fullName || '' };
  if (wantsItems) {
    // Every line follows, even when the flag already says so (some lines handed out, flag still
    // off): an app version from before item-by-item hand-out.
    const lines = pending;
    try {
      for (const line of lines) {
        // eslint-disable-next-line no-await-in-loop
        try {
          // eslint-disable-next-line no-await-in-loop
          await store.setItemPickedUp(line.id, body.itemsGiven, principal.email, { ifMatch: line.etag });
          savedLines.push(line);
          linesChanged += 1;
        } catch (lineError) {
          // eslint-disable-next-line no-await-in-loop
          if (await landed(lineError, () => store.getItemOrder(line.id), { pickedUp: body.itemsGiven, ...(body.itemsGiven ? { pickedUpBy: principal.email } : {}) })) {
            savedLines.push(line);
            linesChanged += 1;
          } else if (lineError.status !== 412) throw lineError;
          // Otherwise changed by another volunteer since it was read: their change stays.
        }
      }
    } catch (error) {
      // What was saved before the failure keeps its trace (the check-in and the lines actually
      // saved), and "items given" is put back in step with the lines; then the failure is reported.
      if (patch.checkedIn !== undefined) await record(store, { ...entry, action: patch.checkedIn ? 'checkedIn' : 'checkInUndone' }, log).catch(() => {});
      for (const line of savedLines) {
        // eslint-disable-next-line no-await-in-loop
        await record(store, { ...entry, item: `${line.quantity} × ${line.label}`, action: body.itemsGiven ? 'itemHandedOut' : 'itemUndone' }, log).catch(() => {});
      }
      await syncItemsSummary(store, person.orderNumber, principal, at).catch(() => {});
      throw error;
    }
  }
  // Whether this request changed a switch: already saved by someone else, there is nothing to undo.
  const switched = patch.checkedIn !== undefined || patch.itemsGiven !== undefined || linesChanged > 0;
  if (patch.checkedIn !== undefined) await record(store, { ...entry, action: patch.checkedIn ? 'checkedIn' : 'checkInUndone' }, log);
  if (wantsBadge) {
    // A reprint keeps its reason (approved list); anything else is ignored.
    const reason = prints && REPRINT_REASONS.includes(body?.reason) ? body.reason : '';
    await record(store, { ...entry, action: prints ? 'badgeReprinted' : 'badgePrinted', ...(reason ? { item: reason } : {}) }, log);
  }
  if (cancelsBadge && prints > 0) await record(store, { ...entry, action: 'badgeCancelled' }, log);
  // Logged when the flag or any line changed: lines can change with the flag already as asked.
  if (wantsItems && (patch.itemsGiven !== undefined || linesChanged)) {
    await record(store, { ...entry, action: body.itemsGiven ? 'itemsGiven' : 'itemsUndone', item: patch.itemsToHandOut || person.itemsToHandOut || '' }, log);
  }
  if (wantsItems) {
    // A line saved meanwhile by another volunteer wins: the flag ends on what the lines say.
    const synced = await syncItemsSummary(store, person.orderNumber, principal, at);
    if (synced?.id === person.id) return { status: 200, body: { attendee: shown({ ...person, ...patch, ...synced }), changed: switched } };
  }
  // version: the row's version after this change, so an Undo of it can check nothing changed since.
  const version = typeof written?.etag === 'string' ? written.etag : undefined;
  return { status: 200, body: { attendee: shown({ ...person, ...patch }), changed: switched, ...(version ? { version } : {}) } };
}

// Details a volunteer may correct at the desk (approved "correct details"): never the type, pass,
// age group, email or payment, which change the price or the badge colour.
// Same limits as registration (validation.js).
const DETAIL_FIELDS = { firstName: 60, lastName: 60, badgeName: 30, parish: 80, diocese: 80 };
const DETAIL_LABELS = { firstName: 'First name', lastName: 'Last name', badgeName: 'Badge name', parish: 'Parish', diocese: 'Diocese' };
const cleanText = (value) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim() : null);

/**
 * POST /api/checkin/attendees/{id}/details with { details: {firstName?, lastName?, badgeName?,
 * parish?, diocese?}, before: {...} }: corrects them, logged old → new. "before" is what the
 * volunteer saw: a field someone else changed meanwhile is a 409 with the latest. A printed badge
 * goes back to "Waiting to print" (its count is kept, so the next print is a reprint).
 */
async function correctDetails({ store, principal, id, body, now = Date.now(), log }) {
  const no = await refuse({ store, principal, now });
  if (no) return no;
  if (!/^[A-Za-z0-9-]{1,40}$/.test(String(id || ''))) return { status: 400, body: { code: 'invalid_id' } };
  const details = body?.details && typeof body.details === 'object' ? body.details : null;
  if (!details) return { status: 400, body: { code: 'nothing_to_change' } };
  const person = await store.getCheckin(id);
  const order = person && await store.getOrder(person.orderNumber);
  if (!person || order?.status !== 'paid') return { status: 404, body: { code: 'not_found' } };

  const patch = {};
  const errors = {};
  Object.entries(DETAIL_FIELDS).forEach(([field, max]) => {
    if (!(field in details)) return;
    const value = cleanText(details[field]);
    if (value === null) { errors[field] = 'invalid'; return; }
    if (!value && (field === 'firstName' || field === 'lastName')) { errors[field] = 'required'; return; }
    if (value.length > max) { errors[field] = 'too_long'; return; }
    if (value !== (person[field] || '')) patch[field] = value;
  });
  if (Object.keys(errors).length) return { status: 400, body: { code: 'invalid', errors } };
  if (!Object.keys(patch).length) return { status: 200, body: { attendee: shown(person), changed: [] } };
  const before = body?.before && typeof body.before === 'object' ? body.before : {};
  const moved = Object.keys(patch).filter((field) => field in before && (before[field] || '') !== (person[field] || ''));
  if (moved.length) return { status: 409, body: { code: 'changed', attendee: shown(person) } };

  const changes = Object.keys(patch).map((field) => `${DETAIL_LABELS[field]}: ${person[field] || '—'} → ${patch[field]}`);
  if (patch.firstName !== undefined || patch.lastName !== undefined) {
    patch.fullName = `${patch.firstName ?? person.firstName ?? ''} ${patch.lastName ?? person.lastName ?? ''}`.trim();
  }
  if (person.badgePrintedAt) Object.assign(patch, { badgePrintedAt: null, badgePrintedBy: null, badgePrints: Number(person.badgePrints) || 1 });
  // Badges made before the correction are never restored as valid by a later put back; their IDs
  // stay, so a retry of one of those prints is still recognised.
  if (person.badgePrintId) {
    const ids = printIds(person.badgePrintId);
    if (ids.history.some((h) => h.at)) patch.badgePrintId = packIds(ids.current, ids.cancelled, ids.history.map((h) => ({ id: h.id, at: '', by: '' })), ids.justCancelled);
  }
  try {
    // Saved only if the row is still the one read: two corrections at once never overwrite each other.
    await store.updateCheckin(id, patch, { ifMatch: person.etag });
  } catch (error) {
    if (error.status !== 412) throw error;
    // A lost answer to this very correction counts as saved; anything else is someone else's change.
    if (!(await landed(error, () => store.getCheckin(id), patch))) {
      const latest = await store.getCheckin(id);
      return { status: 409, body: { code: 'changed', attendee: latest ? shown(latest) : shown(person) } };
    }
  }
  const at = new Date(now).toISOString();
  // Every change is kept whole: as many Activity rows as needed, each within the 255-character column.
  const entries = [];
  changes.forEach((change) => {
    const text = change.slice(0, 255);
    const last = entries[entries.length - 1];
    if (last && last.length + 3 + text.length <= 255) entries[entries.length - 1] = `${last} · ${text}`;
    else entries.push(text);
  });
  for (const item of entries) {
    // eslint-disable-next-line no-await-in-loop
    await record(store, {
      at, by: principal.email, orderNumber: person.orderNumber, person: patch.fullName || person.fullName || '',
      item, action: 'detailsCorrected',
    }, log);
  }
  return { status: 200, body: { attendee: shown({ ...person, ...patch }), changed: Object.keys(DETAIL_FIELDS).filter((f) => f in patch) } };
}

/** POST /api/checkin/items/{id} with { pickedUp: boolean }: one item line handed out, or not. */
async function updateItemLine({ store, principal, id, body, now = Date.now(), log }) {
  const no = await refuse({ store, principal, now });
  if (no) return no;
  if (!/^[0-9]{1,12}$/.test(String(id || ''))) return { status: 400, body: { code: 'invalid_id' } };
  if (typeof body?.pickedUp !== 'boolean') return { status: 400, body: { code: 'nothing_to_change' } };
  const line = await store.getItemOrder(id);
  const order = line && line.status === 'paid' && await store.getOrder(line.orderNumber);
  if (!line || order?.status !== 'paid') return { status: 404, body: { code: 'not_found' } };
  // An Undo names the hand-out it reverses: one redone by someone else since is kept.
  const undoOf = body.undoOf && typeof body.undoOf === 'object' ? body.undoOf : null;
  if (undoOf && ((body.pickedUp === false && 'pickedUpAt' in undoOf && !sameTime(itemLine(line).pickedUpAt, undoOf.pickedUpAt))
    // Undoing an "off": the line must be as that change left it (its version).
    || (typeof undoOf.version === 'string' && undoOf.version && line.etag !== undoOf.version))) {
    return { status: 409, body: { code: 'changed', line: itemLine(line) } };
  }
  // Asking for the state already saved changes nothing: the first hand-out time is kept.
  let changed = Boolean(line.pickedUp) !== body.pickedUp;
  let saved = line;
  // Undo is offered only for this request's own write: if the line read back is already someone
  // else's later change, the hand-out is still saved and logged, without an Undo.
  let undoable = changed;
  let version;
  if (changed) {
    try {
      // Saved only if the line is unchanged since read: of two volunteers at once, one changes it.
      saved = await store.setItemPickedUp(id, body.pickedUp, principal.email, { ifMatch: line.etag });
      version = typeof saved?.writtenEtag === 'string' ? saved.writtenEtag : undefined;
      if (version && saved.etag && saved.etag !== version) undoable = false;
    } catch (error) {
      if (error.status !== 412) throw error;
      saved = await store.getItemOrder(id);
      // A lost answer to this very write: saved and logged, but no Undo (its version is unknown).
      const mine = error.unsure && saved && Boolean(saved.pickedUp) === body.pickedUp && (!body.pickedUp || saved.pickedUpBy === principal.email);
      changed = Boolean(mine);
      undoable = false;
      if (Boolean(saved?.pickedUp) !== body.pickedUp) return { status: 409, body: { code: 'changed', line: saved ? itemLine(saved) : null } };
    }
  }
  if (changed) {
    await record(store, {
      at: new Date(now).toISOString(), by: principal.email, orderNumber: line.orderNumber, person: line.payerName || '',
      item: `${line.quantity} × ${line.label}`, action: body.pickedUp ? 'itemHandedOut' : 'itemUndone',
    }, log);
  }
  // The hand-out is saved: a failure keeping the registration's "items given" in step doesn't undo
  // it on screen (the next save or list read puts the summary right).
  let attendee = null;
  try {
    attendee = await syncItemsSummary(store, line.orderNumber, principal, new Date(now).toISOString());
  } catch {
    attendee = null;
  }
  return { status: 200, body: { line: itemLine(saved), attendee, changed: undoable, ...(version && undoable ? { version } : {}) } };
}

/**
 * GET /api/checkin/activity[?mine=1][&after=<time>]: the last days' log, newest first (Activity
 * screen); mine: only the signed-in volunteer's, chosen before the limit. truncated: more than
 * ACTIVITY_MAX rows, the newest shown. available is false while the Check-in log list isn't set up.
 *
 * Built for a busy check-in day (several phones refreshing every 30 seconds):
 * - after: the phone asks only for rows from that time on (full: false), and merges them in.
 * - One copy per view ("all", or one volunteer's) is kept on the server and shared by every phone.
 *   It is topped up from SharePoint at most every ACTIVITY_FRESH_MS with only the rows since its
 *   newest (minus ACTIVITY_OVERLAP_MS, for a write that lands late), and read again in full every
 *   ACTIVITY_REBUILD_MS. A switch saved on this server marks the copies as due for a top-up.
 */
const ACTIVITY_MAX = 1000;
const ACTIVITY_FRESH_MS = 10 * 1000;
const ACTIVITY_OVERLAP_MS = 2 * 60 * 1000;
const ACTIVITY_REBUILD_MS = 5 * 60 * 1000;
const activityCache = new WeakMap(); // store -> Map(view -> { rows, checkedAt, builtAt, pending, gen })

const newestFirst = (a, b) => String(b.at).localeCompare(String(a.at)) || String(b.id).localeCompare(String(a.id));
const pick = ({ id, at, by, action, orderNumber, person, item }) => ({ id, at, by, action, orderNumber, person, item });

/** A switch was saved: every copy is due for a top-up, including one whose read is under way. */
function staleActivity(store) {
  const views = activityCache.get(store);
  if (views) views.forEach((state) => { state.checkedAt = 0; state.gen += 1; });
}

/** One SharePoint read for a view: a full rebuild, or a top-up with the rows since the newest. */
async function readActivity(store, state, by, since, now) {
  const limit = ACTIVITY_MAX + 1;
  const gen = state.gen;
  const topUp = state.rows && now - state.builtAt < ACTIVITY_REBUILD_MS;
  let rows;
  if (topUp) {
    const newest = state.rows[0] ? Date.parse(state.rows[0].at) : NaN;
    const from = Number.isNaN(newest) ? since : new Date(Math.max(Date.parse(since), newest - ACTIVITY_OVERLAP_MS)).toISOString();
    const fresh = await store.listCheckinLog(from, { by, limit });
    if (fresh === null) return null;
    const merged = new Map(state.rows.map((r) => [r.id, r]));
    fresh.forEach((r) => merged.set(r.id, pick(r)));
    rows = [...merged.values()];
  } else {
    rows = await store.listCheckinLog(since, { by, limit });
    if (rows === null) return null;
    rows = rows.map(pick);
    state.builtAt = now;
  }
  state.rows = rows.filter((r) => r.at >= since).sort(newestFirst).slice(0, limit);
  // A switch saved while this read was under way may be missing from it: top up again next time.
  state.checkedAt = state.gen === gen ? now : 0;
  return state.rows;
}

/** Rows of one view (newest first, at most ACTIVITY_MAX + 1), or null when the log isn't set up. */
async function activityRows(store, by, since, now) {
  if (!store.listCheckinLog) return null;
  if (!activityCache.has(store)) activityCache.set(store, new Map());
  const views = activityCache.get(store);
  const view = by ? `by:${by}` : 'all';
  if (!views.has(view)) views.set(view, { rows: null, checkedAt: 0, builtAt: 0, pending: null, gen: 0 });
  const state = views.get(view);
  if (state.rows && now - state.checkedAt < ACTIVITY_FRESH_MS) return state.rows.filter((r) => r.at >= since);
  // Phones that ask while a read is under way wait for that read instead of starting their own.
  if (!state.pending) {
    state.pending = readActivity(store, state, by, since, now).finally(() => { state.pending = null; });
  }
  const rows = await state.pending;
  return rows && rows.filter((r) => r.at >= since);
}

async function listActivity({ store, principal, mine = false, after = '', now = Date.now() }) {
  const no = await refuse({ store, principal, now });
  if (no) return no;
  const since = new Date(now - ACTIVITY_DAYS * 86400 * 1000).toISOString();
  const by = mine ? principal.email : '';
  const rows = await activityRows(store, by, since, now);
  if (!rows) return { status: 200, body: { available: false, activity: [], truncated: false, full: true } };
  // A store that can't filter by volunteer still gives only theirs.
  const wanted = by ? rows.filter((r) => String(r.by || '').toLowerCase() === by) : rows;
  const from = after && !Number.isNaN(Date.parse(after)) ? new Date(Date.parse(after)).toISOString() : '';
  if (from && from >= since) {
    const recent = wanted.filter((r) => r.at >= from);
    if (recent.length <= ACTIVITY_MAX) return { status: 200, body: { available: true, activity: recent, truncated: false, full: false } };
  }
  return { status: 200, body: { available: true, activity: wanted.slice(0, ACTIVITY_MAX), truncated: wanted.length > ACTIVITY_MAX, full: true } };
}

const clearVolunteerCache = (store) => volunteerCache.delete(store);

module.exports = {
  record,
  principalOf, volunteersOf, withItems, whoAmI, listAttendees, updateAttendee, correctDetails, updateItemLine, listActivity, clearVolunteerCache, VOLUNTEER_SETTING,
};
