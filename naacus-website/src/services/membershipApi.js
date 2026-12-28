// Membership and volunteering: calls to the website's own API (api/src/members). No keys here:
// the server talks to SharePoint and Stripe.

class ApiError extends Error {
  constructor(code, status, extra = {}) {
    super(code);
    this.code = code;
    this.status = status;
    Object.assign(this, extra);
  }
}

async function call(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('network', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.code || 'unavailable', res.status, data);
  return data;
}

let feesPromise = null;
/** The membership types the committee published, with today's amounts. Cached for the visit. */
export function fetchMembershipFees() {
  if (!feesPromise) {
    feesPromise = call('membership/fees').then((data) => {
      // Anything but the API's answer (for example the site's HTML page) counts as unavailable.
      if (!Array.isArray(data?.types)) throw new ApiError('unavailable', 0);
      return data;
    }).catch((error) => {
      feesPromise = null;
      throw error;
    });
  }
  return feesPromise;
}

export const joinMembership = (body) => call('membership/join', { method: 'POST', body });
export const fetchMemberStatus = (number, session) => call(`membership/members/${encodeURIComponent(number)}?session=${encodeURIComponent(session)}`);
export const requestDuesLink = (body) => call('membership/dues-link', { method: 'POST', body });
export const fetchDues = (link) => call(`membership/dues?link=${encodeURIComponent(link)}`);
// The quote shown on the page (amount and new paid-through date): the server refuses
// (price_changed) if either changed since.
export const payDues = (link, { cents, newThrough }) => call('membership/dues', { method: 'POST', body: { link, cents, through: newThrough } });
export const applyToVolunteer = (body) => call('volunteer/applications', { method: 'POST', body });

/** Whole dollars when round, cents otherwise: $20, $12.50. */
export function formatMoney(cents, language) {
  return new Intl.NumberFormat(language === 'fr' ? 'fr-CA' : 'en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format((cents || 0) / 100);
}

/** A YYYY-MM-DD day as "December 27, 2027" / "27 décembre 2027". */
export function formatDay(day, language) {
  if (!day) return '';
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { dateStyle: 'long', timeZone: 'UTC' });
}

/**
 * A lookup the page needs from its address: read from the address when it is there (in-app
 * navigation), otherwise from what public/index.html moved into this tab before analytics started.
 */
export function pageLookup(name, params, keys) {
  const fromUrl = Object.fromEntries(keys.map((k) => [k, params.get(k) || '']));
  if (keys.every((k) => fromUrl[k])) return fromUrl;
  // Only the history entry whose address was cleaned gets them back (reload, Back): a later visit,
  // such as "Get a new link", starts empty.
  const empty = Object.fromEntries(keys.map((k) => [k, '']));
  const state = typeof window === 'undefined' ? null : window.history?.state;
  if (state?.naacusLookup !== name) return empty;
  const saved = state.naacusData || window[name] || null;
  return Object.fromEntries(keys.map((k) => [k, typeof saved?.[k] === 'string' ? saved[k] : '']));
}
