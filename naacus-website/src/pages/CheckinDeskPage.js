import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button } from '../components/ui';
import useNoIndex from '../components/registration/useNoIndex';
import { formatDayShort } from '../components/registration/RegistrationExtras';
import CheckinScanner from '../components/checkin/CheckinScanner';
import {
  CHECKIN_PATH, REGISTRATION_NUMBER_RE, applyCheckinAppTags, checkAccess, conferenceTime, fetchAttendees, groupByRegistration,
  loginUrl, logoutUrl, matches, registerCheckinWorker, saveAttendee,
} from '../data/checkin2027';

// The check-in desk for volunteers (approved mockup: phone "scan, tick, done" and the arrivals
// screen). A QR code opens /2027/checkin?r=<number>; without a number it shows all arrivals.

const REFRESH_MS = 30000;
const BACK_ONLINE_MS = 6000;

const useStyles = makeStyles({
  bar: { backgroundColor: 'var(--blue-950)', color: '#ffffff' },
  barInner: {
    maxWidth: '1200px', boxSizing: 'border-box', ...shorthands.margin('0', 'auto'), ...shorthands.padding('14px', '32px'),
    display: 'flex', alignItems: 'center', flexWrap: 'wrap', ...shorthands.gap('8px', '16px'),
    '@media (max-width: 640px)': { ...shorthands.padding('12px', '16px') },
  },
  badge: {
    width: '30px', height: '30px', ...shorthands.borderRadius('7px'), backgroundColor: 'var(--sun-300)', color: 'var(--blue-950)',
    display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '15px', flexShrink: 0,
  },
  barTitle: { fontSize: '17px', fontWeight: 700, ...shorthands.margin(0), flexGrow: 1 },
  barMeta: { fontSize: '13px', color: 'rgba(255,255,255,0.78)', display: 'flex', alignItems: 'center', ...shorthands.gap('12px'), flexWrap: 'wrap' },
  barLink: { color: '#ffffff', fontWeight: 600, minHeight: '44px', display: 'inline-flex', alignItems: 'center' },
  wrap: {
    maxWidth: '1200px', boxSizing: 'border-box', ...shorthands.margin('0', 'auto'), ...shorthands.padding('28px', '32px', '80px'),
    '@media (max-width: 640px)': { ...shorthands.padding('20px', '16px', '64px') },
  },
  narrow: { maxWidth: '560px' },
  h1: { fontFamily: 'var(--font-serif)', fontSize: '32px', color: 'var(--blue-950)', ...shorthands.margin('0', '0', '6px') },
  lead: { color: 'var(--ink-muted)', fontSize: '16px', ...shorthands.margin('0', '0', '20px') },
  panel: {
    backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('16px'),
    ...shorthands.padding('24px'), '@media (max-width: 640px)': { ...shorthands.padding('20px') },
  },
  panelTitle: { fontFamily: 'var(--font-sans)', fontSize: '20px', fontWeight: 700, color: 'var(--blue-950)', ...shorthands.margin('0', '0', '8px') },
  panelText: { color: 'var(--ink-body)', ...shorthands.margin('0', '0', '18px'), lineHeight: 1.5 },
  actions: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('12px'), '@media (max-width: 640px)': { flexDirection: 'column', '& > *': { width: '100%' } } },
  // ---- one registration (phone) ----
  card: { backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('16px'), ...shorthands.overflow('hidden') },
  regHead: { ...shorthands.padding('18px', '20px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)') },
  regNumber: { fontFamily: 'var(--font-sans)', fontSize: '20px', fontWeight: 700, color: 'var(--blue-950)', ...shorthands.margin(0), overflowWrap: 'anywhere' },
  regSub: { color: 'var(--ink-muted)', fontSize: '14px', ...shorthands.margin('4px', '0', '0') },
  section: {
    fontFamily: 'var(--font-sans)', fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--ink-muted)',
    ...shorthands.padding('16px', '20px', '6px'), ...shorthands.margin(0),
  },
  row: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', ...shorthands.gap('16px'),
    ...shorthands.padding('12px', '20px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'),
  },
  rowName: { fontSize: '17px', fontWeight: 600, color: 'var(--ink-strong)', ...shorthands.margin(0) },
  rowSub: { fontSize: '14px', color: 'var(--ink-muted)', ...shorthands.margin('2px', '0', '0') },
  note: {
    ...shorthands.margin('12px', '20px', '16px'), ...shorthands.padding('10px', '14px'), backgroundColor: 'var(--sun-50)',
    ...shorthands.borderLeft('4px', 'solid', 'var(--sun-300)'), ...shorthands.borderRadius('8px'), fontSize: '14px', color: 'var(--ink-strong)',
  },
  search: { ...shorthands.padding('8px', '20px', '20px') },
  input: {
    width: '100%', boxSizing: 'border-box', minHeight: '48px', fontSize: '16px', ...shorthands.padding('10px', '14px'),
    ...shorthands.border('1px', 'solid', 'var(--line-control)'), ...shorthands.borderRadius('10px'), backgroundColor: '#ffffff', color: 'var(--ink-strong)',
  },
  results: { listStyleType: 'none', ...shorthands.padding(0), ...shorthands.margin('8px', '0', '0') },
  result: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '48px', ...shorthands.gap('12px'),
    ...shorthands.padding('8px', '4px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'), color: 'var(--blue-700)', fontWeight: 600, textDecorationLine: 'none',
  },
  resultMeta: { color: 'var(--ink-muted)', fontWeight: 400, fontSize: '14px' },
  below: { display: 'flex', justifyContent: 'center', ...shorthands.margin('20px', '0', '0') },
  // ---- switch ----
  switch: {
    position: 'relative', flexShrink: 0, width: '56px', height: '44px', ...shorthands.border('none'), backgroundColor: 'transparent',
    cursor: 'pointer', ...shorthands.padding(0),
    '::before': {
      content: '""', position: 'absolute', left: '2px', top: '7px', width: '52px', height: '30px', ...shorthands.borderRadius('15px'),
      backgroundColor: '#d6d3cf', transitionProperty: 'background-color', transitionDuration: '150ms',
    },
    '::after': {
      content: '""', position: 'absolute', left: '5px', top: '10px', width: '24px', height: '24px', ...shorthands.borderRadius('50%'),
      backgroundColor: '#ffffff', boxShadow: '0 1px 3px rgba(0,0,0,0.25)', transitionProperty: 'transform', transitionDuration: '150ms',
    },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '2px', ...shorthands.borderRadius('18px') },
    '@media (prefers-reduced-motion: reduce)': { '::before': { transitionDuration: '0ms' }, '::after': { transitionDuration: '0ms' } },
  },
  switchBusy: { cursor: 'progress', opacity: 0.6 },
  switchLocked: { cursor: 'not-allowed', opacity: 0.45 },
  switchOn: { '::before': { backgroundColor: 'var(--leaf-700)' }, '::after': { transform: 'translateX(22px)' } },
  // ---- arrivals ----
  tabs: {
    display: 'flex', flexWrap: 'nowrap', overflowX: 'auto', ...shorthands.gap('20px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'), ...shorthands.margin('0', '0', '20px') },
  tab: {
    minHeight: '44px', flexShrink: 0, whiteSpace: 'nowrap', ...shorthands.border('none'), backgroundColor: 'transparent', fontSize: '15px', color: 'var(--ink-body)', cursor: 'pointer',
    ...shorthands.padding('0', '2px'), ...shorthands.borderBottom('3px', 'solid', 'transparent'),
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)' },
  },
  tabOn: { color: 'var(--blue-700)', fontWeight: 700, ...shorthands.borderBottom('3px', 'solid', 'var(--blue-700)') },
  counters: {
    display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', ...shorthands.gap('16px'), ...shorthands.margin('0', '0', '20px'),
    '@media (max-width: 760px)': { ...shorthands.gap('8px') },
  },
  counter: { '@media (max-width: 760px)': { ...shorthands.padding('12px') }, ...shorthands.padding('18px', '20px'), backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('14px') },
  counterValue: { '@media (max-width: 760px)': { fontSize: '24px' }, display: 'block', fontSize: '32px', fontWeight: 700, color: 'var(--blue-950)', lineHeight: 1.1 },
  counterLabel: { '@media (max-width: 760px)': { fontSize: '12px' }, display: 'block', color: 'var(--ink-muted)', fontSize: '14px', ...shorthands.margin('4px', '0', '0') },
  tools: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', ...shorthands.gap('12px'), ...shorthands.margin('0', '0', '16px') },
  toolSearch: { flexGrow: 1, maxWidth: '420px', '@media (max-width: 640px)': { maxWidth: 'none', flexBasis: '100%' } },
  updated: { color: 'var(--ink-muted)', fontSize: '13px' },
  tableWrap: { backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('14px'), overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '15px' },
  th: {
    textAlign: 'left', fontSize: '13px', fontWeight: 600, color: 'var(--ink-muted)', backgroundColor: 'var(--surface-paper)',
    ...shorthands.padding('10px', '12px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'),
  },
  td: { ...shorthands.padding('6px', '12px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'), verticalAlign: 'middle', color: 'var(--ink-strong)' },
  wide: { '@media (max-width: 760px)': { display: 'none' } },
  narrowOnly: { display: 'none', '@media (max-width: 760px)': { display: 'block' } },
  group: { backgroundColor: 'var(--surface-paper)' },
  groupLink: { color: 'var(--blue-950)', fontWeight: 700, minHeight: '40px', display: 'inline-flex', alignItems: 'center', overflowWrap: 'anywhere' },
  pill: { display: 'inline-block', ...shorthands.padding('2px', '8px'), ...shorthands.borderRadius('6px'), fontSize: '14px', whiteSpace: 'nowrap' },
  pillOn: { backgroundColor: 'var(--leaf-50)', color: 'var(--leaf-700)', fontWeight: 600 },
  cellFlex: { display: 'flex', alignItems: 'center', ...shorthands.gap('6px') },
  empty: { ...shorthands.padding('24px'), color: 'var(--ink-muted)', textAlign: 'center' },
  scan: {
    width: '100%', minHeight: '72px', ...shorthands.border('none'), ...shorthands.borderRadius('16px'), backgroundColor: '#f7e600',
    color: 'var(--blue-950)', fontSize: '21px', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
    ...shorthands.gap('12px'), ...shorthands.margin('0', '0', '20px'),
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '3px' },
    '@media (min-width: 761px)': { width: 'auto', minHeight: '56px', fontSize: '17px', ...shorthands.padding('0', '28px') },
  },
  scanNext: { ...shorthands.margin('16px', '0', '0') },
  belowCol: { display: 'flex', flexDirection: 'column', alignItems: 'center', ...shorthands.gap('4px'), ...shorthands.margin('20px', '0', '0') },
  offline: { backgroundColor: '#a4262c', color: '#ffffff' },
  online: { backgroundColor: 'var(--leaf-50)', color: 'var(--leaf-700)' },
  banner: {
    maxWidth: '1200px', boxSizing: 'border-box', ...shorthands.margin('0', 'auto'), ...shorthands.padding('10px', '32px'), fontSize: '15px',
    '@media (max-width: 640px)': { ...shorthands.padding('10px', '16px') },
  },
  bannerTitle: { display: 'block', fontWeight: 700 },
  camera: { ...shorthands.margin('0', '0', '20px') },
  alert: {
    ...shorthands.margin('0', '0', '16px'), ...shorthands.padding('12px', '16px'), ...shorthands.borderRadius('10px'),
    backgroundColor: '#fdecea', color: '#8a1c12', fontSize: '15px',
  },
});

function Switch({ on, label, onChange, busy, locked }) {
  const styles = useStyles();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-busy={busy || undefined}
      aria-disabled={locked || undefined}
      className={mergeClasses(styles.switch, on && styles.switchOn, busy && styles.switchBusy, locked && styles.switchLocked)}
      // Not disabled while saving or offline: a disabled button would drop the keyboard focus.
      onClick={() => { if (!busy && !locked) onChange(!on); }}
    />
  );
}

export default function CheckinDeskPage() {
  useNoIndex();
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const k = (key, values) => t(`checkin2027.${key}`, values);
  const location = useLocation();
  const navigate = useNavigate();
  const number = (new URLSearchParams(location.search).get('r') || '').trim().toUpperCase();
  const here = `${location.pathname}${location.search}`;
  const lang = i18n.language?.startsWith('fr') ? 'fr' : 'en';

  const [access, setAccess] = useState({ state: 'loading' });
  const [people, setPeople] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [busy, setBusy] = useState({});
  const [query, setQuery] = useState('');
  const [everyone, setEveryone] = useState(null);
  const [tab, setTab] = useState('desk');
  const [kept, setKept] = useState(new Set());
  const [updatedAt, setUpdatedAt] = useState(null);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
  const [backOnline, setBackOnline] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [camera, setCamera] = useState(null);
  const scanRef = useRef(null);

  // Installable as its own app while this page is open (manifest, icon, offline cache).
  useEffect(() => {
    const restore = applyCheckinAppTags();
    registerCheckinWorker();
    return restore;
  }, []);

  useEffect(() => { checkAccess().then(setAccess); }, []);

  // Each load has a number: an answer for an earlier screen (or an older refresh) is dropped.
  const loadSeq = useRef(0);
  // Switches changed on this phone: kept over a refresh that started before they were saved.
  const local = useRef(new Map());
  const withLocal = (rows, startedAt) => rows.map((p) => {
    const mine = local.current.get(p.id);
    return mine && (mine.savedAt === null || mine.savedAt > startedAt) ? { ...p, ...mine.fields } : p;
  });

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    if (number && !REGISTRATION_NUMBER_RE.test(number)) { setPeople([]); setLoadError(false); return; }
    const startedAt = Date.now();
    try {
      const rows = await fetchAttendees(number);
      if (seq !== loadSeq.current) return;
      setPeople(withLocal(rows, startedAt));
      setLoadError(false);
      setUpdatedAt(new Date().toISOString());
    } catch (error) {
      if (seq !== loadSeq.current) return;
      if (error.status === 401 || error.status === 403) setAccess(await checkAccess());
      else setLoadError(true);
    }
  }, [number]);

  useEffect(() => {
    if (access.state !== 'ready') return undefined;
    setPeople(null);
    setQuery('');
    setKept(new Set());
    load();
    const timer = window.setInterval(() => { if (navigator.onLine !== false) load(); }, REFRESH_MS);
    return () => { window.clearInterval(timer); loadSeq.current += 1; };
  }, [access.state, load, number]);

  useEffect(() => {
    let timer;
    const goOffline = () => { setOnline(false); setBackOnline(false); };
    const goOnline = () => {
      setOnline(true);
      setBackOnline(true);
      timer = window.setTimeout(() => setBackOnline(false), BACK_ONLINE_MS);
      if (access.state === 'ready') load();
    };
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => { window.removeEventListener('offline', goOffline); window.removeEventListener('online', goOnline); window.clearTimeout(timer); };
  }, [access.state, load]);

  const found = useCallback((scanned) => { setScanning(false); setCamera(null); navigate(`${CHECKIN_PATH}?r=${scanned}`); }, [navigate]);
  const failed = useCallback((kind) => { setScanning(false); setCamera(kind); }, []);
  const closeScan = useCallback(() => { setScanning(false); window.setTimeout(() => scanRef.current?.focus(), 0); }, []);
  const searchInstead = useCallback(() => {
    setScanning(false);
    window.setTimeout(() => document.getElementById(number ? 'checkin-search' : 'arrivals-search')?.focus(), 0);
  }, [number]);

  const update = async (person, patch) => {
    if (!online) return;
    const replace = (row) => (rows) => (rows ? rows.map((p) => (p.id === person.id ? row(p) : p)) : rows);
    setBusy((b) => ({ ...b, [person.id]: true }));
    setSaveError(false);
    setKept((ids) => new Set(ids).add(person.id));
    local.current.set(person.id, { fields: patch, savedAt: null });
    setPeople(replace((p) => ({ ...p, ...patch })));
    try {
      const saved = await saveAttendee(person.id, patch);
      local.current.set(person.id, { fields: saved, savedAt: Date.now() });
      setPeople(replace(() => saved));
    } catch (error) {
      local.current.delete(person.id);
      setPeople(replace(() => person));
      if (error.status === 401 || error.status === 403) setAccess(await checkAccess());
      else setSaveError(true);
    } finally {
      setBusy((b) => ({ ...b, [person.id]: false }));
    }
  };

  // The phone screen searches everyone; the list is loaded on first use (again after a failure).
  const everyoneLoading = useRef(false);
  const loadEveryone = () => {
    if (everyone || everyoneLoading.current) return;
    everyoneLoading.current = true;
    fetchAttendees('').then(setEveryone).catch(() => {}).finally(() => { everyoneLoading.current = false; });
  };

  const typeName = (p) => t(`registration2027.types.${p.type}.name`, { defaultValue: p.type || '' });
  const dietText = (p) => [p.dietary && p.dietary !== 'none' ? t(`registration2027.dietary.${p.dietary}`, { defaultValue: p.dietary }) : '', p.dietaryNote]
    .filter(Boolean).join(' · ');
  const time = (iso) => conferenceTime(iso, lang);
  const daysOf = (p) => (Array.isArray(p.days) ? p.days : String(p.days || '').split(/[,;\s]+/)).filter(Boolean);
  const passText = (p) => (p.pass === 'day'
    ? [t('registration2027.tickets.day'), daysOf(p).map((d) => formatDayShort(d, lang)).join(', ')].filter(Boolean).join(' · ')
    : '');

  const bar = (
    <div className={styles.bar}>
      <div className={styles.barInner}>
        <span className={styles.badge} aria-hidden="true">N</span>
        <p className={styles.barTitle}>{k('title')}</p>
        {access.email && (
          <span className={styles.barMeta}>
            <span>{k('signedInAs', { email: access.email })}</span>
            <a className={styles.barLink} href={logoutUrl(here)}>{k('signOut')}</a>
          </span>
        )}
      </div>
    </div>
  );

  const message = (title, text, actions) => (
    <div className={mergeClasses(styles.wrap, styles.narrow)}>
      <div className={styles.panel} role="status">
        <h1 className={styles.panelTitle}>{title}</h1>
        {text && <p className={styles.panelText}>{text}</p>}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );

  const scanButton = (label, extra) => (
    <button type="button" ref={scanRef} className={mergeClasses(styles.scan, extra)} onClick={() => { setCamera(null); setScanning(true); }}>
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3" /><rect x="8" y="8" width="8" height="8" rx="1" />
      </svg>
      {label}
    </button>
  );
  const cameraNotice = camera && (
    <div className={mergeClasses(styles.panel, styles.camera)} role="alert">
      <h2 className={styles.panelTitle}>{k(camera === 'blocked' ? 'cameraBlockedTitle' : 'cameraMissingTitle')}</h2>
      <p className={styles.panelText} style={{ marginBottom: 0 }}>{k(camera === 'blocked' ? 'cameraBlockedText' : 'cameraMissingText')}</p>
    </div>
  );

  let body;
  if (access.state === 'loading' || (access.state === 'ready' && people === null && !loadError)) {
    body = message(k('loading'));
  } else if (access.state === 'signin') {
    body = message(k('signInTitle'), k('signInText'), <Button href={loginUrl(here)}>{k('signIn')}</Button>);
  } else if (access.state === 'denied') {
    body = message(k('deniedTitle'), k('deniedText', { email: access.email }), <Button variant="secondary" href={logoutUrl(loginUrl(here))}>{k('signInOther')}</Button>);
  } else if (access.state === 'error' || loadError) {
    body = message(k('error'), null, <Button onClick={() => { setLoadError(false); if (access.state === 'ready') { setPeople(null); load(); } else checkAccess().then(setAccess); }}>{k('retry')}</Button>);
  } else if (number) {
    body = registration();
  } else {
    body = arrivals();
  }

  // Plain render functions (not components), so the search field keeps focus while typing.
  function searchBox(id, list, onPick) {
    const found = query.trim().length >= 2 && list ? groupByRegistration(list.filter((p) => matches(p, query))).slice(0, 8) : [];
    return (
      <>
        <label htmlFor={id} className="visually-hidden">{k('searchLabel')}</label>
        <input
          id={id}
          className={styles.input}
          type="search"
          value={query}
          placeholder={k('searchLabel')}
          autoComplete="off"
          onFocus={onPick ? loadEveryone : undefined}
          onChange={(e) => { setQuery(e.target.value); setKept(new Set()); }}
        />
        {onPick && query.trim().length >= 2 && list && (
          found.length ? (
            <ul className={styles.results}>
              {found.map((g) => (
                <li key={g.number}>
                  <Link className={styles.result} to={`${CHECKIN_PATH}?r=${g.number}`}>
                    <span>{g.people[0].fullName}</span>
                    <span className={styles.resultMeta}>{g.number}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className={styles.regSub} role="status">{k('noMatch', { q: query.trim() })}</p>
        )}
      </>
    );
  }

  function registration() {
    if (!people.length) {
      return (
        <div className={mergeClasses(styles.wrap, styles.narrow)}>
          <div className={styles.panel}>
            <h1 className={styles.panelTitle}>{k('notFoundTitle')}</h1>
            <p className={styles.panelText}>{k('notFoundText')}</p>
            {searchBox('checkin-search', everyone, true)}
          </div>
        </div>
      );
    }
    const first = people[0];
    const arrived = people.filter((p) => p.checkedIn).length;
    const itemsHolder = people.find((p) => p.itemsToHandOut);
    const allDone = arrived === people.length && (!itemsHolder || itemsHolder.itemsGiven);
    const notes = people.flatMap((p) => [p.dietaryNote, p.accessibility].filter(Boolean).map((note) => ({ id: `${p.id}-${note}`, text: k('note', { name: p.firstName, note }) })));
    return (
      <div className={mergeClasses(styles.wrap, styles.narrow)}>
        {saveError && <p className={styles.alert} role="alert">{k('notSaved')}</p>}
        {cameraNotice}
        <div className={styles.card}>
          <div className={styles.regHead}>
            <h1 className={styles.regNumber}>{first.orderNumber}</h1>
            <p className={styles.regSub}>{allDone ? k('allDone') : `${first.fullName} · ${k('paid')}`}</p>
          </div>
          <h2 className={styles.section}>{k('people', { here: arrived, count: people.length })}</h2>
          {people.map((p) => (
            <div key={p.id} className={styles.row}>
              <div>
                <p className={styles.rowName}>{p.fullName}</p>
                <p className={styles.rowSub}>
                  {p.checkedIn
                    ? k('checkedInAt', { time: time(p.checkedInAt) })
                    : [typeName(p), passText(p), p.badgeName && p.badgeName !== p.firstName ? k('badge', { name: p.badgeName }) : '', dietText(p)].filter(Boolean).join(' · ')}
                </p>
              </div>
              <Switch locked={!online} on={Boolean(p.checkedIn)} busy={busy[p.id]} label={k('switchLabel', { name: p.fullName })} onChange={(on) => update(p, { checkedIn: on })} />
            </div>
          ))}
          {itemsHolder && (
            <>
              <h2 className={styles.section}>{k('itemsTitle')}</h2>
              <div className={styles.row}>
                <div>
                  <p className={styles.rowName}>{itemsHolder.itemsToHandOut}</p>
                  <p className={styles.rowSub}>{itemsHolder.itemsGiven ? k('itemsGivenAt', { time: time(itemsHolder.itemsGivenAt) }) : k('itemsPaid')}</p>
                </div>
                <Switch locked={!online} on={Boolean(itemsHolder.itemsGiven)} busy={busy[itemsHolder.id]} label={k('itemsGiven')} onChange={(on) => update(itemsHolder, { itemsGiven: on })} />
              </div>
            </>
          )}
          {notes.map((n) => <p key={n.id} className={styles.note}>{n.text}</p>)}
          <h2 className={styles.section}>{k('searchTitle')}</h2>
          <div className={styles.search}>{searchBox('checkin-search', everyone, true)}</div>
        </div>
        <div className={styles.belowCol}>
          {scanButton(k('scanNext'), styles.scanNext)}
          <Button variant="secondary" onClick={() => navigate(CHECKIN_PATH)}>{k('allArrivals')}</Button>
        </div>
      </div>
    );
  }

  function arrivals() {
    const arrived = people.filter((p) => p.checkedIn).length;
    const itemsLeft = people.filter((p) => p.itemsToHandOut && !p.itemsGiven).length;
    const filters = {
      desk: () => true,
      notArrived: (p) => !p.checkedIn,
      arrived: (p) => p.checkedIn,
      itemsNotGiven: (p) => p.itemsToHandOut && !p.itemsGiven,
    };
    const byNumber = groupByRegistration(people).reduce((m, g) => ({ ...m, [g.number]: g.people }), {});
    // A search keeps the whole family (the items sit on the first person); a row just switched
    // stays until the filter or search changes, so the keyboard focus isn't lost.
    const matchedNumbers = new Set(people.filter((p) => matches(p, query)).map((p) => p.orderNumber));
    const shown = people.filter((p) => (filters[tab](p) || kept.has(p.id)) && matchedNumbers.has(p.orderNumber));
    const groups = groupByRegistration(shown);
    return (
      <div className={styles.wrap}>
        <h1 className={styles.h1}>{k('title')}</h1>
        <p className={styles.lead}>{k('intro')}</p>
        {scanButton(k('scan'))}
        {cameraNotice}
        <div className={styles.tabs} role="group" aria-label={k('showLabel')}>
          {Object.keys(filters).map((key) => (
            <button key={key} type="button" aria-pressed={tab === key} className={mergeClasses(styles.tab, tab === key && styles.tabOn)} onClick={() => { setTab(key); setKept(new Set()); }}>
              {k(`tabs.${key}`)}
            </button>
          ))}
        </div>
        <div className={styles.counters}>
          <div className={styles.counter}><span className={styles.counterValue}>{arrived}</span><span className={styles.counterLabel}>{k('counters.arrived')}</span></div>
          <div className={styles.counter}><span className={styles.counterValue}>{people.length - arrived}</span><span className={styles.counterLabel}>{k('counters.notArrived')}</span></div>
          <div className={styles.counter}><span className={styles.counterValue}>{itemsLeft}</span><span className={styles.counterLabel}>{k('counters.items')}</span></div>
        </div>
        {saveError && <p className={styles.alert} role="alert">{k('notSaved')}</p>}
        <div className={styles.tools}>
          <div className={styles.toolSearch}>{searchBox('arrivals-search', people, false)}</div>
          {updatedAt && <span className={styles.updated} aria-live="polite">{k('updated', { time: time(updatedAt) })}</span>}
        </div>
        <div className={styles.tableWrap} role="region" aria-label={k(`tabs.${tab}`)} tabIndex={-1}>
          {groups.length ? (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th} scope="col">{k('columns.name')}</th>
                  <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.badge')}</th>
                  <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.type')}</th>
                  <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.parish')}</th>
                  <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.diet')}</th>
                  <th className={styles.th} scope="col">{k('columns.checkedIn')}</th>
                  <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.items')}</th>
                  <th className={styles.th} scope="col">{k('columns.itemsGiven')}</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => {
                  const all = byNumber[g.number] || g.people;
                  return (
                    <React.Fragment key={g.number}>
                      <tr className={styles.group}>
                        <td className={styles.td} colSpan={8}>
                          <Link className={styles.groupLink} to={`${CHECKIN_PATH}?r=${g.number}`}>
                            {`${g.number} · ${all[0].fullName} · ${k('groupHere', { here: all.filter((p) => p.checkedIn).length, count: all.length })}`}
                          </Link>
                        </td>
                      </tr>
                      {g.people.map((p) => (
                        <tr key={p.id}>
                          <td className={styles.td}>
                            {p.fullName}
                            <span className={mergeClasses(styles.rowSub, styles.narrowOnly)}>{[typeName(p), passText(p), dietText(p), p.itemsToHandOut].filter(Boolean).join(' · ')}</span>
                          </td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{p.badgeName}</td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{[typeName(p), passText(p)].filter(Boolean).join(' · ')}</td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{p.parish}</td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{dietText(p)}</td>
                          <td className={styles.td}>
                            <span className={styles.cellFlex}>
                              <Switch locked={!online} on={Boolean(p.checkedIn)} busy={busy[p.id]} label={k('switchLabel', { name: p.fullName })} onChange={(on) => update(p, { checkedIn: on })} />
                              {p.checkedIn && <span className={mergeClasses(styles.pill, styles.pillOn)}>{time(p.checkedInAt)}</span>}
                            </span>
                          </td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{p.itemsToHandOut}</td>
                          <td className={styles.td}>
                            {p.itemsToHandOut && (
                              <Switch locked={!online} on={Boolean(p.itemsGiven)} busy={busy[p.id]} label={k('itemsGivenFor', { name: p.fullName })} onChange={(on) => update(p, { itemsGiven: on })} />
                            )}
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          ) : <p className={styles.empty}>{k('empty')}</p>}
        </div>
      </div>
    );
  }

  return (
    <>
      {bar}
      {!online && (
        <div className={styles.offline} role="alert">
          <p className={mergeClasses(styles.banner)} style={{ margin: '0 auto' }}>
            <span className={styles.bannerTitle}>{k('offlineTitle')}</span>
            {k('offlineText')}
          </p>
        </div>
      )}
      {online && backOnline && (
        <div className={styles.online} role="status">
          <p className={styles.banner} style={{ margin: '0 auto', fontWeight: 600 }}>{`✓ ${k('backOnline')}`}</p>
        </div>
      )}
      {body}
      {scanning && <CheckinScanner onFound={found} onFail={failed} onClose={closeScan} onSearch={searchInstead} />}
    </>
  );
}
