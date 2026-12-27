'use strict';

// The one NAACUS look shared by every email the website sends: registration confirmations,
// newsletter confirmations, manage links and conference welcomes. The Power Automate template
// (docs/newsletter/email-template.html) copies it.
//
// The logo is always the official NAACUS logo from the website (never the round emblem on its own).
const LOGO_URL = 'https://www.naacus.org/images/naacus-logo.jpg';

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
 */
function brandedEmail({ lang = 'en', title = '', body, footer = '', recipient = '', contact = '' }) {
  const w = WORDS[lang === 'fr' ? 'fr' : 'en'];
  const contactLine = contact
    ? `${escapeHtml(w.questions)} <a href="mailto:${escapeHtml(contact)}" style="color:#0047b9">${escapeHtml(contact)}</a>`
    : '';
  const sentLine = recipient ? `${escapeHtml(w.sentTo)} ${escapeHtml(recipient)}.` : '';
  const footerLines = [footer, contactLine, sentLine, `<b style="color:#041a47">NAACUS</b> · ${escapeHtml(ORG)}`].filter(Boolean).join('<br>');
  return `<!doctype html><html lang="${lang === 'fr' ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
<body style="margin:0;padding:24px 12px;background:#eef3fb;font-family:Arial,Helvetica,sans-serif;color:#1f2440;font-size:16px;line-height:1.6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border-collapse:separate">
<tr><td align="center" style="padding:28px 28px 18px"><img src="${LOGO_URL}" width="112" height="141" alt="NAACUS · National Association of African Catholics in the United States" style="display:block;margin:0 auto;width:112px;height:auto;border:0">
<h1 style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;font-weight:bold;letter-spacing:.14em;text-transform:uppercase;color:#4d7c2a">${escapeHtml(title || w.tagline)}</h1></td></tr>
<tr><td>${BAND}</td></tr>
<tr><td style="padding:32px 28px">${body}</td></tr>
<tr><td style="background:#faf7ef;padding:20px 28px;font-size:13px;line-height:1.7;color:#5b6078">${footerLines}</td></tr>
</table></body></html>`;
}

module.exports = { brandedEmail, LOGO_URL, escapeHtml };
