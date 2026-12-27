'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { COMMUNITY_CODES, communityText } = require('../src/communities');

test('one community per African country, stored by its English name', () => {
  assert.equal(COMMUNITY_CODES.length, 54);
  assert.equal(communityText('CD', ''), 'Congolese (DR Congo)');
  assert.equal(communityText('other', 'Haitian'), 'Other: Haitian');
  assert.equal(communityText('other', ''), 'Other');
  assert.equal(communityText('prefer_not', ''), 'Prefer not to say');
  assert.equal(communityText('', ''), '');
});

test('the form and the server list the same communities, with EN and FR names', () => {
  const site = path.join(__dirname, '..', '..');
  const form = fs.readFileSync(path.join(site, 'src/data/communities2027.js'), 'utf8');
  const formCodes = [...form.matchAll(/^ {2}'([A-Z]{2})',$/gm)].map((m) => m[1]);
  assert.deepEqual(formCodes, COMMUNITY_CODES);
  ['en', 'fr'].forEach((lang) => {
    const text = JSON.parse(fs.readFileSync(path.join(site, `public/locales/${lang}/pages/convention-2027.json`), 'utf8'));
    assert.deepEqual(Object.keys(text.registration2027.communities), COMMUNITY_CODES, lang);
  });
});
