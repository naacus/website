#!/usr/bin/env node
/* eslint-disable no-console */
// Runs before every build (npm run build), so the conference page's speakers and questions are
// written into the page itself, where Google can read them. The committee keeps them in two
// SharePoint lists (Speakers, Questions and answers); the website's own API gives out the
// Published rows (GET /api/website/content), so this step needs no SharePoint access or secret.
//
// For each list the API can't give (API down, or the list missing: null), the copy the live site
// was built with last time is used (/data/website-content.json, with its photos), and failing
// that, src/data/websiteContent.json as committed.
//
//   node scripts/fetch-website-content.js            from https://www.naacus.org
//   WEBSITE_CONTENT_SOURCE=http://localhost:3000 node scripts/fetch-website-content.js
//   WEBSITE_CONTENT_OFFLINE=1 npm run build          skip it, keep the committed content

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'src/data/websiteContent.json');
const PUBLIC_COPY = path.join(ROOT, 'public/data/website-content.json');
const PHOTO_DIR = path.join(ROOT, 'public/images/speakers');
const SOURCE = (process.env.WEBSITE_CONTENT_SOURCE || 'https://www.naacus.org').replace(/\/$/, '');
const TIMEOUT_MS = 20000;

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const pair = (p) => (p && text(p.en) && text(p.fr) ? { en: text(p.en), fr: text(p.fr) } : null);

/** Keeps only well-formed rows; returns null when the value isn't a list at all. */
function cleanSpeakers(rows) {
  if (!Array.isArray(rows)) return null;
  return rows.map((r) => ({
    id: Number(r && r.id),
    name: text(r && r.name),
    role: pair(r && r.role),
    title: pair(r && r.title),
    photo: typeof (r && r.photo) === 'string' ? r.photo : null,
  })).filter((r) => Number.isInteger(r.id) && r.name && r.role && r.title);
}

function cleanFaq(rows) {
  if (!Array.isArray(rows)) return null;
  return rows.map((r) => ({
    id: Number(r && r.id),
    question: pair(r && r.question),
    answer: pair(r && r.answer),
    answerOpen: pair(r && r.answerOpen),
  })).filter((r) => Number.isInteger(r.id) && r.question && r.answer);
}

async function get(url, as = 'json') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: as === 'json' ? 'application/json' : '*/*' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return as === 'json' ? await res.json() : Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

const localPhotoExists = (photo) => Boolean(photo) && photo.startsWith('/images/speakers/')
  && fs.existsSync(path.join(ROOT, 'public', `${photo}.webp`)) && fs.existsSync(path.join(ROOT, 'public', `${photo}-160.webp`));

/** Saves a SharePoint photo as the two sizes the page uses (320 and 160 pixels, square). */
async function savePhoto(id, url) {
  const sharp = require('sharp');
  const body = await get(url, 'binary');
  const base = `sp-${id}`;
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  for (const [size, suffix] of [[320, ''], [160, '-160']]) {
    // eslint-disable-next-line no-await-in-loop
    await sharp(body).rotate().resize(size, size, { fit: 'cover', position: 'attention' }).webp({ quality: 82 }).toFile(path.join(PHOTO_DIR, `${base}${suffix}.webp`));
  }
  return `/images/speakers/${base}`;
}

/** A photo from the previous build (sp-12), copied from the live site. */
async function copyLivePhoto(photo) {
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  for (const suffix of ['', '-160']) {
    // eslint-disable-next-line no-await-in-loop
    const body = await get(`${SOURCE}${photo}${suffix}.webp`, 'binary');
    fs.writeFileSync(path.join(ROOT, 'public', `${photo}${suffix}.webp`), body);
  }
  return photo;
}

/**
 * Each speaker's photo: from SharePoint when the row has one; if that fails, the photo the live
 * site shows for the same speaker (copied from it); otherwise the committed photo for the same
 * name; otherwise none (the card shows its icon).
 */
async function resolvePhotos(speakers, current, { fromLive, live }) {
  const known = new Map(current.speakers.map((s) => [s.name, s.photo]));
  const liveSpeakers = async () => ((await live()).speakers || []);
  const out = [];
  for (const s of speakers) {
    let photo = null;
    try {
      if (s.photo && s.photo.startsWith('/api/website/speakers/')) photo = await savePhoto(s.id, `${SOURCE}${s.photo}`); // eslint-disable-line no-await-in-loop
      else if (fromLive && s.photo && /^\/images\/speakers\/sp-\d+$/.test(s.photo)) photo = await copyLivePhoto(s.photo); // eslint-disable-line no-await-in-loop
      else if (localPhotoExists(s.photo)) photo = s.photo;
    } catch (error) {
      console.warn(`  photo for ${s.name}: ${error.message}`);
    }
    if (!photo && !fromLive && s.photo && s.photo.startsWith('/api/website/speakers/')) {
      // SharePoint has a photo but it couldn't be read: keep the one the live site shows for the
      // same speaker (same row and same name). A photo cleared in SharePoint is not brought back.
      const shown = (await liveSpeakers()).find((l) => String(l.id) === String(s.id) && l.name === s.name); // eslint-disable-line no-await-in-loop
      try {
        if (shown && /^\/images\/speakers\/sp-\d+$/.test(shown.photo || '')) photo = await copyLivePhoto(shown.photo); // eslint-disable-line no-await-in-loop
      } catch (error) {
        console.warn(`  live photo for ${s.name}: ${error.message}`);
      }
    }
    if (!photo && localPhotoExists(known.get(s.name))) photo = known.get(s.name);
    out.push({ ...s, photo: photo || null });
  }
  return out;
}

async function main() {
  const current = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const keep = (why) => {
    console.log(`Website content: ${why}; keeping the content in src/data/websiteContent.json.`);
    fs.mkdirSync(path.dirname(PUBLIC_COPY), { recursive: true });
    fs.writeFileSync(PUBLIC_COPY, `${JSON.stringify(current, null, 2)}\n`);
  };
  if (process.env.WEBSITE_CONTENT_OFFLINE === '1') return keep('offline');

  // The live site's last copy: used for a list the API can't give (API down, or the list missing).
  let liveCopy;
  const live = async () => {
    if (liveCopy === undefined) {
      try {
        const copy = await get(`${SOURCE}/data/website-content.json`);
        liveCopy = { speakers: cleanSpeakers(copy && copy.speakers), faq: cleanFaq(copy && copy.faq) };
      } catch (error) {
        console.warn(`  The live site's last copy answered ${error.message}.`);
        liveCopy = { speakers: null, faq: null };
      }
    }
    return liveCopy;
  };

  let raw = null;
  try {
    raw = await get(`${SOURCE}/api/website/content`);
    console.log(`Website content: read from ${SOURCE}/api/website/content`);
  } catch (error) {
    console.warn(`Website content: the API answered ${error.message}; trying the live site's last copy.`);
  }

  // Each list: from SharePoint; else the live site's last copy; else the committed content.
  let speakers = cleanSpeakers(raw && raw.speakers);
  let speakersFromLive = false;
  if (speakers === null) {
    speakers = (await live()).speakers;
    speakersFromLive = speakers !== null;
    console.log(`  Speakers: ${speakersFromLive ? 'the live site\'s last copy' : 'the committed content'}.`);
  }
  let faq = cleanFaq(raw && raw.faq);
  if (faq === null) {
    faq = (await live()).faq;
    console.log(`  Questions: ${faq !== null ? 'the live site\'s last copy' : 'the committed content'}.`);
  }
  if (speakers === null && faq === null && !raw) return keep('neither the API nor the live copy answered');

  const next = {
    speakers: speakers === null ? current.speakers : await resolvePhotos(speakers, current, { fromLive: speakersFromLive, live }),
    faq: faq === null ? current.faq : faq,
  };

  const json = `${JSON.stringify(next, null, 2)}\n`;
  if (json !== fs.readFileSync(DATA_FILE, 'utf8')) fs.writeFileSync(DATA_FILE, json);
  fs.mkdirSync(path.dirname(PUBLIC_COPY), { recursive: true });
  fs.writeFileSync(PUBLIC_COPY, json);
  console.log(`  ${next.speakers.length} speakers, ${next.faq.length} questions.`);
  return undefined;
}

if (require.main === module) {
  main().catch((error) => {
    // Never stops the build: the committed content is always a safe page.
    console.warn(`Website content: ${error.message}; keeping the committed content.`);
  });
}

module.exports = { cleanSpeakers, cleanFaq };
