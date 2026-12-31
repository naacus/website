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

test('graph: an email address in the Graph explanation is hidden from the message', async () => {
  const fetchImpl = async (url) => {
    if (new URL(url).hostname === 'login.microsoftonline.com') return { ok: true, status: 200, json: async () => ({ access_token: 't', expires_in: 3600 }) };
    return { ok: false, status: 400, headers: { get: () => null }, json: async () => ({ error: { code: 'ErrorInvalidRecipients', message: "Recipient 'ada.lovelace@example.org' is not valid; duplicate value." } }) };
  };
  const graph = createGraphClient({ tenantId: 'x', clientId: 'y', clientSecret: 'z' }, fetchImpl, { wait: async () => {} });
  await assert.rejects(graph('/users/u/sendMail', { method: 'POST', body: {} }), (error) => {
    assert.doesNotMatch(error.message, /ada\.lovelace|example\.org/);
    assert.match(error.message, /Recipient '\(email hidden\)' is not valid; duplicate value\./);
    assert.doesNotMatch(error.detail, /example\.org/);
    return true;
  });
});

test('graph: addresses with an apostrophe are hidden too', async () => {
  for (const address of ["o'brien@example.org", "'@example.org"]) {
    const fetchImpl = async (url) => {
      if (new URL(url).hostname === 'login.microsoftonline.com') return { ok: true, status: 200, json: async () => ({ access_token: 't', expires_in: 3600 }) };
      return { ok: false, status: 400, headers: { get: () => null }, json: async () => ({ error: { code: 'ErrorInvalidRecipients', message: `Recipient '${address}' is not valid.` } }) };
    };
    const graph = createGraphClient({ tenantId: 'x', clientId: 'y', clientSecret: 'z' }, fetchImpl, { wait: async () => {} });
    // eslint-disable-next-line no-await-in-loop
    await assert.rejects(graph('/users/u/sendMail', { method: 'POST', body: {} }), (error) => {
      assert.doesNotMatch(error.message, /brien|example\.org/, address);
      assert.doesNotMatch(error.detail, /example\.org/, address);
      return true;
    });
  }
});

test('a conditional PATCH retried after a 503 that then gets 412 is marked unsure', async () => {
  const { createGraphClient } = require('../src/graph');
  const answers = [503, 412];
  const fetchImpl = async (url) => {
    if (new URL(String(url)).hostname === 'login.microsoftonline.com') return { ok: true, status: 200, json: async () => ({ access_token: 't', expires_in: 3600 }) };
    const status = answers.shift();
    return { ok: false, status, headers: { get: () => null }, json: async () => ({ error: { code: String(status) } }) };
  };
  const graph = createGraphClient({ tenantId: 't', clientId: 'c', clientSecret: 's' }, fetchImpl, { wait: async () => {} });
  await assert.rejects(graph('/x', { method: 'PATCH', body: {}, headers: { 'If-Match': '"1"' } }), (e) => e.status === 412 && e.unsure === true);
});
