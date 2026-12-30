import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import Eyebrow from './Eyebrow';

const useStyles = makeStyles({
  hero: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'var(--surface-paper)',
    borderBottom: '1px solid var(--line-warm)',
  },
  rings: {
    position: 'absolute',
    left: '-140px',
    bottom: '-200px',
    width: '460px',
    height: '460px',
    opacity: 0.5,
    pointerEvents: 'none',
  },
  inner: {
    position: 'relative',
    maxWidth: '1264px',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('72px', '32px', '80px'),
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 0.95fr)',
    ...shorthands.gap('64px'),
    alignItems: 'center',
    '@media (max-width: 960px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('40px'),
      ...shorthands.padding('40px', '20px', '56px'),
    },
  },
  innerTextOnly: {
    gridTemplateColumns: 'minmax(0, 820px)',
  },
  text: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('18px'),
  },
  eyebrow: {
    ...shorthands.margin('0'),
  },
  crumb: {
    fontSize: '13px',
    color: 'var(--ink-muted)',
  },
  crumbList: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('6px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
  },
  crumbLink: {
    color: 'var(--ink-muted)',
    textDecorationLine: 'none',
    ':hover': { color: 'var(--blue-700)', textDecorationLine: 'underline' },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '3px',
      outlineColor: 'var(--blue-500)',
      outlineOffset: '2px',
      ...shorthands.borderRadius('4px'),
    },
  },
  title: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontSize: '60px',
    lineHeight: 1.04,
    color: 'var(--blue-950)',
    textWrap: 'balance',
    '@media (max-width: 960px)': { fontSize: '40px', lineHeight: 1.08 },
  },
  lede: {
    ...shorthands.margin('0'),
    maxWidth: '560px',
    fontSize: '19px',
    lineHeight: 1.65,
    color: 'var(--ink-muted)',
    '@media (max-width: 960px)': { fontSize: '17px' },
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('12px'),
    marginTop: '6px',
  },
  media: {
    position: 'relative',
    height: '400px',
    '@media (max-width: 960px)': { height: '260px', marginRight: '24px' },
  },
  back: {
    position: 'absolute',
    top: '28px',
    right: '-24px',
    bottom: '-24px',
    left: '28px',
    ...shorthands.borderRadius('28px'),
    backgroundColor: 'var(--blue-950)',
    ...shorthands.overflow('hidden'),
  },
  photo: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    ...shorthands.borderRadius('28px'),
    backgroundColor: 'var(--blue-950)',
    boxShadow: '0 24px 48px -20px rgba(4, 26, 71, 0.45)',
  },
  aside: {
    position: 'relative',
  },
  // backdrop: a photo behind the whole hero under a navy shade, compact, with room at the bottom for
  // the page's first card to overlap it (the same treatment as the Membership and Volunteer forms).
  backdrop: {
    backgroundColor: 'var(--blue-950)',
    borderBottomStyle: 'none',
    backgroundImage: 'linear-gradient(90deg, rgba(4,26,71,.95) 0%, rgba(4,26,71,.82) 45%, rgba(4,26,71,.35) 100%), var(--hero-photo)',
    backgroundSize: 'cover',
    backgroundPosition: 'center 35%',
    '@media (max-width: 768px)': {
      backgroundImage: 'linear-gradient(180deg, rgba(4,26,71,.95) 0%, rgba(4,26,71,.85) 55%, rgba(4,26,71,.55) 100%), var(--hero-photo-sm)',
    },
  },
  backdropInner: {
    ...shorthands.padding('20px', '32px', '84px'),
    '@media (max-width: 960px)': { ...shorthands.padding('14px', '20px', '72px') },
  },
  backdropText: { ...shorthands.gap('10px') },
  onPhoto: { color: 'rgba(255,255,255,.88)' },
  onPhotoLink: { color: 'rgba(255,255,255,.88)', ':hover': { color: '#ffffff' }, ':focus-visible': { outlineColor: '#FFF687' } },
  onPhotoEyebrow: { color: '#B9E07A' },
  onPhotoTitle: { color: '#ffffff' },
  onPhotoLede: { color: 'rgba(255,255,255,.92)' },
  // The compact backdrop also tightens the title and lede.
  compactTitle: { fontSize: '42px', '@media (max-width: 960px)': { fontSize: '30px' } },
  compactLede: { fontSize: '17px', '@media (max-width: 960px)': { fontSize: '15.5px' } },
  desktopOnly: { '@media (max-width: 768px)': { display: 'none' } },
  phoneOnly: { display: 'none', '@media (max-width: 768px)': { display: 'block' } },
});

function HeroBack({ className }) {
  const id = `heroback-${useId().replace(/:/g, '')}`;
  return (
    <div className={className} aria-hidden="true">
      <svg width="100%" height="100%" focusable="false">
        <defs>
          <pattern id={id} width="48" height="12" patternUnits="userSpaceOnUse">
            <path d="M0 12 L6 0 L12 12 Z" fill="#FFF687" opacity="0.35" />
            <path d="M24 12 L30 0 L36 12 Z" fill="#96C94A" opacity="0.35" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}

/**
 * Interior page hero (revamp): paper ground, breadcrumb, eyebrow, serif title, lede, actions,
 * and a photo on a woven navy back. Mirrors NAACUS Design Kit › PageHero.
 *
 * crumbs:  [{ label, to }] trail between Home and the current page (current page = crumb, else eyebrow, else title)
 * photo:   image URL; photoAlt describes it (empty string when decorative)
 * aside:   element shown in place of a photo (e.g. a facts card); neither → text-only hero
 * backdrop: { src } photo behind the whole hero (compact; the page's first card overlaps it);
 *           { src, compact: false } keeps the usual size and spacing, with the photo behind;
 *           phoneLede: shorter lede shown on phones instead of lede
 */
export default function PageHero({
  id = 'page-title',
  eyebrow,
  crumb,
  crumbs = [],
  title,
  lede,
  photo,
  photoAlt = '',
  photoPosition,
  aside,
  backdrop,
  phoneLede,
  children,
  className,
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  const current = crumb || eyebrow || title;
  const hasMedia = Boolean(photo || aside);
  const compact = Boolean(backdrop) && backdrop.compact !== false;
  const photoVars = backdrop
    ? { '--hero-photo': `url(${backdrop.src})`, '--hero-photo-sm': `url(${backdrop.src.replace(/\.webp$/, '-640.webp')})` }
    : undefined;

  return (
    <section
      className={mergeClasses(styles.hero, 'page-hero', backdrop && styles.backdrop, compact && 'page-hero-backdrop', className)}
      style={photoVars}
      aria-labelledby={id}
    >
      {!backdrop && (
        <svg aria-hidden="true" focusable="false" className={styles.rings} viewBox="0 0 400 400">
          <g fill="none" stroke="#E6E1D3" strokeWidth="1.5">
            {[60, 110, 160, 198].map((r) => <circle key={r} cx="200" cy="200" r={r} />)}
          </g>
        </svg>
      )}
      <div className={mergeClasses(styles.inner, !hasMedia && styles.innerTextOnly, compact && styles.backdropInner)}>
        <div className={mergeClasses(styles.text, compact && styles.backdropText)}>
          <nav aria-label={t('header.breadcrumb')} className={mergeClasses(styles.crumb, backdrop && styles.onPhoto)}>
            <ol className={styles.crumbList}>
              <li><Link to="/" className={mergeClasses(styles.crumbLink, backdrop && styles.onPhotoLink)}>{t('header.nav.home')}</Link></li>
              {crumbs.map((c) => (
                <li key={c.to}>
                  <span aria-hidden="true">/ </span>
                  <Link to={c.to} className={mergeClasses(styles.crumbLink, backdrop && styles.onPhotoLink)}>{c.label}</Link>
                </li>
              ))}
              <li aria-current="page"><span aria-hidden="true">/ </span>{current}</li>
            </ol>
          </nav>
          {eyebrow ? <Eyebrow className={mergeClasses(styles.eyebrow, backdrop && styles.onPhotoEyebrow)}>{eyebrow}</Eyebrow> : null}
          <h1 id={id} className={mergeClasses(styles.title, 'page-hero-title', backdrop && styles.onPhotoTitle, compact && styles.compactTitle)}>{title}</h1>
          {lede ? (
            <p className={mergeClasses(styles.lede, 'page-hero-lede', backdrop && styles.onPhotoLede, compact && styles.compactLede, phoneLede && styles.desktopOnly)}>{lede}</p>
          ) : null}
          {phoneLede ? <p className={mergeClasses(styles.lede, 'page-hero-lede', backdrop && styles.onPhotoLede, compact && styles.compactLede, styles.phoneOnly)}>{phoneLede}</p> : null}
          {children ? <div className={styles.actions}>{children}</div> : null}
        </div>
        {photo ? (
          <div className={styles.media}>
            <HeroBack className={styles.back} />
            <img
              src={photo}
              alt={photoAlt}
              className={styles.photo}
              style={photoPosition ? { objectPosition: photoPosition } : undefined}
              width="560"
              height="400"
              fetchPriority="high"
            />
          </div>
        ) : aside ? (
          <div className={styles.aside}>{aside}</div>
        ) : null}
      </div>
    </section>
  );
}
