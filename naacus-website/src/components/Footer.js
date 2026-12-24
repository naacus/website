import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands, Text } from '@fluentui/react-components';
import { Heart20Regular, Mail20Regular } from '@fluentui/react-icons';
import { handleNavigation } from '../services/navigationService';
import { useAnalytics } from '../hooks/useAnalytics';
import { colors } from '../config/theme';
import { Button, Container, SocialLinks } from './ui';

const useStyles = makeStyles({
  footer: {
    position: 'relative',
    backgroundColor: colors.primary.darkest,
    color: 'rgba(255, 255, 255, 0.78)',
    ...shorthands.padding('88px', '32px', '32px'),
    '::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '3px',
      background: `linear-gradient(90deg, ${colors.leaf.main} 0%, ${colors.sun.main} 50%, ${colors.leaf.main} 100%)`,
    },
    '@media (max-width: 768px)': {
      ...shorthands.padding('64px', '20px', '28px'),
    },
  },
  top: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.4fr) repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('48px'),
    paddingBottom: '56px',
    ...shorthands.borderBottom('1px', 'solid', 'rgba(255, 255, 255, 0.12)'),
    '@media (max-width: 960px)': {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
    '@media (max-width: 560px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('36px'),
    },
  },
  brand: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('20px'),
    '@media (max-width: 960px)': {
      gridColumn: '1 / -1',
    },
  },
  brandRow: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('14px'),
  },
  logo: {
    width: '56px',
    height: '56px',
    ...shorthands.borderRadius('50%'),
    backgroundColor: '#ffffff',
    objectFit: 'contain',
    ...shorthands.padding('3px'),
  },
  brandName: {
    display: 'block',
    fontFamily: "'Source Serif 4 Variable', Georgia, serif",
    fontSize: '1.6rem',
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: '0.02em',
    lineHeight: '1.1',
    ...shorthands.margin('0'),
  },
  brandTagline: {
    display: 'block',
    fontSize: '0.85rem',
    color: 'rgba(255, 255, 255, 0.7)',
    lineHeight: '1.4',
    marginTop: '4px',
    maxWidth: '260px',
  },
  motto: {
    display: 'block',
    fontFamily: "'Source Serif 4 Variable', Georgia, serif",
    fontStyle: 'italic',
    fontSize: '1.05rem',
    lineHeight: '1.6',
    color: colors.sun.main,
    maxWidth: '360px',
    ...shorthands.margin('0', '0', '8px'),
  },
  about: {
    display: 'block',
    fontSize: '0.95rem',
    lineHeight: '1.65',
    color: 'rgba(255, 255, 255, 0.78)',
    maxWidth: '360px',
    ...shorthands.margin('0', '0', '24px'),
  },
  social: { marginBottom: '20px' },
  brandActions: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('12px'),
    marginTop: '4px',
  },
  columnTitle: {
    display: 'block',
    fontFamily: 'inherit',
    fontSize: '0.75rem',
    fontWeight: '600',
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: colors.sun.main,
    ...shorthands.margin('0', '0', '20px'),
  },
  list: {
    listStyleType: 'none',
    ...shorthands.padding('0'),
    ...shorthands.margin('0'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('12px'),
  },
  link: {
    ...shorthands.padding('0'),
    ...shorthands.border('none'),
    backgroundColor: 'transparent',
    color: 'rgba(255, 255, 255, 0.78)',
    fontFamily: 'inherit',
    fontSize: '0.95rem',
    textAlign: 'left',
    lineHeight: '1.5',
    cursor: 'pointer',
    textDecoration: 'none',
    '&:hover': {
      color: '#ffffff',
      textDecoration: 'underline',
      textUnderlineOffset: '4px',
      textDecorationColor: colors.leaf.main,
    },
    '&:focus-visible': {
      outline: '2px solid #ffffff',
      outlineOffset: '3px',
      ...shorthands.borderRadius('4px'),
    },
  },
  linkAccent: {
    color: colors.sun.main,
    fontWeight: '600',
  },
  bottom: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    ...shorthands.gap('16px'),
    paddingTop: '28px',
    fontSize: '0.875rem',
    '@media (max-width: 560px)': {
      flexDirection: 'column-reverse',
      alignItems: 'flex-start',
    },
  },
  bottomLinks: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('24px'),
  },
  copyright: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: '0.875rem',
  },
});

function Footer() {
  const { t } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackCTA } = useAnalytics();
  const currentYear = new Date().getFullYear();

  const go = (path, action = '') => {
    if (action) trackCTA('navigation', action, 'footer_nav');
    handleNavigation({ path, sectionId: null, currentPathname: '/', navigate });
  };

  const columns = [
    {
      title: t('footer.about'),
      links: [
        { label: t('header.nav.about'), path: '/about', action: 'About' },
        { label: t('footer.leadership'), path: '/leadership', action: 'Leadership' },
        { label: t('footer.pastConventions'), path: '/2025', action: 'Past conventions' },
        { label: t('footer.resources'), path: '/resources', action: 'Resources' },
      ],
    },
    {
      title: t('header.nav.community'),
      links: [
        { label: t('header.nav.convention2027'), path: '/2027', action: 'Convention 2027' },
        { label: t('footer.events'), path: '/events', action: 'Events' },
        { label: t('header.nav.ministries'), path: '/fellowship-ministries', action: 'Ministries' },
        { label: t('footer.prayerLibrary'), path: '/prayer-library', action: 'Prayer Library' },
        { label: t('footer.newsletter'), path: '/newsletters', action: 'Newsletters' },
      ],
    },
    {
      title: t('footer.getInvolved'),
      links: [
        { label: t('footer.membership'), path: '/membership', action: 'Membership' },
        { label: t('header.nav.volunteer'), path: '/volunteer', action: 'Volunteer' },
        { label: t('header.donate'), path: '/donation', action: 'Donate' },
        { label: t('footer.contactUs'), path: '/contact', action: 'Contact', accent: true },
      ],
    },
  ];

  return (
    <footer className={styles.footer}>
      <Container>
        <div className={styles.top}>
          <div className={styles.brand}>
            <div className={styles.brandRow}>
              <img src="/images/naacus-logo.webp" alt="" aria-hidden="true" className={styles.logo} width="56" height="56" loading="lazy" />
              <div>
                <Text as="p" className={styles.brandName}>{t('header.title')}</Text>
                <Text className={styles.brandTagline}>{t('header.tagline')}</Text>
              </div>
            </div>
            <Text as="p" className={styles.motto}>“{t('hero.title').replace(/\s+/g, ' ').trim()}”</Text>
            <Text as="p" className={styles.about}>{t('footer.tagline')}</Text>
            <SocialLinks tone="dark" label={t('footer.follow')} className={styles.social} />
            <div className={styles.brandActions}>
              <Button size="md" variant="sun" icon={<Heart20Regular />} onClick={() => go('/donation', 'Donate')}>
                {t('header.donate')}
              </Button>
              <Button size="md" variant="outlineLight" icon={<Mail20Regular />} href={`mailto:${t('contact.emailValue')}`}>
                {t('contact.emailValue')}
              </Button>
            </div>
          </div>

          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <Text as="h2" className={styles.columnTitle}>{column.title}</Text>
              <ul className={styles.list}>
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    <button
                      type="button"
                      className={mergeClasses(styles.link, link.accent ? styles.linkAccent : '')}
                      onClick={() => go(link.path, link.action)}
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className={styles.bottom}>
          <Text className={styles.copyright}>© {currentYear} NAACUS. All rights reserved.</Text>
          <div className={styles.bottomLinks}>
            <button type="button" className={styles.link} onClick={() => go('/privacy')}>
              {t('footer.privacyPolicy') || 'Privacy Policy'}
            </button>
            <button type="button" className={styles.link} onClick={() => go('/feedback')}>
              {t('header.nav.feedback')}
            </button>
            <button type="button" className={styles.link} onClick={() => window.showCookieConsent?.()}>
              {t('footer.cookieSettings') || 'Cookie Settings'}
            </button>
          </div>
        </div>
      </Container>
    </footer>
  );
}

export default Footer;
