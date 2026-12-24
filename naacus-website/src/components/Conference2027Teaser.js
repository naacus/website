import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands, Text } from '@fluentui/react-components';
import { ArrowRight20Regular, Mail20Regular } from '@fluentui/react-icons';
import { useAnalytics } from '../hooks/useAnalytics';
import { colors, fonts } from '../config/theme';
import { Button, ConventionVisual, Eyebrow } from './ui';
import {
  convention2027,
  formatConventionDateRange,
  getConventionPhase,
  getConventionUpdatesMailto,
  getDaysUntilConvention,
} from '../data/convention2027';

const useStyles = makeStyles({
  teaser: {
    backgroundColor: '#ffffff',
    ...shorthands.padding('var(--section-y)', '32px'),
    '@media (max-width: 768px)': {
      ...shorthands.padding('var(--section-y)', '20px'),
    },
  },
  inner: {
    maxWidth: '1200px',
    ...shorthands.margin('0', 'auto'),
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 0.8fr)',
    alignItems: 'center',
    ...shorthands.gap('72px'),
    '@media (max-width: 960px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('48px'),
    },
  },
  title: {
    display: 'block',
    fontSize: 'clamp(2.25rem, 4vw, 3.25rem)',
    lineHeight: 1.08,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    color: colors.ink.strong,
    ...shorthands.margin('0', '0', '24px'),
  },
  tagline: {
    display: 'block',
    fontFamily: fonts.serif,
    fontStyle: 'italic',
    fontSize: '1.375rem',
    lineHeight: 1.35,
    color: colors.leaf.text,
    ...shorthands.margin('-8px', '0', '24px'),
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('12px'),
    listStyleType: 'none',
    ...shorthands.margin('0', '0', '24px'),
    ...shorthands.padding('0'),
    '@media (max-width: 560px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  },
  fact: {
    ...shorthands.border('1px', 'solid', colors.surface.line),
    ...shorthands.borderRadius('14px'),
    ...shorthands.padding('16px'),
  },
  factDark: {
    '@media (max-width: 560px)': { gridColumn: '1 / -1' },
    backgroundColor: colors.primary.darkest,
    color: '#ffffff',
    ...shorthands.borderColor(colors.primary.darkest),
  },
  factLabel: {
    display: 'block',
    fontSize: '0.72rem',
    fontWeight: 600,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: colors.leaf.text,
  },
  factLabelDark: { color: colors.sun.main },
  factValue: {
    display: 'block',
    marginTop: '6px',
    fontWeight: 600,
    color: colors.ink.strong,
  },
  factDays: {
    display: 'block',
    marginTop: '2px',
    fontFamily: fonts.serif,
    fontSize: '1.5rem',
    fontWeight: 600,
    color: '#ffffff',
  },
  lead: {
    display: 'block',
    fontSize: '1.0625rem',
    lineHeight: 1.7,
    color: colors.ink.muted,
    maxWidth: '600px',
    ...shorthands.margin('0', '0', '28px'),
  },
  ctaRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    '@media (max-width: 520px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
  visualColumn: {
    justifySelf: 'center',
    width: '100%',
    maxWidth: '360px',
  },
});

function Conference2027Teaser() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackConventionCTA } = useAnalytics();
  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  const dateRange = formatConventionDateRange(convention2027.startDate, convention2027.endDate, locale);
  const showCountdown = getConventionPhase() === 'upcoming';
  const days = getDaysUntilConvention();

  return (
    <section id="convention-2027" className={`kit-section kit-tone-white ${styles.teaser}`} aria-labelledby="convention-2027-title">
      <div className={styles.inner}>
        <div>
          <Eyebrow>{t('conference2027.featuredEyebrow')}</Eyebrow>
          <Text as="h2" id="convention-2027-title" className={styles.title}>
            {t('conference2027.title')}
          </Text>
          <Text as="p" className={styles.tagline}>{t('conference2027.tagline')}</Text>

          <ul className={styles.facts}>
            <li className={styles.fact}>
              <span className={styles.factLabel}>{t('conference2027.whenLabel')}</span>
              <span className={styles.factValue}>{dateRange}</span>
            </li>
            <li className={styles.fact}>
              <span className={styles.factLabel}>{t('conference2027.whereLabel')}</span>
              <span className={styles.factValue}>{t('conference2027.whereValue')}</span>
            </li>
            {showCountdown && (
              <li className={mergeClasses(styles.fact, styles.factDark)}>
                <span className={mergeClasses(styles.factLabel, styles.factLabelDark)}>{t('conference2027.countdownLabel')}</span>
                <span className={styles.factDays}>{t('conference2027.countdownDays', { count: days })}</span>
              </li>
            )}
          </ul>

          <Text as="p" className={styles.lead}>{t('conference2027.lead')}</Text>

          <div className={styles.ctaRow}>
            <Button
              href={convention2027.pagePath}
              iconAfter={<ArrowRight20Regular />}
              onClick={(event) => {
                event.preventDefault();
                trackConventionCTA('View details', 'home_band');
                navigate(convention2027.pagePath);
              }}
            >
              {t('conference2027.detailsCta')}
            </Button>
            <Button
              variant="secondary"
              icon={<Mail20Regular />}
              href={getConventionUpdatesMailto()}
              onClick={() => trackConventionCTA('Get updates', 'home_band')}
            >
              {t('conference2027.updatesCta')}
            </Button>
          </div>
        </div>

        <div className={styles.visualColumn}>
          <ConventionVisual framed />
        </div>
      </div>
    </section>
  );
}

export default Conference2027Teaser;
