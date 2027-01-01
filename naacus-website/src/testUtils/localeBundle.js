// For tests: the EN/FR text as the site gets it, merged straight from the sources in
// locales/<lang>/*.json, so tests never depend on the generated translation.json.
const fs = require('fs');
const path = require('path');

function localeBundle(lang = 'en') {
  const dir = path.join(__dirname, '..', '..', 'locales', lang);
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .reduce((bundle, name) => ({ ...bundle, ...JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) }), {});
}

module.exports = { localeBundle };
