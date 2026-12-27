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

const toFields = (map, record) => {
  const fields = {};
  Object.entries(map).forEach(([key, column]) => {
    if (record[key] !== undefined) fields[column] = record[key];
  });
  return fields;
};

const fromItem = (map, item) => {
  const record = { id: String(item.id) };
  Object.entries(map).forEach(([key, column]) => {
    const value = item.fields?.[column];
    record[key] = value === undefined ? null : value;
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
    async create(record) {
      const item = await graph(items, { method: 'POST', body: { fields: toFields(map, record) } });
      return { ...record, id: String(item.id) };
    },
    async update(id, changes) {
      await graph(`${items}/${encodeURIComponent(id)}/fields`, { method: 'PATCH', body: toFields(map, changes) });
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
    findMembersByEmail: (email) => members.query(`fields/Email eq ${literal(email)}`, 20),
    findMemberByToken: (token) => members.findOne('DuesToken', token),
    // Status is indexed; the committee's lists stay small, so dates are compared here.
    listMembersByStatus: (statuses) => members.query(statuses.map((s) => `fields/Status eq ${literal(s)}`).join(' or ')),
    createMember: (record) => members.create(record),
    updateMember: (id, changes) => members.update(id, changes),
    findPayment: (sessionId) => payments.findOne('StripeSessionId', sessionId),
    createPayment: (record) => payments.create(record),
    updatePayment: (id, changes) => payments.update(id, changes),
    createVolunteer: (record) => volunteers.create(record),
    listAcceptedVolunteers: () => volunteers.query(`fields/Status eq 'Accepted'`),
    updateVolunteer: (id, changes) => volunteers.update(id, changes),
  };
}

/** The same methods over arrays, for tests and the local mock. */
function createMemoryMembershipStore({ fees = [], settings = [], members = [], payments = [], volunteers = [] } = {}) {
  const tables = { fees, settings, members, payments, volunteers };
  Object.values(tables).forEach((rows) => rows.forEach((r, i) => { if (!r.id) r.id = String(i + 1); }));
  let next = 1000;
  const copy = (r) => (r ? { ...r } : null);
  const add = (table, record) => {
    next += 1;
    const row = { ...record, id: String(next) };
    tables[table].push(row);
    return copy(row);
  };
  const patch = (table, id, changes) => {
    const row = tables[table].find((r) => r.id === id);
    if (!row) throw new Error('not found');
    Object.assign(row, changes);
  };
  return {
    tables,
    async listFees() { return fees.map(copy); },
    async listSettings() { return settings.map(copy); },
    async findMember(number) { return copy(members.find((r) => r.number === number)); },
    async findMembersByEmail(email) { return members.filter((r) => r.email === email).map(copy); },
    async findMemberByToken(token) { return copy(members.find((r) => r.duesToken === token)); },
    async listMembersByStatus(statuses) { return members.filter((r) => statuses.includes(r.status)).map(copy); },
    async createMember(record) { return add('members', record); },
    async updateMember(id, changes) { patch('members', id, changes); },
    async findPayment(sessionId) { return copy(payments.find((r) => r.stripeSessionId === sessionId)); },
    async createPayment(record) { return add('payments', record); },
    async updatePayment(id, changes) { patch('payments', id, changes); },
    async createVolunteer(record) { return add('volunteers', record); },
    async listAcceptedVolunteers() { return volunteers.filter((r) => r.status === 'Accepted').map(copy); },
    async updateVolunteer(id, changes) { patch('volunteers', id, changes); },
  };
}

module.exports = {
  createMembershipStore, createMemoryMembershipStore, MEMBER_COLUMNS, PAYMENT_COLUMNS, VOLUNTEER_COLUMNS, FEE_COLUMNS, SETTING_COLUMNS,
};
