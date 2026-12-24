import React from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { colors, fonts } from '../../config/theme';
import { convention2027 } from '../../data/convention2027';

/**
 * Featured-event visual: the "big date" card approved in the Dec 2026 design review.
 * Drawn in code from the canonical event record (no flyer image), so it stays sharp,
 * bilingual and correct when dates change. Designed at 360x450 and scaled with
 * container query units, so it can be rendered at any width.
 */
const u = (px) => `${(px / 360) * 100}cqw`;

const useStyles = makeStyles({
  frame: {
    position: 'relative',
    width: '100%',
    maxWidth: '400px',
    containerType: 'inline-size',
  },
  framed: {
    paddingRight: '18px',
    paddingBottom: '18px',
    boxSizing: 'border-box',
    '::before': {
      content: '""',
      position: 'absolute',
      inset: '18px 0 0 18px',
      backgroundColor: colors.sun.light,
      ...shorthands.borderRadius('18px'),
    },
  },
  card: {
    position: 'relative',
    width: '100%',
    aspectRatio: '360 / 450',
    overflow: 'hidden',
    backgroundColor: colors.primary.darkest,
    color: '#ffffff',
    fontFamily: fonts.sans,
    ...shorthands.borderRadius(u(18)),
    boxShadow: '0 30px 60px -24px rgba(0, 0, 0, 0.5)',
  },
  rays: {
    position: 'absolute',
    right: u(-170),
    top: u(-170),
    width: u(400),
    height: u(400),
  },
  hosts: {
    position: 'absolute',
    left: u(28),
    top: u(26),
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap(u(10)),
    fontSize: u(11),
    fontWeight: 600,
    letterSpacing: '0.14em',
    color: '#d6e3f8',
  },
  seal: {
    width: u(40),
    height: u(40),
    ...shorthands.borderRadius('50%'),
    backgroundColor: '#ffffff',
    display: 'grid',
    placeItems: 'center',
    '& img': { width: u(28), height: u(34), objectFit: 'contain' },
  },
  date: {
    position: 'absolute',
    left: u(22),
    top: u(92),
    display: 'flex',
    alignItems: 'flex-end',
    ...shorthands.gap(u(10)),
  },
  day: {
    fontFamily: fonts.serif,
    fontWeight: 600,
    fontSize: u(150),
    lineHeight: 0.84,
    letterSpacing: '-0.04em',
  },
  monthCol: { display: 'flex', flexDirection: 'column', paddingBottom: u(8) },
  month: {
    fontFamily: fonts.serif,
    fontWeight: 700,
    fontSize: u(30),
    lineHeight: 1,
    color: colors.sun.main,
    textTransform: 'capitalize',
  },
  until: { fontSize: u(14), fontWeight: 600, color: '#d6e3f8', marginTop: u(4) },
  year: {
    position: 'absolute',
    left: u(28),
    top: u(236),
    fontSize: u(14),
    fontWeight: 700,
    letterSpacing: '0.12em',
    color: colors.leaf.bright,
  },
  place: {
    position: 'absolute',
    left: u(28),
    right: u(28),
    top: u(268),
    paddingTop: u(16),
    ...shorthands.borderTop('1px', 'solid', 'rgba(255, 255, 255, 0.22)'),
  },
  eyebrow: { fontSize: u(11.5), fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase', color: colors.sun.main },
  city: { fontFamily: fonts.serif, fontWeight: 600, fontSize: u(38), lineHeight: 1.05, marginTop: u(6) },
  region: { fontSize: u(14), color: '#d6e3f8', marginTop: u(4) },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: u(52),
    backgroundColor: colors.sun.main,
    color: colors.primary.darkest,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shorthands.padding('0', u(28)),
  },
  motto: { fontFamily: fonts.serif, fontStyle: 'italic', fontSize: u(15) },
  link: { fontSize: u(12), fontWeight: 700 },
});

const REGION_NAMES = { PA: { en: 'Pennsylvania', fr: 'Pennsylvanie' } };
const CITY_NAMES = { Philadelphia: { fr: 'Philadelphie' } };

function Rays() {
  const ends = [[200, 0], [300, 27], [373, 100], [400, 200], [373, 300], [300, 373], [200, 400], [100, 373], [27, 300], [0, 200], [27, 100], [100, 27]];
  return (
    <g stroke={colors.sun.main} strokeOpacity="0.25" strokeWidth="2">
      {ends.map(([x, y]) => (
        <line key={`${x}-${y}`} x1="200" y1="200" x2={x} y2={y} />
      ))}
    </g>
  );
}

function ConventionVisual({ event = convention2027, framed = false, className }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';

  const start = new Date(`${event.startDate}T00:00:00Z`);
  const end = new Date(`${event.endDate}T00:00:00Z`);
  const month = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(start);
  const endLabel = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(end);
  const city = CITY_NAMES[event.city]?.[lang] || event.city;
  const region = REGION_NAMES[event.region]?.[lang] || event.region;
  const dates = `${new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(start)} – ${endLabel} ${end.getUTCFullYear()}`;

  return (
    <div className={mergeClasses(styles.frame, framed && styles.framed, className)}>
      <div className={styles.card} role="img" aria-label={t('conference2027.visualAlt', { place: `${city}, ${region}`, dates })}>
        <svg className={styles.rays} viewBox="0 0 400 400" aria-hidden="true" focusable="false">
          <Rays />
          <circle cx="200" cy="200" r="30" fill={colors.sun.main} />
        </svg>
        <div className={styles.hosts} aria-hidden="true">
          <span className={styles.seal}><img src="/images/naacus-logo.webp" alt="" /></span>
          NAACUS · ACCCRUS
        </div>
        <div className={styles.date} aria-hidden="true">
          <span className={styles.day}>{start.getUTCDate()}</span>
          <span className={styles.monthCol}>
            <span className={styles.month}>{month}</span>
            <span className={styles.until}>{t('conference2027.visualUntil', { date: endLabel })}</span>
          </span>
        </div>
        <div className={styles.year} aria-hidden="true">{start.getUTCFullYear()}</div>
        <div className={styles.place} aria-hidden="true">
          <div className={styles.eyebrow}>{t('conference2027.visualEyebrow')}</div>
          <div className={styles.city}>{city}</div>
          <div className={styles.region}>{region}</div>
        </div>
        <div className={styles.band} aria-hidden="true">
          <span className={styles.motto}>{t('conference2027.visualMotto')}</span>
          <span className={styles.link}>naacus.org/2027</span>
        </div>
      </div>
    </div>
  );
}

export default ConventionVisual;
