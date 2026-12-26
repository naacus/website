'use strict';

// The check-in desk at www.naacus.org/2027/checkin. Volunteers sign in with a Microsoft account
// (Static Web Apps' built-in Microsoft Entra ID sign-in); the committee lists who may use the desk
// in the "Registration settings" list, one row per volunteer: Title "CheckinVolunteer", Value the
// volunteer's sign-in email. Data stays in the Attendees list, so the SharePoint views keep working.

const VOLUNTEER_SETTING = 'CheckinVolunteer';
const VOLUNTEERS_MS = 60 * 1000;
const NUMBER_RE = /^NAACUS27-[A-Z0-9]{4,10}$/;
const volunteerCache = new WeakMap();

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

/** GET /api/checkin/attendees[?number=] — paid people only. */
async function listAttendees({ store, principal, number = '', now }) {
  const no = await refuse({ store, principal, now });
  if (no) return no;
  const wanted = String(number || '').trim().toUpperCase();
  if (wanted && !NUMBER_RE.test(wanted)) return { status: 400, body: { code: 'invalid_number' } };
  const people = await store.listCheckin(wanted || null);
  return { status: 200, body: { attendees: people.filter((p) => p.orderStatus === 'paid') } };
}

/** POST /api/checkin/attendees/{id} with { checkedIn?: boolean, itemsGiven?: boolean }. */
async function updateAttendee({ store, principal, id, body, now = Date.now() }) {
  const no = await refuse({ store, principal, now });
  if (no) return no;
  if (!/^[A-Za-z0-9-]{1,40}$/.test(String(id || ''))) return { status: 400, body: { code: 'invalid_id' } };
  const patch = {};
  const at = new Date(now).toISOString();
  if (typeof body?.checkedIn === 'boolean') {
    Object.assign(patch, body.checkedIn
      ? { checkedIn: true, checkedInAt: at, checkedInBy: principal.email }
      : { checkedIn: false, checkedInAt: null, checkedInBy: null });
  }
  if (typeof body?.itemsGiven === 'boolean') {
    Object.assign(patch, body.itemsGiven
      ? { itemsGiven: true, itemsGivenAt: at, itemsGivenBy: principal.email }
      : { itemsGiven: false, itemsGivenAt: null, itemsGivenBy: null });
  }
  if (!Object.keys(patch).length) return { status: 400, body: { code: 'nothing_to_change' } };
  const person = await store.getCheckin(id);
  if (!person || person.orderStatus !== 'paid') return { status: 404, body: { code: 'not_found' } };
  if (patch.itemsGiven !== undefined && !person.itemsToHandOut) return { status: 409, body: { code: 'no_items' } };
  return { status: 200, body: { attendee: await store.updateCheckin(id, patch) } };
}

const clearVolunteerCache = (store) => volunteerCache.delete(store);

module.exports = { principalOf, volunteersOf, whoAmI, listAttendees, updateAttendee, clearVolunteerCache, VOLUNTEER_SETTING };
