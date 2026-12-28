#!/usr/bin/env node
/*
 * The check-in app's own page (build/checkin.html), served at /2027/checkin by
 * staticwebapp.config.json. Phones read the install details (manifest, icon, name) from the page
 * as it arrives, before any script runs: with the site's page they installed the website and
 * opened the home page. This copy of the app shell carries the check-in app's details instead.
 * Run after the build (postbuild); the page applies the same tags again in the browser
 * (applyCheckinAppTags) for a visitor who arrives from another page of the site.
 */

const fs = require('fs');
const path = require('path');

const TAGS = [
  '<link rel="manifest" href="/checkin-manifest.json"/>',
  '<link rel="apple-touch-icon" href="/icons/checkin-apple-180.png"/>',
  '<link rel="icon" type="image/png" href="/icons/checkin-32.png"/>',
  '<meta name="theme-color" content="#041a47"/>',
  '<meta name="apple-mobile-web-app-capable" content="yes"/>',
  '<meta name="mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-title" content="Check-in"/>',
].join('');

/** The site's app shell, with the check-in app's install details in place of the site's. */
function checkinPage(html) {
  if (!/<\/head>/i.test(html)) throw new Error('checkin-page: no </head> in the app shell');
  return html
    .replace(/<link\b(?=[^>]*\brel=["']?(?:manifest|apple-touch-icon|icon|shortcut icon)["'\s>/])[^>]*>/gi, '')
    .replace(/<meta\b(?=[^>]*\bname=["']?(?:theme-color|apple-mobile-web-app-capable|mobile-web-app-capable|apple-mobile-web-app-title)["'\s>/])[^>]*>/gi, '')
    .replace(/<title>[^<]*<\/title>/i, '<title>NAACUS 2027 Check-in</title>')
    .replace(/<\/head>/i, `${TAGS}</head>`);
}

function main(buildDir = path.join(__dirname, '..', 'build')) {
  // 200.html is the plain app shell react-snap keeps; index.html is the home page once snapped.
  const source = ['200.html', 'index.html'].map((f) => path.join(buildDir, f)).find((f) => fs.existsSync(f));
  if (!source) throw new Error(`checkin-page: no app shell in ${buildDir}`);
  fs.writeFileSync(path.join(buildDir, 'checkin.html'), checkinPage(fs.readFileSync(source, 'utf8')));
  console.log(`checkin-page: build/checkin.html from ${path.basename(source)}`);
}

if (require.main === module) main();

module.exports = { checkinPage, main, TAGS };
