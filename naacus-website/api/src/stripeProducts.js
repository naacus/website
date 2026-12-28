'use strict';

// One Stripe product per ticket (type and pass) and per conference item (and size), in each
// language, so Stripe's reports and exports can add sales up by product. Prices stay on the
// server: each Checkout line still sets its own amount (price_data), only naming the product.
// Products are made the first time they are sold. If Stripe can't make one (a restricted key,
// an outage), the line is sent as before with its name only, so payment never depends on it.

const crypto = require('crypto');

// Products are shared by every server instance and can be renamed or archived in Stripe at any
// time, so each order reads them again (no local memory of names), and never waits long for them.
const PRODUCT_DEADLINE_MS = 2500;
const safe = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Sizes such as "S/M" and "S-M" read the same once made safe: a short hash of the exact text keeps
// every option its own product.
const optionKey = (option) => `${safe(option) || 'x'}-${crypto.createHash('sha256').update(String(option)).digest('hex').slice(0, 6)}`;

function ticketProduct({ type, pass, days, language, name }) {
  const id = ['naacus27', 'ticket', type, pass, pass === 'day' ? `${days}d` : '', language === 'fr' ? 'fr' : ''].filter(Boolean).map(safe).join('_');
  return { id, name, metadata: { event: 'naacus2027', kind: 'ticket', ticketType: type, pass, ...(pass === 'day' ? { days: String(days) } : {}), language } };
}

function itemProduct({ item, option, language, name }) {
  const id = ['naacus27', 'item', safe(item.id), option ? optionKey(option) : '', language === 'fr' ? 'fr' : ''].filter((p) => p !== '').join('_');
  return { id, name, metadata: { event: 'naacus2027', kind: 'item', itemId: String(item.id), ...(option ? { option } : {}), language } };
}

const missing = (error) => error && (error.statusCode === 404 || error.code === 'resource_missing');
const taken = (error) => error && (error.code === 'resource_already_exists' || /already exists/i.test(error.message || ''));

// The newest name asked for each product in this process, so an update that Stripe finishes late
// (after a newer order renamed the product) is followed by the newer name again.
const newestName = new Map();

/** The product's id, made, renamed or made active again if needed; null when Stripe can't be used for it. */
async function syncProduct(stripe, product, log, late) {
  if (!stripe.products) return null;
  // Past the deadline the order has gone on by name: change nothing in Stripe any more, so an
  // old request can never overwrite a newer name.
  const stillOn = () => { if (late.expired) throw new Error('deadline passed'); };
  const read = async () => {
    try {
      return await stripe.products.retrieve(product.id);
    } catch (error) {
      if (missing(error)) return null;
      throw error;
    }
  };
  try {
    let found = await read();
    if (!found) {
      try {
        stillOn();
        await stripe.products.create(product);
      } catch (error) {
        // Another order made it at the same moment: use that one.
        if (!taken(error)) throw error;
        found = await read();
        if (!found) throw error;
      }
    }
    if (found && (found.name !== product.name || found.active === false)) {
      stillOn();
      await stripe.products.update(product.id, { name: product.name, active: true });
      // Finished after a newer order asked for another name: put the newer name back.
      const newest = newestName.get(product.id);
      if (newest && newest !== product.name) await stripe.products.update(product.id, { name: newest, active: true });
    }
    return product.id;
  } catch (error) {
    log(`stripe product ${product.id} not used: ${error.message}`);
    return null;
  }
}

/**
 * The product's id, or null when Stripe can't be used for it or takes longer than the deadline
 * (retries included): the line then goes by name, so a slow Products endpoint never holds up
 * Checkout.
 */
async function ensureProduct(stripe, product, log = () => {}, deadlineMs = PRODUCT_DEADLINE_MS) {
  newestName.set(product.id, product.name);
  let timer;
  const state = { expired: false };
  const late = new Promise((resolve) => {
    timer = setTimeout(() => {
      state.expired = true;
      log(`stripe product ${product.id} not used: no answer within ${deadlineMs} ms`);
      resolve(null);
    }, deadlineMs);
  });
  try {
    return await Promise.race([syncProduct(stripe, product, log, state), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** A Checkout line: the product by id when there is one, else its name. */
async function checkoutLine(stripe, { product, quantity, currency, unitAmount }, log) {
  const id = await ensureProduct(stripe, product, log);
  return {
    quantity,
    price_data: { currency, unit_amount: unitAmount, ...(id ? { product: id } : { product_data: { name: product.name } }) },
  };
}

module.exports = { ticketProduct, itemProduct, ensureProduct, checkoutLine, PRODUCT_DEADLINE_MS };
