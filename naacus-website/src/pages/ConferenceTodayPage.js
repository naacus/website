import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import Weave from '../components/ui/Weave';
import { formatDayTiny, formatEndTime, formatTime } from '../components/registration/RegistrationExtras';
import { localTime } from '../utils/localTime';
import { updateLanguageProperty } from '../services/googleAnalyticsService';
import {
  conferenceDays, fetchProgramme, openingDay, readCachedSessions, saveCachedSessions, sessionState, sessionsOn, venueDay,
} from '../data/today2027';

const REFRESH_MS = 5 * 60 * 1000;
const TICK_MS = 30 * 1000;
const focusRing = { outline: '3px solid var(--sun-300)', outlineOffset: '2px' };

const useStyles = makeStyles({
  page: { minHeight: '100vh', backgroundColor: 'var(--surface-paper, #FAF7EF)', color: 'var(--ink-strong, #041A47)' },
  top: {
    position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'var(--blue-950, #041A47)', color: '#fff',
    ...shorthands.padding('14px', '16px', '12px'),
  },
  bar: { maxWidth: '720px', ...shorthands.margin(0, 'auto'), display: 'flex', alignItems: 'center', ...shorthands.gap('12px') },
  logo: { width: '34px', height: '42px', objectFit: 'contain', backgroundColor: '#fff', ...shorthands.borderRadius('6px'), flexShrink: 0 },
  titles: { flex: 1, minWidth: 0 },
  h1: { margin: 0, color: '#fff', fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '22px', lineHeight: 1.15 },
  sub: { display: 'block', fontSize: '13px', color: '#E3ECFA', marginTop: '2px' },
  lang: {
    minHeight: '44px', minWidth: '44px', ...shorthands.padding('0', '14px'), ...shorthands.borderRadius('999px'),
    ...shorthands.border('2px', 'solid', '#fff'), backgroundColor: 'transparent', color: '#fff',
    fontWeight: 700, fontSize: '14px', cursor: 'pointer', ':focus-visible': focusRing,
  },
  tabs: {
    maxWidth: '720px', ...shorthands.margin('12px', 'auto', 0), display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(0, 1fr))',
    ...shorthands.gap('6px'), listStyleType: 'none', ...shorthands.padding(0),
  },
  tab: {
    width: '100%', minHeight: '44px', ...shorthands.borderRadius('10px'), ...shorthands.border('0'),
    backgroundColor: 'rgba(255,255,255,.1)', color: '#fff', fontWeight: 700, fontSize: '14px', cursor: 'pointer',
    ':focus-visible': focusRing,
  },
  tabOn: {
    backgroundColor: 'var(--sun-300, #FFF687)', color: 'var(--blue-950, #041A47)',
    '@media (forced-colors: active)': { backgroundColor: 'Highlight', color: 'HighlightText', forcedColorAdjust: 'none' },
  },
  main: { maxWidth: '720px', ...shorthands.margin(0, 'auto'), ...shorthands.padding('14px', '12px', '28px') },
  list: { listStyleType: 'none', ...shorthands.margin(0), ...shorthands.padding(0), display: 'grid', ...shorthands.gap('8px') },
  row: {
    backgroundColor: '#fff', ...shorthands.borderRadius('14px'), boxShadow: 'inset 0 0 0 1.5px var(--line-warm, #E5DFCC)',
    scrollMarginTop: '140px',
  },
  rowNow: {
    backgroundColor: 'var(--blue-950, #041A47)', color: '#fff', boxShadow: 'none',
    '@media (forced-colors: active)': { ...shorthands.outline('3px', 'solid', 'Highlight') },
  },
  // Past sessions: a quieter card, the text keeps its full contrast.
  rowPast: { backgroundColor: 'var(--surface-paper, #FAF7EF)', boxShadow: 'inset 0 0 0 1.5px #EEE8D6' },
  rowBtn: {
    width: '100%', display: 'grid', gridTemplateColumns: '74px minmax(0, 1fr) auto', alignItems: 'start', ...shorthands.gap('10px'),
    ...shorthands.padding('12px', '14px'), ...shorthands.border('0'), backgroundColor: 'transparent', color: 'inherit',
    textAlign: 'left', font: 'inherit', cursor: 'pointer', ...shorthands.borderRadius('14px'), ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  time: { fontSize: '14px', fontWeight: 700, paddingTop: '1px', whiteSpace: 'nowrap' },
  timeEnd: { display: 'block', fontSize: '12px', fontWeight: 500, marginTop: '2px', color: 'var(--ink-muted, #5B6078)' },
  title: { display: 'block', fontSize: '16px', fontWeight: 700, lineHeight: 1.3 },
  meta: { display: 'block', fontSize: '14px', marginTop: '2px', color: 'var(--ink-muted, #5B6078)' },
  metaNow: { color: '#E3ECFA' },
  tag: { display: 'inline-block', marginTop: '5px', fontSize: '12px', fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase' },
  tagAll: { color: 'var(--leaf-700, #2E7D32)' },
  tagGroup: { color: 'var(--blue-700, #0047B9)' },
  tagNow: { color: 'var(--sun-300, #FFF687)' },
  chevron: { fontSize: '18px', lineHeight: 1, paddingTop: '2px', color: 'var(--blue-700, #0047B9)' },
  chevronNow: { color: '#fff' },
  details: { ...shorthands.padding('0', '14px', '14px', '98px'), fontSize: '14px', lineHeight: 1.5, '@media (max-width: 360px)': { paddingLeft: '14px' } },
  dl: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: '10px', rowGap: '4px', ...shorthands.margin(0) },
  dt: { fontWeight: 700 },
  dd: { ...shorthands.margin(0) },
  note: {
    ...shorthands.margin('0', '0', '12px'), ...shorthands.padding('12px', '14px'), ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--sun-50, #FFFBE0)', fontSize: '14px', lineHeight: 1.45,
  },
  retry: { marginLeft: '8px', minHeight: '36px', fontWeight: 700, cursor: 'pointer' },
  empty: { fontSize: '15px', color: 'var(--ink-muted, #5B6078)' },
  foot: { marginTop: '20px', display: 'flex', flexWrap: 'wrap', ...shorthands.gap('10px', '18px'), fontSize: '15px' },
  link: { color: 'var(--blue-700, #0047B9)', fontWeight: 700, minHeight: '44px', display: 'inline-flex', alignItems: 'center' },
  small: { marginTop: '6px', fontSize: '13px', color: 'var(--ink-muted, #5B6078)' },
});

const text = (value, language) => (value && (value[language] || value.en)) || '';

export default function ConferenceTodayPage() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const language = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';
  const days = useMemo(() => conferenceDays(), []);
  const [now, setNow] = useState(() => Date.now());
  const [day, setDay] = useState(() => openingDay(days, Date.now()));
  const [sessions, setSessions] = useState(() => readCachedSessions()?.sessions || null);
  const [savedAt, setSavedAt] = useState(() => readCachedSessions()?.at || null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(null);
  const scrolled = useRef(false);

  const load = useCallback(() => {
    fetchProgramme()
      .then((list) => {
        setSessions(list);
        setFailed(false);
        setSavedAt(null);
        saveCachedSessions(list);
      })
      .catch(() => {
        setFailed(true);
        setSavedAt(readCachedSessions()?.at || null);
      });
  }, []);

  useEffect(() => {
    load();
    const refresh = window.setInterval(load, REFRESH_MS);
    const tick = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => { window.clearInterval(refresh); window.clearInterval(tick); };
  }, [load]);

  const today = venueDay(now);
  const isToday = day === today;
  const rows = useMemo(() => sessionsOn(sessions, day), [sessions, day]);

  // Once, on today's programme: bring what is on now (or next) into view.
  // After the app's own scroll to the top on a new page, hence the next frame.
  useEffect(() => {
    if (scrolled.current || !isToday || !rows.length) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const target = rows.find((s) => sessionState(s, Date.now(), rows) !== 'past');
      const el = target && document.getElementById(`session-${target.id}`);
      if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center' });
      scrolled.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isToday, rows]);

  const switchLanguage = () => {
    const next = language === 'fr' ? 'en' : 'fr';
    i18n.changeLanguage(next);
    updateLanguageProperty(next);
  };

  const groupTag = (session) => {
    const groups = session.openTo || ['everyone'];
    if (groups.includes('everyone')) return { label: t('today2027.everyone'), cls: styles.tagAll };
    return { label: groups.map((g) => t(`today2027.openTo.${g}`)).join(' · '), cls: styles.tagGroup };
  };

  const conferenceOn = days.includes(today);
  const heading = conferenceOn && isToday ? t('today2027.title') : t('today2027.titleProgramme');

  return (
    <div className={styles.page} lang={language}>
      <header className={styles.top}>
        <div className={styles.bar}>
          <img className={styles.logo} src="/images/naacus-logo.jpg" alt="NAACUS" width="34" height="42" />
          <div className={styles.titles}>
            <h1 className={styles.h1}>{heading}</h1>
            <span className={styles.sub}>{t('today2027.brand')}</span>
          </div>
          <button type="button" className={styles.lang} onClick={switchLanguage} lang={language === 'fr' ? 'en' : 'fr'}
            aria-label={t('today2027.switchLabel')}>
            {language === 'fr' ? 'EN' : 'FR'}
          </button>
        </div>
        <ul className={styles.tabs} aria-label={t('today2027.days')}>
          {days.map((d) => (
            <li key={d}>
              <button type="button" className={mergeClasses(styles.tab, d === day && styles.tabOn)}
                aria-pressed={d === day} onClick={() => { setDay(d); setOpen(null); }}>
                {formatDayTiny(d, language)}
              </button>
            </li>
          ))}
        </ul>
      </header>
      <Weave height={8} />

      <div className={styles.main}>
        {failed && (
          <p className={styles.note} role="status">
            {sessions && savedAt
              ? t('today2027.offline', { time: localTime(savedAt, language) })
              : t('today2027.error')}
            <button type="button" className={styles.retry} onClick={load}>{t('today2027.retry')}</button>
          </p>
        )}
        {!sessions && !failed && <p className={styles.empty} role="status">{t('today2027.loading')}</p>}
        {sessions && rows.length === 0 && <p className={styles.empty}>{t('today2027.empty')}</p>}

        {rows.length > 0 && (
          <ol className={styles.list} aria-label={formatDayTiny(day, language)}>
            {rows.map((s) => {
              const state = isToday ? sessionState(s, now, rows) : (day < today ? 'past' : 'next');
              const isNow = state === 'now';
              const expanded = open === s.id;
              const tag = groupTag(s);
              const where = [s.speaker, s.room].filter(Boolean).join(' · ');
              const desc = text(s.description, language);
              return (
                <li key={s.id} id={`session-${s.id}`}
                  className={mergeClasses(styles.row, isNow && styles.rowNow, state === 'past' && styles.rowPast)}
                  aria-current={isNow ? 'time' : undefined}>
                  <button type="button" className={styles.rowBtn} aria-expanded={expanded}
                    aria-controls={`session-${s.id}-details`} onClick={() => setOpen(expanded ? null : s.id)}>
                    <span className={styles.time}>
                      {formatTime(s.start, language, day)}
                      {s.end && <span className={mergeClasses(styles.timeEnd, isNow && styles.metaNow)}>{formatEndTime(s.start, s.end, language, day)}</span>}
                    </span>
                    <span>
                      <span className={styles.title}>{text(s.title, language)}</span>
                      {where && <span className={mergeClasses(styles.meta, isNow && styles.metaNow)}>{where}</span>}
                      <span className={mergeClasses(styles.tag, isNow ? styles.tagNow : tag.cls)}>
                        {tag.label}
                        {isNow && ` · ${s.end ? t('today2027.nowEnds', { time: formatEndTime(s.start, s.end, language, day) }) : t('today2027.now')}`}
                      </span>
                    </span>
                    <span aria-hidden="true" className={mergeClasses(styles.chevron, isNow && styles.chevronNow)}>{expanded ? '−' : '+'}</span>
                  </button>
                  {expanded && (
                    <div id={`session-${s.id}-details`} className={styles.details}>
                      {desc && <p style={{ margin: '0 0 8px' }}>{desc}</p>}
                      <dl className={styles.dl}>
                        {s.speaker && <><dt className={styles.dt}>{t('today2027.speaker')}</dt><dd className={styles.dd}>{s.speaker}</dd></>}
                        {s.room && <><dt className={styles.dt}>{t('today2027.room')}</dt><dd className={styles.dd}>{s.room}</dd></>}
                        <dt className={styles.dt}>{t('today2027.for')}</dt><dd className={styles.dd}>{tag.label}</dd>
                      </dl>
                      {s.signUp && <p style={{ margin: '8px 0 0' }}>{t('today2027.signUp')}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        <nav className={styles.foot} aria-label={t('today2027.more')}>
          <Link className={styles.link} to="/2027">{t('today2027.fullPage')}</Link>
          <Link className={styles.link} to="/2027#map">{t('today2027.map')}</Link>
        </nav>
        <p className={styles.small}>{t('today2027.updated')}</p>
      </div>
    </div>
  );
}
