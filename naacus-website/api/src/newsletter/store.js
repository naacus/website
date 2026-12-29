'use strict';

// Newsletter subscribers in the "Newsletter subscribers" SharePoint list (see schema.js),
// through Microsoft Graph, plus an in-memory copy with the same methods for tests and npm start.

const SUBSCRIBER_COLUMNS = {
  email: 'Title',
  firstName: 'FirstName',
  language: 'Language',
  frequency: 'Frequency',
  announcements: 'Announcements',
  conference2027: 'Conference2027',
  status: 'Status',
  token: 'Token',
  source: 'Source',
  subscribedAt: 'SubscribedAt',
  confirmSentAt: 'ConfirmSentAt',
  confirmedAt: 'ConfirmedAt',
  unsubscribedAt: 'UnsubscribedAt',
};

// Written only (never read back by the site): the conference sign-up's optional details and
// campaign source. Kept out of SUBSCRIBER_COLUMNS so reads and the sign-up itself keep working
// on a list where these columns haven't been added yet.
const EXTRA_COLUMNS = {
  lastName: 'LastName',
  state: 'State',
  diocese: 'Diocese',
  parish: 'Parish',
  region: 'Region',
  profileKey: 'ProfileKey',
  profileKeyExpires: 'ProfileKeyExpires',
  utmSource: 'UtmSource',
  utmMedium: 'UtmMedium',
  utmCampaign: 'UtmCampaign',
  utmContent: 'UtmContent',
  utmTerm: 'UtmTerm',
  channel: 'Channel',
  adClick: 'AdClick',
};
const ALL_COLUMNS = { ...SUBSCRIBER_COLUMNS, ...EXTRA_COLUMNS };

const toFields = (record) => {
  const fields = {};
  Object.entries(ALL_COLUMNS).forEach(([key, column]) => {
    if (record[key] !== undefined) fields[column] = record[key];
  });
  return fields;
};

const fromItem = (item) => {
  const record = { id: String(item.id) };
  Object.entries(SUBSCRIBER_COLUMNS).forEach(([key, column]) => {
    const value = item.fields?.[column];
    record[key] = value === undefined ? null : value;
  });
  record.announcements = Boolean(record.announcements);
  record.conference2027 = Boolean(record.conference2027);
  return record;
};

// OData string literal: single quotes doubled. Callers pass only checked values.
const literal = (value) => `'${String(value).replace(/'/g, "''")}'`;

function createNewsletterStore(graph, { siteId, subscribersListId }) {
  const items = `/sites/${encodeURIComponent(siteId)}/lists/${encodeURIComponent(subscribersListId || '')}/items`;
  const select = Object.values(SUBSCRIBER_COLUMNS).join(',');

  async function findOne(column, value) {
    const filter = encodeURIComponent(`fields/${column} eq ${literal(value)}`);
    const page = await graph(`${items}?$expand=fields($select=${select})&$filter=${filter}&$top=2`);
    const item = (page?.value || [])[0];
    return item ? fromItem(item) : null;
  }

  return {
    findByEmail: (email) => findOne('Title', email),
    findByToken: (token) => findOne('Token', token),
    // The row whose optional-details key (hashed) this is, with when the key expires.
    async findByProfileKey(hash) {
      const filter = encodeURIComponent(`fields/ProfileKey eq ${literal(hash)}`);
      const page = await graph(`${items}?$expand=fields($select=${select},ProfileKeyExpires)&$filter=${filter}&$top=2`);
      const item = (page?.value || [])[0];
      if (!item) return null;
      // etag: the row's version, so the one-time key can be used only once (If-Match on update).
      return { ...fromItem(item), profileKeyExpires: item.fields?.ProfileKeyExpires || null, etag: item.eTag || item['@odata.etag'] || null };
    },
    async create(record) {
      const item = await graph(items, { method: 'POST', body: { fields: toFields(record) } });
      return { ...record, id: String(item.id) };
    },
    // With etag, SharePoint refuses (412) if the row changed since it was read: error.conflict.
    async update(id, changes, etag) {
      try {
        await graph(`${items}/${encodeURIComponent(id)}/fields`, {
          method: 'PATCH', body: toFields(changes), ...(etag ? { headers: { 'If-Match': etag } } : {}),
        });
      } catch (error) {
        if (error.status === 412) error.conflict = true;
        throw error;
      }
    },
  };
}

function createMemoryNewsletterStore(rows = []) {
  const data = rows.map((r, i) => ({ id: String(i + 1), ...r, version: 1 }));
  let next = data.length + 1;
  const copy = (r) => {
    if (!r) return null;
    const { version, ...rest } = r;
    return { ...rest, etag: `"${r.id},${version}"` };
  };
  return {
    rows: data,
    async findByEmail(email) { return copy(data.find((r) => r.email === email)); },
    async findByToken(token) { return copy(data.find((r) => r.token === token)); },
    async findByProfileKey(hash) { return copy(data.find((r) => r.profileKey === hash)); },
    async create(record) {
      const row = { ...record, id: String(next), version: 1 };
      next += 1;
      data.push(row);
      return copy(row);
    },
    async update(id, changes, etag) {
      const row = data.find((r) => r.id === id);
      if (!row) throw new Error('not found');
      if (etag && etag !== `"${row.id},${row.version}"`) {
        const error = new Error('Precondition failed');
        error.status = 412;
        error.conflict = true;
        throw error;
      }
      Object.assign(row, changes);
      row.version += 1;
    },
  };
}

module.exports = { createNewsletterStore, createMemoryNewsletterStore, SUBSCRIBER_COLUMNS, EXTRA_COLUMNS };
