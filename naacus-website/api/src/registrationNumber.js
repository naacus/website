'use strict';

const { randomInt } = require('crypto');

// No 0/O, 1/I/L: easy to read out over the phone.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PATTERN = /^NAACUS27-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

function newRegistrationNumber() {
  let code = '';
  for (let i = 0; i < 6; i += 1) code += ALPHABET[randomInt(ALPHABET.length)];
  return `NAACUS27-${code}`;
}

const isRegistrationNumber = (value) => typeof value === 'string' && PATTERN.test(value);

module.exports = { newRegistrationNumber, isRegistrationNumber };
