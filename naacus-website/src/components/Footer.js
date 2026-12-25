import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { handleNavigation } from '../services/navigationService';
import { useAnalytics } from '../hooks/useAnalytics';
import { updateLanguageProperty } from '../services/googleAnalyticsService';
import { siteLinks } from '../config/siteLinks';
import { Button, SocialLinks, Weave } from './ui';
import { isModifiedClick } from '../utils/linkClicks';

const focus = {
  ':focus-visible': {
    outlineStyle: 'solid',
    outlineWidth: '3px',
    outlineColor: 'var(--sun-300)',
    outlineOffset: '2px',
    ...shorthands.borderRadius('4px'),
  },
};

const useStyles = makeStyles({
  footer: {
    backgroundColor: 'var(--blue-950)',
    color: '#E6ECF8',
  },
  inner: {
    maxWidth: '1264px',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('72px', '32px', '0'),
    '@media (max-width: 768px)': {
      ...shorthands.padding('44px', '20px', '0'),
    },
  },
  lead: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)',
    ...shorthands.gap('64px'),
    alignItems: 'end',
    paddingBottom: '56px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.14)',
    '@media (max-width: 900px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('28px'),
      paddingBottom: '32px',
    },
  },
  motto: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('14px'),
  },
  quote: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontStyle: 'italic',
    fontWeight: 400,
    fontSize: '44px',
    lineHeight: 1.1,
    color: '#ffffff',
    '@media (max-width: 768px)': { fontSize: '32px' },
  },
  about: {
    ...shorthands.margin('0'),
    maxWidth: '520px',
    color: '#C9D4EA',
    fontSize: '16px',
    lineHeight: 1.6,
  },
  news: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('10px'),
  },
  newsLabel: {
    fontWeight: 600,
    color: '#ffffff',
  },
  newsRow: {
    display: 'flex',
    alignSelf: 'stretch',
    ...shorthands.gap('8px'),
  },
  newsInput: {
    flex: 1,
    minWidth: 0,
    height: '48px',
    ...shorthands.padding('0', '20px'),
    ...shorthands.border('0'),
    ...shorthands.borderRadius('999px'),
    fontFamily: 'inherit',
    fontSize: '16px',
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '3px',
      outlineColor: 'var(--sun-300)',
      outlineOffset: '2px',
    },
  },
  newsNote: {
    fontSize: '13px',
    color: '#A9B8D8',
  },
  cols: {
    display: 'grid',
    gridTemplateColumns: '1.2fr repeat(4, minmax(0, 1fr))',
    ...shorthands.gap('32px'),
    ...shorthands.padding('48px', '0'),
    '@media (max-width: 1024px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', rowGap: '36px' },
  },
  col: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('10px'),
  },
  brandCol: {
    '@media (max-width: 1024px)': { gridColumn: '1 / -1' },
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    marginBottom: '6px',
  },
  brandDisc: {
    width: '52px',
    height: '52px',
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    ...shorthands.borderRadius('50%'),
    backgroundColor: '#ffffff',
  },
  brandLogo: {
    width: '40px',
    height: '40px',
    objectFit: 'contain',
    ...shorthands.borderRadius('50%'),
  },
  brandName: {
    fontSize: '19px',
    fontWeight: 700,
    letterSpacing: '0.02em',
    color: '#ffffff',
  },
  heading: {
    ...shorthands.margin('0', '0', '4px'),
    fontFamily: 'var(--font-sans)',
    fontSize: '12px',
    fontWeight: 600,
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    color: 'var(--leaf-400)',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('10px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
  },
  link: {
    ...shorthands.padding('2px', '0'),
    ...shorthands.border('none'),
    backgroundColor: 'transparent',
    color: '#C9D4EA',
    fontFamily: 'inherit',
    fontSize: '15px',
    textAlign: 'left',
    textDecorationLine: 'none',
    cursor: 'pointer',
    ':hover': { color: '#ffffff', textDecorationLine: 'underline' },
    ...focus,
  },
  legal: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shorthands.gap('24px', '12px'),
    ...shorthands.padding('20px', '0', '28px'),
    borderTop: '1px solid rgba(255, 255, 255, 0.14)',
    fontSize: '13.5px',
    color: '#A9B8D8',
    '@media (max-width: 560px)': { flexDirection: 'column', alignItems: 'flex-start' },
  },
  legalLinks: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('20px', '8px'),
  },
  small: { fontSize: '13.5px' },
  lang: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('4px'),
  },
  langOn: {
    color: '#ffffff',
    fontWeight: 700,
  },
});

/** Site footer (revamp): woven band, motto, newsletter, five link columns and the legal line. */
function Footer() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackCTA } = useAnalytics();
  const currentYear = new Date().getFullYear();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').slice(0, 2);
  const email = t('contact.emailValue');

  const go = (path, action = '') => {
    if (action) trackCTA('navigation', action, 'footer_nav');
    handleNavigation({ path, sectionId: null, currentPathname: '/', navigate });
  };

  const setLanguage = (code) => {
    i18n.changeLanguage(code);
    updateLanguageProperty(code);
  };

  const columns = [
    {
      title: t('footer.about'),
      links: [
        { label: t('footer.missionVision'), path: '/about', action: 'About' },
        { label: t('footer.leadership'), path: '/leadership', action: 'Leadership' },
        { label: t('header.nav.naacus2025'), path: '/2025', action: 'NAACUS 2025' },
        { label: t('header.nav.faq'), path: '/faq', action: 'FAQ' },
      ],
    },
    {
      title: t('header.nav.community'),
      links: [
        { label: t('header.nav.ministries'), path: '/fellowship-ministries', action: 'Ministries' },
        { label: t('footer.events'), path: '/events', action: 'Events' },
        { label: t('header.nav.conference2027'), path: '/2027', action: 'Conference 2027' },
        { label: t('footer.prayerLibrary'), path: '/prayer-library', action: 'Prayer Library' },
      ],
    },
    {
      title: t('footer.getInvolved'),
      links: [
        { label: t('header.becomeMember'), path: '/membership', action: 'Membership' },
        { label: t('footer.payDues'), path: '/dues-registration', action: 'Dues' },
        { label: t('header.nav.volunteer'), path: '/volunteer', action: 'Volunteer' },
        { label: t('header.donate'), path: '/donation', action: 'Donate' },
      ],
    },
    {
      title: t('footer.resources'),
      links: [
        { label: t('header.nav.newsletters'), path: '/newsletters', action: 'Newsletters' },
        { label: t('header.nav.resourcesLinks'), path: '/resources', action: 'Resources' },
        { label: t('header.nav.contact'), path: '/contact', action: 'Contact' },
        { label: t('header.nav.feedback'), path: '/feedback', action: 'Feedback' },
      ],
    },
  ];

  return (
    <footer className={styles.footer}>
      <Weave height={12} />
      <div className={styles.inner}>
        <div className={styles.lead}>
          <div className={styles.motto}>
            <p className={styles.quote}>{t('footer.motto')}</p>
            <p className={styles.about}>{t('footer.tagline')}</p>
          </div>

          {siteLinks.newsletterSignupUrl ? (
            <form
              className={styles.news}
              action={siteLinks.newsletterSignupUrl}
              method="post"
              target="_blank"
              aria-label={t('footer.newsletterTitle')}
              onSubmit={() => trackCTA('newsletter', 'footer_subscribe', 'footer')}
            >
              <label htmlFor="footer-newsletter-email" className={styles.newsLabel}>{t('footer.newsletterTitle')}</label>
              <span className={styles.newsRow}>
                <input
                  id="footer-newsletter-email"
                  name="EMAIL"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={t('footer.newsletterPlaceholder')}
                  className={styles.newsInput}
                />
                <Button variant="sun" size="md" type="submit">{t('footer.subscribe')}</Button>
              </span>
              <span className={styles.newsNote}>{t('footer.newsletterNote')}</span>
            </form>
          ) : (
            <div className={styles.news}>
              <p className={styles.newsLabel} style={{ margin: 0 }}>{t('footer.newsletterTitle')}</p>
              <span className={styles.newsNote}>{t('footer.newsletterRead')}</span>
              <Button variant="sun" size="md" href="/newsletters" onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); go('/newsletters', 'Newsletters'); }}>
                {t('footer.readIssues')}
              </Button>
            </div>
          )}
        </div>

        <div className={styles.cols}>
          <div className={mergeClasses(styles.col, styles.brandCol)}>
            <span className={styles.brand}>
              <span className={styles.brandDisc} aria-hidden="true">
                <img src="/images/naacus-logo.webp" alt="" className={styles.brandLogo} width="40" height="40" loading="lazy" />
              </span>
              <span className={styles.brandName}>{t('header.title')}</span>
            </span>
            <a className={styles.link} href={`mailto:${email}`}>{email}</a>
            <SocialLinks tone="dark" label={t('footer.follow')} />
          </div>

          {columns.map((column) => (
            <nav key={column.title} className={styles.col} aria-label={column.title}>
              <h2 className={styles.heading}>{column.title}</h2>
              <ul className={styles.list}>
                {column.links.map((link) => (
                  <li key={link.path}>
                    <a
                      href={link.path}
                      className={styles.link}
                      onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); go(link.path, link.action); }}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className={styles.legal}>
          <span>© {currentYear} NAACUS. {t('footer.rights')}</span>
          <span className={styles.legalLinks}>
            <a href="/privacy" className={mergeClasses(styles.link, styles.small)} onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); go('/privacy'); }}>
              {t('footer.privacyPolicy')}
            </a>
            <button type="button" className={mergeClasses(styles.link, styles.small)} onClick={() => window.showCookieConsent?.()}>
              {t('footer.cookieSettings')}
            </button>
            <span className={styles.lang} role="group" aria-label={t('header.topBar.language')}>
              <button
                type="button"
                lang="en"
                aria-pressed={lang === 'en'}
                className={mergeClasses(styles.link, styles.small, lang === 'en' && styles.langOn)}
                onClick={() => setLanguage('en')}
              >
                EN
              </button>
              <span aria-hidden="true">|</span>
              <button
                type="button"
                lang="fr"
                aria-pressed={lang === 'fr'}
                className={mergeClasses(styles.link, styles.small, lang === 'fr' && styles.langOn)}
                onClick={() => setLanguage('fr')}
              >
                FR
              </button>
            </span>
          </span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
