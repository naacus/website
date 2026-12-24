import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands, Text } from '@fluentui/react-components';
import { ArrowRight20Regular, Mail20Regular } from '@fluentui/react-icons';
import { useAnalytics } from '../hooks/useAnalytics';
import { useCountUp, useRevealOnce } from '../hooks/useRevealOnce';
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
  // Entrance: hidden only after JavaScript arms it below the fold, then each
  // block rises in, 80 ms apart, the first time the section scrolls into view.
  waiting: { opacity: 0 },
  rise: {
    animationName: {
      from: { opacity: 0, transform: 'translateY(18px)' },
      to: { opacity: 1, transform: 'none' },
    },
    animationDuration: '0.55s',
    animationTimingFunction: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    animationFillMode: 'backwards',
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
  },
  delay1: { animationDelay: '0.08s' },
  delay2: { animationDelay: '0.16s' },
  delay3: { animationDelay: '0.24s' },
  delay4: { animationDelay: '0.32s' },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    ...shorthands.overflow('hidden'),
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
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
  const { ref, armed, revealed } = useRevealOnce();
  const shownDays = useCountUp(days, { start: revealed, armed: armed && showCountdown });
  const delays = [null, styles.delay1, styles.delay2, styles.delay3, styles.delay4];
  const reveal = (base, step) =>
    mergeClasses(base, armed && !revealed && styles.waiting, armed && revealed && styles.rise, delays[step]);

  return (
    <section ref={ref} id="convention-2027" className={`kit-section kit-tone-white ${styles.teaser}`} aria-labelledby="convention-2027-title">
      <div className={styles.inner}>
        <div>
          <Eyebrow className={reveal(undefined, 0)}>{t('conference2027.featuredEyebrow')}</Eyebrow>
          <Text as="h2" id="convention-2027-title" className={reveal(styles.title, 1)}>
            {t('conference2027.title')}
          </Text>
          <Text as="p" className={reveal(styles.tagline, 1)}>{t('conference2027.tagline')}</Text>

          <ul className={reveal(styles.facts, 2)}>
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
                {/* The visible number counts up; assistive tech reads the final count once. */}
                <span className={styles.factDays} aria-hidden="true">{t('conference2027.countdownDays', { count: shownDays })}</span>
                <span className={styles.srOnly}>{t('conference2027.countdownDays', { count: days })}</span>
              </li>
            )}
          </ul>

          <Text as="p" className={reveal(styles.lead, 3)}>{t('conference2027.lead')}</Text>

          <div className={reveal(styles.ctaRow, 3)}>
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

        <div className={reveal(styles.visualColumn, 4)}>
          <ConventionVisual framed />
        </div>
      </div>
    </section>
  );
}

export default Conference2027Teaser;
