'use strict';

// The three emails the website sends itself, in the subscriber's language, through Microsoft 365
// (Graph sendMail). The regular issues and announcements are sent by Power Automate instead
// (docs/newsletter/power-automate.md) and share the NAACUS look (../emailBrand.js).

const TEXT = {
  en: {
    hello: (name) => (name ? `Hello ${name},` : 'Hello,'),
    team: 'The NAACUS team',
    title: 'Newsletter',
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
      title: '2027 National Conference',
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
    title: 'Bulletin',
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
      title: 'Conférence nationale 2027',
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

const { brandedEmail, logoAttachment, escapeHtml } = require('../emailBrand');

const langOf = (code) => (code === 'fr' ? 'fr' : 'en');

const manageUrl = (siteUrl, token, lang = 'en') => `${siteUrl}/newsletter/manage?token=${encodeURIComponent(token)}&lang=${langOf(lang)}`;
const confirmUrl = (siteUrl, token, lang = 'en') => `${siteUrl}/newsletter/confirm?token=${encodeURIComponent(token)}&lang=${langOf(lang)}`;

const button = (href, label) => `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#0047b9;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(label)}</a></p>`;
const para = (text, style = '') => `<p style="margin:0 0 16px;${style}">${text}</p>`;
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
    html: brandedEmail({ lang, title: t.title, body, recipient: sub.email, contact }),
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
    html: brandedEmail({ lang, title: t.title, body, recipient: sub.email, contact }),
  };
}

function buildWelcomeEmail(sub, { siteUrl, contact }) {
  const lang = langOf(sub.language);
  const t = TEXT[lang];
  const body = para(escapeHtml(t.welcome.intro))
    + button(`${siteUrl}/2027`, t.welcome.button)
    + para(`${escapeHtml(t.welcome.more)} <a href="${escapeHtml(`${siteUrl}/newsletters#subscribe`)}" style="color:#0047b9">${escapeHtml(t.welcome.moreLink)}</a>.`, 'color:#5b6078;font-size:15px')
    + para(escapeHtml(t.team), 'margin:0');
  const footer = `${escapeHtml(t.welcome.stop)} <a href="${escapeHtml(manageUrl(siteUrl, sub.token, lang))}" style="color:#0047b9">${escapeHtml(t.welcome.unsubscribe)}</a>`;
  return {
    subject: t.welcome.subject,
    html: brandedEmail({ lang, title: t.welcome.title, body, footer, recipient: sub.email, contact }),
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
          attachments: logoAttachment(),
        },
        saveToSentItems: false,
      },
    });
  };
}

module.exports = {
  createNewsletterMailer, buildConfirmEmail, buildManageEmail, buildWelcomeEmail, manageUrl, confirmUrl, TEXT,
};
