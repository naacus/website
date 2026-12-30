'use strict';

// Membership and volunteer emails, in the person's language, with the NAACUS look
// (../emailBrand.js), sent through Microsoft 365 (Graph sendMail).

const { brandedEmail, escapeHtml } = require('../emailBrand');
const { buildReceiptPdf } = require('../receipt');

const TEXT = {
  en: {
    hello: (name) => `Dear ${name},`,
    team: 'The NAACUS team',
    testSubject: 'TEST · ',
    testTitle: 'Test only',
    testText: 'This was made during committee testing. No payment was taken and it is not a valid membership.',
    number: 'Member number',
    type: 'Membership',
    paidThrough: 'Dues paid through',
    receipt: 'Your receipt is attached as a PDF.',
    reply: 'Questions? Reply to this email.',
    types: { Individual: 'Individual', 'Group 2 to 100': 'Group · 2 to 100 members', 'Group more than 100': 'Group · more than 100 members' },
    receiptLines: { registration: 'Membership registration fee', dues: (through) => `Annual dues · through ${through}` },
    receiptHeading: 'NAACUS membership',
    welcome: {
      title: 'Membership',
      subject: (n) => `Welcome to NAACUS · ${n}`,
      heading: 'Welcome to the NAACUS family',
      intro: 'Thank you for joining the National Association of African Catholics in the United States.',
      firstYear: 'Your first year of dues is included in your registration fee.',
      button: 'Explore our ministries',
    },
    renewed: {
      title: 'Membership',
      subject: 'Thank you for renewing your NAACUS dues',
      intro: 'Thank you! Your annual dues are paid.',
    },
    link: {
      title: 'Membership dues',
      subject: 'Your link to pay your NAACUS dues',
      intro: 'Here is your secure link to pay your annual NAACUS dues. It works for 24 hours.',
      button: 'Pay my dues',
      ignore: 'Didn’t ask for this? You can ignore this email.',
    },
    reminder: {
      title: 'Membership dues',
      subject: (date) => `Your NAACUS dues are due on ${date}`,
      before: (date) => `Your NAACUS membership dues are paid through ${date}. Renew now to stay an active member.`,
      day: (date) => `Your NAACUS membership dues end today, ${date}. Renew now to stay an active member.`,
      button: (amount) => `Pay my ${amount} dues`,
      later: 'The button works for 45 days. After that, use “Pay your annual dues” on naacus.org.',
    },
    volunteer: {
      title: 'Volunteers',
      receivedSubject: 'We received your volunteer application',
      received: (ref) => `Thank you for offering your time. We received your application (${ref}). The volunteer team reviews each one and will contact you.`,
      summary: 'Your answers',
      welcomeSubject: 'Welcome to the NAACUS volunteer team',
      welcome: 'Thank you! The committee has accepted your volunteer application. A team member will be in touch about your first assignment.',
      fields: {
        interests: 'Interests', availability: 'Days', timePreference: 'Time of day', hoursPerMonth: 'Hours per month',
        languages: 'Languages', city: 'City',
      },
    },
  },
  fr: {
    hello: (name) => `Bonjour ${name},`,
    team: 'L’équipe de la NAACUS',
    testSubject: 'TEST · ',
    testTitle: 'Test uniquement',
    testText: 'Ceci a été fait pendant les tests du comité. Aucun paiement n’a été encaissé et cette adhésion n’est pas valable.',
    number: 'Numéro de membre',
    type: 'Adhésion',
    paidThrough: 'Cotisation payée jusqu’au',
    receipt: 'Votre reçu est joint en PDF.',
    reply: 'Des questions ? Répondez à ce message.',
    types: { Individual: 'Individuelle', 'Group 2 to 100': 'Groupe · 2 à 100 membres', 'Group more than 100': 'Groupe · plus de 100 membres' },
    receiptLines: { registration: 'Frais d’inscription à la NAACUS', dues: (through) => `Cotisation annuelle · jusqu’au ${through}` },
    receiptHeading: 'Adhésion à la NAACUS',
    welcome: {
      title: 'Adhésion',
      subject: (n) => `Bienvenue à la NAACUS · ${n}`,
      heading: 'Bienvenue dans la famille NAACUS',
      intro: 'Merci d’avoir rejoint l’Association nationale des catholiques africains aux États-Unis.',
      firstYear: 'Votre première année de cotisation est comprise dans les frais d’inscription.',
      button: 'Découvrir nos ministères',
    },
    renewed: {
      title: 'Adhésion',
      subject: 'Merci d’avoir renouvelé votre cotisation NAACUS',
      intro: 'Merci ! Votre cotisation annuelle est payée.',
    },
    link: {
      title: 'Cotisation',
      subject: 'Votre lien pour payer votre cotisation NAACUS',
      intro: 'Voici votre lien sécurisé pour payer votre cotisation annuelle à la NAACUS. Il est valable 24 heures.',
      button: 'Payer ma cotisation',
      ignore: 'Vous n’avez rien demandé ? Ignorez ce message.',
    },
    reminder: {
      title: 'Cotisation',
      subject: (date) => `Votre cotisation NAACUS arrive à échéance le ${date}`,
      before: (date) => `Votre cotisation à la NAACUS est payée jusqu’au ${date}. Renouvelez-la dès maintenant pour rester membre actif.`,
      day: (date) => `Votre cotisation à la NAACUS se termine aujourd’hui, ${date}. Renouvelez-la dès maintenant pour rester membre actif.`,
      button: (amount) => `Payer ma cotisation de ${amount}`,
      later: 'Le bouton est valable 45 jours. Ensuite, utilisez « Payer votre cotisation annuelle » sur naacus.org.',
    },
    volunteer: {
      title: 'Bénévoles',
      receivedSubject: 'Nous avons reçu votre candidature de bénévole',
      received: (ref) => `Merci d’offrir votre temps. Nous avons reçu votre candidature (${ref}). L’équipe des bénévoles examine chaque candidature et vous contactera.`,
      summary: 'Vos réponses',
      welcomeSubject: 'Bienvenue dans l’équipe des bénévoles de la NAACUS',
      welcome: 'Merci ! Le comité a accepté votre candidature de bénévole. Un membre de l’équipe vous contactera pour votre première mission.',
      fields: {
        interests: 'Centres d’intérêt', availability: 'Jours', timePreference: 'Moment de la journée', hoursPerMonth: 'Heures par mois',
        languages: 'Langues', city: 'Ville',
      },
    },
  },
};

const langOf = (code) => (code === 'fr' ? 'fr' : 'en');
// Takes YYYY-MM-DD, or an instant SharePoint returns for that day (its date part is used).
const longDate = (day, lang) => {
  const d = typeof day === 'string' && /^\d{4}-\d{2}-\d{2}/.test(day) ? day.slice(0, 10) : null;
  return d ? new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { dateStyle: 'long', timeZone: 'UTC' }) : '';
};
const money = (cents, lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

const para = (html, style = '') => `<p style="margin:0 0 16px;${style}">${html}</p>`;
const button = (href, label) => `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#0047b9;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(label)}</a></p>`;
const facts = (rows) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;font-size:15px">${rows
  .filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:3px 16px 3px 0;color:#5b6078">${escapeHtml(k)}</td><td style="padding:3px 0;font-weight:bold">${escapeHtml(v)}</td></tr>`).join('')}</table>`;
const testBox = (t) => `<div style="margin:0 0 20px;padding:14px 16px;border:1.5px solid #f2d33b;background:#fef9d7;border-radius:12px"><div style="font-weight:bold;color:#041a47">${escapeHtml(t.testTitle)}</div><div style="color:#3b3f55;margin-top:4px">${escapeHtml(t.testText)}</div></div>`;
const memberName = (m) => (m.groupName ? `${m.firstName} ${m.lastName} · ${m.groupName}` : `${m.firstName} ${m.lastName}`).trim();

/** The PDF receipt for one membership payment. */
async function membershipReceipt(member, payment, { testMode, replyTo }) {
  const lang = langOf(member.language);
  const t = TEXT[lang];
  const lines = (payment.lines || []).map((l) => ({
    description: l.kind === 'dues' ? t.receiptLines.dues(longDate(l.through, lang)) : t.receiptLines.registration,
    quantity: 1,
    cents: l.cents,
  }));
  return buildReceiptPdf({
    number: member.number,
    language: lang,
    currency: 'usd',
    paidAt: payment.paidAt,
    payerFirstName: member.firstName,
    payerLastName: member.lastName,
    payerEmail: member.email,
    amountPaidCents: payment.amountCents,
  }, [], { lines, testMode, replyTo, heading: t.receiptHeading, numberLabel: t.number });
}

function build(kind, data, { siteUrl, testMode }) {
  // An email built elsewhere (outreach follow-ups): { to, subject, html }.
  if (kind === 'prepared') return { to: data.to, subject: data.subject, html: data.html, attachments: data.attachments };
  const lang = langOf(data.member?.language || data.volunteer?.language);
  const t = TEXT[lang];
  const top = testMode ? testBox(t) : '';
  const subjectPrefix = testMode ? t.testSubject : '';
  const end = para(escapeHtml(t.team), 'margin:0');
  if (kind === 'welcome' || kind === 'renewed') {
    const m = data.member;
    const w = kind === 'welcome' ? t.welcome : t.renewed;
    const body = top + para(escapeHtml(t.hello(m.firstName))) + para(escapeHtml(w.intro))
      + facts([[t.number, m.number], [t.type, t.types[m.type] || m.type], [t.paidThrough, longDate(data.paidThrough, lang)]])
      + (kind === 'welcome' && data.firstYearIncluded ? para(escapeHtml(t.welcome.firstYear)) : '')
      + para(escapeHtml(t.receipt))
      + (kind === 'welcome' ? button(`${siteUrl}/fellowship-ministries`, t.welcome.button) : '')
      + para(escapeHtml(t.reply), 'color:#5b6078;font-size:15px') + end;
    const subject = kind === 'welcome' ? w.subject(m.number) : w.subject;
    return { to: m.email, subject: subjectPrefix + subject, html: brandedEmail({ lang, title: w.title, body, recipient: m.email }) };
  }
  if (kind === 'duesLink') {
    const m = data.member;
    // One email for every membership on this address: a button per member number when there are several.
    const links = data.links?.length ? data.links : [{ number: m.number, url: data.url }];
    const buttons = links.length === 1
      ? button(links[0].url, t.link.button)
      : links.map((l) => button(l.url, `${t.link.button} · ${l.number}${l.groupName ? ` · ${l.groupName}` : ''}`)).join('');
    const body = para(escapeHtml(t.hello(m.firstName))) + para(escapeHtml(t.link.intro)) + buttons
      + para(escapeHtml(t.link.ignore), 'color:#5b6078;font-size:15px') + end;
    return { to: m.email, subject: subjectPrefix + t.link.subject, html: brandedEmail({ lang, title: t.link.title, body, recipient: m.email }) };
  }
  if (kind === 'reminder') {
    const m = data.member;
    const date = longDate(m.duesPaidThrough, lang);
    const body = para(escapeHtml(t.hello(m.firstName))) + para(escapeHtml(data.when === 'day' ? t.reminder.day(date) : t.reminder.before(date)))
      + button(data.url, t.reminder.button(money(data.cents, lang)))
      + para(escapeHtml(t.reminder.later), 'color:#5b6078;font-size:15px') + end;
    return { to: m.email, subject: subjectPrefix + t.reminder.subject(date), html: brandedEmail({ lang, title: t.reminder.title, body, recipient: m.email }) };
  }
  const v = data.volunteer;
  if (kind === 'volunteerReceived') {
    const f = t.volunteer.fields;
    const body = para(escapeHtml(t.hello(v.firstName))) + para(escapeHtml(t.volunteer.received(v.reference)))
      + para(`<b>${escapeHtml(t.volunteer.summary)}</b>`, 'margin-bottom:6px')
      + facts([[f.interests, v.volunteerInterests], [f.availability, v.availability], [f.timePreference, v.timePreference],
        [f.hoursPerMonth, v.hoursPerMonth], [f.languages, v.languagesSpoken], [f.city, [v.city, v.state].filter(Boolean).join(', ')]])
      + para(escapeHtml(t.reply), 'color:#5b6078;font-size:15px') + end;
    return { to: v.email, subject: t.volunteer.receivedSubject, html: brandedEmail({ lang, title: t.volunteer.title, body, recipient: v.email }) };
  }
  if (kind === 'volunteerWelcome') {
    const body = para(escapeHtml(t.hello(v.firstName))) + para(escapeHtml(t.volunteer.welcome))
      + para(escapeHtml(t.reply), 'color:#5b6078;font-size:15px') + end;
    return { to: v.email, subject: t.volunteer.welcomeSubject, html: brandedEmail({ lang, title: t.volunteer.title, body, recipient: v.email }) };
  }
  throw new Error(`unknown email ${kind}`);
}

/** send(kind, data): builds the email, adds the PDF receipt to payment emails, and sends it. */
function createMembershipMailer(graph, { from, replyTo, siteUrl, testMode = false }) {
  return async function send(kind, data) {
    const message = build(kind, data, { siteUrl, testMode });
    const attachments = [...(message.attachments || [])];
    if ((kind === 'welcome' || kind === 'renewed') && data.payment) {
      const receipt = await membershipReceipt(data.member, data.payment, { testMode, replyTo });
      attachments.push({ '@odata.type': '#microsoft.graph.fileAttachment', name: receipt.name, contentType: 'application/pdf', contentBytes: receipt.body.toString('base64') });
    }
    await graph(`/users/${encodeURIComponent(from)}/sendMail`, {
      method: 'POST',
      body: {
        message: {
          subject: message.subject,
          body: { contentType: 'HTML', content: message.html },
          toRecipients: [{ emailAddress: { address: message.to } }],
          replyTo: [{ emailAddress: { address: replyTo } }],
          ...(attachments.length ? { attachments } : {}),
        },
        saveToSentItems: false,
      },
    });
    return { ...message, attachments };
  };
}

module.exports = { createMembershipMailer, build, membershipReceipt, memberName, longDate, money, TEXT };
