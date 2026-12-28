'use strict';

// One Stripe product per ticket (type and pass) and per conference item (and size), in each
// language, so Stripe's reports and exports can add sales up by product. Prices stay on the
// server: each Checkout line still sets its own amount (price_data), only naming the product.
// Products are made the first time they are sold. If Stripe can't make one (a restricted key,
// an outage), the line is sent as before with its name only, so payment never depends on it.

const known = new Map();
const safe = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function ticketProduct({ type, pass, days, language, name }) {
  const id = ['naacus27', 'ticket', type, pass, pass === 'day' ? `${days}d` : '', language === 'fr' ? 'fr' : ''].filter(Boolean).map(safe).join('_');
  return { id, name, metadata: { event: 'naacus2027', kind: 'ticket', ticketType: type, pass, ...(pass === 'day' ? { days: String(days) } : {}), language } };
}

function itemProduct({ item, option, language, name }) {
  const id = ['naacus27', 'item', item.id, option || '', language === 'fr' ? 'fr' : ''].filter((p) => p !== '').map(safe).join('_');
  return { id, name, metadata: { event: 'naacus2027', kind: 'item', itemId: String(item.id), ...(option ? { option } : {}), language } };
}

const missing = (error) => error && (error.statusCode === 404 || error.code === 'resource_missing');

/** The product's id, made or renamed if needed; null when Stripe can't be used for it. */
async function ensureProduct(stripe, product, log = () => {}) {
  const key = `${product.id}|${product.name}`;
  if (known.has(key)) return product.id;
  if (!stripe.products) return null;
  try {
    let found = null;
    try {
      found = await stripe.products.retrieve(product.id);
    } catch (error) {
      if (!missing(error)) throw error;
    }
    if (!found) await stripe.products.create(product);
    else if (found.name !== product.name || found.active === false) await stripe.products.update(product.id, { name: product.name, active: true });
    known.set(key, true);
    return product.id;
  } catch (error) {
    log(`stripe product ${product.id} not used: ${error.message}`);
    return null;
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

const clearProductCache = () => known.clear();

module.exports = { ticketProduct, itemProduct, ensureProduct, checkoutLine, clearProductCache };
