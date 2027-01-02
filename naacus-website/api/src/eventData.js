'use strict';

const { venueClock } = require('./venueTime');

// The committee's four SharePoint lists (Registration settings, Ticket prices, Sessions,
// Conference items), read through the store and turned into one plain object. Only rows marked
// Published are used. Kept for a minute, so a change in SharePoint shows on the site quickly.

const crypto = require('crypto');
const { TYPES } = require('./catalog');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Times as the committee types them: 14:30, 2:30 PM, 2.30pm, 9 AM (a stray ; for : too).
const TIME_RE = /^(\d{1,2})(?:\s*[:.;]\s*([0-5]\d))?\s*([AaPp])?\.?\s*(?:[Mm]\.?)?$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const CACHE_MS = 60 * 1000;

const str = (value) => (value === undefined || value === null ? '' : String(value).trim());
/** A real calendar day as YYYY-MM-DD (2027-13-01 or 2027-02-30 are not), or null. */
const date = (value) => {
  const s = str(value);
  if (!DATE_RE.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : null;
};
const posInt = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const cents = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};
/** A session time as HH:MM (24-hour), or null when it can't be read. */
function time(value) {
  const m = TIME_RE.exec(str(value));
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = m[2] || '00';
  const half = m[3] ? m[3].toLowerCase() : null;
  if (!half && !m[2]) return null; // a bare "10" is too vague
  if (half) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (half === 'p' ? 12 : 0);
  } else if (hour > 23) return null;
  return `${String(hour).padStart(2, '0')}:${minute}`;
}
const list = (value) => str(value).split(',').map((v) => v.trim()).filter(Boolean);
const published = (row) => str(row.Status) === 'Published';

/**
 * A SharePoint date-only column comes back as the UTC instant of midnight in the site's time
 * zone (2027-07-30T04:00:00Z for a site on New York time). Rounding to the nearest UTC
 * midnight gives the calendar day for any site time zone within 12 hours of UTC.
 */
function sharePointDay(value) {
  const s = str(value);
  if (DATE_RE.test(s)) return s;
  const ms = Date.parse(s);
  if (Number.isNaN(ms)) return null;
  // A date-only column comes back as midnight in the site's time zone (07:00Z for Pacific, 04:00Z
  // for Eastern, 23:00Z the day before east of UTC), or noon UTC when the website wrote it. Up to
  // 12:59Z is that same UTC date; later belongs to the next one.
  return new Date(Math.floor((ms + 11 * 3600 * 1000) / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
}

function parseSettings(rows) {
  const row = (name) => rows.find((r) => str(r.Title) === name);
  const value = (name) => str(row(name)?.Value);
  // A message in both languages or none, so English and French visitors read the same thing.
  const message = (name) => {
    const en = str(row(name)?.MessageEn);
    const fr = str(row(name)?.MessageFr);
    return en && fr ? { en, fr } : null;
  };
  return {
    opensOn: date(value('RegistrationOpensOn')),
    earlyBirdEndsOn: date(value('EarlyBirdEndsOn')),
    regularEndsOn: date(value('RegularPriceEndsOn')),
    closesOn: date(value('RegistrationClosesOn')),
    itemPreorderEndsOn: date(value('ItemPreorderEndsOn')),
    // Typed but not a date (2027/06/30, 2027-13-01): items close rather than stay open forever.
    itemPreorderInvalid: Boolean(value('ItemPreorderEndsOn')) && !date(value('ItemPreorderEndsOn')),
    capacity: posInt(value('TotalCapacity')),
    dayPassDays: list(value('DayPassDays')).filter((d) => DATE_RE.test(d)).sort(),
    termsVersion: value('TermsVersion') || '2027-1',
    // The website's Register button: on only when the committee types Yes.
    showRegisterButton: /^(yes|oui|true|on|1)$/i.test(value('ShowRegisterButton')),
    // The "Photos and video" notice; null = the website's own text.
    photoNotice: message('PhotoNotice'),
  };
}

function parseTicketPrices(rows) {
  return TYPES.map((type) => {
    const row = rows.find((r) => str(r.TicketType) === type.id && published(r));
    if (!row) return null;
    return {
      id: type.id,
      adult: type.adult,
      sortOrder: Number(row.SortOrder) || 99,
      // "Who it is for", as the committee words it; the site's own text is used when empty.
      who: { en: str(row.WhoEn), fr: str(row.WhoFr) || str(row.WhoEn) },
      prices: {
        early: cents(row.EarlyBirdPrice),
        regular: cents(row.RegularPrice),
        late: cents(row.LatePrice),
        day: cents(row.DayPassPrice),
      },
    };
  }).filter(Boolean).sort((a, b) => a.sortOrder - b.sortOrder);
}

const OPEN_TO = { Everyone: 'everyone', Adults: 'adults', Youth: 'youth', Children: 'children' };

/** A stored moment (date-and-time column, UTC) as ISO, or null. */
const moment = (value) => {
  const ms = Date.parse(str(value));
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
};

/**
 * When a session starts and ends, from Starts/Ends (UTC): the moments themselves, and the
 * Philadelphia day and clock time, which group the schedule ("choose one" at the same start).
 */
function sessionTimes(row) {
  const startsAt = moment(row.Starts);
  const endsAt = moment(row.Ends);
  if (!startsAt) return { day: null, start: null, end: null, startsAt: null, endsAt: null };
  const s = venueClock(startsAt);
  return { day: s.day, start: s.time, end: endsAt ? venueClock(endsAt).time : null, startsAt, endsAt };
}

function parseSessions(rows) {
  return rows.filter(published).map((row) => {
    const openTo = (Array.isArray(row.OpenTo) ? row.OpenTo : list(row.OpenTo)).map((v) => OPEN_TO[v]).filter(Boolean);
    return {
      id: Number(row.id),
      title: { en: str(row.Title), fr: str(row.TitleFr) || str(row.Title) },
      ...sessionTimes(row),
      speaker: str(row.Speaker),
      room: str(row.Room),
      openTo: openTo.length ? openTo : ['everyone'],
      signUp: row.SignUp === true,
      capacity: posInt(row.Capacity),
      waitingList: row.WaitingList === true,
      description: { en: str(row.DescriptionEn), fr: str(row.DescriptionFr) || str(row.DescriptionEn) },
    };
  }).filter((s) => Number.isInteger(s.id) && s.day && s.start)
    .sort((a, b) => (a.day + a.start).localeCompare(b.day + b.start) || a.title.en.localeCompare(b.title.en));
}

function parsePhoto(value) {
  let photo = value;
  if (typeof photo === 'string') {
    try { photo = JSON.parse(photo); } catch { return null; }
  }
  const url = photo && typeof photo.serverRelativeUrl === 'string' ? photo.serverRelativeUrl : '';
  if (!/^\/sites\/[^?#]+\.(jpe?g|png|gif|webp|heic)$/i.test(url)) return null;
  return { url, version: crypto.createHash('sha1').update(url).digest('hex').slice(0, 10) };
}

function parseItems(rows) {
  return rows.filter(published).map((row) => {
    const options = list(row.Options);
    return {
      id: Number(row.id),
      title: { en: str(row.Title), fr: str(row.TitleFr) || str(row.Title) },
      description: { en: str(row.DescriptionEn), fr: str(row.DescriptionFr) || str(row.DescriptionEn) },
      priceCents: cents(row.Price),
      options,
      salesEnd: row.SalesEnd ? sharePointDay(row.SalesEnd) : null,
      sortOrder: Number(row.SortOrder) || 99,
      photo: parsePhoto(row.Photo),
    };
  }).filter((item) => Number.isInteger(item.id) && item.priceCents !== null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** The earlier of two YYYY-MM-DD days, either of which may be missing. */
const earlier = (a, b) => (a && b ? (a < b ? a : b) : a || b || null);

function parseEventData(raw) {
  const settings = parseSettings(raw.settings || []);
  return {
    ...settings,
    types: parseTicketPrices(raw.ticketPrices || []),
    sessions: parseSessions(raw.sessions || []),
    // Items are pre-orders: each stops at the earlier of its own SalesEnd and the common pre-order date.
    // A pre-order date that can't be read offers no items, and says so in the log.
    items: settings.itemPreorderInvalid
      ? []
      : parseItems(raw.items || []).map((item) => ({ ...item, salesEnd: earlier(item.salesEnd, settings.itemPreorderEndsOn) })),
  };
}

let cache = { at: 0, data: null };

async function loadEventData(store, { now = Date.now() } = {}) {
  if (cache.data && now - cache.at < CACHE_MS) return cache.data;
  const data = parseEventData(await store.readEventLists());
  if (data.itemPreorderInvalid) {
    console.warn('Registration settings: ItemPreorderEndsOn is not a date (YYYY-MM-DD); conference items are not offered until it is fixed.');
  }
  cache = { at: now, data };
  return data;
}

const clearEventDataCache = () => { cache = { at: 0, data: null }; };

/** The PhotoNotice row alone, from the Registration settings rows: { en, fr } or null. */
const parsePhotoNotice = (rows) => parseSettings(rows || []).photoNotice;

module.exports = { loadEventData, parseEventData, parsePhotoNotice, clearEventDataCache, sharePointDay, parsePhoto, parseTime: time };
