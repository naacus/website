'use strict';

// In-memory store with the same interface as the SharePoint store. Used by tests and for
// trying the flow locally; everything is lost when the process stops.

function createMemoryStore(eventLists = { settings: [], ticketPrices: [], sessions: [], items: [] }) {
  const orders = new Map();
  const attendees = new Map();
  const choices = [];
  const itemOrders = [];
  const copy = (rows) => rows.map((row) => ({ ...row }));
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
    async setItemsToHandOut(number, text) {
      const people = (attendees.get(number) || []).slice().sort((a, b) => a.position - b.position);
      if (people[0]) people[0].itemsToHandOut = text;
    },
    async findOrderByPaymentIntent(paymentIntentId) {
      const order = [...orders.values()].find((o) => o.stripePaymentIntentId === paymentIntentId);
      return order ? { ...order } : null;
    },
    lists: eventLists,
    async readEventLists() {
      return JSON.parse(JSON.stringify(eventLists));
    },
    async createSessionChoices(rows) { choices.push(...copy(rows)); },
    async createItemOrders(rows) { itemOrders.push(...copy(rows)); },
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
