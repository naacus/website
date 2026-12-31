// The worship aid of each NAACUS 2027 Mass (/2027/worship), from GET /api/conference/worship:
// the liturgy team's Worship aids list in SharePoint. The last copy stays on the phone for weak
// Wi-Fi in the hall.

export const WORSHIP_PATH = '/2027/worship';
export const SECTION_KEYS = ['introductory', 'word', 'eucharist', 'concluding'];
const STORAGE_NAME = 'naacus27-worship';

export async function fetchWorship() {
  const res = await fetch('/api/conference/worship', { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`worship aid: ${res.status}`);
  const body = await res.json();
  return Array.isArray(body.masses) ? body.masses : [];
}

export function saveCachedWorship(masses, nowMs = Date.now()) {
  try {
    window.localStorage.setItem(STORAGE_NAME, JSON.stringify({ at: nowMs, masses }));
  } catch { /* private mode or full storage: the page works without it */ }
}

export function readCachedWorship() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_NAME) || 'null');
    return saved && Array.isArray(saved.masses) ? saved : null;
  } catch {
    return null;
  }
}

/** The Mass of a route id, or null. */
export const findMass = (masses, id) => (masses || []).find((m) => String(m.id) === String(id)) || null;

/** The sections before and after one, for the page's previous / next links. */
export function neighbours(mass, key) {
  const keys = (mass?.sections || []).map((s) => s.key);
  const i = keys.indexOf(key);
  return { previous: i > 0 ? keys[i - 1] : null, next: i >= 0 && i < keys.length - 1 ? keys[i + 1] : null };
}
