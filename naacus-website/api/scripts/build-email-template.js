#!/usr/bin/env node
'use strict';

// Writes docs/newsletter/email-template.html from the shared email layout (src/emailBrand.js),
// so the Power Automate newsletters always look like the emails the website sends.
// Run after changing src/emailBrand.js: node scripts/build-email-template.js

const fs = require('fs');
const path = require('path');
const { powerAutomateTemplate } = require('../src/emailBrand');

const target = path.join(__dirname, '..', '..', 'docs', 'newsletter', 'email-template.html');
fs.writeFileSync(target, powerAutomateTemplate());
console.log(`Wrote ${path.relative(process.cwd(), target)}`);
