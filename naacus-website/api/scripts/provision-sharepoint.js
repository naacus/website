#!/usr/bin/env node
'use strict';

/*
 * Creates the 8 registration lists on the NAACUS 2027 SharePoint site, with every column,
 * the indexes and the starting rows (settings and ticket types). Safe to run again: it only
 * adds what is missing and never deletes or changes data.
 *
 *   node scripts/provision-sharepoint.js --site https://<tenant>.sharepoint.com/sites/<site> --dry-run
 *   node scripts/provision-sharepoint.js --site https://<tenant>.sharepoint.com/sites/<site>
 *   node scripts/provision-sharepoint.js --site … --newsletter   (the 3 newsletter lists instead)
 *   node scripts/provision-sharepoint.js --site … --membership   (the 5 membership and volunteer lists)
 *   node scripts/provision-sharepoint.js --site … --website      (Speakers, Questions and answers, ShowRegisterButton and PhotoNotice)
 *   node scripts/provision-sharepoint.js --site … --outreach     (the 6 outreach-by-region lists, on the website content site)
 *   node scripts/provision-sharepoint.js --site … --worship      (Worship aids, next to Sessions)
 *
 * It signs in as the website's app registration, from three environment variables that the
 * admin sets in their own terminal (never in a file, never in chat):
 *   GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET
 * The app needs Sites.Selected with "fullcontrol" on this one site while this runs; lower it
 * to "write" afterwards (docs/registration/sharepoint-admin.md, step 3).
 *
 * Or, as a site owner signed in to the Azure CLI (az login), with no change to the app:
 *   GRAPH_ACCESS_TOKEN=$(az account get-access-token --resource-type ms-graph --query accessToken -o tsv) \
 *     node scripts/provision-sharepoint.js --site … --newsletter
 */

const { LISTS, graphColumn } = require('../src/store/schema');
const { NEWSLETTER_LISTS } = require('../src/newsletter/schema');
const { MEMBERSHIP_LISTS } = require('../src/members/schema');
const { OUTREACH_LISTS } = require('../src/outreach/schema');
const { WORSHIP_LISTS } = require('../src/worship/schema');

const WEBSITE_KEYS = ['speakers', 'faq'];
const REGISTRATION_LISTS = LISTS.filter((list) => !WEBSITE_KEYS.includes(list.key));
// The conference page's content, plus Registration settings for its ShowRegisterButton row.
const WEBSITE_LISTS = LISTS.filter((list) => list.key === 'settings' || WEBSITE_KEYS.includes(list.key));
const envName = (key) => `SHAREPOINT_${key.replace(/([A-Z])/g, '_$1').toUpperCase()}_LIST_ID`;

function parseSite(siteUrl) {
  let url;
  try {
    url = new URL(siteUrl);
  } catch {
    throw new Error('--site must be the full site address, for example https://naacus.sharepoint.com/sites/NAACUS2027');
  }
  if (url.protocol !== 'https:' || !/\.sharepoint\.com$/i.test(url.hostname) || !/^\/(sites|teams)\/[^/]+/i.test(url.pathname)) {
    throw new Error('--site must look like https://<tenant>.sharepoint.com/sites/<site>');
  }
  const path = url.pathname.split('/').slice(0, 3).join('/');
  return { host: url.hostname, path };
}

async function getAll(graph, path) {
  const out = [];
  let next = path;
  while (next) {
    const page = await graph(next);
    out.push(...(page?.value || []));
    next = page?.['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
  }
  return out;
}

async function provision(graph, siteUrl, { dryRun = false, log = console.log, lists: LISTS = REGISTRATION_LISTS } = {}) {
  const { host, path } = parseSite(siteUrl);
  const report = { created: [], columnsAdded: [], checksAdded: [], seeded: [], warnings: [], env: {} };

  if (dryRun) {
    log(`Dry run for ${host}${path}: nothing is sent.\n`);
    for (const list of LISTS) {
      log(`${list.displayName}  (${list.editedBy === 'site' ? 'filled in by the site' : `edited by the ${list.editedBy}`})`);
      log(`  Title = ${list.title}${list.titleIndexed ? ' (indexed)' : ''}`);
      for (const col of list.columns) {
        log(`  ${col.name}: ${col.type}${col.list ? ` → ${col.list}${col.multiple ? ' (several)' : ''}` : ''}${col.choices ? ` [${col.choices.join(', ')}]` : ''}${col.indexed ? ' (indexed)' : ''}${col.required ? ' (required)' : ''}${col.check ? ` (check: ${col.check.formula})` : ''}`);
      }
      if (list.titleUnique) log('  Title: unique');
      if (list.rowCheck) log(`  Row check (by hand): ${list.rowCheck.formula}`);
      if (list.seed) log(`  + ${list.seed.length} starting rows`);
      log('');
    }
    return report;
  }

  const site = await graph(`/sites/${host}:${path}?$select=id,displayName,webUrl`);
  log(`Site: ${site.displayName} (${site.webUrl})`);
  report.env.SHAREPOINT_SITE_ID = site.id;

  const existing = await getAll(graph, `/sites/${site.id}/lists?$select=id,displayName,name&$top=200`);
  // Lookup columns point at another list, which may come later in LISTS: they're added at the end.
  const isLookup = (col) => col.type === 'lookup';
  const listIds = new Map(existing.map((l) => [l.displayName, l.id]));

  for (const list of LISTS) {
    let found = existing.find((l) => l.displayName === list.displayName);
    let isNew = false;
    if (!found) {
      found = await graph(`/sites/${site.id}/lists`, {
        method: 'POST',
        body: {
          displayName: list.displayName,
          description: `${list.description} Title = ${list.title}.`,
          list: { template: 'genericList' },
          columns: list.columns.filter((col) => !isLookup(col)).map((col) => graphColumn(col)).filter(Boolean),
        },
      });
      isNew = true;
      list.columns.filter((col) => !isLookup(col) && !graphColumn(col)).forEach((col) => report.warnings.push(`Add by hand in SharePoint: ${list.displayName} › ${col.name} (${col.type} column)`));
      report.created.push(list.displayName);
      log(`Created list: ${list.displayName}`);
    } else {
      const cols = await getAll(graph, `/sites/${site.id}/lists/${found.id}/columns?$select=id,name,displayName`);
      const names = new Set(cols.map((c) => c.name));
      for (const col of list.columns) {
        if (names.has(col.name) || isLookup(col)) continue;
        if (!graphColumn(col)) {
          report.warnings.push(`Add by hand in SharePoint: ${list.displayName} › ${col.name} (${col.type} column)`);
          continue;
        }
        await graph(`/sites/${site.id}/lists/${found.id}/columns`, { method: 'POST', body: graphColumn(col) });
        report.columnsAdded.push(`${list.displayName}.${col.name}`);
        log(`Added column: ${list.displayName} › ${col.name}`);
      }
    }

    // Checks: Graph can neither set nor read them, so each one is listed to set or compare by hand
    // (column settings › Column Validation; list settings › Validation settings). Formulas are
    // printed with the names this site shows, which can differ from the schema on older lists.
    const checks = list.columns.filter((c) => c.check);
    let rename = (formula) => formula;
    if (checks.length || list.rowCheck) {
      const live = await getAll(graph, `/sites/${site.id}/lists/${found.id}/columns?$select=name,displayName`);
      const pairs = list.columns
        .map((c) => [c.displayName || c.name, live.find((l) => l.name === c.name)?.displayName])
        .filter(([want, shown]) => shown && shown !== want);
      // One pass over the original [references], so a name put in is never replaced again.
      const shownFor = new Map(pairs);
      rename = (formula) => formula.replace(/\[([^\]]+)\]/g, (ref, name) => (shownFor.has(name) ? `[${shownFor.get(name)}]` : ref));
      for (const col of checks) {
        const shown = live.find((l) => l.name === col.name)?.displayName || col.displayName || col.name;
        report.warnings.push(`Check by hand in SharePoint: ${list.displayName} › column ${shown} › Column Validation › formula ${rename(col.check.formula)} › message "${col.check.message}"`);
      }
    }
    if (list.titleUnique) {
      const cols = await getAll(graph, `/sites/${site.id}/lists/${found.id}/columns?$select=id,name,enforceUniqueValues`);
      const title = cols.find((c) => c.name === 'Title');
      if (title && !title.enforceUniqueValues) {
        await graph(`/sites/${site.id}/lists/${found.id}/columns/${title.id}`, { method: 'PATCH', body: { indexed: true, enforceUniqueValues: true } });
        report.checksAdded.push(`${list.displayName}.Title (unique)`);
        log(`Unique: ${list.displayName} › Title`);
      }
    }
    if (list.rowCheck) {
      report.warnings.push(`Check by hand in SharePoint: ${list.displayName} › List settings › Validation settings › formula ${rename(list.rowCheck.formula)} › message "${list.rowCheck.message}"`);
    }

    if (list.titleIndexed) {
      const cols = await getAll(graph, `/sites/${site.id}/lists/${found.id}/columns?$select=id,name,indexed`);
      const title = cols.find((c) => c.name === 'Title');
      if (title && !title.indexed) {
        await graph(`/sites/${site.id}/lists/${found.id}/columns/${title.id}`, { method: 'PATCH', body: { indexed: true } });
        log(`Indexed: ${list.displayName} › Title`);
      }
    }

    if (list.seed) {
      // Each starting row is added only if its setting or ticket type is missing, so a run that
      // stopped halfway can be repeated; rows the committee already filled in are left alone.
      const seedKey = (fields) => fields.TicketType || fields.Title;
      const existing = isNew ? [] : await getAll(graph, `/sites/${site.id}/lists/${found.id}/items?$expand=fields($select=Title,TicketType)`);
      const have = new Set(existing.map((item) => seedKey(item.fields || {})));
      const missing = list.seed.filter((fields) => !have.has(seedKey(fields)));
      for (const fields of missing) {
        await graph(`/sites/${site.id}/lists/${found.id}/items`, { method: 'POST', body: { fields } });
      }
      if (missing.length) {
        report.seeded.push(`${list.displayName} (${missing.length} rows)`);
        log(`Added starting rows: ${list.displayName} (${missing.length})`);
      }
    }

    report.env[envName(list.key)] = found.id;
    listIds.set(list.displayName, found.id);
  }

  for (const list of LISTS.filter((l) => l.columns.some(isLookup))) {
    const id = listIds.get(list.displayName);
    const names = new Set((await getAll(graph, `/sites/${site.id}/lists/${id}/columns?$select=name`)).map((c) => c.name));
    for (const col of list.columns.filter((c) => isLookup(c) && !names.has(c.name))) {
      const body = graphColumn(col, (name) => listIds.get(name) || null);
      if (!body) {
        report.warnings.push(`Add by hand in SharePoint: ${list.displayName} › ${col.name} (lookup to the ${col.list} list, which is missing)`);
        continue;
      }
      await graph(`/sites/${site.id}/lists/${id}/columns`, { method: 'POST', body });
      report.columnsAdded.push(`${list.displayName}.${col.name}`);
      log(`Added column: ${list.displayName} › ${col.name} (from the ${col.list} list)`);
    }
  }
  return report;
}

/** Graph with a ready-made delegated token (a site owner's, from the Azure CLI). */
function tokenGraph(token) {
  return async function graph(path, { method = 'GET', body } = {}) {
    const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Graph ${method} ${path.split('?')[0]} failed: ${data?.error?.code || res.status} ${data?.error?.message || ''}`);
    return data;
  };
}

async function main() {
  const args = process.argv.slice(2);
  const siteIndex = args.indexOf('--site');
  const siteUrl = siteIndex >= 0 ? args[siteIndex + 1] : '';
  const dryRun = args.includes('--dry-run');
  let lists = REGISTRATION_LISTS;
  if (args.includes('--newsletter')) lists = NEWSLETTER_LISTS;
  if (args.includes('--membership')) lists = MEMBERSHIP_LISTS;
  if (args.includes('--website')) lists = WEBSITE_LISTS;
  if (args.includes('--outreach')) lists = OUTREACH_LISTS;
  if (args.includes('--worship')) lists = WORSHIP_LISTS;
  if (!siteUrl) {
    console.error('Usage: node scripts/provision-sharepoint.js --site https://<tenant>.sharepoint.com/sites/<site> [--dry-run]');
    process.exit(2);
  }
  let graph = null;
  if (!dryRun && process.env.GRAPH_ACCESS_TOKEN) {
    graph = tokenGraph(process.env.GRAPH_ACCESS_TOKEN);
  } else if (!dryRun) {
    const { GRAPH_TENANT_ID: tenantId, GRAPH_CLIENT_ID: clientId, GRAPH_CLIENT_SECRET: clientSecret } = process.env;
    if (!tenantId || !clientId || !clientSecret) {
      console.error('Set GRAPH_TENANT_ID, GRAPH_CLIENT_ID and GRAPH_CLIENT_SECRET in this terminal first (see docs/registration/setup.md).');
      process.exit(2);
    }
    const { createGraphClient } = require('../src/graph');
    graph = createGraphClient({ tenantId, clientId, clientSecret });
  }
  const report = await provision(graph, siteUrl, { dryRun, lists });
  if (dryRun) return;
  console.log('\nDone.');
  if (report.created.length) console.log(`Lists created: ${report.created.join(', ')}`);
  if (report.columnsAdded.length) console.log(`Columns added: ${report.columnsAdded.join(', ')}`);
  if (report.checksAdded.length) console.log(`Checks added: ${report.checksAdded.join(', ')}`);
  report.warnings.forEach((w) => console.log(`Note: ${w}`));
  console.log('\nAzure app settings for the website (these are IDs, not secrets):');
  for (const [k, v] of Object.entries(report.env)) console.log(`${k}=${v}`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Setup stopped: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { provision, parseSite, envName, WEBSITE_LISTS };
