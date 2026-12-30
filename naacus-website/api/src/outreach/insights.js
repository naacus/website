'use strict';

// Outreach insights: one row per region in the SharePoint list of that name, refreshed by the
// hourly membership tasks (.github/workflows/membership-tasks.yml). Counts and totals only, no
// names of people. Raised and Gifts come from the Donations list (gifts from the Donate page).

const { PROGRAMS, regionsFrom, availabilityFrom } = require('./core');
const { statesByRegion } = require('./handlers');

const PAID = ['Active', 'Dues due', 'Lapsed'];

/**
 * Counts the rows of one SharePoint list by Region, reading only Region, Status and TestMode.
 * keep(fields) says which rows count. { Northeast: 3, …, None: 1 }.
 */
async function tallyByRegion(graph, items, keep, extra = []) {
  const out = {};
  const select = ['Region', 'Status', ...extra].join(',');
  let next = `${items}?$expand=fields($select=${select})&$top=500`;
  while (next) {
    // eslint-disable-next-line no-await-in-loop
    const page = await graph(next);
    (page?.value || []).forEach(({ fields = {} }) => {
      if (!keep(fields)) return;
      const region = fields.Region || 'None';
      out[region] = (out[region] || 0) + 1;
    });
    next = page?.['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
  }
  return out;
}

const listItems = (siteId, listId) => `/sites/${encodeURIComponent(siteId)}/lists/${encodeURIComponent(listId)}/items`;

/** The three counts the insights need, from the live lists (null when a list isn't configured). */
function graphTallies(graph, config) {
  const m = config.membership || {};
  const n = config.newsletter || {};
  return {
    // Paying members (Active, Dues due, Lapsed); test-mode sign-ups are left out.
    members: () => (m.membersListId
      ? tallyByRegion(graph, listItems(m.siteId, m.membersListId), (f) => PAID.includes(f.Status) && f.TestMode !== true, ['TestMode'])
      : null),
    // Every volunteer application except those marked Not now.
    volunteers: () => (m.volunteersListId
      ? tallyByRegion(graph, listItems(m.siteId, m.volunteersListId), (f) => f.Status !== 'Not now')
      : null),
    // Confirmed newsletter subscribers.
    newsletter: () => (n.subscribersListId
      ? tallyByRegion(graph, listItems(n.siteId, n.subscribersListId), (f) => f.Status === 'Active')
      : null),
  };
}

/** The insight rows, one per region of the committee's Regions list. Pure: easy to test. */
function buildInsights({ data, members, volunteers, newsletter, notify, donations, now }) {
  const open = statesByRegion(data, now);
  const count = (tally, region) => (tally ? tally[region] || 0 : undefined);
  return Object.keys(data.regions).map((region) => {
    const openHere = Object.keys(PROGRAMS).filter((key) => open[key][region] === 'open').map((key) => PROGRAMS[key]);
    const dioceses = new Set((data.leaders || [])
      .filter((l) => l.active && l.region === region && l.diocese)
      .map((l) => l.diocese));
    // Real gifts only (no test mode); Raised is net of refunds; a fully refunded gift isn't counted.
    const gifts = donations ? donations.filter((d) => !d.test && d.region === region && d.amount - d.refunded > 0) : null;
    return {
      region,
      openNow: openHere.length === Object.keys(PROGRAMS).length ? 'All programs' : (openHere.join(', ') || 'None'),
      members: count(members, region),
      volunteers: count(volunteers, region),
      newsletter: count(newsletter, region),
      notifyMe: notify ? notify.filter((r) => !r.told && r.region === region).length : undefined,
      // The column is text ("Dioceses with a leader"): the number of distinct dioceses.
      leaders: String(dioceses.size),
      raised: gifts ? Math.round(gifts.reduce((sum, d) => sum + d.amount - d.refunded, 0) * 100) / 100 : undefined,
      gifts: gifts ? gifts.length : undefined,
      updatedAt: now.toISOString(),
    };
  });
}

/** Reads the counts and writes the Outreach insights rows. Returns how many rows were written. */
async function refreshInsights({ outreachStore, tallies, now = new Date(), log = () => {} }) {
  if (!outreachStore?.writeInsights) return 0;
  // A strict read: unlike the forms (which fall back to "everything open"), a failed read here
  // throws, so the stored rows are kept and the hourly run reports an error.
  const raw = await outreachStore.readConfig();
  const data = { regions: regionsFrom(raw.regions), availability: availabilityFrom(raw.availability), leaders: raw.leaders || [] };
  const read = async (name, fn) => {
    try {
      return fn ? await fn() : null;
    } catch (error) {
      log(`insights: ${name} not counted: ${error.message}`);
      return null;
    }
  };
  const [members, volunteers, newsletter, notify, donations] = await Promise.all([
    read('members', tallies?.members),
    read('volunteers', tallies?.volunteers),
    read('newsletter', tallies?.newsletter),
    read('notify me', () => outreachStore.readNotify()),
    read('donations', outreachStore.readDonations ? () => outreachStore.readDonations() : null),
  ]);
  const records = buildInsights({ data, members, volunteers, newsletter, notify, donations, now });
  const written = await outreachStore.writeInsights(records);
  return written ? records.length : 0;
}

module.exports = { buildInsights, refreshInsights, graphTallies, tallyByRegion };
