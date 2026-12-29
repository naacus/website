/**
 * Times on the site show in the visitor's own time zone (their computer's). Programme and session
 * times are entered as Philadelphia clock times ("09:00" on "2027-07-29"); these helpers turn them
 * into the real moment, then format it for the visitor.
 */
const VENUE_ZONE = 'America/New_York';

const venueParts = (ms) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: VENUE_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
};

/** The moment a Philadelphia clock time happens: "2027-07-29" + "09:00" → 13:00 UTC. */
export function venueMoment(day, hhmm) {
  if (!day || !hhmm) return null;
  const [y, mo, d] = day.split('-').map(Number);
  const [h, m] = hhmm.split(':').map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, m);
  let ms = wall + (wall - venueParts(wall));
  ms += wall - venueParts(ms); // settles the offset around a daylight-saving change
  return new Date(ms);
}

export const localeOf = (language = 'en') => (String(language).startsWith('fr') ? 'fr-CA' : 'en-US');

/** "9:42 AM" / "09 h 42", in the visitor's time zone. */
export const localTime = (date, language) => (date
  ? new Intl.DateTimeFormat(localeOf(language), { hour: 'numeric', minute: '2-digit' }).format(new Date(date))
  : '');

/** "Thu, Jul 29", in the visitor's time zone. */
export const localDayShort = (date, language) => new Intl.DateTimeFormat(localeOf(language), {
  weekday: 'short', month: 'short', day: 'numeric',
}).format(new Date(date));

const localDayKey = (date) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date));

/** True when the moment falls on another calendar day for the visitor than `day` (YYYY-MM-DD). */
export const otherLocalDay = (date, day) => localDayKey(date) !== day;

/** The visitor's calendar day of a moment, as YYYY-MM-DD. */
export { localDayKey };
