'use strict';

// Check-in at the conference. Each paid registration gets a QR code holding only a link to
// the check-in desk (www.naacus.org/2027/checkin) for its registration number. The desk asks
// for a Microsoft sign-in and shows data only to volunteers the committee listed: anyone else
// who scans a code sees nothing.

const QRCode = require('qrcode');

const DEFAULT_CHECKIN_PATH = '/2027/checkin?r={number}';

/** The link inside the QR code for one registration. */
const checkinUrl = (config, number) => (config.checkinUrl || `${config.siteUrl || 'https://www.naacus.org'}${DEFAULT_CHECKIN_PATH}`)
  .replace('{number}', encodeURIComponent(number));

/** QR code as a PNG (email clients don't show SVG reliably). */
const checkinPng = (url) => QRCode.toBuffer(url, { type: 'png', errorCorrectionLevel: 'M', margin: 2, width: 360, color: { dark: '#041a47', light: '#ffffff' } });

/** What the desk hands out for one registration, in one line: "2 × Conference T-shirt · M, 1 × Tote bag". */
const itemsToHandOut = (items) => items
  .filter((i) => i.status === 'paid')
  .map((i) => `${i.quantity} × ${i.label}`)
  .join(', ');

module.exports = { checkinUrl, checkinPng, itemsToHandOut, DEFAULT_CHECKIN_PATH };
