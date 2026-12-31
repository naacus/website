import { localDayKey } from '../utils/localTime';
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
  if (status !== 200) throw Object.assign(new Error(body.code || 'failed'), { status, attendee: body.attendee });
  // "changed" (false: someone else had already saved it) rides along without joining the row's fields.
  // "version": the row's version after this change, for an Undo to check nothing changed since.
  return Object.defineProperties({ ...body.attendee }, {
    changed: { value: body.changed !== false, enumerable: false },
    version: { value: body.version || null, enumerable: false },
  });
}

/** Corrects a person's details; a 409 carries the latest (someone changed them meanwhile). */
export async function saveDetails(id, details, before) {
  const { status, body } = await call(`/api/checkin/attendees/${encodeURIComponent(id)}/details`, { method: 'POST', body: JSON.stringify({ details, before }) });
  if (status !== 200) throw Object.assign(new Error(body.code || 'failed'), { status, attendee: body.attendee });
  return body;
}

/**
 * The Check-in log, newest first: { available, activity, truncated, full } (available false: the
 * list isn't set up). after: only rows from that time on (full false: merge them in).
 */
export async function fetchActivity(mine = false, after = '') {
  const query = [mine && 'mine=1', after && `after=${encodeURIComponent(after)}`].filter(Boolean).join('&');
  const { status, body } = await call(`/api/checkin/activity${query ? `?${query}` : ''}`);
  if (status !== 200) throw Object.assign(new Error(body.code || 'failed'), { status });
  return { available: body.available !== false, activity: body.activity || [], truncated: Boolean(body.truncated), full: body.full !== false };
}

// A refresh asks from a little before the newest row it has, so a row saved late is not missed.
export const ACTIVITY_OVERLAP_MS = 2 * 60 * 1000;
export const ACTIVITY_MAX = 1000;
// Every 5 minutes the whole list is asked for again and replaces the merged one: a row saved very
// late, or one older than the seven days shown, is then set right.
export const ACTIVITY_FULL_MS = 5 * 60 * 1000;

/** Where the next refresh starts: two minutes before the newest row shown ('' = ask for everything). */
export function activityAfter(current, sinceFull = 0) {
  if (sinceFull >= ACTIVITY_FULL_MS) return '';
  const newest = current?.available && !current.error && current.activity?.[0]?.at;
  const ms = newest ? Date.parse(newest) : NaN;
  return Number.isNaN(ms) ? '' : new Date(ms - ACTIVITY_OVERLAP_MS).toISOString();
}

/** A refresh's answer put together with what the screen shows: new rows merged in by id. */
export function mergeActivity(current, answer) {
  if (answer.full || !current?.available || current.error) return answer;
  const rows = new Map(current.activity.map((a) => [a.id, a]));
  answer.activity.forEach((a) => rows.set(a.id, a));
  const merged = [...rows.values()].sort((a, b) => String(b.at).localeCompare(String(a.at)) || String(b.id).localeCompare(String(a.id)));
  return { available: true, activity: merged.slice(0, ACTIVITY_MAX), truncated: current.truncated || merged.length > ACTIVITY_MAX, full: true };
}

/** One item line handed out (or not): returns { line, attendee } (the first person, with all lines). */
export async function saveItemLine(id, pickedUp, undoOf) {
  const { status, body } = await call(`/api/checkin/items/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ pickedUp, ...(undoOf ? { undoOf } : {}) }) });
  if (status !== 200) throw Object.assign(new Error(body.code || 'failed'), { status, line: body.line });
  return body;
}

/**
 * Items bought with registrations, one row per item and size: bought, handed out, still owed, and
 * who is still owed it (approved mockup "items still owed, by size"). Most owed first.
 */
export function itemsSummary(people) {
  const rows = new Map();
  people.filter((p) => Array.isArray(p.itemLines)).forEach((p) => p.itemLines.forEach((line) => {
    const key = `${line.itemId}|${line.option || ''}`;
    const name = line.option && line.label.endsWith(` · ${line.option}`) ? line.label.slice(0, -(line.option.length + 3)) : line.label;
    const row = rows.get(key) || { key, name, option: line.option || '', bought: 0, given: 0, owedBy: [] };
    row.bought += line.quantity;
    if (line.pickedUp) row.given += line.quantity;
    else row.owedBy.push({ number: p.orderNumber, name: p.fullName, quantity: line.quantity });
    rows.set(key, row);
  }));
  return [...rows.values()]
    .map((row) => ({ ...row, owed: row.bought - row.given }))
    .sort((a, b) => b.owed - a.owed || a.name.localeCompare(b.name) || a.option.localeCompare(b.option));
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

/** Time of day, in the time zone of the computer or phone showing it. */
export const conferenceTime = (iso, language) => (iso
  ? new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-US', { hour: language === 'fr' ? '2-digit' : 'numeric', minute: '2-digit' }).format(new Date(iso))
  : '');

/** The time, with the weekday when it isn't today (both in the device's time zone): "Thu 10:05 AM". */
export function conferenceMoment(iso, language, now = new Date()) {
  if (!iso) return '';
  const time = conferenceTime(iso, language);
  if (localDayKey(iso) === localDayKey(now)) return time;
  const weekday = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'short' }).format(new Date(iso));
  return `${weekday} ${time}`;
}

export const REGISTRATION_NUMBER_RE = /^NAACUS27-[A-Z0-9]{4,10}$/;

/** The registration number in a scanned code: our check-in link, or the bare number. */
export function numberFromScan(text) {
  const raw = String(text || '').trim();
  if (REGISTRATION_NUMBER_RE.test(raw.toUpperCase())) return raw.toUpperCase();
  try {
    const url = new URL(raw);
    const r = (url.searchParams.get('r') || '').toUpperCase();
    if (/(^|\.)naacus\.org$|^localhost$/.test(url.hostname) && url.pathname.startsWith(CHECKIN_PATH) && REGISTRATION_NUMBER_RE.test(r)) return r;
    // Codes in the first confirmation emails opened the SharePoint check-in view instead.
    const old = (url.searchParams.get('FilterValue1') || '').toUpperCase();
    if (url.hostname === 'naacus.sharepoint.com' && url.searchParams.get('FilterField1') === 'OrderNumber' && REGISTRATION_NUMBER_RE.test(old)) return old;
  } catch {
    // not a link
  }
  return null;
}

/**
 * Makes the check-in page installable as its own app while it is open: its manifest, icon and
 * name replace the website's, and the offline cache (public/checkin-sw.js) is registered for
 * /2027/checkin only. Returns a function that puts the website's tags back.
 */
export function applyCheckinAppTags(doc = document) {
  const changed = [];
  const set = (selector, create, attrs) => {
    let el = doc.head.querySelector(selector);
    const created = !el;
    if (!el) { el = create(); doc.head.appendChild(el); }
    const before = {};
    Object.entries(attrs).forEach(([name, value]) => { before[name] = el.getAttribute(name); el.setAttribute(name, value); });
    changed.push({ el, created, before });
  };
  const link = (rel) => () => Object.assign(doc.createElement('link'), { rel });
  const meta = (name) => () => { const m = doc.createElement('meta'); m.setAttribute('name', name); return m; };
  set('link[rel="manifest"]', link('manifest'), { href: '/checkin-manifest.json' });
  set('link[rel="apple-touch-icon"]', link('apple-touch-icon'), { href: '/icons/checkin-apple-180.png' });
  set('link[rel="icon"]', link('icon'), { href: '/icons/checkin-32.png', type: 'image/png' });
  set('meta[name="theme-color"]', meta('theme-color'), { content: '#041a47' });
  set('meta[name="apple-mobile-web-app-capable"]', meta('apple-mobile-web-app-capable'), { content: 'yes' });
  set('meta[name="mobile-web-app-capable"]', meta('mobile-web-app-capable'), { content: 'yes' });
  set('meta[name="apple-mobile-web-app-title"]', meta('apple-mobile-web-app-title'), { content: 'Check-in' });
  return () => changed.reverse().forEach(({ el, created, before }) => {
    if (created) { el.remove(); return; }
    Object.entries(before).forEach(([name, value]) => (value === null ? el.removeAttribute(name) : el.setAttribute(name, value)));
  });
}

export function registerCheckinWorker() {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/checkin-sw.js', { scope: CHECKIN_PATH }).catch(() => {});
}
