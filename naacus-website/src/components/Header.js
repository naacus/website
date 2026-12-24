import React, { useState } from 'react';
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
  Button
} from '@fluentui/react-components';
import { Navigation24Regular, ChevronDownFilled, ChevronUpFilled, Heart16Regular } from '@fluentui/react-icons';
import LanguageSwitcher from './LanguageSwitcher';
import SearchInput from './SearchInput';
import { handleNavigation, isActivePath } from '../services/navigationService';
import { useAnalytics } from '../hooks/useAnalytics';

const BLUE = '#0047B9'; // logo globe blue
const BLUE_DARK = '#003A99';
const INK = '#121A36';
const LEAF = '#96C94A'; // logo wordmark green
const INDIGO = '#3E4192'; // logo ring lettering
const FEEDBACK = '#B42318';

const focusRing = {
  outline: `3px solid ${BLUE}`,
  outlineOffset: '2px',
};

const pillBase = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  ...shorthands.gap('6px'),
  height: '40px',
  ...shorthands.padding('0', '18px'),
  ...shorthands.borderRadius('999px'),
  fontSize: '14px',
  fontWeight: '600',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  textDecoration: 'none',
  fontFamily: 'inherit',
  '&:focus-visible': focusRing,
};

const useStyles = makeStyles({
  header: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    backdropFilter: 'saturate(180%) blur(12px)',
    WebkitBackdropFilter: 'saturate(180%) blur(12px)',
    color: INK,
    position: 'fixed',
    top: 'var(--announcement-height, 0px)',
    left: 0,
    right: 0,
    zIndex: 1000,
    boxShadow: '0 1px 0 rgba(18, 26, 54, 0.06), 0 6px 24px -18px rgba(18, 26, 54, 0.25)',
    height: '76px',
    display: 'flex',
    alignItems: 'center',
    '@media (max-width: 768px)': {
      height: '64px',
    },
  },
  headerContainer: {
    width: '100%',
    maxWidth: '1360px',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('0', '32px'),
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: '100%',
    ...shorthands.gap('16px'),
    '@media (max-width: 768px)': {
      ...shorthands.padding('0', '16px'),
    },
  },
  leftSection: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('28px'),
    flex: 1,
    minWidth: 0,
    '@media (max-width: 768px)': {
      flex: 'none',
    },
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    cursor: 'pointer',
    ...shorthands.padding('4px', '4px', '4px', '0'),
    backgroundColor: 'transparent',
    ...shorthands.border('none'),
    ...shorthands.borderRadius('8px'),
    color: INK,
    textAlign: 'left',
    flexShrink: 0,
    '&:focus-visible': focusRing,
  },
  logoImage: {
    height: '52px',
    width: '52px',
    objectFit: 'contain',
    display: 'block',
    '@media (max-width: 768px)': {
      height: '42px',
      width: '42px',
    },
  },
  logoText: {
    display: 'flex',
    flexDirection: 'column',
    lineHeight: 1.1,
    '@media (max-width: 1180px) and (min-width: 1025px)': {
      display: 'none',
    },
    '@media (max-width: 420px)': {
      display: 'none',
    },
  },
  logoTitle: {
    fontFamily: "'Source Serif 4 Variable', Georgia, serif",
    fontSize: '22px',
    fontWeight: '700',
    letterSpacing: '0.02em',
    color: INDIGO,
  },
  logoTagline: {
    fontSize: '10.5px',
    fontWeight: '600',
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: '#4B7413',
    marginTop: '3px',
    '@media (max-width: 1360px)': {
      display: 'none',
    },
  },
  nav: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('2px'),
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    listStyle: 'none',
    '@media (max-width: 1024px)': {
      display: 'none',
    },
  },
  navLink: {
    position: 'relative',
    color: INK,
    textDecoration: 'none',
    fontFamily: 'inherit',
    fontSize: '14.5px',
    fontWeight: '500',
    ...shorthands.padding('0', '12px'),
    height: '40px',
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('4px'),
    whiteSpace: 'nowrap',
    backgroundColor: 'transparent',
    ...shorthands.border('none'),
    ...shorthands.borderRadius('8px'),
    cursor: 'pointer',
    '& svg': {
      fontSize: '12px',
      opacity: 0.6,
    },
    '&:hover': {
      backgroundColor: '#F1F5FC',
      color: BLUE,
    },
    '&:focus-visible': focusRing,
  },
  navLinkActive: {
    color: BLUE,
    fontWeight: '600',
    '::after': {
      content: '""',
      position: 'absolute',
      left: '12px',
      right: '12px',
      bottom: '2px',
      height: '2px',
      ...shorthands.borderRadius('2px'),
      backgroundColor: LEAF,
    },
  },
  feedbackLink: {
    ...pillBase,
    height: '36px',
    ...shorthands.padding('0', '14px'),
    color: FEEDBACK,
    backgroundColor: 'transparent',
    ...shorthands.border('1.5px', 'solid', 'rgba(180, 35, 24, 0.45)'),
    '&:hover': {
      backgroundColor: 'rgba(180, 35, 24, 0.06)',
      ...shorthands.borderColor(FEEDBACK),
    },
    '@media (max-width: 768px)': {
      display: 'none',
    },
  },
  feedbackLinkActive: {
    ...pillBase,
    height: '36px',
    ...shorthands.padding('0', '14px'),
    color: '#ffffff',
    backgroundColor: FEEDBACK,
    ...shorthands.border('1.5px', 'solid', FEEDBACK),
    '@media (max-width: 768px)': {
      display: 'none',
    },
  },
  donateCta: {
    ...pillBase,
    backgroundColor: BLUE,
    color: '#ffffff',
    ...shorthands.border('none'),
    boxShadow: '0 6px 16px -6px rgba(0, 71, 185, 0.55)',
    '&:hover': {
      backgroundColor: BLUE_DARK,
      boxShadow: '0 10px 20px -8px rgba(0, 71, 185, 0.6)',
    },
    '@media (max-width: 768px)': {
      display: 'none',
    },
  },
  donateCtaActive: {
    ...pillBase,
    backgroundColor: BLUE_DARK,
    color: '#ffffff',
    ...shorthands.border('none'),
    '@media (max-width: 768px)': {
      display: 'none',
    },
  },
  rightSection: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('10px'),
    flexShrink: 0,
    '@media (max-width: 768px)': {
      ...shorthands.gap('4px'),
      flexWrap: 'nowrap',
    },
  },
  mobileMenuButton: {
    minWidth: '40px',
    height: '40px',
    ...shorthands.borderRadius('10px'),
    '@media (max-width: 1024px)': {
      display: 'flex',
    },
    '@media (min-width: 1025px)': {
      display: 'none',
    },
  },
  languageSwitcher: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    '@media (max-width: 768px)': {
      ...shorthands.gap('2px'),
    },
  },
  menuPopover: {
    ...shorthands.borderRadius('12px'),
    ...shorthands.padding('6px'),
    boxShadow: '0 18px 40px -12px rgba(4, 26, 71, 0.28), 0 2px 6px rgba(4, 26, 71, 0.06)',
    ...shorthands.border('1px', 'solid', '#DFE6F2'),
    minWidth: '220px',
  },
  menuItem: {
    ...shorthands.borderRadius('8px'),
    fontSize: '14px',
    minHeight: '38px',
  },
  mobileMenuItemActive: {
    backgroundColor: '#EAF1FC',
    color: BLUE,
    fontWeight: '600',
  },
  mobileMenuGroupLabel: {
    fontWeight: '600',
    fontSize: '11px',
    textTransform: 'uppercase',
    letterSpacing: '0.12em',
    color: '#4B7413',
    opacity: 1,
    minHeight: '30px',
    marginTop: '6px',
  },
  mobileMenuItemFeedback: {
    color: FEEDBACK,
    fontWeight: '600',
  },
  mobileMenuItemFeedbackActive: {
    backgroundColor: 'rgba(180, 35, 24, 0.08)',
    color: FEEDBACK,
    fontWeight: '600',
  },
  mobileMenuItemDonate: {
    backgroundColor: BLUE,
    color: '#ffffff',
    fontWeight: '600',
    ':hover': {
      backgroundColor: BLUE_DARK,
      color: '#ffffff',
    },
  },
  mobileMenuItemDonateActive: {
    backgroundColor: BLUE_DARK,
    color: '#ffffff',
    fontWeight: '600',
  },
  mobileDonateCta: {
    display: 'none',
    '@media (max-width: 768px)': {
      ...pillBase,
      height: '36px',
      ...shorthands.padding('0', '14px'),
      ...shorthands.border('none'),
      backgroundColor: BLUE,
      color: '#ffffff',
      fontSize: '13px',
    },
  },
});

function Header() {
  const { t } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const location = useLocation();
  const { trackCTA } = useAnalytics();
  const [aboutMenuOpen, setAboutMenuOpen] = useState(false);
  const [communityMenuOpen, setCommunityMenuOpen] = useState(false);
  const [getInvolvedMenuOpen, setGetInvolvedMenuOpen] = useState(false);
  const [resourcesMenuOpen, setResourcesMenuOpen] = useState(false);

  const handleNavigationHelper = (path, sectionId, label = '') => {
    if (label) {
      trackCTA('navigation', 'header_menu', label);
    }
    handleNavigation({
      path,
      sectionId,
      currentPathname: location.pathname,
      navigate,
    });
  };

  const isActivePathHelper = (path) => isActivePath(path, location.pathname);

  return (
    <header className={styles.header}>
      <div className={styles.headerContainer}>
        {/* Left Section: Logo + Navigation */}
        <div className={styles.leftSection}>
          <button
            type="button"
            className={styles.logo}
            onClick={() => handleNavigationHelper(null, 'home', 'logo_home')}
            aria-label={t('header.goHome')}
          >
            <img
              src="/images/naacus-logo.webp"
              alt=""
              aria-hidden="true"
              className={styles.logoImage}
              width="52"
              height="52"
            />
            <span className={styles.logoText}>
              <span className={styles.logoTitle}>{t('header.title')}</span>
              <span className={styles.logoTagline}>{t('header.shortTagline')}</span>
            </span>
          </button>
          
          <nav className={styles.nav}>
            <button 
              onClick={() => handleNavigationHelper('/2027', null, 'convention_2027')}
              className={mergeClasses(styles.navLink, isActivePathHelper('/2027') ? styles.navLinkActive : '')}
            >
              {t('header.nav.convention2027')}
            </button>

            {/* About ▾ */}
            <Menu open={aboutMenuOpen} onOpenChange={(_, data) => setAboutMenuOpen(data.open)}>
              <MenuTrigger disableButtonEnhancement>
                <button
                  className={mergeClasses(styles.navLink, (isActivePathHelper('/about') || isActivePathHelper('/leadership') || isActivePathHelper('/2025')) ? styles.navLinkActive : '')}
                >
                  {t('header.nav.about')} {aboutMenuOpen ? <ChevronUpFilled /> : <ChevronDownFilled />}
                </button>
              </MenuTrigger>
              <MenuPopover className={styles.menuPopover}>
                <MenuList>
                  <MenuItem
                    className={isActivePathHelper('/about') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/about', null, 'about')}
                  >
                    {t('header.nav.about')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/leadership') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/leadership', null, 'leadership')}
                  >
                    {t('header.nav.leadership')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/2025') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/2025', null, 'past_conventions')}
                  >
                    {t('footer.pastConventions')}
                  </MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>

            {/* Community ▾ */}
            <Menu open={communityMenuOpen} onOpenChange={(_, data) => setCommunityMenuOpen(data.open)}>
              <MenuTrigger disableButtonEnhancement>
                <button
                  className={mergeClasses(styles.navLink, (isActivePathHelper('/fellowship-ministries') || isActivePathHelper('/programs-activities') || isActivePathHelper('/events')) ? styles.navLinkActive : '')}
                >
                  {t('header.nav.community')} {communityMenuOpen ? <ChevronUpFilled /> : <ChevronDownFilled />}
                </button>
              </MenuTrigger>
              <MenuPopover className={styles.menuPopover}>
                <MenuList>
                  <MenuItem
                    className={isActivePathHelper('/fellowship-ministries') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/fellowship-ministries', null, 'fellowship_ministries')}
                  >
                    {t('header.nav.ministries')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/programs-activities') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/programs-activities', null, 'programs_activities')}
                  >
                    {t('header.nav.programs')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/events') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/events', null, 'events')}
                  >
                    {t('header.nav.events')}
                  </MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>

            {/* Get Involved ▾ */}
            <Menu open={getInvolvedMenuOpen} onOpenChange={(_, data) => setGetInvolvedMenuOpen(data.open)}>
              <MenuTrigger disableButtonEnhancement>
                <button
                  className={mergeClasses(styles.navLink, (isActivePathHelper('/membership') || isActivePathHelper('/volunteer') || isActivePathHelper('/dues-registration') || isActivePathHelper('/donation')) ? styles.navLinkActive : '')}
                >
                  {t('header.nav.getInvolved')} {getInvolvedMenuOpen ? <ChevronUpFilled /> : <ChevronDownFilled />}
                </button>
              </MenuTrigger>
              <MenuPopover className={styles.menuPopover}>
                <MenuList>
                  <MenuItem
                    className={isActivePathHelper('/membership') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/membership', null, 'membership')}
                  >
                    {t('header.nav.membership')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/volunteer') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/volunteer', null, 'volunteer')}
                  >
                    {t('header.nav.volunteer')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/dues-registration') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/dues-registration', null, 'dues_registration')}
                  >
                    {t('header.nav.duesRegistration')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/donation') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/donation', null, 'donation')}
                  >
                    {t('header.donate')}
                  </MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>

            {/* Resources ▾ */}
            <Menu open={resourcesMenuOpen} onOpenChange={(_, data) => setResourcesMenuOpen(data.open)}>
              <MenuTrigger disableButtonEnhancement>
                <button
                  className={mergeClasses(styles.navLink, (isActivePathHelper('/resources') || isActivePathHelper('/prayer-library') || isActivePathHelper('/newsletters')) ? styles.navLinkActive : '')}
                >
                  {t('header.nav.resources')} {resourcesMenuOpen ? <ChevronUpFilled /> : <ChevronDownFilled />}
                </button>
              </MenuTrigger>
              <MenuPopover className={styles.menuPopover}>
                <MenuList>
                  <MenuItem
                    className={isActivePathHelper('/resources') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/resources', null, 'resources')}
                  >
                    {t('header.nav.resources')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/prayer-library') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/prayer-library', null, 'prayer_library')}
                  >
                    {t('header.nav.prayers')}
                  </MenuItem>
                  <MenuItem
                    className={isActivePathHelper('/newsletters') ? styles.mobileMenuItemActive : undefined}
                    onClick={() => handleNavigationHelper('/newsletters', null, 'newsletters')}
                  >
                    {t('header.nav.newsletters')}
                  </MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>

            <button 
              onClick={() => handleNavigationHelper('/contact', null, 'contact')}
              className={mergeClasses(styles.navLink, isActivePathHelper('/contact') ? styles.navLinkActive : '')}
            >
              {t('header.nav.contact')}
            </button>
          </nav>
        </div>

        {/* Right Section: Search, Language, Sign In */}
        <div className={styles.rightSection}>
          <SearchInput />
          <button
            onClick={() => handleNavigationHelper('/donation', null, 'mobile_header_donate')}
            className={styles.mobileDonateCta}
            aria-label={t('header.donate')}
          >
            <Heart16Regular />
            {t('header.donate')}
          </button>
          <button
            onClick={() => handleNavigationHelper('/donation', null, 'donate')}
            className={isActivePathHelper('/donation') ? styles.donateCtaActive : styles.donateCta}
          >
            <Heart16Regular />
            {t('header.donate')}
          </button>
          <div className={styles.languageSwitcher}>
            <LanguageSwitcher />
          </div>

          {/* Mobile Menu */}
          <Menu>
            <MenuTrigger disableButtonEnhancement>
              <Button 
                appearance="subtle"
                icon={<Navigation24Regular />}
                className={styles.mobileMenuButton}
                aria-label={t('header.openNavigationMenu')}
              />
            </MenuTrigger>
            <MenuPopover className={styles.menuPopover}>
              <MenuList>
                <MenuItem onClick={() => handleNavigationHelper(null, 'home', 'mobile_home')}>{t('header.nav.home')}</MenuItem>
                <MenuItem
                  className={isActivePathHelper('/donation') ? styles.mobileMenuItemDonateActive : styles.mobileMenuItemDonate}
                  onClick={() => handleNavigationHelper('/donation', null, 'mobile_donation_primary')}
                >
                  {t('header.donate')}
                </MenuItem>
                <MenuItem className={isActivePathHelper('/2027') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/2027', null, 'mobile_convention_2027')}>{t('header.nav.convention2027')}</MenuItem>
                {/* About group */}
                <MenuItem disabled className={styles.mobileMenuGroupLabel}>{t('header.nav.about')}</MenuItem>
                <MenuItem className={isActivePathHelper('/about') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/about', null, 'mobile_about')}>{t('header.nav.about')}</MenuItem>
                <MenuItem className={isActivePathHelper('/leadership') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/leadership', null, 'mobile_leadership')}>{t('header.nav.leadership')}</MenuItem>
                <MenuItem className={isActivePathHelper('/2025') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/2025', null, 'mobile_past_conventions')}>{t('footer.pastConventions')}</MenuItem>
                {/* Community group */}
                <MenuItem disabled className={styles.mobileMenuGroupLabel}>{t('header.nav.community')}</MenuItem>
                <MenuItem className={isActivePathHelper('/fellowship-ministries') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/fellowship-ministries', null, 'mobile_fellowship_ministries')}>{t('header.nav.ministries')}</MenuItem>
                <MenuItem className={isActivePathHelper('/programs-activities') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/programs-activities', null, 'mobile_programs_activities')}>{t('header.nav.programs')}</MenuItem>
                <MenuItem className={isActivePathHelper('/events') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/events', null, 'mobile_events')}>{t('header.nav.events')}</MenuItem>
                {/* Get Involved group */}
                <MenuItem disabled className={styles.mobileMenuGroupLabel}>{t('header.nav.getInvolved')}</MenuItem>
                <MenuItem className={isActivePathHelper('/membership') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/membership', null, 'mobile_membership')}>{t('header.nav.membership')}</MenuItem>
                <MenuItem className={isActivePathHelper('/volunteer') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/volunteer', null, 'mobile_volunteer')}>{t('header.nav.volunteer')}</MenuItem>
                <MenuItem className={isActivePathHelper('/dues-registration') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/dues-registration', null, 'mobile_dues_registration')}>{t('header.nav.duesRegistration')}</MenuItem>
                {/* Resources group */}
                <MenuItem disabled className={styles.mobileMenuGroupLabel}>{t('header.nav.resources')}</MenuItem>
                <MenuItem className={isActivePathHelper('/resources') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/resources', null, 'mobile_resources')}>{t('header.nav.resources')}</MenuItem>
                <MenuItem className={isActivePathHelper('/prayer-library') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/prayer-library', null, 'mobile_prayer_library')}>{t('header.nav.prayers')}</MenuItem>
                <MenuItem className={isActivePathHelper('/newsletters') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/newsletters', null, 'mobile_newsletters')}>{t('header.nav.newsletters')}</MenuItem>
                {/* Standalone */}
                <MenuItem className={isActivePathHelper('/contact') ? styles.mobileMenuItemActive : undefined} onClick={() => handleNavigationHelper('/contact', null, 'mobile_contact')}>{t('header.nav.contact')}</MenuItem>
                <MenuItem className={isActivePathHelper('/feedback') ? styles.mobileMenuItemFeedbackActive : styles.mobileMenuItemFeedback} onClick={() => handleNavigationHelper('/feedback', null, 'mobile_feedback')}>{t('header.nav.feedback')}</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>
      </div>
    </header>
  );
}

export default Header;
