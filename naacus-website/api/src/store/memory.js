'use strict';

// In-memory store with the same interface as the SharePoint store. Used by tests and for
// trying the flow locally; everything is lost when the process stops.
// files: { photos: { [serverRelativeUrl]: Buffer }, email: [{ name, contentType, body: Buffer }] }

function createMemoryStore(eventLists = { settings: [], ticketPrices: [], sessions: [], items: [] }, files = {}) {
  const orders = new Map();
  const attendees = new Map();
  const choices = [];
  const itemOrders = [];
  const checkinLog = [];
  // How many times the log was read: lets the tests see the shared copy at work.
  const memoryReads = { checkinLog: 0 };
  let itemSeq = 0;
  const copy = (rows) => rows.map((row) => ({ ...row }));
  // The order's status wins (the SharePoint store copies it onto each person as OrderStatus).
  const checkinRow = (p) => ({ ...p, id: `${p.orderNumber}-${p.position}`, orderStatus: orders.get(p.orderNumber)?.status || p.orderStatus || null });
  const setStatus = (rows, number, from, to) => rows
    .filter((r) => r.orderNumber === number && from.includes(r.status))
    .forEach((r) => { r.status = to; });

  return {
    async createOrder(order, people) {
      if (orders.has(order.number)) throw new Error('duplicate registration number');
      orders.set(order.number, { ...order });
      attendees.set(order.number, people.map((person) => ({ ...person, orderNumber: order.number })));
    },
    async getOrder(number) {
      const order = orders.get(number);
      return order ? { ...order } : null;
    },
    async getAttendees(number) {
      return (attendees.get(number) || []).map((person) => ({ ...person }));
    },
    async updateOrder(number, patch) {
      const order = orders.get(number);
      if (!order) throw new Error('order not found');
      orders.set(number, { ...order, ...patch });
    },
    async changeOrder(number, decide) {
      const order = orders.get(number);
      if (!order) throw new Error('order not found');
      const patch = decide({ ...order });
      if (!patch) return { order: { ...order }, changed: false };
      orders.set(number, { ...order, ...patch });
      return { order: { ...order, ...patch }, changed: true };
    },
    async findStalePending(beforeIso) {
      return [...orders.values()].filter((o) => o.status === 'pending' && o.createdAt < beforeIso).map((o) => ({ ...o }));
    },
    async setAccounting(number, { order, attendees: rows, items }) {
      const found = orders.get(number);
      if (!found) throw new Error('order not found');
      orders.set(number, { ...found, accounting: order });
      (attendees.get(number) || []).forEach((person) => { person.accounting = rows.find((r) => r.position === person.position); });
      items.forEach((line) => {
        const row = itemOrders.find((r) => String(r.id) === String(line.id));
        if (row) row.accounting = line;
      });
    },

    async setItemsToHandOut(number, text) {
      const people = (attendees.get(number) || []).slice().sort((a, b) => a.position - b.position);
      if (people[0]) people[0].itemsToHandOut = text;
    },
    async listCheckin(number) {
      const rows = number ? (attendees.get(number) || []) : [...attendees.values()].flat();
      return rows.map(checkinRow).filter((p) => number || p.orderStatus === 'paid');
    },
    async getCheckin(id) {
      const person = [...attendees.values()].flat().find((p) => `${p.orderNumber}-${p.position}` === id);
      return person ? { ...checkinRow(person), etag: String(person.version || 0) } : null;
    },
    /** ifMatch: the etag read with getCheckin; a row changed since is a 412, like SharePoint. */
    async updateCheckin(id, patch, { ifMatch } = {}) {
      const person = [...attendees.values()].flat().find((p) => `${p.orderNumber}-${p.position}` === id);
      if (!person) throw new Error('attendee not found');
      if (ifMatch !== undefined && ifMatch !== String(person.version || 0)) {
        throw Object.assign(new Error('changed'), { status: 412 });
      }
      Object.assign(person, patch);
      person.version = (person.version || 0) + 1;
      return { ...checkinRow(person), etag: String(person.version) };
    },
    async listPaidOrderNumbers() { return new Set([...orders.values()].filter((o) => o.status === 'paid').map((o) => o.number)); },
    async listAccountingOrderNumbers() { return [...orders.values()].filter((o) => o.status === 'paid' || o.status === 'refunded').map((o) => o.number); },
    async listPaidItemOrders() { return copy(itemOrders.filter((r) => r.status === 'paid')); },
    async readSettings() { return JSON.parse(JSON.stringify(eventLists.settings || [])); },
    async readPhoto(serverRelativeUrl, size) {
      const body = files.photos?.[serverRelativeUrl];
      return body ? { body, contentType: 'image/jpeg', size } : null;
    },
    async listEmailFiles() {
      return (files.email || []).map((f, i) => ({ id: String(i), name: f.name, size: f.body.length, contentType: f.contentType }));
    },
    async readEmailFile(id) {
      const f = (files.email || [])[Number(id)];
      return f ? { body: f.body, contentType: f.contentType } : null;
    },
    async findOrderByPaymentIntent(paymentIntentId) {
      const order = [...orders.values()].find((o) => o.stripePaymentIntentId === paymentIntentId);
      return order ? { ...order } : null;
    },
    lists: eventLists,
    async readWebsiteLists() {
      return JSON.parse(JSON.stringify({ speakers: eventLists.speakers || null, faq: eventLists.faq || null }));
    },
    async readWorshipAid() {
      return eventLists.worship ? JSON.parse(JSON.stringify(eventLists.worship)) : null;
    },
    reads: memoryReads,
    async readEventLists() {
      return JSON.parse(JSON.stringify(eventLists));
    },
    async createSessionChoices(rows) { choices.push(...copy(rows)); },
    async createItemOrders(rows) {
      itemOrders.push(...copy(rows).map((r) => ({ pickedUp: false, ...r, id: String(itemSeq += 1), changedAt: new Date().toISOString() })));
    },
    async getItemOrder(id) { const row = itemOrders.find((r) => r.id === String(id)); return row ? { ...row, etag: String(row.version || 0) } : null; },
    async setItemPickedUp(id, pickedUp, by = null, { ifMatch } = {}) {
      const row = itemOrders.find((r) => r.id === String(id));
      if (!row) throw Object.assign(new Error('not found'), { status: 404 });
      if (ifMatch !== undefined && ifMatch !== String(row.version || 0)) throw Object.assign(new Error('changed'), { status: 412 });
      row.version = (row.version || 0) + 1;
      const at = new Date().toISOString();
      Object.assign(row, { pickedUp, pickedUpAt: pickedUp ? at : null, pickedUpBy: pickedUp ? by : null, changedAt: at });
      return { ...row, etag: String(row.version), writtenEtag: String(row.version) };
    },
    async appendCheckinLog(entry) { checkinLog.push({ id: String(checkinLog.length + 1), ...entry }); },
    async listCheckinLog(since, { by = '', limit = 0 } = {}) {
      memoryReads.checkinLog += 1;
      const rows = copy(checkinLog.filter((r) => r.at >= since && (!by || String(r.by).toLowerCase() === by)))
        .sort((a, b) => b.at.localeCompare(a.at));
      return limit ? rows.slice(0, limit) : rows;
    },
    async getSessionChoices(number) { return copy(choices.filter((r) => r.orderNumber === number)); },
    async getItemOrders(number) { return copy(itemOrders.filter((r) => r.orderNumber === number)); },
    async setSessionChoiceStatus(number, from, to) { setStatus(choices, number, from, to); },
    async setItemOrderStatus(number, from, to) { setStatus(itemOrders, number, from, to); },
    async countSessionsTaken() {
      const out = {};
      choices.filter((r) => r.status === 'held' || r.status === 'confirmed').forEach((r) => { out[r.sessionId] = (out[r.sessionId] || 0) + 1; });
      return out;
    },
    async countItemsTaken() {
      const out = {};
      itemOrders.filter((r) => r.status === 'held' || r.status === 'paid').forEach((r) => {
        const key = `${r.itemId}|${r.option || ''}`;
        out[key] = (out[key] || 0) + r.quantity;
      });
      return out;
    },
    /** Places taken: attendees in paid orders and in pending orders that have not expired. */
    async countTakenPlaces() {
      return [...orders.values()]
        .filter((o) => o.status === 'paid' || o.status === 'pending')
        .reduce((sum, o) => sum + o.ticketCount, 0);
    },
  };
}

module.exports = { createMemoryStore };
