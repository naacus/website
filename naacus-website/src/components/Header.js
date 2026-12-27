import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  makeStyles,
  mergeClasses,
  shorthands,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuDivider,
  Button,
} from '@fluentui/react-components';
import { ChevronDown16Regular, Navigation24Regular } from '@fluentui/react-icons';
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
    height: '40px',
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
  // Each section keeps its plain link; the chevron opens the section's full list of pages.
  navGroup: { display: 'inline-flex', alignItems: 'center' },
  navChevron: {
    display: 'inline-grid',
    placeItems: 'center',
    width: '20px',
    height: '32px',
    marginLeft: '-7px',
    marginRight: '2px',
    ...shorthands.padding('0'),
    ...shorthands.border('none'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: 'transparent',
    color: 'var(--ink-muted)',
    cursor: 'pointer',
    ':hover': { color: 'var(--blue-950)', backgroundColor: 'var(--sun-50)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '1px' },
  },
  navLinkOn: {
    backgroundColor: 'var(--sun-50)',
    color: 'var(--blue-950)',
    fontWeight: 600,
    ':hover': { backgroundColor: 'var(--sun-50)' },
  },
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
      display: 'inline-flex',
      minWidth: '44px',
      height: '44px',
      ...shorthands.border('1.5px', 'solid', 'var(--line-warm)'),
      ...shorthands.borderRadius('999px'),
      color: 'var(--blue-950)',
    },
  },
  popover: {
    minWidth: '240px',
    ...shorthands.borderRadius('12px'),
  },
  itemOn: {
    backgroundColor: 'var(--sun-50)',
    color: 'var(--blue-950)',
    fontWeight: 600,
  },
  groupLabel: {
    fontSize: '11px',
    fontWeight: 600,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: 'var(--leaf-700)',
    minHeight: '28px',
    marginTop: '6px',
    cursor: 'default',
  },
});

/** The six menu sections of the revamp, each with the pages it groups. */
export const NAV_SECTIONS = [
  {
    key: 'about',
    labelKey: 'header.nav.about',
    items: [
      { path: '/about', labelKey: 'header.nav.aboutUs', action: 'about' },
      { path: '/leadership', labelKey: 'header.nav.leadership', action: 'leadership' },
      { path: '/privacy', labelKey: 'footer.privacyPolicy', action: 'privacy' },
    ],
  },
  {
    key: 'ministries',
    labelKey: 'header.nav.ministries',
    items: [
      { path: '/fellowship-ministries', labelKey: 'header.nav.allMinistries', action: 'fellowship_ministries' },
      { path: '/programs-activities', labelKey: 'header.nav.programs', action: 'programs_activities' },
    ],
    prefixes: ['/ministries/'],
  },
  {
    key: 'events',
    labelKey: 'header.nav.events',
    items: [
      { path: '/events', labelKey: 'header.nav.upcomingEvents', action: 'events' },
      // A translation key, not a credential: gitleaks' generic-api-key rule flags it.
      { path: '/2025', labelKey: 'header.nav.naacus2025', action: 'naacus_2025' }, // gitleaks:allow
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
      { path: '/resources', labelKey: 'header.nav.resourcesLinks', action: 'resources' },
      { path: '/prayer-library', labelKey: 'header.nav.prayers', action: 'prayer_library' },
      { path: '/newsletters', labelKey: 'header.nav.newsletters', action: 'newsletters' },
      { path: '/faq', labelKey: 'header.nav.faq', action: 'faq' },
    ],
  },
  {
    key: 'getInvolved',
    labelKey: 'header.nav.getInvolved',
    items: [
      { path: '/membership', labelKey: 'header.nav.membership', action: 'membership' },
      { path: '/dues-registration', labelKey: 'header.nav.duesRegistration', action: 'dues_registration' },
      { path: '/volunteer', labelKey: 'header.nav.volunteer', action: 'volunteer' },
      { path: '/donation', labelKey: 'header.donate', action: 'donation' },
      { path: '/contact', labelKey: 'header.nav.contact', action: 'contact' },
      { path: '/feedback', labelKey: 'header.nav.feedback', action: 'feedback' },
    ],
  },
];

export const isSectionActive = (section, pathname) =>
  section.items.some((item) => isActivePath(item.path, pathname)) ||
  (section.prefixes || []).some((prefix) => pathname.startsWith(prefix));

function Header() {
  const { t, i18n } = useTranslation();
  const longLabels = i18n.resolvedLanguage === 'fr';
  const styles = useStyles();
  const navigate = useNavigate();
  const location = useLocation();
  const { trackCTA } = useAnalytics();

  const go = (path, label) => {
    if (label) trackCTA('navigation', 'header_menu', label);
    // The logo and "Home" go to '/' with no section, so the service scrolls to the top.
    handleNavigation({ path: path || '/', sectionId: null, currentPathname: location.pathname, navigate });
  };

  const isOn = (path) => isActivePath(path, location.pathname);

  return (
    <header className={styles.header}>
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
            const target = section.items[0].path;
            const link = (
              <a
                key={section.key}
                href={target}
                className={mergeClasses(styles.navLink, on && styles.navLinkOn)}
                aria-current={on ? 'page' : undefined}
                onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); go(target, section.items[0].action); }}
              >
                {t(section.labelKey)}
              </a>
            );
            if (section.items.length < 2) return link;
            return (
              <span key={section.key} className={styles.navGroup}>
                {link}
                <Menu positioning="below-end">
                  <MenuTrigger disableButtonEnhancement>
                    <button type="button" className={styles.navChevron} aria-label={t('header.sectionMenu', { section: t(section.labelKey) })}>
                      <ChevronDown16Regular aria-hidden="true" />
                    </button>
                  </MenuTrigger>
                  <MenuPopover className={styles.popover}>
                    <MenuList>
                      {section.items.map((item) => (
                        <MenuItem
                          key={item.path}
                          className={isOn(item.path) ? styles.itemOn : undefined}
                          onClick={() => go(item.path, item.action)}
                        >
                          {t(item.labelKey)}
                        </MenuItem>
                      ))}
                    </MenuList>
                  </MenuPopover>
                </Menu>
              </span>
            );
          })}
        </nav>

        <div className={styles.right}>
          <a
            href="/membership"
            className={styles.member}
            onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); go('/membership', 'become_member'); }}
          >
            {t('header.becomeMember')}
          </a>
          <a
            href="/donation"
            className={mergeClasses(styles.donate, isOn('/donation') && styles.donateOn)}
            onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); go('/donation', 'donate'); }}
          >
            {t('header.donate')}
          </a>

          <Menu>
            <MenuTrigger disableButtonEnhancement>
              <Button
                appearance="subtle"
                icon={<Navigation24Regular />}
                className={styles.menuButton}
                aria-label={t('header.openNavigationMenu')}
              />
            </MenuTrigger>
            <MenuPopover className={styles.popover}>
              <MenuList>
                <MenuItem onClick={() => go(null, 'mobile_home')}>{t('header.nav.home')}</MenuItem>
                <MenuItem
                  className={isOn('/membership') ? styles.itemOn : undefined}
                  onClick={() => go('/membership', 'mobile_become_member')}
                >
                  {t('header.becomeMember')}
                </MenuItem>
                {NAV_SECTIONS.map((section) => (
                  <React.Fragment key={section.key}>
                    <MenuDivider />
                    {/* A one-page section is a single item, without a group heading above it. */}
                    {section.items.length > 1 && <MenuItem disabled className={styles.groupLabel}>{t(section.labelKey)}</MenuItem>}
                    {section.items.map((item) => (
                      <MenuItem
                        key={item.path}
                        className={isOn(item.path) ? styles.itemOn : undefined}
                        onClick={() => go(item.path, `mobile_${item.action}`)}
                      >
                        {t(item.labelKey)}
                      </MenuItem>
                    ))}
                  </React.Fragment>
                ))}
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>
      </div>
    </header>
  );
}

export default Header;
