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
import { BadgePreview, SLOTS, badgeKind, needsBadge, printBadges, printTest, useBadgePrinter } from '../components/checkin/BadgePrint';
import DiocesePicker from '../components/outreach/DiocesePicker';
import {
  CHECKIN_PATH, REGISTRATION_NUMBER_RE, applyCheckinAppTags, checkAccess, activityAfter, conferenceMoment, conferenceTime, fetchActivity, fetchAttendees, mergeActivity, groupByRegistration,
  itemsSummary, loginUrl, logoutUrl, matches, registerCheckinWorker, saveAttendee, saveDetails, saveItemLine,
} from '../data/checkin2027';

// A badge prints only once the person is checked in.
const printable = (p) => Boolean(p.checkedIn) && needsBadge(p);
const newPrintId = () => (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);

// The check-in app for volunteers (approved mockups "Check-in as an app" and "scan, tick, done"):
// its own bar, no site header or footer, installable. /2027/checkin is the home screen (scan,
// search, counters); a QR code opens ?r=<number>; ?view=all is the arrivals list; ?view=items is
// what was bought and what is still owed, by item and size (approved mockup "hand out item by item");
// ?view=activity is who did what. A bar leads to each (approved mockup "navigation, phone layout,
// who did it"): at the bottom on a phone, under the title bar from 761px.

const REFRESH_MS = 30000;
// The desk computer that prints badges looks for new check-ins (from any phone) this often.
const PRINT_POLL_MS = 10000;
const STATION_KEY = 'naacus-checkin-station';
const STATIONS = ['arrivals', 'badges', 'items'];
const REASON_KEYS = ['lost', 'damaged', 'details', 'printing', 'other'];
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
  // ---- stations (approved: one station at a time, chosen per device) ----
  stationChip: {
    display: 'inline-flex', alignItems: 'center', ...shorthands.gap('6px'), minHeight: '44px', ...shorthands.padding('0', '14px'),
    ...shorthands.border('none'), ...shorthands.borderRadius('999px'), backgroundColor: 'rgba(255,255,255,0.14)', color: '#ffffff',
    fontSize: '13px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
    ':hover': { backgroundColor: 'rgba(255,255,255,0.22)' },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--sun-300)' },
  },
  stationPanel: {
    width: '100%', maxWidth: '420px', boxSizing: 'border-box', ...shorthands.padding('16px', '20px', '8px'),
    backgroundColor: '#ffffff', ...shorthands.borderRadius('0', '0', '16px', '16px'), boxShadow: '0 12px 30px rgba(4, 26, 71, 0.2)',
  },
  stationPanelWrap: {
    position: 'absolute', left: 0, right: 0, maxWidth: '1200px', boxSizing: 'border-box', ...shorthands.margin('0', 'auto'), ...shorthands.padding('0', '32px'),
    display: 'flex', justifyContent: 'flex-end', '@media (max-width: 640px)': { ...shorthands.padding('0', '16px'), justifyContent: 'stretch' },
  },
  stationTitle: { ...shorthands.margin(0), fontSize: '17px', color: 'var(--blue-950)' },
  stationLead: { ...shorthands.margin('2px', '0', '8px'), fontSize: '13px', color: 'var(--ink-muted)' },
  stationRow: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', ...shorthands.gap('12px'), ...shorthands.padding('10px', '0'),
    ...shorthands.borderTop('1px', 'solid', 'var(--line)'),
  },
  stationCurrent: { color: 'var(--blue-700)', fontWeight: 700, fontSize: '13px' },
  stationGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', ...shorthands.gap('8px'), ...shorthands.margin('8px', '0', '14px') },
  stationOpt: {
    textAlign: 'left', minHeight: '64px', ...shorthands.padding('10px', '12px'), ...shorthands.border('1.5px', 'solid', '#C9CEDD'), ...shorthands.borderRadius('12px'),
    backgroundColor: '#ffffff', color: 'var(--ink-muted)', fontSize: '13px', lineHeight: 1.4, cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '2px' },
    '&:last-child': { gridColumn: '1 / -1' },
  },
  stationOptOn: { ...shorthands.border('2px', 'solid', 'var(--blue-700)'), backgroundColor: '#F5F8FF' },
  stationOptName: { display: 'block', fontSize: '15px', fontWeight: 700, color: 'var(--ink-strong)' },
  stationNext: { ...shorthands.margin('8px', '20px', '14px'), ...shorthands.padding('10px', '12px'), ...shorthands.borderRadius('10px'), backgroundColor: '#EEF3FB', color: 'var(--blue-950)', fontSize: '14px', lineHeight: 1.45 },
  stationWarn: { ...shorthands.margin('8px', '20px', '14px'), ...shorthands.padding('10px', '12px'), ...shorthands.borderRadius('10px'), backgroundColor: '#FFF9D6', fontSize: '14px', lineHeight: 1.45 },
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
  // Badges (approved mockup "Check-in desk · printing badges").
  printedText: { color: '#1e6b34', fontWeight: 600 },
  badgeAll: { display: 'grid', ...shorthands.padding('12px', '20px', '16px') },
  badgeInfo: {
    ...shorthands.margin('12px', '0', '0'), ...shorthands.padding('12px', '14px'), ...shorthands.borderRadius('12px'),
    backgroundColor: '#EEF4FF', color: '#0b2e73', fontSize: '14px', fontWeight: 600,
  },
  sentNote: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', ...shorthands.gap('0', '14px') },
  badgeSent: {
    ...shorthands.margin('12px', '0', '0'), ...shorthands.padding('12px', '14px'), ...shorthands.borderRadius('12px'),
    backgroundColor: '#E8F3EA', color: '#1e4d29', fontSize: '14px', fontWeight: 600,
  },
  sheetGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', ...shorthands.gap('8px'), ...shorthands.padding('6px', '20px', '4px') },
  slot: {
    minHeight: '52px', ...shorthands.borderRadius('8px'), ...shorthands.border('1.5px', 'dashed', '#b8bfd3'), backgroundColor: '#ffffff',
    color: 'var(--ink-muted)', fontWeight: 700, fontSize: '14px', cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '2px' },
  },
  slotUsed: {
    backgroundImage: 'repeating-linear-gradient(135deg, #eef0f5 0 6px, #e3e6ee 6px 12px)', ...shorthands.borderStyle('solid'),
    ...shorthands.borderColor('#e3e6ee'), color: '#7a8197',
  },
  slotNext: { ...shorthands.border('2.5px', 'solid', 'var(--blue-700)'), color: 'var(--blue-700)', backgroundColor: '#EEF4FF' },
  printerHelp: { fontSize: '13px', color: 'var(--ink-muted)', ...shorthands.margin('6px', '20px', '0'), lineHeight: 1.5 },
  printerButtons: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('10px'), ...shorthands.padding('12px', '20px', '16px') },
  // Arrivals: fold each family; checked-in people without a badge wait to print (one button prints them all).
  foldBtn: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '44px', height: '44px', flexShrink: 0,
    ...shorthands.border('none'), backgroundColor: 'transparent', cursor: 'pointer', ...shorthands.padding(0),
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', ...shorthands.borderRadius('8px') },
  },
  foldBox: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', ...shorthands.borderRadius('6px'),
    backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', '#cfd4e2'), color: 'var(--blue-700)', fontSize: '13px',
  },
  arrHeadRow: {
    display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-paper)', ...shorthands.borderBottom('1px', 'solid', 'var(--line)'),
    ...shorthands.padding('0', '0', '0', '6px'),
  },
  arrHeadLink: { flexGrow: 1, minWidth: 0, ...shorthands.borderBottom('none'), ...shorthands.padding('10px', '16px', '10px', '4px') },
  groupCell: { display: 'flex', alignItems: 'center', ...shorthands.gap('4px'), flexWrap: 'wrap' },
  groupMeta: { color: 'var(--ink-muted)', fontWeight: 500 },
  // Words stay whole ("Adult", not "Adul t"); long emails in By still break.
  keepWords: { overflowWrap: 'normal', wordBreak: 'normal' },
  pushRight: { marginLeft: 'auto' },
  toolsStart: { justifyContent: 'flex-start', ...shorthands.gap('8px', '16px'), ...shorthands.margin('0', '0', '12px') },
  waitBlock: { ...shorthands.borderLeft('none'), ...shorthands.padding('0'), flexWrap: 'wrap', whiteSpace: 'normal', ...shorthands.margin('0', '0', '12px') },
  why: { scrollMarginBottom: '96px', scrollMarginTop: '140px', ...shorthands.margin('4px', '0', '10px'), ...shorthands.padding('12px'), ...shorthands.borderRadius('12px'), backgroundColor: '#F5F8FF', ...shorthands.border('1.5px', 'solid', '#C9D6F2') },
  whyInset: { ...shorthands.margin('4px', '20px', '12px') },
  whyText: { ...shorthands.margin('0', '0', '8px'), fontSize: '14px', fontWeight: 700, color: 'var(--blue-950)' },
  whyChips: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('8px') },
  whyChip: {
    minHeight: '44px', ...shorthands.padding('0', '14px'), ...shorthands.borderRadius('999px'), ...shorthands.border('1.5px', 'solid', 'var(--blue-700)'),
    backgroundColor: '#ffffff', color: 'var(--blue-700)', fontWeight: 700, fontSize: '14px', cursor: 'pointer',
    ':hover': { backgroundColor: '#EEF3FB' },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '2px' },
  },
  whyCancel: { ...shorthands.borderColor('#C9CEDD'), color: 'var(--ink-muted)' },
  notInText: { fontSize: '13px', color: 'var(--ink-muted)', whiteSpace: 'nowrap' },
  addedNote: { fontSize: '14px', whiteSpace: 'nowrap' },
  fewBox: {
    display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', alignItems: 'stretch',
    '@media (min-width: 641px)': { display: 'flex', flexWrap: 'wrap', alignItems: 'center' }, ...shorthands.gap('8px', '12px'), ...shorthands.padding('10px', '14px'), ...shorthands.margin('0', '0', '12px'),
    ...shorthands.borderRadius('12px'), backgroundColor: '#FFF9D6', color: 'var(--ink-strong)', fontSize: '14px',
  },
  fewText: { flexBasis: '100%', gridColumn: '1 / -1', ...shorthands.margin(0), fontWeight: 600 },
  addedBtn: { color: 'var(--leaf-700)', textDecorationLine: 'none', fontWeight: 700 },
  badgeCell: { display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', ...shorthands.gap('0', '10px') },
  cardAction: { display: 'flex', justifyContent: 'flex-end', ...shorthands.padding('0', '16px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)') },
  waitPrint: {
    display: 'inline-flex', alignItems: 'center', ...shorthands.gap('10px'), ...shorthands.padding('0', '0', '0', '14px'), whiteSpace: 'nowrap',
    fontSize: '14px', fontWeight: 700, color: 'var(--blue-950)', ...shorthands.borderLeft('1px', 'solid', 'var(--line)'),
    '@media (max-width: 640px)': { ...shorthands.borderLeft('none'), ...shorthands.padding('0'), flexWrap: 'wrap', whiteSpace: 'normal', ...shorthands.gap('4px', '12px') },
  },
  waitPrintBtn: {
    minHeight: '44px', ...shorthands.padding('0', '18px'), ...shorthands.borderRadius('999px'), ...shorthands.border('none'),
    backgroundColor: 'var(--blue-700)', color: '#ffffff', fontWeight: 700, fontSize: '15px', cursor: 'pointer',
    ':hover': { backgroundColor: 'var(--blue-800)' },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '2px' },
  },
  toolsLine: {
    display: 'flex', alignItems: 'center', flexWrap: 'wrap', ...shorthands.gap('4px', '14px'), flexGrow: 1, minWidth: 0,
    '@media (max-width: 1023px)': { flexBasis: '100%' },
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
  // ---- correct details ----
  correctLink: {
    ...shorthands.border('none'), backgroundColor: 'transparent', ...shorthands.padding('4px', '0'), minHeight: '32px',
    color: 'var(--blue-700)', fontWeight: 700, fontSize: '13px', textDecorationLine: 'underline', cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', ...shorthands.borderRadius('4px') },
  },
  dfForm: { ...shorthands.padding('14px', '20px', '18px'), ...shorthands.borderBottom('1px', 'solid', 'var(--line)'), backgroundColor: '#ffffff' },
  dfSide: { '@media (min-width: 1024px)': { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 330px', ...shorthands.gap('28px'), alignItems: 'start' } },
  dfTitle: { ...shorthands.margin(0), fontSize: '17px', color: 'var(--blue-950)' },
  dfLead: { ...shorthands.margin('2px', '0', '8px'), fontSize: '13px', color: 'var(--ink-muted)' },
  dfTwo: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', ...shorthands.gap('10px') },
  dfField: { display: 'flex', flexDirection: 'column', ...shorthands.gap('4px'), ...shorthands.margin('10px', '0', '0'), minWidth: 0 },
  dfLabel: { fontSize: '13px', fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.margin(0) },
  dfInput: {
    minHeight: '44px', boxSizing: 'border-box', width: '100%', ...shorthands.padding('0', '12px'), fontSize: '16px', color: 'var(--ink-strong)',
    ...shorthands.border('1px', 'solid', '#8a90a6'), ...shorthands.borderRadius('8px'), backgroundColor: '#ffffff',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '1px' },
  },
  dfChanged: { ...shorthands.border('2px', 'solid', 'var(--blue-700)'), backgroundColor: '#F5F8FF' },
  dfCombo: { '& .fui-Combobox': { minHeight: '44px', width: '100%', boxSizing: 'border-box', ...shorthands.borderRadius('8px') }, '& .fui-Combobox__input': { fontSize: '16px' } },
  dfPicked: { '& .fui-Combobox': { ...shorthands.border('2px', 'solid', 'var(--blue-700)'), backgroundColor: '#F5F8FF' }, '& input': { backgroundColor: '#F5F8FF' } },
  dfWas: { fontSize: '12px', color: 'var(--ink-muted)' },
  dfNote: { ...shorthands.margin('12px', '0', '0'), ...shorthands.padding('10px', '12px'), ...shorthands.borderRadius('10px'), backgroundColor: '#FFF9D6', fontSize: '13px', lineHeight: 1.45 },
  dfButtons: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', ...shorthands.gap('10px'), ...shorthands.margin('14px', '0', '0') },
  dfCell: { ...shorthands.padding(0), ...shorthands.borderBottom('1px', 'solid', 'var(--line)') },
  dfDone: { ...shorthands.margin('8px', '20px', '12px') },
  dfPreview: { display: 'none', '@media (min-width: 1024px)': { display: 'block', ...shorthands.margin('12px', '0', '0') } },
  // ---- undo bar: above the phone's section bar, bottom centre on a computer ----
  undoBar: {
    position: 'fixed', zIndex: 30, left: '50%', transform: 'translateX(-50%)', bottom: '24px', width: 'max-content', maxWidth: 'calc(100% - 32px)',
    display: 'flex', alignItems: 'center', ...shorthands.gap('16px'), boxSizing: 'border-box', ...shorthands.padding('8px', '8px', '8px', '18px'),
    ...shorthands.borderRadius('12px'), backgroundColor: 'var(--blue-950)', color: '#ffffff', fontSize: '14px', fontWeight: 600,
    boxShadow: '0 8px 24px rgba(4, 26, 71, 0.25)',
    '@media (max-width: 760px)': { bottom: 'calc(84px + env(safe-area-inset-bottom))', width: 'calc(100% - 32px)' },
  },
  undoText: { flexGrow: 1, minWidth: 0 },
  undoWarn: { display: 'block', color: 'var(--sun-300, #FFF687)', fontWeight: 700, marginTop: '2px' },
  undoBtn: {
    flexShrink: 0, minHeight: '44px', ...shorthands.padding('0', '16px'), ...shorthands.borderRadius('8px'), ...shorthands.border('none'),
    backgroundColor: 'transparent', color: '#FFF687', fontWeight: 700, fontSize: '15px', textDecorationLine: 'underline', cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: '#FFF687' },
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
  // Phones: one list in one frame, like the table on the computer; families follow each other,
  // each header a row (no card per family).
  arrFrame: {
    backgroundColor: '#ffffff', ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('16px'), overflow: 'clip',
    '& > section:last-child > :last-child': { ...shorthands.borderBottom('none') },
  },
  arrCard: { ...shorthands.margin(0) },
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
  personMain: { minWidth: 0, flexGrow: 1, overflowWrap: 'anywhere' },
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

// Correct details (approved mockup): names, name on the badge, parish, diocese. Changed fields are
// outlined with the old value under them; Save only when something changed.
const DETAIL_KEYS = ['firstName', 'lastName', 'badgeName', 'parish', 'diocese'];
// Same limits as registration.
const DETAIL_MAX = { firstName: 60, lastName: 60, badgeName: 30, parish: 80, diocese: 80 };
function DetailsForm({ person, k, styles, online, side, onCancel, onSaved, onLatest }) {
  const pick = (p) => Object.fromEntries(DETAIL_KEYS.map((key) => [key, p[key] || '']));
  const [base, setBase] = useState(() => pick(person));
  const [draft, setDraft] = useState(() => pick(person));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  // The diocese field's own text: typed but not on the list, it never saves as an empty diocese.
  const [dioText, setDioText] = useState(null);
  const dioUnresolved = dioText !== null && dioText.trim() !== '' && !draft.diocese;
  const [dioTried, setDioTried] = useState(false);
  const first = useRef(null);
  useEffect(() => { first.current?.focus(); }, []);
  const tidy = (v) => v.replace(/\s+/g, ' ').trim();
  const changed = DETAIL_KEYS.filter((key) => tidy(draft[key]) !== base[key]);
  // A diocese typed but not on the list lets Save run, which then points to the field.
  const ready = online && !busy && (changed.length > 0 || dioUnresolved) && tidy(draft.firstName) && tidy(draft.lastName);
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    if (dioUnresolved) {
      setDioTried(true);
      window.setTimeout(() => document.getElementById(`df-${person.id}-diocese`)?.focus(), 0);
      return;
    }
    if (!ready) return;
    setBusy(true);
    setNote('');
    try {
      const details = Object.fromEntries(changed.map((key) => [key, tidy(draft[key])]));
      const before = Object.fromEntries(changed.map((key) => [key, base[key]]));
      const { attendee } = await saveDetails(person.id, details, before);
      onSaved(attendee, Boolean(person.badgePrintedAt) && !attendee.badgePrintedAt);
    } catch (error) {
      if (error.status === 409 && error.attendee) {
        setBase(pick(error.attendee));
        setDraft(pick(error.attendee));
        onLatest(error.attendee);
        setNote(k('details.changed'));
      } else setNote(k('notSaved'));
    } finally {
      setBusy(false);
    }
  };
  const field = (key, input) => (
    <div className={styles.dfField}>
      <label className={styles.dfLabel} htmlFor={`df-${person.id}-${key}`}>{k(`details.${key}`)}</label>
      {input || (
        <input
          ref={key === 'firstName' ? first : undefined}
          id={`df-${person.id}-${key}`}
          className={mergeClasses(styles.dfInput, changed.includes(key) && styles.dfChanged)}
          value={draft[key]}
          maxLength={DETAIL_MAX[key]}
          autoComplete="off"
          onChange={set(key)}
        />
      )}
      {changed.includes(key) && <span className={styles.dfWas}>{k('details.was', { value: base[key] || '—' })}</span>}
    </div>
  );
  const preview = { ...person, ...Object.fromEntries(DETAIL_KEYS.map((key) => [key, tidy(draft[key])])) };
  preview.fullName = `${preview.firstName} ${preview.lastName}`.trim();
  return (
    <form className={mergeClasses(styles.dfForm, side && styles.dfSide)} onSubmit={save} aria-label={k('details.title', { name: person.fullName })}>
      <div>
        <h3 className={styles.dfTitle}>{k('details.title', { name: person.fullName })}</h3>
        <p className={styles.dfLead}>{k('details.lead')}</p>
        <div className={styles.dfTwo}>{field('firstName')}{field('lastName')}</div>
        {field('badgeName')}
        {field('parish')}
        <div className={mergeClasses(styles.dfField, styles.dfCombo, changed.includes('diocese') && styles.dfPicked)}>
          <DiocesePicker id={`df-${person.id}-diocese`} label={k('details.diocese')} value={draft.diocese} onText={setDioText} showError={dioUnresolved && dioTried} onChange={(entry) => setDraft((d) => ({ ...d, diocese: entry?.name || '' }))} />
          {changed.includes('diocese') && <span className={styles.dfWas}>{k('details.was', { value: base.diocese || '—' })}</span>}
        </div>
        <p className={styles.dfNote}>{k('details.helpDesk')}</p>
        {note && <p className={styles.alert} role="alert">{note}</p>}
        <div className={styles.dfButtons}>
          <Button variant="secondary" onClick={onCancel}>{k('details.cancel')}</Button>
          <Button type="submit" disabled={!ready}>{k('details.save')}</Button>
        </div>
      </div>
      <div className={styles.dfPreview}>
        <p className={styles.dfLabel} aria-hidden="true">{k('details.preview')}</p>
        <BadgePreview person={preview} label={k('details.preview')} />
      </div>
    </form>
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
  const badgesView = !number && params.get('view') === 'badges';
  const here = `${location.pathname}${location.search}`;
  const lang = i18n.language?.startsWith('fr') ? 'fr' : 'en';

  const [access, setAccess] = useState({ state: 'loading' });
  const [people, setPeople] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [busy, setBusy] = useState({});
  const [query, setQuery] = useState('');
  const [everyone, setEveryone] = useState(null);
  const [tab, setTab] = useState(() => (new URLSearchParams(window.location.search).get('view') === 'badges' ? 'waiting' : 'desk'));
  // This device's station (approved): one at a time; null until chosen (today's screens).
  const [station, setStationState] = useState(() => {
    // Storage blocked (private mode, policy): the station is asked again, nothing breaks.
    try { const saved = window.localStorage.getItem(STATION_KEY); return STATIONS.includes(saved) ? saved : null; } catch { return null; }
  });
  const [stationOpen, setStationOpen] = useState(false);
  const [stationPick, setStationPick] = useState('arrivals');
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
  // When each list was last read: the waiting line takes each person from the freshest one.
  const readAt = useRef({ people: 0, everyone: 0, queue: 0 });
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
      readAt.current.people = startedAt;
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
  useEffect(() => { setQuery(''); setKept(new Set()); }, [listView, itemsView, activityView, badgesView]);
  // Home, the list and each registration only differ by their query, which the site's own
  // scroll reset ignores: each screen opens at the top.
  useEffect(() => { window.scrollTo(0, 0); }, [listView, itemsView, activityView, badgesView, number]);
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

  // Badges: this computer's printer settings, what was printed here (position on the sheet), and
  // on the printing computer the people checked in whose badge isn't printed yet.
  // The printer setting is kept per computer, but only the Badges station prints (approved
  // stations): at Arrivals or Items nothing prints, and no print button shows.
  const [printerSaved, setPrinter] = useBadgePrinter();
  const printsHere = station === 'badges';
  // Separate stations (approved): each shows and does only its own job. No station = all of it.
  const canCheckIn = !station || station === 'arrivals';
  const showItems = !station || station === 'items';
  const canCorrect = station !== 'items';
  const fullList = !station;
  const printer = { ...printerSaved, on: printerSaved.on && printsHere };
  const printerRef = useRef(printer);
  printerRef.current = printer;
  const [badgePos, setBadgePos] = useState({});
  // Recent prints, newest first, each with its own "Didn't print? Put back" until it is used. They
  // stay when another registration opens, so a jam noticed later can still be put back.
  const [batches, setBatches] = useState([]);
  const batchSeq = useRef(0);
  // The last 3 notes (or every sheet of the last print run, when it had more).
  const addBatch = (...added) => setBatches((list) => [...added.reverse().map((batch) => ({ key: ++batchSeq.current, ...batch })), ...list].slice(0, Math.max(3, added.length)));
  const setBatch = (key, change) => setBatches((list) => list.map((b) => (b.key === key ? { ...b, ...(typeof change === 'function' ? change(b) : change) } : b)));
  const [queue, setQueue] = useState([]);
  const printing = useRef(false);
  // Bumped when a print run ends: a full sheet that arrived meanwhile prints then.
  const [idle, setIdle] = useState(0);
  // Printed on this computer: never printed again automatically, even before the save shows. Kept
  // by revision (badges had, details): a reprint asked for or a correction made anywhere is new.
  const printedHere = useRef(new Set());
  const revision = (p) => [p.id, Number(p.badgePrints) || (p.badgePrintedAt ? 1 : 0), ...DETAIL_KEYS.map((key) => p[key] || '')].join('|');
  const forgetPrinted = (ids) => { printedHere.current = new Set([...printedHere.current].filter((r) => !ids.includes(r.split('|')[0]))); };
  // Arrivals: families folded on this computer (by registration number), and people ticked to print.
  const [folded, setFolded] = useState(() => {
    try { return new Set(JSON.parse(window.localStorage.getItem('naacus-checkin-folded') || '[]')); } catch { return new Set(); }
  });
  const saveFolded = (next) => {
    setFolded(next);
    try { window.localStorage.setItem('naacus-checkin-folded', JSON.stringify([...next])); } catch { /* private mode */ }
  };

  // Badge and details changes made here go through the same overlay as the switches: a refresh
  // that started before them never brings back the old state. pending: shown, not yet saved.
  const markPrinted = useCallback((fields, pending = false) => {
    Object.entries(fields).forEach(([id, f]) => {
      const mine = local.current.get(id);
      local.current.set(id, { fields: { ...(mine?.fields || {}), ...f }, savedAt: pending ? null : Date.now() });
    });
    const apply = (rows) => (rows ? rows.map((p) => (fields[p.id] ? { ...p, ...fields[p.id] } : p)) : rows);
    setPeople(apply);
    setEveryone(apply);
    setQueue(apply);
    setReprintRows((m) => { const next = new Map(m); next.forEach((p, id) => { if (fields[id]) next.set(id, { ...p, ...fields[id] }); }); return next; });
  }, []);
  // One button per family: print the badges still to print, or reprint them all once all are printed.
  // Arrivals: reprints wait in the same list as new badges, so several families print on one sheet.
  const [reprints, setReprints] = useState(new Set());
  // The people queued for a reprint, kept here: scanning another registration doesn't lose them.
  const [reprintRows, setReprintRows] = useState(new Map());
  const toggleReprints = (list, on) => setReprints((current) => {
    setReprintRows((m) => { const next = new Map(m); list.forEach((p) => (on ? next.set(p.id, p) : next.delete(p.id))); return next; });

    if (!on) setReasons((m) => { const next = { ...m }; list.forEach((p) => delete next[p.id]); return next; });
    const next = new Set(current);
    list.forEach((p) => (on ? next.add(p.id) : next.delete(p.id)));
    return next;
  });
  // In Arrivals (listMode) a reprint joins the list; elsewhere it prints at once.
  // Every reprint joins the waiting list: prints go out by full sheets of 6 (approved).
  // A reprint asks why first (approved, one tap); the reason goes with the print into Activity.
  const [reasons, setReasons] = useState({});
  const [asking, setAsking] = useState(null);
  const reasonKey = (list) => (list.length === 1 ? `p:${list[0].id}` : `f:${list[0].orderNumber}`);
  const reprintButton = (list, label, ariaLabel) => {
    const added = list.every((p) => reprints.has(p.id));
    const key = reasonKey(list);
    const open = asking?.key === key;
    return (
      <button
        type="button"
        className={mergeClasses(styles.showPeople, added && styles.addedBtn)}
        aria-pressed={added ? true : undefined}
        aria-expanded={added ? undefined : open}
        aria-label={ariaLabel}
        onClick={() => (added ? toggleReprints(list, false) : setAsking(open ? null : { key, list }))}
      >
        {added ? `✓ ${k('badges.added')}` : label}
      </button>
    );
  };
  const REASONS = REASON_KEYS;
  // Mid-sentence in French (« Motif : perdu »), as written in English (“Reason: Lost”).
  const reasonWord = (r) => (lang === 'fr' ? k(`badges.reasons.${r}`).toLowerCase() : k(`badges.reasons.${r}`));
  const reasonPanel = (key, className) => {
    if (asking?.key !== key) return null;
    const { list } = asking;
    const question = list.length === 1
      ? k('badges.why', { name: list[0].badgeName || list[0].firstName })
      : k('badges.whyMany', { count: list.length });
    return (
      <div className={mergeClasses(styles.why, className)} role="group" aria-label={question}>
        <p className={styles.whyText}>{question}</p>
        <div className={styles.whyChips}>
          {REASONS.map((r, i) => (
            <button
              key={r}
              type="button"
              className={styles.whyChip}
              ref={i === 0 ? (el) => { if (el && !el.dataset.focused) { el.dataset.focused = '1'; el.focus({ preventScroll: true }); el.closest('[role=group]')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } } : undefined}
              onClick={() => {
                setReasons((m) => ({ ...m, ...Object.fromEntries(list.map((x) => [x.id, r])) }));
                toggleReprints(list, true);
                setAsking(null);
              }}
            >
              {k(`badges.reasons.${r}`)}
            </button>
          ))}
          <button type="button" className={mergeClasses(styles.whyChip, styles.whyCancel)} onClick={() => setAsking(null)}>{k('badges.reasons.cancel')}</button>
        </div>
      </div>
    );
  };
  const familyAction = (list, compact) => {
    const action = familyPrint(list);
    if (!action) return null;
    const label = k(action.text, { count: action.list.length });
    const button = reprintButton(action.list, label, label);
    return compact ? button : <div className={styles.badgeAll}>{button}</div>;
  };
  // Checked in without a badge yet: already in the waiting list.
  const personPrint = (p) => {
    if (!printable(p)) return null;
    if (p.badgePrintedAt) return reprintButton([p], k('badges.reprint'), k('badges.reprintFor', { name: p.fullName }));
    return <span className={mergeClasses(styles.addedBtn, styles.addedNote)}>{`✓ ${k('badges.added')}`}</span>;
  };
  const familyPrint = (list) => {
    const ready = list.filter(printable);
    if (ready.length > 1 && ready.every((p) => p.badgePrintedAt)) return { list: ready, text: 'badges.reprintAll' };
    return null;
  };
  const printedLine = (p) => [k('badges.printedAt', { time: time(p.badgePrintedAt) }), Number(p.badgePrints) > 1 ? k('badges.prints', { count: Number(p.badgePrints) }) : '', reprints.has(p.id) && reasons[p.id] ? k('badges.reprintFor2', { reason: reasonWord(reasons[p.id]) }) : '']
    .filter(Boolean).join(' · ');
  // A print that didn't come out: those badges go back to "Waiting to print" (one badge fewer each).
  const putBack = async (sent) => {
    const list = sent.people || [];
    const done = [];
    const failed = [];
    setBatch(sent.key, { busy: true });
    for (const p of list) {
      // The list holds each person as they were before this print: that state comes back.
      const before = Number(p.badgePrints) || (p.badgePrintedAt ? 1 : 0);
      const previous = { badgePrintedAt: p.badgePrintedAt || null, badgePrintedBy: p.badgePrintedAt ? (p.badgePrintedBy || null) : null, badgePrintId: String(p.badgePrintId || '').split('~')[0] };
      const job = sent.printIds?.[p.id] ? { printId: sent.printIds[p.id] } : sent.printedAt && p.id in sent.printedAt ? { printedAt: sent.printedAt[p.id] } : {};
      const startedAt = Date.now();
      try {
        // eslint-disable-next-line no-await-in-loop
        const saved = await saveAttendee(p.id, { badgeCancelled: true, prints: before + 1, previous, ...job });
        if (!newerHere(p.id, startedAt)) markPrinted({ [p.id]: fromServer(saved) });
        done.push(p);
      } catch (error) {
        if (error.attendee && !newerHere(p.id, startedAt)) markPrinted({ [p.id]: fromServer(error.attendee) });
        // Changed meanwhile (cancelled already, printed again): nothing to put back for this print.
        if (error.status !== 409) failed.push(p);
      }
    }
    if (done.length) {
      forgetPrinted(done.map((p) => p.id));
      toggleReprints(done.filter((p) => p.badgePrintedAt), true);
      if (sent.reasons) setReasons((m) => ({ ...m, ...Object.fromEntries(done.filter((p) => sent.reasons[p.id]).map((p) => [p.id, sent.reasons[p.id]])) }));
    }
    if (failed.length) setSaveError(true);
    // Only the confirmed ones are reported; the others keep "Didn't print? Put back" to try again.
    setBatch(sent.key, failed.length ? { people: failed, back: done.length, backFailed: failed.length, busy: false } : { people: [], back: done.length, backFailed: 0, busy: false });
  };
  const sentNote = (className, style) => batches.map((sent) => (
    <div key={sent.key} className={mergeClasses(className, styles.sentNote)} style={style} role="status">
      {sent.backFailed
        ? <span>{[sent.back ? `✓ ${k('badges.putBackDone', { count: sent.back })}` : '', k('badges.putBackFailed', { count: sent.backFailed })].filter(Boolean).join(' ')}</span>
        : sent.back !== undefined
          ? <span>{`✓ ${k('badges.putBackDone', { count: sent.back })}`}</span>
          : <span>{`✓ ${k('badges.sent', { count: sent.count, positions: joinPositions(sent.positions) })}`}{sent.people?.length ? ` ${sent.people.map((p) => p.badgeName || p.firstName).join(', ')}` : ''}</span>}
      {(sent.backFailed || sent.back === undefined) && sent.people?.length > 0 && (
        <button type="button" className={styles.showPeople} disabled={sent.busy} onClick={() => putBack(sent)}>{sent.backFailed ? k('retry') : k('badges.putBack')}</button>
      )}
    </div>
  ));
  // Printed but not recorded (the save failed): recorded again without printing, at most once each.
  const [unsaved, setUnsaved] = useState([]);
  // The server's badge state and details (a correction made during printing comes back with them).
  const fromServer = (a) => ({
    badgePrintedAt: a.badgePrintedAt || null, badgePrintedBy: a.badgePrintedBy || null, badgePrints: a.badgePrints,
    ...Object.fromEntries([...DETAIL_KEYS, 'fullName', 'badgePrintId'].filter((key) => key in a).map((key) => [key, a[key]])),
  });
  // An answer is applied only if nothing newer was saved here for that person while it travelled
  // (a correction saved meanwhile keeps its details and its place in "Waiting to print").
  const newerHere = (id, startedAt) => (local.current.get(id)?.savedAt || 0) > startedAt;
  const recordPrinted = async (list) => {
    const left = [];
    for (const job of list) {
      const startedAt = Date.now();
      try {
        // eslint-disable-next-line no-await-in-loop
        const saved = await saveAttendee(job.id, job.body);
        // The print's own time identifies it: "Put back" cancels this print and no later one.
        job.printedAt = saved.badgePrintedAt || null;
        if (!newerHere(job.id, startedAt)) markPrinted({ [job.id]: fromServer(saved) });
      } catch (error) {
        // Someone else changed this badge meanwhile: their state is shown, but this badge was printed
        // all the same, so it stays in "Not saved" with the latest count until it is recorded.
        if (error.status === 409 && error.attendee) {
          if (!newerHere(job.id, startedAt)) markPrinted({ [job.id]: fromServer(error.attendee) });
          const now = Number(error.attendee.badgePrints) || (error.attendee.badgePrintedAt ? 1 : 0);
          job.body = { ...job.body, prints: now };
        }
        left.push(job);
      }
    }
    if (left.length) setSaveError(true);
    return left;
  };
  const unsavedNote = (className) => (unsaved.length ? (
    <div className={mergeClasses(className, styles.sentNote)} role="alert">
      <span>{k('badges.unsaved', { count: unsaved.length })}</span>
      <button
        type="button"
        className={styles.showPeople}
        onClick={async () => {
          const tried = unsaved;
          const left = await recordPrinted(tried);
          const done = tried.filter((j) => !left.some((l) => l.id === j.id));
          // Only the ones recorded now leave the list; failures added meanwhile by another print stay.
          setUnsaved((u) => u.filter((j) => !done.includes(j)));
          if (done.length) {
            // Recorded now: "Didn't print? Put back" works for them too.
            addBatch({ count: done.length, positions: done.map((j) => j.position).filter(Boolean), people: done.map((j) => j.person), reasons: Object.fromEntries(done.filter((j) => j.reason).map((j) => [j.id, j.reason])), printedAt: Object.fromEntries(done.map((j) => [j.id, j.printedAt ?? null])), printIds: Object.fromEntries(done.map((j) => [j.id, j.printId])) });
          }
          if (!left.length) setSaveError(false);
        }}
      >
        {k('badges.recordOnly')}
      </button>
    </div>
  ) : null);
  // partial: only "Print anyway" may print fewer than a full sheet.
  const printRun = useCallback(async (list, { partial = false } = {}) => {
    const wanted = list.filter(printable);
    // Offline nothing prints: a badge that came out could not be recorded.
    if (!wanted.length || printing.current || navigator.onLine === false) return;
    printing.current = true;
    // One print at a time on this computer, across tabs and windows: the lock is held from the
    // choice of badges until they are recorded, and the list is read again once it is held, so a
    // badge another tab just printed is left out.
    const exclusive = (job) => (navigator.locks?.request ? navigator.locks.request('naacus-badge-print', job) : job());
    try {
      await exclusive(async () => {
      const count = (p) => Number(p.badgePrints) || (p.badgePrintedAt ? 1 : 0);
      const startedAt = Date.now();
      let rows;
      try {
        rows = withLocal(await fetchAttendees(''), startedAt);
      } catch {
        // No fresh list, no print: printing by itself waits for the next successful read.
        setQueueFresh(false);
        setSaveError(true);
        return;
      }
      // The list just read is shown, so a batch it rules out isn't chosen again.
      if (startedAt >= readAt.current.queue) { readAt.current.queue = startedAt; setQueue(rows); }
      // Switched to another station or printing turned off meanwhile: nothing prints.
      if (!printerRef.current.on) return;
      const fresh = new Map(rows.map((r) => [r.id, r]));
      // The latest rows are printed (a correction saved meanwhile is on the badge), if nobody printed
      // them in between; a full-sheet print stays full sheets.
      let todo = wanted.map((p) => [p, fresh.get(p.id)]).filter(([p, f]) => f && printable(f) && count(f) === count(p)).map(([, f]) => f);
      if (!partial) todo = todo.slice(0, Math.floor(todo.length / SLOTS) * SLOTS);
      if (!todo.length) return;
      todo.forEach((p) => printedHere.current.add(revision(p)));
      setReprintRows((m) => { const next = new Map(m); todo.forEach((p) => next.delete(p.id)); return next; });
      setReprints((current) => new Set([...current].filter((id) => !todo.some((p) => p.id === id))));
      // Kept for this print's saves (and for "Didn't print?"), then cleared from the list.
      const asked = { ...reasonsRef.current };
      setReasons((m) => { const next = { ...m }; todo.forEach((p) => delete next[p.id]); return next; });
      const { positions } = await printBadges(todo, 1);
      const at = new Date().toISOString();
      const fields = {};
      const pos = {};
      // Each print has its own ID: a retry is recognised, and "Put back" cancels this print only.
      // Shown at once, so a reprint right after knows which print it follows.
      const ids = Object.fromEntries(todo.map((p) => [p.id, newPrintId()]));
      todo.forEach((p, i) => {
        const before = Number(p.badgePrints) || (p.badgePrintedAt ? 1 : 0);
        fields[p.id] = { badgePrintedAt: at, badgePrintedBy: access.email || null, badgePrints: before + 1, badgePrintId: ids[p.id] };
        pos[p.id] = positions[i];
      });
      setBadgePos((b) => ({ ...b, ...pos }));
      markPrinted(fields, true);
      // Each save says how many badges the person had and which details are on the badge printed:
      // a retry never counts twice, and a correction made meanwhile keeps the new badge waiting.
      const jobs = todo.map((p) => {
        const why = asked[p.id] || (Number(p.badgePrints) > 0 && !p.badgePrintedAt ? 'details' : '');
        const printed = Object.fromEntries(DETAIL_KEYS.map((key) => [key, p[key] || '']));
        const prints = Number(p.badgePrints) || (p.badgePrintedAt ? 1 : 0);
        const printId = ids[p.id];
        return { id: p.id, person: p, position: pos[p.id], reason: why, printId, body: { badgePrinted: true, prints, printed, printId, ...(why ? { reason: why } : {}) } };
      });
      const left = await recordPrinted(jobs);
      if (left.length) setUnsaved((u) => [...u.filter((j) => !left.some((l) => l.id === j.id)), ...left]);
      // "Didn't print? Put back" only once the saves are done, for the badges recorded.
      const recorded = todo.filter((p) => !left.some((l) => l.id === p.id));
      // One note per sheet: a jam on one sheet puts back that sheet's badges only.
      const sheets = [];
      for (let i = 0; i < todo.length; i += SLOTS) sheets.push(todo.slice(i, i + SLOTS));
      addBatch(...sheets.map((sheet) => ({
        count: sheet.length,
        positions: sheet.map((p) => pos[p.id]),
        people: recorded.filter((p) => sheet.includes(p)),
        reasons: Object.fromEntries(sheet.filter((p) => asked[p.id]).map((p) => [p.id, asked[p.id]])),
        printedAt: Object.fromEntries(jobs.filter((j) => sheet.some((p) => p.id === j.id) && 'printedAt' in j).map((j) => [j.id, j.printedAt])),
        printIds: Object.fromEntries(jobs.filter((j) => sheet.some((p) => p.id === j.id)).map((j) => [j.id, j.printId])),
      })));
      });
    } finally {
      printing.current = false;
      setIdle((n) => n + 1);
    }
  }, [access.email, markPrinted]); // eslint-disable-line react-hooks/exhaustive-deps
  const printRunRef = useRef(printRun);
  const reasonsRef = useRef(reasons);
  reasonsRef.current = reasons;
  printRunRef.current = printRun;
  // Waiting to print: everyone checked in without a badge (from any phone) plus the reprints added
  // here, a family's badges next to each other.
  const waitList = (() => {
    // Oldest read first, so the freshest copy of each person wins (a stale search list never hides
    // someone the printer poll just saw checked in).
    const sources = [[reprintRows, 0], [everyone, readAt.current.everyone], [queue, readAt.current.queue], [people, readAt.current.people]]
      .map(([rows, at]) => [rows instanceof Map ? [...rows.values()] : rows || [], at])
      .sort((a, b) => a[1] - b[1]);
    // Who is on the list comes from the newest complete read (someone whose payment was cancelled
    // since drops out, even if an older search still has them); the others only bring fresher fields.
    const complete = [[everyone, readAt.current.everyone], [queue, readAt.current.queue]]
      .filter(([rows, at]) => Array.isArray(rows) && at).sort((a, b) => b[1] - a[1])[0];
    const members = complete ? new Set(complete[0].map((p) => p.id)) : null;
    const byId = new Map();
    sources.forEach(([rows]) => rows.forEach((p) => {
      if (members && !members.has(p.id)) return;
      if (byId.has(p.id) || reprints.has(p.id) || !p.badgePrintedAt) byId.set(p.id, p);
    }));
    return [...byId.values()]
      .filter((p) => printable(p) && (!p.badgePrintedAt || reprints.has(p.id)))
      .sort((a, b) => String(a.orderNumber).localeCompare(String(b.orderNumber)) || String(a.id).localeCompare(String(b.id)));
  })();
  // Full sheets only by default: the first one from the chosen position, then 6 a sheet.
  // Every print starts at position 1 of a fresh sheet (approved): a full sheet is always 6.
  const sheetSize = SLOTS;
  const fullCount = waitList.length < sheetSize ? 0 : sheetSize + Math.floor((waitList.length - sheetSize) / SLOTS) * SLOTS;
  const [fewAsk, setFewAsk] = useState(false);
  useEffect(() => { if (fullCount) setFewAsk(false); }, [fullCount]);
  const printControl = (inline) => {
    // Offline: no print button (the offline banner says why); it comes back with the connection.
    if (!printer.on || !waitList.length || !online) return null;
    const count = waitList.length;
    const line = (
      <span className={inline ? styles.waitPrint : mergeClasses(styles.waitPrint, styles.waitBlock)}>
        <span aria-live="polite">{fullCount ? k('badges.printer.waiting', { count }) : k('badges.printer.waitingSheet', { count, size: sheetSize })}</span>
        {fullCount
          ? <button type="button" className={styles.waitPrintBtn} onClick={() => printRun(waitList.slice(0, fullCount))}>{k('badges.printSheet', { count: fullCount })}</button>
          : <button type="button" className={styles.showPeople} aria-expanded={fewAsk} onClick={() => setFewAsk((v) => !v)}>{k('badges.printNow', { count })}</button>}
      </span>
    );
    return line;
  };
  const fewConfirm = () => (printer.on && online && fewAsk && !fullCount && waitList.length > 0 ? (
    <div className={styles.fewBox} role="group" aria-label={k('badges.printNow', { count: waitList.length })}>
      <p className={styles.fewText} aria-live="polite">{k('badges.fewAsk', { count: waitList.length, empty: k('badges.fewEmpty', { count: sheetSize - waitList.length }) })}</p>
      <Button variant="secondary" onClick={() => setFewAsk(false)}>{k('badges.wait')}</Button>
      <Button onClick={() => { setFewAsk(false); printRun(waitList, { partial: true }); }}>{k('badges.printAnyway')}</Button>
    </div>
  ) : null);
  // Printing by itself waits for a list read after the printer was switched on or came back online:
  // check-ins undone elsewhere meanwhile never print from an older copy.
  const [queueFresh, setQueueFresh] = useState(false);
  useEffect(() => {
    setQueueFresh(false);
    if (access.state !== 'ready' || !printer.on || !online) { if (!printer.on) setQueue([]); return undefined; }
    let live = true;
    const read = () => {
      const startedAt = Date.now();
      return fetchAttendees('')
        .then((rows) => {
          // An answer older than the one already shown (a slow poll) is dropped.
          if (!live || startedAt < readAt.current.queue) return;
          readAt.current.queue = startedAt;
          // The whole list is kept: an undone check-in or a badge printed elsewhere replaces older copies.
          setQueue(withLocal(rows, startedAt));
          setQueueFresh(true);
        })
        .catch(() => {});
    };
    read();
    const timer = window.setInterval(() => { if (navigator.onLine !== false) read(); }, PRINT_POLL_MS);
    return () => { live = false; window.clearInterval(timer); };
  }, [access.state, printer.on, withLocal, online]);
  // "Print when checking in": prints by itself each time a sheet is full.
  const autoTodo = printer.on && printer.auto && queueFresh ? waitList.filter((p) => !printedHere.current.has(revision(p))) : [];
  const autoCount = autoTodo.length < sheetSize ? 0 : sheetSize + Math.floor((autoTodo.length - sheetSize) / SLOTS) * SLOTS;
  const autoKey = autoTodo.slice(0, autoCount).map((p) => p.id).join(',');
  useEffect(() => {
    if (autoKey && online && !printing.current) printRunRef.current(autoTodo.slice(0, autoCount));
  }, [autoKey, idle, online]); // eslint-disable-line react-hooks/exhaustive-deps
  const joinPositions = (list) => (list.length < 2 ? String(list[0] ?? '')
    : `${list.slice(0, -1).join(', ')} ${k('badges.and')} ${list[list.length - 1]}`);

  // After a switch: what changed, with "Undo" for 10 seconds (and a warning for a badge already out).
  const UNDO_MS = 10000;
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);
  const offerUndo = (offer) => {
    clearTimeout(undoTimer.current);
    setUndo(offer);
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
  };
  useEffect(() => () => clearTimeout(undoTimer.current), []);
  // Correct details: one person's form open at a time; after saving, a short note in its place.
  const [editing, setEditing] = useState(null);
  // Arrivals shows cards below 1024px and the table above: the form goes only in the one shown.
  const wideQuery = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => window.matchMedia?.(wideQuery).matches ?? true);
  useEffect(() => {
    const mq = window.matchMedia?.(wideQuery);
    if (!mq) return undefined;
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const [detailsDone, setDetailsDone] = useState(null);
  const correctButton = (p) => canCorrect && (
    <button type="button" className={styles.correctLink} aria-expanded={editing === p.id} onClick={() => { setDetailsDone(null); setEditing(editing === p.id ? null : p.id); }}>
      {k('details.correct')}
    </button>
  );
  const detailsSlot = (p, side) => {
    if (editing === p.id) {
      return (
        <DetailsForm
          key={p.id}
          person={p}
          k={k}
          styles={styles}
          online={online}
          side={side}
          onCancel={() => setEditing(null)}
          onLatest={(latest) => markPrinted({ [p.id]: latest })}
          onSaved={(attendee, waiting) => {
            const { itemLines, ...fields } = attendee;
            markPrinted({ [p.id]: fields });
            setEditing(null);
            setDetailsDone({ id: p.id, text: waiting ? k('details.savedBadge', { name: attendee.badgeName || attendee.firstName }) : k('details.saved') });
          }}
        />
      );
    }
    if (detailsDone?.id === p.id) return <p className={mergeClasses(styles.badgeSent, styles.dfDone)} role="status">{`✓ ${detailsDone.text}`}</p>;
    return null;
  };
  const update = async (person, patch, isUndo = false, undoOf = null) => {
    if (!online) return;
    const replace = (row) => (rows) => (rows ? rows.map((p) => (p.id === person.id ? row(p) : p)) : rows);
    setBusy((b) => ({ ...b, [person.id]: true }));
    setSaveError(false);
    setKept((ids) => new Set(ids).add(person.id));
    if (patch.checkedIn === true) focusShow.current = true;
    local.current.set(person.id, { fields: patch, savedAt: null });
    setPeople(replace((p) => ({ ...p, ...patch })));
    try {
      const saved = await saveAttendee(person.id, undoOf ? { ...patch, undoOf } : patch);
      // Merged, not replaced: the answer doesn't carry the item lines.
      const { itemLines, ...fields } = saved;
      local.current.set(person.id, { fields, savedAt: Date.now() });
      if (isUndo && patch.checkedIn === false && saved.badgePrintedAt) {
        // Printed during the undo window: the volunteer is told to take the badge back.
        offerUndo({ text: k('activity.checkInUndone', { person: person.fullName }), warn: k('takeBack', { time: time(saved.badgePrintedAt) }), run: null });
      } else if (isUndo) setUndo(null);
      else {
        const name = person.fullName;
        const text = patch.checkedIn !== undefined
          ? k(patch.checkedIn ? 'activity.checkedIn' : 'activity.checkInUndone', { person: name })
          : k(patch.itemsGiven ? 'activity.itemsGiven' : 'activity.itemsUndone', { person: name });
        const printedAt = saved.badgePrintedAt || person.badgePrintedAt;
        const warn = patch.checkedIn === false && printedAt ? k('takeBack', { time: time(printedAt) }) : '';
        const inverse = Object.fromEntries(Object.keys(patch).map((key) => [key, !patch[key]]));
        // Already saved by another volunteer: the note shows, without an Undo that would clear theirs.
        // Undo names the action it reverses, so a check-in redone by someone else since is kept.
        // An "on" is named by its time and its volunteer (a badge printed meanwhile still lets it be
        // undone, with the take-back warning); an "off" by the row's version.
        const of = Object.fromEntries([['checkedIn', 'checkedInAt', 'checkedInBy'], ['itemsGiven', 'itemsGivenAt', 'itemsGivenBy']]
          .filter(([key]) => inverse[key] === false).flatMap(([, at, by]) => [[at, saved[at] || null], [by, saved[by] || null]]));
        // Undoing an "off": the row must still be as this change left it.
        const undoesOff = Object.values(inverse).includes(true);
        if (undoesOff && saved.version) of.version = saved.version;
        // An "off" without its version can't be undone safely: the note shows without Undo.
        offerUndo({ text, warn, run: saved.changed && (!undoesOff || saved.version) ? () => update({ ...person, ...patch }, inverse, true, Object.keys(of).length ? of : null) : null });
      }
      setPeople(replace((p) => {
        const row = { ...p, ...fields };
        // The lines shown are the latest: an answer that left earlier can't undo "items given".
        return Array.isArray(row.itemLines) ? { ...row, itemsGiven: row.itemLines.every((l) => l.pickedUp) } : row;
      }));
    } catch (error) {
      local.current.delete(person.id);
      // An Undo refused because someone else redid the action: their state shows, Undo goes away.
      if (isUndo && error.status === 409 && error.attendee) {
        const { itemLines, ...fields } = error.attendee;
        setPeople(replace((p) => ({ ...p, ...fields })));
        setUndo(null);
        return;
      }
      const before = Object.fromEntries(Object.keys(patch).map((key) => [key, person[key]]));
      setPeople(replace((p) => ({ ...p, ...before })));
      if (error.status === 401 || error.status === 403) setAccess(await checkAccess());
      else setSaveError(true);
    } finally {
      setBusy((b) => ({ ...b, [person.id]: false }));
    }
  };

  // One item line handed out: shown at once and saved; only that line changes with the answer.
  const updateLine = async (holder, line, pickedUp, isUndo = false, undoOf = null) => {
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
      const { line: saved, changed, version } = await saveItemLine(line.id, pickedUp, undoOf);
      const fields = { pickedUp: saved.pickedUp, pickedUpAt: saved.pickedUpAt, pickedUpBy: saved.pickedUpBy || null };
      localLines.current.set(line.id, { fields, savedAt: Date.now() });
      setLine(fields);
      const item = `${line.quantity} × ${line.label}`;
      if (isUndo) setUndo(null);
      else offerUndo({ text: k(pickedUp ? 'activity.itemHandedOut' : 'activity.itemUndone', { item }), run: changed === false || !version ? null : () => updateLine(holder, { ...line, ...fields }, !pickedUp, true, { version, ...(pickedUp ? { pickedUpAt: fields.pickedUpAt } : {}) }) });
    } catch (error) {
      localLines.current.delete(line.id);
      if (isUndo && error.status === 409 && error.line) {
        // Redone by someone else since: their hand-out shows, Undo goes away.
        setLine({ pickedUp: error.line.pickedUp, pickedUpAt: error.line.pickedUpAt, pickedUpBy: error.line.pickedUpBy || null });
        setUndo(null);
        return;
      }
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
    const startedAt = Date.now();
    fetchAttendees('').then((rows) => { readAt.current.everyone = startedAt; setEveryone(withLocal(rows, startedAt)); }).catch(() => {}).finally(() => { everyoneLoading.current = false; });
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

  // Switching station: Badges turns this computer's printer on (it stays on afterwards); the screen
  // goes to that station's start: Badges the arrivals who are here, the others the Desk scanner.
  useEffect(() => {
    const own = { arrivals: 'all', badges: 'badges', items: 'items' }[station];
    const here = listView ? 'all' : badgesView ? 'badges' : itemsView ? 'items' : null;
    if (own && here && here !== own) {
      if (own === 'badges') setTab('waiting');
      navigate(`${CHECKIN_PATH}?view=${own}`, { replace: true });
    }
  }, [station, listView, badgesView, itemsView, navigate]);
  const chooseStation = (next) => {
    try { window.localStorage.setItem(STATION_KEY, next); } catch { /* storage blocked: kept for this page */ }
    const firstChoice = !station;
    setStationState(next);
    setStationOpen(false);
    if (next === 'badges') { setPrinter({ on: true }); setTab('waiting'); }
    // A scanned registration (?r=) stays open after the first choice of station.
    if (firstChoice && number) return;
    navigate(next === 'badges' ? `${CHECKIN_PATH}?view=badges` : CHECKIN_PATH);
  };
  useEffect(() => {
    if (!stationOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setStationOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stationOpen]);
  const stationPanel = stationOpen && station && (
    <div className={styles.stationPanelWrap}>
      <div id="checkin-station-panel" className={styles.stationPanel} role="region" aria-label={k('stations.change')}>
        <h2 className={mergeClasses(styles.stationTitle, 'checkin-sans')}>{k('stations.change')}</h2>
        <p className={styles.stationLead}>{k('stations.changeLead')}</p>
        {STATIONS.map((key) => (
          <div key={key} className={styles.stationRow}>
            <div><p className={styles.rowName}>{k(`stations.${key}.name`)}</p><p className={styles.rowSub}>{k(`stations.${key}.text`)}</p></div>
            {key === station
              ? <span className={styles.stationCurrent}>{k('stations.current')}</span>
              : <button type="button" className={styles.showPeople} aria-label={`${k('stations.switch')} · ${k(`stations.${key}.name`)}`} onClick={() => chooseStation(key)}>{k('stations.switch')}</button>}
          </div>
        ))}
      </div>
    </div>
  );
  const stationChooser = () => (
    <div className={styles.owedCard} style={{ padding: '16px 20px' }}>
      <h1 className={mergeClasses(styles.stationTitle, 'checkin-sans')}>{k('stations.title')}</h1>
      <p className={styles.stationLead}>{k('stations.lead')}</p>
      <div className={styles.stationGrid} role="radiogroup" aria-label={k('stations.title')}>
        {STATIONS.map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={stationPick === key}
            tabIndex={stationPick === key ? 0 : -1}
            className={mergeClasses(styles.stationOpt, stationPick === key && styles.stationOptOn)}
            onClick={() => setStationPick(key)}
            onKeyDown={(e) => {
              // Radio group keys: arrows move and choose, Home/End go to the ends.
              const at = STATIONS.indexOf(key);
              const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: STATIONS.length - 1 }[e.key];
              if (to === undefined) return;
              e.preventDefault();
              const nextKey = STATIONS[(to + STATIONS.length) % STATIONS.length];
              setStationPick(nextKey);
              e.currentTarget.parentElement.querySelector(`[data-station="${nextKey}"]`)?.focus();
            }}
            data-station={key}
          >
            <span className={styles.stationOptName}>{k(`stations.${key}.name`)}</span>
            {k(`stations.${key}.text`)}
          </button>
        ))}
      </div>
      <Button block onClick={() => chooseStation(stationPick)}>{k('stations.start')}</Button>
    </div>
  );

  const bar = (
    <div className={styles.bar}>
      <div className={styles.barInner}>
        {/* The app has no browser buttons once installed: the title always leads home. */}
        <Link className={styles.home} to={CHECKIN_PATH}>
          <img className={styles.badge} src="/icons/checkin-bar-96.png" alt="" width="32" height="32" />
          <span>{k('title')}</span>
        </Link>
        {access.state === 'ready' && station && (
          <button type="button" className={styles.stationChip} aria-expanded={stationOpen} aria-controls="checkin-station-panel" onClick={() => setStationOpen((o) => !o)}>
            {k('stations.chip', { name: k(`stations.${station}.name`) })}
            <span aria-hidden="true">{stationOpen ? '▴' : '▾'}</span>
          </button>
        )}
        <div className={styles.lang} role="group" aria-label={t('header.topBar.language')}>
          <button type="button" lang="en" className={mergeClasses(styles.langBtn, lang === 'en' && styles.langOn)} aria-pressed={lang === 'en'} onClick={() => setLanguage('en')}>EN</button>
          <span aria-hidden="true">|</span>
          <button type="button" lang="fr" className={mergeClasses(styles.langBtn, lang === 'fr' && styles.langOn)} aria-pressed={lang === 'fr'} onClick={() => setLanguage('fr')}>FR</button>
        </div>
      </div>
    </div>
  );

  const section = number ? (station === 'badges' ? 'badges' : station === 'items' ? 'items' : 'arrivals') : listView ? 'arrivals' : badgesView ? 'badges' : itemsView ? 'items' : activityView ? 'activity' : 'desk';
  const NAV = [
    ['desk', CHECKIN_PATH, <><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3" /><rect x="9" y="9" width="6" height="6" rx="1" /></>],
    ['arrivals', `${CHECKIN_PATH}?view=all`, <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.6" /><path d="M16 14.2c2.8.3 5 2.6 5 5.8" /></>],
    ['items', `${CHECKIN_PATH}?view=items`, <><path d="M8 7V6a4 4 0 0 1 8 0v1" /><path d="M4.5 7h15l-1.2 13H5.7z" /></>],
    ['badges', `${CHECKIN_PATH}?view=badges`, <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V2.5h6V4" /><circle cx="12" cy="11" r="2.6" /><path d="M8 17c.6-1.8 2.2-2.8 4-2.8s3.4 1 4 2.8" /></>],
    ['activity', `${CHECKIN_PATH}?view=activity`, <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>],
  ];
  // Each station has its own tab: Arrivals, Badges or Items, between Desk and Activity.
  const navShown = NAV.filter(([key]) => ['desk', 'activity', station].includes(key));
  const navBar = (
    <nav className={styles.navBar} aria-label={k('nav.label')}>
      <div className={styles.navInner}>
        {navShown.map(([key, to, icon]) => (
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
  if (access.state === 'ready' && activityView && station) {
    body = activityScreen();
  } else if (access.state === 'loading' || (access.state === 'ready' && people === null && !loadError)) {
    body = message(k('loading'));
  } else if (access.state === 'signin') {
    body = message(k('signInTitle'), k('signInText'), <Button href={loginUrl(here)}>{k('signIn')}</Button>);
  } else if (access.state === 'denied') {
    body = message(k('deniedTitle'), k('deniedText', { email: access.email }), <Button variant="secondary" href={logoutUrl(loginUrl(here))}>{k('signInOther')}</Button>);
  } else if (access.state === 'error' || loadError) {
    body = message(k('error'), null, <Button onClick={() => { setLoadError(false); if (access.state === 'ready') { setPeople(null); load(); } else checkAccess().then(setAccess); }}>{k('retry')}</Button>);
  } else if (!station) {
    // A station must be chosen first (approved: separate stations): no screen opens before it.
    body = home();
  } else if (number) {
    body = registration();
  } else if (listView || badgesView) {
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
    const foldPeople = !station && itemsFirst;
    const peopleBlock = foldPeople && !showPeople ? (
      <>
        <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('people', { here: arrived, count: people.length })}</h2>
        <div className={styles.row}>
          <div>
            <p className={styles.rowName}>{people.map((p) => p.firstName).join(', ')}</p>
            <p className={styles.rowSub}>
              {everyoneHere
                ? withBy(k('everyoneArrived', { time: moment(lastIn) }), lastPerson?.checkedInBy)
                : arrived ? `${people.filter((p) => !p.checkedIn).map((p) => p.firstName).join(', ')} · ${k('stations.notIn')}` : k('stations.notIn')}
            </p>
          </div>
          <button ref={showButton} type="button" className={styles.showPeople} aria-expanded="false" onClick={() => setShowPeople(true)}>{k('showPeople')}</button>
        </div>
      </>
    ) : (
      <>
        <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('people', { here: arrived, count: people.length })}</h2>
        {people.map((p) => (
          <React.Fragment key={p.id}>
            <div className={styles.row}>
              <div>
                <p className={styles.rowName}>{p.fullName}</p>
                <p className={styles.rowSub}>
                  {p.checkedIn
                    ? withBy(k('checkedInAt', { time: time(p.checkedInAt) }), p.checkedInBy)
                    : [typeName(p), passText(p), p.badgeName && p.badgeName !== p.firstName ? k('badge', { name: p.badgeName }) : '', dietText(p)].filter(Boolean).join(' · ')}
                </p>
                {correctButton(p)}
              </div>
              <Switch locked={!online} on={Boolean(p.checkedIn)} busy={busy[p.id]} label={k('switchLabel', { name: p.fullName })} onChange={(on) => update(p, { checkedIn: on })} />
            </div>
            {detailsSlot(p, false)}
          </React.Fragment>
        ))}
      </>
    );
    const badgePeople = people.filter(needsBadge);
    const unprinted = badgePeople.filter((p) => !p.badgePrintedAt);
    const roleText = (p) => (badgeKind(p) === 'day' ? passText(p) : k(`badges.roles.${badgeKind(p)}`));
    const printedText = (p) => [printedLine(p), badgePos[p.id] ? k('badges.position', { n: badgePos[p.id] }) : '']
      .filter(Boolean).join(' · ');
    const badgeRow = (p) => (
      <div key={`badge-${p.id}`} className={styles.row}>
        <div>
          <p className={styles.rowName}>{p.badgeName || p.firstName}</p>
          <p className={mergeClasses(styles.rowSub, p.badgePrintedAt && styles.printedText)}>{p.badgePrintedAt ? printedText(p) : station === 'badges' && !p.checkedIn ? k('stations.notIn') : roleText(p)}</p>
          {station === 'badges' && correctButton(p)}
        </div>
        {printer.on && personPrint(p)}
      </div>
    );
    const badgeBlockRow = (p) => <React.Fragment key={`badge-${p.id}`}>{badgeRow(p)}{reasonPanel(`p:${p.id}`, styles.whyInset)}{station === 'badges' && detailsSlot(p, false)}</React.Fragment>;
    // Items station: who is here, read-only (check-in is done at Arrivals).
    const peopleList = (
      <>
        <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('people', { here: arrived, count: people.length })}</h2>
        {people.map((p) => (
          <div key={`who-${p.id}`} className={styles.row}>
            <div>
              <p className={styles.rowName}>{p.fullName}</p>
              <p className={styles.rowSub}>{p.checkedIn ? k('checkedInAt', { time: time(p.checkedInAt) }) : k('stations.notIn')}</p>
            </div>
          </div>
        ))}
      </>
    );
    // On a phone (no printer) the badges still to print are one line: they come out at the desk.
    const badgesBlock = badgePeople.length > 0 && (
      <>
        <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('badges.title', { printed: badgePeople.length - unprinted.length, count: badgePeople.length })}</h2>
        {printer.on ? badgePeople.map(badgeBlockRow) : (
          <>
            {unprinted.length > 0 && (
              <div className={styles.row}>
                <div>
                  <p className={styles.rowName}>{unprinted.map((p) => p.badgeName || p.firstName).join(', ')}</p>
                  <p className={styles.rowSub}>{k('badges.atDesk')}</p>
                </div>
              </div>
            )}
            {badgePeople.filter((p) => p.badgePrintedAt).map(badgeBlockRow)}
          </>
        )}
        {printer.on && familyAction(people)}
        {printer.on && reasonPanel(`f:${people[0].orderNumber}`, styles.whyInset)}
      </>
    );
    const notHere = badgePeople.filter((p) => !p.checkedIn);
    const notInWarn = notHere.length > 0 && (
      <p className={styles.stationWarn} role="note">{k('stations.sendBack', { count: notHere.length, names: notHere.map((p) => p.firstName).join(', ') })}</p>
    );
    const waitingHere = !station && !printer.on && people.some((p) => p.checkedIn && needsBadge(p) && !p.badgePrintedAt);
    const notes = people.flatMap((p) => [p.dietaryNote, p.accessibility].filter(Boolean).map((note) => ({ id: `${p.id}-${note}`, text: k('note', { name: p.firstName, note }) })));
    return (
      <div className={mergeClasses(styles.wrap, styles.narrow)}>
        {station === 'items' || station === 'badges' ? (
          <Link className={styles.backLink} to={`${CHECKIN_PATH}?view=${station}`}>
            <span aria-hidden="true">‹</span>
            {k(`nav.${station}`)}
          </Link>
        ) : (
          <Link className={styles.backLink} to={`${CHECKIN_PATH}?view=all`} aria-label={k('backToArrivals')}>
            <span aria-hidden="true">‹</span>
            {k('nav.arrivals')}
          </Link>
        )}
        {saveError && <p className={styles.alert} role="alert">{k('notSaved')}</p>}
        {cameraNotice()}
        <div className={styles.card}>
          <div className={styles.regHead}>
            <h1 className={mergeClasses(styles.regNumber, 'checkin-sans')}>{first.orderNumber}</h1>
            <p className={styles.regSub}>{showItems && allDone ? k('allDone') : showItems && itemsFirst ? k('everyoneOwed', { count: owed }) : `${first.fullName} · ${k('paid')}`}</p>
          </div>
          {station === 'arrivals' && <>{peopleBlock}<p className={styles.stationNext}>{k('stations.next')}</p></>}
          {station === 'badges' && <>{badgesBlock}{notInWarn}</>}
          {station === 'items' && <>{itemsBlock}{peopleList}</>}
          {!station && (itemsFirst ? <>{itemsBlock}{peopleBlock}{badgesBlock}</> : <>{peopleBlock}{badgesBlock}{itemsBlock}</>)}
          {notes.map((n) => <p key={n.id} className={styles.note}>{n.text}</p>)}
          <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('searchTitle')}</h2>
          <div className={styles.search}>{searchBox('checkin-search', everyone, true)}</div>
        </div>
        {printer.on && waitList.length > 0 && <div className={styles.badgeSent}>{printControl(false)}</div>}
        {fewConfirm()}
        {unsavedNote(styles.badgeSent)}
        {sentNote(styles.badgeSent)}
        {waitingHere && <p className={styles.badgeInfo} role="status">{k('badges.noPrinter')}</p>}
        <div className={styles.belowCol}>
          {scanButton(k('scanNext'), styles.scanNext)}
        </div>
        {foot}
      </div>
    );
  }

  // Badge printer settings (Desk tab), for this computer only: on the computer next to the printer.
  function printerCard() {
    const waitingNames = waitList.slice(0, 6).map((p) => p.fullName).join(', ') + (waitList.length > 6 ? '…' : '');
    return (
      <div className={styles.owedCard}>
        <div className={styles.regHead}>
          <h2 className={mergeClasses(styles.regNumber, 'checkin-sans')}>{k('badges.printer.title')}</h2>
          <p className={styles.regSub}>{k('badges.printer.lead')}</p>
        </div>
        <div className={styles.row}>
          <div><p className={styles.rowName}>{k('badges.printer.on')}</p><p className={styles.rowSub}>{k('badges.printer.onHelp')}</p></div>
          <Switch on={printer.on} label={k('badges.printer.on')} onChange={(on) => setPrinter({ on })} />
        </div>
        {printer.on && (
          <>
            <div className={styles.row}>
              <div><p className={styles.rowName}>{k('badges.printer.auto')}</p><p className={styles.rowSub}>{k('badges.printer.autoHelp')}</p></div>
              <Switch on={printer.auto} label={k('badges.printer.auto')} onChange={(auto) => setPrinter({ auto })} />
            </div>
            <div className={styles.printerButtons}>
              <Button variant="secondary" onClick={() => printTest()}>{k('badges.printer.test')}</Button>
            </div>
            {waitList.length > 0 && (
              <>
                <h3 className={mergeClasses(styles.section, 'checkin-sans')}>{k('badges.printer.waiting', { count: waitList.length })}</h3>
                <div className={styles.row}>
                  <div><p className={styles.rowName}>{waitingNames}</p><p className={styles.rowSub}>{k('badges.printer.waitingSub')}</p></div>
                </div>
                <div className={styles.badgeAll}>{printControl(false)}</div>
                {fewConfirm()}
              </>
            )}
          </>
        )}
        {unsavedNote(styles.printerHelp)}
        {sentNote(styles.printerHelp, { paddingBottom: 16 })}
      </div>
    );
  }

  // Home screen (approved mockup "Opens full-screen on the desk"): scan, search, counters.
  function home() {
    if (!station) {
      return (
        <div className={mergeClasses(styles.wrap, styles.narrow)}>
          {stationChooser()}
          {foot}
        </div>
      );
    }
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
        <div className={styles.counters} style={showItems ? undefined : { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          <div className={styles.counter}><span className={styles.counterValue}>{arrived}</span><span className={styles.counterLabel}>{k('counters.arrived')}</span></div>
          <div className={styles.counter}><span className={styles.counterValue}>{people.length - arrived}</span><span className={styles.counterLabel}>{k('counters.notArrived')}</span></div>
          {showItems && <div className={styles.counter}><span className={styles.counterValue}>{itemsLeft}</span><span className={styles.counterLabel}>{k('counters.items')}</span></div>}
        </div>
        {showItems && summary.length > 0 && (
          <div className={styles.owedCard}>
            <h2 className={mergeClasses(styles.section, 'checkin-sans')}>{k('stillOwedTitle')}</h2>
            {owedRows.length ? owedRows.slice(0, 4).map((r) => (
              <div key={r.key} className={styles.owedLine}><span>{itemName(r)}</span><span className={styles.owedNum}>{r.owed}</span></div>
            )) : <div className={styles.owedLine}><span>{k('noneOwed')}</span></div>}
          </div>
        )}
        {printsHere && printerCard()}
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
    const DOT = { checkedIn: 'var(--leaf-700)', itemsGiven: 'var(--leaf-700)', itemHandedOut: 'var(--blue-700)', badgePrinted: 'var(--blue-950)', badgeReprinted: 'var(--blue-950)', detailsCorrected: '#5a2d9c' };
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
            {a.action === 'detailsCorrected' && a.item && <p className={styles.actSub}><Highlight text={a.item} query={activityQuery} /></p>}
            {a.action === 'badgeReprinted' && REASON_KEYS.includes(a.item) && <p className={styles.actSub}>{k('badges.reason', { reason: reasonWord(a.item) })}</p>}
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
    // The Badges screen lists people checked in: waiting to print, printed, or all of them.
    const isBadges = station === 'badges';
    const filters = isBadges ? {
      waiting: (p) => printable(p) && (!p.badgePrintedAt || reprints.has(p.id)),
      printed: (p) => printable(p) && Boolean(p.badgePrintedAt),
      everyoneIn: (p) => printable(p),
    } : {
      desk: () => true,
      notArrived: (p) => !p.checkedIn,
      arrived: (p) => p.checkedIn,
      itemsNotGiven: (p) => p.itemsToHandOut && !p.itemsGiven,
    };
    const activeTab = filters[tab] ? tab : Object.keys(filters)[0];
    const filterFor = filters[activeTab];
    const byNumber = groupByRegistration(people).reduce((m, g) => ({ ...m, [g.number]: g.people }), {});
    // A search keeps the whole family (the items sit on the first person); a row just switched
    // stays until the filter or search changes, so the keyboard focus isn't lost.
    const matchedNumbers = new Set(people.filter((p) => matches(p, query)).map((p) => p.orderNumber));
    const shown = people.filter((p) => (filterFor(p) || kept.has(p.id)) && matchedNumbers.has(p.orderNumber));
    const groups = groupByRegistration(shown);
    const view = arrivalsPaging.view(groups);
    // Columns by station: Arrivals has no badge or item columns; Badges keeps name, badge name,
    // type, check-in and badge.
    const cols = { badgeName: fullList || station === 'badges', parish: fullList || station === 'arrivals', items: fullList, badge: fullList || station === 'badges' };
    const span = 3 + (cols.badgeName ? 1 : 0) + (cols.parish ? 3 : 0) + (cols.items ? 2 : 0) + (cols.badge ? 1 : 0);
    const counts = isBadges
      ? Object.fromEntries(Object.entries(filters).map(([key, test]) => [key, people.filter(test).length]))
      : { desk: people.length, notArrived: people.length - arrived, arrived, itemsNotGiven: itemsLeft };
    const details = (p) => [typeName(p), passText(p), p.parish, dietText(p)].filter(Boolean).join(' · ');
    // A search for a name opens the families it finds; otherwise each family stays as left here.
    const searching = query.trim().length >= 2;
    const isOpen = (number) => searching || !folded.has(number);
    const toggleFold = (number) => {
      const next = new Set(folded);
      if (next.has(number)) next.delete(number); else next.add(number);
      saveFolded(next);
    };
    const anyOpen = groups.some((g) => !folded.has(g.number));
    const foldAll = () => saveFolded(anyOpen ? new Set([...folded, ...groups.map((g) => g.number)]) : new Set([...folded].filter((n) => !groups.some((g) => g.number === n))));
    const groupBadges = (all) => {
      const list = all.filter(needsBadge);
      return list.length ? k('badges.groupBadges', { printed: list.filter((p) => p.badgePrintedAt).length, count: list.length }) : '';
    };
    const foldButton = (g, all) => (
      <button type="button" className={styles.foldBtn} aria-expanded={isOpen(g.number)} aria-label={k(isOpen(g.number) ? 'badges.fold' : 'badges.unfold', { name: all[0].fullName })} onClick={() => toggleFold(g.number)}>
        <span className={styles.foldBox} aria-hidden="true">{isOpen(g.number) ? '▾' : '▸'}</span>
      </button>
    );
    // On the printing computer, everyone checked in without a badge waits here; one button prints them all.
    const picking = printer.on;
    // Below 1024px: one list in one frame, a header row per registration, one line per person.
    const cards = (
      <div className={styles.cardsOnly}>
        {groups.length ? <div className={styles.arrFrame}>{view.rows.map((g) => {
          const all = byNumber[g.number] || g.people;
          const holder = all.find((p) => p.itemLines?.length);
          const itemsText = holder && showItems ? k('linesGiven', { given: holder.itemLines.filter((l) => l.pickedUp).length, count: holder.itemLines.length }) : '';
          return (
            <section key={g.number} className={styles.arrCard} aria-label={`${g.number} · ${all[0].fullName}`}>
              <div className={styles.arrHeadRow}>
                {foldButton(g, all)}
                <Link className={mergeClasses(styles.arrHead, styles.arrHeadLink)} to={`${CHECKIN_PATH}?r=${g.number}`}>
                  <span className={styles.arrHeadMain}>
                    <span className={styles.arrHeadName}><Highlight text={all[0].fullName} query={query} /></span>
                    <span className={styles.arrHeadSub}>
                      <Highlight text={[g.number, isOpen(g.number) ? itemsText : k('badges.people', { count: all.length })].filter(Boolean).join(' · ')} query={query} />
                    </span>
                  </span>
                  <span className={styles.arrHeadMeta}>{k('groupHere', { here: all.filter((p) => p.checkedIn).length, count: all.length })}</span>
                  <span className={styles.chev} aria-hidden="true">›</span>
                </Link>
              </div>
              {isOpen(g.number) && g.people.map((p) => (
                <React.Fragment key={p.id}>
                <div className={styles.row}>
                  <div className={mergeClasses(styles.personMain, styles.personDetails)}>
                    <div>
                      <p className={styles.rowName}><Highlight text={p.fullName} query={query} /></p>
                      <p className={styles.rowSub}>{details(p)}</p>
                      {correctButton(p)}
                    </div>
                    {p.checkedIn
                      ? <p className={styles.byText}>{withBy(k('checkedInAt', { time: time(p.checkedInAt) }), p.checkedInBy)}</p>
                      : <span />}
                  </div>
                  {picking && personPrint(p)}
                  {canCheckIn
                    ? <Switch locked={!online} on={Boolean(p.checkedIn)} busy={busy[p.id]} label={k('switchLabel', { name: p.fullName })} onChange={(on) => update(p, { checkedIn: on })} />
                    : !p.checkedIn && <span className={styles.notInText}>{k('stations.notIn')}</span>}
                </div>
                {!wide && reasonPanel(`p:${p.id}`, styles.whyInset)}
                {!wide && detailsSlot(p, false)}
                </React.Fragment>
              ))}
              {picking && isOpen(g.number) && familyPrint(all) && <div className={styles.cardAction}>{familyAction(all, true)}</div>}
              {!wide && reasonPanel(`f:${g.number}`, styles.whyInset)}
              {showItems && isOpen(g.number) && g.people.filter((p) => !p.itemLines?.length && p.itemsToHandOut).map((p) => (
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
        })}
          {/* The page bar is the frame's last row, as on Items. */}
          <Pager view={view} paging={arrivalsPaging} unit="registrations" k={k} label={k('paging.pages')} />
        </div> : <p className={mergeClasses(styles.card, styles.empty)}>{k('empty')}</p>}
      </div>
    );
    return (
      <div className={styles.wrap}>
        <h1 className={styles.h1}>{k(isBadges ? 'nav.badges' : 'nav.arrivals')}</h1>
        <div className={styles.chips} role="group" aria-label={k('showLabel')}>
          {Object.keys(filters).filter((key) => showItems || key !== 'itemsNotGiven').map((key) => (
            <button key={key} type="button" aria-pressed={activeTab === key} className={mergeClasses(styles.chip, activeTab === key && styles.chipOn)} onClick={() => { setTab(key); setKept(new Set()); }}>
              {k(`tabs.${key}`)}
              <span className={styles.chipCount}>{counts[key]}</span>
            </button>
          ))}
        </div>
        {saveError && <p className={styles.alert} role="alert">{k('notSaved')}</p>}
        <div className={mergeClasses(styles.tools, styles.toolsStart)}>
          <div className={styles.toolSearch}>{searchBox('arrivals-search', people, false)}</div>
          <div className={styles.toolsLine}>
            {groups.length > 0 && !searching && (
              <button type="button" className={styles.showPeople} onClick={foldAll}>{k(anyOpen ? 'badges.collapseAll' : 'badges.expandAll')}</button>
            )}
            {printControl(true)}
            {updatedAt && <span className={mergeClasses(styles.updated, styles.pushRight)} aria-live="polite">{k('updated', { time: time(updatedAt) })}</span>}
          </div>
        </div>
        {fewConfirm()}
        {unsavedNote(styles.badgeSent)}
        {sentNote(styles.badgeSent, { margin: '-4px 0 12px' })}
        {query.trim() && <p className={styles.updated} role="status" style={{ margin: '-8px 0 12px' }}>{k('paging.match', { count: groups.length, unit: k('paging.units.registrations', { count: groups.length }) })}</p>}
        {cards}
        <div className={mergeClasses(styles.tableWrap, styles.tableOnly)} role="region" aria-label={k(`tabs.${tab}`)} tabIndex={-1}>
          {groups.length ? (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th} scope="col">{k('columns.name')}</th>
                  {cols.badgeName && <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.badge')}</th>}
                  <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.type')}</th>
                  {cols.parish && <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.parish')}</th>}
                  {cols.parish && <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.diet')}</th>}
                  <th className={styles.th} scope="col">{k('columns.checkedIn')}</th>
                  {cols.parish && <th className={styles.th} scope="col">{k('columns.by')}</th>}
                  {cols.items && <th className={mergeClasses(styles.th, styles.wide)} scope="col">{k('columns.items')}</th>}
                  {cols.items && <th className={styles.th} scope="col">{k('columns.itemsGiven')}</th>}
                  {cols.badge && <th className={styles.th} scope="col">{k('columns.badgePrinted')}</th>}
                </tr>
              </thead>
              <tbody>
                {view.rows.map((g) => {
                  const all = byNumber[g.number] || g.people;
                  return (
                    <React.Fragment key={g.number}>
                      <tr className={styles.group}>
                        <td className={styles.td} colSpan={span}>
                          <span className={styles.groupCell}>
                            {foldButton(g, all)}
                            <Link className={styles.groupLink} to={`${CHECKIN_PATH}?r=${g.number}`}>
                              <Highlight text={`${g.number} · ${all[0].fullName}`} query={query} />
                            </Link>
                            <span className={styles.groupMeta}>
                              {[' ', k('groupHere', { here: all.filter((p) => p.checkedIn).length, count: all.length }), cols.badge && groupBadges(all)].filter(Boolean).join(' · ').trim()}
                            </span>
                            {picking && familyAction(all, true)}
                          </span>
                        </td>
                      </tr>
                      {wide && asking?.key === `f:${g.number}` && <tr><td colSpan={span} className={styles.dfCell}>{reasonPanel(`f:${g.number}`, styles.whyInset)}</td></tr>}
                      {isOpen(g.number) && g.people.map((p) => (
                        <React.Fragment key={p.id}>
                        <tr>
                          <td className={mergeClasses(styles.td, styles.nameCell, styles.keepWords)}>
                            <Highlight text={p.fullName} query={query} />
                            <br />
                            {correctButton(p)}
                          </td>
                          {cols.badgeName && <td className={mergeClasses(styles.td, styles.wide, styles.keepWords)}><Highlight text={p.badgeName} query={query} /></td>}
                          <td className={mergeClasses(styles.td, styles.wide, styles.keepWords)}>{[typeName(p), passText(p)].filter(Boolean).join(' · ')}</td>
                          {cols.parish && <td className={mergeClasses(styles.td, styles.wide, styles.keepWords)}>{p.parish}</td>}
                          {cols.parish && <td className={mergeClasses(styles.td, styles.wide, styles.keepWords)}>{dietText(p)}</td>}
                          <td className={styles.td}>
                            <span className={styles.cellFlex}>
                              {canCheckIn && <Switch locked={!online} on={Boolean(p.checkedIn)} busy={busy[p.id]} label={k('switchLabel', { name: p.fullName })} onChange={(on) => update(p, { checkedIn: on })} />}
                              {p.checkedIn ? <span className={mergeClasses(styles.pill, styles.pillOn)}>{time(p.checkedInAt)}</span> : !canCheckIn && <span className={styles.notInText}>{k('stations.notIn')}</span>}
                            </span>
                          </td>
                          {cols.parish && <td className={mergeClasses(styles.td, styles.updated, styles.keepWords)}>
                            {p.checkedIn && p.checkedInBy ? <>{p.checkedInBy.split('@')[0]}{p.checkedInBy.includes('@') && <>@<wbr />{p.checkedInBy.split('@').slice(1).join('@')}</>}</> : ''}
                          </td>}
                          {cols.items && <td className={mergeClasses(styles.td, styles.wide, styles.keepWords)}>{p.itemsToHandOut}</td>}
                          {cols.items && <td className={styles.td}>
                            {p.itemLines?.length ? (
                              // Handed out line by line on the registration screen.
                              <Link className={mergeClasses(styles.pill, styles.pillLink, p.itemLines.every((l) => l.pickedUp) && styles.pillOn)} to={`${CHECKIN_PATH}?r=${p.orderNumber}`}>
                                {k('linesGiven', { given: p.itemLines.filter((l) => l.pickedUp).length, count: p.itemLines.length })}
                              </Link>
                            ) : p.itemsToHandOut && (
                              <Switch locked={!online} on={Boolean(p.itemsGiven)} busy={busy[p.id]} label={k('itemsGivenFor', { name: p.fullName })} onChange={(on) => update(p, { itemsGiven: on })} />
                            )}
                          </td>}
                          {cols.badge && <td className={mergeClasses(styles.td, styles.keepWords)}>
                            {needsBadge(p) && (
                              <span className={styles.badgeCell}>
                                {p.badgePrintedAt ? <span className={styles.printedText}>{printedLine(p)}</span> : !(picking && printable(p)) && '—'}
                                {picking && personPrint(p)}
                              </span>
                            )}
                          </td>}
                        </tr>
                        {wide && asking?.key === `p:${p.id}` && <tr><td colSpan={span} className={styles.dfCell}>{reasonPanel(`p:${p.id}`, styles.whyInset)}</td></tr>}
                        {wide && (editing === p.id || detailsDone?.id === p.id) && (
                          <tr><td colSpan={span} className={styles.dfCell}>{detailsSlot(p, true)}</td></tr>
                        )}
                        </React.Fragment>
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
      {access.state === 'ready' && station && navBar}
      {stationPanel}
      </div>
      {body}
      {undo && (
        <div className={styles.undoBar} role="status">
          <span className={styles.undoText}>
            {undo.text}
            {undo.warn && <span className={styles.undoWarn}>{undo.warn}</span>}
          </span>
          {undo.run && <button type="button" className={styles.undoBtn} onClick={() => { const { run } = undo; setUndo(null); clearTimeout(undoTimer.current); run(); }}>{k('undo')}</button>}
        </div>
      )}
      {scanning && <CheckinScanner onFound={found} onFail={failed} onClose={closeScan} onSearch={searchInstead} />}
    </>
  );
}
