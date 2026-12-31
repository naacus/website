/**
 * The "Today" programme (/2027/today): the conference days, what is on now, what is over.
 * Sessions come from /api/conference/programme, which reads the committee's Sessions list.
 */
import { convention2027 } from './convention2027';

export const TODAY_PATH = '/2027/today';

/** The published sessions, also once registration has closed. Resolves to an array; rejects on failure. */
export async function fetchProgramme() {
  const res = await fetch('/api/conference/programme', { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`programme ${res.status}`);
  const body = await res.json();
  return Array.isArray(body?.sessions) ? body.sessions : [];
}

const CACHE_KEY = 'naacus27-today-catalog';
const VENUE_ZONE = 'America/New_York';

/** Every day from the first to the last day of the conference, as YYYY-MM-DD. */
export function conferenceDays(event = convention2027) {
  const days = [];
  const [y, m, d] = event.startDate.split('-').map(Number);
  const end = event.endDate;
  for (let i = 0; i < 14; i += 1) {
    const key = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
    days.push(key);
    if (key === end) break;
  }
  return days;
}

/** The Philadelphia calendar day of a moment, as YYYY-MM-DD. */
export const venueDay = (ms) => new Intl.DateTimeFormat('en-CA', {
  timeZone: VENUE_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(ms));

/** The day the page opens on: today during the conference, else the first day. */
export function openingDay(days, nowMs) {
  const today = venueDay(nowMs);
  return days.includes(today) ? today : days[0];
}

/** Sessions of one day, in time order. */
export const sessionsOn = (sessions, day) => (sessions || [])
  .filter((s) => s.day === day)
  .sort((a, b) => (a.startsAt || '').localeCompare(b.startsAt || ''));

/**
 * 'now', 'past' or 'next' for a session at `nowMs`. A session without an end time lasts until the
 * next one of its day starts, or one hour.
 */
export function sessionState(session, nowMs, daySessions = []) {
  const start = Date.parse(session.startsAt);
  if (Number.isNaN(start)) return 'next';
  let end = Date.parse(session.endsAt);
  if (Number.isNaN(end)) {
    const later = daySessions.map((s) => Date.parse(s.startsAt)).filter((t) => t > start).sort((a, b) => a - b)[0];
    end = later || start + 3600000;
  }
  if (nowMs < start) return 'next';
  return nowMs < end ? 'now' : 'past';
}

/** Keeps the last programme on the phone, for a weak connection in the hall. */
export function saveCachedSessions(sessions, nowMs = Date.now()) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ at: nowMs, sessions }));
  } catch { /* private mode or full storage: the page works without it */ }
}

export function readCachedSessions() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CACHE_KEY) || 'null');
    return saved && Array.isArray(saved.sessions) ? saved : null;
  } catch {
    return null;
  }
}
