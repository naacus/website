import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import {
  buildConventionIcs,
  buildConventionJsonLd,
  convention2027,
  getConventionPhase,
  registrationLinkProps,
  conventionStartsAt,
  venueAddressLine,
} from '../data/convention2027';
import { featureFlags } from '../config/featureFlags';
import { useAnalytics } from '../hooks/useAnalytics';
import { Button, Eyebrow } from '../components/ui';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';
import ConferenceUpdatesForm from '../components/conference/ConferenceUpdatesForm';
import { isModifiedClick } from '../utils/linkClicks';
import { ConferenceSlideControls, ConferenceSlides, useConferenceSlideshow } from '../components/conference/ConferenceSlideshow';
import ConferenceMap from '../components/conference/ConferenceMap';
import { conferenceSlides } from '../data/conferenceSlides';
import useCountdown, { pad2 } from '../hooks/useCountdown';
import useRegistrationUrl, { useRegistrationState } from '../hooks/useRegistrationUrl';
import websiteContent from '../data/websiteContent.json';

const PAGE_URL = 'https://www.naacus.org/2027';
const JSON_LD_ID = 'convention-2027-jsonld';
const DAY_MS = 86400000;
const REGISTRATION_ID = 'registration';
const UPDATES_ID = 'updates';
const FAQ_ID = 'faq';
// From the NAACUS 2025 conference (Sikapalens LLC): faith, the whole assembly, service, culture.
const PAST_PHOTOS = [
  NAACUS_2025_PHOTOS.leadersSisters,
  NAACUS_2025_PHOTOS.assemblyHall,
  NAACUS_2025_PHOTOS.volunteers,
  NAACUS_2025_PHOTOS.womensDance,
  NAACUS_2025_PHOTOS.sisterDance,
];
const WHY_KEYS = ['pray', 'formed', 'family', 'community'];
// Height of the sticky "On this page" bar, so a section it jumps to isn't hidden under it.
const JUMP_BAR = '57px';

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
  // The NAACUS emblem, faint, behind the title (as on the phone flyers).
  emblem: {
    position: 'absolute', left: 'max(280px, calc(50% - 360px))', top: '40px', width: '640px', height: '664px',
    backgroundImage: 'url(/images/naacus-emblem.webp)', backgroundRepeat: 'no-repeat', backgroundSize: 'contain', backgroundPosition: 'center',
    opacity: 0.09, pointerEvents: 'none',
    '@media (max-width: 860px)': { left: 'auto', right: '-150px', top: '140px', width: '440px', height: '456px', opacity: 0.1 },
  },
  heroForm: { width: '100%', maxWidth: '600px', marginTop: '6px' },
  calendarLink: {
    alignSelf: 'flex-start', flexShrink: 0, minHeight: '44px', display: 'inline-flex', alignItems: 'center', color: '#ffffff', fontSize: '16px', fontWeight: 600,
    textUnderlineOffset: '4px', ':focus-visible': { outline: '3px solid var(--sun-300)', outlineOffset: '2px' },
  },
  speakers: {
    display: 'flex', alignItems: 'center', ...shorthands.gap('16px'), maxWidth: '760px',
    '@media (max-width: 760px)': { flexDirection: 'column', alignItems: 'flex-start', ...shorthands.gap('12px') },
  },
  speakerRow: {
    listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'),
    flexGrow: 1, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', ...shorthands.gap('16px'),
    '@media (max-width: 760px)': { gridTemplateColumns: '1fr', ...shorthands.gap('12px') },
  },
  speakerItem: { display: 'flex', alignItems: 'center', ...shorthands.gap('12px'), minWidth: 0 },
  speakerFace: {
    flexShrink: 0, width: '44px', height: '44px', ...shorthands.borderRadius('50%'), objectFit: 'cover', boxShadow: '0 0 0 2px rgba(255, 245, 157, 0.8)',
  },
  speakerText: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  speakerRole: { fontSize: '11.5px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--leaf-400)' },
  speakerName: { fontSize: '14.5px', fontWeight: 600, lineHeight: 1.3, color: 'rgba(255, 255, 255, 0.92)' },
  // Title, buttons and key facts fit on a laptop screen: the band takes the window height left under the
  // top bar (45px), the header and the facts bar (85px), between 400px and the design's 540px.
  heroInner: {
    ...wrap,
    position: 'relative',
    // The whole opening band, facts included, fits the first screen of a desktop or laptop.
    minHeight: `clamp(380px, calc(100vh - var(--header-height) - 45px - 80px - ${JUMP_BAR}), 600px)`,
    paddingTop: '36px',
    display: 'flex',
    flexDirection: 'column',
    '@media (max-height: 820px) and (min-width: 861px)': { paddingTop: '16px' },
    '@media (max-width: 860px)': { minHeight: '0', paddingTop: '40px' },
  },
  heroText: {
    display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), maxWidth: '900px',
    '@media (max-height: 820px) and (min-width: 861px)': { ...shorthands.gap('10px') },
  },
  h1: {
    ...serif,
    ...shorthands.margin('0'),
    fontSize: 'clamp(44px, 3.9vw, 56px)',
    lineHeight: 1.04,
    color: '#ffffff',
    '@media (max-height: 820px) and (min-width: 861px)': { fontSize: '46px' },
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
  themeVerses: { fontSize: '14px', letterSpacing: '0.02em', color: '#c9d5ee', '@media (max-height: 740px) and (min-width: 861px)': { display: 'none' } },
  lede: {
    ...shorthands.margin('0'),
    fontSize: '19px',
    lineHeight: 1.6,
    color: '#e6ecf8',
    maxWidth: '660px',
    '@media (max-height: 820px) and (min-width: 861px)': { fontSize: '17px', lineHeight: 1.5 },
    '@media (max-width: 860px)': { fontSize: '17px' },
  },
  actions: {
    display: 'flex',
    ...shorthands.gap('12px'),
    flexWrap: 'wrap',
    marginTop: '6px',
    '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
  // On wide screens the slideshow controls sit in the hero's lower right corner, beside the text,
  // so the facts band stays on the first screen.
  controls: {
    marginTop: 'auto',
    paddingTop: '10px',
    paddingBottom: '8px',
    '@media (min-width: 1200px)': { position: 'absolute', right: '32px', bottom: '10px', marginTop: 0, paddingTop: 0, paddingBottom: 0 },
    '@media (max-width: 860px)': { paddingTop: '28px' },
  },
  factsBar: { position: 'relative', backgroundColor: 'rgba(4,26,71,.9)', borderTop: '1px solid rgba(255,255,255,.2)' },
  // Four short facts: icon, value, and one muted line. On desktop they start at the left and stop
  // well before the floating Donate and chat buttons in the lower right corner.
  facts: {
    ...wrap,
    ...shorthands.margin('0', 'auto'),
    display: 'grid',
    gridTemplateColumns: 'repeat(4, auto)',
    justifyContent: 'start',
    ...shorthands.gap('0'),
    '@media (max-width: 1099px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', ...shorthands.gap('0', '16px') },
  },
  fact: {
    display: 'flex', alignItems: 'center', ...shorthands.gap('12px'), minWidth: 0,
    ...shorthands.padding('14px', '36px', '14px', '0'),
    '& + &': { ...shorthands.borderLeft('1px', 'solid', 'rgba(255, 255, 255, 0.16)'), paddingLeft: '36px' },
    '@media (max-width: 1099px)': { ...shorthands.padding('12px', '0'), '& + &': { borderLeftStyle: 'none', paddingLeft: '0' } },
  },
  factIcon: {
    flexShrink: 0, width: '36px', height: '36px', ...shorthands.borderRadius('50%'), display: 'grid', placeItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)', color: 'var(--sun-300)',
  },
  factText: { display: 'flex', flexDirection: 'column', minWidth: 0, ...shorthands.margin('0') },
  factValue: {
    ...serif,
    ...shorthands.margin('0'),
    fontSize: '19px',
    lineHeight: 1.2,
    color: '#ffffff',
    whiteSpace: 'nowrap',
    '@media (max-width: 480px)': { fontSize: '17px', whiteSpace: 'normal' },
  },
  factNote: { fontSize: '13.5px', lineHeight: 1.35, color: 'rgba(255, 255, 255, 0.72)', whiteSpace: 'nowrap', '@media (max-width: 480px)': { whiteSpace: 'normal' } },
  factSun: { color: 'var(--sun-300)', fontVariantNumeric: 'tabular-nums' },
  factUnit: { fontFamily: 'var(--font-sans)', fontSize: '14px', fontWeight: 600, color: '#ffffff' },
  factClock: { fontVariantNumeric: 'tabular-nums' },
  // "On this page" bar under the opening band
  // Stays under the site's sticky menu while scrolling, so every section is one click away.
  jumpBar: {
    position: 'sticky', top: 'var(--header-height)', zIndex: 900,
    backgroundColor: 'rgba(250, 247, 239, 0.97)', backdropFilter: 'saturate(180%) blur(10px)',
    borderBottom: '1px solid var(--line-warm)',
  },
  jumpInner: {
    ...wrap,
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('6px'),
    paddingTop: '6px',
    paddingBottom: '6px',
    fontSize: '15px',
    fontWeight: 600,
    overflowX: 'auto',
    whiteSpace: 'nowrap',
    scrollbarWidth: 'none',
    '::-webkit-scrollbar': { display: 'none' },
    '@media (max-width: 640px)': { ...shorthands.gap('2px') },
  },
  jumpLabel: { flexShrink: 0, marginRight: '10px', fontWeight: 400, color: 'var(--ink-muted)', '@media (max-width: 640px)': { display: 'none' } },
  // The section being read: the same yellow pill as the current page in the main menu.
  jumpActive: { backgroundColor: 'var(--sun-50)', color: 'var(--blue-950)', ':hover': { textDecorationLine: 'none' } },
  jump: {
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: '44px',
    ...shorthands.padding('0', '12px'),
    ...shorthands.borderRadius('999px'),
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
    ':hover': { ...shorthands.borderColor('var(--blue-700)') },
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
  // Sections jumped to stop below the menu and the sticky bar.
  anchor: { scrollMarginTop: `calc(var(--header-height) + ${JUMP_BAR} + 12px)` },
  why: { ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('56px', '0') } },
  whyGrid: {
    ...wrap, display: 'grid', gridTemplateColumns: 'minmax(0, 420px) minmax(0, 1fr)', ...shorthands.gap('64px'), alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('28px') },
  },
  whyCards: {
    listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'),
    display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', ...shorthands.gap('20px'),
    '@media (max-width: 640px)': { gridTemplateColumns: '1fr', ...shorthands.gap('14px') },
  },
  diamond: { width: '10px', height: '10px', transform: 'rotate(45deg)', backgroundColor: 'var(--leaf-500)' },
  past: { ...shorthands.padding('0', '0', '96px'), '@media (max-width: 768px)': { ...shorthands.padding('0', '0', '56px') } },
  gallery: {
    listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'),
    display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr 1fr 1fr', ...shorthands.gap('14px'),
    '@media (max-width: 960px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', '& li:first-child': { gridColumn: '1 / -1' } },
  },
  photo: {
    display: 'block', width: '100%', height: '240px', objectFit: 'cover', ...shorthands.borderRadius('18px'),
    '@media (max-width: 960px)': { height: '160px' },
  },
  h3: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(1.6rem, 2.6vw, 2rem)', color: 'var(--blue-950)' },
  band: { backgroundColor: 'var(--surface-leaf, #f2f6e8)', ...shorthands.padding('56px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('40px', '0') } },
  bandDark: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.padding('72px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('48px', '0') } },
  bandGrid: {
    ...wrap, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 620px)', ...shorthands.gap('48px'), alignItems: 'center',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('20px') },
  },
  bandTitle: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', lineHeight: 1.1, color: 'var(--blue-950)' },
  bandTitleDark: { color: '#ffffff' },
  bandText: { ...shorthands.margin('10px', '0', '0'), fontSize: '18px', lineHeight: 1.6, color: 'var(--ink-body)', '& a': { color: 'var(--blue-700)', fontWeight: 600 } },
  bandTextDark: { color: 'rgba(255, 255, 255, 0.86)', '& a': { color: 'var(--sun-300)' } },
  faq: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('56px', '0') } },
  faqGrid: {
    ...wrap, display: 'grid', gridTemplateColumns: 'minmax(0, 360px) minmax(0, 1fr)', ...shorthands.gap('64px'),
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('20px') },
  },
  qa: { borderBottom: '1px solid var(--line-warm)', '&[open] > summary > [data-sign]': { transform: 'rotate(45deg)' } },
  question: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.gap('20px'), minHeight: '44px',
    ...shorthands.padding('18px', '0'), cursor: 'pointer', listStyleType: 'none', fontSize: '19px', fontWeight: 600, color: 'var(--ink-strong)',
    '::-webkit-details-marker': { display: 'none' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px', ...shorthands.borderRadius('6px') },
    '@media (max-width: 640px)': { fontSize: '17px' },
  },
  sign: { flexShrink: 0, color: 'var(--blue-700)', fontSize: '24px', lineHeight: 1, transitionProperty: 'transform', transitionDuration: '0.15s', '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' } },
  answer: { ...shorthands.margin('0', '0', '20px'), maxWidth: '820px', fontSize: '16.5px', lineHeight: 1.65, color: 'var(--ink-body)', '& a': { color: 'var(--blue-700)', fontWeight: 600 } },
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
// Speakers and questions: the committee's SharePoint lists, written into the page at build time.
const SPEAKERS = featureFlags.showConvention2027Speakers && Array.isArray(websiteContent.speakers) ? websiteContent.speakers : [];
const FAQ = Array.isArray(websiteContent.faq) ? websiteContent.faq : [];
const SHOW_FAQ = Boolean(featureFlags.showConvention2027Faq) && FAQ.length > 0;
// A Mass gets the Mass icon, anyone else the keynote icon.
const speakerIcon = (person) => (/\bmass\b/i.test(person.role.en) ? 'mass' : 'keynote');
// Emails and naacus.org addresses in an answer become links.
const LINK_RE = /([\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:www\.)?naacus\.org\/[\w/-]*[\w/])/g;
function linkify(text) {
  return text.split(LINK_RE).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.includes('@')) return <a key={part + i} href={`mailto:${part}`}>{part}</a>;
    return <Link key={part + i} to={part.replace(/^(www\.)?naacus\.org/, '')}>{part}</Link>;
  });
}
const STAYS = featureFlags.showConvention2027Stay && Array.isArray(convention2027.accommodation) ? convention2027.accommodation : [];
const SECTIONS = ['why', 'programme', SPEAKERS.length && 'speakers', SHOW_VENUE && 'venue', 'registration', STAYS.length && 'stay', 'map', 'travel', SHOW_FAQ && 'faq'].filter(Boolean);
const FACT_ICONS = {
  when: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  where: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.6" /></>,
  countdown: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  registration: <><path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v2.5a2 2 0 000 3V16a2 2 0 00-2 2H5a2 2 0 00-2-2v-2.5a2 2 0 000-3z" /><path d="M9.5 8v8" strokeDasharray="1.6 2.2" /></>,
};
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
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';
  const phase = getConventionPhase();
  const timeLeft = useCountdown(conventionStartsAt());
  const registrationUrl = useRegistrationUrl();
  // After the closing date, or with every place taken (once the committee opened registration),
  // each place that talks about registration says so, with the registration page's wording.
  const registrationState = useRegistrationState();
  const ended = registrationState === 'closed' || registrationState === 'full';
  const notice = (key) => t(`registration2027.notice.${key}`, { email: 'info@naacus.org' });
  const endedCta = registrationState === 'full'
    ? { label: notice('soldOutCta'), href: 'mailto:info@naacus.org?subject=NAACUS%202027%20waiting%20list' }
    : { label: notice('closedCta'), href: 'mailto:info@naacus.org' };
  const registration = convention2027.registration || {};
  const tiers = Array.isArray(registration.tiers) ? registration.tiers : [];
  const programme = Array.isArray(convention2027.programme) ? convention2027.programme : [];
  const description = t('convention2027Page.jsonLdDescription');

  useEffect(() => {
    trackPageViewEvent('Convention2027Page');
  }, [trackPageViewEvent]);

  // Once registration opens, an answer with an "once registration opens" text uses it; once it
  // has closed or filled up, that same answer says so.
  const faqAnswer = useCallback(
    (item) => {
      if (ended && item.answerOpen) return t(registrationState === 'full' ? 'convention2027Page.revamp.faqFull' : 'convention2027Page.revamp.faqClosed');
      return ((registrationUrl && item.answerOpen) || item.answer)[lang];
    },
    [lang, registrationUrl, ended, registrationState, t]
  );

  // schema.org Event structured data for search engines.
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = JSON_LD_ID;
    const faqLd = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map((item) => ({
        '@type': 'Question',
        name: item.question[lang],
        acceptedAnswer: { '@type': 'Answer', text: faqAnswer(item) },
      })),
    };
    // SharePoint text goes into this script: < is escaped so no answer can close the script tag.
    script.textContent = JSON.stringify([buildConventionJsonLd(convention2027, { url: PAGE_URL, description, registrationUrl, soldOut: registrationState === 'full', speakers: SPEAKERS }), ...(SHOW_FAQ ? [faqLd] : [])]).replace(/</g, '\\u003c');
    document.getElementById(JSON_LD_ID)?.remove();
    document.head.appendChild(script);
    return () => script.remove();
  }, [description, lang, faqAnswer, registrationUrl, registrationState]);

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

  // Which section is being read: the last one whose top has passed under the menu and this bar.
  const jumpRef = useRef(null);
  const [current, setCurrent] = useState('');
  // After a click, the chosen section stays highlighted while the page scrolls to it.
  const heldRef = useRef({ id: '', until: 0 });
  useEffect(() => {
    let frame = 0;
    let settle = 0;
    const update = () => {
      frame = 0;
      const bar = jumpRef.current;
      if (!bar) return;
      if (heldRef.current.until > Date.now()) return;
      const box = bar.getBoundingClientRect();
      // Nothing is highlighted on the opening screen, before the visitor has scrolled.
      if (window.scrollY < 40) { setCurrent(''); return; }
      // A section counts once its top passes a line a third of the way down the visible page.
      const line = box.bottom + (window.innerHeight - box.bottom) / 3;
      let found = '';
      SECTIONS.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) found = id;
      });
      // At the very bottom of the page, the last section counts even if it is short.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        const last = SECTIONS[SECTIONS.length - 1];
        if (document.getElementById(last)?.getBoundingClientRect().top < window.innerHeight) found = last;
      }
      setCurrent(found);
    };
    const onScroll = () => {
      // Scrolling has stopped for 150 ms: release a held click and read the page again.
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        if (heldRef.current.until) { heldRef.current = { id: '', until: 0 }; update(); }
      }, 150);
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, []);
  // On a phone the bar scrolls sideways: keep the highlighted link in view.
  useEffect(() => {
    const bar = jumpRef.current;
    const link = current && bar?.querySelector(`a[href="#${current}"]`);
    const inner = link?.parentElement;
    if (!inner || inner.scrollWidth <= inner.clientWidth) return;
    const left = link.offsetLeft - (inner.clientWidth - link.offsetWidth) / 2;
    inner.scrollTo?.({ left, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [current]);

  const slideshow = useConferenceSlideshow();
  const track = (action) => trackConventionCTA(action, 'page');
  // In-page jumps: put the section in the address (so it can be shared) and scroll to it.
  const jumpTo = (id, action) => (event) => {
    if (action) track(action);
    if (isModifiedClick(event)) return;
    event.preventDefault();
    if (SECTIONS.includes(id)) {
      heldRef.current = { id, until: Date.now() + 2000 };
      setCurrent(id);
    }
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

  // Once the Philadelphia opening moment has passed, wherever the visitor is: live, then past.
  const countdown = phase === 'past' ? t('convention2027Page.pastEvent') : t('convention2027Page.liveNow');

  const registrationFact = registration.earlyBirdEnds
    ? {
      label: t('convention2027Page.revamp.earlyBird'),
      value: t('convention2027Page.revamp.until', { date: shortDate(toDate(registration.earlyBirdEnds)) }),
    }
    : {
      label: t('convention2027Page.revamp.registrationLabel'),
      value: registrationUrl ? t('convention2027Page.revamp.open') : t('convention2027Page.revamp.openingSoon'),
    };

  // Icons stand in for the labels on screen (screen readers still hear them); each value has one
  // short line under it, so it reads on its own.
  const [whereArea, whereVenue] = t('convention2027Page.revamp.whereShort').split(' · ');
  const weekday = (date) => date.toLocaleDateString(locale, { weekday: 'long' });
  // Counts to the same moment for everyone, so the visitor's own calendar day plays no part.
  const counting = !timeLeft.done;
  // Screen readers hear the time left to the minute; the ticking digits stay visual only.
  const timeLeftText = t('conference2027.timeLeft', {
    time: [
      t('conference2027.timeDays', { count: timeLeft.days }),
      t('conference2027.timeHours', { count: timeLeft.hours }),
      t('conference2027.timeMinutes', { count: timeLeft.minutes }),
    ].join(', '),
  });
  const facts = [
    { key: 'when', label: t('convention2027Page.factWhen'), value: `${shortDate(start)} – ${shortDate(end)}${locale === 'fr-FR' ? '' : ','} ${end.getFullYear()}`, note: `${weekday(start)} – ${weekday(end)}` },
    { key: 'where', label: t('convention2027Page.factWhere'), value: whereArea, note: whereVenue },
    counting
      ? {
        key: 'countdown',
        label: t('convention2027Page.revamp.countdown'),
        value: <>{timeLeft.days} <span className={styles.factUnit}>{t('conference2027.countdownDays', { count: timeLeft.days })}</span></>,
        note: <span className={styles.factClock}>{pad2(timeLeft.hours)} {t('conference2027.unitHours')} · {pad2(timeLeft.minutes)} {t('conference2027.unitMinutes')} · {pad2(timeLeft.seconds)} {t('conference2027.unitSeconds')}</span>,
        sr: timeLeftText,
        sun: true,
      }
      : { key: 'countdown', label: t('convention2027Page.revamp.countdown'), value: countdown, note: '', sun: true },
    ended
      ? {
        key: 'registration',
        label: t('convention2027Page.revamp.registrationLabel'),
        value: t(registrationState === 'full' ? 'convention2027Page.revamp.registrationFull' : 'convention2027Page.revamp.registrationClosed'),
        note: registrationState === 'full' ? t('convention2027Page.revamp.waitingList') : 'info@naacus.org',
      }
      : registration.earlyBirdEnds
      ? { key: 'registration', ...registrationFact }
      : {
        key: 'registration',
        label: t('convention2027Page.revamp.registrationLabel'),
        value: registrationUrl ? t('convention2027Page.revamp.open') : t('convention2027Page.revamp.openingSoon'),
        note: registrationUrl ? '' : t('convention2027Page.revamp.pricesSoon'),
      },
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
        <div className={styles.emblem} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.heroText}>
            <Eyebrow as="span" tone="light">
              {registrationUrl ? t('convention2027Page.revamp.eyebrowOpen')
                : ended ? notice(registrationState === 'full' ? 'soldOutTitle' : 'closedTitle')
                  : t('conference2027.eyebrow')}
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
            {registrationUrl ? (
              <div className={styles.actions}>
                <Button variant="sun" size="lg" href={registrationUrl} {...registrationLinkProps(registrationUrl)} onClick={() => track('Register')}>
                  {t('conference2027.registerNow')}
                </Button>
                {phase !== 'past' && (
                  <Button variant="outlineLight" size="lg" href={icsHref} download="naacus-conference-2027.ics" onClick={() => track('Add to calendar')}>
                    {t('convention2027Page.ctaCalendar')}
                  </Button>
                )}
              </div>
            ) : ended && phase !== 'past' ? (
              <div className={styles.actions}>
                <Button variant="sun" size="lg" href={endedCta.href}>{endedCta.label}</Button>
                <Button variant="outlineLight" size="lg" href={icsHref} download="naacus-conference-2027.ics" onClick={() => track('Add to calendar')}>
                  {t('convention2027Page.ctaCalendar')}
                </Button>
              </div>
            ) : phase !== 'past' && (
              <>
                <div className={styles.heroForm}>
                  <ConferenceUpdatesForm placement="hero" tone="dark" heading={t('convention2027Page.campaign.formTitle')} />
                </div>
              </>
            )}
            {SPEAKERS.length > 0 && (
              <div className={styles.speakers}>
                <ul className={styles.speakerRow} aria-label={t('convention2027Page.speakers.eyebrow')}>
                  {SPEAKERS.map((person) => (
                    <li key={person.id} className={styles.speakerItem}>
                      {person.photo && (
                        <img className={styles.speakerFace} src={`${person.photo}-160.webp`} width="44" height="44" alt="" decoding="async" />
                      )}
                      <span className={styles.speakerText}>
                        <span className={styles.speakerRole}>{person.role[lang]}</span>
                        <span className={styles.speakerName}>{person.name}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <ConferenceSlideControls show={slideshow} className={styles.controls} compact />
        </div>
        <div className={styles.factsBar}>
          <dl className={styles.facts}>
            {facts.map((fact) => (
              <div key={fact.key} className={styles.fact}>
                <span className={styles.factIcon} aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{FACT_ICONS[fact.key]}</svg>
                </span>
                <dt className="visually-hidden">{fact.label}</dt>
                <dd className={styles.factText}>
                  {fact.sr && <span className="visually-hidden">{fact.sr}</span>}
                  <span className={mergeClasses(styles.factValue, fact.sun && styles.factSun)} aria-hidden={fact.sr ? 'true' : undefined}>{fact.value}</span>
                  {fact.note && <span className={styles.factNote} aria-hidden={fact.sr ? 'true' : undefined}>{fact.note}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <nav ref={jumpRef} className={styles.jumpBar} aria-label={t('convention2027Page.revamp.onThisPage')}>
        <div className={styles.jumpInner}>
          <span className={styles.jumpLabel} aria-hidden="true">{t('convention2027Page.revamp.onThisPage')}</span>
          {SECTIONS.map((id) => (
            <a
              key={id}
              className={mergeClasses(styles.jump, current === id && styles.jumpActive)}
              aria-current={current === id ? 'location' : undefined}
              href={`#${id}`}
              onClick={jumpTo(id, `On this page: ${id}`)}>{t(`convention2027Page.revamp.sections.${id}`)}</a>
          ))}
        </div>
      </nav>

      <section id="why" className={mergeClasses(styles.why, styles.anchor)} aria-labelledby="convention-why-title">
        <div className={styles.whyGrid}>
          <div className={styles.head}>
            <Eyebrow as="span">{t('convention2027Page.campaign.whyEyebrow')}</Eyebrow>
            <h2 id="convention-why-title" className={styles.h2}>{t('convention2027Page.campaign.whyTitle')}</h2>
            <p className={styles.body}>{t('convention2027Page.campaign.whyText')}</p>
          </div>
          <ul className={styles.whyCards}>
            {WHY_KEYS.map((key) => (
              <li key={key} className={styles.card}>
                <span className={styles.diamond} aria-hidden="true" />
                <h3 className={styles.cardName}>{t(`convention2027Page.campaign.why.${key}.title`)}</h3>
                <p className={styles.cardText}>{t(`convention2027Page.campaign.why.${key}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.past} aria-labelledby="convention-past-title">
        <div className={styles.stack}>
          <h2 id="convention-past-title" className={styles.h3}>{t('convention2027Page.campaign.pastTitle')}</h2>
          <ul className={styles.gallery}>
            {PAST_PHOTOS.map((photo) => (
              <li key={photo.key}>
                <img
                  className={styles.photo}
                  src={photo.src}
                  srcSet={photo.srcSet}
                  sizes="(max-width: 960px) 50vw, 20vw"
                  alt={t(photo.altKey)}
                  loading="lazy"
                  decoding="async"
                  width={photo.width}
                  height={photo.height}
                />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {!registrationUrl && !ended && phase !== 'past' && (
        <section className={styles.band} aria-labelledby="convention-mid-title">
          <div className={styles.bandGrid}>
            <div>
              <h2 id="convention-mid-title" className={styles.bandTitle}>{t('convention2027Page.campaign.midTitle')}</h2>
              <p className={styles.bandText}>{t('convention2027Page.campaign.midText')}</p>
            </div>
            <ConferenceUpdatesForm placement="mid" heading={t('convention2027Page.campaign.midTitle')} />
          </div>
        </section>
      )}

      <section id="programme" className={mergeClasses(styles.days, styles.anchor)} aria-labelledby="convention-schedule-title">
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
        <section id="speakers" className={mergeClasses(styles.people, styles.anchor)} aria-labelledby="convention-speakers-title">
          <div className={styles.stack}>
            <div className={styles.head}>
              <Eyebrow as="span">{t('convention2027Page.speakers.eyebrow')}</Eyebrow>
              <h2 id="convention-speakers-title" className={styles.h2}>{t('convention2027Page.speakers.title')}</h2>
              <p className={styles.body}>{t('convention2027Page.speakers.lede')}</p>
            </div>
            <ul className={styles.cardGrid}>
              {SPEAKERS.map((person) => (
                <li key={person.id} className={styles.card}>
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
                    <CardIcon name={speakerIcon(person)} className={mergeClasses(styles.icon, styles.speakerIcon)} />
                  )}
                  <span className={styles.cardRole}>{person.role[lang]}</span>
                  <h3 className={styles.cardName}>{person.name}</h3>
                  <p className={styles.cardText}>{person.title[lang]}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {SHOW_VENUE && (
        <section id="venue" className={mergeClasses(styles.venue, styles.anchor)} aria-labelledby="convention-venue-title">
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

      <section id={REGISTRATION_ID} className={mergeClasses(styles.reg, styles.anchor)} aria-labelledby="convention-registration-title">
        <div className={styles.regGrid}>
          <div className={styles.regText}>
            <Eyebrow as="span">{t('convention2027Page.revamp.registrationEyebrow')}</Eyebrow>
            <h2 id="convention-registration-title" className={styles.regTitle}>{t('convention2027Page.revamp.registrationTitle')}</h2>
            <p className={styles.body}>
              {registrationUrl ? t('convention2027Page.revamp.registrationText')
                : ended ? linkify(notice(registrationState === 'full' ? 'soldOutText' : 'closedText'))
                  : t('convention2027Page.revamp.registrationTextSoon')}
            </p>
            {registrationUrl ? (
              <Button size="lg" href={registrationUrl} {...registrationLinkProps(registrationUrl)} onClick={() => track('Register')}>
                {t('convention2027Page.revamp.startRegistration')}
              </Button>
            ) : ended ? (
              // Links elsewhere that point to #updates (home page, event cards) land on this notice.
              <div id={UPDATES_ID} className={styles.updates}>
                <Button size="lg" href={endedCta.href}>{endedCta.label}</Button>
              </div>
            ) : (
              <div id={UPDATES_ID} className={styles.updates}>
                <ConferenceUpdatesForm placement="registration" heading={t('convention2027Page.revamp.registrationTitle')} />
              </div>
            )}
          </div>
          <div className={styles.table}>
            <div className={styles.tableHead}>
              <span>{tiers.length ? t('convention2027Page.revamp.pricesTitle') : t('convention2027Page.revamp.categoriesTitle')}</span>
              {!tiers.length && !ended && <span className={styles.pill}>{t('convention2027Page.revamp.pricesSoon')}</span>}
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
        <section id="stay" className={mergeClasses(styles.stay, styles.anchor)} aria-labelledby="convention-stay-title">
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

      <ConferenceMap id="map" stickyOffset={JUMP_BAR} />

      <section id="travel" className={mergeClasses(styles.travel, styles.anchor)} aria-labelledby="convention-travel-title">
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

      {SHOW_FAQ && <section id={FAQ_ID} className={mergeClasses(styles.faq, styles.anchor)} aria-labelledby="convention-faq-title">
        <div className={styles.faqGrid}>
          <div className={styles.head}>
            <Eyebrow as="span">{t('convention2027Page.faq.eyebrow')}</Eyebrow>
            <h2 id="convention-faq-title" className={styles.h2}>{t('convention2027Page.faq.title')}</h2>
          </div>
          <div>
            {FAQ.map((item, index) => (
              <details key={item.id} className={styles.qa} open={index === 0}>
                <summary className={styles.question}>
                  {item.question[lang]}
                  <span className={styles.sign} data-sign aria-hidden="true">+</span>
                </summary>
                <p className={styles.answer}>{linkify(faqAnswer(item))}</p>
              </details>
            ))}
          </div>
        </div>
      </section>}

      <section className={styles.bandDark} aria-labelledby="convention-final-title">
        <div className={styles.bandGrid}>
          <div>
            <h2 id="convention-final-title" className={mergeClasses(styles.bandTitle, styles.bandTitleDark)}>{t('convention2027Page.campaign.finalTitle')}</h2>
            <p className={mergeClasses(styles.bandText, styles.bandTextDark)}>
              {t('convention2027Page.campaign.finalText')} <a href="mailto:info@naacus.org">info@naacus.org</a>
            </p>
            {phase !== 'past' && (
              <a className={styles.calendarLink} href={icsHref} download="naacus-conference-2027.ics" onClick={() => track('Add to calendar')}>
                {t('convention2027Page.ctaCalendar')}
              </a>
            )}
          </div>
          {registrationUrl ? (
            <div className={styles.actions}>
              <Button variant="sun" size="lg" href={registrationUrl} {...registrationLinkProps(registrationUrl)} onClick={() => track('Register')}>
                {t('conference2027.registerNow')}
              </Button>
            </div>
          ) : ended && phase !== 'past' ? (
            <div className={styles.actions}>
              <Button variant="sun" size="lg" href={endedCta.href}>{endedCta.label}</Button>
            </div>
          ) : phase !== 'past' && (
            <ConferenceUpdatesForm placement="final" tone="dark" heading={t('convention2027Page.campaign.finalTitle')} />
          )}
        </div>
      </section>
    </>
  );
}

export default Convention2027Page;
