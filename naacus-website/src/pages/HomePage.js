import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, CtaBand, Eyebrow } from '../components/ui';
import {
  convention2027,
  buildConventionIcs,
  CONVENTION_UPDATES_PATH,
  registrationLinkProps,
  conventionStartsAt,
} from '../data/convention2027';
import { eventsData } from '../data/eventsData';
import { gatherings } from '../data/gatherings';
import { getCountriesWithPrayers, getLanguagesWithPrayers, getPrayerTypes, getPrayerVideos } from '../data/prayerLibraryData';
import dataService from '../services/dataService';
import { useAnalytics } from '../hooks/useAnalytics';
import { isModifiedClick } from '../utils/linkClicks';
import { useCountUp } from '../utils/motion';
import TypedLine from '../components/conference/TypedLine';
import useRegistrationUrl, { useRegistrationState } from '../hooks/useRegistrationUrl';
import useCountdown, { pad2 } from '../hooks/useCountdown';

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const serif = {
  fontFamily: 'var(--font-serif)',
  fontWeight: 600,
  letterSpacing: '-0.02em',
  textWrap: 'balance',
};
const textLink = {
  fontWeight: 600,
  color: 'var(--blue-700)',
  textDecoration: 'none',
  ':hover': { color: 'var(--blue-800)', textDecoration: 'underline', textUnderlineOffset: '4px' },
  ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '3px', borderRadius: '4px' },
};
const h2 = {
  ...serif,
  ...shorthands.margin('0'),
  fontSize: 'clamp(2.25rem, 4vw, 3rem)',
  lineHeight: 1.08,
  color: 'var(--blue-950)',
  '@media (max-width: 768px)': { fontSize: '30px', lineHeight: 1.1 },
};
// The registration section of the 2027 page (what's needed to register, and when).
const REGISTRATION_SECTION = `${convention2027.pagePath}#registration`;

const SUNBURST =
  'M1000 1000L869 8L1130 8ZM1000 1000L1382 76L1608 206ZM1000 1000L1793 391L1923 617ZM1000 1000L1991 869L1991 1130ZM1000 1000L1923 1382L1793 1608ZM1000 1000L1608 1793L1382 1923ZM1000 1000L1130 1991L869 1991ZM1000 1000L617 1923L391 1793ZM1000 1000L206 1608L76 1382ZM1000 1000L8 1130L8 869ZM1000 1000L76 617L206 391ZM1000 1000L391 206L617 76Z';

const useStyles = makeStyles({
  wrap,
  // Opening screen: one photo behind both the welcome and NAACUS 2027
  open: {
    position: 'relative',
    overflow: 'hidden',
    color: '#ffffff',
    backgroundColor: 'var(--blue-950)',
  },
  // The photo is sized by the width of the screen and lifted so the row of faces (18% to 39% of its
  // height) always sits at the top of the band; the text starts below the faces at every width.
  openImg: {
    position: 'absolute',
    left: 0,
    top: 'calc(8px - 10.45vw)',
    width: '100%',
    height: 'auto',
    // Phones: a 320px strip with the faces in its upper part, so the headline starts just below them.
    '@media (max-width: 768px)': { top: 0, height: '320px', objectFit: 'cover', objectPosition: '60% center' },
  },
  openShade: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(180deg, rgba(4,26,71,.05) 0px, rgba(4,26,71,.1) calc(12vw - 16px), rgba(4,26,71,.84) calc(12vw + 90px), rgba(4,26,71,.93) 100%)',
    '@media (max-width: 768px)': {
      bottom: 'auto',
      height: '320px',
      background: 'linear-gradient(180deg, rgba(4,26,71,.05) 0px, rgba(4,26,71,.15) 120px, rgba(4,26,71,.82) 160px, rgba(4,26,71,.9) 230px, rgb(4,26,71) 320px)',
    },
  },
  openInner: {
    ...wrap,
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0,.9fr) minmax(0,1.1fr)',
    ...shorthands.gap('56px'),
    alignItems: 'end',
    boxSizing: 'border-box',
    // Fill the screen under the top bar (45px) and header, so both headings show without scrolling.
    minHeight: 'calc(100vh - var(--header-height) - 45px)',
    paddingTop: 'calc(12.2vw + 24px)',
    paddingBottom: '24px',
    '@media (min-width: 961px) and (max-height: 760px)': { ...shorthands.gap('48px'), paddingTop: 'calc(12.2vw + 12px)', paddingBottom: '16px' },
    '@media (min-width: 769px) and (max-width: 960px)': { minHeight: '0', gridTemplateColumns: 'minmax(0,1fr)', ...shorthands.gap('40px'), ...shorthands.padding('calc(12.2vw + 28px)', '20px', '32px') },
    '@media (max-width: 768px)': { minHeight: '0', gridTemplateColumns: 'minmax(0,1fr)', ...shorthands.gap('8px'), ...shorthands.padding('136px', '20px', '12px') },
    '@media (max-width: 768px) and (max-height: 700px)': { paddingTop: '124px' },
  },
  // On phones the welcome copy and member actions move below the opening screen
  desktopOnly: { '@media (max-width: 768px)': { display: 'none' } },
  phoneOnly: { display: 'none', '@media (max-width: 768px)': { display: 'flex' } },
  phoneAbout: {
    flexDirection: 'column',
    ...shorthands.gap('14px'),
    backgroundColor: 'var(--surface-paper)',
    color: 'var(--ink-body)',
    ...shorthands.padding('32px', '20px'),
  },
  phoneAboutText: { ...shorthands.margin('0'), fontSize: '17px', lineHeight: 1.6 },
  stackActions: { '@media (max-width: 768px)': { flexDirection: 'column', alignItems: 'stretch', marginTop: 0 } },
  phoneMapLink: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '44px',
    color: '#ffffff',
    fontWeight: 600,
    textUnderlineOffset: '4px',
  },
  welcome: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), minWidth: 0, '@media (min-width: 961px) and (max-height: 760px)': { ...shorthands.gap('12px') } },
  heroTitle: {
    ...serif,
    ...shorthands.margin('0'),
    fontSize: 'clamp(2.75rem, 5.4vw, 4.5rem)',
    lineHeight: 0.98,
    '@media (min-width: 961px) and (max-height: 760px)': { fontSize: 'clamp(2.75rem, 4.2vw, 3.4rem)' },
    '@media (max-width: 768px)': { fontSize: '32px', lineHeight: 1 },
    color: '#ffffff',
    '& i': { fontWeight: 400 },
  },
  heroText: {
    ...shorthands.margin('0'),
    fontSize: '17px',
    lineHeight: 1.6,
    maxWidth: '480px',
    color: '#e6ecf8',
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('12px'),
    marginTop: '4px',
  },
  conf: { display: 'flex', flexDirection: 'column', ...shorthands.gap('14px'), minWidth: 0, '@media (min-width: 961px) and (max-height: 760px)': { ...shorthands.gap('8px') }, '@media (max-width: 768px)': { ...shorthands.gap('6px') } },
  confTitle: {
    ...serif,
    ...shorthands.margin('0'),
    fontSize: 'clamp(2.125rem, 3.4vw, 2.875rem)',
    lineHeight: 1.03,
    '@media (min-width: 961px) and (max-height: 760px)': { fontSize: 'clamp(2rem, 2.55vw, 2.25rem)' },
    '@media (max-width: 768px)': { fontSize: '27px', lineHeight: 1.05 },
    color: '#ffffff',
  },
  // Date card: sun yellow with rays, blue countdown strip
  confDate: {
    position: 'relative',
    backgroundColor: 'var(--sun-300)',
    color: 'var(--blue-950)',
    ...shorthands.borderRadius('22px'),
    overflow: 'hidden',
    boxShadow: 'var(--shadow-feature)',
  },
  confRays: {
    position: 'absolute',
    inset: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    '& svg': { position: 'absolute', width: '1500px', height: '1500px', left: '-660px', top: '-680px' },
  },
  confDateBody: {
    position: 'relative',
    ...shorthands.padding('18px', '26px', '14px'),
    '@media (min-width: 961px) and (max-height: 760px)': { ...shorthands.padding('12px', '22px', '10px') },
    '@media (max-width: 768px)': { flexDirection: 'column', alignItems: 'flex-start', ...shorthands.padding('12px', '20px', '6px'), ...shorthands.gap('8px') },
    '@media (max-width: 768px) and (max-height: 700px)': { ...shorthands.padding('10px', '20px', '4px'), ...shorthands.gap('4px') },
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    ...shorthands.gap('20px', '14px'),
  },
  bigDay: { ...shorthands.margin('0'), display: 'flex', alignItems: 'flex-end', ...shorthands.gap('12px') },
  bigDayNum: {
    ...serif,
    fontSize: 'clamp(5.5rem, 8vw, 7rem)',
    lineHeight: 0.78,
    letterSpacing: '-0.05em',
    '@media (min-width: 961px) and (max-height: 760px)': { fontSize: '4.5rem' },
    '@media (max-width: 768px)': { fontSize: '72px' },
    // Short phones: keep the conference button on the first screen.
    '@media (max-width: 768px) and (max-height: 700px)': { fontSize: '52px' },
  },
  bigDayMonth: { display: 'flex', flexDirection: 'column', ...shorthands.gap('4px') },
  month: { ...serif, fontSize: '38px', lineHeight: 1, color: 'var(--blue-700)', '@media (min-width: 961px) and (max-height: 760px)': { fontSize: '32px' }, '@media (max-width: 768px)': { fontSize: '28px' } },
  until: { fontSize: '16px', fontWeight: 600, lineHeight: 1.2, whiteSpace: 'nowrap' },
  place: {
    ...shorthands.margin('0'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('4px'),
    '@media (max-width: 768px)': { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', ...shorthands.gap('10px', '0') },
  },
  city: { ...serif, fontSize: '38px', lineHeight: 1, '@media (min-width: 961px) and (max-height: 760px)': { fontSize: '32px' }, '@media (max-width: 768px)': { fontSize: '28px', lineHeight: 1.05 } },
  region: { fontSize: '16px', fontWeight: 600, lineHeight: 1.2 },
  confFoot: {
    position: 'relative',
    backgroundColor: 'var(--blue-700)',
    color: '#ffffff',
    ...shorthands.padding('3px', '26px'),
    '@media (max-width: 768px)': { ...shorthands.padding('3px', '20px') },
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shorthands.gap('16px', '0'),
  },
  // The conference button glows softly twice after the page opens, then stays still.
  glow: {
    animationName: {
      '0%': { boxShadow: '0 0 0 0 rgba(255,246,135,0)' },
      '50%': { boxShadow: '0 0 0 9px rgba(255,246,135,.32)' },
      '100%': { boxShadow: '0 0 0 0 rgba(255,246,135,0)' },
    },
    animationDuration: '1.6s',
    animationTimingFunction: 'ease-in-out',
    animationDelay: '1.2s',
    animationIterationCount: 2,
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
  },
  srOnly: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
  // Wraps on the narrowest phones so the seconds are never cut off.
  daysLeft: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: '10px', rowGap: '2px', fontSize: '16px', fontWeight: 600 },
  // Hours, minutes and seconds after a thin divider; fixed-width digits so nothing jumps.
  clock: {
    display: 'inline-flex', alignItems: 'baseline', ...shorthands.gap('12px'),
    ...shorthands.borderLeft('1px', 'solid', 'rgba(255, 255, 255, 0.35)'), ...shorthands.padding('0', '0', '0', '14px'), marginLeft: '4px',
    // Narrowest phones: the clock goes on its own line, without the divider.
    '@media (max-width: 360px)': { ...shorthands.borderLeft('0', 'none', 'transparent'), ...shorthands.padding('0'), marginLeft: '0' },
  },
  unit: { display: 'inline-flex', alignItems: 'baseline', ...shorthands.gap('3px'), fontSize: '14px', fontWeight: 500, color: 'rgba(255, 255, 255, 0.8)' },
  unitNum: { fontSize: '20px', fontWeight: 700, color: '#ffffff', fontVariantNumeric: 'tabular-nums', '@media (max-width: 768px)': { fontSize: '18px' } },
  daysNum: { ...serif, fontVariantNumeric: 'tabular-nums', fontSize: '34px', lineHeight: 1.2, color: 'var(--sun-300)', '@media (min-width: 961px) and (max-height: 760px)': { fontSize: '28px' }, '@media (max-width: 768px)': { fontSize: '28px' } },
  calLink: {
    display: 'inline-flex',
    '@media (max-width: 768px)': { display: 'none' },
    alignItems: 'center',
    minHeight: '44px',
    color: '#ffffff',
    fontSize: '15px',
    fontWeight: 600,
    textUnderlineOffset: '4px',
    ':hover': { color: 'var(--sun-300)' },
    ':focus-visible': { outline: '3px solid var(--sun-300)', outlineOffset: '2px', borderRadius: '4px' },
  },
  // Conference links strip under the opening screen
  confStrip: {
    backgroundColor: 'var(--sun-50)',
    color: 'var(--blue-950)',
    borderBottom: '1px solid var(--line-warm)',
    '@media (max-width: 768px)': { display: 'none' },
  },
  confNav: {
    ...wrap,
    paddingTop: '4px',
    paddingBottom: '4px',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
    columnGap: '40px',
    '@media (max-width: 768px)': { ...shorthands.padding('4px', '20px') },
  },
  confNavLink: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    ...shorthands.gap('16px'),
    ...shorthands.padding('12px', '0'),
    textDecoration: 'none',
    color: 'var(--blue-950)',
    ':hover b': { textDecoration: 'underline', textUnderlineOffset: '4px' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px', borderRadius: '6px' },
  },
  confNavText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('4px') },
  confNavTitle: { ...serif, fontSize: '22px', lineHeight: 1.2 },
  confNavSub: { fontSize: '15px', lineHeight: 1.4, color: 'var(--ink-body)' },
  arrow: { flex: 'none', fontSize: '20px', color: 'var(--blue-700)' },

  // Mission
  mission: { ...shorthands.padding('120px', '0', '104px'), '@media (max-width: 768px)': { ...shorthands.padding('48px', '0', '0') } },
  missionGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
    ...shorthands.gap('96px'),
    alignItems: 'start',
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr', ...shorthands.gap('24px') },
  },
  stack: { display: 'flex', flexDirection: 'column', ...shorthands.gap('18px') },
  missionTitle: { ...h2, fontSize: 'clamp(2.25rem, 4.2vw, 3.25rem)', lineHeight: 1.06, '& i': { fontWeight: 400 }, '@media (max-width: 768px)': { fontSize: '32px', lineHeight: 1.1 } },
  missionRight: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('22px'),
    paddingTop: '36px',
    '@media (max-width: 900px)': { paddingTop: 0 },
  },
  missionQuote: {
    fontFamily: 'var(--font-serif)',
    ...shorthands.margin('0'),
    fontSize: 'clamp(1.25rem, 2vw, 1.625rem)',
    lineHeight: 1.5,
    color: 'var(--ink-body)',
    '@media (max-width: 768px)': { fontSize: '19px' },
  },
  textLink,
  pillars: {
    ...wrap,
    marginTop: '72px',
    '@media (max-width: 768px)': { display: 'none' },
  },
  pillarList: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    borderTop: '1px solid var(--line-warm)',
    '@media (max-width: 1024px)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
    '@media (max-width: 600px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  },
  pillar: { ...shorthands.padding('28px', '24px', '0', '0'), display: 'flex', flexDirection: 'column', ...shorthands.gap('10px') },
  pillarNum: { fontFamily: 'var(--font-serif)', fontSize: '15px', fontWeight: 600, color: 'var(--leaf-700)' },
  pillarTitle: { fontSize: '19px', fontWeight: 600, color: 'var(--blue-950)' },
  pillarText: { fontSize: '15px', lineHeight: 1.55, color: 'var(--ink-muted)' },

  // Ministries mosaic
  ministries: {
    backgroundColor: 'var(--surface-paper)',
    ...shorthands.padding('104px', '0'),
    '@media (max-width: 768px)': { backgroundColor: 'transparent', ...shorthands.padding('48px', '0', '0') },
  },
  // Phone: Women's tile full width, Youth and Young Adults side by side, the rest behind "All ministries"
  phoneHide: { '@media (max-width: 768px)': { display: 'none' } },
  tilePhoneWide: { '@media (max-width: 768px)': { gridColumn: '1 / -1', minHeight: '220px', height: '220px', ...shorthands.padding('16px', '18px') } },
  tilePhoneSmall: { '@media (max-width: 768px)': { height: '160px', minHeight: '160px', boxSizing: 'border-box', ...shorthands.padding('12px', '14px'), justifyContent: 'flex-end', ...shorthands.borderRadius('18px') } },
  tilePhoneTitle: { '@media (max-width: 768px)': { fontSize: '17px' } },
  tilePhoneTitleLg: { '@media (max-width: 768px)': { fontSize: '22px' } },
  phoneAllMinistries: { display: 'none', marginTop: '14px', '@media (max-width: 768px)': { display: 'flex' } },
  head: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    ...shorthands.gap('32px', '16px'),
    marginBottom: '44px',
  },
  headText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('14px'), maxWidth: '640px' },
  h2,
  h2Light: { ...h2, color: '#ffffff' },
  mosaic: {
    display: 'grid',
    gridTemplateColumns: '1.25fr 1fr 1fr',
    gridTemplateRows: '260px 260px',
    ...shorthands.gap('20px'),
    '@media (max-width: 1024px)': { gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'auto' },
    '@media (max-width: 768px)': { ...shorthands.gap('12px') },
  },
  tile: {
    ...shorthands.borderRadius('24px'),
    position: 'relative',
    overflow: 'hidden',
    textDecoration: 'none',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    ...shorthands.padding('26px'),
    minHeight: '220px',
    boxSizing: 'border-box',
    transitionProperty: 'transform, box-shadow',
    transitionDuration: '200ms',
    ':hover': { transform: 'translateY(-2px)', boxShadow: '0 18px 36px -24px rgba(4,26,71,.45)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '3px' },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0ms', ':hover': { transform: 'none' } },
  },
  tilePhoto: { color: '#ffffff', justifyContent: 'flex-end' },
  tileTall: { gridRow: 'span 2', ...shorthands.padding('30px', '32px'), '@media (max-width: 1024px)': { gridRow: 'auto', minHeight: '360px' } },
  tileImg: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' },
  tileShade: { position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(4,26,71,.9), rgba(4,26,71,0) 62%)' },
  tileText: { position: 'relative', display: 'flex', flexDirection: 'column', ...shorthands.gap('6px') },
  tileTitle: { ...serif, fontSize: '24px' },
  tileTitleLg: { ...serif, fontSize: '32px' },
  tileSub: { fontSize: '14.5px', lineHeight: 1.45, color: '#e6ecf8' },
  tileSubLg: { fontSize: '16px', lineHeight: 1.5, color: '#e6ecf8' },
  tileNavy: { backgroundColor: 'var(--blue-950)', color: '#ffffff' },
  tileSun: { backgroundColor: 'var(--sun-50)', color: 'var(--blue-950)' },
  tileWhite: { backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line-warm)'), color: 'var(--blue-950)' },
  tileIcon: {
    width: '48px',
    height: '48px',
    ...shorthands.borderRadius('14px'),
    display: 'grid',
    placeItems: 'center',
  },
  tileIconNavy: { backgroundColor: 'rgba(255,246,135,.14)', color: 'var(--sun-300)' },
  tileIconSun: { backgroundColor: '#ffffff', color: 'var(--olive-700)' },
  subNavy: { fontSize: '14.5px', lineHeight: 1.45, color: '#c9d4ea' },
  subMuted: { fontSize: '14.5px', lineHeight: 1.45, color: 'var(--ink-muted)' },
  chips: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('8px') },
  chip: {
    fontSize: '13.5px',
    ...shorthands.padding('6px', '12px'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: 'var(--leaf-50)',
    color: '#3d5e10',
    fontWeight: 500,
  },
  seeAll: { fontSize: '16px', fontWeight: 600, color: 'var(--blue-700)', marginTop: '20px' },

  // Prayer library feature
  prayer: { ...shorthands.padding('112px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('72px', '0') } },
  prayerGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,.9fr) minmax(0,1.1fr)',
    ...shorthands.gap('80px'),
    alignItems: 'center',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('40px') },
  },
  player: {
    backgroundColor: 'var(--blue-950)',
    ...shorthands.borderRadius('28px'),
    ...shorthands.padding('40px'),
    color: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('18px'),
    '@media (max-width: 560px)': { ...shorthands.padding('28px') },
  },
  playerLabel: { fontSize: '13px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--leaf-400)' },
  playerQuote: {
    fontFamily: 'var(--font-serif)',
    ...shorthands.margin('0'),
    fontStyle: 'italic',
    fontSize: 'clamp(1.375rem, 2.4vw, 1.875rem)',
    lineHeight: 1.35,
    color: '#ffffff',
  },
  playerMeta: { color: '#c9d4ea', fontSize: '15px' },
  playerRow: { display: 'flex', alignItems: 'center', ...shorthands.gap('14px'), marginTop: '6px' },
  playBtn: {
    width: '56px',
    height: '56px',
    flex: 'none',
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'var(--sun-300)',
    color: 'var(--blue-950)',
    display: 'grid',
    placeItems: 'center',
    ':hover': { backgroundColor: 'var(--sun-400, #fff15a)' },
    ':focus-visible': { outline: '3px solid #ffffff', outlineOffset: '3px' },
  },
  playText: { fontSize: '15px', fontWeight: 600, color: '#ffffff' },
  prayerLead: { ...shorthands.margin('0'), fontSize: '18px', lineHeight: 1.7, color: 'var(--ink-muted)' },
  stats: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('40px'), marginTop: '6px', ...shorthands.margin('6px', '0', '0'), ...shorthands.padding('0'), listStyleType: 'none' },
  statNum: { ...serif, display: 'block', fontSize: '40px', color: 'var(--blue-950)' },
  statLabel: { fontSize: '14px', color: 'var(--ink-muted)' },
  prayerActions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('20px', '12px'),
    marginTop: '6px',
    '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch', textAlign: 'center' },
  },

  // Testimonials
  stories: {
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    ...shorthands.padding('104px', '0'),
    '@media (max-width: 768px)': { ...shorthands.padding('40px', '0', '28px') },
  },
  storiesHead: { '@media (max-width: 768px)': { marginBottom: 0 } },
  quotes: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    '@media (min-width: 769px) and (max-width: 960px)': { gridTemplateColumns: '1fr' },
    '@media (max-width: 768px)': { display: 'block' },
  },
  // Phone: one story at a time, chosen with the dots (no automatic movement).
  quoteInactive: { '@media (max-width: 768px)': { display: 'none' } },
  storyDots: { display: 'none', '@media (max-width: 768px)': { display: 'flex', marginTop: '4px', marginLeft: '-19px' } },
  storyDot: {
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    ...shorthands.padding('0'),
    ...shorthands.margin('0', '-14px', '0', '0'),
    ...shorthands.border('none'),
    backgroundColor: 'transparent',
    cursor: 'pointer',
    '& > span': { width: '6px', height: '6px', ...shorthands.borderRadius('3px'), backgroundColor: 'rgba(255,255,255,.35)' },
    '&[aria-current="true"] > span': { width: '22px', backgroundColor: 'var(--sun-300)' },
    ':focus-visible': { outline: 'none' },
    ':focus-visible > span': { outline: '3px solid var(--sun-300)', outlineOffset: '3px' },
  },
  storiesTitle: {
    '@media (max-width: 768px)': { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
  },
  quote: {
    ...shorthands.margin('0'),
    backgroundColor: 'rgba(255,255,255,.06)',
    ...shorthands.border('1px', 'solid', 'rgba(255,255,255,.12)'),
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('32px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('22px'),
    '@media (max-width: 768px)': { backgroundColor: 'transparent', ...shorthands.border('none'), ...shorthands.padding('12px', '0', '0'), ...shorthands.gap('14px') },
  },
  quoteMark: { fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '64px', lineHeight: 0.6, color: 'var(--sun-300)' },
  quoteText: {
    fontFamily: 'var(--font-serif)',
    ...shorthands.margin('0'),
    fontSize: '20px',
    lineHeight: 1.55,
    color: '#eef2fb',
    flexGrow: 1,
    display: '-webkit-box',
    WebkitLineClamp: 7,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  quoteBy: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('2px'),
    borderTop: '1px solid rgba(255,255,255,.14)',
    paddingTop: '18px',
  },
  quoteName: { fontWeight: 600 },
  quotePlace: { fontSize: '14px', color: '#aab8d8' },

  // Coming up
  upcoming: { ...shorthands.padding('104px', '0', '96px'), '@media (max-width: 768px)': { ...shorthands.padding('72px', '0', '64px') } },
  events: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  event: {
    textDecoration: 'none',
    color: 'inherit',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('26px'),
    display: 'flex',
    ...shorthands.gap('20px'),
    alignItems: 'flex-start',
    ':hover': { ...shorthands.borderColor('var(--blue-300, #9cb8ea)') },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '3px' },
  },
  dateBox: {
    flex: 'none',
    width: '72px',
    ...shorthands.borderRadius('14px'),
    backgroundColor: 'var(--surface-paper)',
    textAlign: 'center',
    ...shorthands.padding('10px', '0'),
    display: 'flex',
    flexDirection: 'column',
  },
  dateMonth: { fontSize: '12px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--leaf-700)' },
  dateDay: { ...serif, fontSize: '30px', color: 'var(--blue-950)', lineHeight: 1.1 },
  dateIcon: { fontSize: '26px', lineHeight: 1.2, color: 'var(--blue-950)' },
  eventText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('6px') },
  eventKind: { fontSize: '12.5px', fontWeight: 600, color: 'var(--blue-700)' },
  eventTitle: { fontSize: '18px', fontWeight: 600, color: 'var(--blue-950)', lineHeight: 1.3 },
  eventWhere: { fontSize: '14.5px', color: 'var(--ink-muted)' },
});

const MinistryIcon = ({ kind }) =>
  kind === 'person' ? (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" />
    </svg>
  ) : (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 1.8 6 5.5" />
    </svg>
  );

const FEATURED_MINISTRIES = ['women', 'youth', 'youngAdults', 'men'];
// Order of the other ministries in the white tile, as in the approved design.
const TAG_ORDER = ['liturgy', 'outreach', 'advocacy', 'media', 'disabilities', 'resources', 'finance', 'fundraising'];
const tagRank = (id) => (TAG_ORDER.includes(id) ? TAG_ORDER.indexOf(id) : TAG_ORDER.length);
const toLocalDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value));

function HomePage() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackPageViewEvent, trackConventionCTA } = useAnalytics();
  const [ministries, setMinistries] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [story, setStory] = useState(0);

  useEffect(() => {
    trackPageViewEvent('HomePage');
  }, [trackPageViewEvent]);

  useEffect(() => {
    let alive = true;
    dataService.getMinistries().then((data) => alive && setMinistries(Array.isArray(data) ? data : []));
    dataService.getTestimonials().then((data) => alive && setTestimonials(Array.isArray(data) ? data : []));
    return () => {
      alive = false;
    };
  }, []);

  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  const go = (path) => (e) => {
    if (isModifiedClick(e)) return;
    e.preventDefault();
    navigate(path);
  };
  const start = toLocalDate(convention2027.startDate);
  const end = toLocalDate(convention2027.endDate);
  const timeLeft = useCountdown(conventionStartsAt());
  const daysLeft = timeLeft.days;
  // The count-up runs once, to the days left on arrival; after it the live figure shows.
  const [arrivalDays] = useState(daysLeft);
  const countedUp = useCountUp(arrivalDays);
  const daysShown = countedUp === arrivalDays ? daysLeft : countedUp;
  // Screen readers hear the time left to the minute; the ticking digits stay visual only.
  const timeLeftText = t('conference2027.timeLeft', {
    time: [
      t('conference2027.timeDays', { count: timeLeft.days }),
      t('conference2027.timeHours', { count: timeLeft.hours }),
      t('conference2027.timeMinutes', { count: timeLeft.minutes }),
    ].join(', '),
  });
  const registrationUrl = useRegistrationUrl();
  // Closed or full: the button offers the same contact as /2027 instead of conference updates.
  const registrationState = useRegistrationState();
  const endedCta = registrationState === 'full'
    ? { label: t('registration2027.notice.soldOutCta'), href: 'mailto:info@naacus.org?subject=NAACUS%202027%20waiting%20list' }
    : registrationState === 'closed' ? { label: t('registration2027.notice.closedCta'), href: 'mailto:info@naacus.org' } : null;
  const icsHref = useMemo(
    () => `data:text/calendar;charset=utf-8,${encodeURIComponent(buildConventionIcs(convention2027, { description: t('conference2027.lead') }))}`,
    [t]
  );

  const pillars = t('mission.pillars', { returnObjects: true });
  const pillarList = Array.isArray(pillars) ? pillars : [];

  const ministryById = Object.fromEntries(ministries.map((m) => [m.id, m]));
  const otherMinistries = ministries
    .filter((m) => !FEATURED_MINISTRIES.includes(m.id))
    .sort((a, b) => tagRank(a.id) - tagRank(b.id));
  const ministryCount = ministries.length || 12;

  // Short stories read best in three equal cards.
  const quotes = [...testimonials]
    .filter((q) => q && q.text)
    .sort((a, b) => a.text.length - b.text.length)
    .slice(0, 3);

  const prayerTypes = getPrayerTypes();
  const languages = getLanguagesWithPrayers();
  const countries = getCountriesWithPrayers();
  const featuredPrayer = getPrayerVideos().find((v) => v.status === 'approved' && v.prayerText && v.videoUrl);
  const prayerExcerpt = featuredPrayer
    ? `${featuredPrayer.prayerText.split('\n')[0].trim().replace(/[,;:]$/, '')}…`
    : null;
  const prayerName = featuredPrayer ? t(prayerTypes.find((p) => p.id === featuredPrayer.prayerTypeId)?.nameKey || '') : '';

  // Coming up: dated events first, then the recurring gatherings anyone can join.
  const datedEvents = eventsData.upcomingEvents.slice(0, 3).map((event) => {
    const date = toLocalDate(event.startDate);
    const isConference = event.id === convention2027.id;
    return {
      key: event.id,
      month: date.toLocaleDateString(locale, { month: 'short' }).replace('.', ''),
      day: date.getDate(),
      kind: isConference ? t('hero.comingUp.conferenceKind') : t('hero.comingUp.eventKind'),
      title: isConference ? t('conference2027.title') : event.title,
      where: isConference ? t('conference2027.whereValue') : event.location,
      href: isConference ? convention2027.pagePath : '/events',
    };
  });
  const recurring = gatherings.slice(0, Math.max(0, 3 - datedEvents.length)).map((g) => ({
    key: g.id,
    frequency: t(`gatherings.frequency.${g.frequency}`),
    kind: t(`gatherings.ministry.${g.ministryId}`),
    title: t(`gatherings.items.${g.id}`),
    where: t(`gatherings.mode.${g.mode}`),
    href: `/ministries/${g.ministryId}`,
  }));

  const confLinks = [
    { key: 'programme', href: convention2027.pagePath },
    { key: 'registration', href: registrationUrl || REGISTRATION_SECTION, external: Boolean(registrationUrl && /^https?:/i.test(registrationUrl)) },
    { key: 'travel', href: `${convention2027.pagePath}#map` },
    { key: 'sponsor', href: '/donation' },
  ];

  return (
    <>
      <div className={styles.open}>
        {/* The photo spans the screen; on phones it also fills a 320px-high strip, which needs 552px of width. */}
        <img
          className={styles.openImg}
          src="/images/hero/0cddcc4.webp"
          srcSet="/images/hero/0cddcc4-640.webp 640w, /images/hero/0cddcc4-1024.webp 1024w, /images/hero/0cddcc4.webp 1920w"
          sizes="(max-width: 552px) 552px, 100vw"
          alt={t('hero.photoAlt')}
          fetchPriority="high"
        />
        <div className={styles.openShade} aria-hidden="true" />
        <div className={styles.openInner}>
          <section className={styles.welcome} aria-labelledby="home-title">
            <span className={styles.desktopOnly}><Eyebrow as="span" tone="light">{t('hero.revampEyebrow')}</Eyebrow></span>
            <h1 id="home-title" className={styles.heroTitle}>
              {t('hero.titleStart')} <i>{t('hero.titleWith')}</i> {t('hero.titleEnd')}
            </h1>
            <p className={mergeClasses(styles.heroText, styles.desktopOnly)}>{t('hero.revampText')}</p>
            <div className={mergeClasses(styles.actions, styles.desktopOnly)}>
              <Button variant="outlineLight" size="lg" href="/membership" onClick={go('/membership')}>{t('hero.ctaMember')}</Button>
              <Button variant="outlineLight" size="lg" href="/fellowship-ministries" onClick={go('/fellowship-ministries')}>{t('hero.ctaMinistries')}</Button>
            </div>
          </section>

          <section className={styles.conf} aria-labelledby="home-conference">
            <Eyebrow as="span" tone="light">{registrationUrl ? t('conference2027.registrationOpen') : t('conference2027.eyebrow')}</Eyebrow>
            <h2 id="home-conference" className={styles.confTitle}>{t('conference2027.title')}</h2>
            <TypedLine
              prefix={t('conference2027.typed.prefix')}
              words={t('conference2027.typed.words', { returnObjects: true })}
              sentence={t('conference2027.typed.sentence')}
              pauseLabel={t('conference2027.typed.pause')}
              playLabel={t('conference2027.typed.play')}
            />
            <div className={styles.confDate}>
              <div className={styles.confRays} aria-hidden="true">
                <svg viewBox="0 0 2000 2000"><path d={SUNBURST} fill="#fffbd1" /></svg>
              </div>
              <div className={styles.confDateBody}>
                <p className={styles.bigDay}>
                  <span className={styles.bigDayNum}>{start.getDate()}</span>
                  <span className={styles.bigDayMonth}>
                    <span className={styles.month}>{start.toLocaleDateString(locale, { month: 'long' })}</span>
                    <span className={styles.until}>
                      {t('conference2027.visualUntil', { date: end.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' }) })}
                    </span>
                  </span>
                </p>
                <p className={styles.place}>
                  <span className={styles.city}>{convention2027.city}</span>
                  <span className={styles.region}>{t('conference2027.stateName')}</span>
                </p>
              </div>
              <div className={styles.confFoot}>
                {!timeLeft.done ? (
                  <span className={styles.daysLeft}>
                    {/* Days count up once on arrival, then hours, minutes and seconds tick. */}
                    <span className={styles.srOnly}>{timeLeftText}</span>
                    <span className={styles.daysNum} aria-hidden="true">{daysShown}</span>
                    <span aria-hidden="true">{t('conference2027.countdownDays', { count: daysLeft })}</span>
                    <span className={styles.clock} aria-hidden="true">
                      <span className={styles.unit}><b className={styles.unitNum}>{pad2(timeLeft.hours)}</b>{t('conference2027.unitHours')}</span>
                      <span className={styles.unit}><b className={styles.unitNum}>{pad2(timeLeft.minutes)}</b>{t('conference2027.unitMinutes')}</span>
                      <span className={styles.unit}><b className={styles.unitNum}>{pad2(timeLeft.seconds)}</b>{t('conference2027.unitSeconds')}</span>
                    </span>
                  </span>
                ) : (
                  <span className={styles.daysLeft}>{start.getFullYear()}</span>
                )}
                <a className={styles.calLink} href={icsHref} download="naacus-2027-national-conference.ics" onClick={() => trackConventionCTA('add_to_calendar', 'home')}>
                  {t('conference2027.addToCalendar')}
                </a>
              </div>
            </div>
            <div className={mergeClasses(styles.actions, styles.stackActions)}>
              {registrationUrl ? (
                <Button variant="sun" size="lg" className={styles.glow} href={registrationUrl} {...registrationLinkProps(registrationUrl)} onClick={() => trackConventionCTA('register', 'home')}>
                  {t('conference2027.registerNow')}
                </Button>
              ) : endedCta ? (
                <Button variant="sun" size="lg" href={endedCta.href} onClick={() => trackConventionCTA('contact', 'home')}>
                  {endedCta.label}
                </Button>
              ) : (
                <Button variant="sun" size="lg" className={styles.glow} href={CONVENTION_UPDATES_PATH} onClick={(e) => { trackConventionCTA('updates', 'home'); go(CONVENTION_UPDATES_PATH)(e); }}>
                  <span className={styles.desktopOnly}>{t('conference2027.updatesCtaLong')}</span>
                  <span className={styles.phoneOnly}>{t('conference2027.updatesCta')}</span>
                </Button>
              )}
              <Button variant="outlineLight" size="lg" href={convention2027.pagePath} onClick={(e) => { trackConventionCTA('details', 'home'); go(convention2027.pagePath)(e); }}>
                {t('conference2027.detailsShort')}
              </Button>
              <a className={mergeClasses(styles.phoneOnly, styles.phoneMapLink)} href={`${convention2027.pagePath}#map`} onClick={go(`${convention2027.pagePath}#map`)}>
                {t('conference2027.phoneMapLink')}
              </a>
            </div>
          </section>
        </div>
      </div>

      <section className={mergeClasses(styles.phoneOnly, styles.phoneAbout)} aria-label={t('hero.phoneAboutLabel')}>
        <Eyebrow as="span">{t('hero.phoneEyebrow')}</Eyebrow>
        <p className={styles.phoneAboutText}>{t('hero.phoneText')}</p>
        <Button variant="primary" block href="/membership" onClick={go('/membership')}>{t('hero.ctaMember')}</Button>
        <Button variant="secondary" block href="/fellowship-ministries" onClick={go('/fellowship-ministries')}>{t('hero.ctaMinistries')}</Button>
      </section>

      <div className={styles.confStrip}>
        <nav className={styles.confNav} aria-label={t('header.nav.conference2027')}>
          {confLinks.map((link) => (
            <a
              key={link.key}
              className={styles.confNavLink}
              href={link.href}
              {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : { onClick: go(link.href) })}
            >
              <span className={styles.confNavText}>
                <b className={styles.confNavTitle}>{t(`conference2027.links.${link.key}.title`)}</b>
                <span className={styles.confNavSub}>
                  {t(`conference2027.links.${link.key}.${link.key === 'registration' && !registrationUrl ? 'soon' : 'text'}`)}
                </span>
              </span>
              <span className={styles.arrow} aria-hidden="true">→</span>
            </a>
          ))}
        </nav>
      </div>

      <section className={styles.mission} aria-labelledby="home-mission">
        <div className={styles.missionGrid}>
          <div className={styles.stack}>
            <Eyebrow as="span">{t('mission.eyebrowShort')}</Eyebrow>
            <h2 id="home-mission" className={styles.missionTitle}>
              {t('mission.headStart')} <i>{t('mission.headServing')}</i> {t('mission.headEnd')}
            </h2>
          </div>
          <div className={styles.missionRight}>
            <p className={styles.missionQuote}>{t('mission.statement')}</p>
            <a className={styles.textLink} href="/about" onClick={go('/about')}>{t('mission.readAbout')} <span aria-hidden="true">→</span></a>
          </div>
        </div>
        {pillarList.length > 0 && (
          <div className={styles.pillars}>
            <ol className={styles.pillarList}>
              {pillarList.map((p, i) => (
                <li key={p.title} className={styles.pillar}>
                  <span className={styles.pillarNum}>{String(i + 1).padStart(2, '0')}</span>
                  <b className={styles.pillarTitle}>{p.title}</b>
                  <span className={styles.pillarText}>{p.text}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section className={styles.ministries} aria-labelledby="home-ministries">
        <div className={styles.wrap}>
          <div className={styles.head}>
            <div className={styles.headText}>
              <Eyebrow as="span">{t('homeMinistries.eyebrowRevamp')}</Eyebrow>
              <h2 id="home-ministries" className={styles.h2}>{t('homeMinistries.titleRevamp')}</h2>
            </div>
            <a className={mergeClasses(styles.textLink, styles.phoneHide)} href="/fellowship-ministries" onClick={go('/fellowship-ministries')}>
              {t('homeMinistries.allCount', { count: ministryCount })} <span aria-hidden="true">→</span>
            </a>
          </div>
          <div className={styles.mosaic}>
            <a className={mergeClasses(styles.tile, styles.tilePhoto, styles.tileTall, styles.tilePhoneWide)} href="/ministries/women" onClick={go('/ministries/women')}>
              {/* Slot sizes allow for object-fit: cover: the tile's height times the photo's shape when that is wider than the tile. */}
              <img className={styles.tileImg} src="/images/hero/921e3ed.webp" srcSet="/images/hero/921e3ed-640.webp 640w, /images/hero/921e3ed.webp 1300w" sizes="(max-width: 440px) 420px, (max-width: 768px) 100vw, (max-width: 1024px) 680px, 1020px" alt="" loading="lazy" />
              <span className={styles.tileShade} aria-hidden="true" />
              <span className={styles.tileText}>
                <b className={mergeClasses(styles.tileTitleLg, styles.tilePhoneTitleLg)}>{ministryById.women?.title || t('homeMinistries.tiles.women.title')}</b>
                <span className={mergeClasses(styles.tileSubLg, styles.phoneHide)}>{t('homeMinistries.tiles.women.text')}</span>
              </span>
            </a>
            <a className={mergeClasses(styles.tile, styles.tilePhoto, styles.tilePhoneSmall)} href="/ministries/youth" onClick={go('/ministries/youth')}>
              <img className={styles.tileImg} src="/images/hero/2074c6e.webp" srcSet="/images/hero/2074c6e-640.webp 640w, /images/hero/2074c6e-1024.webp 1024w, /images/hero/2074c6e.webp 1920w" sizes="(max-width: 768px) 360px, (max-width: 1024px) 640px, 470px" alt="" loading="lazy" />
              <span className={styles.tileShade} aria-hidden="true" />
              <span className={styles.tileText}>
                <b className={mergeClasses(styles.tileTitle, styles.tilePhoneTitle)}>{ministryById.youth?.title || t('homeMinistries.tiles.youth.title')}</b>
                <span className={mergeClasses(styles.tileSub, styles.phoneHide)}>{t('homeMinistries.tiles.youth.text')}</span>
              </span>
            </a>
            <a className={mergeClasses(styles.tile, styles.tileNavy, styles.tilePhoneSmall)} href="/ministries/youngAdults" onClick={go('/ministries/youngAdults')}>
              <span className={mergeClasses(styles.tileIcon, styles.tileIconNavy, styles.phoneHide)} aria-hidden="true"><MinistryIcon kind="person" /></span>
              <span className={styles.tileText}>
                <b className={mergeClasses(styles.tileTitle, styles.tilePhoneTitle)}>{ministryById.youngAdults?.title || t('homeMinistries.tiles.youngAdults.title')}</b>
                <span className={mergeClasses(styles.subNavy, styles.phoneHide)}>{t('homeMinistries.tiles.youngAdults.text')}</span>
              </span>
            </a>
            <a className={mergeClasses(styles.tile, styles.tileSun, styles.phoneHide)} href="/ministries/men" onClick={go('/ministries/men')}>
              <span className={mergeClasses(styles.tileIcon, styles.tileIconSun)} aria-hidden="true"><MinistryIcon kind="group" /></span>
              <span className={styles.tileText}>
                <b className={styles.tileTitle}>{ministryById.men?.title || t('homeMinistries.tiles.men.title')}</b>
                <span className={styles.subMuted}>{t('homeMinistries.tiles.men.text')}</span>
              </span>
            </a>
            <a className={mergeClasses(styles.tile, styles.tileWhite, styles.phoneHide)} href="/fellowship-ministries" onClick={go('/fellowship-ministries')}>
              <span className={styles.chips}>
                {otherMinistries.map((m) => (
                  <span key={m.id} className={styles.chip}>{(m.title || '').replace(/^Ministry for /, '').replace(/ Ministry$/, '')}</span>
                ))}
              </span>
              <span className={styles.seeAll}>{t('homeMinistries.seeAll')} <span aria-hidden="true">→</span></span>
            </a>
          </div>
          <div className={styles.phoneAllMinistries}>
            <Button variant="secondary" block href="/fellowship-ministries" onClick={go('/fellowship-ministries')}>
              {t('homeMinistries.allCount', { count: ministryCount })}
            </Button>
          </div>
        </div>
      </section>

      <section className={mergeClasses(styles.prayer, styles.phoneHide)} aria-labelledby="home-prayers">
        <div className={styles.prayerGrid}>
          {featuredPrayer && (
            <div className={styles.player}>
              <span className={styles.playerLabel}>{t('hero.prayer.featured', { prayer: prayerName })}</span>
              <p className={styles.playerQuote} lang={featuredPrayer.languageId === 'swahili' ? 'sw' : undefined}>“{prayerExcerpt}”</p>
              <span className={styles.playerMeta}>{featuredPrayer.language} · {featuredPrayer.parish}</span>
              <a className={styles.playerRow} href="/prayer-library" onClick={go('/prayer-library')} style={{ textDecoration: 'none' }}>
                <span className={styles.playBtn} aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                </span>
                <span className={styles.playText}>{t('hero.prayer.watch')}</span>
              </a>
            </div>
          )}
          <div className={styles.stack}>
            <Eyebrow as="span">{t('hero.prayer.eyebrow')}</Eyebrow>
            <h2 id="home-prayers" className={styles.h2}>{t('hero.prayer.title')}</h2>
            <p className={styles.prayerLead}>{t('hero.prayer.lead')}</p>
            <ul className={styles.stats}>
              <li><b className={styles.statNum}>{prayerTypes.length}</b><span className={styles.statLabel}>{t('hero.prayer.corePrayers')}</span></li>
              <li><b className={styles.statNum}>{languages.length}</b><span className={styles.statLabel}>{t('hero.prayer.languages', { count: languages.length })}</span></li>
              <li><b className={styles.statNum}>{countries.length}</b><span className={styles.statLabel}>{t('hero.prayer.countries', { count: countries.length })}</span></li>
            </ul>
            <div className={styles.prayerActions}>
              <Button variant="primary" size="lg" href="/prayer-library" onClick={go('/prayer-library')}>{t('hero.prayer.open')}</Button>
              <a className={styles.textLink} href="/prayer-library#submit" onClick={go('/prayer-library')}>{t('hero.prayer.submit')}</a>
            </div>
          </div>
        </div>
      </section>

      {quotes.length > 0 && (
        <section className={styles.stories} aria-labelledby="home-stories">
          <div className={styles.wrap}>
            <div className={mergeClasses(styles.head, styles.storiesHead)}>
              <div className={styles.headText}>
                <Eyebrow as="span" tone="light">{t('testimonials.eyebrow')}</Eyebrow>
                <h2 id="home-stories" className={mergeClasses(styles.h2Light, styles.storiesTitle)}>{t('testimonials.titleRevamp')}</h2>
              </div>
            </div>
            <div className={styles.quotes}>
              {quotes.map((q, i) => (
                <figure key={q.id || q.author} id={`home-story-${i}`} className={mergeClasses(styles.quote, i !== story && styles.quoteInactive)}>
                  <span className={styles.quoteMark} aria-hidden="true">“</span>
                  <blockquote className={styles.quoteText}>{q.text}</blockquote>
                  <figcaption className={styles.quoteBy}>
                    <span className={styles.quoteName}>{q.author}</span>
                    {q.location && <span className={styles.quotePlace}>{q.location}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
            {quotes.length > 1 && (
              <div className={styles.storyDots} role="group" aria-label={t('testimonials.choose')}>
                {quotes.map((q, i) => (
                  <button
                    key={q.id || q.author}
                    type="button"
                    className={styles.storyDot}
                    aria-current={i === story ? 'true' : undefined}
                    aria-controls={`home-story-${i}`}
                    aria-label={t('testimonials.storyOf', { n: i + 1, total: quotes.length, name: q.author })}
                    onClick={() => setStory(i)}
                  >
                    <span />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <section className={mergeClasses(styles.upcoming, styles.phoneHide)} aria-labelledby="home-upcoming">
        <div className={styles.wrap}>
          <div className={styles.head}>
            <div className={styles.headText}>
              <Eyebrow as="span">{t('gatherings.eyebrow')}</Eyebrow>
              <h2 id="home-upcoming" className={styles.h2}>{t('hero.comingUp.title')}</h2>
            </div>
            <a className={styles.textLink} href="/events" onClick={go('/events')}>{t('gatherings.allEvents')} <span aria-hidden="true">→</span></a>
          </div>
          <div className={styles.events}>
            {datedEvents.map((e) => (
              <a key={e.key} className={styles.event} href={e.href} onClick={go(e.href)}>
                <span className={styles.dateBox}>
                  <span className={styles.dateMonth}>{e.month}</span>
                  <b className={styles.dateDay}>{e.day}</b>
                </span>
                <span className={styles.eventText}>
                  <span className={styles.eventKind}>{e.kind}</span>
                  <b className={styles.eventTitle}>{e.title}</b>
                  <span className={styles.eventWhere}>{e.where}</span>
                </span>
              </a>
            ))}
            {recurring.map((e) => (
              <a key={e.key} className={styles.event} href={e.href} onClick={go(e.href)}>
                <span className={styles.dateBox}>
                  <span className={styles.dateMonth}>{e.frequency}</span>
                  <b className={styles.dateIcon} aria-hidden="true">✝</b>
                </span>
                <span className={styles.eventText}>
                  <span className={styles.eventKind}>{e.kind}</span>
                  <b className={styles.eventTitle}>{e.title}</b>
                  <span className={styles.eventWhere}>{e.where}</span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <CtaBand
        ground="white"
        title={t('hero.belong.title')}
        text={t('hero.belong.text')}
        primary={t('hero.ctaMember')}
        primaryHref="/membership"
        secondary={t('hero.belong.give')}
        secondaryHref="/donation"
        secondaryOnPhone={false}
      />
    </>
  );
}

export default HomePage;
