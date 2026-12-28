/**
 * The newsletter's server calls (api/src/newsletter). Each returns { ok, status, data }:
 * no exception for an expected answer such as 404 or 410, so pages can show the right state.
 */

async function call(path, { method = 'GET', body } = {}) {
  try {
    const res = await fetch(`/api/newsletter/${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}

export const subscribe = (body) => call('subscribe', { method: 'POST', body });
export const resendLink = (email) => call('resend', { method: 'POST', body: { email } });
export const confirmSubscription = (token) => call('confirm', { method: 'POST', body: { token } });
export const getPreferences = (token) => call(`preferences?token=${encodeURIComponent(token)}`);
export const savePreferences = (body) => call('preferences', { method: 'POST', body });
export const unsubscribe = (token) => call('unsubscribe', { method: 'POST', body: { token } });
export const resubscribe = (token) => call('resubscribe', { method: 'POST', body: { token } });

/** The message key for a failed call: bad address, too many tries, or anything else. */
export const errorKey = (result) => {
  if (result.status === 400 && result.data?.code === 'invalid_email') return 'errorEmail';
  if (result.status === 429) return 'errorBusy';
  return 'errorServer';
};
/** The optional "Help us plan" details after a NAACUS 2027 sign-up (one-time key from subscribe). */
export const saveProfile = (body) => call('profile', { method: 'POST', body });
