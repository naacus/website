'use strict';

// Microsoft Graph with an app-only token (client credentials). The app registration needs
// Sites.Selected (granted write on the NAACUS 2027 site only) and Exchange Mail.Send (RBAC for
// Applications, limited to the sending mailbox). See docs/registration/sharepoint-admin.md.

let tokenCache = { value: '', expiresAt: 0 };

async function getToken({ tenantId, clientId, clientSecret }, fetchImpl = fetch) {
  if (tokenCache.value && Date.now() < tokenCache.expiresAt - 60000) return tokenCache.value;
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials',
  });
  const res = await fetchImpl(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`Graph token request failed (${res.status})`);
  const data = await res.json();
  tokenCache = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return tokenCache.value;
}

const MAX_TRIES = 4;
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Waits before another try, or null to give up. SharePoint answers 429 (throttled) without
 * doing the work, so any request may try again after Retry-After. A 503/504 may or may not have
 * done the work, so only requests that are safe to repeat (reads and updates) try again: a
 * repeated POST could add a row twice.
 */
function retryDelay(res, method, attempt) {
  if (attempt >= MAX_TRIES) return null;
  const safe = method === 'GET' || method === 'PATCH';
  if (res.status !== 429 && !(safe && (res.status === 503 || res.status === 504))) return null;
  const after = Number(res.headers?.get?.('Retry-After'));
  return Math.min(Number.isFinite(after) && after > 0 ? after * 1000 : 500 * 2 ** attempt, 10000);
}

function createGraphClient(graphConfig, fetchImpl = fetch, { wait = sleep } = {}) {
  // binary: true returns { body: Buffer, contentType } instead of JSON (file and photo downloads).
  return async function graph(path, { method = 'GET', body, headers = {}, binary = false } = {}) {
    let res;
    // A 503/504 on a conditional write may have saved it: the repeat then finds a new version (412).
    let unsure = false;
    for (let attempt = 1; ; attempt += 1) {
      // eslint-disable-next-line no-await-in-loop
      const token = await getToken(graphConfig, fetchImpl);
      // eslint-disable-next-line no-await-in-loop
      res = await fetchImpl(`https://graph.microsoft.com/v1.0${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const delay = retryDelay(res, method, attempt);
      if (delay === null) break;
      if (res.status === 503 || res.status === 504) unsure = true;
      // eslint-disable-next-line no-await-in-loop
      await wait(delay);
    }
    if (binary && res.ok) {
      return { body: Buffer.from(await res.arrayBuffer()), contentType: res.headers?.get?.('content-type') || 'application/octet-stream' };
    }
    if (res.status === 202 || res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const code = data?.error?.code || res.status;
      // Graph's explanation (an unknown column, a duplicate value), on one line and bounded, goes in
      // the message too: the logs show error.message, and it tells such failures apart.
      // Email addresses (an invalid recipient) are hidden: logs never show who was written to.
      const detail = String(data?.error?.message || '').replace(/\s+/g, ' ').trim()
        // The part before @ may hold apostrophes (o'brien@…, accepted by the forms).
        // A quote before the address (Graph writes 'name@…') stays, so the message still reads.
        .replace(/[^\s@"<>(),;:]+@[^\s@'"<>(),;:]+/g, (m) => (m.startsWith("'") ? "'(email hidden)" : '(email hidden)')).slice(0, 300);
      const error = new Error(`Graph ${method} ${path.split('?')[0]} failed: ${code}${detail ? ` (${detail})` : ''}`);
      error.status = res.status;
      // Not proof of another change: the first try may have been this very write.
      if (res.status === 412 && unsure && headers['If-Match']) error.unsure = true;
      error.code = data?.error?.code || '';
      error.detail = detail;
      throw error;
    }
    return data;
  };
}

module.exports = { createGraphClient, retryDelay };
