import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { ArrowRight16Regular, Dismiss16Regular } from '@fluentui/react-icons';
import { colors } from '../config/theme';
import { featureFlags } from '../config/featureFlags';
import { convention2027, formatConventionDateRange, getConventionPhase } from '../data/convention2027';
import { useAnalytics } from '../hooks/useAnalytics';

export const ANNOUNCEMENT_HEIGHT = 40;
const DISMISSED_FLAG_NAME = 'naacus.announcement.convention2027.dismissed';

const useStyles = makeStyles({
  bar: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1001,
    height: `${ANNOUNCEMENT_HEIGHT}px`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary.darkest,
    backgroundImage: `linear-gradient(90deg, ${colors.primary.darkest} 0%, ${colors.primary.dark} 50%, ${colors.primary.darkest} 100%)`,
    color: '#ffffff',
    fontSize: '13.5px',
    ...shorthands.padding('0', '48px'),
    '@media (max-width: 768px)': {
      fontSize: '12.5px',
      justifyContent: 'flex-start',
      ...shorthands.padding('0', '44px', '0', '16px'),
    },
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('10px'),
    color: '#ffffff',
    textDecorationLine: 'none',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: '100%',
    ':hover .naacus-ann-cta': { textDecorationLine: 'underline' },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineColor: colors.sun.main,
      outlineOffset: '2px',
      ...shorthands.borderRadius('4px'),
    },
  },
  dot: {
    width: '8px',
    height: '8px',
    flexShrink: 0,
    ...shorthands.borderRadius('50%'),
    backgroundColor: colors.leaf.bright,
  },
  text: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  cta: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('4px'),
    fontWeight: 600,
    color: colors.sun.main,
    flexShrink: 0,
    '@media (max-width: 560px)': {
      display: 'none',
    },
  },
  dismiss: {
    position: 'absolute',
    right: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
    width: '28px',
    height: '28px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.border('none'),
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'transparent',
    color: 'rgba(255, 255, 255, 0.8)',
    cursor: 'pointer',
    ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.12)', color: '#ffffff' },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineColor: colors.sun.main,
    },
  },
});

const readDismissed = () => {
  try {
    return window.localStorage.getItem(DISMISSED_FLAG_NAME) === '1';
  } catch {
    return false;
  }
};

/**
 * Site-wide Convention 2027 announcement shown above the fixed header.
 * Publishes --announcement-height so the header and page offsets move with it.
 */
export default function AnnouncementBar() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const location = useLocation();
  const { trackConventionCTA } = useAnalytics();
  const [dismissed, setDismissed] = useState(readDismissed);

  const isEnabled = featureFlags.showConventionAnnouncementBar && getConventionPhase() !== 'past';
  const isOnEventPage = location.pathname === convention2027.pagePath;
  const visible = isEnabled && !dismissed && !isOnEventPage;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--announcement-height', visible ? `${ANNOUNCEMENT_HEIGHT}px` : '0px');
    return () => root.style.setProperty('--announcement-height', '0px');
  }, [visible]);

  if (!visible) return null;

  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  const date = formatConventionDateRange(convention2027.startDate, convention2027.endDate, locale);

  const handleClick = (event) => {
    event.preventDefault();
    trackConventionCTA('Learn more', 'bar');
    navigate(convention2027.pagePath);
  };

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISSED_FLAG_NAME, '1');
    } catch {
      // Storage unavailable: dismiss for this visit only.
    }
    setDismissed(true);
  };

  return (
    <div className={styles.bar} role="region" aria-label={t('header.nav.convention2027')}>
      <a href={convention2027.pagePath} className={styles.link} onClick={handleClick}>
        <span className={styles.dot} aria-hidden="true" />
        <span className={styles.text}>{t('announcement.text', { date })}</span>
        <span className={mergeClasses(styles.cta, 'naacus-ann-cta')}>
          {t('announcement.cta')}
          <ArrowRight16Regular aria-hidden="true" />
        </span>
      </a>
      <button type="button" className={styles.dismiss} onClick={handleDismiss} aria-label={t('announcement.dismiss')}>
        <Dismiss16Regular aria-hidden="true" />
      </button>
    </div>
  );
}
