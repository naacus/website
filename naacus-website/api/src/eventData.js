'use strict';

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
const date = (value) => (DATE_RE.test(str(value)) ? str(value) : null);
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
  return new Date(Math.round(ms / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
}

function parseSettings(rows) {
  const value = (name) => str(rows.find((row) => str(row.Title) === name)?.Value);
  return {
    opensOn: date(value('RegistrationOpensOn')),
    earlyBirdEndsOn: date(value('EarlyBirdEndsOn')),
    regularEndsOn: date(value('RegularPriceEndsOn')),
    closesOn: date(value('RegistrationClosesOn')),
    capacity: posInt(value('TotalCapacity')),
    dayPassDays: list(value('DayPassDays')).filter((d) => DATE_RE.test(d)).sort(),
    termsVersion: value('TermsVersion') || '2027-1',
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

function parseSessions(rows) {
  return rows.filter(published).map((row) => {
    const openTo = (Array.isArray(row.OpenTo) ? row.OpenTo : list(row.OpenTo)).map((v) => OPEN_TO[v]).filter(Boolean);
    return {
      id: Number(row.id),
      title: { en: str(row.Title), fr: str(row.TitleFr) || str(row.Title) },
      day: sharePointDay(row.Day),
      start: time(row.StartTime),
      end: time(row.EndTime),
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

function parseStockByOption(value, options) {
  const out = {};
  list(value).forEach((pair) => {
    const [option, count] = pair.split(':').map((v) => v.trim());
    const n = Number(count);
    if (options.includes(option) && Number.isInteger(n) && n >= 0) out[option] = n;
  });
  return out;
}

/**
 * The Photo column (a SharePoint image column) holds JSON naming the file in the site's library.
 * Only the path is kept; the version changes with it, so browsers fetch a replaced photo.
 */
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
      stock: options.length ? null : (row.Stock === null || row.Stock === undefined || row.Stock === '' ? null : Math.max(0, Number(row.Stock) || 0)),
      stockByOption: options.length ? parseStockByOption(row.StockByOption, options) : {},
      maxPerOrder: posInt(row.MaxPerOrder) || 10,
      salesEnd: row.SalesEnd ? sharePointDay(row.SalesEnd) : null,
      sortOrder: Number(row.SortOrder) || 99,
      photo: parsePhoto(row.Photo),
    };
  }).filter((item) => Number.isInteger(item.id) && item.priceCents !== null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function parseEventData(raw) {
  return {
    ...parseSettings(raw.settings || []),
    types: parseTicketPrices(raw.ticketPrices || []),
    sessions: parseSessions(raw.sessions || []),
    items: parseItems(raw.items || []),
  };
}

let cache = { at: 0, data: null };

async function loadEventData(store, { now = Date.now() } = {}) {
  if (cache.data && now - cache.at < CACHE_MS) return cache.data;
  const data = parseEventData(await store.readEventLists());
  cache = { at: now, data };
  return data;
}

const clearEventDataCache = () => { cache = { at: 0, data: null }; };

module.exports = { loadEventData, parseEventData, clearEventDataCache, sharePointDay, parsePhoto, parseTime: time };
