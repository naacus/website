'use strict';

// Registration data in the 8 SharePoint lists (see schema.js) on the NAACUS 2027 site, through Microsoft Graph.
// Column internal names are listed in docs/registration/setup.md; the committee works in these
// lists directly (views, filters, export to Excel).

const { venueClock } = require('../venueTime');

const ORDER_COLUMNS = {
  number: 'Title',
  status: 'Status',
  createdAt: 'CreatedAt',
  paidAt: 'PaidAt',
  payerFirstName: 'PayerFirstName',
  payerLastName: 'PayerLastName',
  payerEmail: 'PayerEmail',
  payerPhone: 'PayerPhone',
  country: 'Country',
  region: 'Region',
  city: 'City',
  chapter: 'Chapter',
  groupName: 'GroupName',
  language: 'Language',
  payerAttending: 'PayerAttending',
  emergencyName: 'EmergencyName',
  emergencyPhone: 'EmergencyPhone',
  photoConsent: 'PhotoConsent',
  termsVersion: 'TermsVersion',
  termsAcceptedAt: 'TermsAcceptedAt',
  pass: 'Pass',
  days: 'Days',
  ticketCount: 'TicketCount',
  ticketsJson: 'TicketsJson',
  itemsJson: 'ItemsJson',
  currency: 'Currency',
  totalCents: 'TotalCents',
  amountPaidCents: 'AmountPaidCents',
  refundedCents: 'RefundedCents',
  promoCode: 'PromoCode',
  stripeSessionId: 'StripeSessionId',
  stripePaymentIntentId: 'StripePaymentIntentId',
  confirmationSentAt: 'ConfirmationSentAt',
};

const CHOICE_COLUMNS = {
  attendeeName: 'Title',
  orderNumber: 'OrderNumber',
  position: 'AttendeePosition',
  sessionId: 'SessionId',
  sessionTitle: 'SessionTitle',
  startsAt: 'Starts',
  room: 'Room',
  status: 'Status',
};

const ITEM_ORDER_COLUMNS = {
  label: 'Title',
  orderNumber: 'OrderNumber',
  payerName: 'PayerName',
  itemId: 'ItemId',
  option: 'Option',
  quantity: 'Quantity',
  unitPriceCents: 'UnitPriceCents',
  status: 'Status',
  pickedUp: 'PickedUp',
};

const ATTENDEE_COLUMNS = {
  fullName: 'Title',
  orderNumber: 'OrderNumber',
  orderStatus: 'OrderStatus',
  position: 'Position',
  type: 'AttendeeType',
  pass: 'Pass',
  days: 'Days',
  firstName: 'FirstName',
  lastName: 'LastName',
  badgeName: 'BadgeName',
  email: 'Email',
  parish: 'Parish',
  diocese: 'Diocese',
  ethnicCommunity: 'EthnicCommunity',
  dietary: 'Dietary',
  dietaryNote: 'DietaryNote',
  accessibility: 'Accessibility',
};

// Accounting columns, written after payment and refunds only (never read or required by the
// registration flow, so a site without them still takes orders).
const ORDER_ACCOUNTING_COLUMNS = {
  ticketsTotal: 'TicketsTotal',
  itemsTotal: 'ItemsTotal',
  discountTotal: 'DiscountTotal',
  amountPaid: 'AmountPaid',
  refunded: 'Refunded',
  paidMonth: 'PaidMonth',
};
const ATTENDEE_ACCOUNTING_COLUMNS = { ticketPrice: 'TicketPrice', pricePeriod: 'PricePeriod' };
const ITEM_ACCOUNTING_COLUMNS = { itemName: 'ItemName', lineTotal: 'LineTotal' };

// Check-in desk columns, read and written only by the check-in desk (the registration flow never
// selects them, so a site without them still takes orders).
const CHECKIN_COLUMNS = {
  ...ATTENDEE_COLUMNS,
  itemsToHandOut: 'ItemsToHandOut',
  checkedIn: 'CheckedIn',
  checkedInAt: 'CheckedInAt',
  checkedInBy: 'CheckedInBy',
  itemsGiven: 'ItemsGiven',
  itemsGivenAt: 'ItemsGivenAt',
  itemsGivenBy: 'ItemsGivenBy',
  badgePrintedAt: 'BadgePrintedAt',
  badgePrintedBy: 'BadgePrintedBy',
  badgePrints: 'BadgePrints',
  badgePrintId: 'BadgePrintId',
};

const toFields = (record, columns) => {
  const fields = {};
  Object.entries(columns).forEach(([key, column]) => {
    if (record[key] !== undefined && record[key] !== null) fields[column] = record[key];
  });
  return fields;
};

const fromFields = (fields, columns) => {
  const record = {};
  Object.entries(columns).forEach(([key, column]) => {
    record[key] = fields[column] === undefined ? null : fields[column];
  });
  return record;
};

// OData string literal: single quotes doubled. Callers pass only checked values.
const literal = (value) => `'${String(value).replace(/'/g, "''")}'`;
const PREFER = { Prefer: 'HonorNonIndexedQueriesWarningMayFailRandomly' };

function createSharePointStore(graph, lists) {
  const site = `/sites/${encodeURIComponent(lists.siteId)}`;
  const itemsOf = (id) => `${site}/lists/${encodeURIComponent(id || '')}/items`;
  const ordersPath = itemsOf(lists.ordersListId);
  const attendeesPath = itemsOf(lists.attendeesListId);
  const choicesPath = itemsOf(lists.sessionChoicesListId);
  const itemOrdersPath = itemsOf(lists.itemOrdersListId);
  const logPath = lists.checkinLogListId ? itemsOf(lists.checkinLogListId) : null;

  async function findItems(path, filter, select) {
    const items = [];
    const expand = select ? `fields($select=${select})` : 'fields';
    let next = `${path}?$expand=${expand}${filter ? `&$filter=${encodeURIComponent(filter)}` : ''}&$top=200`;
    while (next) {
      // eslint-disable-next-line no-await-in-loop
      const page = await graph(next, { headers: PREFER });
      items.push(...(page.value || []));
      next = page['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
    }
    return items;
  }

  const orderSelect = Object.values(ORDER_COLUMNS).join(',');
  const attendeeSelect = Object.values(ATTENDEE_COLUMNS).join(',');
  const checkinSelect = Object.values(CHECKIN_COLUMNS).join(',');
  const choiceSelect = Object.values(CHOICE_COLUMNS).join(',');
  // One item line. pickedUpAt: the hand-out time (PickedUpAt column); changedAt, when SharePoint last
  // saved the row, stands in until that column is added (node scripts/provision-sharepoint.js).
  // Item order reads load every field, so they work with or without the new column.
  const itemOrderRow = (item) => {
    const row = fromFields(item.fields, ITEM_ORDER_COLUMNS);
    return {
      ...row, etag: item.eTag || item['@odata.etag'], id: String(item.id), itemId: Number(row.itemId), quantity: Number(row.quantity), unitPriceCents: Number(row.unitPriceCents),
      pickedUp: Boolean(row.pickedUp), pickedUpAt: item.fields?.PickedUpAt || null, pickedUpBy: item.fields?.PickedUpBy || null,
      changedAt: item.lastModifiedDateTime || null,
    };
  };

  // Document libraries by path (/sites/NAACUS2027/SiteAssets): photo columns keep their files
  // in Site Assets, a library Graph lists only when asked for system lists.
  let libraries = null;
  async function libraryFor(serverRelativeUrl) {
    if (!libraries) {
      const page = await graph(`${site}/lists?$select=id,name,system&$expand=drive($select=id,webUrl)&$top=200`);
      libraries = (page.value || []).filter((l) => l.drive && /^[\w!-]+$/.test(l.drive.id))
        .map((l) => ({ driveId: l.drive.id, path: decodeURIComponent(new URL(l.drive.webUrl).pathname) }));
    }
    const lib = libraries.find((l) => serverRelativeUrl.startsWith(`${l.path}/`));
    return lib ? { driveId: lib.driveId, rest: serverRelativeUrl.slice(lib.path.length + 1) } : null;
  }
  const notFound = (error) => {
    if (error.status === 404) return null;
    throw error;
  };

  const rowsOf = async (listId) => (await findItems(itemsOf(listId), '', ''))
    .map((item) => ({ ...item.fields, id: item.id }));

  /** The site's lists by display name: (name) => id or undefined. */
  async function listIdsByName() {
    const all = [];
    let next = `${site}/lists?$select=id,displayName&$top=200`;
    while (next) {
      // eslint-disable-next-line no-await-in-loop
      const page = await graph(next);
      all.push(...(page.value || []));
      next = page['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
    }
    return (name) => all.find((l) => l.displayName === name)?.id;
  }

  async function postAll(path, rows, columns) {
    for (const row of rows) {
      // eslint-disable-next-line no-await-in-loop
      await graph(path, { method: 'POST', body: { fields: toFields(row, columns) } });
    }
  }

  async function setStatus(path, number, from, to) {
    const items = await findItems(path, `fields/OrderNumber eq ${literal(number)}`, 'OrderNumber,Status');
    for (const item of items) {
      if (!from.includes(item.fields.Status)) continue;
      // eslint-disable-next-line no-await-in-loop
      await graph(`${path}/${item.id}/fields`, { method: 'PATCH', body: { Status: to } });
    }
  }

  async function syncAttendees(number, status) {
    const people = await findItems(attendeesPath, `fields/OrderNumber eq ${literal(number)}`, 'OrderNumber,OrderStatus');
    for (const person of people) {
      if (person.fields.OrderStatus === status) continue;
      // eslint-disable-next-line no-await-in-loop
      await graph(`${attendeesPath}/${person.id}/fields`, { method: 'PATCH', body: { OrderStatus: status } });
    }
  }

  async function findOrderItem(number) {
    const items = await findItems(ordersPath, `fields/Title eq ${literal(number)}`, orderSelect);
    return items[0] || null;
  }

  return {
    async createOrder(order, people) {
      await graph(ordersPath, { method: 'POST', body: { fields: toFields(order, ORDER_COLUMNS) } });
      for (const person of people) {
        // eslint-disable-next-line no-await-in-loop
        await graph(attendeesPath, {
          method: 'POST',
          body: { fields: toFields({ ...person, orderNumber: order.number, orderStatus: order.status }, ATTENDEE_COLUMNS) },
        });
      }
    },

    async getOrder(number) {
      const item = await findOrderItem(number);
      return item ? fromFields(item.fields, ORDER_COLUMNS) : null;
    },

    async getAttendees(number) {
      const items = await findItems(attendeesPath, `fields/OrderNumber eq ${literal(number)}`, attendeeSelect);
      return items
        .map((item) => fromFields(item.fields, ATTENDEE_COLUMNS))
        .sort((a, b) => a.position - b.position);
    },

    async updateOrder(number, patch) {
      const item = await findOrderItem(number);
      if (!item) throw new Error('order not found');
      // Keep each attendee's order status in step, so the committee can filter the attendee list.
      // Attendees first, order last: if a step fails, the order keeps its old status and a retry
      // runs everything again.
      if (patch.status) await syncAttendees(number, patch.status);
      await graph(`${ordersPath}/${item.id}/fields`, { method: 'PATCH', body: toFields(patch, ORDER_COLUMNS) });
    },

    /**
     * Changes an order only if it is still as it was read: decide(order) returns the patch, or
     * null for no change. SharePoint refuses the write (412) when another call changed the row
     * in between; the order is then read again and decided again. A null in the patch clears
     * that column. Returns { order, changed }.
     */
    async changeOrder(number, decide) {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        // eslint-disable-next-line no-await-in-loop
        const item = await findOrderItem(number);
        if (!item) throw new Error('order not found');
        const order = fromFields(item.fields, ORDER_COLUMNS);
        const patch = decide(order);
        if (!patch) {
          // A lost race may have left attendees on our status: put them back in step.
          // eslint-disable-next-line no-await-in-loop
          if (attempt > 0) await syncAttendees(number, order.status);
          return { order, changed: false };
        }
        // eslint-disable-next-line no-await-in-loop
        if (patch.status && patch.status !== order.status) await syncAttendees(number, patch.status);
        const body = toFields(patch, ORDER_COLUMNS);
        Object.entries(patch).forEach(([key, value]) => { if (value === null && ORDER_COLUMNS[key]) body[ORDER_COLUMNS[key]] = null; });
        try {
          // eslint-disable-next-line no-await-in-loop
          await graph(`${ordersPath}/${item.id}/fields`, { method: 'PATCH', headers: { 'If-Match': item.eTag || item['@odata.etag'] }, body });
          return { order: { ...order, ...patch }, changed: true };
        } catch (error) {
          if (error.status !== 412) throw error;
        }
      }
      throw new Error(`order ${number} kept changing`);
    },

    /** Pending orders created before this time: holds that may have been left behind. */
    async findStalePending(beforeIso) {
      const items = await findItems(ordersPath, `fields/Status eq 'pending' and fields/CreatedAt lt ${literal(beforeIso)}`, orderSelect);
      return items.map((item) => fromFields(item.fields, ORDER_COLUMNS));
    },

    /** Check-in desk: the items to hand out, on the registration's first person. */
    async setAccounting(number, { order, attendees, items }) {
      const found = await findOrderItem(number);
      if (!found) throw new Error('order not found');
      const people = await findItems(attendeesPath, `fields/OrderNumber eq ${literal(number)}`, 'OrderNumber,Position');
      await Promise.all([
        ...people.map((person) => {
          const row = attendees.find((a) => a.position === Number(person.fields.Position));
          return row ? graph(`${attendeesPath}/${person.id}/fields`, { method: 'PATCH', body: toFields(row, ATTENDEE_ACCOUNTING_COLUMNS) }) : null;
        }),
        ...items.map((line) => graph(`${itemOrdersPath}/${line.id}/fields`, { method: 'PATCH', body: toFields(line, ITEM_ACCOUNTING_COLUMNS) })),
      ]);
      await graph(`${ordersPath}/${found.id}/fields`, { method: 'PATCH', body: toFields(order, ORDER_ACCOUNTING_COLUMNS) });
    },

    async setItemsToHandOut(number, text) {
      const people = await findItems(attendeesPath, `fields/OrderNumber eq ${literal(number)}`, 'OrderNumber,Position');
      const first = people.sort((a, b) => Number(a.fields.Position) - Number(b.fields.Position))[0];
      if (first) await graph(`${attendeesPath}/${first.id}/fields`, { method: 'PATCH', body: { ItemsToHandOut: text } });
    },

    /** Check-in desk: everyone (or one registration), with the check-in columns and the row id. */
    async listCheckin(number) {
      const filter = number ? `fields/OrderNumber eq ${literal(number)}` : "fields/OrderStatus eq 'paid'";
      const items = await findItems(attendeesPath, filter, checkinSelect);
      return items.map((item) => ({ id: item.id, ...fromFields(item.fields, CHECKIN_COLUMNS) }));
    },
    async getCheckin(id) {
      const item = await graph(`${attendeesPath}/${encodeURIComponent(id)}?$expand=fields($select=${checkinSelect})`).catch((error) => {
        if (error.status === 404) return null;
        throw error;
      });
      return item ? { id: item.id, ...fromFields(item.fields, CHECKIN_COLUMNS), etag: item.eTag || item['@odata.etag'] } : null;
    },
    /** ifMatch: the etag read with getCheckin; SharePoint answers 412 when the row changed since. */
    async updateCheckin(id, patch, { ifMatch } = {}) {
      const fields = {};
      Object.entries(patch).forEach(([key, value]) => { fields[CHECKIN_COLUMNS[key]] = value; });
      // Saved once SharePoint takes the PATCH: success doesn't depend on reading the row again.
      const saved = await graph(`${attendeesPath}/${encodeURIComponent(id)}/fields`, { method: 'PATCH', body: fields, ...(ifMatch ? { headers: { 'If-Match': ifMatch } } : {}) });
      // The row's version after this write (for an Undo to check nothing changed since).
      return { etag: saved?.['@odata.etag'] };
    },
    async listPaidOrderNumbers() {
      const items = await findItems(ordersPath, "fields/Status eq 'paid'", 'Title');
      return new Set(items.map((item) => item.fields.Title));
    },
    /** Registration numbers of paid and refunded orders: the ones the accounting views show. */
    async listAccountingOrderNumbers() {
      const items = await findItems(ordersPath, "fields/Status eq 'paid' or fields/Status eq 'refunded'", 'Title');
      return items.map((item) => item.fields.Title);
    },

    async listPaidItemOrders() {
      const items = await findItems(itemOrdersPath, "fields/Status eq 'paid'");
      return items.map(itemOrderRow);
    },
    /** One item line by its row id (null if there is none). */
    async getItemOrder(id) {
      try {
        return itemOrderRow(await graph(`${itemOrdersPath}/${encodeURIComponent(id)}?$expand=fields`));
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },
    /** Ticks or clears PickedUp on one item line (by: the volunteer); returns the saved line. */
    /** ifMatch: the etag read with getItemOrder; SharePoint answers 412 when the line changed since. */
    async setItemPickedUp(id, pickedUp, by = null, { ifMatch } = {}) {
      const path = `${itemOrdersPath}/${encodeURIComponent(id)}/fields`;
      const at = pickedUp ? new Date().toISOString() : null;
      // A column not yet on the list (PickedUpBy, then PickedUpAt) is left out: the hand-out itself
      // is always saved.
      const tries = [
        { PickedUp: pickedUp, PickedUpAt: at, PickedUpBy: pickedUp ? by : null },
        { PickedUp: pickedUp, PickedUpAt: at },
        { PickedUp: pickedUp },
      ];
      let writtenEtag;
      for (let i = 0; i < tries.length; i += 1) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const saved = await graph(path, { method: 'PATCH', body: tries[i], ...(ifMatch ? { headers: { 'If-Match': ifMatch } } : {}) });
          writtenEtag = saved?.['@odata.etag'];
          break;
        } catch (error) {
          if (error.status !== 400 || i === tries.length - 1) throw error;
        }
      }
      // writtenEtag: this write's version; the row read back may already carry a later change.
      return { ...(await this.getItemOrder(id)), writtenEtag };
    },
    /** One row in the Check-in log (nothing when the list isn't set up). */
    async appendCheckinLog(entry) {
      if (!logPath) return;
      await graph(logPath, {
        method: 'POST',
        body: { fields: { Title: entry.summary.slice(0, 255), At: entry.at, By: entry.by, Action: entry.action, OrderNumber: entry.orderNumber, Person: entry.person || '', Item: entry.item || '' } },
      });
    },
    /**
     * Log rows since a moment, newest first; null when the list isn't set up. SharePoint does the
     * work: newest first (At is indexed), only one volunteer's rows when `by` is given (By is
     * indexed), and reading stops at `limit` rows instead of paging through the whole log.
     */
    async listCheckinLog(since, { by = '', limit = 0 } = {}) {
      if (!logPath) return null;
      const filter = `fields/At ge ${literal(since)}${by ? ` and fields/By eq ${literal(by)}` : ''}`;
      const top = limit ? Math.min(limit, 500) : 200;
      let next = `${logPath}?$expand=fields($select=At,By,Action,OrderNumber,Person,Item)&$filter=${encodeURIComponent(filter)}&$orderby=${encodeURIComponent('fields/At desc')}&$top=${top}`;
      const items = [];
      while (next && (!limit || items.length < limit)) {
        // eslint-disable-next-line no-await-in-loop
        const page = await graph(next, { headers: PREFER });
        items.push(...(page.value || []));
        next = page['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
      }
      return (limit ? items.slice(0, limit) : items).map((item) => ({
        id: String(item.id), at: item.fields.At, by: item.fields.By, action: item.fields.Action,
        orderNumber: item.fields.OrderNumber, person: item.fields.Person || '', item: item.fields.Item || '',
      })).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    },
    async readSettings() { return rowsOf(lists.settingsListId); },

    /** An item photo, made smaller by SharePoint: small fits 480px, large fits 1200px. */
    async readPhoto(serverRelativeUrl, size) {
      const found = await libraryFor(serverRelativeUrl);
      if (!found) return null;
      const path = found.rest.split('/').map(encodeURIComponent).join('/');
      const box = size === 'large' ? 'c1200x1200' : 'c480x480';
      return graph(`/drives/${found.driveId}/root:/${path}:/thumbnails/0/${box}/content`, { binary: true }).catch(notFound);
    },

    /** Files in a folder of the site's Documents library (none if the folder doesn't exist). */
    async listEmailFiles(folder) {
      const children = [];
      let next = `${site}/drive/root:/${encodeURIComponent(folder)}:/children?$select=id,name,size,file&$top=200`;
      while (next) {
        // eslint-disable-next-line no-await-in-loop
        const page = await graph(next).catch(notFound);
        if (!page) break;
        children.push(...(page.value || []));
        next = page['@odata.nextLink'] ? page['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
      }
      return children.filter((f) => f.file)
        .map((f) => ({ id: f.id, name: f.name, size: f.size, contentType: f.file.mimeType || 'application/octet-stream' }));
    },
    async readEmailFile(id) {
      return graph(`${site}/drive/items/${encodeURIComponent(id)}/content`, { binary: true }).catch(notFound);
    },

    async findOrderByPaymentIntent(paymentIntentId) {
      const items = await findItems(ordersPath, `fields/StripePaymentIntentId eq ${literal(paymentIntentId)}`, orderSelect);
      return items[0] ? fromFields(items[0].fields, ORDER_COLUMNS) : null;
    },

    /**
     * The conference page's two content lists, found by name (no app setting needed). A list that
     * doesn't exist yet reads as null (not empty), so the website keeps the content it has.
     */
    async readWebsiteLists() {
      const idOf = await listIdsByName();
      const read = async (name) => (idOf(name) ? rowsOf(idOf(name)) : null);
      const [speakers, faq] = await Promise.all([read('Speakers'), read('Questions and answers')]);
      return { speakers, faq };
    },

    /** The liturgy team's Worship aids list, found by name; null while it doesn't exist. */
    async readWorshipAid() {
      const id = (await listIdsByName())('Worship aids');
      return id ? rowsOf(id) : null;
    },

    async readEventLists() {
      const [settings, ticketPrices, sessions, items] = await Promise.all([
        rowsOf(lists.settingsListId), rowsOf(lists.ticketPricesListId), rowsOf(lists.sessionsListId), rowsOf(lists.itemsListId),
      ]);
      return { settings, ticketPrices, sessions, items };
    },

    async createSessionChoices(rows) {
      await postAll(choicesPath, rows, CHOICE_COLUMNS);
    },

    async createItemOrders(rows) {
      await postAll(itemOrdersPath, rows, ITEM_ORDER_COLUMNS);
    },

    async getSessionChoices(number) {
      const items = await findItems(choicesPath, `fields/OrderNumber eq ${literal(number)}`, choiceSelect);
      return items.map((item) => {
        const row = fromFields(item.fields, CHOICE_COLUMNS);
        // Day and clock time in Philadelphia, from Starts (UTC).
        const at = row.startsAt ? venueClock(row.startsAt) : null;
        return {
          ...row,
          day: at ? at.day : null,
          start: at ? at.time : null,
          sessionId: Number(row.sessionId),
          position: Number(row.position),
        };
      });
    },

    async getItemOrders(number) {
      const items = await findItems(itemOrdersPath, `fields/OrderNumber eq ${literal(number)}`);
      return items.map(itemOrderRow);
    },

    async setSessionChoiceStatus(number, from, to) { await setStatus(choicesPath, number, from, to); },
    async setItemOrderStatus(number, from, to) { await setStatus(itemOrdersPath, number, from, to); },

    /** Seats taken per session: held (unpaid order) and confirmed. */
    async countSessionsTaken() {
      const items = await findItems(choicesPath, "fields/Status eq 'held' or fields/Status eq 'confirmed'", 'SessionId');
      const out = {};
      items.forEach((item) => { const id = Number(item.fields.SessionId); out[id] = (out[id] || 0) + 1; });
      return out;
    },

    /** Units taken per item and option ("12|M"): held (unpaid order) and paid. */
    async countItemsTaken() {
      const items = await findItems(itemOrdersPath, "fields/Status eq 'held' or fields/Status eq 'paid'", 'ItemId,Option,Quantity');
      const out = {};
      items.forEach((item) => {
        const key = `${Number(item.fields.ItemId)}|${item.fields.Option || ''}`;
        out[key] = (out[key] || 0) + (Number(item.fields.Quantity) || 0);
      });
      return out;
    },

    async countTakenPlaces() {
      const items = await findItems(ordersPath, "fields/Status eq 'paid' or fields/Status eq 'pending'", 'TicketCount');
      return items.reduce((sum, item) => sum + (Number(item.fields.TicketCount) || 0), 0);
    },
  };
}

module.exports = { createSharePointStore, ORDER_COLUMNS, ATTENDEE_COLUMNS, CHECKIN_COLUMNS, CHOICE_COLUMNS, ITEM_ORDER_COLUMNS, ORDER_ACCOUNTING_COLUMNS, ATTENDEE_ACCOUNTING_COLUMNS, ITEM_ACCOUNTING_COLUMNS };
