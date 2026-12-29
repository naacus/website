import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import {
  ChevronDown16Regular, ChevronDown20Regular, Navigation24Regular, Dismiss24Regular, ArrowRight16Regular,
  Info20Regular, PeopleTeam20Regular, Apps20Regular, CalendarLtr20Regular, Image20Regular, Link20Regular,
  BookOpen20Regular, News20Regular, QuestionCircle20Regular, Heart20Regular, CheckmarkCircle20Regular,
  HandRight20Regular, Money20Regular, Mail20Regular, PersonFeedback20Regular,
} from '@fluentui/react-icons';
import { convention2027, formatConventionDateRange } from '../data/convention2027';
import { updateLanguageProperty } from '../services/googleAnalyticsService';
import { handleNavigation, isActivePath } from '../services/navigationService';
import { useAnalytics } from '../hooks/useAnalytics';
import { isModifiedClick } from '../utils/linkClicks';

const focusRing = {
  outlineStyle: 'solid',
  outlineWidth: '3px',
  outlineColor: 'var(--blue-500)',
  outlineOffset: '2px',
};

const pill = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  height: '44px',
  ...shorthands.padding('0', '20px'),
  ...shorthands.borderRadius('999px'),
  fontFamily: 'inherit',
  fontSize: '14.5px',
  fontWeight: 600,
  whiteSpace: 'nowrap',
  textDecorationLine: 'none',
  cursor: 'pointer',
  ':focus-visible': focusRing,
};

const useStyles = makeStyles({
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 1000,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    backdropFilter: 'saturate(180%) blur(12px)',
    WebkitBackdropFilter: 'saturate(180%) blur(12px)',
    borderBottom: '1px solid var(--line-warm)',
  },
  inner: {
    maxWidth: '1264px',
    height: 'var(--header-height)',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('0', '32px'),
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('20px'),
    '@media (max-width: 768px)': {
      ...shorthands.padding('0', '16px'),
      ...shorthands.gap('8px'),
    },
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    flexShrink: 0,
    ...shorthands.padding('4px', '4px', '4px', '0'),
    ...shorthands.border('none'),
    ...shorthands.borderRadius('8px'),
    backgroundColor: 'transparent',
    textAlign: 'left',
    cursor: 'pointer',
    ':focus-visible': focusRing,
  },
  logo: {
    width: '40px',
    height: '50px',
    objectFit: 'contain',
    display: 'block',
    '@media (max-width: 768px)': { width: '34px', height: '42px' },
  },
  words: {
    display: 'flex',
    flexDirection: 'column',
    lineHeight: 1.15,
  },
  name: {
    fontSize: '19px',
    fontWeight: 700,
    letterSpacing: '0.02em',
    color: 'var(--blue-950)',
  },
  tagline: {
    marginTop: '2px',
    fontSize: '10.5px',
    fontWeight: 600,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: 'var(--leaf-700)',
    '@media (max-width: 1279px)': { display: 'none' },
  },
  // Longer translations (French) wrap the tagline onto two lines so the menu keeps its room.
  taglineWrap: { maxWidth: '172px', whiteSpace: 'normal', letterSpacing: '0.06em' },
  nav: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.gap('2px'),
    flex: 1,
    minWidth: 0,
    '@media (max-width: 1024px)': { display: 'none' },
  },
  navLink: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('4px'),
    height: '44px',
    ...shorthands.padding('0', '7px'),
    '@media (max-width: 1360px)': { fontSize: '14.5px' },
    ...shorthands.border('none'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: 'transparent',
    color: 'var(--ink-body)',
    textDecoration: 'none',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 500,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    '& svg': { fontSize: '11px', opacity: 0.6 },
    ':hover': { backgroundColor: '#FAF7EF', color: 'var(--blue-950)' },
    ':focus-visible': focusRing,
  },
  // Open section: a pale blue pill. The section of the page you are on: a blue underline.
  navLinkOpen: { backgroundColor: '#EAF1FF', color: 'var(--blue-700)', fontWeight: 600, ':hover': { backgroundColor: '#EAF1FF', color: 'var(--blue-700)' } },
  navLinkOn: {
    color: 'var(--blue-950)',
    fontWeight: 600,
    boxShadow: 'inset 0 -3px 0 var(--blue-700)',
    ...shorthands.borderRadius('0'),
  },
  chev: { transitionProperty: 'transform', transitionDuration: '0.15s', '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' } },
  chevOpen: { transform: 'rotate(180deg)' },
  right: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('10px'),
    marginLeft: 'auto',
    flexShrink: 0,
  },
  member: {
    ...pill,
    backgroundColor: 'transparent',
    color: 'var(--blue-950)',
    ...shorthands.border('1.5px', 'solid', 'var(--blue-950)'),
    ':hover': { backgroundColor: 'var(--blue-950)', color: '#ffffff' },
    '@media (max-width: 1200px)': { display: 'none' },
  },
  donate: {
    ...pill,
    ...shorthands.border('none'),
    backgroundColor: 'var(--blue-700)',
    color: '#ffffff',
    ':hover': { backgroundColor: 'var(--blue-800)' },
    '@media (max-width: 768px)': {
      height: '44px',
      boxSizing: 'border-box',
      ...shorthands.padding('0', '16px'),
      fontSize: '14px',
    },
  },
  donateOn: {
    backgroundColor: 'var(--blue-800)',
  },
  menuButton: {
    display: 'none',
    '@media (max-width: 1024px)': {
      display: 'inline-grid',
      placeItems: 'center',
      width: '44px',
      height: '44px',
      ...shorthands.padding('0'),
      ...shorthands.border('1.5px', 'solid', 'var(--line-warm)'),
      ...shorthands.borderRadius('999px'),
      backgroundColor: '#ffffff',
      color: 'var(--blue-950)',
      cursor: 'pointer',
      ':focus-visible': focusRing,
    },
  },
  // Desktop panel under the header, over a shade on the page.
  shade: {
    position: 'absolute', left: 0, right: 0, top: '100%', height: '100vh', backgroundColor: 'rgba(4,26,71,.35)',
    '@media (max-width: 1024px)': { display: 'none' },
  },
  panel: {
    position: 'absolute', left: 0, right: 0, top: '100%',
    // Short windows: the panel scrolls instead of running off the screen (room left for the top bar).
    maxHeight: 'calc(100vh - var(--header-height) - 48px)', overflowY: 'auto', overscrollBehavior: 'contain',
    backgroundColor: '#ffffff', borderTop: '1px solid var(--line-warm)', boxShadow: '0 24px 40px -18px rgba(4,26,71,.35)',
    '@media (max-width: 1024px)': { display: 'none' },
    '@media (prefers-reduced-motion: no-preference)': {
      animationName: { from: { opacity: 0, transform: 'translateY(-6px)' }, to: { opacity: 1, transform: 'none' } },
      animationDuration: '0.16s',
    },
  },
  panelInner: {
    maxWidth: '1264px', ...shorthands.margin('0', 'auto'), ...shorthands.padding('28px', '32px', '32px'),
    display: 'grid', gridTemplateColumns: '240px minmax(0, 1fr)', ...shorthands.gap('40px'), alignItems: 'start',
  },
  panelInnerCard: { gridTemplateColumns: '240px minmax(0, 1fr) 320px' },
  panelTitle: { fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 600, color: 'var(--blue-950)', ...shorthands.margin('0', '0', '6px') },
  panelText: { fontSize: '14.5px', lineHeight: 1.5, color: 'var(--ink-muted)', ...shorthands.margin('0') },
  items: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', ...shorthands.gap('4px', '16px'), alignContent: 'start' },
  items4: { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
  item: {
    display: 'flex', ...shorthands.gap('12px'), alignItems: 'flex-start', ...shorthands.padding('12px', '14px'), ...shorthands.borderRadius('12px'),
    textDecorationLine: 'none', color: 'inherit', minHeight: '44px',
    ':hover': { backgroundColor: '#F4F7FD' },
    ':focus-visible': { ...focusRing, backgroundColor: '#F4F7FD' },
  },
  itemOn: { backgroundColor: '#F4F7FD', '& b': { color: 'var(--blue-700)' } },
  icon: {
    flexShrink: 0, width: '36px', height: '36px', ...shorthands.borderRadius('10px'), backgroundColor: '#EAF1FF', color: 'var(--blue-700)',
    display: 'grid', placeItems: 'center',
  },
  itemName: { display: 'block', fontSize: '15.5px', fontWeight: 600, color: 'var(--blue-950)' },
  itemText: { display: 'block', fontSize: '13.5px', lineHeight: 1.4, color: 'var(--ink-muted)', marginTop: '2px' },
  card: {
    display: 'flex', flexDirection: 'column', ...shorthands.borderRadius('16px'), ...shorthands.overflow('hidden'),
    backgroundColor: 'var(--blue-950)', color: '#ffffff', textDecorationLine: 'none',
    ':focus-visible': focusRing,
    ':hover': { '& span[data-more]': { textDecorationLine: 'underline' } },
  },
  cardPhoto: { width: '100%', height: '128px', objectFit: 'cover', display: 'block' },
  cardBody: { display: 'flex', flexDirection: 'column', ...shorthands.gap('4px'), ...shorthands.padding('14px', '18px', '18px') },
  cardKicker: { fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#B9E07A' },
  cardTitle: { fontFamily: 'var(--font-serif)', fontSize: '20px', fontWeight: 600, lineHeight: 1.2 },
  cardText: { fontSize: '13.5px', color: '#C9D3EA' },
  cardMore: { display: 'inline-flex', alignItems: 'center', ...shorthands.gap('6px'), marginTop: '8px', color: 'var(--sun-300, #F5D76E)', fontWeight: 600, fontSize: '14px' },
  // Phone: a full-screen menu.
  sheet: {
    // Above the floating Donate and chat buttons (1200, 1300) and the cookie banner (1400): focus is
    // kept inside the menu, so nothing on top of it may be out of keyboard reach. The banner shows again on close.
    position: 'fixed', inset: 0, zIndex: 1450, backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column',
    '@media (min-width: 1025px)': { display: 'none' },
  },
  sheetHead: {
    display: 'flex', alignItems: 'center', ...shorthands.gap('10px'), height: 'var(--header-height)', flexShrink: 0,
    ...shorthands.padding('0', '16px'), borderBottom: '1px solid var(--line-warm)',
  },
  close: {
    marginLeft: 'auto', width: '44px', height: '44px', display: 'grid', placeItems: 'center', ...shorthands.padding('0'),
    ...shorthands.border('none'), ...shorthands.borderRadius('999px'), backgroundColor: '#F3F2EF', color: 'var(--blue-950)', cursor: 'pointer',
    ':focus-visible': focusRing,
  },
  sheetBody: { flexGrow: 1, overflowY: 'auto', ...shorthands.padding('12px', '16px'), overscrollBehavior: 'contain' },
  feature: {
    display: 'flex', alignItems: 'center', ...shorthands.gap('12px'), backgroundColor: 'var(--blue-950)', color: '#ffffff',
    ...shorthands.borderRadius('14px'), ...shorthands.padding('12px'), textDecorationLine: 'none', marginBottom: '8px',
    ':focus-visible': focusRing,
  },
  featurePhoto: { width: '64px', height: '64px', ...shorthands.borderRadius('10px'), objectFit: 'cover', flexShrink: 0 },
  featureName: { display: 'block', fontSize: '16px', fontWeight: 700 },
  featureText: { display: 'block', fontSize: '13px', color: '#C9D3EA' },
  row: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minHeight: '54px',
    ...shorthands.padding('0', '4px'), ...shorthands.border('none'), borderBottom: '1px solid var(--line-warm)',
    backgroundColor: 'transparent', fontFamily: 'inherit', fontSize: '17px', fontWeight: 600, color: 'var(--blue-950)',
    textDecorationLine: 'none', textAlign: 'left', cursor: 'pointer',
    ':focus-visible': focusRing,
  },
  rowOpen: { color: 'var(--blue-700)', borderBottomColor: 'transparent' },
  sub: { display: 'flex', flexDirection: 'column', ...shorthands.padding('0', '0', '10px'), borderBottom: '1px solid var(--line-warm)' },
  subItem: {
    display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '48px', ...shorthands.padding('6px', '12px'),
    ...shorthands.borderRadius('10px'), textDecorationLine: 'none', color: 'inherit',
    ':focus-visible': focusRing,
  },
  subItemOn: { backgroundColor: '#F4F7FD', '& b': { color: 'var(--blue-700)' } },
  subName: { fontSize: '16px', fontWeight: 500, color: 'var(--ink-strong, #121A36)' },
  subText: { fontSize: '13px', color: 'var(--ink-muted)' },
  sheetFoot: {
    flexShrink: 0, display: 'flex', flexDirection: 'column', ...shorthands.gap('10px'),
    ...shorthands.padding('12px', '16px', '18px'), borderTop: '1px solid var(--line-warm)',
  },
  footButton: { width: '100%', height: '48px', boxSizing: 'border-box', fontSize: '15px' },
  lang: { display: 'flex', alignItems: 'center', ...shorthands.gap('6px'), fontSize: '14px', color: 'var(--ink-muted)' },
  langButton: {
    minWidth: '48px', height: '44px', ...shorthands.padding('0', '12px'), ...shorthands.borderRadius('999px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'), backgroundColor: '#ffffff', fontFamily: 'inherit', fontWeight: 600, fontSize: '14px',
    color: 'var(--ink-body)', cursor: 'pointer', ':focus-visible': focusRing,
  },
  langOn: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.borderColor('var(--blue-950)') },
  prayer: { marginLeft: 'auto', color: 'var(--blue-700)', fontWeight: 600, textDecorationLine: 'none', minHeight: '44px', display: 'inline-flex', alignItems: 'center' },
});

/**
 * The menu sections, each with the pages it groups. `desc`: the one line under each page in the
 * panel (header.menu.desc.<desc>); `phone: false`: left out of the phone list (a button there).
 */
export const NAV_SECTIONS = [
  {
    key: 'about',
    labelKey: 'header.nav.about',
    items: [
      { path: '/about', labelKey: 'header.nav.aboutUs', action: 'about', desc: 'about', Icon: Info20Regular },
      { path: '/leadership', labelKey: 'header.nav.leadership', action: 'leadership', desc: 'leadership', Icon: PeopleTeam20Regular },
    ],
  },
  {
    key: 'ministries',
    labelKey: 'header.nav.ministries',
    items: [
      { path: '/fellowship-ministries', labelKey: 'header.nav.allMinistries', action: 'fellowship_ministries', desc: 'ministries', Icon: Apps20Regular },
      { path: '/programs-activities', labelKey: 'header.nav.programs', action: 'programs_activities', desc: 'activities', Icon: CalendarLtr20Regular },
    ],
    prefixes: ['/ministries/'],
  },
  {
    key: 'events',
    labelKey: 'header.nav.events',
    items: [
      { path: '/events', labelKey: 'header.nav.upcomingEvents', action: 'events', desc: 'events', Icon: CalendarLtr20Regular },
      // A translation key, not a credential: gitleaks' generic-api-key rule flags it.
      { path: '/2025', labelKey: 'header.nav.naacus2025', action: 'naacus_2025', desc: 'naacus2025', Icon: Image20Regular }, // gitleaks:allow
    ],
  },
  {
    key: 'conference',
    labelKey: 'header.nav.conference2027',
    // One page: the map, hotel and travel are sections of /2027.
    items: [{ path: '/2027', labelKey: 'header.nav.conference2027', action: 'conference_2027' }],
  },
  {
    key: 'resources',
    labelKey: 'header.nav.resources',
    items: [
      { path: '/resources', labelKey: 'header.nav.resourcesLinks', action: 'resources', desc: 'resources', Icon: Link20Regular },
      { path: '/prayer-library', labelKey: 'header.nav.prayers', action: 'prayer_library', desc: 'prayers', Icon: BookOpen20Regular },
      { path: '/newsletters', labelKey: 'header.nav.newsletters', action: 'newsletters', desc: 'newsletters', Icon: News20Regular },
      { path: '/faq', labelKey: 'header.nav.faq', action: 'faq', desc: 'faq', Icon: QuestionCircle20Regular },
    ],
  },
  {
    key: 'getInvolved',
    labelKey: 'header.nav.getInvolved',
    card: true,
    items: [
      { path: '/membership', labelKey: 'header.nav.membership', action: 'membership', desc: 'membership', Icon: Heart20Regular },
      { path: '/dues-registration', labelKey: 'header.nav.duesRegistration', action: 'dues_registration', desc: 'dues', Icon: CheckmarkCircle20Regular },
      { path: '/volunteer', labelKey: 'header.nav.volunteer', action: 'volunteer', desc: 'volunteer', Icon: HandRight20Regular },
      { path: '/donation', labelKey: 'header.donate', action: 'donation', desc: 'donate', Icon: Money20Regular, phone: false },
      { path: '/contact', labelKey: 'header.nav.contact', action: 'contact', desc: 'contact', Icon: Mail20Regular },
      { path: '/feedback', labelKey: 'header.nav.feedback', action: 'feedback', desc: 'feedback', Icon: PersonFeedback20Regular },
    ],
  },
];

export const isSectionActive = (section, pathname) =>
  section.items.some((item) => isActivePath(item.path, pathname)) ||
  (section.prefixes || []).some((prefix) => pathname.startsWith(prefix));

const CARD_PHOTO = '/images/naacus2025/assembly-hall-640.webp';
const HOVER_OPEN_MS = 120;
const HOVER_CLOSE_MS = 220;
const FOCUSABLE = 'a[href], button:not([disabled])';

function Header() {
  const { t, i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').slice(0, 2);
  const longLabels = lang === 'fr';
  const styles = useStyles();
  const navigate = useNavigate();
  const location = useLocation();
  const { trackCTA } = useAnalytics();

  const [openKey, setOpenKey] = useState(null); // desktop panel
  const [sheetOpen, setSheetOpen] = useState(false); // phone menu
  const [phoneSection, setPhoneSection] = useState(null);
  const headerRef = useRef(null);
  const panelRef = useRef(null);
  const sheetRef = useRef(null);
  const menuButtonRef = useRef(null);
  const triggerRefs = useRef({});
  const timer = useRef(null);

  const go = (path, label) => {
    if (label) trackCTA('navigation', 'header_menu', label);
    // A link chosen from the panel or the phone menu is about to disappear: keep keyboard users'
    // place by moving focus to the section's button (or the menu button) first.
    const active = document.activeElement;
    if (openKey && panelRef.current?.contains(active)) triggerRefs.current[openKey]?.focus();
    else if (sheetRef.current?.contains(active)) menuButtonRef.current?.focus();
    setOpenKey(null);
    setSheetOpen(false);
    // The logo and "Home" go to '/' with no section, so the service scrolls to the top.
    handleNavigation({ path: path || '/', sectionId: null, currentPathname: location.pathname, navigate });
  };
  const follow = (path, label) => (e) => { if (isModifiedClick(e)) return; e.preventDefault(); go(path, label); };
  const isOn = (path) => isActivePath(path, location.pathname);

  const date = formatConventionDateRange(convention2027.startDate, convention2027.endDate, lang === 'fr' ? 'fr-FR' : 'en-US');
  const venue = `${convention2027.venue.name}, ${convention2027.venue.locality}, ${convention2027.region}`;

  // Close everything when the page changes.
  useEffect(() => { setOpenKey(null); setSheetOpen(false); }, [location.pathname]);

  // Desktop panel: a click outside the header closes it.
  useEffect(() => {
    if (!openKey) return undefined;
    const onDown = (e) => { if (!headerRef.current?.contains(e.target)) setOpenKey(null); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [openKey]);

  const closePanel = useCallback((focusTrigger) => {
    const key = openKey;
    setOpenKey(null);
    if (focusTrigger && key) triggerRefs.current[key]?.focus();
  }, [openKey]);

  // Esc closes a panel opened by hover too (focus may still be on the page); the phone menu has its own.
  useEffect(() => {
    if (!openKey || sheetOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closePanel(true); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openKey, sheetOpen, closePanel]);

  // Widening the window to desktop size closes the phone menu (so its scroll lock and focus trap end).
  useEffect(() => {
    if (!sheetOpen || !window.matchMedia) return undefined;
    const wide = window.matchMedia('(min-width: 1025px)');
    const onChange = () => { if (wide.matches) setSheetOpen(false); };
    onChange();
    wide.addEventListener?.('change', onChange);
    return () => wide.removeEventListener?.('change', onChange);
  }, [sheetOpen]);

  // Tabbing out of the header closes the panel (focus stays where it went).
  const onHeaderBlur = (e) => {
    if (openKey && e.relatedTarget && !headerRef.current?.contains(e.relatedTarget)) setOpenKey(null);
  };

  const hoverOpen = (key) => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpenKey(key), openKey ? 0 : HOVER_OPEN_MS); };
  // The pointer leaving closes the panel, but not while one of its links has keyboard focus
  // (Esc, Tab out and a click outside still close it then).
  const hoverClose = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!panelRef.current?.contains(document.activeElement)) setOpenKey(null);
    }, HOVER_CLOSE_MS);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const panelLinks = () => [...(panelRef.current?.querySelectorAll('a[href]') || [])];
  const onTriggerKey = (e, key) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpenKey(key);
      requestAnimationFrame(() => panelLinks()[0]?.focus());
    } else if (e.key === 'Escape') {
      closePanel(true);
    }
  };
  const onPanelKey = (e) => {
    const links = panelLinks();
    const i = links.indexOf(document.activeElement);
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (step && i >= 0) {
      e.preventDefault();
      links[(i + step + links.length) % links.length].focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closePanel(true);
    }
  };

  // Phone menu: the section of the current page starts open; Esc closes; Tab stays inside; no page scroll.
  const openSheet = () => {
    setPhoneSection(NAV_SECTIONS.find((s) => s.items.length > 1 && isSectionActive(s, location.pathname))?.key || null);
    setSheetOpen(true);
  };
  const closeSheet = useCallback(() => { setSheetOpen(false); menuButtonRef.current?.focus(); }, []);
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.querySelector('button')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
      if (e.key !== 'Tab') return;
      const all = [...sheetRef.current.querySelectorAll(FOCUSABLE)];
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', onKey); };
  }, [sheetOpen, closeSheet]);

  const setLanguage = (code) => { i18n.changeLanguage(code); updateLanguageProperty(code); };
  const openSection = NAV_SECTIONS.find((s) => s.key === openKey);

  return (
    <header className={styles.header} ref={headerRef} onMouseLeave={openKey ? hoverClose : undefined} onBlur={onHeaderBlur}>
      <div className={styles.inner}>
        <button type="button" className={styles.brand} onClick={() => go(null, 'logo_home')} aria-label={t('header.goHome')}>
          <img src="/images/naacus-logo-160.webp" alt="" aria-hidden="true" className={styles.logo} width="40" height="50" />
          <span className={styles.words}>
            <span className={styles.name}>{t('header.title')}</span>
            <span className={mergeClasses(styles.tagline, longLabels && styles.taglineWrap)}>{t('header.shortTagline')}</span>
          </span>
        </button>

        <nav className={styles.nav} aria-label={t('header.mainNavigation')}>
          {NAV_SECTIONS.map((section) => {
            const on = isSectionActive(section, location.pathname);
            if (section.items.length < 2) {
              const { path, action } = section.items[0];
              return (
                <a
                  key={section.key}
                  href={path}
                  className={mergeClasses(styles.navLink, on && styles.navLinkOn)}
                  aria-current={on ? 'page' : undefined}
                  onMouseEnter={openKey ? hoverClose : undefined}
                  onClick={follow(path, action)}
                >
                  {t(section.labelKey)}
                </a>
              );
            }
            const open = openKey === section.key;
            return (
              <button
                key={section.key}
                type="button"
                ref={(el) => { triggerRefs.current[section.key] = el; }}
                className={mergeClasses(styles.navLink, on && styles.navLinkOn, open && styles.navLinkOpen)}
                aria-expanded={open}
                aria-controls="header-panel"
                onClick={() => { clearTimeout(timer.current); setOpenKey(open ? null : section.key); }}
                onMouseEnter={() => hoverOpen(section.key)}
                onMouseLeave={() => clearTimeout(timer.current)}
                onKeyDown={(e) => onTriggerKey(e, section.key)}
              >
                {t(section.labelKey)}
                <ChevronDown16Regular aria-hidden="true" className={mergeClasses(styles.chev, open && styles.chevOpen)} />
              </button>
            );
          })}
        </nav>

        <div className={styles.right}>
          <a href="/membership" className={styles.member} onClick={follow('/membership', 'become_member')}>
            {t('header.becomeMember')}
          </a>
          <a href="/donation" className={mergeClasses(styles.donate, isOn('/donation') && styles.donateOn)} onClick={follow('/donation', 'donate')}>
            {t('header.donate')}
          </a>
          <button
            type="button"
            ref={menuButtonRef}
            className={styles.menuButton}
            aria-label={t('header.openNavigationMenu')}
            aria-expanded={sheetOpen}
            aria-controls="header-sheet"
            onClick={openSheet}
          >
            <Navigation24Regular aria-hidden="true" />
          </button>
        </div>
      </div>

      {openSection && (
        <>
          <div className={styles.shade} aria-hidden="true" onClick={() => setOpenKey(null)} onMouseEnter={hoverClose} />
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
          <div
            id="header-panel"
            ref={panelRef}
            className={styles.panel}
            onKeyDown={onPanelKey}
            onMouseEnter={() => clearTimeout(timer.current)}
          >
            <div className={mergeClasses(styles.panelInner, openSection.card && styles.panelInnerCard)}>
              <div>
                <p className={styles.panelTitle}>{t(openSection.labelKey)}</p>
                <p className={styles.panelText}>{t(`header.menu.intro.${openSection.key}`)}</p>
              </div>
              <ul className={mergeClasses(styles.items, openSection.items.length === 4 && styles.items4)} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {openSection.items.map(({ path, labelKey, action, desc, Icon }) => (
                  <li key={path}>
                    <a
                      href={path}
                      className={mergeClasses(styles.item, isOn(path) && styles.itemOn)}
                      aria-current={isOn(path) ? 'page' : undefined}
                      onClick={follow(path, action)}
                    >
                      <span className={styles.icon} aria-hidden="true"><Icon /></span>
                      <span>
                        <b className={styles.itemName}>{t(labelKey)}</b>
                        <span className={styles.itemText}>{t(`header.menu.desc.${desc}`)}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              {openSection.card && (
                <a href="/2027" className={styles.card} onClick={follow('/2027', 'menu_card_conference_2027')}>
                  <img src={CARD_PHOTO} alt="" className={styles.cardPhoto} width="320" height="128" />
                  <span className={styles.cardBody}>
                    <span className={styles.cardKicker}>{t('header.nav.conference2027')}</span>
                    <span className={styles.cardTitle}>{t('conference2027.theme.title')}</span>
                    <span className={styles.cardText}>{date} · {venue}</span>
                    <span className={styles.cardMore} data-more="">{t('header.menu.seeConference')} <ArrowRight16Regular aria-hidden="true" /></span>
                  </span>
                </a>
              )}
            </div>
          </div>
        </>
      )}

      {/* At the page root: the header's backdrop blur would confine a fixed child to the header. */}
      {sheetOpen && createPortal(
        <div id="header-sheet" ref={sheetRef} className={styles.sheet} role="dialog" aria-modal="true" aria-label={t('header.mainNavigation')}>
          <div className={styles.sheetHead}>
            <img src="/images/naacus-logo-160.webp" alt="" aria-hidden="true" className={styles.logo} width="40" height="50" />
            <span className={styles.name}>{t('header.title')}</span>
            <button type="button" className={styles.close} aria-label={t('header.menu.close')} onClick={closeSheet}>
              <Dismiss24Regular aria-hidden="true" />
            </button>
          </div>
          <nav className={styles.sheetBody} aria-label={t('header.mainNavigation')}>
            <a href="/2027" className={styles.feature} onClick={follow('/2027', 'mobile_conference_2027')}>
              <img src={CARD_PHOTO} alt="" className={styles.featurePhoto} width="64" height="64" />
              <span>
                <span className={styles.featureName}>{t('header.nav.conference2027')}</span>
                <span className={styles.featureText}>{date} · {convention2027.venue.locality}, {convention2027.region}</span>
              </span>
            </a>
            <a href="/" className={styles.row} onClick={follow(null, 'mobile_home')}>{t('header.nav.home')}</a>
            {NAV_SECTIONS.filter((s) => s.items.length > 1).map((section) => {
              const open = phoneSection === section.key;
              const id = `header-sheet-${section.key}`;
              return (
                <React.Fragment key={section.key}>
                  <button
                    type="button"
                    className={mergeClasses(styles.row, open && styles.rowOpen)}
                    aria-expanded={open}
                    aria-controls={id}
                    onClick={() => setPhoneSection(open ? null : section.key)}
                  >
                    {t(section.labelKey)}
                    <ChevronDown20Regular aria-hidden="true" className={mergeClasses(styles.chev, open && styles.chevOpen)} />
                  </button>
                  {open && (
                    <ul id={id} className={styles.sub} style={{ listStyle: 'none', margin: 0 }}>
                      {section.items.filter((item) => item.phone !== false).map(({ path, labelKey, action, desc }) => (
                        <li key={path}>
                          <a
                            href={path}
                            className={mergeClasses(styles.subItem, isOn(path) && styles.subItemOn)}
                            aria-current={isOn(path) ? 'page' : undefined}
                            onClick={follow(path, `mobile_${action}`)}
                          >
                            <b className={styles.subName}>{t(labelKey)}</b>
                            <span className={styles.subText}>{t(`header.menu.desc.${desc}`)}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
          <div className={styles.sheetFoot}>
            <a href="/membership" className={mergeClasses(styles.member, styles.footButton)} style={{ display: 'inline-flex' }} onClick={follow('/membership', 'mobile_become_member')}>
              {t('header.becomeMember')}
            </a>
            <a href="/donation" className={mergeClasses(styles.donate, styles.footButton)} onClick={follow('/donation', 'mobile_donate')}>
              {t('header.donate')}
            </a>
            <div className={styles.lang} role="group" aria-label={t('header.topBar.language')}>
              {t('header.topBar.language')}
              {['en', 'fr'].map((code) => (
                <button
                  key={code}
                  type="button"
                  lang={code}
                  aria-pressed={lang === code}
                  className={mergeClasses(styles.langButton, lang === code && styles.langOn)}
                  onClick={() => setLanguage(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
              <a href="/prayer-library" className={styles.prayer} onClick={follow('/prayer-library', 'mobile_prayer_library')}>
                {t('header.topBar.prayerLibrary')}
              </a>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </header>
  );
}

export default Header;
