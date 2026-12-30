'use strict';

// Membership and volunteer rows in SharePoint (schema.js), through Microsoft Graph, plus an
// in-memory copy with the same methods for tests and `npm start`.

const MEMBER_COLUMNS = {
  number: 'Title',
  type: 'MembershipType',
  status: 'Status',
  firstName: 'FirstName',
  lastName: 'LastName',
  email: 'Email',
  phone: 'Phone',
  dateOfBirth: 'DateOfBirth',
  street: 'Street',
  city: 'City',
  state: 'State',
  zipCode: 'ZipCode',
  country: 'Country',
  groupName: 'GroupName',
  groupMemberCount: 'GroupMemberCount',
  parishName: 'ParishName',
  parishCity: 'ParishCity',
  parishState: 'ParishState',
  diocese: 'Diocese',
  community: 'Community',
  countryOfOrigin: 'CountryOfOrigin',
  yearsInUS: 'YearsInUS',
  occupation: 'Occupation',
  skills: 'Skills',
  ministryInterests: 'MinistryInterests',
  emergencyName: 'EmergencyName',
  emergencyRelationship: 'EmergencyRelationship',
  emergencyPhone: 'EmergencyPhone',
  communicationPreferences: 'CommunicationPreferences',
  hearAbout: 'HearAbout',
  whyJoin: 'WhyJoin',
  language: 'Language',
  joinedOn: 'JoinedOn',
  duesPaidThrough: 'DuesPaidThrough',
  remindersSent: 'RemindersSent',
  stripeSessionId: 'StripeSessionId',
  duesToken: 'DuesToken',
  duesTokenExpires: 'DuesTokenExpires',
  reminderToken: 'ReminderToken',
  reminderTokenExpires: 'ReminderTokenExpires',
  duesLinkSentAt: 'DuesLinkSentAt',
  duesLinkPending: 'DuesLinkPending',
  testMode: 'TestMode',
};

const PAYMENT_COLUMNS = {
  number: 'Title',
  kind: 'Kind',
  amountPaid: 'AmountPaid',
  periodFrom: 'PeriodFrom',
  periodThrough: 'PeriodThrough',
  paidAt: 'PaidAt',
  stripeSessionId: 'StripeSessionId',
  stripePaymentIntentId: 'StripePaymentIntentId',
  memberUpdatedAt: 'MemberUpdatedAt',
  emailClaimedAt: 'EmailClaimedAt',
  emailSentAt: 'EmailSentAt',
  testMode: 'TestMode',
};

const VOLUNTEER_COLUMNS = {
  reference: 'Title',
  status: 'Status',
  firstName: 'FirstName',
  lastName: 'LastName',
  email: 'Email',
  phone: 'Phone',
  city: 'City',
  state: 'State',
  zipCode: 'ZipCode',
  languagesSpoken: 'LanguagesSpoken',
  skills: 'Skills',
  volunteerInterests: 'VolunteerInterests',
  preferredRole: 'PreferredRole',
  availability: 'Availability',
  timePreference: 'TimePreference',
  hoursPerMonth: 'HoursPerMonth',
  previousExperience: 'PreviousExperience',
  specialSkills: 'SpecialSkills',
  backgroundCheckConsent: 'BackgroundCheckConsent',
  emergencyName: 'EmergencyName',
  emergencyRelationship: 'EmergencyRelationship',
  emergencyPhone: 'EmergencyPhone',
  whyVolunteer: 'WhyVolunteer',
  language: 'Language',
  submittedOn: 'SubmittedOn',
  welcomeSentOn: 'WelcomeSentOn',
};

const FEE_COLUMNS = { type: 'Title', registrationFee: 'RegistrationFee', annualDues: 'AnnualDues', status: 'Status' };
const SETTING_COLUMNS = { name: 'Title', value: 'Value' };

// Date-only columns. Written at noon UTC, so a SharePoint site on any U.S. time zone stores the
// same calendar day; read back as YYYY-MM-DD (SharePoint returns an instant on that day).
const DATE_KEYS = new Set(['dateOfBirth', 'duesPaidThrough', 'periodFrom', 'periodThrough']);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const writeDay = (value) => (typeof value === 'string' && DAY_RE.test(value) ? `${value}T12:00:00Z` : value);
const readDay = (value) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);

const toFields = (map, record) => {
  const fields = {};
  Object.entries(map).forEach(([key, column]) => {
    if (record[key] !== undefined) fields[column] = DATE_KEYS.has(key) ? writeDay(record[key]) : record[key];
  });
  return fields;
};

const fromItem = (map, item) => {
  // etag: the row's version, for "update only if nobody changed it since" (If-Match).
  const record = { id: String(item.id), etag: item.eTag || item['@odata.etag'] || null };
  Object.entries(map).forEach(([key, column]) => {
    const value = item.fields?.[column];
    if (value === undefined || value === null) record[key] = null;
    else record[key] = DATE_KEYS.has(key) ? readDay(value) : value;
  });
  return record;
};

// OData string literal: single quotes doubled. Callers pass only checked values.
const literal = (value) => `'${String(value).replace(/'/g, "''")}'`;

/** One SharePoint list: find, list, create and update rows with a column map. */
function graphList(graph, siteId, listId, map) {
  const items = `/sites/${encodeURIComponent(siteId)}/lists/${encodeURIComponent(listId || '')}/items`;
  const select = Object.values(map).join(',');
  async function query(filter, top = 200) {
    const out = [];
    let next = `${items}?$expand=fields($select=${select})${filter ? `&$filter=${encodeURIComponent(filter)}` : ''}&$top=${top}`;
    while (next) {
      // eslint-disable-next-line no-await-in-loop
      const page = await graph(next);
      out.push(...(page?.value || []).map((item) => fromItem(map, item)));
      next = page?.['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
    }
    return out;
  }
  return {
    query,
    async findOne(column, value) {
      return (await query(`fields/${column} eq ${literal(value)}`, 5))[0] || null;
    },
    // One row by its SharePoint id; null when it no longer exists.
    async get(id) {
      try {
        return fromItem(map, await graph(`${items}/${encodeURIComponent(id)}?$expand=fields($select=${select})`));
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },
    async create(record) {
      try {
        const item = await graph(items, { method: 'POST', body: { fields: toFields(map, record) } });
        return { ...record, id: String(item.id) };
      } catch (error) {
        // A unique column already holding this value (SharePoint answers 409, or 400 "duplicate").
        if (error.status === 409 || (error.status === 400 && /duplicate/i.test(`${error.detail || ''} ${error.message || ''}`))) error.duplicate = true;
        throw error;
      }
    },
    // With etag, SharePoint refuses (412) if the row changed since it was read: error.conflict.
    async update(id, changes, etag) {
      try {
        await graph(`${items}/${encodeURIComponent(id)}/fields`, {
          method: 'PATCH', body: toFields(map, changes), ...(etag ? { headers: { 'If-Match': etag } } : {}),
        });
      } catch (error) {
        if (error.status === 412) error.conflict = true;
        throw error;
      }
    },
    async remove(id) {
      try {
        await graph(`${items}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch (error) {
        if (error.status !== 404) throw error; // already gone is fine
      }
    },
  };
}

function createMembershipStore(graph, cfg) {
  const members = graphList(graph, cfg.siteId, cfg.membersListId, MEMBER_COLUMNS);
  const payments = graphList(graph, cfg.siteId, cfg.paymentsListId, PAYMENT_COLUMNS);
  const volunteers = graphList(graph, cfg.siteId, cfg.volunteersListId, VOLUNTEER_COLUMNS);
  const fees = graphList(graph, cfg.siteId, cfg.feesListId, FEE_COLUMNS);
  const settings = graphList(graph, cfg.siteId, cfg.settingsListId, SETTING_COLUMNS);
  return {
    listFees: () => fees.query(''),
    listSettings: () => (cfg.settingsListId ? settings.query('') : Promise.resolve([])),
    findMember: (number) => members.findOne('Title', number),
    // The same row read again by id (never another member with the same number).
    getMember: (id) => members.get(id),
    findMembersByEmail: (email) => members.query(`fields/Email eq ${literal(email)}`, 20),
    // A member can hold two links at once: one they asked for, one from a reminder.
    findMemberByToken: async (token) => (await members.findOne('DuesToken', token)) || members.findOne('ReminderToken', token),
    // Status is indexed; the committee's lists stay small, so dates are compared here.
    listMembersByStatus: (statuses) => members.query(statuses.map((s) => `fields/Status eq ${literal(s)}`).join(' or ')),
    createMember: (record) => members.create(record),
    updateMember: (id, changes, etag) => members.update(id, changes, etag),
    findPayment: (sessionId) => payments.findOne('StripeSessionId', sessionId),
    findPayments: (sessionId) => payments.query(`fields/StripeSessionId eq ${literal(sessionId)}`, 10),
    deletePayment: (id) => payments.remove(id),
    createPayment: (record) => payments.create(record),
    updatePayment: (id, changes, etag) => payments.update(id, changes, etag),
    createVolunteer: (record) => volunteers.create(record),
    listAcceptedVolunteers: () => volunteers.query(`fields/Status eq 'Accepted'`),
    updateVolunteer: (id, changes) => volunteers.update(id, changes),
    // People who agreed to share with their diocesan leader, for the weekly digest. Paid members
    // (by JoinedOn) and volunteers (by SubmittedOn, except "Not now"); Status is indexed, the rest
    // is checked here.
    listShared: async () => {
      const read = async (listId, select, filter) => {
        const out = [];
        let next = `/sites/${encodeURIComponent(cfg.siteId)}/lists/${encodeURIComponent(listId)}/items?$expand=fields($select=${select})&$filter=${encodeURIComponent(filter)}&$top=200`;
        while (next) {
          // eslint-disable-next-line no-await-in-loop
          const page = await graph(next);
          out.push(...(page?.value || []).map((item) => item.fields || {}));
          next = page?.['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
        }
        return out.filter((f) => f.ShareWithLeader === true);
      };
      const paid = ['Active', 'Dues due', 'Lapsed'].map((st) => `fields/Status eq ${literal(st)}`).join(' or ');
      const [m, v] = await Promise.all([
        read(cfg.membersListId, 'FirstName,LastName,GroupName,Email,Phone,ParishName,ParishCity,Diocese,JoinedOn,TestMode,ShareWithLeader', paid),
        cfg.volunteersListId
          ? read(cfg.volunteersListId, 'FirstName,LastName,Email,Phone,Parish,City,Diocese,SubmittedOn,ShareWithLeader', ['New', 'Contacted', 'Accepted'].map((st) => `fields/Status eq ${literal(st)}`).join(' or '))
          : [],
      ]);
      return [
        ...m.filter((f) => f.TestMode !== true).map((f) => ({
          kind: 'member', name: [f.FirstName, f.LastName].filter(Boolean).join(' ') + (f.GroupName ? ` · ${f.GroupName}` : ''),
          email: f.Email || '', phone: f.Phone || '', parish: f.ParishName || '', city: f.ParishCity || '', diocese: f.Diocese || '', on: f.JoinedOn || '',
        })),
        ...v.map((f) => ({
          kind: 'volunteer', name: [f.FirstName, f.LastName].filter(Boolean).join(' '),
          email: f.Email || '', phone: f.Phone || '', parish: f.Parish || '', city: f.City || '', diocese: f.Diocese || '', on: f.SubmittedOn || '',
        })),
      ];
    },
    // Outreach columns (Region, ShareWithLeader, and Diocese on volunteers), written after the row
    // exists and kept out of the column maps: a list where they haven't been added yet still works.
    tagPlace: (table, id, fields) => graph(
      `/sites/${encodeURIComponent(cfg.siteId)}/lists/${encodeURIComponent(table === 'volunteers' ? cfg.volunteersListId : cfg.membersListId)}/items/${encodeURIComponent(id)}/fields`,
      { method: 'PATCH', body: placeFields(fields) },
    ),
  };
}

const placeFields = ({ region, shareWithLeader, diocese, parish }) => ({
  Region: region || 'None',
  ShareWithLeader: shareWithLeader === true,
  ...(diocese !== undefined ? { Diocese: diocese } : {}),
  ...(parish !== undefined ? { Parish: parish } : {}),
});

/** The same methods over arrays, for tests and the local mock. */
function createMemoryMembershipStore({ fees = [], settings = [], members = [], payments = [], volunteers = [] } = {}) {
  const tables = { fees, settings, members, payments, volunteers };
  Object.values(tables).forEach((rows) => rows.forEach((r, i) => { if (!r.id) r.id = String(i + 1); }));
  let next = 1000;
  // Each row has a version, as SharePoint's eTag: an update given an older one is refused.
  const versions = new Map();
  const version = (table, id) => versions.get(`${table}/${id}`) || 1;
  const copy = (table) => (r) => (r ? { ...r, etag: `"${version(table, r.id)}"` } : null);
  const add = (table, record) => {
    next += 1;
    const row = { ...record, id: String(next) };
    delete row.etag;
    tables[table].push(row);
    return copy(table)(row);
  };
  const patch = (table, id, changes, etag) => {
    const row = tables[table].find((r) => r.id === id);
    if (!row) throw new Error('not found');
    if (etag && etag !== `"${version(table, id)}"`) throw Object.assign(new Error('changed since read'), { status: 412, conflict: true });
    const { etag: ignored, ...fields } = changes;
    Object.assign(row, fields);
    versions.set(`${table}/${id}`, version(table, id) + 1);
  };
  const M = copy('members');
  const P = copy('payments');
  return {
    tables,
    async listFees() { return fees.map(copy('fees')); },
    async listSettings() { return settings.map(copy('settings')); },
    async findMember(number) { return M(members.find((r) => r.number === number)); },
    async getMember(id) { return M(members.find((r) => r.id === id)); },
    async findMembersByEmail(email) { return members.filter((r) => r.email === email).map(M); },
    async findMemberByToken(token) { return M(members.find((r) => r.duesToken === token || r.reminderToken === token)); },
    async listMembersByStatus(statuses) { return members.filter((r) => statuses.includes(r.status)).map(M); },
    async createMember(record) { return add('members', record); },
    async updateMember(id, changes, etag) { patch('members', id, changes, etag); },
    async findPayment(sessionId) { return P(payments.find((r) => r.stripeSessionId === sessionId)); },
    async findPayments(sessionId) { return payments.filter((r) => r.stripeSessionId === sessionId).map(P); },
    async deletePayment(id) { const i = tables.payments.findIndex((r) => r.id === id); if (i >= 0) tables.payments.splice(i, 1); },
    async createPayment(record) { return add('payments', record); },
    async updatePayment(id, changes, etag) { patch('payments', id, changes, etag); },
    async createVolunteer(record) { return add('volunteers', record); },
    async listAcceptedVolunteers() { return volunteers.filter((r) => r.status === 'Accepted').map(copy('volunteers')); },
    async updateVolunteer(id, changes) { patch('volunteers', id, changes); },
    async listShared() {
      const paid = ['Active', 'Dues due', 'Lapsed'];
      const share = (r) => (r.place ? r.place.ShareWithLeader : r.shareWithLeader) === true;
      return [
        ...members.filter((r) => paid.includes(r.status) && !r.testMode && share(r)).map((r) => ({
          kind: 'member', name: `${r.firstName || ''} ${r.lastName || ''}`.trim() + (r.groupName ? ` · ${r.groupName}` : ''),
          email: r.email || '', phone: r.phone || '', parish: r.parishName || '', city: r.parishCity || '', diocese: r.place?.Diocese || r.diocese || '', on: r.joinedOn || '',
        })),
        ...volunteers.filter((r) => r.status !== 'Not now' && share(r)).map((r) => ({
          kind: 'volunteer', name: `${r.firstName || ''} ${r.lastName || ''}`.trim(),
          email: r.email || '', phone: r.phone || '', parish: r.place?.Parish || r.parish || '', city: r.city || '', diocese: r.place?.Diocese || r.diocese || '', on: r.submittedOn || '',
        })),
      ];
    },
    async tagPlace(table, id, fields) {
      const row = tables[table].find((r) => r.id === id);
      if (row) row.place = placeFields(fields);
    },
  };
}

module.exports = {
  createMembershipStore, createMemoryMembershipStore, MEMBER_COLUMNS, PAYMENT_COLUMNS, VOLUNTEER_COLUMNS, FEE_COLUMNS, SETTING_COLUMNS,
};
