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

function createGraphClient(graphConfig, fetchImpl = fetch) {
  return async function graph(path, { method = 'GET', body, headers = {} } = {}) {
    const token = await getToken(graphConfig, fetchImpl);
    const res = await fetchImpl(`https://graph.microsoft.com/v1.0${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 202 || res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const code = data?.error?.code || res.status;
      const error = new Error(`Graph ${method} ${path.split('?')[0]} failed: ${code}`);
      error.status = res.status;
      throw error;
    }
    return data;
  };
}

module.exports = { createGraphClient };
