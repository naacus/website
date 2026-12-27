'use strict';

// The one NAACUS look shared by every email the website sends: registration confirmations,
// newsletter confirmations, manage links and conference welcomes. The Power Automate template
// (docs/newsletter/email-template.html) copies it.
//
// The emblem travels inside the message as an inline attachment (cid:), so it shows even in mail
// programs that block pictures from the web until the reader allows them.

const fs = require('fs');
const path = require('path');

const LOGO_CID = 'naacus-emblem';
const LOGO_FILE = path.join(__dirname, '..', 'assets', 'naacus-emblem.png');

let logoBase64 = null;
function logoAttachment() {
  if (logoBase64 === null) {
    try { logoBase64 = fs.readFileSync(LOGO_FILE).toString('base64'); } catch { logoBase64 = ''; }
  }
  if (!logoBase64) return [];
  return [{
    '@odata.type': '#microsoft.graph.fileAttachment',
    name: 'naacus.png',
    contentType: 'image/png',
    contentId: LOGO_CID,
    isInline: true,
    contentBytes: logoBase64,
  }];
}

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const ORG = 'National Association of African Catholics in the United States';
const WORDS = {
  en: { motto: 'Together with Christ', tagline: 'African Catholics in the U.S.', sentTo: 'This email was sent to', questions: 'Questions?' },
  fr: { motto: 'Ensemble avec le Christ', tagline: 'Catholiques africains aux États-Unis', sentTo: 'Ce message a été envoyé à', questions: 'Des questions ?' },
};

// The woven band in the three NAACUS colors, as a table so every mail program shows it.
const BAND = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>'
  + '<td height="8" style="background:#5f9a3c;font-size:0;line-height:0">&nbsp;</td>'
  + '<td height="8" style="background:#f2c14e;font-size:0;line-height:0">&nbsp;</td>'
  + '<td height="8" style="background:#2f6fd6;font-size:0;line-height:0">&nbsp;</td></tr></table>';

/**
 * A complete branded email.
 * - title: what this email is about, under the NAACUS name (e.g. "Newsletter", "2027 National Conference")
 * - body: the HTML in the white card
 * - footer: extra footer HTML (unsubscribe line…), shown above the standard lines
 * - recipient: the address the email goes to, always printed in the footer
 * - contact: the address people write to (info@naacus.org)
 * - logoSrc: cid:… by default; a full https URL where inline pictures are not possible
 */
function brandedEmail({ lang = 'en', title = '', body, footer = '', recipient = '', contact = '', logoSrc = `cid:${LOGO_CID}` }) {
  const w = WORDS[lang === 'fr' ? 'fr' : 'en'];
  const contactLine = contact
    ? `${escapeHtml(w.questions)} <a href="mailto:${escapeHtml(contact)}" style="color:#0047b9">${escapeHtml(contact)}</a>`
    : '';
  const sentLine = recipient ? `${escapeHtml(w.sentTo)} ${escapeHtml(recipient)}.` : '';
  const footerLines = [footer, contactLine, sentLine, `<b style="color:#041a47">NAACUS</b> · ${escapeHtml(ORG)}`].filter(Boolean).join('<br>');
  return `<!doctype html><html lang="${lang === 'fr' ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
<body style="margin:0;padding:24px 12px;background:#eef3fb;font-family:Arial,Helvetica,sans-serif;color:#1f2440;font-size:16px;line-height:1.6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border-collapse:separate">
<tr><td style="background:#041a47;padding:20px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="64" valign="middle" style="padding-right:14px"><img src="${escapeHtml(logoSrc)}" width="56" height="56" alt="NAACUS" style="display:block;width:56px;height:56px;border:0;border-radius:50%"></td>
<td valign="middle"><div style="font-family:Georgia,serif;font-size:24px;font-weight:bold;letter-spacing:.02em;color:#ffffff;line-height:1.1">NAACUS</div>
<div style="font-size:11px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;color:#a8d26b;line-height:1.6">${escapeHtml(title || w.tagline)}</div></td>
<td align="right" valign="middle" style="font-family:Georgia,serif;font-style:italic;font-size:13px;color:#cfdcf5">${escapeHtml(w.motto)}</td></tr></table></td></tr>
<tr><td>${BAND}</td></tr>
<tr><td style="padding:32px 28px">${body}</td></tr>
<tr><td style="background:#faf7ef;padding:20px 28px;font-size:13px;line-height:1.7;color:#5b6078">${footerLines}</td></tr>
</table></body></html>`;
}

module.exports = { brandedEmail, logoAttachment, LOGO_CID, escapeHtml };
