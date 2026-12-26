'use strict';

// Check-in at the conference. Each paid registration gets a QR code holding only a link to
// the committee's check-in screen, filtered to its registration number. The screen is a
// SharePoint list view inside the committee's private site: anyone outside the committee who
// scans a code sees nothing.

const QRCode = require('qrcode');

const DEFAULT_CHECKIN_URL = 'https://naacus.sharepoint.com/sites/NAACUS2027/Lists/Attendees/Check-in%20desk.aspx'
  + '?FilterField1=OrderNumber&FilterValue1={number}';

/** The link inside the QR code for one registration. */
const checkinUrl = (config, number) => (config.checkinUrl || DEFAULT_CHECKIN_URL).replace('{number}', encodeURIComponent(number));

/** QR code as a PNG (email clients don't show SVG reliably). */
const checkinPng = (url) => QRCode.toBuffer(url, { type: 'png', errorCorrectionLevel: 'M', margin: 2, width: 360, color: { dark: '#041a47', light: '#ffffff' } });

/** What the desk hands out for one registration, in one line: "2 × Conference T-shirt · M, 1 × Tote bag". */
const itemsToHandOut = (items) => items
  .filter((i) => i.status === 'paid')
  .map((i) => `${i.quantity} × ${i.label}`)
  .join(', ');

module.exports = { checkinUrl, checkinPng, itemsToHandOut, DEFAULT_CHECKIN_URL };
