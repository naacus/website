'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isTestMode } = require('../src/config');

const withKey = (secretKey) => ({ stripe: { secretKey } });

test('test mode lasts until a live Stripe key is set', () => {
  assert.equal(isTestMode(withKey('sk_test_abc')), true);
  assert.equal(isTestMode(withKey('')), true);
  assert.equal(isTestMode(withKey('sk_live_abc')), false);
  assert.equal(isTestMode(withKey('rk_live_abc')), false);
});
