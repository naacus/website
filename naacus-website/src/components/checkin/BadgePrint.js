import React, { useCallback, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import i18n from '../../i18n';

// Attendee badges (approved mockups "Attendee badge" and "Check-in desk · printing badges"):
// 4 × 3 in, printed in colour on an inkjet at the desk, on letter sheets of 6 badge cards
// (2 across, 3 down: 1 in from the top, 0.25 in from the sides). The desk computer remembers which
// position comes next, so a sheet is filled as people arrive.

export const SLOTS = 6;
const SETTINGS_KEY = 'naacus-badge-printer';
const LOGO = '/images/naacus-logo.jpg';

const readSettings = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || '{}');
    const next = Number(saved.next);
    // Printing on check-in is off unless turned on: checking in and printing are two steps.
    return { on: saved.on === true, auto: saved.autoPrint === true, next: next >= 1 && next <= SLOTS ? next : 1 };
  } catch {
    return { on: false, auto: false, next: 1 };
  }
};

/** This computer's printer settings: { on, auto, next } and a setter that saves them. */
export function useBadgePrinter() {
  const [settings, setSettings] = useState(readSettings);
  const save = useCallback((patch) => {
    setSettings((current) => {
      const merged = { ...current, ...(typeof patch === 'function' ? patch(current) : patch) };
      try {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ on: merged.on, autoPrint: merged.auto, next: merged.next }));
      } catch { /* private mode */ }
      return merged;
    });
  }, []);
  return [settings, save];
}

/** Infants get no badge: they are on a parent's registration. */
export const needsBadge = (p) => p && p.type !== 'infant';

/** The band at the bottom of the badge. Adults and seniors are both "Attendee": age is not printed. */
export function badgeKind(p) {
  if (p.pass === 'day') return 'day';
  if (p.type === 'clergy') return 'clergy';
  if (p.type === 'young_adult') return 'young';
  if (p.type === 'youth') return 'youth';
  if (p.type === 'child') return 'child';
  return 'attendee';
}

const BANDS = {
  attendee: { background: '#0047B9', color: '#fff' },
  clergy: { background: '#041A47', color: '#FFF687' },
  young: { background: '#3f6a12', color: '#fff' },
  youth: { background: '#F2C14E', color: '#041A47' },
  child: { background: '#96C94A', color: '#041A47' },
  day: { background: '#fff', color: '#041A47', boxShadow: 'inset 0 0 0 0.025in #041A47' },
};

const daysOf = (p) => (Array.isArray(p.days) ? p.days : String(p.days || '').split(/[,;\s]+/)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
const dayText = (days, locale, long) => days.map((d) => new Intl.DateTimeFormat(locale, {
  weekday: 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC',
}).format(new Date(`${d}T12:00:00Z`))).join(' & ');

/** What one badge shows, worked out from an attendee row. */
export function badgeFor(p, tEn, tFr) {
  const kind = badgeKind(p);
  const days = daysOf(p);
  const left = kind === 'day' ? tEn('checkin2027.badges.card.dayPass') : tEn(`checkin2027.badges.roles.${kind}`);
  const right = kind === 'day'
    ? [dayText(days, 'en-US', days.length === 1), dayText(days, 'fr-FR', days.length === 1)].filter(Boolean).join('\n')
    : tFr(`checkin2027.badges.roles.${kind}`);
  return {
    id: p.id,
    name: (p.badgeName || p.firstName || p.fullName || '').trim(),
    fullName: (p.fullName || [p.firstName, p.lastName].filter(Boolean).join(' ')).trim(),
    where: [p.parish, p.diocese].filter(Boolean).join(' · '),
    kind,
    left,
    right,
  };
}

const IN = (n) => `${n}in`;
// Safe to cut: a plain ivory border of 1/8 in on every badge, so a cut or perforation up to 1/8 in
// off never shows another badge's colour; cut marks sit in the sheet margins, outside the badges.
const SAFE = 0.125;
const CSS = `
.bp-preview { width: 4in; height: 3in; transform: scale(0.8); transform-origin: top left; margin: 0 -0.8in -0.6in 0; box-shadow: 0 6px 18px rgba(4, 26, 71, 0.15); }
@media screen { #badge-print { display: none; } }
@media print {
  body:has(> #badge-print) { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  body:has(> #badge-print) > *:not(#badge-print) { display: none !important; }
  #badge-print { display: block; }
}
#badge-print, #badge-print *, .bp-preview, .bp-preview * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
:is(#badge-print, .bp-preview) .bp-page { position: relative; width: 8.5in; height: 11in; overflow: hidden; break-after: page; page-break-after: always; }
:is(#badge-print, .bp-preview) .bp-page:last-child { break-after: auto; page-break-after: auto; }
:is(#badge-print, .bp-preview) .bp-slot { position: absolute; width: 4in; height: 3in; }
:is(#badge-print, .bp-preview) .bp-badge { width: 100%; height: 100%; display: flex; flex-direction: column; padding: ${IN(SAFE)}; background: #FAF7EF; color: #041A47; overflow: hidden; font-family: 'Inter Variable', Inter, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; }
:is(#badge-print, .bp-preview) .bp-wax { display: block; width: 100%; height: ${IN(14 / 120)}; flex-shrink: 0; margin-top: ${IN(30 / 120 - SAFE)}; border-radius: 2pt; }
:is(#badge-print, .bp-preview) .bp-hd { display: flex; align-items: center; gap: ${IN(12 / 120)}; padding: ${IN(12 / 120)} ${IN(22 / 120 - SAFE + 0.06)} 0; }
:is(#badge-print, .bp-preview) .bp-hd img { width: ${IN(40 / 120)}; height: ${IN(50 / 120)}; object-fit: contain; }
:is(#badge-print, .bp-preview) .bp-hd b { display: block; font-size: 10.5pt; }
:is(#badge-print, .bp-preview) .bp-hd span { display: block; font-size: 8.6pt; color: #4a5170; margin-top: 1pt; }
:is(#badge-print, .bp-preview) .bp-mid { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 0 ${IN(22 / 120 - SAFE + 0.06)}; min-width: 0; }
:is(#badge-print, .bp-preview) .bp-name { font-family: var(--font-serif, Georgia, serif); font-weight: 700; font-size: 49.5pt; line-height: 1; letter-spacing: -0.02em; white-space: nowrap; }
:is(#badge-print, .bp-preview) .bp-name.bp-long { font-size: 36pt; }
:is(#badge-print, .bp-preview) .bp-full { font-size: 14.25pt; font-weight: 600; margin-top: 6pt; white-space: nowrap; line-height: 1.15; }
:is(#badge-print, .bp-preview) .bp-where { font-size: 10.5pt; color: #4a5170; margin-top: 3pt; white-space: nowrap; line-height: 1.15; }
:is(#badge-print, .bp-preview) .bp-wrap { white-space: normal; overflow-wrap: anywhere; }
:is(#badge-print, .bp-preview) .bp-band { border-radius: 4pt; height: ${IN(56 / 120)}; display: flex; align-items: center; justify-content: space-between; gap: 8pt; padding: 0 ${IN(0.12)}; flex-shrink: 0; }
:is(#badge-print, .bp-preview) .bp-band b { font-size: 15.75pt; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; }
:is(#badge-print, .bp-preview) .bp-band span { font-size: 10.5pt; font-weight: 600; text-align: right; white-space: pre-line; line-height: 1.15; }
:is(#badge-print) .bp-cut { position: absolute; background: #8a90a6; }
:is(#badge-print, .bp-preview) .bp-test { width: 100%; height: 100%; border: 1pt dashed #5B6078; display: flex; align-items: center; justify-content: center; font: 700 40pt Georgia, serif; color: #5B6078; }
`;

function Wax({ id }) {
  return (
    <svg className="bp-wax" viewBox="0 0 480 14" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id={id} width="48" height="14" patternUnits="userSpaceOnUse">
          <rect width="48" height="14" fill="#041A47" />
          <path d="M0 14L12 1L24 14Z" fill="#0047B9" />
          <path d="M24 14L36 1L48 14Z" fill="#96C94A" />
          <path d="M8 14L12 9L16 14Z" fill="#FFF687" />
          <path d="M32 14L36 9L40 14Z" fill="#041A47" />
          <rect width="48" height="1.5" fill="#FFF687" />
        </pattern>
      </defs>
      <rect width="480" height="14" fill={`url(#${id})`} />
    </svg>
  );
}

export function Badge({ badge, index, event, when }) {
  return (
    <div className="bp-badge">
      <Wax id={`bp-wax-${index}`} />
      <div className="bp-hd">
        <img src={LOGO} alt="NAACUS" />
        <div><b>{event}</b><span>{when}</span></div>
      </div>
      <div className="bp-mid">
        <div className={`bp-name${badge.name.length > 11 ? ' bp-long' : ''}`}>{badge.name}</div>
        {badge.fullName && <div className="bp-full">{badge.fullName}</div>}
        {badge.where && <div className="bp-where">{badge.where}</div>}
      </div>
      <div className="bp-band" style={BANDS[badge.kind]}><b>{badge.left}</b><span>{badge.right}</span></div>
    </div>
  );
}

/** Where position n (1–6) sits on the sheet: 2 across, 3 down, 1 in from the top, 0.25 in from the sides. */
export const slotStyle = (n) => ({ left: IN(0.25 + ((n - 1) % 2) * 4), top: IN(1 + Math.floor((n - 1) / 2) * 3) });

/**
 * Positions for a run of badges starting at `next`: fills the sheet, then goes on to new sheets.
 * Returns [{ sheet, position }] and the position that comes after.
 */
export function layout(count, next) {
  const places = [];
  let sheet = 0;
  let position = next;
  for (let i = 0; i < count; i += 1) {
    places.push({ sheet, position });
    position += 1;
    if (position > SLOTS) { position = 1; sheet += 1; }
  }
  return { places, after: position };
}

// Short lines in the margins at every cut: 3 columns of cuts (0.25, 4.25, 8.25 in) and 4 rows
// (1, 4, 7, 10 in). They never touch a badge.
function CutMarks() {
  const len = 0.18;
  const gap = 0.06;
  const xs = [0.25, 4.25, 8.25];
  const ys = [1, 4, 7, 10];
  const line = (style, key) => <div key={key} className="bp-cut" style={style} />;
  return [
    ...xs.flatMap((x) => [
      line({ left: IN(x - 0.0035), top: IN(1 - gap - len), width: '0.5pt', height: IN(len) }, `t${x}`),
      line({ left: IN(x - 0.0035), top: IN(10 + gap), width: '0.5pt', height: IN(len) }, `b${x}`),
    ]),
    ...ys.flatMap((y) => [
      line({ top: IN(y - 0.0035), left: IN(0.25 - gap - 0.15), width: IN(0.15), height: '0.5pt' }, `l${y}`),
      line({ top: IN(y - 0.0035), left: IN(8.25 + gap), width: IN(0.15), height: '0.5pt' }, `r${y}`),
    ]),
  ];
}

function Sheets({ pages, event, when }) {
  return pages.map((slots, p) => (
    // eslint-disable-next-line react/no-array-index-key
    <div className="bp-page" key={p}>
      <CutMarks />
      {slots.map((s) => (
        <div className="bp-slot" key={s.position} style={slotStyle(s.position)}>
          {s.badge ? <Badge badge={s.badge} index={`${p}-${s.position}`} event={event} when={when} /> : <div className="bp-test">{s.position}</div>}
        </div>
      ))}
    </div>
  ));
}

const waitForImages = (node) => Promise.all([...node.querySelectorAll('img')].map((img) => (img.complete
  ? Promise.resolve()
  : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; }))));

// Names are never cut: each line shrinks until it fits the badge's width, down to a floor; a name
// still too long then wraps onto the next line.
const FIT = [['.bp-name', 22], ['.bp-full', 10], ['.bp-where', 8.5]];
export function fitBadges(root) {
  root.querySelectorAll('.bp-mid').forEach((mid) => {
    FIT.forEach(([selector, floor]) => {
      const el = mid.querySelector(selector);
      if (!el) return;
      el.classList.remove('bp-wrap');
      el.style.fontSize = '';
      let size = parseFloat(getComputedStyle(el).fontSize) * 0.75; // px → pt
      while (el.scrollWidth > el.clientWidth + 1 && size > floor) {
        size = Math.max(floor, size - 1.5);
        el.style.fontSize = `${size}pt`;
      }
      if (el.scrollWidth > el.clientWidth + 1) el.classList.add('bp-wrap');
    });
  });
}

function addStyle() {
  if (document.getElementById('badge-print-style')) return;
  const style = document.createElement('style');
  style.id = 'badge-print-style';
  style.textContent = CSS;
  document.head.appendChild(style);
}

/** The badge as it will print, on screen (correct details): updates as the fields change. */
export function BadgePreview({ person, label }) {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    addStyle();
    let live = true;
    i18n.loadLanguages(['en', 'fr']).then(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);
  const box = React.useRef(null);
  React.useLayoutEffect(() => { if (ready && box.current) fitBadges(box.current); });
  if (!ready) return null;
  const tEn = i18n.getFixedT('en');
  const tFr = i18n.getFixedT('fr');
  return (
    <div ref={box} className="bp-preview" role="img" aria-label={label}>
      <Badge badge={badgeFor(person, tEn, tFr)} index="preview" event={tEn('checkin2027.badges.card.event')} when={tEn('checkin2027.badges.card.when')} />
    </div>
  );
}

// One print at a time (badges and test pages): each keeps its sheet until its print has finished.
let printChain = Promise.resolve();
function printPages(pages) {
  const run = printChain.then(() => printPagesNow(pages));
  printChain = run.catch(() => {});
  return run;
}

async function printPagesNow(pages) {
  await i18n.loadLanguages(['en', 'fr']);
  const tEn = i18n.getFixedT('en');
  addStyle();
  document.getElementById('badge-print')?.remove();
  const host = document.createElement('div');
  host.id = 'badge-print';
  document.body.appendChild(host);
  // The sheet's page size and margins hold only while badges print: ordinary printing is untouched.
  const page = document.createElement('style');
  page.textContent = '@media print { @page { size: letter; margin: 0; } html { margin: 0 !important; padding: 0 !important; } }';
  document.head.appendChild(page);
  const root = createRoot(host);
  flushSync(() => root.render(<Sheets pages={pages} event={tEn('checkin2027.badges.card.event')} when={tEn('checkin2027.badges.card.when')} />));
  await waitForImages(host);
  if (document.fonts?.ready) await document.fonts.ready;
  // The sheet is hidden on screen: shown off-screen for a moment so the names can be measured.
  host.style.cssText = 'display:block;position:fixed;left:-10000px;top:0;visibility:hidden';
  fitBadges(host);
  host.style.cssText = '';
  // Chrome opened with --kiosk-printing prints straight away; otherwise the print window opens.
  try {
    window.print();
  } finally {
    root.unmount();
    host.remove();
    page.remove();
  }
}

/**
 * Prints the given attendees' badges from position `next` on. Returns { positions, after } so the
 * desk can save the printed state and move the next position on.
 */
export async function printBadges(people, next) {
  await i18n.loadLanguages(['en', 'fr']);
  const tEn = i18n.getFixedT('en');
  const tFr = i18n.getFixedT('fr');
  const badges = people.map((p) => badgeFor(p, tEn, tFr));
  const { places, after } = layout(badges.length, next);
  const pages = [];
  places.forEach(({ sheet, position }, i) => {
    pages[sheet] = pages[sheet] || [];
    pages[sheet].push({ position, badge: badges[i] });
  });
  await printPages(pages);
  return { positions: places.map((p) => p.position), after };
}

/** A test sheet: the 6 positions outlined and numbered, to check the cards line up. */
export async function printTest() {
  await printPages([Array.from({ length: SLOTS }, (_, i) => ({ position: i + 1, badge: null }))]);
}
