'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createGraphClient } = require('../src/graph');

test('graph: a failure names Graph\'s explanation on one line, so the logs tell failures apart', async () => {
  const fetchImpl = async (url) => {
    if (new URL(url).hostname === 'login.microsoftonline.com') return { ok: true, status: 200, json: async () => ({ access_token: 't', expires_in: 3600 }) };
    return { ok: false, status: 400, headers: { get: () => null }, json: async () => ({ error: { code: 'invalidRequest', message: 'Field \'Nickname\' is not recognized.\nCheck the column name.' } }) };
  };
  const graph = createGraphClient({ tenantId: 'x', clientId: 'y', clientSecret: 'z' }, fetchImpl, { wait: async () => {} });
  await assert.rejects(graph('/sites/s/lists/l/items?$top=1', { method: 'POST', body: {} }), (error) => {
    assert.equal(error.message, 'Graph POST /sites/s/lists/l/items failed: invalidRequest (Field \'Nickname\' is not recognized. Check the column name.)');
    assert.equal(error.code, 'invalidRequest');
    assert.equal(error.status, 400);
    return true;
  });
});
