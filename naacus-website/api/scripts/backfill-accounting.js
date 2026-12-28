'use strict';

// Writes the accounting columns (Registration fees, Items, Ticket price, Line total...) on paid and
// refunded orders, for orders from before they existed or a write that failed. Safe to run more than once. Needs the same settings as the website:
// the Graph app and the SHAREPOINT_* list ids, set in this terminal.
//
//   node scripts/backfill-accounting.js            (all paid orders)
//   node scripts/backfill-accounting.js --dry-run  (counts them, writes nothing)

const { loadConfig } = require('../src/config');
const { createGraphClient } = require('../src/graph');
const { createSharePointStore } = require('../src/store/sharepoint');
const { recordAccounting } = require('../src/accounting');

async function backfill(store, { dryRun = false, log = console.log } = {}) {
  const numbers = [...await store.listAccountingOrderNumbers()];
  log(`${numbers.length} paid or refunded orders`);
  if (dryRun) return { done: 0, failed: 0, total: numbers.length };
  let done = 0;
  let failed = 0;
  for (const number of numbers) {
    // eslint-disable-next-line no-await-in-loop
    if (await recordAccounting(store, number, log)) done += 1; else failed += 1;
  }
  log(`Written: ${done}. Not written: ${failed}.`);
  return { done, failed, total: numbers.length };
}

async function main() {
  const config = loadConfig();
  if (!config.graph.tenantId || !config.graph.clientId || !config.graph.clientSecret) {
    console.error('Set GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET and the SHAREPOINT_* list ids first (see docs/registration/setup.md).');
    process.exit(2);
  }
  const store = createSharePointStore(createGraphClient(config.graph), config.graph);
  const { failed } = await backfill(store, { dryRun: process.argv.includes('--dry-run') });
  if (failed) process.exit(1);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Stopped: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { backfill };
