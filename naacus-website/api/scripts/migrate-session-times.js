#!/usr/bin/env node
'use strict';

/*
 * One-time: copies each session's Day + StartTime/EndTime (Philadelphia clock time, text) into the
 * Starts/Ends date-and-time columns (stored in UTC), in Sessions and in Session choices. Rows that
 * already have Starts are left alone; a time it can't read is reported and skipped.
 *
 *   node scripts/migrate-session-times.js --site https://naacus.sharepoint.com/sites/NAACUS2027 --dry-run
 *   node scripts/migrate-session-times.js --site https://naacus.sharepoint.com/sites/NAACUS2027
 *
 * Signs in as the website's app registration (GRAPH_TENANT_ID, GRAPH_CLIENT_ID,
 * GRAPH_CLIENT_SECRET in the admin's terminal), or GRAPH_ACCESS_TOKEN.
 */

const { createGraphClient } = require('../src/graph');
const { sharePointDay, parseTime } = require('../src/eventData');
const { venueMoment, venueEnd } = require('../src/venueTime');

const LISTS = [
  { name: 'Sessions', fields: ['Title', 'Day', 'StartTime', 'EndTime', 'Starts', 'Ends'], ends: true },
  { name: 'Session choices', fields: ['Title', 'Day', 'StartTime', 'Starts'], ends: false },
];

function tokenGraph(token) {
  return async (path, { method = 'GET', body } = {}) => {
    const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
      method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`${method} ${path.split('?')[0]}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    return res.status === 204 ? null : res.json();
  };
}

/** What to write for one row, or a reason it is skipped. */
function plan(fields, withEnds) {
  if (fields.Starts) return { skip: 'already has Starts' };
  const day = sharePointDay(fields.Day);
  const start = parseTime(fields.StartTime);
  if (!day || !start) return { skip: `can't read day "${fields.Day}" / start "${fields.StartTime}"` };
  const out = { Starts: venueMoment(day, start).toISOString() };
  if (withEnds && !fields.Ends) {
    const end = parseTime(fields.EndTime);
    if (end) out.Ends = venueEnd(day, start, end).toISOString();
    else if (fields.EndTime) return { skip: `can't read end "${fields.EndTime}"` };
  }
  return { write: out };
}

async function migrate(graph, siteUrl, { dryRun = true, log = console.log } = {}) {
  const url = new URL(siteUrl);
  const site = await graph(`/sites/${url.hostname}:${url.pathname.split('/').slice(0, 3).join('/')}`);
  const lists = (await graph(`/sites/${site.id}/lists?$select=id,displayName`)).value;
  const report = { written: 0, skipped: 0 };
  for (const spec of LISTS) {
    const list = lists.find((l) => l.displayName === spec.name);
    if (!list) throw new Error(`List "${spec.name}" not found`);
    let next = `/sites/${site.id}/lists/${list.id}/items?$expand=fields($select=${spec.fields.join(',')})&$top=200`;
    while (next) {
      const page = await graph(next);
      for (const item of page.value) {
        const p = plan(item.fields, spec.ends);
        if (p.skip) {
          report.skipped += 1;
          if (p.skip !== 'already has Starts') log(`${spec.name} #${item.id}: skipped, ${p.skip}`);
          continue;
        }
        log(`${spec.name} #${item.id}: ${item.fields.Day?.slice(0, 10)} ${item.fields.StartTime}${spec.ends ? `–${item.fields.EndTime || ''}` : ''} → ${p.write.Starts}${p.write.Ends ? ` – ${p.write.Ends}` : ''}`);
        if (!dryRun) await graph(`/sites/${site.id}/lists/${list.id}/items/${item.id}/fields`, { method: 'PATCH', body: p.write });
        report.written += 1;
      }
      next = page['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
    }
  }
  log(`${dryRun ? 'Would write' : 'Wrote'} ${report.written} rows; ${report.skipped} skipped.`);
  return report;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const site = args[args.indexOf('--site') + 1];
  if (!args.includes('--site') || !site) {
    console.error('Usage: node scripts/migrate-session-times.js --site https://<tenant>.sharepoint.com/sites/<site> [--dry-run]');
    process.exit(1);
  }
  const graph = process.env.GRAPH_ACCESS_TOKEN
    ? tokenGraph(process.env.GRAPH_ACCESS_TOKEN)
    : createGraphClient({ tenantId: process.env.GRAPH_TENANT_ID, clientId: process.env.GRAPH_CLIENT_ID, clientSecret: process.env.GRAPH_CLIENT_SECRET });
  migrate(graph, site, { dryRun: args.includes('--dry-run') }).catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { migrate, plan };
