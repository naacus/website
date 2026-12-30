'use strict';

// The outreach lists (schema.js), found by display name on the website content site, through
// Microsoft Graph; plus an in-memory copy with the same methods for tests and `npm start`.
// A list that doesn't exist yet reads as null: the site then keeps every program open nationwide.

const NAMES = {
  availability: 'Program availability',
  regions: 'Regions',
  leaders: 'Diocesan leaders',
  campaigns: 'Fundraising campaigns',
  notify: 'Notify me',
  insights: 'Outreach insights',
  donations: 'Donations',
};

const LIST_IDS_MS = 10 * 60 * 1000;

const asList = (value) => {
  if (Array.isArray(value)) return value;
  return value === undefined || value === null || value === '' ? [] : [value];
};

// Region columns look up the Regions list: Graph gives several as [{ LookupId, LookupValue }], but
// one only as <Name>LookupId (matched to the Regions rows by id). Plain names (older choice columns,
// the in-memory store) read the same way.
const regionNames = (value) => asList(value).map((v) => (v && typeof v === 'object' ? v.LookupValue : v)).filter(Boolean);

/** SharePoint rows → plain records the rules in core.js read. */
const PARSE = {
  availability: (f) => ({ program: f.Title, scope: f.Scope, regions: regionNames(f.Regions), opens: f.Opens, closes: f.Closes }),
  regions: (f) => ({ name: f.Title, states: f.States }),
  leaders: (f, regionById = {}) => ({
    id: f.id, name: f.Title, diocese: f.Diocese, region: regionNames(f.Region)[0] || regionById[f.RegionLookupId], role: f.Role,
    active: f.Active !== false, account: f.Account || '', language: f.Language === 'fr' ? 'fr' : 'en', lastDigest: f.LastDigest || '', etag: f.eTagOfRow || null,
  }),
  campaigns: (f) => ({ name: f.Title, scope: f.Scope, regions: regionNames(f.Regions), goal: Number(f.Goal) || 0, starts: f.Starts, ends: f.Ends }),
};

function createOutreachStore(graph, { siteId }) {
  const site = `/sites/${encodeURIComponent(siteId)}`;
  let ids = { at: 0, pending: null };

  // One lookup shared by the lists read together; kept ten minutes, dropped if it fails.
  function listIds(now = Date.now()) {
    if (ids.pending && now - ids.at < LIST_IDS_MS) return ids.pending;
    ids = { at: now, pending: fetchListIds() };
    ids.pending.catch(() => { ids = { at: 0, pending: null }; });
    return ids.pending;
  }

  async function fetchListIds() {
    const map = {};
    let next = `${site}/lists?$select=id,displayName&$top=200`;
    while (next) {
      // eslint-disable-next-line no-await-in-loop
      const page = await graph(next);
      (page?.value || []).forEach((l) => { map[l.displayName] = l.id; });
      next = page?.['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
    }
    return map;
  }

  async function idOf(key) {
    return (await listIds())[NAMES[key]] || null;
  }

  async function findDonation(id, payment) {
    const filter = encodeURIComponent(`fields/Payment eq '${String(payment).replace(/'/g, "''")}'`);
    const page = await graph(`${site}/lists/${id}/items?$expand=fields($select=Title,Payment,Refunded)&$filter=${filter}&$top=1`);
    const item = page?.value?.[0];
    return item ? { ...item.fields, id: item.id, eTag: item.eTag || item['@odata.etag'] } : null;
  }

  async function patchIfUnchanged(url, body, etag) {
    try {
      await graph(url, { method: 'PATCH', body, ...(etag ? { headers: { 'If-Match': etag } } : {}) });
      return true;
    } catch (error) {
      if (error.status === 412) return false;
      throw error;
    }
  }

  async function rows(key) {
    const id = await idOf(key);
    if (!id) return null;
    const out = [];
    let next = `${site}/lists/${id}/items?$expand=fields&$top=200`;
    while (next) {
      // eslint-disable-next-line no-await-in-loop
      const page = await graph(next);
      out.push(...(page?.value || []).map((item) => ({ ...item.fields, id: item.id, eTagOfRow: item.eTag || item['@odata.etag'] || null })));
      next = page?.['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
    }
    return out;
  }

  return {
    async readConfig() {
      const [availability, regions, leaders, campaigns] = await Promise.all(
        ['availability', 'regions', 'leaders', 'campaigns'].map((key) => rows(key)),
      );
      const regionById = Object.fromEntries((regions || []).map((r) => [String(r.id), r.Title]));
      const parse = (key, list) => (list ? list.map((f) => PARSE[key](f, regionById)) : null);
      return {
        availability: parse('availability', availability),
        regions: parse('regions', regions),
        leaders: parse('leaders', leaders),
        campaigns: parse('campaigns', campaigns),
      };
    },

    /** Adds a Notify me row; false when the list doesn't exist yet. */
    async addNotify(r) {
      const id = await idOf('notify');
      if (!id) return false;
      await graph(`${site}/lists/${id}/items`, {
        method: 'POST',
        body: {
          fields: {
            Title: r.email, Program: r.program, Diocese: r.diocese, Region: r.region || 'None',
            State: r.state, Language: r.language, AskedOn: r.askedOn,
          },
        },
      });
      return true;
    },

    /** Has this address already asked for this program? (one row per person and program). */
    async hasNotify(email, program) {
      const id = await idOf('notify');
      if (!id) return false;
      const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
      const filter = encodeURIComponent(`fields/Title eq ${q(email)} and fields/Program eq ${q(program)}`);
      const page = await graph(`${site}/lists/${id}/items?$expand=fields($select=Title)&$filter=${filter}&$top=1`, {
        headers: { Prefer: 'HonorNonIndexedQueriesWarningMayFailRandomly' },
      });
      return Boolean(page?.value?.length);
    },

    // Two requests at the same moment can both add a row for one person and program (SharePoint
    // can't make Title + Program unique): rows are counted once per address and program.
    async readNotify() {
      const list = await rows('notify');
      if (!list) return null;
      const seen = new Set();
      return list.filter((f) => {
        const key = `${String(f.Title || '').toLowerCase()}|${f.Program}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).map((f) => ({ program: f.Program, region: f.Region === 'None' ? '' : f.Region, told: f.Told === true }));
    },

    /** Notify me rows not yet told, with their id, address and language (for the opening email). */
    async listNotifyPending() {
      const list = await rows('notify');
      if (!list) return [];
      return list.filter((f) => f.Told !== true && f.Title).map((f) => ({
        id: f.id, etag: f.eTagOfRow || null, email: String(f.Title).toLowerCase(), program: f.Program, region: f.Region === 'None' ? '' : f.Region || '', language: f.Language === 'fr' ? 'fr' : 'en',
      }));
    },

    /**
     * Sets Told on a Notify me row. With etag, only if nobody changed the row since it was read:
     * false when another run got there first (412).
     */
    async markNotifyTold(itemId, told = true, etag = null) {
      const id = await idOf('notify');
      return patchIfUnchanged(`${site}/lists/${id}/items/${encodeURIComponent(itemId)}/fields`, { Told: told }, etag);
    },

    /** Claims a leader's digest week (Diocesan leaders.LastDigest), only over the row as read: false = another run did. */
    async markDigestSent(itemId, week, etag = null) {
      const id = await idOf('leaders');
      return patchIfUnchanged(`${site}/lists/${id}/items/${encodeURIComponent(itemId)}/fields`, { LastDigest: week }, etag);
    },

    /** Adds a gift (once per Stripe payment: a repeated notice changes nothing). False = no list. */
    async addDonation(r) {
      const id = await idOf('donations');
      if (!id) return false;
      if (await findDonation(id, r.payment)) return true;
      try {
        await graph(`${site}/lists/${id}/items`, {
          method: 'POST',
          body: {
            fields: {
              Title: r.payment, Payment: r.payment, Initiative: r.initiative, Amount: r.amount, State: r.state,
              ...(r.region ? { Region: r.region } : {}), GivenOn: r.givenOn, Test: r.test === true,
            },
          },
        });
      } catch (error) {
        // Payment is unique: another notice for this payment was saved at the same moment.
        if (error.status === 409 || (error.status === 400 && /duplicate/i.test(`${error.detail || ''} ${error.message || ''}`))) return true;
        throw error;
      }
      return true;
    },

    /**
     * Records a refund on a gift; false when the payment isn't a recorded gift, null with no list. Refund notices can
     * arrive out of order or together: the largest amount is kept, and a write is refused (412)
     * if another notice changed the row since it was read, which is then read again.
     */
    async refundDonation(payment, refunded) {
      const id = await idOf('donations');
      if (!id) return null; // no list (not "not a gift"): the caller retries
      for (let attempt = 0; attempt < 6; attempt += 1) {
        // eslint-disable-next-line no-await-in-loop
        const row = await findDonation(id, payment);
        if (!row) return false;
        if (!(refunded > (Number(row.Refunded) || 0))) return true;
        try {
          // eslint-disable-next-line no-await-in-loop
          await graph(`${site}/lists/${id}/items/${row.id}/fields`, {
            method: 'PATCH', body: { Refunded: refunded }, ...(row.eTag ? { headers: { 'If-Match': row.eTag } } : {}),
          });
          return true;
        } catch (error) {
          if (error.status !== 412) throw error;
        }
      }
      throw new Error(`donation ${payment} kept changing`);
    },

    // Payment is unique, but a list made by hand may lack that: one row per payment is counted,
    // with its largest refund (refundDonation updates the first matching row).
    async readDonations() {
      const list = await rows('donations');
      if (!list) return null;
      const byPayment = new Map();
      list.forEach((f) => {
        const key = f.Payment || f.Title || Symbol('row');
        const row = {
          region: f.Region === 'None' ? '' : f.Region || '', amount: Number(f.Amount) || 0, refunded: Number(f.Refunded) || 0, test: f.Test === true,
        };
        const seen = byPayment.get(key);
        if (!seen) byPayment.set(key, row);
        else seen.refunded = Math.max(seen.refunded, row.refunded);
      });
      return [...byPayment.values()];
    },

    /** One row per region in Outreach insights: updated in place, added when missing. */
    async writeInsights(records) {
      const id = await idOf('insights');
      if (!id) return false;
      const existing = (await rows('insights')) || [];
      for (const r of records) {
        const fields = {
          Title: r.region, OpenNow: r.openNow, Members: r.members, Volunteers: r.volunteers, Newsletter: r.newsletter,
          NotifyMe: r.notifyMe, Raised: r.raised, Gifts: r.gifts, Leaders: r.leaders, UpdatedAt: r.updatedAt,
        };
        const row = existing.find((e) => e.Title === r.region);
        // eslint-disable-next-line no-await-in-loop
        if (row) await graph(`${site}/lists/${id}/items/${row.id}/fields`, { method: 'PATCH', body: fields });
        // eslint-disable-next-line no-await-in-loop
        else await graph(`${site}/lists/${id}/items`, { method: 'POST', body: { fields } });
      }
      return true;
    },
  };
}

/** Same methods, in memory: tests and the local server. `config` = what readConfig answers. */
function createMemoryOutreachStore(config = {}) {
  const notify = [];
  const donations = [];
  let insights = [];
  return {
    notify,
    get insights() { return insights; },
    async readConfig() {
      return { availability: null, regions: null, leaders: null, campaigns: null, ...config };
    },
    async addNotify(r) { notify.push({ ...r }); return true; },
    async hasNotify(email, program) { return notify.some((n) => n.email === email && n.program === program); },
    async readNotify() { return notify.map((n) => ({ program: n.program, region: n.region || '', told: n.told === true })); },
    async listNotifyPending() {
      return notify.map((n, i) => ({ ...n, id: n.id || String(i + 1) })).filter((n) => !n.told)
        .map((n) => ({ id: n.id, email: n.email, program: n.program, region: n.region || '', language: n.language === 'fr' ? 'fr' : 'en' }));
    },
    async markNotifyTold(itemId, told = true) { notify.forEach((n, i) => { if ((n.id || String(i + 1)) === itemId) n.told = told; }); return true; },
    async markDigestSent(itemId, week) { (config.leaders || []).forEach((l) => { if (l.id === itemId) l.lastDigest = week; }); return true; },
    async writeInsights(records) { insights = records.map((r) => ({ ...r })); return true; },
    donations,
    async addDonation(r) { if (!donations.some((d) => d.payment === r.payment)) donations.push({ ...r, refunded: 0 }); return true; },
    async refundDonation(payment, refunded) {
      const row = donations.find((d) => d.payment === payment);
      if (!row) return false;
      row.refunded = Math.max(row.refunded, refunded);
      return true;
    },
    async readDonations() { return donations.map((d) => ({ region: d.region === 'None' ? '' : d.region || '', amount: d.amount, refunded: d.refunded, test: d.test === true })); },
  };
}

module.exports = { createOutreachStore, createMemoryOutreachStore, NAMES };
