// Check-in desk (www.naacus.org/2027/checkin): Microsoft sign-in through Static Web Apps, and the
// /api/checkin endpoints (volunteers only). See api/src/handlers/checkinDesk.js.

export const CHECKIN_PATH = '/2027/checkin';

export const loginUrl = (returnTo) => `/.auth/login/aad?post_login_redirect_uri=${encodeURIComponent(returnTo)}`;
export const logoutUrl = (returnTo) => `/.auth/logout?post_logout_redirect_uri=${encodeURIComponent(returnTo)}`;

async function call(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

/** { state: 'signin' | 'denied' | 'ready' | 'error', email } */
export async function checkAccess() {
  try {
    const { status, body } = await call('/api/checkin/me');
    if (status === 401) return { state: 'signin' };
    if (status === 200) return { state: body.allowed ? 'ready' : 'denied', email: body.email };
    return { state: 'error' };
  } catch {
    return { state: 'error' };
  }
}

export async function fetchAttendees(number = '') {
  const { status, body } = await call(`/api/checkin/attendees${number ? `?number=${encodeURIComponent(number)}` : ''}`);
  if (status !== 200) throw Object.assign(new Error(body.code || 'failed'), { status });
  return body.attendees || [];
}

export async function saveAttendee(id, patch) {
  const { status, body } = await call(`/api/checkin/attendees/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify(patch) });
  if (status !== 200) throw Object.assign(new Error(body.code || 'failed'), { status });
  return body.attendee;
}

/** People grouped by registration, in the order they registered. */
export function groupByRegistration(people) {
  const groups = new Map();
  people.forEach((p) => {
    if (!groups.has(p.orderNumber)) groups.set(p.orderNumber, []);
    groups.get(p.orderNumber).push(p);
  });
  return [...groups.entries()].map(([number, rows]) => ({ number, people: rows.sort((a, b) => a.position - b.position) }));
}

/** Search by name, badge name or registration number (accents and case ignored). */
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function matches(person, query) {
  const q = fold(query).trim();
  if (!q) return true;
  return [person.fullName, `${person.firstName} ${person.lastName}`, person.badgeName, person.orderNumber].some((v) => fold(v).includes(q));
}

/** Time of day at the conference (Philadelphia). */
export const conferenceTime = (iso, language) => (iso
  ? new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-US', { hour: language === 'fr' ? '2-digit' : 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).format(new Date(iso))
  : '');
