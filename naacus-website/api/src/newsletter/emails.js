'use strict';

// The three emails the website sends itself, in the subscriber's language, through Microsoft 365
// (Graph sendMail). The regular issues and announcements are sent by Power Automate instead
// (docs/newsletter/power-automate.md) and share this look.

const TEXT = {
  en: {
    hello: (name) => (name ? `Hello ${name},` : 'Hello,'),
    team: 'The NAACUS team',
    org: 'National Association of African Catholics in the United States',
    confirm: {
      subject: 'Please confirm your NAACUS newsletter',
      intro: 'Thank you for signing up. Please confirm that this is your email address, and we’ll start sending.',
      button: 'Yes, subscribe me',
      chose: 'You chose',
      change: 'Change',
      expiry: 'The link works for 7 days. Didn’t sign up? Ignore this email and you won’t hear from us.',
    },
    manage: {
      subject: 'Your NAACUS newsletter',
      intro: 'This address already gets the NAACUS newsletter. To change how often you hear from us, or to stop, use the button below.',
      button: 'Change my choices',
      ignore: 'Didn’t ask for this? You can ignore this email: nothing has changed.',
    },
    welcome: {
      subject: 'You’re on the list for NAACUS 2027',
      intro: 'Thank you! We’ll write as soon as registration opens for the NAACUS 2027 National Conference, Philadelphia area, July 29 to August 1, 2027.',
      button: 'See the conference page',
      more: 'Want news from NAACUS all year?',
      moreLink: 'Get the newsletter too',
      stop: 'Conference updates stop after August 2027.',
      unsubscribe: 'Unsubscribe',
    },
    frequency: { Weekly: 'Weekly', Monthly: 'Monthly', None: 'No regular email' },
    announcements: 'Special announcements',
    language: 'English',
  },
  fr: {
    hello: (name) => (name ? `Bonjour ${name},` : 'Bonjour,'),
    team: 'L’équipe de la NAACUS',
    org: 'National Association of African Catholics in the United States',
    confirm: {
      subject: 'Merci de confirmer votre abonnement au bulletin NAACUS',
      intro: 'Merci de votre inscription. Confirmez que cette adresse est bien la vôtre, et nous commencerons les envois.',
      button: 'Oui, je m’abonne',
      chose: 'Votre choix',
      change: 'Modifier',
      expiry: 'Le lien est valable 7 jours. Vous ne vous êtes pas inscrit ? Ignorez ce message : vous ne recevrez rien.',
    },
    manage: {
      subject: 'Votre bulletin NAACUS',
      intro: 'Cette adresse reçoit déjà le bulletin de la NAACUS. Pour changer la fréquence ou arrêter les envois, utilisez le bouton ci-dessous.',
      button: 'Modifier mes choix',
      ignore: 'Vous n’avez rien demandé ? Ignorez ce message : rien n’a changé.',
    },
    welcome: {
      subject: 'Vous êtes inscrit aux nouvelles de NAACUS 2027',
      intro: 'Merci ! Nous vous écrirons dès l’ouverture des inscriptions à la Conférence nationale NAACUS 2027, région de Philadelphie, du 29 juillet au 1er août 2027.',
      button: 'Voir la page de la conférence',
      more: 'Envie des nouvelles de la NAACUS toute l’année ?',
      moreLink: 'Recevez aussi le bulletin',
      stop: 'Les nouvelles de la conférence s’arrêtent après août 2027.',
      unsubscribe: 'Se désabonner',
    },
    frequency: { Weekly: 'Chaque semaine', Monthly: 'Chaque mois', None: 'Pas d’envoi régulier' },
    announcements: 'Annonces spéciales',
    language: 'Français',
  },
};

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const langOf = (code) => (code === 'fr' ? 'fr' : 'en');

const manageUrl = (siteUrl, token, lang = 'en') => `${siteUrl}/newsletter/manage?token=${encodeURIComponent(token)}&lang=${langOf(lang)}`;
const confirmUrl = (siteUrl, token, lang = 'en') => `${siteUrl}/newsletter/confirm?token=${encodeURIComponent(token)}&lang=${langOf(lang)}`;

// The woven band in three colors, as a table so every mail program shows it.
const BAND = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>'
  + '<td height="8" style="background:#5f9a3c;font-size:0;line-height:0">&nbsp;</td>'
  + '<td height="8" style="background:#f2c14e;font-size:0;line-height:0">&nbsp;</td>'
  + '<td height="8" style="background:#2f6fd6;font-size:0;line-height:0">&nbsp;</td></tr></table>';

function layout({ lang, heading, tagline, body, footer }) {
  return `<!doctype html><html lang="${lang}"><body style="margin:0;padding:24px 12px;background:#eef3fb;font-family:Arial,Helvetica,sans-serif;color:#1f2440;font-size:16px;line-height:1.6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border-collapse:separate">
<tr><td style="background:#041a47;padding:24px 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:#ffffff">${escapeHtml(heading)}</td>
<td align="right" style="font-size:13px;color:#cfdcf5">${escapeHtml(tagline)}</td></tr></table></td></tr>
<tr><td>${BAND}</td></tr>
<tr><td style="padding:32px">${body}</td></tr>
<tr><td style="background:#faf7ef;padding:20px 32px;font-size:13px;line-height:1.6;color:#5b6078">${footer}</td></tr>
</table></body></html>`;
}

const button = (href, label) => `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#0047b9;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(label)}</a></p>`;
const para = (text, style = '') => `<p style="margin:0 0 16px;${style}">${text}</p>`;
const orgLine = (t, contact) => (contact
  ? `${escapeHtml(t.org)} · <a href="mailto:${escapeHtml(contact)}" style="color:#0047b9">${escapeHtml(contact)}</a>`
  : escapeHtml(t.org));

function buildConfirmEmail(sub, { siteUrl, contact }) {
  const lang = langOf(sub.language);
  const t = TEXT[lang];
  const choices = [
    t.frequency[sub.frequency] || t.frequency.Weekly,
    ...(sub.announcements ? [t.announcements] : []),
    t.language,
  ];
  const body = para(escapeHtml(t.hello(sub.firstName)))
    + para(escapeHtml(t.confirm.intro))
    + button(confirmUrl(siteUrl, sub.token, lang), t.confirm.button)
    + para(`${escapeHtml(t.confirm.chose)}${lang === 'fr' ? ' :' : ':'} <b>${choices.map(escapeHtml).join('</b> · <b>')}</b>. <a href="${escapeHtml(manageUrl(siteUrl, sub.token, lang))}" style="color:#0047b9">${escapeHtml(t.confirm.change)}</a>`, 'padding:14px 16px;border-radius:12px;background:#eef3fb;font-size:15px')
    + para(escapeHtml(t.confirm.expiry), 'color:#5b6078;font-size:15px')
    + para(escapeHtml(t.team), 'margin:0');
  return {
    subject: t.confirm.subject,
    html: layout({ lang, heading: 'NAACUS', tagline: lang === 'fr' ? 'Ensemble avec le Christ' : 'Together with Christ', body, footer: orgLine(t, contact) }),
  };
}

function buildManageEmail(sub, { siteUrl, contact }) {
  const lang = langOf(sub.language);
  const t = TEXT[lang];
  const body = para(escapeHtml(t.hello(sub.firstName)))
    + para(escapeHtml(t.manage.intro))
    + button(manageUrl(siteUrl, sub.token, lang), t.manage.button)
    + para(escapeHtml(t.manage.ignore), 'color:#5b6078;font-size:15px')
    + para(escapeHtml(t.team), 'margin:0');
  return {
    subject: t.manage.subject,
    html: layout({ lang, heading: 'NAACUS', tagline: lang === 'fr' ? 'Ensemble avec le Christ' : 'Together with Christ', body, footer: orgLine(t, contact) }),
  };
}

function buildWelcomeEmail(sub, { siteUrl, contact }) {
  const lang = langOf(sub.language);
  const t = TEXT[lang];
  const body = para(escapeHtml(t.welcome.intro))
    + button(`${siteUrl}/2027`, t.welcome.button)
    + para(`${escapeHtml(t.welcome.more)} <a href="${escapeHtml(`${siteUrl}/newsletters#subscribe`)}" style="color:#0047b9">${escapeHtml(t.welcome.moreLink)}</a>.`, 'color:#5b6078;font-size:15px')
    + para(escapeHtml(t.team), 'margin:0');
  const footer = `${escapeHtml(t.welcome.stop)} <a href="${escapeHtml(manageUrl(siteUrl, sub.token, lang))}" style="color:#0047b9">${escapeHtml(t.welcome.unsubscribe)}</a><br>${orgLine(t, contact)}`;
  return {
    subject: t.welcome.subject,
    html: layout({ lang, heading: 'NAACUS 2027', tagline: lang === 'fr' ? 'Conférence nationale' : 'National Conference', body, footer }),
  };
}

const BUILDERS = { confirm: buildConfirmEmail, manage: buildManageEmail, welcome: buildWelcomeEmail };

/** Sends one of the three emails from the newsletter mailbox. */
function createNewsletterMailer(graph, { from, replyTo, siteUrl }) {
  return async function send(kind, sub) {
    const message = BUILDERS[kind](sub, { siteUrl, contact: replyTo });
    await graph(`/users/${encodeURIComponent(from)}/sendMail`, {
      method: 'POST',
      body: {
        message: {
          subject: message.subject,
          body: { contentType: 'HTML', content: message.html },
          toRecipients: [{ emailAddress: { address: sub.email } }],
          replyTo: [{ emailAddress: { address: replyTo } }],
        },
        saveToSentItems: false,
      },
    });
  };
}

module.exports = {
  createNewsletterMailer, buildConfirmEmail, buildManageEmail, buildWelcomeEmail, manageUrl, confirmUrl, TEXT,
};
