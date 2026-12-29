// Outreach by region, browser side: the diocese list, the region of a diocese, and where each
// program is open (GET /api/outreach). The server checks all of this again on every form.

export const OUTSIDE_US = 'Outside the United States';

// Accents, case, punctuation and "St." / "Saint" ignored, as on the server (api/src/outreach/core.js).
export const fold = (value) => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\bst\b\.?/g, 'saint')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  PR: 'Puerto Rico', VI: 'U.S. Virgin Islands', GU: 'Guam', AS: 'American Samoa', MP: 'Northern Mariana Islands',
};
const BY_STATE_NAME = Object.fromEntries(Object.entries(STATE_NAMES).map(([code, name]) => [fold(name), code]));

/** "PA", "pa", "Pennsylvania" → "PA"; anything else → "". */
export function stateCode(value) {
  const s = String(value || '').trim();
  if (/^[A-Za-z]{2}$/.test(s) && STATE_NAMES[s.toUpperCase()]) return s.toUpperCase();
  return BY_STATE_NAME[fold(s)] || '';
}
export const stateName = (code) => STATE_NAMES[code] || code;

let dioceses = null;
/** The official list (scripts/update-dioceses.js), loaded once per visit. */
export function loadDioceses() {
  if (!dioceses) {
    dioceses = fetch('/data/us-dioceses.json')
      // A failed response is not kept: the catch clears the cache so the next form can try again.
      .then((res) => { if (!res.ok) throw new Error(`dioceses ${res.status}`); return res.json(); })
      .then((data) => (Array.isArray(data.dioceses) ? data.dioceses : []))
      .catch(() => { dioceses = null; return []; });
  }
  return dioceses;
}

/** The list entry for a name (whole name only), the "outside" entry, or null. */
export function findDiocese(list, name) {
  const key = fold(name);
  if (!key) return null;
  if (key === fold(OUTSIDE_US)) return { name: OUTSIDE_US, states: [], kind: 'outside' };
  return list.find((d) => fold(d.name) === key) || null;
}

/** Up to `max` dioceses whose name contains every word typed, those starting with it first. */
export function searchDioceses(list, query, max = 8) {
  const words = fold(query).replace(/\b(arch)?diocese\b|\bof\b|\beparchy\b/g, ' ').split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits = list.filter((d) => {
    const name = fold(d.name);
    return words.every((w) => name.includes(w));
  });
  const place = (d) => fold(d.name).replace(/^(arch)?diocese of |^eparchy of /, '');
  return hits.sort((a, b) => Number(!place(a).startsWith(words[0])) - Number(!place(b).startsWith(words[0]))).slice(0, max);
}

const regionOfState = (code, regions) => Object.keys(regions).find((r) => regions[r].includes(code)) || '';

/** The region of a person: from the diocese when it is in one region, else from their state. */
export function regionFor(entry, state, regions) {
  if (!regions || (entry && entry.kind === 'outside')) return '';
  const fromDiocese = [...new Set((entry?.states || []).map((s) => regionOfState(s, regions)).filter(Boolean))];
  if (fromDiocese.length === 1) return fromDiocese[0];
  return regionOfState(stateCode(state), regions);
}

/** Every state and territory code, by name: the choices when a diocese has no state. */
export const ALL_STATES = Object.keys(STATE_NAMES).sort((a, b) => STATE_NAMES[a].localeCompare(STATE_NAMES[b]));

/** The states to choose from for this diocese: [] = none to ask (one state, or outside the U.S.). */
export function stateChoices(entry) {
  if (!entry || entry.kind === 'outside' || entry.states.length === 1) return [];
  return entry.states.length > 1 ? entry.states : ALL_STATES;
}

/** The person's state: the diocese's only state, else their choice (kept only if still offered). */
export function stateFor(entry, chosen) {
  if (!entry || entry.kind === 'outside') return '';
  if (entry.states.length === 1) return entry.states[0];
  return stateChoices(entry).includes(chosen) ? chosen : '';
}

/** True when the diocese lies in other states than the one the person gave. */
export function stateMismatch(entry, state) {
  const code = stateCode(state);
  return Boolean(entry && entry.states?.length && code && !entry.states.includes(code));
}

let outreach = null;
let fetchedAt = 0;
const CACHE_MS = 60 * 1000;
/** Regions and where each program is open today (kept a minute); null when the API can't be reached (forms stay open). */
export function fetchOutreach() {
  if (!outreach || Date.now() - fetchedAt > CACHE_MS) {
    fetchedAt = Date.now();
    outreach = fetch('/api/outreach')
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => { if (!data) outreach = null; return data; });
  }
  return outreach;
}

/** POST /api/outreach/notify → 'saved', or an error code. */
export async function notifyMe(body) {
  try {
    const res = await fetch('/api/outreach/notify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return 'saved';
    return data.error || (res.status === 429 ? 'too_many_requests' : 'unavailable');
  } catch {
    return 'network';
  }
}
