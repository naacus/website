'use strict';

/*
 * Times are stored in UTC (SharePoint date-and-time columns) and shown in each visitor's own time
 * zone. The schedule itself is in Philadelphia clock time: these helpers go between the two.
 */
const VENUE_ZONE = 'America/New_York';

function venueWall(ms) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: VENUE_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type) => parts.find((p) => p.type === type).value;
  return { year: get('year'), month: get('month'), day: get('day'), hour: String(Number(get('hour')) % 24).padStart(2, '0'), minute: get('minute') };
}
const wallMs = (w) => Date.UTC(Number(w.year), Number(w.month) - 1, Number(w.day), Number(w.hour), Number(w.minute));

/** The UTC moment of a Philadelphia clock time: ('2027-07-29', '09:00') → 2027-07-29T13:00:00.000Z. */
function venueMoment(day, hhmm) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day || '')) || !/^\d{2}:\d{2}$/.test(String(hhmm || ''))) return null;
  const [y, mo, d] = day.split('-').map(Number);
  const [h, m] = hhmm.split(':').map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, m);
  let ms = wall + (wall - wallMs(venueWall(wall)));
  ms += wall - wallMs(venueWall(ms)); // settles the offset around a daylight-saving change
  return new Date(ms);
}

/** Philadelphia day and clock time of a stored UTC moment: → { day: '2027-07-29', time: '09:00' }. */
function venueClock(iso) {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const w = venueWall(ms);
  return { day: `${w.year}-${w.month}-${w.day}`, time: `${w.hour}:${w.minute}` };
}

/** The end of a session as a UTC moment: an end time at or before the start is on the next day (8 PM–12 AM). */
function venueEnd(day, start, end) {
  const from = venueMoment(day, start);
  const to = venueMoment(day, end);
  if (!from || !to || to > from) return to;
  const next = new Date(Date.UTC(...day.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))) + 86400000).toISOString().slice(0, 10);
  return venueMoment(next, end);
}

module.exports = { VENUE_ZONE, venueMoment, venueClock, venueEnd };
