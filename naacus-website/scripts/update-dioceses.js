#!/usr/bin/env node
/**
 * Builds public/data/us-dioceses.json: the Catholic dioceses, eparchies and other jurisdictions in
 * the United States, for the diocese field on the 2027 conference sign-up.
 *
 * Sources (both public, no key; nothing about visitors is sent):
 *   - USCCB "Bishops and Dioceses by State": official English names, and the state of each diocese.
 *   - Wikidata: the Eastern Catholic eparchies, the U.S. territories, and a check of the USCCB list.
 *
 * USCCB's site refuses automated requests, and this script does not pretend to be a browser: open
 * the USCCB page in a browser, save it (File > Save Page As, "HTML only"), and pass the file:
 *
 *   npm run update:dioceses -- --usccb ~/Downloads/all-dioceses.html
 *
 * It prints what changed since the last file, for the committee to review before the change is
 * committed. Visitors only ever load the saved file.
 */
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'public', 'data', 'us-dioceses.json');
// The server checks every diocese a form sends against the same list (api/src/outreach).
const API_COPY = path.join(__dirname, '..', 'api', 'data', 'us-dioceses.json');
const USCCB_URL = 'https://www.usccb.org/about/bishops-and-dioceses/all-dioceses';
const WIKIDATA_URL = 'https://query.wikidata.org/sparql';
const AGENT = 'naacus-diocese-list/1.0 (maintenance script)';

const STATES = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT',
  Delaware: 'DE', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA',
  Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI',
  Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH',
  'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH',
  Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD',
  Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV',
  Wisconsin: 'WI', Wyoming: 'WY', 'District of Columbia': 'DC', 'Puerto Rico': 'PR', Guam: 'GU', 'Virgin Islands': 'VI',
  'U.S. Virgin Islands': 'VI', 'American Samoa': 'AS', 'Northern Mariana Islands': 'MP',
};

// Jurisdictions the state headings get wrong or can't express. Checked by hand against each
// diocese's own description; kept here so a refresh can't silently undo them.
const FIXED = {
  'Archdiocese of Washington': { states: ['DC', 'MD'] }, // listed under "Washington" (D.C.)
  'Diocese of Wilmington': { states: ['DE', 'MD'] }, // Delaware and Maryland's Eastern Shore
  'Diocese of Gallup': { states: ['NM', 'AZ'] },
  'Archdiocese of the Military Services': { name: 'Archdiocese for the Military Services, USA', states: [], kind: 'national' },
  'Diocese of The Personal Ordinariate of the Chair of St. Peter': { name: 'Personal Ordinariate of the Chair of Saint Peter', states: [], kind: 'national' },
};
// The same see, spelled too differently on the two sites to match by name: USCCB name -> Wikidata ID.
const SAME = {
  'Eparchy of St. George in Canton for the Romanians': 'Q1346614',
  'Diocese of St. Thomas, VI': 'Q875495',
  'Archdiocese of the Military Services': 'Q1725662',
};
// Wikidata entries for U.S. territories, which the USCCB page does not list (their bishops belong to
// other conferences). The see city's territory is not reliably in Wikidata, so it is named here.
const TERRITORY_WORDS = [
  [/Puerto Rico|Arecibo|Caguas|Fajardo|Mayag|Ponce/, 'PR'],
  [/Aga[ñn]a/, 'GU'],
  [/Chalan Kanoa/, 'MP'],
  [/Samoa/, 'AS'],
];

// The saved page as lines of plain text (only names are read from it; nothing is shown as HTML).
const ENTITIES = { amp: '&', '#039': "'", apos: "'", quot: '"', nbsp: ' ' };
// Removes <script> and <style> blocks without regular expressions: find each opening tag (any
// case) and cut up to the end of its closing tag, or to the end of the page if it never closes.
const dropBlocks = (html, tag) => {
  const lower = html.toLowerCase();
  let out = '';
  let at = 0;
  for (;;) {
    const open = lower.indexOf(`<${tag}`, at);
    if (open < 0) return out + html.slice(at);
    out += html.slice(at, open);
    const close = lower.indexOf(`</${tag}`, open);
    const end = close < 0 ? -1 : lower.indexOf('>', close);
    if (end < 0) return out;
    at = end + 1;
  }
};
// Everything between < and > becomes a line break; no angle bracket survives.
const dropTags = (html) => {
  let out = '';
  let inTag = false;
  for (const ch of html) {
    if (ch === '<') inTag = true;
    else if (ch === '>') { if (inTag) out += '\n'; inTag = false; }
    else if (!inTag) out += ch;
  }
  return out;
};
const strip = (html) => {
  const text = dropTags(dropBlocks(dropBlocks(String(html), 'script'), 'style'))
    // Decode entities in one pass, so "&amp;quot;" becomes "&quot;" and not a quote.
    .replace(/&(amp|#039|apos|quot|nbsp);/g, (_, name) => ENTITIES[name]);
  return text.split('\n').map((l) => l.trim()).filter(Boolean);
};

const JURISDICTION = /^(Archdiocese|Diocese|Eparchy|Archeparchy|Personal Ordinariate|Apostolic Exarchate)\b/;

function readUsccb(file) {
  if (!file || !fs.existsSync(file)) {
    throw new Error(`Save ${USCCB_URL} from a browser and pass it: npm run update:dioceses -- --usccb <file.html>`);
  }
  let state = null;
  const list = [];
  for (const line of strip(fs.readFileSync(file, 'utf8'))) {
    if (STATES[line]) { state = STATES[line]; continue; }
    if (state && JURISDICTION.test(line) && !list.some((d) => d.name === line)) list.push({ name: line, state });
  }
  if (list.length < 150) throw new Error(`USCCB page gave only ${list.length} dioceses; its layout may have changed`);
  return list;
}

async function readWikidata() {
  // Current Catholic jurisdictions in the U.S. that Catholic-Hierarchy knows (P1866), not titular sees.
  const query = `SELECT ?d ?dLabel WHERE {
    ?d wdt:P1866 ?ch ; wdt:P17 wd:Q30 .
    FILTER NOT EXISTS { ?d wdt:P576 ?end }
    FILTER NOT EXISTS { ?d wdt:P31 wd:Q15217609 }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }`;
  const res = await fetch(`${WIKIDATA_URL}?query=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': AGENT },
  });
  if (!res.ok) throw new Error(`Wikidata answered ${res.status}`);
  const rows = (await res.json()).results.bindings;
  return rows
    .map((r) => ({ id: r.d.value.split('/').pop(), name: r.dLabel.value }))
    // Drop religious orders, embassies, universities and the like that share the ID.
    .filter((r) => /(arch)?diocese|(arch)?eparchy|ordinariate|exarchate/i.test(r.name) && !/region/i.test(r.name));
}

// "Roman Catholic Diocese of Birmingham in Alabama" and "Diocese of Birmingham" are the same see.
const key = (name) => name
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/\b(roman|byzantine|ukrainian|maronite|melkite greek|chaldean|romanian|armenian|syriac|syro-malabar|syro-malankara|st\.? thomas)\b/g, '')
  .replace(/\bcatholic\b|\bthe\b|\bsaint\b|\bst\b\.?|\bof the united states of america and canada\b|\bin the united states( of america)?\b/g, '')
  .replace(/\bin (alabama|california|florida|illinois|louisiana|maine|massachusetts|texas|america|the virgin islands)\b|, ?(massachusetts|vi)\b/g, '')
  .replace(/[^a-z]/g, '');

async function main() {
  const at = process.argv.indexOf('--usccb');
  const usccb = readUsccb(at > 0 ? process.argv[at + 1] : '');
  const wikidata = await readWikidata();
  // Names that only differ by their state ("Springfield in Illinois", "Springfield, Massachusetts")
  // share a short key: those are matched on the full name with the state kept.
  const fullKey = (name) => key(name.replace(/,/g, ' ').replace(/\bin\b/gi, ' ').replace(/(alabama|california|florida|illinois|louisiana|maine|massachusetts|texas|virgin islands)/gi, 'zz$1'));
  const count = (names) => names.reduce((m, n) => m.set(key(n), (m.get(key(n)) || 0) + 1), new Map());
  const usccbCount = count(usccb.map((d) => d.name));
  const wikiCount = count(wikidata.map((w) => w.name));
  const ambiguous = (name) => usccbCount.get(key(name)) > 1 || wikiCount.get(key(name)) > 1;
  const byKey = new Map(wikidata.filter((w) => !ambiguous(w.name)).map((w) => [key(w.name), w]));
  const byFullKey = new Map(wikidata.map((w) => [fullKey(w.name), w]));
  const used = new Set();
  const notInWikidata = [];

  const list = usccb.map(({ name, state }) => {
    const w = SAME[name] ? wikidata.find((x) => x.id === SAME[name])
      : ambiguous(name) ? byFullKey.get(fullKey(name)) : byKey.get(key(name));
    if (w) used.add(w.id); else notInWikidata.push(name);
    const eastern = /eparchy/i.test(name);
    const entry = {
      name,
      states: eastern ? [] : [state],
      kind: eastern ? 'eastern' : 'latin',
      ...(w ? { wikidata: w.id } : {}),
      ...FIXED[name],
    };
    return entry;
  });

  // Eparchies and territories found only in Wikidata.
  for (const w of wikidata) {
    if (used.has(w.id)) continue;
    const name = w.name.replace(/^Roman Catholic /, '');
    if (/eparchy|exarchate/i.test(name)) {
      list.push({ name, states: [], kind: 'eastern', wikidata: w.id });
      continue;
    }
    const territory = TERRITORY_WORDS.find(([re]) => re.test(name));
    if (territory) { list.push({ name, states: [territory[1]], kind: 'latin', wikidata: w.id }); continue; }
    // A U.S. see that USCCB's page does not have under its own name: the same see under another
    // spelling, or a national body handled in FIXED. Report it; don't guess.
    if (!list.some((d) => d.wikidata === w.id || key(d.name) === key(name))) console.warn(`Only in Wikidata (not added): ${w.name} ${w.id}`);
  }

  for (const n of notInWikidata) if (!FIXED[n]) console.warn(`Only on the USCCB page (kept): ${n}`);
  list.sort((a, b) => a.name.localeCompare(b.name, 'en'));

  const before = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).dioceses : [];
  const was = new Map(before.map((d) => [d.name, d]));
  const now = new Map(list.map((d) => [d.name, d]));
  const added = list.filter((d) => !was.has(d.name)).map((d) => d.name);
  const removed = before.filter((d) => !now.has(d.name)).map((d) => d.name);
  const changed = list.filter((d) => was.has(d.name) && JSON.stringify(was.get(d.name)) !== JSON.stringify(d)).map((d) => d.name);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const json = `${JSON.stringify({
    note: 'Generated by scripts/update-dioceses.js from the USCCB directory and Wikidata. Review changes before committing.',
    sources: [USCCB_URL, 'https://www.wikidata.org'],
    dioceses: list,
  }, null, 1)}\n`;
  fs.writeFileSync(OUT, json);
  fs.mkdirSync(path.dirname(API_COPY), { recursive: true });
  fs.writeFileSync(API_COPY, json);

  const counts = list.reduce((c, d) => ({ ...c, [d.kind]: (c[d.kind] || 0) + 1 }), {});
  console.log(`Wrote ${list.length} jurisdictions (${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}) to ${path.relative(process.cwd(), OUT)}`);
  console.log(`USCCB ${usccb.length}, matched in Wikidata ${usccb.length - notInWikidata.length}.`);
  if (before.length) {
    console.log(`Added: ${added.length ? added.join('; ') : 'none'}`);
    console.log(`Removed: ${removed.length ? removed.join('; ') : 'none'}`);
    console.log(`Changed: ${changed.length ? changed.join('; ') : 'none'}`);
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
