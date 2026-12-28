/**
 * Where a visitor came from, for the NAACUS 2027 Get updates sign-up (docs/adgrants/measurement.md).
 *
 * The first campaign landing of the visit wins (a later page without campaign labels doesn't erase
 * it), and is sent with the sign-up so the committee can see which channel brought each subscriber.
 * Kept in memory, and in this tab's session storage only after the visitor accepts cookies: nothing
 * stays in the browser after the visit. Only campaign
 * labels are kept: the five utm_ values, a channel name, and whether a Google Ads click id was
 * present. The click id itself is never stored or sent by us (gtag reads it from the address).
 */
const STORAGE_NAME = 'naacus27-attribution';
const DAYS = 30;
const UTM = ['source', 'medium', 'campaign', 'content', 'term'];
const clean = (value) => String(value || '').replace(/[^\p{L}\p{N} ._+\-/:]/gu, '').trim().slice(0, 100);

const SOCIAL = [
  [/facebook|fb\b|^fb$|m\.facebook/, 'Facebook'],
  [/instagram|^ig$/, 'Instagram'],
  [/youtube|youtu\.be/, 'YouTube'],
  [/whatsapp|wa\.me/, 'WhatsApp'],
];
const SEARCH = /google\.|bing\.|duckduckgo\.|yahoo\.|ecosia\./;

/** The channel name the server accepts (api/src/newsletter/handlers.js CHANNELS). */
export function channelFor({ utm = {}, adClick = false, referrer = '' }) {
  const source = (utm.source || '').toLowerCase();
  const medium = (utm.medium || '').toLowerCase();
  if (adClick || (source === 'google' && /cpc|ppc|paid|ads?/.test(medium))) return 'Google Ads';
  // Campaign labels win: a parish or email link opened inside Facebook stays Parish or Email.
  const labelled = Boolean(source || medium);
  const social = SOCIAL.find(([re]) => re.test(source) || (!labelled && re.test(referrer)));
  if (social) return social[1];
  if (/e-?mail|newsletter/.test(medium) || /newsletter|e-?mail/.test(source)) return 'Email';
  if (/parish|church|bulletin|flyer|print|qr/.test(`${source} ${medium}`)) return 'Parish';
  if (source) return 'Referral';
  if (SEARCH.test(referrer)) return 'Search';
  if (referrer) return 'Referral';
  return 'Direct';
}

// Session storage, or null when the browser blocks it (reading window.sessionStorage can throw).
const sessionStore = () => {
  try { return window.sessionStorage; } catch { return null; }
};
const consented = () => {
  try { return window.localStorage.getItem('cookieConsent') === 'accepted'; } catch { return false; }
};

function read(storage, now) {
  if (!storage) return null;
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_NAME) || 'null');
    return saved && now - saved.at < DAYS * 86400000 ? saved : null;
  } catch {
    return null;
  }
}

/**
 * Called once when the app loads: notes this visit's campaign labels, if it has any and none
 * are kept already. Works without storage (private browsing) for the current page.
 */
export function captureAttribution({ search = window.location.search, referrer = document.referrer, storage = sessionStore(), now = Date.now(), persist = consented() } = {}) {
  const params = new URLSearchParams(search);
  const utm = {};
  UTM.forEach((k) => { const v = clean(params.get(`utm_${k}`)); if (v) utm[k] = v; });
  const adClick = ['gclid', 'gbraid', 'wbraid'].some((k) => params.has(k));
  let ref = '';
  try { ref = referrer && new URL(referrer).hostname.toLowerCase(); } catch { ref = ''; }
  if (ref === 'naacus.org' || ref.endsWith('.naacus.org')) ref = '';
  const campaign = Object.keys(utm).length > 0 || adClick;
  const current = { at: now, utm, adClick, channel: channelFor({ utm, adClick, referrer: ref }) };
  let kept = null;
  // Saved labels are used only while cookies are accepted (a withdrawal clears them too).
  if (persist) { try { kept = read(storage, now); } catch { kept = null; } }
  // A campaign landing replaces a plain visit, never the other way round.
  const keep = kept && (!campaign || Object.keys(kept.utm || {}).length || kept.adClick) ? kept : current;
  if (keep === current && storage && persist) {
    try { storage.setItem(STORAGE_NAME, JSON.stringify(current)); } catch { /* storage blocked */ }
  }
  window.naacusAttribution = keep;
  return keep;
}

/** After Accept: keeps this visit's campaign labels (already in memory) for the rest of the visit. */
export function persistAttribution({ storage = sessionStore() } = {}) {
  const a = typeof window !== 'undefined' ? window.naacusAttribution : null;
  if (!a || !storage) return;
  try { storage.setItem(STORAGE_NAME, JSON.stringify(a)); } catch { /* storage blocked */ }
}

/** After Reject (also from the footer's cookie settings): removes saved labels; memory stays for this page. */
export function forgetAttribution({ storage = sessionStore() } = {}) {
  if (!storage) return;
  try { storage.removeItem(STORAGE_NAME); } catch { /* storage blocked */ }
}

/** What is sent with a sign-up, in the server's field names. */
export function attributionForSignup({ storage = sessionStore(), now = Date.now() } = {}) {
  let a = typeof window !== 'undefined' ? window.naacusAttribution : null;
  if (!a && consented()) {
    try { a = read(storage, now); } catch { a = null; }
  }
  if (!a) return undefined;
  const u = a.utm || {};
  return {
    utmSource: u.source || '', utmMedium: u.medium || '', utmCampaign: u.campaign || '',
    utmContent: u.content || '', utmTerm: u.term || '', channel: a.channel || 'Direct', adClick: Boolean(a.adClick),
  };
}
