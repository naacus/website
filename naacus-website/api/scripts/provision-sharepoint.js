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
 *   node scripts/provision-sharepoint.js --site … --website      (Speakers, Questions and answers, ShowRegisterButton)
 *   node scripts/provision-sharepoint.js --site … --outreach     (the 6 outreach-by-region lists, on the website content site)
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

const { LISTS, graphColumn, columnValidation } = require('../src/store/schema');
const { NEWSLETTER_LISTS } = require('../src/newsletter/schema');
const { MEMBERSHIP_LISTS } = require('../src/members/schema');
const { OUTREACH_LISTS } = require('../src/outreach/schema');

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
      log(`${list.displayName}  (${list.editedBy === 'committee' ? 'edited by the committee' : 'filled in by the site'})`);
      log(`  Title = ${list.title}${list.titleIndexed ? ' (indexed)' : ''}`);
      for (const col of list.columns) {
        log(`  ${col.name}: ${col.type}${col.choices ? ` [${col.choices.join(', ')}]` : ''}${col.indexed ? ' (indexed)' : ''}${col.required ? ' (required)' : ''}${col.check ? ` (check: ${col.check.formula})` : ''}`);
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
          columns: list.columns.map(graphColumn).filter(Boolean),
        },
      });
      isNew = true;
      list.columns.filter((col) => !graphColumn(col)).forEach((col) => report.warnings.push(`Add by hand in SharePoint: ${list.displayName} › ${col.name} (${col.type} column)`));
      report.created.push(list.displayName);
      log(`Created list: ${list.displayName}`);
    } else {
      const cols = await getAll(graph, `/sites/${site.id}/lists/${found.id}/columns?$select=id,name,displayName`);
      const names = new Set(cols.map((c) => c.name));
      for (const col of list.columns) {
        if (names.has(col.name)) continue;
        if (!graphColumn(col)) {
          report.warnings.push(`Add by hand in SharePoint: ${list.displayName} › ${col.name} (${col.type} column)`);
          continue;
        }
        await graph(`/sites/${site.id}/lists/${found.id}/columns`, { method: 'POST', body: graphColumn(col) });
        report.columnsAdded.push(`${list.displayName}.${col.name}`);
        log(`Added column: ${list.displayName} › ${col.name}`);
      }
    }

    // Checks: put on columns that already exist (new ones get them when they are made), a unique
    // Title, and the list's row check, which Graph can't set: that one is done by hand.
    const withCheck = list.columns.filter((col) => col.check);
    if (!isNew && withCheck.length) {
      const cols = await getAll(graph, `/sites/${site.id}/lists/${found.id}/columns?$select=id,name,validation`);
      for (const col of withCheck) {
        const current = cols.find((c) => c.name === col.name);
        if (!current) continue;
        // Up to date only if the formula and the English message both match.
        const message = (current.validation?.descriptions || []).find((d) => d.languageTag === 'en-US')?.displayName;
        if (current.validation?.formula === col.check.formula && message === col.check.message) continue;
        await graph(`/sites/${site.id}/lists/${found.id}/columns/${current.id}`, { method: 'PATCH', body: { validation: columnValidation(col.check) } });
        report.checksAdded.push(`${list.displayName}.${col.name}`);
        log(`Check added: ${list.displayName} › ${col.name}`);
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
      report.warnings.push(`Set by hand in SharePoint: ${list.displayName} › List settings › Validation settings › formula ${list.rowCheck.formula} › message "${list.rowCheck.message}"`);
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
