import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Search16Regular } from '@fluentui/react-icons';
import Weave from './ui/Weave';
import SearchInput from './SearchInput';
import { featureFlags } from '../config/featureFlags';
import {
  convention2027,
  formatConventionDateRange,
  getConventionPhase,
} from '../data/convention2027';
import { useAnalytics } from '../hooks/useAnalytics';
import { updateLanguageProperty } from '../services/googleAnalyticsService';
import { isModifiedClick } from '../utils/linkClicks';
import useRegistrationUrl from '../hooks/useRegistrationUrl';

const useStyles = makeStyles({
  bar: {
    backgroundColor: 'var(--blue-950)',
    color: 'var(--blue-100)',
    fontSize: '13.5px',
  },
  inner: {
    maxWidth: '1264px',
    height: '38px',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('0', '32px'),
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('18px'),
    '@media (max-width: 768px)': {
      height: '34px',
      fontSize: '12.5px',
      ...shorthands.gap('10px'),
      ...shorthands.padding('0', '16px'),
    },
  },
  notice: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    minWidth: 0,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  dot: {
    width: '7px',
    height: '7px',
    flexShrink: 0,
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'var(--leaf-400)',
  },
  long: {
    '@media (max-width: 768px)': { display: 'none' },
  },
  short: {
    display: 'none',
    '@media (max-width: 768px)': { display: 'inline' },
  },
  cta: {
    flexShrink: 0,
    color: 'var(--sun-300)',
    fontWeight: 600,
    textDecorationLine: 'none',
    ':hover': { textDecorationLine: 'underline' },
    '@media (max-width: 480px)': { display: 'none' },
  },
  util: {
    marginLeft: 'auto',
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('16px'),
    flexShrink: 0,
  },
  utilLink: {
    color: 'var(--blue-100)',
    textDecorationLine: 'none',
    ':hover': { color: '#ffffff', textDecorationLine: 'underline' },
    '@media (max-width: 960px)': { display: 'none' },
  },
  searchBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('6px'),
    minHeight: '30px',
    ...shorthands.padding('0'),
    ...shorthands.border('none'),
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    cursor: 'pointer',
    '@media (max-width: 960px)': { display: 'inline-flex' },
  },
  searchText: {
    '@media (max-width: 768px)': { display: 'none' },
  },
  lang: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('2px'),
  },
  langBtn: {
    minWidth: '32px',
    minHeight: '30px',
    ...shorthands.padding('0', '6px'),
    ...shorthands.border('none'),
    ...shorthands.borderRadius('6px'),
    backgroundColor: 'transparent',
    color: 'var(--blue-100)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    cursor: 'pointer',
    ':hover': { color: '#ffffff' },
  },
  langOn: {
    color: '#ffffff',
    fontWeight: 700,
  },
  focus: {
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineColor: 'var(--sun-300)',
      outlineOffset: '2px',
      ...shorthands.borderRadius('4px'),
    },
  },
});

/**
 * Site top bar (revamp): woven band, the conference line with its call to action,
 * quick links and the EN | FR switch. Replaces the old dismissible announcement bar.
 */
export default function SiteTopBar() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackConventionCTA } = useAnalytics();

  const showConference = featureFlags.showConventionAnnouncementBar && getConventionPhase() !== 'past';
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').slice(0, 2);
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';
  const date = formatConventionDateRange(convention2027.startDate, convention2027.endDate, locale);
  const registrationUrl = useRegistrationUrl();

  const go = (event, path, label) => {
    if (label) trackConventionCTA(label, 'top_bar');
    if (isModifiedClick(event)) return;
    event.preventDefault();
    navigate(path);
  };

  const setLanguage = (code) => {
    i18n.changeLanguage(code);
    updateLanguageProperty(code);
  };

  return (
    <div className={styles.bar}>
      <Weave height={6} />
      <div className={styles.inner}>
        {showConference && (
          <>
            <a
              href={convention2027.pagePath}
              className={mergeClasses(styles.notice, styles.focus)}
              style={{ color: 'inherit', textDecoration: 'none' }}
              onClick={(e) => go(e, convention2027.pagePath, 'Conference line')}
            >
              <span className={styles.dot} aria-hidden="true" />
              <span className={styles.long}>{t('header.topBar.conference', { date })}</span>
              <span className={styles.short}>{t('header.topBar.conferenceShort')}</span>
            </a>
            {registrationUrl ? (
              <a
                href={registrationUrl}
                className={mergeClasses(styles.cta, styles.focus)}
                onClick={() => trackConventionCTA('Register', 'top_bar')}
              >
                {t('header.topBar.register')} <span aria-hidden="true">→</span>
              </a>
            ) : (
              <a
                href={convention2027.pagePath}
                className={mergeClasses(styles.cta, styles.focus)}
                onClick={(e) => go(e, convention2027.pagePath, 'Learn more')}
              >
                {t('header.topBar.learnMore')} <span aria-hidden="true">→</span>
              </a>
            )}
          </>
        )}
        <div className={styles.util}>
          <SearchInput
            renderTrigger={({ onClick, label, title }) => (
              <button type="button" className={mergeClasses(styles.utilLink, styles.searchBtn, styles.focus)} onClick={onClick} title={title} aria-label={label}>
                <Search16Regular aria-hidden="true" />
              </button>
            )}
          />
          <a href="/prayer-library" className={mergeClasses(styles.utilLink, styles.focus)} onClick={(e) => go(e, '/prayer-library')}>
            {t('header.topBar.prayerLibrary')}
          </a>
          <a href="/contact" className={mergeClasses(styles.utilLink, styles.focus)} onClick={(e) => go(e, '/contact')}>
            {t('header.nav.contact')}
          </a>
          <div className={styles.lang} role="group" aria-label={t('header.topBar.language')}>
            <button
              type="button"
              lang="en"
              className={mergeClasses(styles.langBtn, styles.focus, lang === 'en' && styles.langOn)}
              aria-pressed={lang === 'en'}
              onClick={() => setLanguage('en')}
            >
              EN
            </button>
            <span aria-hidden="true">|</span>
            <button
              type="button"
              lang="fr"
              className={mergeClasses(styles.langBtn, styles.focus, lang === 'fr' && styles.langOn)}
              aria-pressed={lang === 'fr'}
              onClick={() => setLanguage('fr')}
            >
              FR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
