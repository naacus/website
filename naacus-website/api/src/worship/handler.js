'use strict';

// GET /api/conference/worship: the worship aid of each Mass, from the liturgy team's Worship aids
// list and the Sessions list. Only Published rows; a part needs both languages, a text both or
// neither (so English and French always say the same thing). A Mass with no part is left out.

const { loadEventData } = require('../eventData');
const { canReadEventLists } = require('../handlers/catalog');
const { SECTIONS, KINDS } = require('./schema');

const CACHE_MS = 60 * 1000;
const str = (value) => (value === undefined || value === null ? '' : String(value).trim());
const SECTION_KEYS = { 'Introductory Rites': 'introductory', 'Liturgy of the Word': 'word', 'Liturgy of the Eucharist': 'eucharist', 'Concluding Rites': 'concluding' };

// The lookup comes as MassLookupId (one value), or as { LookupId } from some clients.
const massId = (row) => {
  const raw = row.MassLookupId ?? (row.Mass && typeof row.Mass === 'object' ? row.Mass.LookupId : row.Mass);
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
};

function parseParts(rows) {
  return rows.filter((row) => str(row.Status) === 'Published').map((row) => {
    const order = Number(row.SortOrder);
    const text = { en: str(row.TextEn), fr: str(row.TextFr) };
    const refEn = str(row.ReferenceEn);
    return {
      id: Number(row.id),
      massId: massId(row),
      section: SECTION_KEYS[str(row.Section)] || null,
      kind: KINDS.includes(str(row.Kind)) ? str(row.Kind).toLowerCase() : 'other',
      sortOrder: Number.isFinite(order) && str(row.SortOrder) !== '' ? order : 999,
      part: { en: str(row.Title), fr: str(row.PartFr) },
      reference: refEn ? { en: refEn, fr: str(row.ReferenceFr) || refEn } : null,
      text: text.en && text.fr ? text : null,
      hymnal: str(row.Hymnal) || null,
      people: str(row.People) || null,
    };
  }).filter((p) => Number.isInteger(p.id) && p.massId && p.section && p.part.en && p.part.fr);
}

let cache = { at: 0, rows: undefined };
// One read at a time: requests arriving together (a hall scanning the QR code) share it.
let inFlight = null;
const clearWorshipCache = () => { cache = { at: 0, rows: undefined }; inFlight = null; };

function readWorshipRows(store, nowMs) {
  if (cache.rows !== undefined && nowMs - cache.at < CACHE_MS) return Promise.resolve(cache.rows);
  if (!inFlight) {
    inFlight = Promise.resolve()
      .then(() => store.readWorshipAid())
      .then((rows) => { cache = { at: nowMs, rows }; return rows; })
      .finally(() => { inFlight = null; });
  }
  return inFlight;
}

async function getWorshipAid({ config, store, now = new Date(), log = () => {} }) {
  if (!store || !canReadEventLists(config)) {
    log('worship aid: SharePoint settings missing');
    return { status: 503, body: { state: 'unavailable' } };
  }
  let event;
  let rows;
  try {
    event = await loadEventData(store, { now: now.getTime() });
    rows = await readWorshipRows(store, now.getTime());
  } catch (error) {
    log(`worship aid: SharePoint lists could not be read: ${error.message}`);
    return { status: 503, body: { state: 'unavailable' } };
  }
  const parts = parseParts(rows || []);
  const masses = event.sessions
    .map((s) => {
      const mine = parts.filter((p) => p.massId === s.id);
      if (!mine.length) return null;
      const sections = SECTIONS.map((name) => SECTION_KEYS[name])
        .map((key) => ({
          key,
          parts: mine.filter((p) => p.section === key)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
            .map(({ massId: _m, section: _s, sortOrder: _o, ...p }) => p),
        }))
        .filter((section) => section.parts.length);
      return {
        id: s.id, title: s.title, day: s.day, start: s.start, startsAt: s.startsAt || null, speaker: s.speaker, room: s.room, sections,
      };
    })
    .filter(Boolean);
  return { status: 200, body: { masses } };
}

module.exports = { getWorshipAid, parseParts, clearWorshipCache };
