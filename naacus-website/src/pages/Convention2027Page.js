import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { featureFlags } from '../config/featureFlags';
import {
  buildConventionIcs,
  buildConventionJsonLd,
  convention2027,
  getConventionPhase,
  getConventionRegistrationUrl,
  getConventionUpdatesMailto,
  getDaysUntilConvention,
} from '../data/convention2027';
import { useAnalytics } from '../hooks/useAnalytics';
import { Button, CtaBand, Eyebrow } from '../components/ui';
import { isModifiedClick } from '../utils/linkClicks';

const PAGE_URL = 'https://www.naacus.org/2027';
const JSON_LD_ID = 'convention-2027-jsonld';
const DAY_MS = 86400000;

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };

const useStyles = makeStyles({
  hero: { backgroundColor: 'var(--blue-950)', color: '#ffffff', position: 'relative', overflow: 'hidden' },
  rays: { position: 'absolute', right: '-120px', top: '-180px', width: '900px', height: '900px', opacity: 0.12, pointerEvents: 'none' },
  heroGrid: {
    ...wrap,
    position: 'relative',
    paddingTop: '88px',
    paddingBottom: '104px',
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,.75fr)',
    ...shorthands.gap('64px'),
    alignItems: 'end',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('40px'), paddingTop: '56px', paddingBottom: '64px' },
  },
  heroText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('22px') },
  crumbs: {
    fontSize: '13px',
    color: '#c9d4ea',
    '& ol': { display: 'flex', flexWrap: 'wrap', listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), ...shorthands.gap('6px') },
    '& li + li::before': { content: '"/"', marginRight: '6px' },
    '& a': { color: '#c9d4ea', textDecoration: 'none' },
    '& a:hover': { textDecoration: 'underline' },
  },
  h1: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2.75rem, 7vw, 5rem)', lineHeight: 1, color: '#ffffff' },
  lede: { ...shorthands.margin('0'), fontSize: '20px', lineHeight: 1.6, color: '#e6ecf8', maxWidth: '620px' },
  actions: { display: 'flex', ...shorthands.gap('12px'), flexWrap: 'wrap', marginTop: '6px' },
  facts: {
    ...shorthands.margin('0'),
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    ...shorthands.gap('1px'),
    backgroundColor: 'rgba(255,255,255,.18)',
    ...shorthands.borderRadius('22px'),
    overflow: 'hidden',
  },
  fact: { backgroundColor: '#0a2558', ...shorthands.padding('22px') },
  factLabel: { fontSize: '12px', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--leaf-400)', fontWeight: 600 },
  factValue: { ...serif, ...shorthands.margin('6px', '0', '0'), fontSize: '22px', color: '#ffffff' },
  factSun: { color: 'var(--sun-300)' },

  days: { ...shorthands.padding('104px', '0', '88px'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  stack: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('36px') },
  head: { display: 'flex', flexDirection: 'column', ...shorthands.gap('14px'), maxWidth: '720px' },
  h2: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2.25rem, 4vw, 3rem)', lineHeight: 1.08, color: 'var(--blue-950)' },
  dayGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
    ...shorthands.gap('20px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 960px)': { gridTemplateColumns: 'repeat(2,minmax(0,1fr))' },
    '@media (max-width: 480px)': { gridTemplateColumns: '1fr' },
  },
  day: {
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('26px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('10px'),
    backgroundColor: '#ffffff',
  },
  dayLast: { backgroundColor: '#fffbd1' },
  dayName: { fontSize: '13px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--leaf-700)' },
  dayDate: { ...serif, fontSize: '34px', color: 'var(--blue-950)', lineHeight: 1 },
  dayNote: { fontSize: '15px', lineHeight: 1.55, color: 'var(--ink-muted)' },
  note: { ...shorthands.margin('0'), fontSize: '14px', color: 'var(--ink-muted)' },

  reg: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  regGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,.85fr) minmax(0,1.15fr)',
    ...shorthands.gap('64px'),
    alignItems: 'center',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  regText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), alignItems: 'flex-start' },
  regTitle: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2rem, 3.6vw, 2.75rem)', lineHeight: 1.08, color: 'var(--blue-950)' },
  body: { ...shorthands.margin('0'), fontSize: '17px', lineHeight: 1.7, color: 'var(--ink-muted)' },
  table: { backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line-warm)'), ...shorthands.borderRadius('24px'), overflow: 'hidden' },
  tableHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    ...shorthands.padding('16px', '24px'),
    borderBottom: '1px solid var(--line-warm)',
    color: 'var(--blue-950)',
    fontWeight: 700,
  },
  pill: { fontSize: '12.5px', fontWeight: 600, color: '#6b5a00', backgroundColor: 'var(--sun-50)', ...shorthands.padding('4px', '10px'), ...shorthands.borderRadius('999px'), whiteSpace: 'nowrap' },
  rows: { listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0') },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    ...shorthands.gap('16px', '4px'),
    ...shorthands.padding('14px', '24px'),
    borderBottom: '1px solid #f0ece0',
    fontSize: '16px',
    color: 'var(--ink-body)',
    ':last-child': { borderBottom: 'none' },
  },
  rowSub: { color: 'var(--ink-muted)', fontSize: '14px' },
  rowValue: { color: 'var(--blue-950)', fontWeight: 700, whiteSpace: 'nowrap' },

  plan: { ...shorthands.padding('88px', '0', '104px'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  planStack: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('28px') },
  planTitle: { ...serif, ...shorthands.margin('0'), fontSize: '40px', color: 'var(--blue-950)' },
  planGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
    ...shorthands.gap('20px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr' },
  },
  planCard: {
    height: '100%',
    boxSizing: 'border-box',
    textDecoration: 'none',
    color: 'inherit',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('28px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('10px'),
  },
  planLink: {
    ':hover': { borderColor: 'var(--blue-700)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  icon: {
    width: '48px',
    height: '48px',
    ...shorthands.borderRadius('14px'),
    backgroundColor: 'var(--surface-mist)',
    color: 'var(--blue-700)',
    display: 'grid',
    placeItems: 'center',
  },
  planName: { ...serif, fontSize: '22px', color: 'var(--blue-950)' },
  planText: { fontSize: '15px', lineHeight: 1.55, color: 'var(--ink-muted)' },
});

function Sunburst({ className }) {
  const rays = [[380, 0], [570, 51], [709, 190], [760, 380], [709, 570], [570, 709], [380, 760], [190, 709], [51, 570], [0, 380], [51, 190], [190, 51]];
  return (
    <svg className={className} viewBox="0 0 760 760" aria-hidden="true" focusable="false">
      <g stroke="#fff687" strokeWidth="3">
        {rays.map(([x, y]) => <line key={`${x}-${y}`} x1="380" y1="380" x2={x} y2={y} />)}
      </g>
      <circle cx="380" cy="380" r="44" fill="#fff687" />
    </svg>
  );
}

const PLAN_ICONS = {
  venue: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21ZM12 7v5',
  hotel: 'M3 21h18M5 21V10l7-5 7 5v11M10 21v-6h4v6',
  travel: 'M2 16l20-6-20-6 4 6zM6 10h8',
};
const CATEGORIES = ['adult', 'youngAdult', 'youth', 'child', 'clergy'];
const toDate = (value) => new Date(`${value}T00:00:00`);
const isoDay = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function Convention2027Page() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackConventionCTA, trackPageViewEvent } = useAnalytics();

  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  const phase = getConventionPhase();
  const days = getDaysUntilConvention();
  const registrationUrl = featureFlags.showConvention2027Registration ? getConventionRegistrationUrl() : null;
  const registration = convention2027.registration || {};
  const tiers = Array.isArray(registration.tiers) ? registration.tiers : [];
  const hotel = convention2027.hotel;
  const programme = Array.isArray(convention2027.programme) ? convention2027.programme : [];
  const updatesMailto = getConventionUpdatesMailto();
  const description = t('convention2027Page.jsonLdDescription');

  useEffect(() => {
    trackPageViewEvent('Convention2027Page');
  }, [trackPageViewEvent]);

  // schema.org Event structured data for search engines.
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = JSON_LD_ID;
    script.textContent = JSON.stringify(buildConventionJsonLd(convention2027, { url: PAGE_URL, description }));
    document.getElementById(JSON_LD_ID)?.remove();
    document.head.appendChild(script);
    return () => script.remove();
  }, [description]);

  const icsHref = useMemo(
    () => `data:text/calendar;charset=utf-8,${encodeURIComponent(buildConventionIcs(convention2027, { url: PAGE_URL, description }))}`,
    [description]
  );

  const track = (action) => trackConventionCTA(action, 'page');
  const go = (path, action) => (event) => {
    if (action) track(action);
    if (isModifiedClick(event)) return;
    event.preventDefault();
    navigate(path);
  };

  const shortDate = (date) => date.toLocaleDateString(locale, { month: 'short', day: 'numeric' }).replace('.', '');
  const start = toDate(convention2027.startDate);
  const end = toDate(convention2027.endDate);
  const dayCount = Math.round((end - start) / DAY_MS) + 1;
  const countWordsValue = t('convention2027Page.revamp.countWords', { returnObjects: true });
  const countWords = Array.isArray(countWordsValue) ? countWordsValue : [];
  const dayCards = Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    const position = index === 0 ? 'first' : index === dayCount - 1 ? 'last' : 'middle';
    const planned = programme.find((entry) => entry.date === isoDay(date));
    return {
      key: isoDay(date),
      name: date.toLocaleDateString(locale, { weekday: 'long' }),
      date: shortDate(date),
      note: planned?.summary || t(`convention2027Page.revamp.day.${position}`, { n: index + 1 }),
      last: position === 'last',
    };
  });

  const countdown =
    phase === 'live'
      ? t('convention2027Page.liveNow')
      : phase === 'past'
        ? t('convention2027Page.pastEvent')
        : days === 0
          ? t('convention2027Page.countdownToday')
          : t('convention2027Page.revamp.countdownValue', { count: days });

  const registrationFact = registration.earlyBirdEnds
    ? {
      label: t('convention2027Page.revamp.earlyBird'),
      value: t('convention2027Page.revamp.until', { date: shortDate(toDate(registration.earlyBirdEnds)) }),
    }
    : {
      label: t('convention2027Page.revamp.registrationLabel'),
      value: registrationUrl ? t('convention2027Page.revamp.open') : t('convention2027Page.revamp.openingSoon'),
    };

  const facts = [
    { key: 'when', label: t('convention2027Page.factWhen'), value: `${shortDate(start)} – ${shortDate(end)}` },
    { key: 'where', label: t('convention2027Page.factWhere'), value: t('convention2027Page.revamp.whereShort') },
    { key: 'countdown', label: t('convention2027Page.revamp.countdown'), value: countdown, sun: true },
    { key: 'registration', ...registrationFact },
  ];

  const plan = [
    { key: 'venue', href: '/convention-map', text: t('convention2027Page.revamp.plan.venue.text') },
    {
      key: 'hotel',
      href: hotel?.bookingUrl || null,
      text: hotel?.name
        ? t('convention2027Page.revamp.plan.hotel.textKnown', { name: hotel.name })
        : t('convention2027Page.revamp.plan.hotel.text'),
    },
    { key: 'travel', href: '/convention-map', text: t('convention2027Page.revamp.plan.travel.text') },
  ];

  return (
    <>
      <section className={styles.hero} aria-labelledby="convention-2027-page-title">
        <Sunburst className={styles.rays} />
        <div className={styles.heroGrid}>
          <div className={styles.heroText}>
            <nav className={styles.crumbs} aria-label={t('header.breadcrumb')}>
              <ol>
                <li><a href="/" onClick={go('/')}>{t('header.nav.home')}</a></li>
                <li><a href="/events" onClick={go('/events', 'Back to events')}>{t('header.nav.events')}</a></li>
                <li aria-current="page">{t('header.nav.conference2027')}</li>
              </ol>
            </nav>
            <Eyebrow as="span" tone="light">
              {registrationUrl ? t('convention2027Page.revamp.eyebrowOpen') : t('convention2027Page.eyebrow')}
            </Eyebrow>
            <h1 id="convention-2027-page-title" className={styles.h1}>{t('conference2027.title')}</h1>
            <p className={styles.lede}>{t('convention2027Page.revamp.lede')}</p>
            <div className={styles.actions}>
              {registrationUrl ? (
                <Button variant="sun" size="lg" href={registrationUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('Register')}>
                  {t('conference2027.registerNow')}
                </Button>
              ) : (
                <Button variant="sun" size="lg" href={updatesMailto} onClick={() => track('Get updates')}>
                  {t('convention2027Page.ctaUpdates')}
                </Button>
              )}
              {phase !== 'past' && (
                <Button variant="outlineLight" size="lg" href={icsHref} download="naacus-conference-2027.ics" onClick={() => track('Add to calendar')}>
                  {t('convention2027Page.ctaCalendar')}
                </Button>
              )}
            </div>
          </div>
          <dl className={styles.facts}>
            {facts.map((fact) => (
              <div key={fact.key} className={styles.fact}>
                <dt className={styles.factLabel}>{fact.label}</dt>
                <dd className={mergeClasses(styles.factValue, fact.sun && styles.factSun)}>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={styles.days} aria-labelledby="convention-schedule-title">
        <div className={styles.stack}>
          <div className={styles.head}>
            <Eyebrow as="span">{t('convention2027Page.revamp.programmeEyebrow')}</Eyebrow>
            <h2 id="convention-schedule-title" className={styles.h2}>{t('convention2027Page.revamp.programmeTitle', { count: dayCount, words: countWords[dayCount] || dayCount })}</h2>
          </div>
          <ul className={styles.dayGrid}>
            {dayCards.map((day) => (
              <li key={day.key} className={mergeClasses(styles.day, day.last && styles.dayLast)}>
                <span className={styles.dayName}>{day.name}</span>
                <b className={styles.dayDate}>{day.date}</b>
                <span className={styles.dayNote}>{day.note}</span>
              </li>
            ))}
          </ul>
          {programme.length === 0 && <p className={styles.note}>{t('convention2027Page.revamp.programmeNote')}</p>}
        </div>
      </section>

      <section className={styles.reg} aria-labelledby="convention-registration-title">
        <div className={styles.regGrid}>
          <div className={styles.regText}>
            <Eyebrow as="span">{t('convention2027Page.revamp.registrationEyebrow')}</Eyebrow>
            <h2 id="convention-registration-title" className={styles.regTitle}>{t('convention2027Page.revamp.registrationTitle')}</h2>
            <p className={styles.body}>
              {registrationUrl ? t('convention2027Page.revamp.registrationText') : t('convention2027Page.revamp.registrationTextSoon')}
            </p>
            {registrationUrl ? (
              <Button size="lg" href={registrationUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('Register')}>
                {t('convention2027Page.revamp.startRegistration')}
              </Button>
            ) : (
              <Button size="lg" href={updatesMailto} onClick={() => track('Get updates')}>
                {t('conference2027.links.registration.soon')}
              </Button>
            )}
          </div>
          <div className={styles.table}>
            <div className={styles.tableHead}>
              <span>{tiers.length ? t('convention2027Page.revamp.pricesTitle') : t('convention2027Page.revamp.categoriesTitle')}</span>
              {!tiers.length && <span className={styles.pill}>{t('convention2027Page.revamp.pricesSoon')}</span>}
            </div>
            <ul className={styles.rows}>
              {tiers.length
                ? tiers.map((tier) => (
                  <li key={tier.id || tier.label} className={styles.row}>
                    <span>{tier.label} {tier.note && <span className={styles.rowSub}>· {tier.note}</span>}</span>
                    <b className={styles.rowValue}>{tier.price}</b>
                  </li>
                ))
                : CATEGORIES.map((key) => (
                  <li key={key} className={styles.row}>
                    <span>{t(`convention2027Page.revamp.categories.${key}.label`)}</span>
                    <span className={styles.rowSub}>{t(`convention2027Page.revamp.categories.${key}.note`)}</span>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </section>

      <section className={styles.plan} aria-labelledby="convention-plan-title">
        <div className={styles.planStack}>
          <h2 id="convention-plan-title" className={styles.planTitle}>{t('convention2027Page.revamp.planTitle')}</h2>
          <ul className={styles.planGrid}>
            {plan.map((item) => {
              const inner = (
                <>
                  <span className={styles.icon} aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={PLAN_ICONS[item.key]} /></svg>
                  </span>
                  <b className={styles.planName}>{t(`convention2027Page.revamp.plan.${item.key}.title`)}</b>
                  <span className={styles.planText}>{item.text}</span>
                </>
              );
              const external = Boolean(item.href) && /^https?:/.test(item.href);
              return (
                <li key={item.key}>
                  {item.href ? (
                    <a
                      className={mergeClasses(styles.planCard, styles.planLink)}
                      href={item.href}
                      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : { onClick: go(item.href, `Plan: ${item.key}`) })}
                    >
                      {inner}
                    </a>
                  ) : (
                    <div className={styles.planCard}>{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <CtaBand
        title={t('convention2027Page.revamp.ctaTitle')}
        text={t('convention2027Page.revamp.ctaText')}
        primary={t('convention2027Page.revamp.ctaPrimary')}
        primaryHref="/donation"
        secondary={t('convention2027Page.revamp.ctaSecondary')}
        secondaryHref="/contact"
      />
    </>
  );
}

export default Convention2027Page;
