import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { makeStaticStyles, makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button } from '../components/ui';
import { updateLanguageProperty } from '../services/googleAnalyticsService';
import useNoIndex from '../components/registration/useNoIndex';
import { formatDayShort } from '../components/registration/RegistrationExtras';
import CheckinScanner from '../components/checkin/CheckinScanner';
import { Highlight, Pager, usePaging } from '../components/checkin/Paging';
import {
  CHECKIN_PATH, REGISTRATION_NUMBER_RE, applyCheckinAppTags, checkAccess, activityAfter, conferenceMoment, conferenceTime, fetchActivity, fetchAttendees, mergeActivity, groupByRegistration,
  itemsSummary, loginUrl, logoutUrl, matches, registerCheckinWorker, saveAttendee, saveItemLine,
} from '../data/checkin2027';

// The check-in app for volunteers (approved mockups "Check-in as an app" and "scan, tick, done"):
// its own bar, no site header or footer, installable. /2027/checkin is the home screen (scan,
// search, counters); a QR code opens ?r=<number>; ?view=all is the arrivals list; ?view=items is
// what was bought and what is still owed, by item and size (approved mockup "hand out item by item");
// ?view=activity is who did what. A bar leads to each (approved mockup "navigation, phone layout,
// who did it"): at the bottom on a phone, under the title bar from 761px.

const REFRESH_MS = 30000;
const BACK_ONLINE_MS = 6000;

// The site's ".App h1, .App h2" rule (serif) outranks a plain class: the app's headings are sans.
const SANS = { fontFamily: 'var(--font-sans)' };
const useSansHeadings = makeStaticStyles({ '.App .checkin-sans': { fontFamily: 'var(--font-sans)' } });

/** "Conference T-shirt · XL" for one row of the items summary. */
const itemName = (r) => [r.name, r.option].filter(Boolean).join(' · ');

const useStyles = makeStyles({
  // The app bar, any banner and (on wider screens) the sections bar stay at the top while scrolling.
  fixedTop: { position: 'sticky', top: 0, zIndex: 30 },
  bar: { backgroundColor: 'var(--blue-950)', color: '#ffffff' },
  barInner: {
    maxWidth: '1200px', boxSizing: 'border-box', ...shorthands.margin('0', 'auto'), ...shorthands.padding('14px', '32px'),
    display: 'flex', alignItems: 'center', flexWrap: 'wrap', ...shorthands.gap('8px', '16px'),
    '@media (max-width: 640px)': { ...shorthands.padding('12px', '16px') },
  },
  // The approved app icon (the NAACUS emblem), the same as on the home screen.
  badge: { width: '32px', height: '32px', flexShrink: 0, display: 'block' },
  home: {
    display: 'inline-flex', alignItems: 'center', ...shorthands.gap('12px'), minHeight: '44px', flexGrow: 1, color: '#ffffff', textDecorationLine: 'none',
    fontSize: '17px', fontWeight: 700,
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--sun-300)', outlineOffset: '2px', ...shorthands.borderRadius('6px') },
  },
  lang: { display: 'flex', alignItems: 'center', ...shorthands.gap('2px'), color: 'rgba(255,255,255,0.5)' },
  langBtn: {
    minWidth: '44px', minHeight: '44px', ...shorthands.border('none'), backgroundColor: 'transparent', color: 'rgba(255,255,255,0.78)',
    fontSize: '14px', fontWeight: 600, cursor: 'pointer', ...shorthands.borderRadius('6px'),
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--sun-300)' },
  },
  langOn: { color: '#ffffff', textDecorationLine: 'underline', textUnderlineOffset: '4px' },
  // ---- home ----
  homeSearch: { ...shorthands.margin('0', '0', '16px') },
  homeLinks: { display: 'flex', flexDirection: 'column', alignItems: 'center', ...shorthands.gap('8px') },
  rowOwed: { backgroundColor: 'var(--sun-50)' },
  owedText: { color: '#6b5a00', fontWeight: 600 },
  hint: {
    ...shorthands.margin('12px', '20px', '16px'), ...shorthands.padding('10px', '14px'), ...shorthands.borderRadius('8px'),
    backgroundColor: 'var(--surface-paper)', fontSize: '14px', color: 'var(--ink-body)', lineHeight: 1.45,
  },
  showPeople: {
    minHeight: '44px', ...shorthands.border('none'), backgroundColor: 'transparent', color: 'var(--blue-700)', fontWeight: 600, fontSize: '14px',
    cursor: 'pointer', textDecorationLine: 'underline', flexShrink: 0,
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', ...shorthands.borderRadius('4px') },
  },
  owedCard: { ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('14px'), ...shorthands.overflow('hidden'), ...shorthands.margin('0', '0', '20px') },
  owedLine: {
    display: 'flex', justifyContent: 'space-between', ...shorthands.gap('12px'), ...shorthands.padding('10px', '16px'),
    ...shorthands.borderTop('1px', 'solid', 'var(--line)'), fontSize: '15px', color: 'var(--ink-strong)',
  },
  owedNum: { fontWeight: 700, color: 'var(--blue-950)', fontVariantNumeric: 'tabular-nums' },
  // ---- all items ----
  wideBlock: { '@media (max-width: 760px)': { display: 'none' } },
  narrowBlock: { display: 'none', '@media (max-width: 760px)': { display: 'block' } },
  num: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  owe: { fontWeight: 700, color: 'var(--blue-950)' },
  rowOpen: { backgroundColor: 'var(--sun-50)' },
  totalRow: { fontWeight: 700 },
  rowButton: {
    ...shorthands.border('none'), backgroundColor: 'transparent', ...shorthands.padding(0), font: 'inherit', color: 'var(--blue-700)', fontWeight: 600,
    cursor: 'pointer', minHeight: '44px', textAlign: 'left',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', ...shorthands.borderRadius('4px') },
  },
  who: {
    backgroundColor: '#fffdf0', ...shorthands.border('1px', 'solid', '#e8d36a'), ...shorthands.borderRadius('10px'),
    ...shorthands.padding('12px', '16px'), ...shorthands.margin('12px', '0', '0'),
  },
  whoTitle: { fontSize: '15px', fontWeight: 700, color: 'var(--blue-950)', ...shorthands.margin('0', '0', '6px') },
  whoList: { listStyleType: 'none', ...shorthands.margin(0), ...shorthands.padding(0) },
  whoLine: {
    display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto 40px', alignItems: 'center', ...shorthands.gap('12px'), minHeight: '44px',
    ...shorthands.borderTop('1px', 'solid', '#f3eccc'), fontSize: '14px', color: 'var(--ink-muted)',
  },
  whoName: { display: 'inline-flex', alignItems: 'center', minHeight: '44px', color: 'var(--blue-700)', fontWeight: 600, overflowWrap: 'anywhere' },
  itemCard: {
    display: 'flex', flexDirection: 'column', ...shorthands.gap('6px'), width: '100%', boxSizing: 'border-box', textAlign: 'left',
    ...shorthands.padding('12px', '16px'), ...shorthands.border('none'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'),
    backgroundColor: '#ffffff', font: 'inherit', cursor: 'pointer', minHeight: '64px',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '-3px' },
  },
  itemCardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', ...shorthands.gap('12px') },
  itemCardName: { fontSize: '16px', fontWeight: 600, color: 'var(--ink-strong)' },
  itemCardOwed: { fontSize: '18px', fontWeight: 700, color: 'var(--blue-950)', fontVariantNumeric: 'tabular-nums' },
  progress: { height: '8px', ...shorthands.borderRadius('4px'), backgroundColor: 'var(--line)', ...shorthands.overflow('hidden') },
  barFill: { display: 'block', height: '100%', backgroundColor: 'var(--leaf-700)' },
  textLink: {
    color: 'var(--blue-700)', fontWeight: 700, fontSize: '16px', minHeight: '44px', display: 'inline-flex', alignItems: 'center',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', ...shorthands.borderRadius('4px') },
  },
  install: { color: 'var(--ink-muted)', fontSize: '14px', textAlign: 'center', maxWidth: '420px', lineHeight: 1.5, ...shorthands.margin('4px', '0', '0') },
  foot: {
    color: 'var(--ink-muted)', fontSize: '13px', ...shorthands.margin('32px', '0', '0'), overflowWrap: 'anywhere', textAlign: 'center',
  },
  footLink: { color: 'var(--ink-body)', fontWeight: 600, minHeight: '44px', display: 'inline-flex', alignItems: 'center' },
  wrap: {
    maxWidth: '1200px', boxSizing: 'border-box', ...shorthands.margin('0', 'auto'), ...shorthands.padding('28px', '32px', '80px'),
    // Room under the last line for the bar fixed at the bottom of a phone.
    '@media (max-width: 760px)': { paddingBottom: 'calc(112px + env(safe-area-inset-bottom))' },
    '@media (max-width: 640px)': { ...shorthands.padding('20px', '16px', 'calc(112px + env(safe-area-inset-bottom))') },
  },
  // ---- sections bar ----
  navBar: {
    position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20, backgroundColor: '#ffffff',
    ...shorthands.borderTop('1px', 'solid', 'var(--line)'), paddingBottom: 'env(safe-area-inset-bottom)',
    '@media (min-width: 761px)': { position: 'static', ...shorthands.borderTop('0'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'), paddingBottom: 0 },
  },
  navInner: {
    display: 'flex', maxWidth: '1200px', boxSizing: 'border-box', ...shorthands.margin('0', 'auto'),
    '@media (min-width: 761px)': { ...shorthands.padding('8px', '32px'), ...shorthands.gap('6px') },
  },
  navLink: {
    position: 'relative', flexGrow: 1, flexBasis: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    ...shorthands.gap('4px'), minHeight: '64px', fontSize: '12px', fontWeight: 600, color: 'var(--ink-muted)', textDecorationLine: 'none',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '-3px', ...shorthands.borderRadius('8px') },
    '@media (min-width: 761px)': {
      flexGrow: 0, flexBasis: 'auto', flexDirection: 'row', ...shorthands.gap('8px'), minHeight: '44px', ...shorthands.padding('0', '16px'),
      ...shorthands.borderRadius('999px'), fontSize: '15px', color: 'var(--ink-body)',
    },
  },
  navOn: {
    color: 'var(--blue-950)',
    '::before': {
      content: '""', position: 'absolute', top: 0, left: '22%', right: '22%', height: '3px', ...shorthands.borderRadius('0', '0', '3px', '3px'),
      backgroundColor: 'var(--blue-700)',
    },
    '@media (min-width: 761px)': { backgroundColor: '#e8eefa', color: 'var(--blue-950)', '::before': { display: 'none' } },
  },
  navIcon: { width: '24px', height: '24px', flexShrink: 0, '@media (min-width: 761px)': { width: '20px', height: '20px' } },
  backLink: {
    display: 'inline-flex', alignItems: 'center', ...shorthands.gap('6px'), minHeight: '44px', ...shorthands.margin('0', '0', '8px'),
    color: 'var(--blue-700)', fontWeight: 600, fontSize: '15px', textDecorationLine: 'none',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', ...shorthands.borderRadius('4px') },
  },
  // ---- who did it ----
  byText: { fontSize: '13px', color: 'var(--leaf-700)', ...shorthands.margin('3px', '0', '0'), overflowWrap: 'anywhere' },
  // ---- filters (arrivals, activity) ----
  chips: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('8px'), ...shorthands.margin('12px', '0', '16px') },
  chip: {
    display: 'inline-flex', alignItems: 'center', ...shorthands.gap('6px'), minHeight: '44px', ...shorthands.padding('0', '14px'),
    ...shorthands.border('1px', 'solid', 'var(--line-control)'), ...shorthands.borderRadius('999px'), backgroundColor: '#ffffff',
    color: 'var(--ink-body)', fontSize: '14px', fontWeight: 600, cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '2px' },
  },
  chipOn: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.borderColor('var(--blue-950)') },
  chipCount: { fontVariantNumeric: 'tabular-nums', opacity: 0.8 },
  // ---- arrivals as cards (below 1024px); the table from 1024px ----
  tableOnly: { '@media (max-width: 1023px)': { display: 'none' } },
  nameCell: { fontWeight: 600 },
  cardsOnly: { '@media (min-width: 1024px)': { display: 'none' } },
  arrCard: { ...shorthands.margin('0', '0', '14px') },
  arrHead: {
    display: 'flex', alignItems: 'center', ...shorthands.gap('8px'), minHeight: '56px', boxSizing: 'border-box', ...shorthands.padding('10px', '16px'),
    backgroundColor: 'var(--surface-paper)', color: 'var(--blue-950)', textDecorationLine: 'none', ...shorthands.borderBottom('1px', 'solid', 'var(--line)'),
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '-3px' },
  },
  arrHeadMain: { flexGrow: 1, minWidth: 0 },
  arrHeadName: { display: 'block', fontSize: '16px', fontWeight: 700, overflowWrap: 'anywhere' },
  arrHeadSub: { display: 'block', fontSize: '13px', color: 'var(--ink-muted)', fontWeight: 400, ...shorthands.margin('2px', '0', '0') },
  arrHeadMeta: { fontSize: '13px', fontWeight: 600, color: 'var(--ink-muted)', whiteSpace: 'nowrap' },
  chev: { color: 'var(--blue-700)', fontWeight: 700, fontSize: '20px', lineHeight: 1 },
  personMain: { minWidth: 0, flexGrow: 1 },
  personDetails: {
    '@media (min-width: 761px)': { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', alignItems: 'center', ...shorthands.gap('16px') },
  },
  // ---- activity ----
  actRow: {
    display: 'grid', gridTemplateColumns: '76px 10px minmax(0, 1fr)', ...shorthands.gap('12px'), alignItems: 'start',
    ...shorthands.padding('12px', '16px'), ...shorthands.borderTop('1px', 'solid', 'var(--line)'),
  },
  actTime: { fontSize: '13px', fontWeight: 700, color: 'var(--ink-body)', fontVariantNumeric: 'tabular-nums', lineHeight: 1.6 },
  actDot: { width: '10px', height: '10px', ...shorthands.borderRadius('50%'), ...shorthands.margin('6px', '0', '0') },
  actText: { fontSize: '15px', color: 'var(--ink-strong)', lineHeight: 1.4, ...shorthands.margin(0), overflowWrap: 'anywhere' },
  actSub: { fontSize: '13px', color: 'var(--ink-muted)', ...shorthands.margin('2px', '0', '0'), overflowWrap: 'anywhere' },
  actLink: { color: 'var(--blue-700)', fontWeight: 600 },
  actNote: { fontSize: '13px', color: 'var(--ink-muted)', lineHeight: 1.45, ...shorthands.margin('12px', '0', '0') },
  narrow: { maxWidth: '560px' },
  h1: { fontFamily: 'var(--font-serif)', fontSize: '32px', color: 'var(--blue-950)', ...shorthands.margin('0', '0', '6px') },
  panel: {
    backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('16px'),
    ...shorthands.padding('24px'), '@media (max-width: 640px)': { ...shorthands.padding('20px') },
  },
  panelTitle: { ...SANS, fontSize: '20px', fontWeight: 700, color: 'var(--blue-950)', ...shorthands.margin('0', '0', '8px') },
  panelText: { color: 'var(--ink-body)', ...shorthands.margin('0', '0', '18px'), lineHeight: 1.5 },
  actions: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('12px'), '@media (max-width: 640px)': { flexDirection: 'column', '& > *': { width: '100%' } } },
  // ---- one registration (phone) ----
  card: { backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('16px'), overflow: 'clip' },
  regHead: { ...shorthands.padding('18px', '20px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)') },
  regNumber: { ...SANS, fontSize: '20px', fontWeight: 700, color: 'var(--blue-950)', ...shorthands.margin(0), overflowWrap: 'anywhere' },
  regSub: { color: 'var(--ink-muted)', fontSize: '14px', ...shorthands.margin('4px', '0', '0') },
  section: {
    ...SANS, fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--ink-muted)',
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
  // Clipped, not a scroll box: the column headings and the page bar then stick to the screen.
  tableWrap: { backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('14px'), overflowX: 'clip' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '15px' },
  th: {
    textAlign: 'left', fontSize: '13px', fontWeight: 600, color: 'var(--ink-muted)', backgroundColor: 'var(--surface-paper)',
    ...shorthands.padding('10px', '12px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'),
    position: 'sticky', top: 'var(--checkin-top, 0px)', zIndex: 2, boxShadow: '0 1px 0 var(--line)',
  },
  // Long names and emails wrap (anywhere also lowers the column's minimum width), so the table never
  // grows past its clipped box and hides the hand-out controls on the right.
  td: { ...shorthands.padding('6px', '12px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'), verticalAlign: 'middle', color: 'var(--ink-strong)', overflowWrap: 'anywhere' },
  wide: { '@media (max-width: 760px)': { display: 'none' } },
  narrowOnly: { display: 'none', '@media (max-width: 760px)': { display: 'block' } },
  group: { backgroundColor: 'var(--surface-paper)' },
  groupLink: { color: 'var(--blue-950)', fontWeight: 700, minHeight: '40px', display: 'inline-flex', alignItems: 'center', overflowWrap: 'anywhere' },
  pill: { display: 'inline-block', ...shorthands.padding('2px', '8px'), ...shorthands.borderRadius('6px'), fontSize: '14px', whiteSpace: 'nowrap' },
  pillLink: { display: 'inline-flex', alignItems: 'center', minHeight: '44px', boxSizing: 'border-box', color: 'var(--blue-700)', textDecorationLine: 'underline' },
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
  // The home screen's main action: full width at every size, as on the phone mockup.
  scanFull: { '@media (min-width: 761px)': { width: '100%', minHeight: '72px', fontSize: '21px' } },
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
  useSansHeadings();
  const { t, i18n } = useTranslation();
  const k = (key, values) => t(`checkin2027.${key}`, values);
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const number = (params.get('r') || '').trim().toUpperCase();
  const listView = !number && params.get('view') === 'all';
  const itemsView = !number && params.get('view') === 'items';
  const activityView = !number && params.get('view') === 'activity';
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
  const [itemsTab, setItemsTab] = useState('owed');
  const [openItem, setOpenItem] = useState(null);
  const [showPeople, setShowPeople] = useState(false);
  const [activity, setActivity] = useState(null);
  const [activityWho, setActivityWho] = useState('all');
  // Height of the fixed top, so column headings stick just under it.
  const headerRef = useRef(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const root = document.documentElement;
    const watch = new ResizeObserver(() => root.style.setProperty('--checkin-top', `${el.offsetHeight}px`));
    watch.observe(el);
    return () => { watch.disconnect(); root.style.removeProperty('--checkin-top'); };
  }, []);
  // Search and pages on every table (approved mockup "Check-in · search and pages on every table"):
  // page numbers on the desk computer, "Show 25 more" on a phone. A new search or filter starts
  // again from the top.
  const [itemsQuery, setItemsQuery] = useState('');
  const [activityQuery, setActivityQuery] = useState('');
  const arrivalsPaging = usePaging(`${tab}|${query}`);
  const itemsPaging = usePaging(`${itemsTab}|${itemsQuery}`);
  const activityPaging = usePaging(`${activityWho}|${activityQuery}`);
  // Checking in the last person can fold the people away (items still owed): the focus, on the
  // switch that just went, moves to the "Show" button that replaces them.
  const showButton = useRef(null);
  const focusShow = useRef(false);
  // Each registration opens folded: a "Show" from the last one doesn't carry over.
  useEffect(() => { setShowPeople(false); focusShow.current = false; }, [number]);
  const [camera, setCamera] = useState(null);
  const scanRef = useRef(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  // The tab that installed the app stays a browser tab: remember the install there too.
  const [justInstalled, setJustInstalled] = useState(false);
  const installed = justInstalled || (typeof window !== 'undefined'
    && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true));
  const touch = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const ios = typeof navigator !== 'undefined'
    && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  // Chrome and Edge offer their own install prompt: shown as a button on the home screen.
  useEffect(() => {
    const offer = (event) => { event.preventDefault(); setInstallPrompt(event); };
    const done = () => { setInstallPrompt(null); setJustInstalled(true); };
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', offer); window.removeEventListener('appinstalled', done); };
  }, []);
  const install = async () => {
    const event = installPrompt;
    setInstallPrompt(null);
    try { await event.prompt(); } catch (error) { /* the browser declined to show it */ }
  };
  const setLanguage = (code) => { i18n.changeLanguage(code); updateLanguageProperty(code); };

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
  // Item lines changed here, by line id: each line keeps its own state, so two switches saved at
  // once, or one failing, never undo each other.
  const localLines = useRef(new Map());
  const withLocal = useCallback((rows, startedAt) => {
    const fresh = (mine) => mine && (mine.savedAt === null || mine.savedAt > startedAt);
    const withLines = (p) => {
      if (!Array.isArray(p.itemLines)) return p;
      const itemLines = p.itemLines.map((l) => {
        const mine = localLines.current.get(l.id);
        return fresh(mine) ? { ...l, ...mine.fields } : l;
      });
      return { ...p, itemLines, itemsGiven: itemLines.every((l) => l.pickedUp) };
    };
    return rows.map((p) => {
      const mine = local.current.get(p.id);
      return withLines(fresh(mine) ? { ...p, ...mine.fields } : p);
    });
  }, []);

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
  }, [number, withLocal]);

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

  // Home and the arrivals list each start with an empty search (links and Back alike).
  useEffect(() => { setQuery(''); setKept(new Set()); }, [listView, itemsView, activityView]);
  // Home, the list and each registration only differ by their query, which the site's own
  // scroll reset ignores: each screen opens at the top.
  useEffect(() => { window.scrollTo(0, 0); }, [listView, itemsView, activityView, number]);
  // Activity: read on opening, then with the same refresh as the lists. A refresh asks only for
  // the rows since shortly before the newest one shown and merges them in; nothing is asked while
  // the screen is hidden (phone locked, another tab), and coming back refreshes at once.
  useEffect(() => {
    if (access.state !== 'ready' || !activityView) return undefined;
    let live = true;
    let current = null;
    setActivity(null);
    // Each read has a number: an answer for an earlier read never replaces a newer one.
    let seq = 0;
    let shown = 0;
    let fullAt = 0;
    const read = () => {
      const mine = ++seq;
      fetchActivity(activityWho === 'mine', activityAfter(current, Date.now() - fullAt)).then((a) => {
        if (live && mine > shown) {
          shown = mine;
          if (a.full) fullAt = Date.now();
          current = mergeActivity(current, a);
          setActivity(current);
        }
      }).catch(() => { if (live && mine > shown) setActivity((a) => a || { error: true }); });
    };
    const visible = () => document.visibilityState !== 'hidden' && navigator.onLine !== false;
    read();
    const timer = window.setInterval(() => { if (visible()) read(); }, REFRESH_MS);
    const back = () => { if (visible()) read(); };
    document.addEventListener('visibilitychange', back);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', back); };
  }, [access.state, activityView, activityWho]);
  useEffect(() => {
    if (!focusShow.current) return;
    focusShow.current = false;
    if (showButton.current) showButton.current.focus();
  }, [people]);

  const found = useCallback((scanned) => { setScanning(false); setCamera(null); navigate(`${CHECKIN_PATH}?r=${scanned}`); }, [navigate]);
  const failed = useCallback((kind) => { setScanning(false); setCamera(kind); }, []);
  const closeScan = useCallback(() => { setScanning(false); window.setTimeout(() => scanRef.current?.focus(), 0); }, []);
  const searchInstead = useCallback(() => {
    setScanning(false);
    window.setTimeout(() => document.getElementById(number ? 'checkin-search' : listView ? 'arrivals-search' : 'home-search')?.focus(), 0);
  }, [number, listView]);

  const update = async (person, patch) => {
    if (!online) return;
    const replace = (row) => (rows) => (rows ? rows.map((p) => (p.id === person.id ? row(p) : p)) : rows);
    setBusy((b) => ({ ...b, [person.id]: true }));
    setSaveError(false);
    setKept((ids) => new Set(ids).add(person.id));
    if (patch.checkedIn === true) focusShow.current = true;
    local.current.set(person.id, { fields: patch, savedAt: null });
    setPeople(replace((p) => ({ ...p, ...patch })));
    try {
      const saved = await saveAttendee(person.id, patch);
      // Merged, not replaced: the answer doesn't carry the item lines.
      const { itemLines, ...fields } = saved;
      local.current.set(person.id, { fields, savedAt: Date.now() });
      setPeople(replace((p) => {
        const row = { ...p, ...fields };
        // The lines shown are the latest: an answer that left earlier can't undo "items given".
        return Array.isArray(row.itemLines) ? { ...row, itemsGiven: row.itemLines.every((l) => l.pickedUp) } : row;
      }));
    } catch (error) {
      local.current.delete(person.id);
      const before = Object.fromEntries(Object.keys(patch).map((key) => [key, person[key]]));
      setPeople(replace((p) => ({ ...p, ...before })));
      if (error.status === 401 || error.status === 403) setAccess(await checkAccess());
      else setSaveError(true);
    } finally {
      setBusy((b) => ({ ...b, [person.id]: false }));
    }
  };

  // One item line handed out: shown at once and saved; only that line changes with the answer.
  const updateLine = async (holder, line, pickedUp) => {
    if (!online) return;
    const key = `line-${line.id}`;
    const setLine = (fields) => setPeople((rows) => (rows ? rows.map((p) => {
      if (p.id !== holder.id || !Array.isArray(p.itemLines)) return p;
      const itemLines = p.itemLines.map((l) => (l.id === line.id ? { ...l, ...fields } : l));
      return { ...p, itemLines, itemsGiven: itemLines.every((l) => l.pickedUp) };
    }) : rows));
    setBusy((b) => ({ ...b, [key]: true }));
    setSaveError(false);
    const optimistic = { pickedUp, pickedUpAt: pickedUp ? new Date().toISOString() : null, pickedUpBy: pickedUp ? access.email || null : null };
    localLines.current.set(line.id, { fields: optimistic, savedAt: null });
    setLine(optimistic);
    try {
      const { line: saved } = await saveItemLine(line.id, pickedUp);
      const fields = { pickedUp: saved.pickedUp, pickedUpAt: saved.pickedUpAt, pickedUpBy: saved.pickedUpBy || null };
      localLines.current.set(line.id, { fields, savedAt: Date.now() });
      setLine(fields);
    } catch (error) {
      localLines.current.delete(line.id);
      setLine({ pickedUp: line.pickedUp, pickedUpAt: line.pickedUpAt, pickedUpBy: line.pickedUpBy || null });
      if (error.status === 401 || error.status === 403) setAccess(await checkAccess());
      else setSaveError(true);
    } finally {
      setBusy((b) => ({ ...b, [key]: false }));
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
  // Who did it: the volunteer's sign-in after the time ("Checked in 8:53 PM · helper@…").
  const withBy = (text, by) => (by ? `${text} · ${by}` : text);
  const moment = (iso) => conferenceMoment(iso, lang);
  const daysOf = (p) => (Array.isArray(p.days) ? p.days : String(p.days || '').split(/[,;\s]+/)).filter(Boolean);
  const passText = (p) => (p.pass === 'day'
    ? [t('registration2027.tickets.day'), daysOf(p).map((d) => formatDayShort(d, lang)).join(', ')].filter(Boolean).join(' · ')
    : '');

  const bar = (
    <div className={styles.bar}>
      <div className={styles.barInner}>
        {/* The app has no browser buttons once installed: the title always leads home. */}
        <Link className={styles.home} to={CHECKIN_PATH}>
          <img className={styles.badge} src="/icons/checkin-bar-96.png" alt="" width="32" height="32" />
          <span>{k('title')}</span>
        </Link>
        <div className={styles.lang} role="group" aria-label={t('header.topBar.language')}>
          <button type="button" lang="en" className={mergeClasses(styles.langBtn, lang === 'en' && styles.langOn)} aria-pressed={lang === 'en'} onClick={() => setLanguage('en')}>EN</button>
          <span aria-hidden="true">|</span>
          <button type="button" lang="fr" className={mergeClasses(styles.langBtn, lang === 'fr' && styles.langOn)} aria-pressed={lang === 'fr'} onClick={() => setLanguage('fr')}>FR</button>
        </div>
      </div>
    </div>
  );

  const section = number || listView ? 'arrivals' : itemsView ? 'items' : activityView ? 'activity' : 'desk';
  const NAV = [
    ['desk', CHECKIN_PATH, <><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3" /><rect x="9" y="9" width="6" height="6" rx="1" /></>],
    ['arrivals', `${CHECKIN_PATH}?view=all`, <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.6" /><path d="M16 14.2c2.8.3 5 2.6 5 5.8" /></>],
    ['items', `${CHECKIN_PATH}?view=items`, <><path d="M8 7V6a4 4 0 0 1 8 0v1" /><path d="M4.5 7h15l-1.2 13H5.7z" /></>],
    ['activity', `${CHECKIN_PATH}?view=activity`, <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>],
  ];
  const navBar = (
    <nav className={styles.navBar} aria-label={k('nav.label')}>
      <div className={styles.navInner}>
        {NAV.map(([key, to, icon]) => (
          <Link key={key} to={to} className={mergeClasses(styles.navLink, section === key && styles.navOn)} aria-current={section === key ? 'page' : undefined}>
            <svg className={styles.navIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{icon}</svg>
            {k(`nav.${key}`)}
          </Link>
        ))}
      </div>
    </nav>
  );

  const message = (title, text, actions) => (
    <div className={mergeClasses(styles.wrap, styles.narrow)}>
      <div className={styles.panel} role="status">
        <h1 className={mergeClasses(styles.panelTitle, 'checkin-sans')}>{title}</h1>
        {text && <p className={styles.panelText}>{text}</p>}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {foot}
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
  const cameraNotice = (search) => camera && (
    <div className={mergeClasses(styles.panel, styles.camera)} role="alert">
      <h2 className={mergeClasses(styles.panelTitle, 'checkin-sans')}>{k(camera === 'blocked' ? 'cameraBlockedTitle' : 'cameraMissingTitle')}</h2>
      <p className={styles.panelText} style={search ? undefined : { marginBottom: 0 }}>{k(camera === 'blocked' ? 'cameraBlockedText' : 'cameraMissingText')}</p>
      {search}
    </div>
  );
  const foot = access.email && (
    <p className={styles.foot}>
      {k('signedInAs', { email: access.email })}
      <span aria-hidden="true">{' · '}</span>
      <a className={styles.footLink} href={logoutUrl(here)}>{k('signOut')}</a>
    </p>
  );

  let body;
  // Activity has its own loading and error states: it doesn't wait for the attendee list.
  if (access.state === 'ready' && activityView) {
    body = activityScreen();
  } else if (access.state === 'loading' || (access.state === 'ready' && people === null && !loadError)) {
    body = message(k('loading'));
  } else if (access.state === 'signin') {
    body = message(k('signInTitle'), k('signInText'), <Button href={loginUrl(here)}>{k('signIn')}</Button>);
  } else if (access.state === 'denied') {
    body = message(k('deniedTitle'), k('deniedText', { email: access.email }), <Button variant="secondary" href={logoutUrl(loginUrl(here))}>{k('signInOther')}</Button>);
  } else if (access.state === 'error' || loadError) {
    body = message(k('error'), null, <Button onClick={() => { setLoadError(false); if (access.state === 'ready') { setPeople(null); load(); } else checkAccess().then(setAccess); }}>{k('retry')}</Button>);
  } else if (number) {
    body = registration();
  } else if (listView) {
    body = arrivals();
  } else if (itemsView) {
    body = allItems();
  } else {
    body = home();
  }

  // A search field above a table (All items, Activity): same look as the arrivals search.
  function tableSearch(id, value, onChange, placeholder) {
    return (
      <div className={styles.tools}>
        <div className={styles.toolSearch}>
          <label htmlFor={id} className="visually-hidden">{placeholder}</label>
          <input id={id} className={styles.input} type="search" value={value} placeholder={placeholder} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
        </div>
      </div>
    );
  }
  function searchHit(q, ...values) {
    const fold = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const needle = fold(q).trim();
    return !needle || values.some((v) => fold(v).includes(needle));
  }

  // Plain render functions (not components), so the search field keeps focus while typing.
  function searchBox(id, list, onPick, loadOnFocus = onPick) {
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
          onFocus={loadOnFocus ? loadEveryone : undefined}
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
            <h1 className={mergeClasses(styles.panelTitle, 'checkin-sans')}>{k('notFoundTitle')}</h1>
            <p className={styles.panelText}>{k('notFoundText')}</p>
            {searchBox('checkin-search', everyone, true)}
          </div>
          {foot}
        </div>
      );
    }
    const first = people[0];
    const arrived = people.filter((p) => p.checkedIn).length;
    const itemsHolder = people.find((p) => p.itemLines?.length) || people.find((p) => p.itemsToHandOut);
    const lines = itemsHolder?.itemLines || [];
    const given = lines.filter((l) => l.pickedUp).length;
    const owed = lines.length - given;
    const everyoneHere = arrived === people.length;
    // Back another day for what was missing: what's still owed comes first, the people fold away.
    const itemsFirst = everyoneHere && owed > 0;
    const allDone = everyoneHere && (!itemsHolder || (lines.length ? owed === 0 : itemsHolder.itemsGiven));
    const flagOwed = given > 0 || itemsFirst;
    const lineText = (l) => `${l.quantity} × ${l.label}`;
    const itemsBlock = itemsHolder && (lines.length ? (
      <>
        <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('itemsProgress', { given, count: lines.length })}</h2>
        {(itemsFirst ? [...lines].sort((a, b) => Number(a.pickedUp) - Number(b.pickedUp)) : lines).map((l) => (
          <div key={l.id} className={mergeClasses(styles.row, flagOwed && !l.pickedUp && styles.rowOwed)}>
            <div>
              <p className={styles.rowName}>{lineText(l)}</p>
              <p className={mergeClasses(styles.rowSub, flagOwed && !l.pickedUp && styles.owedText)}>
                {l.pickedUp ? withBy(k('handedOutAt', { time: moment(l.pickedUpAt) }), l.pickedUpBy) : flagOwed ? k('stillOwed') : k('itemsPaid')}
              </p>
            </div>
            <Switch locked={!online} on={l.pickedUp} busy={busy[`line-${l.id}`]} label={k('lineSwitchLabel', { item: lineText(l) })} onChange={(on) => updateLine(itemsHolder, l, on)} />
          </div>
        ))}
        {given > 0 && owed > 0 && <p className={styles.hint}>{k('outOfSize')}</p>}
      </>
    ) : (
      <>
        <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('itemsTitle')}</h2>
        <div className={styles.row}>
          <div>
            <p className={styles.rowName}>{itemsHolder.itemsToHandOut}</p>
            <p className={styles.rowSub}>{itemsHolder.itemsGiven ? withBy(k('itemsGivenAt', { time: time(itemsHolder.itemsGivenAt) }), itemsHolder.itemsGivenBy) : k('itemsPaid')}</p>
          </div>
          <Switch locked={!online} on={Boolean(itemsHolder.itemsGiven)} busy={busy[itemsHolder.id]} label={k('itemsGiven')} onChange={(on) => update(itemsHolder, { itemsGiven: on })} />
        </div>
      </>
    ));
    const lastPerson = people.filter((p) => p.checkedInAt).sort((a, b) => String(a.checkedInAt).localeCompare(String(b.checkedInAt))).pop();
    const lastIn = lastPerson?.checkedInAt;
    const peopleBlock = itemsFirst && !showPeople ? (
      <>
        <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('people', { here: arrived, count: people.length })}</h2>
        <div className={styles.row}>
          <div>
            <p className={styles.rowName}>{people.map((p) => p.firstName).join(', ')}</p>
            <p className={styles.rowSub}>{withBy(k('everyoneArrived', { time: moment(lastIn) }), lastPerson?.checkedInBy)}</p>
          </div>
          <button ref={showButton} type="button" className={styles.showPeople} aria-expanded="false" onClick={() => setShowPeople(true)}>{k('showPeople')}</button>
        </div>
      </>
    ) : (
      <>
        <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('people', { here: arrived, count: people.length })}</h2>
        {people.map((p) => (
          <div key={p.id} className={styles.row}>
            <div>
              <p className={styles.rowName}>{p.fullName}</p>
              <p className={styles.rowSub}>
                {p.checkedIn
                  ? withBy(k('checkedInAt', { time: time(p.checkedInAt) }), p.checkedInBy)
                  : [typeName(p), passText(p), p.badgeName && p.badgeName !== p.firstName ? k('badge', { name: p.badgeName }) : '', dietText(p)].filter(Boolean).join(' · ')}
              </p>
            </div>
            <Switch locked={!online} on={Boolean(p.checkedIn)} busy={busy[p.id]} label={k('switchLabel', { name: p.fullName })} onChange={(on) => update(p, { checkedIn: on })} />
          </div>
        ))}
      </>
    );
    const notes = people.flatMap((p) => [p.dietaryNote, p.accessibility].filter(Boolean).map((note) => ({ id: `${p.id}-${note}`, text: k('note', { name: p.firstName, note }) })));
    return (
      <div className={mergeClasses(styles.wrap, styles.narrow)}>
        <Link className={styles.backLink} to={`${CHECKIN_PATH}?view=all`} aria-label={k('backToArrivals')}>
          <span aria-hidden="true">‹</span>
          {k('nav.arrivals')}
        </Link>
        {saveError && <p className={styles.alert} role="alert">{k('notSaved')}</p>}
        {cameraNotice()}
        <div className={styles.card}>
          <div className={styles.regHead}>
            <h1 className={mergeClasses(styles.regNumber, 'checkin-sans')}>{first.orderNumber}</h1>
            <p className={styles.regSub}>{allDone ? k('allDone') : itemsFirst ? k('everyoneOwed', { count: owed }) : `${first.fullName} · ${k('paid')}`}</p>
          </div>
          {itemsFirst ? <>{itemsBlock}{peopleBlock}</> : <>{peopleBlock}{itemsBlock}</>}
          {notes.map((n) => <p key={n.id} className={styles.note}>{n.text}</p>)}
          <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('searchTitle')}</h2>
          <div className={styles.search}>{searchBox('checkin-search', everyone, true)}</div>
        </div>
        <div className={styles.belowCol}>
          {scanButton(k('scanNext'), styles.scanNext)}
        </div>
        {foot}
      </div>
    );
  }

  // Home screen (approved mockup "Opens full-screen on the desk"): scan, search, counters.
  function home() {
    const arrived = people.filter((p) => p.checkedIn).length;
    const itemsLeft = people.filter((p) => p.itemsToHandOut && !p.itemsGiven).length;
    const search = searchBox('home-search', people, true, false);
    const summary = itemsSummary(people);
    const owedRows = summary.filter((r) => r.owed > 0);
    return (
      <div className={mergeClasses(styles.wrap, styles.narrow)}>
        <h1 className="visually-hidden">{k('title')}</h1>
        {scanButton(k('scan'), styles.scanFull)}
        {camera ? cameraNotice(search) : <div className={styles.homeSearch}>{search}</div>}
        <div className={styles.counters}>
          <div className={styles.counter}><span className={styles.counterValue}>{arrived}</span><span className={styles.counterLabel}>{k('counters.arrived')}</span></div>
          <div className={styles.counter}><span className={styles.counterValue}>{people.length - arrived}</span><span className={styles.counterLabel}>{k('counters.notArrived')}</span></div>
          <div className={styles.counter}><span className={styles.counterValue}>{itemsLeft}</span><span className={styles.counterLabel}>{k('counters.items')}</span></div>
        </div>
        {summary.length > 0 && (
          <div className={styles.owedCard}>
            <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('stillOwedTitle')}</h2>
            {owedRows.length ? owedRows.slice(0, 4).map((r) => (
              <div key={r.key} className={styles.owedLine}><span>{itemName(r)}</span><span className={styles.owedNum}>{r.owed}</span></div>
            )) : <div className={styles.owedLine}><span>{k('noneOwed')}</span></div>}
          </div>
        )}
        <div className={styles.homeLinks}>
          {!installed && installPrompt && <Button variant="secondary" onClick={install}>{k('installButton')}</Button>}
          {!installed && !installPrompt && touch && <p className={styles.install}>{k(ios ? 'installIos' : 'installOther')}</p>}
        </div>
        {foot}
      </div>
    );
  }

  // All items (approved mockup "items still owed, by size"): a table on the desk computer, cards
  // on a phone; open a line to see who is still owed it.
  function allItems() {
    const rows = itemsSummary(people);
    const shown = (itemsTab === 'owed' ? rows.filter((r) => r.owed > 0) : rows).filter((r) => searchHit(itemsQuery, r.name, r.option, itemName(r)));
    const view = itemsPaging.view(shown);
    const sum = (key) => shown.reduce((n, r) => n + r[key], 0);
    const toggle = (key) => setOpenItem((open) => (open === key ? null : key));
    const whoFor = (r) => (
      <div className={styles.who} id={`who-${r.key}`}>
        <h2 className={mergeClasses(styles.whoTitle, 'checkin-sans')}>{k('whoOwed', { item: itemName(r), count: r.owed })}</h2>
        <ul className={styles.whoList}>
          {r.owedBy.map((o) => (
            <li key={`${o.number}-${o.name}`} className={styles.whoLine}>
              <Link className={styles.whoName} to={`${CHECKIN_PATH}?r=${o.number}`}>{o.name}</Link>
              <span>{o.number}</span>
              <span className={styles.num}>{o.quantity}</span>
            </li>
          ))}
        </ul>
      </div>
    );
    // Only a row on this page: its details go when another page is shown.
    const open = view.rows.find((r) => r.key === openItem && r.owed > 0);
    return (
      <div className={styles.wrap}>
        <h1 className={styles.h1}>{k('allItems')}</h1>
        <p className={styles.updated}>{updatedAt ? k('itemsLead', { time: time(updatedAt) }) : ''}</p>
        <div className={styles.tabs} role="group" aria-label={k('showLabel')} style={{ marginTop: 16 }}>
          {['owed', 'all'].map((key) => (
            <button key={key} type="button" aria-pressed={itemsTab === key} className={mergeClasses(styles.tab, itemsTab === key && styles.tabOn)} onClick={() => { setItemsTab(key); setOpenItem(null); }}>
              {k(`itemsTabs.${key}`)}
            </button>
          ))}
        </div>
        {rows.length > 0 && tableSearch('items-search', itemsQuery, (v) => { setItemsQuery(v); setOpenItem(null); }, k('itemsSearch'))}
        {itemsQuery.trim() && <p className={styles.updated} role="status">{k('paging.match', { count: shown.length, unit: k('paging.units.lines', { count: shown.length }) })}</p>}
        {!shown.length ? <p className={styles.empty}>{itemsQuery.trim() ? k('empty') : k(rows.length ? 'noneOwed' : 'noItems')}</p> : (
          <>
            <div className={mergeClasses(styles.tableWrap, styles.wideBlock)}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.th} scope="col">{k('itemCols.item')}</th>
                    <th className={styles.th} scope="col">{k('itemCols.size')}</th>
                    <th className={mergeClasses(styles.th, styles.num)} scope="col">{k('itemCols.bought')}</th>
                    <th className={mergeClasses(styles.th, styles.num)} scope="col">{k('itemCols.given')}</th>
                    <th className={mergeClasses(styles.th, styles.num)} scope="col">{k('itemCols.owed')}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((r) => (
                    <tr key={r.key} className={openItem === r.key ? styles.rowOpen : undefined}>
                      <td className={styles.td}>
                        {r.owed > 0
                          ? <button type="button" className={styles.rowButton} aria-expanded={openItem === r.key} aria-controls={`who-${r.key}`} onClick={() => toggle(r.key)}><Highlight text={r.name} query={itemsQuery} /></button>
                          : <Highlight text={r.name} query={itemsQuery} />}
                      </td>
                      <td className={styles.td}><Highlight text={r.option} query={itemsQuery} /></td>
                      <td className={mergeClasses(styles.td, styles.num)}>{r.bought}</td>
                      <td className={mergeClasses(styles.td, styles.num)}>{r.given}</td>
                      <td className={mergeClasses(styles.td, styles.num, styles.owe)}>{r.owed}</td>
                    </tr>
                  ))}
                  <tr className={styles.totalRow}>
                    <td className={styles.td}>{k('itemCols.total')}</td>
                    <td className={styles.td} />
                    <td className={mergeClasses(styles.td, styles.num)}>{sum('bought')}</td>
                    <td className={mergeClasses(styles.td, styles.num)}>{sum('given')}</td>
                    <td className={mergeClasses(styles.td, styles.num, styles.owe)}>{sum('owed')}</td>
                  </tr>
                </tbody>
              </table>
              <Pager view={view} paging={itemsPaging} unit="lines" k={k} label={k('paging.pages')} />
            </div>
            {open && <div className={styles.wideBlock}>{whoFor(open)}</div>}
            <div className={mergeClasses(styles.card, styles.narrowBlock)}>
              {view.rows.map((r) => (
                <div key={r.key}>
                  <button
                    type="button"
                    className={mergeClasses(styles.itemCard, openItem === r.key && styles.rowOpen)}
                    aria-expanded={r.owed > 0 ? openItem === r.key : undefined}
                    disabled={r.owed === 0}
                    onClick={() => toggle(r.key)}
                  >
                    <span className={styles.itemCardTop}><span className={styles.itemCardName}><Highlight text={itemName(r)} query={itemsQuery} /></span><span className={styles.itemCardOwed}>{r.owed}</span></span>
                    <span className={styles.progress} aria-hidden="true"><span className={styles.barFill} style={{ width: `${r.bought ? Math.round((100 * r.given) / r.bought) : 0}%` }} /></span>
                    <span className={styles.rowSub}>{k('linesGiven', { given: r.given, count: r.bought })}</span>
                  </button>
                  {openItem === r.key && r.owed > 0 && <div style={{ padding: '0 12px 12px' }}>{whoFor(r)}</div>}
                </div>
              ))}
              <Pager view={view} paging={itemsPaging} unit="lines" k={k} label={k('paging.pages')} />
            </div>

          </>
        )}
        {foot}
      </div>
    );
  }

  // Activity (approved mockup): who did what, newest first, undone changes included.
  function activityScreen() {
    const DOT = { checkedIn: 'var(--leaf-700)', itemsGiven: 'var(--leaf-700)', itemHandedOut: 'var(--blue-700)' };
    // "Only me" is chosen by the server, before its limit.
    const all = activity?.activity || [];
    const rows = all.filter((a) => searchHit(activityQuery, a.person, a.item, a.orderNumber, a.by, k(`activity.${a.action}`, { person: a.person, item: a.item })));
    const view = activityPaging.view(rows);
    let list;
    if (!activity) list = <p className={styles.empty} role="status">{k('loading')}</p>;
    else if (activity.error) list = <p className={styles.empty} role="alert">{k('error')}</p>;
    else if (!activity.available) list = <p className={styles.empty}>{k('activity.notSetUp')}</p>;
    else if (!rows.length) list = <p className={styles.empty}>{k(all.length ? 'empty' : 'activity.empty')}</p>;
    else {
      list = view.rows.map((a) => (
        <div key={a.id} className={styles.actRow}>
          <span className={styles.actTime}>{moment(a.at)}</span>
          <span className={styles.actDot} style={{ backgroundColor: DOT[a.action] || '#b45309' }} aria-hidden="true" />
          <div>
            <p className={styles.actText}><Highlight text={k(`activity.${a.action}`, { person: a.person, item: a.item })} query={activityQuery} /></p>
            <p className={styles.actSub}>
              <Link className={styles.actLink} to={`${CHECKIN_PATH}?r=${a.orderNumber}`}><Highlight text={a.orderNumber} query={activityQuery} /></Link>
              {' · '}<Highlight text={a.by} query={activityQuery} />
            </p>
          </div>
        </div>
      ));
    }
    return (
      <div className={mergeClasses(styles.wrap, styles.narrow)}>
        <h1 className={styles.h1}>{k('nav.activity')}</h1>
        <div className={styles.chips} role="group" aria-label={k('showLabel')}>
          {['all', 'mine'].map((key) => (
            <button key={key} type="button" aria-pressed={activityWho === key} className={mergeClasses(styles.chip, activityWho === key && styles.chipOn)} onClick={() => setActivityWho(key)}>
              {k(`activity.${key}`)}
            </button>
          ))}
        </div>
        {activity?.available && all.length > 0 && tableSearch('activity-search', activityQuery, setActivityQuery, k('activitySearch'))}
        {activityQuery.trim() && <p className={styles.updated} role="status">{k('paging.match', { count: rows.length, unit: k('paging.units.changes', { count: rows.length }) })}</p>}
        <div className={styles.card}>
          <div aria-live="polite">{list}</div>
          <Pager view={view} paging={activityPaging} unit="changes" k={k} label={k('paging.pages')} />
        </div>
        {activity?.truncated && <p className={styles.actNote}>{k('activity.truncated', { count: rows.length })}</p>}
        {activity?.available && <p className={styles.actNote}>{k('activity.kept')}</p>}
        {foot}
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
    const view = arrivalsPaging.view(groups);
    const counts = { desk: people.length, notArrived: people.length - arrived, arrived, itemsNotGiven: itemsLeft };
    const details = (p) => [typeName(p), passText(p), p.parish, dietText(p)].filter(Boolean).join(' · ');
    // Below 1024px: one card per registration, one line per person (nothing cut off or scrolled).
    const cards = (
      <div className={styles.cardsOnly}>
        {groups.length ? view.rows.map((g) => {
          const all = byNumber[g.number] || g.people;
          const holder = all.find((p) => p.itemLines?.length);
          const itemsText = holder ? k('linesGiven', { given: holder.itemLines.filter((l) => l.pickedUp).length, count: holder.itemLines.length }) : '';
          return (
            <section key={g.number} className={mergeClasses(styles.card, styles.arrCard)} aria-label={`${g.number} · ${all[0].fullName}`}>
              <Link className={styles.arrHead} to={`${CHECKIN_PATH}?r=${g.number}`}>
                <span className={styles.arrHeadMain}>
                  <span className={styles.arrHeadName}><Highlight text={all[0].fullName} query={query} /></span>
                  <span className={styles.arrHeadSub}><Highlight text={[g.number, itemsText].filter(Boolean).join(' · ')} query={query} /></span>
                </span>
                <span className={styles.arrHeadMeta}>{k('groupHere', { here: all.filter((p) => p.checkedIn).length, count: all.length })}</span>
                <span className={styles.chev} aria-hidden="true">›</span>
              </Link>
              {g.people.map((p) => (
                <div key={p.id} className={styles.row}>
                  <div className={mergeClasses(styles.personMain, styles.personDetails)}>
                    <div>
                      <p className={styles.rowName}><Highlight text={p.fullName} query={query} /></p>
                      <p className={styles.rowSub}>{details(p)}</p>
                    </div>
                    {p.checkedIn
                      ? <p className={styles.byText}>{withBy(k('checkedInAt', { time: time(p.checkedInAt) }), p.checkedInBy)}</p>
                      : <span />}
                  </div>
                  <Switch locked={!online} on={Boolean(p.checkedIn)} busy={busy[p.id]} label={k('switchLabel', { name: p.fullName })} onChange={(on) => update(p, { checkedIn: on })} />
                </div>
              ))}
              {g.people.filter((p) => !p.itemLines?.length && p.itemsToHandOut).map((p) => (
                <div key={`items-${p.id}`} className={styles.row}>
                  <div className={styles.personMain}>
                    <p className={styles.rowName}>{p.itemsToHandOut}</p>
                    <p className={styles.rowSub}>{p.itemsGiven ? withBy(k('itemsGivenAt', { time: time(p.itemsGivenAt) }), p.itemsGivenBy) : k('itemsPaid')}</p>
                  </div>
                  <Switch locked={!online} on={Boolean(p.itemsGiven)} busy={busy[p.id]} label={k('itemsGivenFor', { name: p.fullName })} onChange={(on) => update(p, { itemsGiven: on })} />
                </div>
              ))}
            </section>
          );
        }) : <p className={mergeClasses(styles.card, styles.empty)}>{k('empty')}</p>}
        <Pager view={view} paging={arrivalsPaging} unit="registrations" k={k} label={k('paging.pages')} standalone />
      </div>
    );
    return (
      <div className={styles.wrap}>
        <h1 className={styles.h1}>{k('nav.arrivals')}</h1>
        <div className={styles.chips} role="group" aria-label={k('showLabel')}>
          {Object.keys(filters).map((key) => (
            <button key={key} type="button" aria-pressed={tab === key} className={mergeClasses(styles.chip, tab === key && styles.chipOn)} onClick={() => { setTab(key); setKept(new Set()); }}>
              {k(`tabs.${key}`)}
              <span className={styles.chipCount}>{counts[key]}</span>
            </button>
          ))}
        </div>
        {saveError && <p className={styles.alert} role="alert">{k('notSaved')}</p>}
        <div className={styles.tools}>
          <div className={styles.toolSearch}>{searchBox('arrivals-search', people, false)}</div>
          {updatedAt && <span className={styles.updated} aria-live="polite">{k('updated', { time: time(updatedAt) })}</span>}
        </div>
        {query.trim() && <p className={styles.updated} role="status" style={{ margin: '-8px 0 12px' }}>{k('paging.match', { count: groups.length, unit: k('paging.units.registrations', { count: groups.length }) })}</p>}
        {cards}
        <div className={mergeClasses(styles.tableWrap, styles.tableOnly)} role="region" aria-label={k(`tabs.${tab}`)} tabIndex={-1}>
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
                  <th className={styles.th} scope="col">{k('columns.by')}</th>
                  <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.items')}</th>
                  <th className={styles.th} scope="col">{k('columns.itemsGiven')}</th>
                </tr>
              </thead>
              <tbody>
                {view.rows.map((g) => {
                  const all = byNumber[g.number] || g.people;
                  return (
                    <React.Fragment key={g.number}>
                      <tr className={styles.group}>
                        <td className={styles.td} colSpan={9}>
                          <Link className={styles.groupLink} to={`${CHECKIN_PATH}?r=${g.number}`}>
                            <Highlight text={`${g.number} · ${all[0].fullName} · ${k('groupHere', { here: all.filter((p) => p.checkedIn).length, count: all.length })}`} query={query} />
                          </Link>
                        </td>
                      </tr>
                      {g.people.map((p) => (
                        <tr key={p.id}>
                          <td className={mergeClasses(styles.td, styles.nameCell)}>
                            <Highlight text={p.fullName} query={query} />
                          </td>
                          <td className={mergeClasses(styles.td, styles.wide)}><Highlight text={p.badgeName} query={query} /></td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{[typeName(p), passText(p)].filter(Boolean).join(' · ')}</td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{p.parish}</td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{dietText(p)}</td>
                          <td className={styles.td}>
                            <span className={styles.cellFlex}>
                              <Switch locked={!online} on={Boolean(p.checkedIn)} busy={busy[p.id]} label={k('switchLabel', { name: p.fullName })} onChange={(on) => update(p, { checkedIn: on })} />
                              {p.checkedIn && <span className={mergeClasses(styles.pill, styles.pillOn)}>{time(p.checkedInAt)}</span>}
                            </span>
                          </td>
                          <td className={mergeClasses(styles.td, styles.updated)}>{p.checkedIn ? p.checkedInBy : ''}</td>
                          <td className={mergeClasses(styles.td, styles.wide)}>{p.itemsToHandOut}</td>
                          <td className={styles.td}>
                            {p.itemLines?.length ? (
                              // Handed out line by line on the registration screen.
                              <Link className={mergeClasses(styles.pill, styles.pillLink, p.itemLines.every((l) => l.pickedUp) && styles.pillOn)} to={`${CHECKIN_PATH}?r=${p.orderNumber}`}>
                                {k('linesGiven', { given: p.itemLines.filter((l) => l.pickedUp).length, count: p.itemLines.length })}
                              </Link>
                            ) : p.itemsToHandOut && (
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
          <Pager view={view} paging={arrivalsPaging} unit="registrations" k={k} label={k('paging.pages')} />
        </div>
        {foot}
      </div>
    );
  }

  return (
    <>
      {/* The top stays fixed while the page scrolls; tables pin their column headings under it. */}
      <div ref={headerRef} className={styles.fixedTop}>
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
      {/* Always there once signed in: its links don't depend on the attendee list. */}
      {access.state === 'ready' && navBar}
      </div>
      {body}
      {scanning && <CheckinScanner onFound={found} onFail={failed} onClose={closeScan} onSearch={searchInstead} />}
    </>
  );
}
