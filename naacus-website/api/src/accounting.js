'use strict';

// Accounting columns for the committee's SharePoint views ("Fees by ticket", "Sales by item",
// "Money in"): amounts in dollars on each paid line, so SharePoint's Group by and Totals add them
// up. Written when an order is paid and again after a refund; never blocks either.

const { todayInPhiladelphia } = require('./catalog');

const PERIODS = { early: 'Early-bird', regular: 'Regular', late: 'Late' };
const dollars = (cents) => Math.round(Number(cents) || 0) / 100;
const parse = (json) => {
  try {
    const value = JSON.parse(json || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

/** What to write on the order, each attendee and each item line. Pure: no store access. */
function accountingFor(order, attendees, itemOrders) {
  const tickets = parse(order.ticketsJson);
  const items = parse(order.itemsJson);
  const ticketOf = (type) => tickets.find((line) => line.type === type);
  const ticketsCents = tickets.reduce((sum, l) => sum + (Number(l.unitAmount) || 0) * (Number(l.quantity) || 0), 0);
  const itemsCents = itemOrders.reduce((sum, l) => sum + (Number(l.unitPriceCents) || 0) * (Number(l.quantity) || 0), 0);
  const paidCents = Number(order.amountPaidCents) || 0;
  return {
    order: {
      ticketsTotal: dollars(ticketsCents),
      itemsTotal: dollars(itemsCents),
      // A promo code lowers what Stripe charges; the difference is shown, so fees and items stay at list price.
      discountTotal: order.status === 'paid' || order.status === 'refunded' ? dollars(Math.max(0, ticketsCents + itemsCents - paidCents)) : 0,
      amountPaid: dollars(paidCents),
      refunded: dollars(order.refundedCents),
      paidMonth: order.paidAt ? todayInPhiladelphia(new Date(order.paidAt)).slice(0, 7) : '',
    },
    attendees: attendees.map((person) => {
      const line = ticketOf(person.type);
      return { position: Number(person.position), ticketPrice: dollars(line?.unitAmount), pricePeriod: PERIODS[line?.period] || '' };
    }),
    items: itemOrders.map((row) => {
      const line = items.find((l) => Number(l.id) === Number(row.itemId) && (l.option || '') === (row.option || ''));
      const fromLabel = row.option && row.label ? String(row.label).replace(new RegExp(` · ${row.option.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '') : row.label;
      return { id: row.id, itemName: line?.title || fromLabel || '', lineTotal: dollars((Number(row.unitPriceCents) || 0) * (Number(row.quantity) || 0)) };
    }),
  };
}

/** Reads the order and writes its accounting columns. Logs and returns false instead of throwing. */
async function recordAccounting(store, number, log = () => {}) {
  try {
    const order = await store.getOrder(number);
    if (!order) return false;
    const [attendees, itemOrders] = await Promise.all([store.getAttendees(number), store.getItemOrders(number)]);
    await store.setAccounting(number, accountingFor(order, attendees, itemOrders));
    return true;
  } catch (error) {
    log(`accounting not written for ${number}: ${error.message}`);
    return false;
  }
}

module.exports = { accountingFor, recordAccounting, PERIODS };
