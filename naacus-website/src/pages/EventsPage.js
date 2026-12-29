import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, Eyebrow } from '../components/ui';
import { convention2027, formatConventionDateRange, registrationLinkProps } from '../data/convention2027';
import { eventsData } from '../data/eventsData';
import { gatherings } from '../data/gatherings';
import { useAnalytics } from '../hooks/useAnalytics';
import { isModifiedClick } from '../utils/linkClicks';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';
import useRegistrationUrl from '../hooks/useRegistrationUrl';

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };
const textLink = {
  fontWeight: 600,
  color: 'var(--blue-700)',
  textDecoration: 'none',
  ...shorthands.padding('14px', '8px'),
  ':hover': { textDecoration: 'underline', textUnderlineOffset: '4px' },
};

const useStyles = makeStyles({
  wrap,
  hero: {
    backgroundColor: 'var(--surface-paper)',
    paddingTop: '64px',
    overflow: 'visible',
    zIndex: 1,
    '@media (max-width: 768px)': { paddingTop: '40px' },
  },
  heroText: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('16px') },
  crumbs: {
    fontSize: '13px',
    color: 'var(--ink-muted)',
    '& ol': { display: 'flex', listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), ...shorthands.gap('6px') },
    '& li + li::before': { content: '"/"', marginRight: '6px' },
    '& a': { color: 'var(--ink-muted)', textDecoration: 'none' },
  },
  h1: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2.5rem, 5.5vw, 4rem)', lineHeight: 1.04, color: 'var(--blue-950)' },
  lede: { ...shorthands.margin('0'), fontSize: '19px', lineHeight: 1.65, color: 'var(--ink-muted)', maxWidth: '680px' },
  featWrap: { ...wrap, marginTop: '44px', position: 'relative', top: '64px', '@media (max-width: 768px)': { top: '40px' } },
  feat: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,.9fr)',
    ...shorthands.borderRadius('28px'),
    overflow: 'hidden',
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    boxShadow: '0 32px 64px -28px rgba(4,26,71,.5)',
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr' },
  },
  featImg: { width: '100%', height: '100%', minHeight: '400px', objectFit: 'cover', display: 'block', '@media (max-width: 900px)': { minHeight: '240px', maxHeight: '300px' } },
  featBody: {
    ...shorthands.padding('48px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('16px'),
    justifyContent: 'center',
    '@media (max-width: 560px)': { ...shorthands.padding('28px', '24px') },
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: 'var(--sun-300)',
    color: 'var(--blue-950)',
    fontWeight: 700,
    fontSize: '12.5px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    ...shorthands.padding('6px', '12px'),
    ...shorthands.borderRadius('999px'),
  },
  featTitle: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2rem, 3.4vw, 2.5rem)', lineHeight: 1.08, color: '#ffffff' },
  featMeta: { ...shorthands.margin('0'), color: 'var(--blue-100)', fontSize: '17px' },
  featText: { ...shorthands.margin('0'), color: '#c9d4ea', lineHeight: 1.65 },
  actions: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('12px'), marginTop: '8px', alignItems: 'center' },

  upcoming: { ...shorthands.padding('160px', '0', '88px'), '@media (max-width: 768px)': { ...shorthands.padding('104px', '0', '64px') } },
  upInner: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('28px') },
  upHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.gap('24px'), flexWrap: 'wrap' },
  h2: { ...serif, ...shorthands.margin('0'), fontSize: '40px', color: 'var(--blue-950)' },
  filters: { display: 'flex', ...shorthands.gap('8px'), flexWrap: 'wrap' },
  filter: {
    fontFamily: 'inherit',
    fontWeight: 600,
    fontSize: '14.5px',
    backgroundColor: '#ffffff',
    color: 'var(--ink-body)',
    ...shorthands.border('1px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('10px', '18px'),
    minHeight: '44px',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  filterOn: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.borderColor('var(--blue-950)') },
  list: { listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), display: 'flex', flexDirection: 'column', borderTop: '1px solid var(--line-warm)' },
  row: {
    display: 'grid',
    gridTemplateColumns: '120px minmax(0,1fr) 220px 160px',
    ...shorthands.gap('32px'),
    alignItems: 'center',
    ...shorthands.padding('26px', '0'),
    borderBottom: '1px solid var(--line-warm)',
    '@media (max-width: 900px)': { gridTemplateColumns: '88px minmax(0,1fr)', ...shorthands.gap('20px', '12px') },
  },
  date: { display: 'flex', flexDirection: 'column' },
  month: { fontSize: '13px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--leaf-700)' },
  day: { ...serif, fontSize: '44px', lineHeight: 1, color: 'var(--blue-950)' },
  dayIcon: { fontSize: '30px', lineHeight: 1.3, color: 'var(--blue-950)' },
  what: { display: 'flex', flexDirection: 'column', ...shorthands.gap('6px') },
  kind: { fontSize: '12.5px', fontWeight: 600, color: 'var(--blue-700)' },
  title: { ...serif, fontSize: '23px', color: 'var(--blue-950)' },
  where: {
    display: 'flex',
    ...shorthands.gap('8px'),
    alignItems: 'center',
    fontSize: '15px',
    color: 'var(--ink-muted)',
    '@media (max-width: 900px)': { gridColumn: '2' },
  },
  rowAction: { justifySelf: 'end', '@media (max-width: 900px)': { gridColumn: '2', justifySelf: 'start' } },
  empty: { ...shorthands.margin('0'), ...shorthands.padding('24px', '0'), color: 'var(--ink-muted)' },

  past: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  pastGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
    ...shorthands.gap('64px'),
    alignItems: 'center',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  stack: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px') },
  pastTitle: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2rem, 3.6vw, 2.75rem)', lineHeight: 1.08, color: 'var(--blue-950)' },
  body: { ...shorthands.margin('0'), fontSize: '17px', lineHeight: 1.7, color: 'var(--ink-muted)' },
  facts: { display: 'grid', gridTemplateColumns: '1fr 1fr', ...shorthands.gap('16px'), ...shorthands.margin('0'), '@media (max-width: 480px)': { gridTemplateColumns: '1fr' } },
  fact: { backgroundColor: '#ffffff', ...shorthands.borderRadius('20px'), ...shorthands.padding('24px'), ...shorthands.border('1px', 'solid', 'var(--line-warm)') },
  factLabel: { fontSize: '13px', color: 'var(--ink-muted)' },
  factValue: { ...serif, display: 'block', fontSize: '20px', color: 'var(--blue-950)', marginTop: '6px', marginLeft: 0 },
  textLink,

  chapter: { ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  chapterBox: {
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('40px', '44px'),
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) auto',
    ...shorthands.gap('32px'),
    alignItems: 'center',
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr', ...shorthands.padding('28px', '24px') },
  },
  chapterTitle: { ...serif, ...shorthands.margin('0'), fontSize: '30px', color: 'var(--blue-950)' },
  chapterText: { ...shorthands.margin('0'), color: 'var(--ink-muted)', lineHeight: 1.65, maxWidth: '700px' },
});

const PinIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
);
const toLocalDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value));
const isOnline = (event) => /zoom|teams|online|virtual/i.test(`${event.format || ''} ${event.location || ''}`);

export default function EventsPage() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackPageViewEvent, trackConventionCTA } = useAnalytics();
  const [filter, setFilter] = useState('all');
  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  const registrationUrl = useRegistrationUrl();

  useEffect(() => {
    trackPageViewEvent('EventsPage');
  }, [trackPageViewEvent]);

  const go = (path) => (event) => {
    if (isModifiedClick(event)) return;
    event.preventDefault();
    navigate(path);
  };

  // Dated events first, then the recurring gatherings anyone can join.
  const items = useMemo(() => {
    const dated = eventsData.upcomingEvents.map((event) => {
      const date = toLocalDate(event.startDate);
      const isConference = event.id === convention2027.id;
      return {
        key: event.id,
        month: date.toLocaleDateString(locale, { month: 'short' }).replace('.', ''),
        day: String(date.getDate()),
        kind: isConference ? t('hero.comingUp.conferenceKind') : t('hero.comingUp.eventKind'),
        title: isConference ? t('conference2027.title') : event.title,
        where: isConference ? t('conference2027.whereValue') : event.location,
        href: isConference ? convention2027.pagePath : '/contact',
        mode: isOnline(event) ? 'online' : 'inPerson',
      };
    });
    const recurring = gatherings.map((g) => ({
      key: g.id,
      month: t(`gatherings.frequency.${g.frequency}`),
      day: null,
      kind: `${t(`gatherings.mode.${g.mode}`)} · ${t(`gatherings.ministry.${g.ministryId}`)}`,
      title: t(`gatherings.items.${g.id}`),
      where: t(`gatherings.mode.${g.mode}`),
      href: `/ministries/${g.ministryId}`,
      mode: g.mode,
    }));
    return [...dated, ...recurring];
  }, [locale, t]);

  const modes = ['inPerson', 'online'].filter((mode) => items.some((item) => item.mode === mode));
  const shown = filter === 'all' ? items : items.filter((item) => item.mode === filter);

  return (
    <>
      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroText}>
          <nav className={styles.crumbs} aria-label={t('header.breadcrumb')}>
            <ol>
              <li><a href="/" onClick={go('/')}>{t('header.nav.home')}</a></li>
              <li aria-current="page">{t('header.nav.events')}</li>
            </ol>
          </nav>
          <h1 id="page-title" className={styles.h1}>{t('events.page.title')}</h1>
          <p className={styles.lede}>{t('events.page.lede')}</p>
        </div>
        <div className={styles.featWrap}>
          <article className={styles.feat} aria-labelledby="events-featured">
            <img className={styles.featImg} src={NAACUS_2025_PHOTOS.assemblyHall.src} srcSet={NAACUS_2025_PHOTOS.assemblyHall.srcSet} sizes="(max-width: 768px) 100vw, 50vw" alt={t(NAACUS_2025_PHOTOS.assemblyHall.altKey)} />
            <div className={styles.featBody}>
              <span className={styles.badge}>
                {t('events.page.featured')} · {registrationUrl ? t('conference2027.registrationOpen') : t('conference2027.eyebrow')}
              </span>
              <h2 id="events-featured" className={styles.featTitle}>{t('conference2027.title')}</h2>
              <p className={styles.featMeta}>
                {formatConventionDateRange(convention2027.startDate, convention2027.endDate, locale)} · {t('conference2027.whereValue')}
              </p>
              <p className={styles.featText}>{t('events.page.featuredText')}</p>
              <div className={styles.actions}>
                {registrationUrl ? (
                  <Button variant="sun" size="lg" href={registrationUrl} {...registrationLinkProps(registrationUrl)} onClick={() => trackConventionCTA('register', 'events')}>
                    {t('conference2027.registerNow')}
                  </Button>
                ) : (
                  <Button variant="sun" size="lg" href={convention2027.pagePath} onClick={(e) => { trackConventionCTA('details', 'events'); go(convention2027.pagePath)(e); }}>
                    {t('conference2027.detailsShort')}
                  </Button>
                )}
                {registrationUrl && (
                  <Button variant="outlineLight" size="lg" href={convention2027.pagePath} onClick={go(convention2027.pagePath)}>
                    {t('events.page.details')}
                  </Button>
                )}
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className={styles.upcoming} aria-labelledby="events-upcoming">
        <div className={styles.upInner}>
          <div className={styles.upHead}>
            <h2 id="events-upcoming" className={styles.h2}>{t('events.page.upcoming')}</h2>
            {modes.length > 1 && (
              <div className={styles.filters} role="group" aria-label={t('events.page.filterLabel')}>
                {['all', ...modes].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={filter === mode}
                    className={mergeClasses(styles.filter, filter === mode && styles.filterOn)}
                    onClick={() => setFilter(mode)}
                  >
                    {mode === 'all' ? t('events.page.all') : t(`gatherings.mode.${mode}`)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <ul className={styles.list}>
            {shown.map((item) => (
              <li key={item.key} className={styles.row}>
                <span className={styles.date}>
                  <span className={styles.month}>{item.month}</span>
                  {item.day ? <b className={styles.day}>{item.day}</b> : <b className={styles.dayIcon} aria-hidden="true">✝</b>}
                </span>
                <span className={styles.what}>
                  <span className={styles.kind}>{item.kind}</span>
                  <b className={styles.title}>{item.title}</b>
                </span>
                <span className={styles.where}><PinIcon />{item.where}</span>
                <span className={styles.rowAction}>
                  <Button variant="secondary" size="lg" href={item.href} onClick={go(item.href)} aria-label={`${t('events.page.viewDetails')}: ${item.title}`}>
                    {t('events.page.viewDetails')}
                  </Button>
                </span>
              </li>
            ))}
            {shown.length === 0 && <li className={styles.empty}>{t('events.page.none')}</li>}
          </ul>
        </div>
      </section>

      <section className={styles.past} aria-labelledby="events-past">
        <div className={styles.pastGrid}>
          <div className={styles.stack}>
            <Eyebrow as="span">{t('events.page.lookBack')}</Eyebrow>
            <h2 id="events-past" className={styles.pastTitle}>{t('events.page.pastTitle')}</h2>
            <p className={styles.body}>{t('events.page.pastText')}</p>
            <div className={styles.actions}>
              <Button size="lg" href="/2025" onClick={go('/2025')}>{t('events.page.relive')}</Button>
              <a className={styles.textLink} href="/2025#gallery" onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); navigate('/2025#gallery'); }}>
                {t('events.page.gallery')}
              </a>
            </div>
          </div>
          <dl className={styles.facts}>
            {['theme', 'goal', 'where', 'host'].map((key) => (
              <div key={key} className={styles.fact}>
                <dt className={styles.factLabel}>{t(`events.page.facts.${key}.label`)}</dt>
                <dd className={styles.factValue}>{t(`events.page.facts.${key}.value`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={styles.chapter} aria-labelledby="events-chapter">
        <div className={styles.wrap}>
          <div className={styles.chapterBox}>
            <div className={styles.stack} style={{ gap: 8 }}>
              <h2 id="events-chapter" className={styles.chapterTitle}>{t('events.page.chapterTitle')}</h2>
              <p className={styles.chapterText}>{t('events.page.chapterText')}</p>
            </div>
            <div className={styles.actions} style={{ marginTop: 0 }}>
              <Button size="lg" href="/contact" onClick={go('/contact')}>{t('events.page.chapterCta')}</Button>
              <a className={styles.textLink} href="/volunteer" onClick={go('/volunteer')}>{t('events.page.chapterVolunteer')}</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
