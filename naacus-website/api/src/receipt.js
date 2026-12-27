'use strict';

// The PDF receipt attached to the confirmation email, in the payer's language. Built from the
// paid order the server saved (amounts from Stripe's confirmed payment), never from the browser.

const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

const TEXT = {
  en: {
    title: 'Receipt',
    number: 'Registration number',
    date: 'Date paid',
    by: 'Paid by',
    description: 'Description',
    qty: 'Qty',
    amount: 'Amount',
    discount: 'Discount',
    total: 'Total paid',
    method: 'Paid by card through Stripe.',
    test: 'TEST · not a valid receipt',
    conference: 'NAACUS 2027 National Conference · July 29 – August 1, 2027 · Neumann University, Aston, PA (Philadelphia area)',
    organization: 'National Association of African Catholics in the United States (NAACUS)',
    file: (n) => `Receipt-${n}.pdf`,
  },
  fr: {
    title: 'Reçu',
    number: 'Numéro d’inscription',
    date: 'Date du paiement',
    by: 'Payé par',
    description: 'Description',
    qty: 'Qté',
    amount: 'Montant',
    discount: 'Réduction',
    total: 'Total payé',
    method: 'Payé par carte via Stripe.',
    test: 'TEST · reçu non valable',
    conference: 'Conférence nationale NAACUS 2027 · du 29 juillet au 1er août 2027 · Neumann University, Aston (Pennsylvanie), région de Philadelphie',
    organization: 'Association nationale des catholiques africains aux États-Unis (NAACUS)',
    file: (n) => `Recu-${n}.pdf`,
  },
};

const NAVY = rgb(0.016, 0.102, 0.278);
const MUTED = rgb(0.357, 0.376, 0.471);
const INK = rgb(0.122, 0.141, 0.251);
const LINE = rgb(0.89, 0.902, 0.933);
const LOGO = path.join(__dirname, '..', 'assets', 'naacus-logo.png');

const money = (cents, currency, language) => new Intl.NumberFormat(language === 'fr' ? 'fr-CA' : 'en-US', {
  style: 'currency',
  currency: (currency || 'usd').toUpperCase(),
}).format((cents || 0) / 100);

/** The standard PDF fonts cover Western European letters: others lose their accents, or become "?". */
function printable(font, text) {
  return [...String(text ?? '').replace(/\s+/g, ' ')].map((ch) => {
    for (const candidate of [ch, ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '')]) {
      try {
        if (candidate) {
          font.encodeText(candidate);
          return candidate;
        }
      } catch {
        // try the next form
      }
    }
    return '?';
  }).join('');
}

function fit(font, text, size, width) {
  if (font.widthOfTextAtSize(text, size) <= width) return text;
  let out = text;
  while (out.length > 1 && font.widthOfTextAtSize(`${out}…`, size) > width) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

function wrap(font, text, size, width) {
  const lines = [];
  let line = '';
  text.split(' ').forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  });
  if (line) lines.push(line);
  return lines;
}

/**
 * Receipt lines: tickets by type, items bought, and a discount line when Stripe took less than
 * the list total (a promo code).
 */
function receiptLines(order, items, names, lang) {
  let tickets = [];
  try { tickets = JSON.parse(order.ticketsJson || '[]'); } catch { tickets = []; }
  const pass = names.passes[order.pass] || order.pass || '';
  const lines = tickets.map((l) => ({
    description: `${pass} · ${names.types[l.type] || l.type}`,
    quantity: Number(l.quantity) || 0,
    cents: (Number(l.unitAmount) || 0) * (Number(l.quantity) || 0),
  }));
  items.filter((i) => i.status !== 'cancelled' && i.status !== 'refunded').forEach((i) => {
    lines.push({ description: i.label, quantity: Number(i.quantity) || 0, cents: (Number(i.unitPriceCents) || 0) * (Number(i.quantity) || 0) });
  });
  const listed = lines.reduce((sum, l) => sum + l.cents, 0);
  const paid = order.amountPaidCents ?? order.totalCents ?? listed;
  if (paid < listed) {
    lines.push({ description: `${TEXT[lang].discount}${order.promoCode ? ` (${order.promoCode})` : ''}`, quantity: null, cents: paid - listed });
  }
  return { lines, paid };
}

// Other receipts (membership) pass their own lines, heading and number label.
async function buildReceiptPdf(order, items, {
  names, testMode = false, replyTo = 'info@naacus.org', lines: ownLines = null, heading = null, numberLabel = null,
}) {
  const lang = order.language === 'fr' ? 'fr' : 'en';
  const t = TEXT[lang];
  const doc = await PDFDocument.create();
  doc.setTitle(`${t.title} ${order.number}`);
  doc.setAuthor('NAACUS');
  let page = doc.addPage([612, 792]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const serif = await doc.embedFont(StandardFonts.TimesRomanBold);
  const text = (value, x, y, { font = regular, size = 10, color = INK } = {}) => {
    page.drawText(printable(font, value), { x, y, size, font, color });
  };
  const right = (value, xRight, y, opts = {}) => {
    const font = opts.font || regular;
    const size = opts.size || 10;
    const safe = printable(font, value);
    text(safe, xRight - font.widthOfTextAtSize(safe, size), y, opts);
  };
  const left = 54;
  const end = 558;

  // Header: logo, name, title and (in test mode) the test badge.
  const logo = await doc.embedPng(fs.readFileSync(LOGO));
  page.drawImage(logo, { x: left, y: 682, width: 48, height: 60 });
  text('NAACUS', left + 62, 722, { font: serif, size: 18, color: NAVY });
  wrap(regular, printable(regular, t.organization), 9, 230).forEach((l, i) => text(l, left + 62, 708 - i * 11, { size: 9, color: MUTED }));
  right(t.title, end, 716, { font: serif, size: 26, color: NAVY });
  if (testMode) {
    const label = printable(bold, t.test);
    const w = bold.widthOfTextAtSize(label, 9) + 16;
    page.drawRectangle({ x: end - w, y: 688, width: w, height: 18, color: rgb(0.996, 0.976, 0.843), borderColor: rgb(0.949, 0.827, 0.231), borderWidth: 1 });
    text(label, end - w + 8, 694, { font: bold, size: 9 });
  }

  let y = 650;
  wrap(regular, printable(regular, heading || t.conference), 9.5, end - left).forEach((l) => { text(l, left, y, { size: 9.5, color: MUTED }); y -= 13; });

  y -= 14;
  const paidAt = order.paidAt ? new Date(order.paidAt) : new Date();
  const facts = [
    [numberLabel || t.number, order.number],
    [t.date, paidAt.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { dateStyle: 'long', timeZone: 'America/New_York' })],
    [t.by, [`${order.payerFirstName || ''} ${order.payerLastName || ''}`.trim(), order.payerEmail].filter(Boolean).join(' · ')],
  ];
  facts.forEach(([k, v]) => {
    text(k, left, y, { color: MUTED });
    text(fit(bold, printable(bold, v), 10, end - left - 140), left + 140, y, { font: bold });
    y -= 18;
  });

  // The table.
  y -= 16;
  const qtyX = end - 110;
  text(t.description, left, y, { font: bold });
  right(t.qty, qtyX, y, { font: bold });
  right(t.amount, end, y, { font: bold });
  y -= 8;
  page.drawLine({ start: { x: left, y }, end: { x: end, y }, thickness: 1.5, color: NAVY });
  const { lines, paid } = ownLines
    ? { lines: ownLines, paid: order.amountPaidCents ?? ownLines.reduce((sum, l) => sum + l.cents, 0) }
    : receiptLines(order, items, names, lang);
  lines.forEach((l) => {
    if (y < 130) {
      page = doc.addPage([612, 792]);
      y = 740;
    }
    y -= 22;
    text(fit(regular, printable(regular, l.description), 10, qtyX - left - 60), left, y);
    if (l.quantity !== null) right(String(l.quantity), qtyX, y);
    right(money(l.cents, order.currency, lang), end, y);
    y -= 9;
    page.drawLine({ start: { x: left, y }, end: { x: end, y }, thickness: 0.75, color: LINE });
  });
  if (y < 130) {
    page = doc.addPage([612, 792]);
    y = 740;
  }
  y -= 26;
  text(t.total, left, y, { font: bold, size: 12 });
  right(money(paid, order.currency, lang), end, y, { font: bold, size: 12, color: NAVY });
  y -= 30;
  if (paid > 0) text(t.method, left, y, { size: 9.5, color: MUTED });

  doc.getPages().forEach((p) => {
    page = p;
    page.drawLine({ start: { x: left, y: 64 }, end: { x: end, y: 64 }, thickness: 0.75, color: LINE });
    text(fit(regular, printable(regular, `${t.organization} · www.naacus.org · ${replyTo}`), 8, end - left), left, 50, { size: 8, color: MUTED });
  });

  return { name: t.file(order.number), body: Buffer.from(await doc.save()) };
}

module.exports = { buildReceiptPdf, receiptLines, printable, TEXT };
