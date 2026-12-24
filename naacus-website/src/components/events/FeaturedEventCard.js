import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import { ArrowRight20Regular, Mail20Regular } from '@fluentui/react-icons';
import { colors, fonts } from '../../config/theme';
import { convention2027 } from '../../data/convention2027';
import { ConventionVisual } from '../ui';
import { getUpdatesMailto, getValidRegistrationUrl } from './eventActions';

const useStyles = makeStyles({
  section: {
    maxWidth: '1200px',
    ...shorthands.margin('0', 'auto', '64px'),
    '@media (max-width: 768px)': { marginBottom: '48px' },
  },
  card: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    alignItems: 'center',
    ...shorthands.gap('48px'),
    ...shorthands.padding('40px'),
    ...shorthands.borderRadius('24px'),
    backgroundColor: colors.primary.darkest,
    color: '#ffffff',
    '@media (max-width: 860px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('28px'),
      ...shorthands.padding('28px', '22px'),
    },
  },
  visual: {
    width: '260px',
    '@media (max-width: 860px)': { width: '100%', maxWidth: '300px', justifySelf: 'center' },
  },
  eyebrow: {
    display: 'block',
    fontSize: '0.8rem',
    fontWeight: 600,
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    color: colors.sun.main,
    marginBottom: '14px',
  },
  title: {
    display: 'block',
    fontFamily: fonts.serif,
    fontSize: 'clamp(1.9rem, 3.4vw, 2.75rem)',
    lineHeight: 1.08,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    color: '#ffffff',
    ...shorthands.margin('0', '0', '14px'),
  },
  meta: {
    display: 'block',
    fontSize: '1.05rem',
    color: '#d6e3f8',
    marginBottom: '8px',
  },
  description: {
    display: 'block',
    fontSize: '1rem',
    lineHeight: 1.65,
    color: 'rgba(255, 255, 255, 0.82)',
    maxWidth: '640px',
    marginBottom: '8px',
  },
  highlights: {
    listStyleType: 'none',
    ...shorthands.margin('0', '0', '24px'),
    ...shorthands.padding('0'),
    color: '#e6ecf8',
    fontSize: '0.95rem',
    '& li::before': { content: '"◆"', color: colors.leaf.main, marginRight: '10px', fontSize: '0.7rem' },
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('12px'),
    '@media (max-width: 520px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
  button: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.gap('8px'),
    minHeight: '48px',
    ...shorthands.padding('0', '26px'),
    ...shorthands.borderRadius('999px'),
    fontSize: '0.95rem',
    fontWeight: 600,
    textDecorationLine: 'none',
    transition: 'background-color 0.2s ease, color 0.2s ease',
    ':focus-visible': { outlineWidth: '3px', outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: '3px' },
  },
  primary: {
    backgroundColor: colors.sun.main,
    color: colors.primary.darkest,
    ':hover': { backgroundColor: colors.sun.light, color: colors.primary.darkest },
  },
  outline: {
    ...shorthands.border('1.5px', 'solid', 'rgba(255, 255, 255, 0.75)'),
    color: '#ffffff',
    ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.12)', color: '#ffffff' },
  },
});

export default function FeaturedEventCard({ event, detailsPath, onCtaClick }) {
  const { t } = useTranslation();
  const styles = useStyles();

  if (!event) return null;
  const registrationUrl = getValidRegistrationUrl(event.registrationUrl);
  const updatesMailto = getUpdatesMailto(event);
  const isConvention = event.id === convention2027.id;

  return (
    <section className={styles.section} aria-labelledby={`featured-${event.id}`}>
      <div className={`on-dark ${styles.card}`}>
        {isConvention && (
          <div className={styles.visual}>
            <ConventionVisual />
          </div>
        )}
        <div>
          <span className={styles.eyebrow}>{t('conference2027.featuredEyebrow')}</span>
          <Text as="h2" id={`featured-${event.id}`} className={styles.title}>{event.title}</Text>
          <Text className={styles.meta}>{event.date} · {event.location}</Text>
          {event.description && <Text as="p" className={styles.description}>{event.description}</Text>}
          {event.highlights?.length > 0 && (
            <ul className={styles.highlights}>
              {event.highlights.map((highlight) => (
                <li key={highlight}>{t(highlight, { defaultValue: highlight })}</li>
              ))}
            </ul>
          )}
          <div className={styles.actions}>
            {detailsPath && (
              <Link
                to={detailsPath}
                className={`${styles.button} ${styles.primary}`}
                onClick={() => onCtaClick?.('View details')}
              >
                {t('conference2027.detailsCta')}
                <ArrowRight20Regular aria-hidden="true" />
              </Link>
            )}
            {(registrationUrl || updatesMailto) && (
              <a
                className={`${styles.button} ${detailsPath ? styles.outline : styles.primary}`}
                href={registrationUrl || updatesMailto}
                target={registrationUrl ? '_blank' : undefined}
                rel={registrationUrl ? 'noopener noreferrer' : undefined}
                onClick={() => onCtaClick?.(registrationUrl ? 'Register' : 'Get updates')}
              >
                {!registrationUrl && <Mail20Regular aria-hidden="true" />}
                {t(registrationUrl ? 'events.registerNow' : 'events.emailForUpdates')}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
