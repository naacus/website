'use strict';

// The confirmation email, in the payer's language, sent through Microsoft 365 (Graph sendMail).

const { checkinPng } = require('./checkin');
const { brandedEmail } = require('./emailBrand');
const { buildReceiptPdf } = require('./receipt');
const { loadEventData } = require('./eventData');

const TEXT = {
  en: {
    subject: (n) => `Your NAACUS 2027 registration: ${n}`,
    testSubject: 'TEST · ',
    testTitle: 'Test only',
    testText: 'This registration was made during committee testing. No payment was taken and it is not a valid registration.',
    title: '2027 National Conference',
    hello: (name) => `Dear ${name},`,
    intro: 'Thank you for registering for the NAACUS 2027 National Conference. Your registration is confirmed.',
    number: 'Registration number',
    when: 'When',
    whenValue: 'July 29 to August 1, 2027',
    where: 'Where',
    whereValue: 'Philadelphia area · Neumann University, 1 Neumann Dr, Aston, PA 19014',
    attendees: 'Attendees',
    paid: 'Amount paid',
    hotel: 'Where to stay: the Neumann University residence hall and two nearby hotels are listed on the conference page, naacus.org/2027. Rates and booking details are shared when registration opens.',
    changes: (email) => `Need a change, such as a name, an added person or a cancellation? Reply to this email or write to ${email}, with your registration number.`,
    receipt: 'Your receipt is attached as a PDF.',
    photos: 'Photos of your items are attached.',
    calendar: 'The naacus-2027.ics file adds the conference to your calendar.',
    closing: 'See you in the Philadelphia area!',
    signature: 'The NAACUS 2027 conference committee',
    types: { adult: 'Adult', senior: 'Senior', young_adult: 'Young adult', youth: 'Youth', child: 'Child', infant: 'Infant', clergy: 'Religious and seminarians' },
    passes: { full: 'Full conference', day: 'Day pass' },
    sessions: 'Sessions chosen (Philadelphia time)',
    waiting: 'waiting list: we will write if a seat opens',
    pickUp: 'Pre-ordered items',
    sessionChanges: 'To change a session, reply to this email with your registration number.',
    checkin: 'Your check-in code',
    checkinText: 'Show this code at the registration desk. One code checks in everyone on this registration and lists the items to pick up.',
  },
  fr: {
    subject: (n) => `Votre inscription NAACUS 2027 : ${n}`,
    testSubject: 'TEST · ',
    testTitle: 'Test uniquement',
    testText: 'Cette inscription a été faite pendant les tests du comité. Aucun paiement n’a été encaissé et elle n’est pas valable.',
    title: 'Conférence nationale 2027',
    hello: (name) => `Bonjour ${name},`,
    intro: 'Merci de vous être inscrit à la Conférence nationale NAACUS 2027. Votre inscription est confirmée.',
    number: 'Numéro d’inscription',
    when: 'Quand',
    whenValue: 'Du 29 juillet au 1er août 2027',
    where: 'Où',
    whereValue: 'Région de Philadelphie · Neumann University, 1 Neumann Dr, Aston (Pennsylvanie) 19014',
    attendees: 'Participants',
    paid: 'Montant payé',
    hotel: 'Où loger : la résidence universitaire de Neumann University et deux hôtels voisins figurent sur la page de la conférence, naacus.org/2027. Les tarifs et la réservation sont communiqués à l’ouverture des inscriptions.',
    changes: (email) => `Besoin d’un changement, par exemple un nom, une personne en plus ou une annulation ? Répondez à ce courriel ou écrivez à ${email}, avec votre numéro d’inscription.`,
    receipt: 'Votre reçu est joint en PDF.',
    photos: 'Les photos de vos articles sont jointes.',
    calendar: 'Le fichier naacus-2027.ics ajoute la conférence à votre agenda.',
    closing: 'À bientôt dans la région de Philadelphie !',
    signature: 'Le comité de la conférence NAACUS 2027',
    types: { adult: 'Adulte', senior: 'Aîné', young_adult: 'Jeune adulte', youth: 'Jeune', child: 'Enfant', infant: 'Bébé', clergy: 'Religieux et séminaristes' },
    passes: { full: 'Conférence complète', day: 'Pass journée' },
    sessions: 'Sessions choisies (heure de Philadelphie)',
    waiting: 'liste d’attente : nous vous écrirons si une place se libère',
    pickUp: 'Articles précommandés',
    sessionChanges: 'Pour changer de session, répondez à ce courriel avec votre numéro d’inscription.',
    checkin: 'Votre code d’accueil',
    checkinText: 'Présentez ce code à l’accueil. Un seul code enregistre toutes les personnes de cette inscription et indique les articles à retirer.',
  },
};

// The QR code travels as an inline image attached to the email (cid:), not as a link to an image.
const CHECKIN_CID = 'checkin-qr';

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const money = (cents, currency, language) => new Intl.NumberFormat(language === 'fr' ? 'fr-CA' : 'en-US', {
  style: 'currency',
  currency: (currency || 'usd').toUpperCase(),
}).format((cents || 0) / 100);

function buildIcs(number, siteUrl) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NAACUS//Conference 2027//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${number}@naacus.org`,
    `DTSTAMP:${stamp}`,
    'DTSTART;VALUE=DATE:20270729',
    'DTEND;VALUE=DATE:20270802',
    'SUMMARY:NAACUS 2027 National Conference',
    'LOCATION:Neumann University\\, 1 Neumann Dr\\, Aston\\, PA 19014',
    `DESCRIPTION:Registration ${number}. ${siteUrl}/2027`,
    `URL:${siteUrl}/2027`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

function buildConfirmationEmail(order, attendees, {
  siteUrl, replyTo, choices = [], items = [], withCheckin = false, testMode = false, withReceipt = false, withPhotos = false,
}) {
  const lang = order.language === 'fr' ? 'fr' : 'en';
  const t = TEXT[lang];
  // A day pass names its days: "Day pass (Fri, Jul 30 · Sat, Jul 31)".
  const dayList = order.pass === 'day' && order.days
    ? String(order.days).split(',').filter(Boolean).map((d) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
      weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
    })).join(' · ')
    : '';
  const passName = (pass) => `${t.passes[pass] || pass}${pass === 'day' && dayList ? ` (${dayList})` : ''}`;
  const people = attendees.map((a) => `${a.firstName} ${a.lastName} · ${t.types[a.type] || a.type} · ${passName(a.pass)}`);
  const live = (row) => row.status !== 'cancelled' && row.status !== 'refunded';
  const sessionLines = attendees.flatMap((a) => choices
    .filter((c) => c.position === a.position && live(c))
    .sort((x, y) => `${x.day}${x.start}`.localeCompare(`${y.day}${y.start}`))
    .map((c) => `${a.firstName} · ${c.day} ${c.start} · ${c.sessionTitle}${c.room ? ` · ${c.room}` : ''}${c.status === 'waiting' ? ` (${t.waiting})` : ''}`));
  const itemLines = items.filter(live).map((i) => `${i.quantity} × ${i.label}`);
  const list = (title, lines) => (lines.length
    ? `<h2 style="font-size:16px;color:#041a47;margin:24px 0 8px">${escapeHtml(title)}</h2>
<ul style="padding-left:20px;margin:0">${lines.map((l) => `<li style="margin:4px 0">${escapeHtml(l)}</li>`).join('')}</ul>`
    : '');
  const amount = money(order.amountPaidCents ?? order.totalCents, order.currency, lang);
  const rows = [
    [t.number, order.number],
    [t.when, t.whenValue],
    [t.where, t.whereValue],
    [t.paid, amount],
  ];

  const body = `${testMode ? `<div style="margin:0 0 20px;padding:14px 16px;border:1.5px solid #f2d33b;background:#fef9d7;border-radius:12px">
<div style="font-weight:bold;color:#041a47">${escapeHtml(t.testTitle)}</div>
<div style="color:#3b3f55;margin-top:4px">${escapeHtml(t.testText)}</div></div>
` : ''}<p style="margin-top:0">${escapeHtml(t.hello(order.payerFirstName))}</p>
<p>${escapeHtml(t.intro)}</p>
${withCheckin ? `<div style="margin:16px 0;padding:16px;border:2px solid #041a47;border-radius:12px;text-align:center">
<img src="cid:${CHECKIN_CID}" width="160" height="160" alt="${escapeHtml(`${t.checkin}: ${order.number}`)}" style="display:block;margin:0 auto;max-width:100%;height:auto">
<div style="font-size:12px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;color:#5b6078;margin-top:12px">${escapeHtml(t.checkin)}</div>
<div style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:#041a47;margin:4px 0;word-break:break-all">${escapeHtml(order.number)}</div>
<div style="font-size:14px;color:#5b6078">${escapeHtml(t.checkinText)}</div></div>` : ''}
<table role="presentation" style="border-collapse:collapse;width:100%;margin:16px 0">${rows.map(([k, v]) => `<tr><td style="padding:8px 0;color:#5b6078;width:45%">${escapeHtml(k)}</td><td style="padding:8px 0;font-weight:bold;color:#041a47">${escapeHtml(v)}</td></tr>`).join('')}</table>
<h2 style="font-size:16px;color:#041a47;margin:24px 0 8px">${escapeHtml(t.attendees)}</h2>
<ul style="padding-left:20px;margin:0">${people.map((p) => `<li style="margin:4px 0">${escapeHtml(p)}</li>`).join('')}</ul>
${list(t.sessions, sessionLines)}${sessionLines.length ? `<p style="color:#5b6078">${escapeHtml(t.sessionChanges)}</p>` : ''}
${list(t.pickUp, itemLines)}${withPhotos && itemLines.length ? `<p style="color:#5b6078;margin:8px 0 0">${escapeHtml(t.photos)}</p>` : ''}
<p style="margin-top:24px">${escapeHtml(t.hotel)}</p>
<p>${escapeHtml(t.changes(replyTo))}</p>
<p style="color:#5b6078">${withReceipt ? `${escapeHtml(t.receipt)} ` : ''}${escapeHtml(t.calendar)}</p>
<p>${escapeHtml(t.closing)}<br>${escapeHtml(t.signature)}</p>
<p style="color:#5b6078;font-size:13px;margin-bottom:0"><a href="${escapeHtml(`${siteUrl}/2027`)}" style="color:#0047b9">${escapeHtml(`${siteUrl.replace(/^https?:\/\//, '')}/2027`)}</a></p>`;
  const html = brandedEmail({ lang, title: t.title, body, recipient: order.payerEmail });

  return {
    subject: `${testMode ? t.testSubject : ''}${t.subject(order.number)}`,
    html,
    ics: buildIcs(order.number, siteUrl),
  };
}

// Graph sendMail takes 4 MB in all, and attachments grow by a third in base64: the files stay
// under 2.9 MB together. The receipt comes first, then item photos, then the committee's files.
const MAX_ATTACHMENT_BYTES = Math.floor(2.9 * 1024 * 1024);
const live = (row) => row.status !== 'cancelled' && row.status !== 'refunded';
const fileName = (name) => String(name).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'item';
const IMAGE_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' };

async function confirmationFiles(order, items, { store, folder, replyTo, testMode, used = 0, log = () => {} }) {
  const lang = order.language === 'fr' ? 'fr' : 'en';
  const files = [];
  let total = used;
  const add = (file) => {
    if (total + file.body.length > MAX_ATTACHMENT_BYTES) return false;
    total += file.body.length;
    files.push(file);
    return true;
  };

  try {
    const receipt = await buildReceiptPdf(order, items, { names: TEXT[lang], testMode, replyTo });
    add({ kind: 'receipt', name: receipt.name, contentType: 'application/pdf', body: receipt.body });
  } catch (error) {
    log(`receipt not made for ${order.number}: ${error.message}`);
  }
  if (!store) return files;

  try {
    const event = await loadEventData(store);
    const ids = [...new Set(items.filter(live).map((i) => Number(i.itemId)))];
    for (const id of ids) {
      const item = event.items.find((x) => x.id === id);
      if (!item?.photo) continue;
      try {
        // eslint-disable-next-line no-await-in-loop
        const photo = await store.readPhoto(item.photo.url, 'large');
        if (photo && IMAGE_EXT[photo.contentType]) {
          add({ kind: 'photo', name: `${fileName(item.title[lang] || item.title.en)}.${IMAGE_EXT[photo.contentType]}`, contentType: photo.contentType, body: photo.body });
        }
      } catch (error) {
        log(`photo of item ${id} not attached for ${order.number}: ${error.message}`);
      }
    }
  } catch (error) {
    log(`item photos not attached for ${order.number}: ${error.message}`);
  }

  try {
    const listed = (await store.listEmailFiles(folder)).sort((a, b) => a.name.localeCompare(b.name));
    const left = [];
    for (const f of listed) {
      if (total + (f.size || 0) > MAX_ATTACHMENT_BYTES) {
        left.push(f.name);
        continue;
      }
      try {
        // eslint-disable-next-line no-await-in-loop
        const file = await store.readEmailFile(f.id);
        if (!file || !add({ kind: 'file', name: f.name, contentType: f.contentType, body: file.body })) left.push(f.name);
      } catch (error) {
        log(`"${f.name}" not attached for ${order.number}: ${error.message}`);
      }
    }
    if (left.length) log(`"${folder}" files left out of ${order.number}'s email (over the size limit): ${left.join(', ')}`);
  } catch (error) {
    log(`"${folder}" files not attached for ${order.number}: ${error.message}`);
  }
  return files;
}

const fileAttachment = ({ name, contentType, body }, extra = {}) => ({
  '@odata.type': '#microsoft.graph.fileAttachment',
  name,
  contentType,
  contentBytes: body.toString('base64'),
  ...extra,
});

function createMailer(graph, { from, replyTo, filesFolder = 'Confirmation email files' }, {
  checkinUrl: urlFor = null, testMode = false, store = null, log = (m) => console.warn(m),
} = {}) {
  return async function sendConfirmation(order, attendees, { siteUrl, choices, items = [] }) {
    // The check-in code is a nice-to-have: if it can't be drawn, the email still goes out.
    let qr = null;
    if (urlFor) qr = await checkinPng(urlFor(order.number)).catch(() => null);
    const icsBytes = Buffer.byteLength(buildIcs(order.number, siteUrl));
    const files = await confirmationFiles(order, items, {
      store, folder: filesFolder, replyTo, testMode, log, used: icsBytes + (qr ? qr.length : 0),
    });
    const message = buildConfirmationEmail(order, attendees, {
      siteUrl,
      replyTo,
      choices,
      items,
      withCheckin: Boolean(qr),
      testMode,
      withReceipt: files.some((f) => f.kind === 'receipt'),
      withPhotos: files.some((f) => f.kind === 'photo'),
    });
    await graph(`/users/${encodeURIComponent(from)}/sendMail`, {
      method: 'POST',
      body: {
        message: {
          subject: message.subject,
          body: { contentType: 'HTML', content: message.html },
          toRecipients: [{ emailAddress: { address: order.payerEmail } }],
          replyTo: [{ emailAddress: { address: replyTo } }],
          attachments: [
            ...files.map((f) => fileAttachment(f)),
            fileAttachment({ name: 'naacus-2027.ics', contentType: 'text/calendar', body: Buffer.from(message.ics, 'utf8') }),
            ...(qr ? [fileAttachment({ name: 'check-in-code.png', contentType: 'image/png', body: qr }, { contentId: CHECKIN_CID, isInline: true })] : []),
          ],
        },
        saveToSentItems: true,
      },
    });
  };
}

module.exports = { buildConfirmationEmail, createMailer, confirmationFiles, TEXT, CHECKIN_CID, MAX_ATTACHMENT_BYTES };
