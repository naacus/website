'use strict';

// Outreach phase 2, run by the hourly membership tasks:
// - E1 "Now open in your region": once to each Notify me row whose program has opened in its
//   region; Told is ticked after the email, so nobody gets it twice.
// - E2 the weekly digest: each active diocesan leader gets, on Monday morning (Eastern), the new
//   members and volunteers of their diocese who agreed to share; Diocesan leaders.LastDigest
//   records the week, so a leader never gets the same week twice. No new people, no email.

const { PROGRAMS, availabilityFrom, programState, fold } = require('./core');
const { brandedEmail, escapeHtml } = require('../emailBrand');

const KEY_OF = Object.fromEntries(Object.entries(PROGRAMS).map(([key, title]) => [title, key]));
const NOTIFY_PROGRAMS = ['membership', 'volunteer'];
const DIGEST_HOUR = 8; // Monday, 8 a.m. Eastern
// More people than this: the email lists the most recent and attaches everyone as a CSV file.
const LISTED = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const REGION_FR = { Northeast: 'Nord-Est', Midwest: 'Midwest', South: 'Sud', West: 'Ouest' };

const TEXT = {
  en: {
    team: 'The NAACUS team',
    open: {
      title: 'Now open in your region',
      membership: {
        subject: (r) => (r ? `Membership is now open in the ${r}` : 'NAACUS membership is now open'),
        heading: (r) => (r ? `Membership is open in the ${r}` : 'NAACUS membership is open'),
        intro: (r) => (r
          ? `You asked us to tell you when NAACUS membership opens in the ${r}. It is open now, and we would love to welcome you.`
          : 'You asked us to tell you when NAACUS membership opens. It is open now, and we would love to welcome you.'),
        button: 'Become a member',
      },
      volunteer: {
        subject: (r) => (r ? `Volunteer applications are now open in the ${r}` : 'NAACUS volunteer applications are now open'),
        heading: (r) => (r ? `Volunteer applications are open in the ${r}` : 'NAACUS volunteer applications are open'),
        intro: (r) => (r
          ? `You asked us to tell you when NAACUS volunteer applications open in the ${r}. They are open now, and we would love to welcome you.`
          : 'You asked us to tell you when NAACUS volunteer applications open. They are open now, and we would love to welcome you.'),
        button: 'Apply to volunteer',
      },
      hello: 'Hello,',
      once: 'We are writing once, because you asked on naacus.org. We will not use your address for anything else.',
    },
    digest: {
      title: 'Your diocese this week',
      subject: (n, d) => `${n} new ${n === 1 ? 'person' : 'people'} in the ${d}`,
      heading: (n) => `${n} new ${n === 1 ? 'person' : 'people'} to welcome`,
      hello: (name) => `Dear ${name},`,
      intro: (d) => `These people in the ${d} joined NAACUS or offered to volunteer this past week, and agreed that you may contact them.`,
      member: 'New member',
      volunteer: 'Volunteer',
      note: 'Please reach out with a personal welcome. They can withdraw their consent at any time; if someone asks, tell the committee at info@naacus.org. Keep this list private and don’t forward it.',
      why: (d) => `You receive this because you are the NAACUS diocesan leader for the ${d}. To stop, write to info@naacus.org`,
      members: 'New members',
      volunteers: 'Volunteers',
      recent: (n) => `Here are the ${LISTED} most recent. All ${n} are in the attached file, which opens in Excel or Google Sheets.`,
      noteFile: 'Please reach out with a personal welcome. They can withdraw their consent at any time; if someone asks, tell the committee at info@naacus.org. Keep this list and the file private, and don’t forward them.',
      file: (week) => `naacus-new-people-${week}.csv`,
      fileLine: (n) => `${n} people · CSV, opens in Excel or Google Sheets`,
      columns: ['Type', 'Name', 'Email', 'Phone', 'Parish', 'City', 'Date'],
    },
  },
  fr: {
    team: 'L’équipe de la NAACUS',
    open: {
      title: 'Maintenant ouvert dans votre région',
      membership: {
        subject: (r) => (r ? `L’adhésion est maintenant ouverte dans la région ${r}` : 'L’adhésion à la NAACUS est maintenant ouverte'),
        heading: (r) => (r ? `L’adhésion est ouverte dans la région ${r}` : 'L’adhésion à la NAACUS est ouverte'),
        intro: (r) => (r
          ? `Vous nous avez demandé de vous prévenir de l’ouverture de l’adhésion à la NAACUS dans la région ${r}. Elle est ouverte dès maintenant, et nous serions heureux de vous accueillir.`
          : 'Vous nous avez demandé de vous prévenir de l’ouverture de l’adhésion à la NAACUS. Elle est ouverte dès maintenant, et nous serions heureux de vous accueillir.'),
        button: 'Devenir membre',
      },
      volunteer: {
        subject: (r) => (r ? `Les candidatures de bénévoles sont maintenant ouvertes dans la région ${r}` : 'Les candidatures de bénévoles de la NAACUS sont maintenant ouvertes'),
        heading: (r) => (r ? `Les candidatures de bénévoles sont ouvertes dans la région ${r}` : 'Les candidatures de bénévoles sont ouvertes'),
        intro: (r) => (r
          ? `Vous nous avez demandé de vous prévenir de l’ouverture des candidatures de bénévoles de la NAACUS dans la région ${r}. Elles sont ouvertes dès maintenant, et nous serions heureux de vous accueillir.`
          : 'Vous nous avez demandé de vous prévenir de l’ouverture des candidatures de bénévoles de la NAACUS. Elles sont ouvertes dès maintenant, et nous serions heureux de vous accueillir.'),
        button: 'Devenir bénévole',
      },
      hello: 'Bonjour,',
      once: 'Nous vous écrivons une seule fois, à votre demande sur naacus.org. Votre adresse ne servira à rien d’autre.',
    },
    digest: {
      title: 'Votre diocèse cette semaine',
      subject: (n, d) => `${n} ${n === 1 ? 'nouvelle personne' : 'nouvelles personnes'} dans ${frPlace(d)}`,
      heading: (n) => `${n} ${n === 1 ? 'nouvelle personne' : 'nouvelles personnes'} à accueillir`,
      hello: (name) => `Bonjour ${name},`,
      intro: (d) => `Ces personnes ${frOf(d)} ont adhéré à la NAACUS ou proposé leur aide comme bénévoles cette semaine, et ont accepté que vous les contactiez.`,
      member: 'Nouveau membre',
      volunteer: 'Bénévole',
      note: 'Merci de leur adresser un mot d’accueil personnel. Elles peuvent retirer leur accord à tout moment ; si quelqu’un le demande, prévenez le comité à info@naacus.org. Gardez cette liste confidentielle et ne la transférez pas.',
      why: (d) => `Vous recevez ce message en tant que responsable diocésain NAACUS ${frOf(d)}. Pour ne plus le recevoir, écrivez à info@naacus.org`,
      members: 'Nouveaux membres',
      volunteers: 'Bénévoles',
      recent: (n) => `Voici les ${LISTED} plus récentes. Les ${n} figurent dans le fichier joint, qui s’ouvre avec Excel ou Google Sheets.`,
      noteFile: 'Merci de leur adresser un mot d’accueil personnel. Elles peuvent retirer leur accord à tout moment ; si quelqu’un le demande, prévenez le comité à info@naacus.org. Gardez cette liste et le fichier confidentiels et ne les transférez pas.',
      file: (week) => `naacus-nouvelles-personnes-${week}.csv`,
      fileLine: (n) => `${n} personnes · CSV, s’ouvre avec Excel ou Google Sheets`,
      columns: ['Type', 'Nom', 'Courriel', 'Téléphone', 'Paroisse', 'Ville', 'Date'],
    },
  },
};

// "Archdiocese of St. Paul and Minneapolis" → "l’archidiocèse de St. Paul and Minneapolis" (place names stay as on the list).
function frName(d) {
  const m = String(d).match(/^(Archdiocese|Diocese|Eparchy|Archeparchy|Ordinariate|Exarchate)\s+(?:of|for)\s+(.+)$/i);
  if (!m) return { article: 'le ', noun: '', rest: d };
  const nouns = {
    archdiocese: ['l’', 'archidiocèse'], diocese: ['le ', 'diocèse'], eparchy: ['l’', 'éparchie'],
    archeparchy: ['l’', 'archéparchie'], ordinariate: ['l’', 'ordinariat'], exarchate: ['l’', 'exarchat'],
  };
  const [article, noun] = nouns[m[1].toLowerCase()];
  return { article, noun, rest: m[2] };
}
const frPlace = (d) => { const n = frName(d); return n.noun ? `${n.article}${n.noun} de ${n.rest}` : d; };
const frOf = (d) => {
  const n = frName(d);
  if (!n.noun) return `de ${d}`;
  return n.article === 'le ' ? `du ${n.noun} de ${n.rest}` : `de l’${n.noun} de ${n.rest}`;
};

const para = (html, style = '') => `<p style="margin:0 0 16px;${style}">${html}</p>`;
const button = (href, label) => `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#0047b9;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(label)}</a></p>`;
const heading = (text) => `<h2 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:#041a47">${escapeHtml(text)}</h2>`;
const langOf = (code) => (code === 'fr' ? 'fr' : 'en');

/** E1: one opening email. { to, subject, html } */
function openingEmail({ email, program, region, language }, { siteUrl }) {
  const lang = langOf(language);
  const t = TEXT[lang].open;
  const p = t[program];
  const r = region ? (lang === 'fr' ? REGION_FR[region] || region : region) : '';
  const url = `${siteUrl}/${program === 'volunteer' ? 'volunteer' : 'membership'}?lang=${lang}`;
  const body = heading(p.heading(r)) + para(escapeHtml(t.hello)) + para(escapeHtml(p.intro(r))) + button(url, p.button)
    + para(escapeHtml(t.once), 'color:#5b6078;font-size:14px') + para(escapeHtml(TEXT[lang].team), 'margin:0');
  return { to: email, subject: p.subject(r), html: brandedEmail({ lang, title: t.title, body, recipient: email }) };
}

// One CSV cell: quoted, and a leading = + - @ (a spreadsheet formula) defused with an apostrophe.
const csvCell = (value) => {
  let v = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t]/.test(v) && !/^\+?[\d\s().-]+$/.test(v)) v = `'${v}`;
  return `"${v.replace(/"/g, '""')}"`;
};
const dayOf = (on) => (on ? eastern(new Date(on)).date : '');

/** Everyone in the digest as a CSV file (UTF-8 with BOM, so Excel shows accents): { name, contentType, contentBytes }. */
function digestCsv(people, t, week) {
  const lines = [t.columns, ...people.map((p) => [p.kind === 'member' ? t.member : t.volunteer, p.name, p.email, p.phone, p.parish, p.city, dayOf(p.on)])]
    .map((row) => row.map(csvCell).join(','));
  return {
    '@odata.type': '#microsoft.graph.fileAttachment',
    name: t.file(week),
    contentType: 'text/csv',
    contentBytes: Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8').toString('base64'),
  };
}

/**
 * E2: one leader's digest. people = [{ kind, name, email, phone, parish, city, on }], newest first.
 * Up to LISTED people are all in the email; more: the totals, the LISTED most recent, and a CSV of everyone.
 */
function digestEmail(leader, people, week = '') {
  const lang = langOf(leader.language);
  const t = TEXT[lang].digest;
  const n = people.length;
  const many = n > LISTED;
  const shown = many ? people.slice(0, LISTED) : people;
  const rows = shown.map((p) => {
    const tag = p.kind === 'member'
      ? `<span style="display:inline-block;margin-left:6px;padding:1px 9px;border-radius:999px;background:#e6f4ea;color:#1e6b34;font-size:12px;font-weight:bold;vertical-align:middle">${escapeHtml(t.member)}</span>`
      : `<span style="display:inline-block;margin-left:6px;padding:1px 9px;border-radius:999px;background:#e8eefb;color:#0047b9;font-size:12px;font-weight:bold;vertical-align:middle">${escapeHtml(t.volunteer)}</span>`;
    const contact = [p.email && `<a href="mailto:${escapeHtml(p.email)}" style="color:#0047b9">${escapeHtml(p.email)}</a>`, p.phone && escapeHtml(p.phone)].filter(Boolean).join(' · ');
    const place = [p.parish, p.city].filter(Boolean).map(escapeHtml).join(', ');
    return `<div style="border-top:1px solid #edf0f5;padding:12px 0"><div style="font-weight:bold;color:#041a47">${escapeHtml(p.name)}${tag}</div>`
      + (contact ? `<div style="font-size:15px">${contact}</div>` : '') + (place ? `<div style="font-size:15px">${place}</div>` : '') + '</div>';
  }).join('');
  const box = (count, label) => `<td width="50%" style="border:1px solid #edf0f5;border-radius:10px;padding:8px 12px;font-size:13px;color:#5b6078"><div style="font-size:22px;font-weight:bold;color:#041a47">${count}</div>${escapeHtml(label)}</td>`;
  const totals = many
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="8" style="margin:0 0 8px;border-collapse:separate"><tr>${box(people.filter((p) => p.kind === 'member').length, t.members)}${box(people.filter((p) => p.kind !== 'member').length, t.volunteers)}</tr></table>`
      + para(escapeHtml(t.recent(n)))
      + `<div style="border:1px solid #d5d8e0;border-radius:10px;padding:10px 12px;margin:0 0 16px;background:#fafbfd"><span style="display:inline-block;margin-right:8px;padding:3px 6px;border-radius:4px;background:#1e6b34;color:#ffffff;font-size:10px;font-weight:bold;vertical-align:middle">CSV</span><b style="color:#041a47">${escapeHtml(t.file(week))}</b><br><span style="font-size:13px;color:#5b6078">${escapeHtml(t.fileLine(n))}</span></div>`
    : '';
  const body = heading(t.heading(n)) + para(escapeHtml(t.hello(leader.name))) + para(escapeHtml(t.intro(leader.diocese)))
    + totals + rows + para(escapeHtml(many ? t.noteFile : t.note), 'margin-top:12px;color:#5b6078;font-size:14px') + para(escapeHtml(TEXT[lang].team), 'margin:0');
  return {
    to: leader.account,
    subject: t.subject(n, leader.diocese),
    html: brandedEmail({ lang, title: t.title, body, footer: escapeHtml(t.why(leader.diocese)), recipient: leader.account }),
    ...(many ? { attachments: [digestCsv(people, t, week)] } : {}),
  };
}

/** E1 for every Notify me row whose program is open in its region today. */
async function sendOpenings({ outreachStore, sendMail, siteUrl, now = new Date(), log = () => {} }) {
  const report = { openings: 0, errors: 0 };
  if (!outreachStore?.listNotifyPending) return report;
  const pending = await outreachStore.listNotifyPending();
  if (!pending.length) return report;
  const { availability } = await outreachStore.readConfig();
  const rules = availabilityFrom(availability);
  // One email per address and program; every matching row is ticked.
  const groups = new Map();
  pending.forEach((row) => {
    const program = KEY_OF[row.program];
    if (!NOTIFY_PROGRAMS.includes(program) || !EMAIL_RE.test(row.email)) return;
    if (programState(rules[program], row.region, now) !== 'open') return;
    const key = `${row.email}|${program}`;
    if (!groups.has(key)) groups.set(key, { ...row, program, rows: [] });
    groups.get(key).rows.push(row);
  });
  const release = async (ids) => {
    for (const id of ids) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await outreachStore.markNotifyTold(id, false);
      } catch (error) {
        log(`Told left ticked on a Notify me row after a failure: ${error.message}`);
      }
    }
  };
  for (const group of groups.values()) {
    // Told is the claim: ticked on every row before the email (the first only over the row as
    // read, so two overlapping runs never both send), and unticked only if the email failed.
    // A failed untick leaves the person untold rather than emailed twice.
    const claimed = [];
    let failed = false;
    try {
      for (const row of group.rows) {
        // eslint-disable-next-line no-await-in-loop
        const ok = await outreachStore.markNotifyTold(row.id, true, claimed.length ? null : row.etag);
        if (!ok) { failed = claimed.length > 0; break; }
        claimed.push(row.id);
      }
    } catch (error) {
      failed = true;
      log(`opening email claim for ${group.email.replace(/^(.).*@/, '$1…@')} failed: ${error.message}`);
    }
    if (claimed.length < group.rows.length) {
      // Another run has it, or a tick failed: put back what this run ticked; the next run retries.
      // eslint-disable-next-line no-await-in-loop
      if (claimed.length) await release(claimed);
      if (failed) report.errors += 1;
      continue;
    }
    try {
      // eslint-disable-next-line no-await-in-loop
      await sendMail(openingEmail(group, { siteUrl }));
      report.openings += 1;
    } catch (error) {
      report.errors += 1;
      log(`opening email for ${group.email.replace(/^(.).*@/, '$1…@')} (${group.program}) failed: ${error.message}`);
      // eslint-disable-next-line no-await-in-loop
      await release(claimed);
    }
  }
  return report;
}

// Eastern date (YYYY-MM-DD), weekday (1 = Monday … 7 = Sunday) and hour of an instant.
function eastern(instant) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(instant).map((p) => [p.type, p.value]));
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday) + 1;
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday, hour: Number(parts.hour) };
}
const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/**
 * The digest week due now: the Monday (Eastern) of this week once it is past 8 a.m. that Monday,
 * otherwise the Monday before. It lists people who joined in the 7 days before that Monday.
 */
function digestWeek(now) {
  const e = eastern(now);
  let monday = addDays(e.date, 1 - e.weekday);
  if (e.weekday === 1 && e.hour < DIGEST_HOUR) monday = addDays(monday, -7);
  return { week: monday, from: addDays(monday, -7) };
}

/** E2 for every active diocesan leader whose week is due and who has new people. */
async function sendDigests({ outreachStore, membershipStore, sendMail, now = new Date(), log = () => {} }) {
  const report = { digests: 0, errors: 0 };
  if (!outreachStore?.markDigestSent || !membershipStore?.listShared) return report;
  const { leaders } = await outreachStore.readConfig();
  const { week, from } = digestWeek(now);
  // Only rows marked Diocesan leader: a row with no role gets nobody's details.
  const due = (leaders || []).filter((l) => l.active && l.role === 'Diocesan leader'
    && l.diocese && EMAIL_RE.test(l.account || '') && l.id && String(l.lastDigest || '') < week);
  if (!due.length) return report;
  const shared = (await membershipStore.listShared()).filter((p) => {
    const d = p.on ? eastern(new Date(p.on)).date : '';
    return d && d >= from && d < week;
  });
  for (const leader of due) {
    try {
      const people = shared.filter((p) => fold(p.diocese) === fold(leader.diocese))
        .sort((a, b) => String(b.on).localeCompare(String(a.on))); // newest first
      // The week is claimed first, over the row as read: another run that claimed it wins, and a
      // failure after the claim loses one digest, never sends it twice.
      // eslint-disable-next-line no-await-in-loop
      if (!(await outreachStore.markDigestSent(leader.id, week, leader.etag))) continue;
      if (people.length) {
        // eslint-disable-next-line no-await-in-loop
        await sendMail(digestEmail(leader, people, week));
        report.digests += 1;
      }
    } catch (error) {
      report.errors += 1;
      log(`weekly digest for leader row ${leader.id} failed: ${error.message}`);
    }
  }
  return report;
}

module.exports = { NOTIFY_PROGRAMS, sendOpenings, sendDigests, openingEmail, digestEmail, digestCsv, digestWeek, eastern, LISTED, TEXT };
