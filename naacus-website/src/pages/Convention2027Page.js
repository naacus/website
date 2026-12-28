import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import {
  buildConventionIcs,
  buildConventionJsonLd,
  convention2027,
  getConventionPhase,
  getOpenRegistrationUrl,
  registrationLinkProps,
  getDaysUntilConvention,
  venueAddressLine,
} from '../data/convention2027';
import { featureFlags } from '../config/featureFlags';
import { useAnalytics } from '../hooks/useAnalytics';
import { Button, CtaBand, Eyebrow } from '../components/ui';
import NewsletterSignup from '../components/newsletter/NewsletterSignup';
import { isModifiedClick } from '../utils/linkClicks';
import { ConferenceSlideControls, ConferenceSlides, useConferenceSlideshow } from '../components/conference/ConferenceSlideshow';
import ConferenceMap from '../components/conference/ConferenceMap';
import { conferenceSlides } from '../data/conferenceSlides';

const PAGE_URL = 'https://www.naacus.org/2027';
const JSON_LD_ID = 'convention-2027-jsonld';
const DAY_MS = 86400000;
const REGISTRATION_ID = 'registration';
const UPDATES_ID = 'updates';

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
  // Title, buttons and key facts fit on a laptop screen: the band takes the window height left under the
  // top bar (45px), the header and the facts bar (85px), between 400px and the design's 540px.
  heroInner: {
    ...wrap,
    position: 'relative',
    minHeight: 'clamp(400px, calc(100vh - var(--header-height) - 45px - 85px), 540px)',
    paddingTop: '52px',
    display: 'flex',
    flexDirection: 'column',
    '@media (max-height: 760px) and (min-width: 861px)': { paddingTop: '36px' },
    '@media (max-width: 860px)': { minHeight: '0', paddingTop: '40px' },
  },
  heroText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('18px'), maxWidth: '600px', '@media (max-height: 800px) and (min-width: 861px)': { ...shorthands.gap('12px') } },
  h1: {
    ...serif,
    ...shorthands.margin('0'),
    fontSize: '58px',
    lineHeight: 1.02,
    color: '#ffffff',
    '@media (max-height: 760px) and (min-width: 861px)': { fontSize: '50px' },
    '@media (max-width: 860px)': { fontSize: '42px' },
  },
  // The conference theme, under the title: serif italic in sun yellow, with its Scripture verses.
  theme: { ...shorthands.margin('-4px', '0', '0'), display: 'flex', flexDirection: 'column', ...shorthands.gap('4px') },
  themeTitle: {
    ...serif,
    fontStyle: 'italic',
    fontWeight: 500,
    fontSize: '26px',
    lineHeight: 1.2,
    color: 'var(--sun-300)',
    '@media (max-height: 760px) and (min-width: 861px)': { fontSize: '22px' },
    '@media (max-width: 860px)': { fontSize: '21px' },
  },
  themeVerses: { fontSize: '14px', letterSpacing: '0.02em', color: '#c9d5ee' },
  lede: {
    ...shorthands.margin('0'),
    fontSize: '19px',
    lineHeight: 1.6,
    color: '#e6ecf8',
    maxWidth: '500px',
    '@media (max-height: 760px) and (min-width: 861px)': { fontSize: '17px', lineHeight: 1.55 },
    '@media (max-width: 860px)': { fontSize: '17px' },
  },
  actions: {
    display: 'flex',
    ...shorthands.gap('12px'),
    flexWrap: 'wrap',
    marginTop: '6px',
    '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
  controls: {
    marginTop: 'auto',
    paddingTop: '20px',
    paddingBottom: '14px',
    '@media (max-width: 860px)': { paddingTop: '28px' },
  },
  factsBar: { position: 'relative', backgroundColor: 'rgba(4,26,71,.9)', borderTop: '1px solid rgba(255,255,255,.2)' },
  facts: {
    ...wrap,
    ...shorthands.margin('0', 'auto'),
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    ...shorthands.gap('32px', '0'),
    '@media (max-width: 480px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', ...shorthands.gap('20px', '0') },
  },
  fact: { ...shorthands.padding('16px', '0') },
  factLabel: { fontSize: '12px', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--leaf-400)', fontWeight: 600 },
  factValue: {
    ...serif,
    ...shorthands.margin('4px', '0', '0'),
    fontSize: '23px',
    lineHeight: 1.2,
    color: '#ffffff',
    '@media (max-width: 480px)': { fontSize: '19px' },
  },
  factSun: { color: 'var(--sun-300)' },
  // "On this page" bar under the opening band
  jumpBar: { backgroundColor: 'var(--surface-paper)', borderBottom: '1px solid var(--line-warm)' },
  jumpInner: {
    ...wrap,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('32px', '4px'),
    paddingTop: '6px',
    paddingBottom: '6px',
    fontSize: '15px',
    fontWeight: 600,
    '@media (max-width: 640px)': { ...shorthands.gap('20px', '0') },
  },
  jumpLabel: { fontWeight: 400, color: 'var(--ink-muted)', '@media (max-width: 640px)': { flexBasis: '100%', paddingTop: '8px' } },
  jump: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: '44px',
    color: 'var(--blue-700)',
    textDecoration: 'none',
    ':hover': { textDecoration: 'underline', textUnderlineOffset: '4px' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px', ...shorthands.borderRadius('4px') },
  },
  credits: { ...shorthands.margin('0'), fontSize: '13px', lineHeight: 1.6, color: 'var(--ink-muted)', '& a': { color: 'var(--blue-700)' } },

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

  venue: { ...shorthands.borderTop('1px', 'solid', 'var(--line-warm)'), ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('56px', '0') } },
  venueGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: '5fr 7fr',
    alignItems: 'center',
    ...shorthands.gap('48px'),
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr', ...shorthands.gap('28px') },
  },
  venueText: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', ...shorthands.gap('16px') },
  venueName: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2.25rem, 4vw, 3rem)', lineHeight: 1.08, color: 'var(--blue-950)' },
  venueAddress: { ...shorthands.margin('0'), fontStyle: 'normal', fontSize: '19px', lineHeight: 1.6, color: 'var(--ink-strong)' },
  venueActions: {
    display: 'flex', flexWrap: 'wrap', ...shorthands.gap('12px'), ...shorthands.margin('8px', '0', '0'),
    '@media (max-width: 600px)': { flexDirection: 'column', alignSelf: 'stretch', '& > *': { width: '100%' } },
  },
  venueMap: {
    position: 'relative', height: '400px', ...shorthands.borderRadius('24px'), ...shorthands.overflow('hidden'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'), backgroundColor: 'var(--surface-paper)',
    '@media (max-width: 900px)': { height: '280px' },
  },
  venueFrame: { position: 'absolute', inset: 0, width: '100%', height: '100%', ...shorthands.border('0') },
  reg: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  regGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,.85fr) minmax(0,1.15fr)',
    ...shorthands.gap('64px'),
    alignItems: 'center',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  regText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), alignItems: 'flex-start', '@media (max-width: 640px)': { alignItems: 'stretch' } },
  updates: { alignSelf: 'stretch', scrollMarginTop: '96px', marginTop: '8px', ':focus': { outlineStyle: 'none' } },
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

  people: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  stay: { ...shorthands.padding('88px', '0', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0', '0') } },
  cardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('14px') },
  },
  card: {
    height: '100%',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('28px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('8px'),
    '@media (max-width: 768px)': { ...shorthands.padding('22px') },
  },
  cardRole: { fontSize: '12px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--leaf-700)', marginTop: '8px' },
  cardName: { ...serif, ...shorthands.margin('0'), fontSize: '24px', lineHeight: 1.2, color: 'var(--blue-950)' },
  cardText: { ...shorthands.margin('0'), fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-muted)' },
  cardAddress: { ...shorthands.margin('0'), fontStyle: 'normal', fontSize: '16px', lineHeight: 1.5, color: 'var(--ink-strong)' },
  cardLink: {
    marginTop: 'auto',
    alignSelf: 'flex-start',
    minHeight: '44px',
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--blue-700)',
    textDecoration: 'none',
    ':hover': { textDecoration: 'underline' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  travel: { ...shorthands.padding('72px', '0', '104px'), '@media (max-width: 768px)': { ...shorthands.padding('56px', '0', '64px') } },
  travelStack: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('28px') },
  travelTitle: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2rem, 3.4vw, 2.5rem)', color: 'var(--blue-950)' },
  travelGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    ...shorthands.gap('20px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
  },
  travelCard: {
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
  travelLink: {
    ':hover': { borderColor: 'var(--blue-700)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  // Speaker cards: a round photo, or the icon in a circle of the same size, so the cards line up.
  speakerPhoto: {
    width: '72px', height: '72px', ...shorthands.borderRadius('50%'), objectFit: 'cover', display: 'block',
    backgroundColor: 'var(--surface-mist)', ...shorthands.border('3px', 'solid', '#ffffff'), boxShadow: '0 0 0 1px var(--line-warm)',
  },
  speakerIcon: { width: '72px', height: '72px', ...shorthands.borderRadius('50%') },
  icon: {
    width: '48px',
    height: '48px',
    ...shorthands.borderRadius('14px'),
    backgroundColor: 'var(--surface-mist)',
    color: 'var(--blue-700)',
    display: 'grid',
    placeItems: 'center',
  },
  travelName: { ...serif, fontSize: '22px', color: 'var(--blue-950)' },
  travelText: { fontSize: '15px', lineHeight: 1.55, color: 'var(--ink-muted)' },
});

const TRAVEL_ICONS = {
  hotel: 'M3 21h18M5 21V10l7-5 7 5v11M10 21v-6h4v6',
  campus: 'M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.5a1.5 1.5 0 1 0 0-.01',
  keynote: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11a7 7 0 0 0 14 0M12 18v3',
  mass: 'M12 3v18M7 8h10',
  air: 'M10.5 13.5 3 11l1.5-1.5 8 1 4-4.5a2.1 2.1 0 0 1 3 3l-4.5 4 1 8L14.5 22l-2.5-7.5-3.5 3V20L7 21.5 6 18l-3.5-1L4 15.5h2.5z',
  train: 'M8 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM5 11h14M9 21l1.5-4M15 21l-1.5-4',
  car: 'M5 12l2-5h10l2 5M3 12h18v5H3zM7 17v2M17 17v2',
};
// Sections of the page, in order, for the "On this page" bar.
const SHOW_VENUE = Boolean(featureFlags.showConvention2027Venue && convention2027.venue);
const SPEAKERS = featureFlags.showConvention2027Speakers && Array.isArray(convention2027.speakers) ? convention2027.speakers : [];
const STAYS = featureFlags.showConvention2027Stay && Array.isArray(convention2027.accommodation) ? convention2027.accommodation : [];
const SECTIONS = ['programme', SPEAKERS.length && 'speakers', SHOW_VENUE && 'venue', 'registration', STAYS.length && 'stay', 'map', 'travel'].filter(Boolean);
const CardIcon = ({ name, className }) => (
  <span className={className} aria-hidden="true">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={TRAVEL_ICONS[name]} /></svg>
  </span>
);
const CATEGORIES = ['adult', 'youngAdult', 'youth', 'child', 'clergy'];
const toDate = (value) => new Date(`${value}T00:00:00`);
// Scroll to a section and move keyboard focus there, so the next Tab continues inside it.
// 'instant', not 'auto': index.css sets smooth scrolling on <html>, which 'auto' would follow.
const scrollToSection = (id) => {
  const section = document.getElementById(id);
  if (!section) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  section.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
  if (!section.hasAttribute('tabindex')) section.setAttribute('tabindex', '-1');
  section.focus({ preventScroll: true });
};
const isoDay = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function Convention2027Page() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { trackConventionCTA, trackPageViewEvent } = useAnalytics();

  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  const phase = getConventionPhase();
  const days = getDaysUntilConvention();
  const registrationUrl = getOpenRegistrationUrl();
  const registration = convention2027.registration || {};
  const tiers = Array.isArray(registration.tiers) ? registration.tiers : [];
  const programme = Array.isArray(convention2027.programme) ? convention2027.programme : [];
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

  // Links such as /2027#registration from the home page change the URL without a native jump.
  useEffect(() => {
    if (!hash) return undefined;
    const frame = window.requestAnimationFrame(() => scrollToSection(decodeURIComponent(hash.slice(1))));
    return () => window.cancelAnimationFrame(frame);
  }, [hash]);

  const slideshow = useConferenceSlideshow();
  const track = (action) => trackConventionCTA(action, 'page');
  // In-page jumps: put the section in the address (so it can be shared) and scroll to it.
  const jumpTo = (id, action) => (event) => {
    if (action) track(action);
    if (isModifiedClick(event)) return;
    event.preventDefault();
    if (hash === `#${id}`) scrollToSection(id);
    else navigate({ hash: id });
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

  const travel = [
    ...['air', 'train', 'car'].map((key) => ({
      key,
      title: t(`events.mapHub.revamp.travel.${key}.title`),
      text: t(`events.mapHub.revamp.travel.${key}.text`),
    })),
  ];

  return (
    <>
      <section className={styles.hero} aria-labelledby="convention-2027-page-title">
        <ConferenceSlides show={slideshow} />
        <div className={styles.heroInner}>
          <div className={styles.heroText}>
            <Eyebrow as="span" tone="light">
              {registrationUrl ? t('convention2027Page.revamp.eyebrowOpen') : t('conference2027.eyebrow')}
            </Eyebrow>
            <h1 id="convention-2027-page-title" className={styles.h1}>{t('conference2027.title')}</h1>
            {convention2027.theme && (
              <p className={styles.theme}>
                <span className="visually-hidden">{t(`${convention2027.theme.translationKey}.label`)}: </span>
                <span className={styles.themeTitle}>{t(`${convention2027.theme.translationKey}.title`)}</span>
                <span className={styles.themeVerses}>{t(`${convention2027.theme.translationKey}.verses`)}</span>
              </p>
            )}
            <p className={styles.lede}>{t('convention2027Page.revamp.lede')}</p>
            <div className={styles.actions}>
              {registrationUrl ? (
                <Button variant="sun" size="lg" href={registrationUrl} {...registrationLinkProps(registrationUrl)} onClick={() => track('Register')}>
                  {t('conference2027.registerNow')}
                </Button>
              ) : (
                <Button variant="sun" size="lg" href={`#${UPDATES_ID}`} onClick={jumpTo(UPDATES_ID, 'Get updates')}>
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
          <ConferenceSlideControls show={slideshow} className={styles.controls} />
        </div>
        <div className={styles.factsBar}>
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

      <nav className={styles.jumpBar} aria-label={t('convention2027Page.revamp.onThisPage')}>
        <div className={styles.jumpInner}>
          <span className={styles.jumpLabel} aria-hidden="true">{t('convention2027Page.revamp.onThisPage')}</span>
          {SECTIONS.map((id) => (
            <a key={id} className={styles.jump} href={`#${id}`} onClick={jumpTo(id, `On this page: ${id}`)}>{t(`convention2027Page.revamp.sections.${id}`)}</a>
          ))}
        </div>
      </nav>

      <section id="programme" className={styles.days} aria-labelledby="convention-schedule-title">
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

      {SPEAKERS.length > 0 && (
        <section id="speakers" className={styles.people} aria-labelledby="convention-speakers-title">
          <div className={styles.stack}>
            <div className={styles.head}>
              <Eyebrow as="span">{t('convention2027Page.speakers.eyebrow')}</Eyebrow>
              <h2 id="convention-speakers-title" className={styles.h2}>{t('convention2027Page.speakers.title')}</h2>
              <p className={styles.body}>{t('convention2027Page.speakers.lede')}</p>
            </div>
            <ul className={styles.cardGrid}>
              {SPEAKERS.map((person) => (
                <li key={person.key} className={styles.card}>
                  {person.photo ? (
                    <img
                      className={styles.speakerPhoto}
                      src={`${person.photo}.webp`}
                      srcSet={`${person.photo}-160.webp 160w, ${person.photo}.webp 320w`}
                      sizes="72px"
                      width="72"
                      height="72"
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <CardIcon name={person.key === 'keynote' ? 'keynote' : 'mass'} className={mergeClasses(styles.icon, styles.speakerIcon)} />
                  )}
                  <span className={styles.cardRole}>{t(`convention2027Page.speakers.${person.key}.role`)}</span>
                  <h3 className={styles.cardName}>{person.name}</h3>
                  <p className={styles.cardText}>{t(`convention2027Page.speakers.${person.key}.title`)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {SHOW_VENUE && (
        <section id="venue" className={styles.venue} aria-labelledby="convention-venue-title">
          <div className={styles.venueGrid}>
            <div className={styles.venueText}>
              <Eyebrow as="span">{t('convention2027Page.revamp.venue.eyebrow')}</Eyebrow>
              <h2 id="convention-venue-title" className={styles.venueName}>{convention2027.venue.name}</h2>
              <address className={styles.venueAddress}>
                {convention2027.venue.address}<br />
                {`${convention2027.venue.locality}, ${convention2027.region} ${convention2027.venue.postalCode}`}
              </address>
              <p className={styles.body}>{t('convention2027Page.revamp.venue.area')}</p>
              <div className={styles.venueActions}>
                <Button size="lg" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(venueAddressLine())}`}
                  target="_blank" rel="noopener noreferrer" onClick={() => track('Venue: directions')}>
                  {t('convention2027Page.revamp.venue.directions')}
                </Button>
                <Button variant="secondary" size="lg" href="#map" onClick={jumpTo('map', 'Venue: open map')}>
                  {t('convention2027Page.revamp.venue.openMap')}
                </Button>
              </div>
            </div>
            <div className={styles.venueMap}>
              <iframe
                className={styles.venueFrame}
                title={t('convention2027Page.revamp.venue.mapTitle')}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(venueAddressLine())}&z=15&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>
      )}

      <section id={REGISTRATION_ID} className={styles.reg} aria-labelledby="convention-registration-title">
        <div className={styles.regGrid}>
          <div className={styles.regText}>
            <Eyebrow as="span">{t('convention2027Page.revamp.registrationEyebrow')}</Eyebrow>
            <h2 id="convention-registration-title" className={styles.regTitle}>{t('convention2027Page.revamp.registrationTitle')}</h2>
            <p className={styles.body}>
              {registrationUrl ? t('convention2027Page.revamp.registrationText') : t('convention2027Page.revamp.registrationTextSoon')}
            </p>
            {registrationUrl ? (
              <Button size="lg" href={registrationUrl} {...registrationLinkProps(registrationUrl)} onClick={() => track('Register')}>
                {t('convention2027Page.revamp.startRegistration')}
              </Button>
            ) : (
              <div id={UPDATES_ID} className={styles.updates}>
                <NewsletterSignup variant="conference" source="conference-page" />
              </div>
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

      {STAYS.length > 0 && (
        <section id="stay" className={styles.stay} aria-labelledby="convention-stay-title">
          <div className={styles.stack}>
            <div className={styles.head}>
              <Eyebrow as="span">{t('convention2027Page.stay.eyebrow')}</Eyebrow>
              <h2 id="convention-stay-title" className={styles.h2}>{t('convention2027Page.stay.title')}</h2>
              <p className={styles.body}>{t('convention2027Page.stay.lede')}</p>
            </div>
            <ul className={styles.cardGrid}>
              {STAYS.map((place) => {
                const name = place.key ? t(`convention2027Page.stay.${place.key}.name`) : place.name;
                return (
                  <li key={place.id} className={styles.card}>
                    <CardIcon name={place.kind === 'campus' ? 'campus' : 'hotel'} className={styles.icon} />
                    <span className={styles.cardRole}>{t(`convention2027Page.stay.${place.kind}`)}</span>
                    <h3 className={styles.cardName}>{name}</h3>
                    <address className={styles.cardAddress}>{place.address}</address>
                    {place.key && <p className={styles.cardText}>{t(`convention2027Page.stay.${place.key}.note`)}</p>}
                    <a
                      className={styles.cardLink}
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place.key ? place.address : `${place.name}, ${place.address}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${t('convention2027Page.stay.directions')}: ${name}`}
                      onClick={() => track(`Stay: directions ${place.id}`)}
                    >
                      {t('convention2027Page.stay.directions')}
                    </a>
                  </li>
                );
              })}
            </ul>
            <p className={styles.note}>{t('convention2027Page.stay.booking')}</p>
          </div>
        </section>
      )}

      <ConferenceMap id="map" />

      <section id="travel" className={styles.travel} aria-labelledby="convention-travel-title">
        <div className={styles.travelStack}>
          <h2 id="convention-travel-title" className={styles.travelTitle}>{t('events.mapHub.revamp.travelTitle')}</h2>
          <ul className={styles.travelGrid}>
            {travel.map((item) => {
              const inner = (
                <>
                  <span className={styles.icon} aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={TRAVEL_ICONS[item.key]} /></svg>
                  </span>
                  <b className={styles.travelName}>{item.title}</b>
                  <span className={styles.travelText}>{item.text}</span>
                </>
              );
              return (
                <li key={item.key}>
                  {item.href ? (
                    <a className={mergeClasses(styles.travelCard, styles.travelLink)} href={item.href} target="_blank" rel="noopener noreferrer"
                      onClick={() => track(`Travel: ${item.key}`)}>
                      {inner}
                    </a>
                  ) : (
                    <div className={styles.travelCard}>{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className={styles.credits}>
            {t('convention2027Page.carousel.credits')}{' '}
            {conferenceSlides.filter((slide) => slide.credit).map((slide, i) => (
              <React.Fragment key={slide.id}>
                {i > 0 && '; '}
                {t(`convention2027Page.carousel.slides.${slide.id}.caption`)},{' '}
                <a href={slide.credit.url} target="_blank" rel="noopener noreferrer">{slide.credit.author}</a>,{' '}
                <a href={slide.credit.licenseUrl} target="_blank" rel="noopener noreferrer">{slide.credit.license}</a>
                {slide.credit.cropped ? `, ${t('convention2027Page.carousel.cropped')}` : ''}
              </React.Fragment>
            ))}.
          </p>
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
