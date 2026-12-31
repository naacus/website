import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { makeStyles, shorthands } from '@fluentui/react-components';
import Weave from '../components/ui/Weave';
import { formatSessionMoment } from '../components/registration/RegistrationExtras';
import { localTime } from '../utils/localTime';
import { updateLanguageProperty } from '../services/googleAnalyticsService';
import {
  WORSHIP_PATH, fetchWorship, findMass, neighbours, readCachedWorship, saveCachedWorship,
} from '../data/worship2027';

// The digital worship aid (/2027/worship): the Masses, then each Mass, then one page per part
// of the Mass. Opened from the QR code on the screen or the badge; no site header or footer.

const REFRESH_MS = 5 * 60 * 1000;
const focusRing = { outline: '3px solid var(--sun-300)', outlineOffset: '2px' };
const linkFocus = { outline: '3px solid var(--blue-500)', outlineOffset: '2px' };

const useStyles = makeStyles({
  page: { minHeight: '100vh', backgroundColor: 'var(--surface-paper, #FAF7EF)', color: 'var(--ink-strong, #041A47)' },
  top: { position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'var(--blue-950, #041A47)', color: '#fff', ...shorthands.padding('14px', '16px', '12px') },
  bar: { maxWidth: '680px', ...shorthands.margin(0, 'auto'), display: 'flex', alignItems: 'center', ...shorthands.gap('12px') },
  logo: { width: '34px', height: '42px', objectFit: 'contain', backgroundColor: '#fff', ...shorthands.borderRadius('6px'), flexShrink: 0 },
  titles: { flex: 1, minWidth: 0 },
  brand: { display: 'block', fontSize: '13px', color: '#E3ECFA' },
  barTitle: { display: 'block', fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '19px', lineHeight: 1.2, color: '#fff' },
  lang: {
    minHeight: '44px', minWidth: '44px', ...shorthands.padding('0', '14px'), ...shorthands.borderRadius('999px'),
    ...shorthands.border('2px', 'solid', '#fff'), backgroundColor: 'transparent', color: '#fff',
    fontWeight: 700, fontSize: '14px', cursor: 'pointer', ':focus-visible': focusRing,
  },
  main: { maxWidth: '680px', ...shorthands.margin(0, 'auto'), ...shorthands.padding('18px', '16px', '32px') },
  when: { ...shorthands.margin(0), fontSize: '14px', fontWeight: 700, color: 'var(--blue-700, #0047B9)', letterSpacing: '.02em' },
  h1: { ...shorthands.margin('4px', 0, '6px'), fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '28px', lineHeight: 1.15, color: 'var(--ink-strong, #041A47)' },
  h2: { ...shorthands.margin('2px', 0, '14px'), fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '26px', lineHeight: 1.2, color: 'var(--ink-strong, #041A47)' },
  meta: { ...shorthands.margin(0, 0, '18px'), fontSize: '15px', color: 'var(--ink-muted, #5B6078)' },
  list: { listStyleType: 'none', ...shorthands.margin(0), ...shorthands.padding(0), display: 'grid', ...shorthands.gap('8px') },
  card: {
    display: 'flex', alignItems: 'center', ...shorthands.gap('12px'), minHeight: '56px', ...shorthands.padding('14px', '16px'),
    backgroundColor: '#fff', ...shorthands.borderRadius('14px'), boxShadow: 'inset 0 0 0 1.5px var(--line-warm, #E5DFCC)',
    color: 'inherit', textDecorationLine: 'none', ':focus-visible': linkFocus,
    ':hover': { boxShadow: 'inset 0 0 0 2px var(--blue-700, #0047B9)' },
  },
  cardText: { flex: 1, minWidth: 0 },
  cardTitle: { display: 'block', fontSize: '17px', fontWeight: 700, lineHeight: 1.3 },
  cardMeta: { display: 'block', fontSize: '14px', marginTop: '2px', color: 'var(--ink-muted, #5B6078)' },
  chevron: { fontSize: '22px', lineHeight: 1, color: 'var(--blue-700, #0047B9)' },
  tip: { marginTop: '18px', fontSize: '14px', lineHeight: 1.5, color: 'var(--ink-muted, #5B6078)' },
  parts: { listStyleType: 'none', ...shorthands.margin(0), ...shorthands.padding(0) },
  part: { ...shorthands.padding('14px', 0), borderBottom: '1px solid var(--line-warm, #E5DFCC)', ':last-child': { borderBottom: 'none' } },
  partName: { display: 'block', fontSize: '12px', fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--blue-700, #0047B9)' },
  partRef: { display: 'block', marginTop: '3px', fontSize: '18px', fontWeight: 700, lineHeight: 1.35 },
  partText: { ...shorthands.margin('6px', 0, 0), fontSize: '17px', lineHeight: 1.5, whiteSpace: 'pre-line' },
  partSmall: { ...shorthands.margin('6px', 0, 0), fontSize: '14px', lineHeight: 1.45, color: 'var(--ink-muted, #5B6078)' },
  hymnal: {
    display: 'inline-block', marginTop: '6px', ...shorthands.padding('2px', '10px'), ...shorthands.borderRadius('999px'),
    backgroundColor: 'var(--sun-300, #FFF687)', fontSize: '14px', fontWeight: 700,
  },
  pager: { marginTop: '22px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', ...shorthands.gap('10px'), '& > :last-child': { marginLeft: 'auto' } },
  pagerLink: {
    display: 'inline-flex', alignItems: 'center', minHeight: '44px', ...shorthands.padding('0', '16px'), ...shorthands.borderRadius('999px'),
    backgroundColor: 'var(--blue-950, #041A47)', color: '#fff', fontWeight: 700, fontSize: '15px', textDecorationLine: 'none', ':focus-visible': linkFocus,
  },
  back: { color: 'var(--blue-700, #0047B9)', fontWeight: 700, fontSize: '15px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', ':focus-visible': linkFocus },
  note: {
    ...shorthands.margin('0', '0', '14px'), ...shorthands.padding('12px', '14px'), ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--sun-50, #FFFBE0)', fontSize: '14px', lineHeight: 1.45,
  },
  retry: { marginLeft: '8px', minHeight: '36px', fontWeight: 700, cursor: 'pointer' },
  empty: { fontSize: '16px', lineHeight: 1.5, color: 'var(--ink-muted, #5B6078)' },
});

const text = (value, language) => (value && (value[language] || value.en)) || '';

export default function WorshipAidPage() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const { massId, section } = useParams();
  const language = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';
  const [masses, setMasses] = useState(() => readCachedWorship()?.masses || null);
  const [failed, setFailed] = useState(false);
  const [savedAt, setSavedAt] = useState(() => readCachedWorship()?.at || null);

  const load = useCallback(() => {
    fetchWorship()
      .then((list) => { setMasses(list); setFailed(false); setSavedAt(null); saveCachedWorship(list); })
      .catch(() => { setFailed(true); setSavedAt(readCachedWorship()?.at || null); });
  }, []);
  // Corrections the liturgy team publishes reach phones left open: every 5 minutes.
  useEffect(() => {
    load();
    const refresh = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(refresh);
  }, [load]);

  const switchLanguage = () => {
    const next = language === 'fr' ? 'en' : 'fr';
    i18n.changeLanguage(next);
    updateLanguageProperty(next);
  };

  const mass = massId ? findMass(masses, massId) : null;
  const current = mass && section ? mass.sections.find((s) => s.key === section) : null;
  const sectionName = (key) => t(`worship2027.sections.${key}`);
  const when = (m) => formatSessionMoment(m.day, m.start, language);
  const barTitle = mass ? text(mass.title, language) : t('today2027.brand');

  const offline = failed && (
    <p className={styles.note} role="status">
      {masses && savedAt ? t('worship2027.offline', { time: localTime(new Date(savedAt), language) }) : t('worship2027.error')}
      <button type="button" className={styles.retry} onClick={load}>{t('worship2027.retry')}</button>
    </p>
  );

  const peopleLine = (p) => t(p.kind === 'reading' || p.kind === 'prayer' ? 'worship2027.readBy' : 'worship2027.ledBy', { names: p.people });

  let body;
  if (!masses) {
    body = failed ? null : <p className={styles.empty} role="status">{t('worship2027.loading')}</p>;
  } else if (!massId) {
    body = (
      <>
        <h1 className={styles.h1}>{t('worship2027.title')}</h1>
        <p className={styles.meta}>{t('worship2027.intro')}</p>
        {masses.length ? (
          <ul className={styles.list}>
            {masses.map((m) => (
              <li key={m.id}>
                <Link className={styles.card} to={`${WORSHIP_PATH}/${m.id}`}>
                  <span className={styles.cardText}>
                    <span className={styles.cardTitle}>{text(m.title, language)}</span>
                    <span className={styles.cardMeta}>{when(m)}{m.room ? ` · ${m.room}` : ''}</span>
                  </span>
                  <span className={styles.chevron} aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className={styles.empty}>{t('worship2027.empty')}</p>}
      </>
    );
  } else if (!mass || (section && !current)) {
    body = (
      <>
        <p className={styles.empty}>{t('worship2027.notFound')}</p>
        <Link className={styles.back} to={WORSHIP_PATH}>{t('worship2027.allMasses')}</Link>
      </>
    );
  } else if (!current) {
    body = (
      <>
        <p className={styles.when}>{when(mass)}</p>
        <h1 className={styles.h1}>{text(mass.title, language)}</h1>
        <p className={styles.meta}>
          {[mass.speaker && t('worship2027.celebrant', { name: mass.speaker }), mass.room].filter(Boolean).join(' · ')}
        </p>
        <ul className={styles.list} aria-label={t('worship2027.parts')}>
          {mass.sections.map((s) => (
            <li key={s.key}>
              <Link className={styles.card} to={`${WORSHIP_PATH}/${mass.id}/${s.key}`}>
                <span className={styles.cardText}><span className={styles.cardTitle}>{sectionName(s.key)}</span></span>
                <span className={styles.chevron} aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className={styles.tip}>{t('worship2027.tip')}</p>
        <Link className={styles.back} to={WORSHIP_PATH}>{t('worship2027.allMasses')}</Link>
      </>
    );
  } else {
    const { previous, next } = neighbours(mass, current.key);
    body = (
      <>
        <p className={styles.when}>{text(mass.title, language)}</p>
        <h1 className={styles.h2}>{sectionName(current.key)}</h1>
        <ol className={styles.parts}>
          {current.parts.map((p) => (
            <li key={p.id} className={styles.part}>
              <span className={styles.partName}>{text(p.part, language)}</span>
              {p.reference && <span className={styles.partRef}>{text(p.reference, language)}</span>}
              {p.text && <p className={styles.partText}>{text(p.text, language)}</p>}
              {p.hymnal && <span className={styles.hymnal}>{t('worship2027.hymnal', { page: p.hymnal })}</span>}
              {p.kind === 'hymn' && !p.text && <p className={styles.partSmall}>{t('worship2027.wordsLater')}</p>}
              {p.people && <p className={styles.partSmall}>{peopleLine(p)}</p>}
            </li>
          ))}
        </ol>
        <nav className={styles.pager} aria-label={t('worship2027.parts')}>
          {previous
            ? <Link className={styles.pagerLink} to={`${WORSHIP_PATH}/${mass.id}/${previous}`}>‹ {sectionName(previous)}</Link>
            : <Link className={styles.back} to={`${WORSHIP_PATH}/${mass.id}`}>‹ {t('worship2027.backToMass')}</Link>}
          {next
            ? <Link className={styles.pagerLink} to={`${WORSHIP_PATH}/${mass.id}/${next}`}>{sectionName(next)} ›</Link>
            : <Link className={styles.back} to={`${WORSHIP_PATH}/${mass.id}`}>{t('worship2027.backToMass')}</Link>}
        </nav>
      </>
    );
  }

  return (
    <div className={styles.page} lang={language}>
      <header className={styles.top}>
        <div className={styles.bar}>
          <img className={styles.logo} src="/images/naacus-logo.jpg" alt="NAACUS" width="34" height="42" />
          <div className={styles.titles}>
            <span className={styles.brand}>{t('worship2027.brand')}</span>
            <span className={styles.barTitle}>{barTitle}</span>
          </div>
          <button type="button" className={styles.lang} onClick={switchLanguage} lang={language === 'fr' ? 'en' : 'fr'}
            aria-label={t('worship2027.switchLabel')}>
            {language === 'fr' ? 'EN' : 'FR'}
          </button>
        </div>
      </header>
      <Weave />
      <div className={styles.main}>
        {offline}
        {body}
      </div>
    </div>
  );
}

