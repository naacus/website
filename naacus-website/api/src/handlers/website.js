'use strict';

// What the conference page (www.naacus.org/2027) takes from the committee's SharePoint site:
//   GET /api/website/status   the Register button, read live by every page (ShowRegisterButton),
//                             and the Photos and video notice (PhotoNotice)
//   GET /api/website/content  Published speakers and questions, read when the website is built
//   GET /api/website/speakers/{id}/photo  a speaker's photo, read by the build
// Only Published rows with both languages filled in are given out.

const { missingSettings } = require('../config');
const { loadEventData, parsePhoto, parsePhotoNotice } = require('../eventData');
const { registrationState } = require('./catalog');

const CACHE_MS = 60 * 1000;
const IMAGE = /^image\/(jpeg|png|gif|webp)$/;

const str = (value) => (value === undefined || value === null ? '' : String(value).trim());
const published = (row) => str(row.Status) === 'Published';
const order = (row) => {
  const n = Number(row.SortOrder);
  return Number.isFinite(n) && str(row.SortOrder) !== '' ? n : 999;
};
const byOrder = (a, b) => a.sortOrder - b.sortOrder || a.id - b.id;
const pair = (en, fr) => ({ en: str(en), fr: str(fr) });
const complete = (p) => Boolean(p.en && p.fr);

function parseSpeakers(rows) {
  return rows.filter(published).map((row) => {
    const photo = parsePhoto(row.Photo);
    return {
      id: Number(row.id),
      sortOrder: order(row),
      name: str(row.Title),
      role: pair(row.RoleEn, row.RoleFr),
      title: pair(row.TitleEn, row.TitleFr),
      photo: photo ? `/api/website/speakers/${Number(row.id)}/photo?v=${photo.version}` : null,
      photoUrl: photo ? photo.url : null,
    };
  }).filter((s) => Number.isInteger(s.id) && s.name && complete(s.role) && complete(s.title)).sort(byOrder);
}

function parseFaq(rows) {
  return rows.filter(published).map((row) => {
    const answerOpen = pair(row.AnswerOpenEn, row.AnswerOpenFr);
    return {
      id: Number(row.id),
      sortOrder: order(row),
      question: pair(row.Title, row.QuestionFr),
      answer: pair(row.AnswerEn, row.AnswerFr),
      // Both languages or neither, so English and French always say the same thing.
      answerOpen: complete(answerOpen) ? answerOpen : null,
    };
  }).filter((q) => Number.isInteger(q.id) && complete(q.question) && complete(q.answer)).sort(byOrder);
}

let cache = { at: 0, data: null };
let noticeFallback = { at: -Infinity, photoNotice: null };
const clearWebsiteCache = () => {
  cache = { at: 0, data: null };
  noticeFallback = { at: -Infinity, photoNotice: null };
};

async function loadWebsiteContent(store, now) {
  if (cache.data && now - cache.at < CACHE_MS) return cache.data;
  const raw = await store.readWebsiteLists();
  // null = the list doesn't exist (yet): the build then keeps what the website already shows.
  const data = { speakers: raw.speakers ? parseSpeakers(raw.speakers) : null, faq: raw.faq ? parseFaq(raw.faq) : null };
  cache = { at: now, data };
  return data;
}

/**
 * GET /api/website/status: { registerButton, registration }. registration is soon, open, closed or
 * full, by the registration form's own rules; closed and full only once the committee has said Yes
 * (ShowRegisterButton), so until then the site keeps "opens soon". The Register button shows only
 * when registration is open.
 */
async function getWebsiteStatus({ config, store, stripe, sendConfirmation, now = new Date(), log = () => {} }) {
  const off = (photoNotice = null) => ({ status: 200, body: { registerButton: false, registration: 'soon', photoNotice } });
  if (!store) return off();
  let event;
  try {
    event = await loadEventData(store, { now: now.getTime() });
  } catch (error) {
    log(`website status: settings unavailable: ${error.message}`);
    // The other registration lists may be missing or down: the notice needs only Registration settings,
    // kept for a minute so pages loaded meanwhile don't each ask SharePoint again.
    const at = now.getTime();
    if (at - noticeFallback.at >= CACHE_MS) {
      const photoNotice = await Promise.resolve().then(() => store.readSettings()).then(parsePhotoNotice).catch(() => null);
      noticeFallback = { at, photoNotice };
    }
    return off(noticeFallback.photoNotice);
  }
  // The committee's "Photos and video" notice (PhotoNotice), for the Privacy page; null = the site's text.
  // It doesn't depend on checkout, so it is given out even when registration can't take orders.
  const { photoNotice } = event;
  if (missingSettings(config).length || !event.showRegisterButton) return off(photoNotice);
  try {
    const registration = await registrationState(event, store, now, { config, stripe, sendConfirmation, log });
    return { status: 200, body: { registerButton: registration === 'open', registration, photoNotice } };
  } catch (error) {
    log(`website status: registration state unavailable: ${error.message}`);
    return off(photoNotice);
  }
}

async function getWebsiteContent({ store, now = new Date(), log = () => {} }) {
  if (!store) return { status: 503, body: { error: 'unavailable' } };
  try {
    const { speakers, faq } = await loadWebsiteContent(store, now.getTime());
    return {
      status: 200,
      body: {
        speakers: speakers && speakers.map(({ photoUrl, sortOrder, ...rest }) => rest),
        faq: faq && faq.map(({ sortOrder, ...rest }) => rest),
      },
    };
  } catch (error) {
    log(`website content: lists unavailable: ${error.message}`);
    return { status: 503, body: { error: 'unavailable' } };
  }
}

async function getSpeakerPhoto({ store, id, now = new Date(), log = () => {} }) {
  if (!store) return { status: 503 };
  let content;
  try {
    content = await loadWebsiteContent(store, now.getTime());
  } catch (error) {
    log(`speaker photo: lists unavailable: ${error.message}`);
    return { status: 503 };
  }
  const speaker = (content.speakers || []).find((s) => String(s.id) === String(id));
  if (!speaker || !speaker.photoUrl) return { status: 404 };
  const photo = await store.readPhoto(speaker.photoUrl, 'small').catch((error) => {
    log(`speaker photo ${id}: ${error.message}`);
    return null;
  });
  if (!photo || !IMAGE.test(photo.contentType)) return { status: 404 };
  return { status: 200, body: photo.body, contentType: photo.contentType };
}

module.exports = { getWebsiteStatus, getWebsiteContent, getSpeakerPhoto, parseSpeakers, parseFaq, clearWebsiteCache };
