import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button as KitButton } from '../ui';

// Pieces for the short, stepped forms (Membership, Volunteer): the form sits beside the page title
// in the first screen, asks a few questions per step, and keeps every answer on Back.

const useStyles = makeStyles({
  // Inside the page's content column (PageWrapper), right under the header.
  band: { marginTop: '-16px', '@media (max-width: 960px)': { marginTop: '-24px' } },
  // With a photo: the band runs the full width behind the title and the form, under a navy shade.
  // (The page clips the sideways overflow, see App.css .form-photo-band.)
  photoBand: {
    position: 'relative',
    isolation: 'isolate',
    marginTop: '-56px',
    ...shorthands.padding('56px', '0', '64px'),
    '::before': {
      content: '""', position: 'absolute', top: 0, bottom: 0, left: '50%', width: '100vw', transform: 'translateX(-50%)', zIndex: -1,
      backgroundColor: 'var(--blue-950)',
      backgroundImage: 'linear-gradient(90deg, rgba(4,26,71,.94) 0%, rgba(4,26,71,.82) 42%, rgba(4,26,71,.35) 100%), var(--band-photo)',
      backgroundSize: 'cover', backgroundPosition: 'center 30%', backgroundRepeat: 'no-repeat',
    },
    '@media (max-width: 960px)': {
      ...shorthands.padding('28px', '0', '28px'),
      '::before': {
        backgroundImage: 'linear-gradient(180deg, rgba(4,26,71,.94) 0%, rgba(4,26,71,.82) 45%, rgba(4,26,71,.35) 100%), var(--band-photo-sm)',
      },
    },
    '@media (max-width: 768px)': { marginTop: '-40px' },
  },
  introOnPhoto: {
    '& h1, & p, & li, & a, & b, & span:not([aria-hidden])': { color: '#ffffff !important' },
    '& a': { textDecorationColor: 'currentColor' },
  },
  eyebrowOnPhoto: { color: '#B9E07A !important' },
  inner: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 620px)',
    ...shorthands.gap('56px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('16px') },
  },
  eyebrow: { fontSize: '13px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--leaf-700, #4E7A12)' },
  title: {
    fontFamily: 'var(--font-serif)', fontWeight: 600, color: 'var(--blue-950)',
    fontSize: 'clamp(30px, 4vw, 50px)', lineHeight: 1.06, ...shorthands.margin('10px', '0', '14px'),
  },
  lede: {
    fontSize: '18px', lineHeight: 1.55, color: 'var(--ink-body)', ...shorthands.margin('0', '0', '22px'), maxWidth: '520px',
    '@media (max-width: 960px)': { fontSize: '16px !important', marginBottom: '0 !important' },
  },
  intro: {
    '@media (max-width: 960px)': {
      '& [data-desktop-only]': { display: 'none' },
    },
    '@media (min-width: 961px)': {
      '& [data-phone-only]': { display: 'none' },
    },
  },
  short: { fontSize: '16px !important', color: 'var(--ink-body) !important', ...shorthands.margin('0'), marginBottom: '0 !important' },
  card: {
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm, #E6DFCD)'),
    ...shorthands.borderRadius('22px'),
    boxShadow: '0 18px 40px rgba(4,26,71,.10)',
    ...shorthands.padding('26px', '30px', '28px'),
    minWidth: 0,
    '@media (max-width: 560px)': { ...shorthands.padding('18px', '16px', '20px'), ...shorthands.borderRadius('18px'), boxShadow: 'none' },
  },
  bar: { display: 'flex', ...shorthands.gap('8px'), ...shorthands.margin('0', '0', '16px') },
  seg: { flexGrow: 1, height: '6px', ...shorthands.borderRadius('99px'), backgroundColor: '#E7EAF2' },
  segOn: { backgroundColor: 'var(--blue-700, #0047B9)' },
  count: { fontSize: '13px', fontWeight: 700, color: 'var(--ink-muted)', ...shorthands.margin('0', '0', '4px') },
  stepTitle: {
    fontFamily: 'var(--font-serif)', fontWeight: 600, color: 'var(--blue-950)', fontSize: '26px !important', lineHeight: 1.2,
    ...shorthands.margin('0', '0', '18px'),
    ':focus': { outlineStyle: 'none' },
    '@media (max-width: 560px)': { fontSize: '22px !important' },
  },
  nav: {
    display: 'flex', ...shorthands.gap('12px'), marginTop: '22px', alignItems: 'stretch',
    '& > :last-child': { flexGrow: 1 },
  },
  chips: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('8px') },
  chip: {
    position: 'relative', display: 'inline-flex', alignItems: 'center', minHeight: '44px',
    ...shorthands.padding('8px', '16px'), ...shorthands.borderRadius('999px'),
    ...shorthands.border('1.5px', 'solid', '#C9CEDA'), backgroundColor: '#ffffff',
    fontSize: '15px', color: 'var(--ink-strong, #121A36)', cursor: 'pointer', userSelect: 'none',
    ':hover': { ...shorthands.borderColor('var(--blue-700, #0047B9)') },
    ':focus-within': { outlineWidth: '2px', outlineStyle: 'solid', outlineColor: 'var(--blue-700, #0047B9)', outlineOffset: '2px' },
    '& input': { position: 'absolute', opacity: 0, width: '1px', height: '1px', ...shorthands.margin('0') },
  },
  chipOn: { ...shorthands.borderColor('var(--blue-700, #0047B9)'), backgroundColor: '#EAF1FF', color: 'var(--blue-700, #0047B9)', fontWeight: 600 },
  legend: { fontWeight: 600, fontSize: '15px', color: 'var(--blue-950)', ...shorthands.padding('0'), ...shorthands.margin('0', '0', '8px') },
  fieldset: { ...shorthands.border('0'), ...shorthands.padding('0'), ...shorthands.margin('0'), minWidth: 0 },
  required: { color: '#C4262E' },
  error: { fontSize: '14px', color: '#C4262E', marginTop: '6px' },
  more: {
    ...shorthands.border('1px', 'dashed', '#C9CEDA'), ...shorthands.borderRadius('12px'),
    '& > summary': {
      listStyleType: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      minHeight: '48px', ...shorthands.padding('10px', '14px'), fontWeight: 600, color: 'var(--blue-700, #0047B9)',
    },
    '& > summary::-webkit-details-marker': { display: 'none' },
    '& > summary::after': { content: '"+"', fontSize: '20px' },
    '&[open] > summary::after': { content: '"–"' },
  },
  moreBody: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), ...shorthands.padding('4px', '14px', '16px') },
});

/** The first screen: title and a few lines on the left, the form card on the right (above on phones). */
export function FormBand({
  eyebrow, title, lede, phoneLede, intro, photo, children,
}) {
  const styles = useStyles();
  const photoVars = photo ? { '--band-photo': `url(${photo.src})`, '--band-photo-sm': `url(${photo.src.replace(/\.webp$/, '-640.webp')})` } : undefined;
  return (
    // A div, not a section: the site's section rules (overflow hidden, no padding) would crop the photo.
    <div className={photo ? `form-photo-band ${styles.photoBand}` : styles.band} style={photoVars}>
      <div className={styles.inner}>
        <div className={mergeClasses(styles.intro, photo && styles.introOnPhoto)}>
          <div className={mergeClasses(styles.eyebrow, photo && styles.eyebrowOnPhoto)}>{eyebrow}</div>
          <h1 className={styles.title}>{title}</h1>
          {lede && <p className={styles.lede} data-desktop-only={phoneLede ? '' : undefined}>{lede}</p>}
          {phoneLede && <p className={styles.short} data-phone-only="">{phoneLede}</p>}
          {intro && <div data-desktop-only>{intro}</div>}
        </div>
        <div className={styles.card}>{children}</div>
      </div>
    </div>
  );
}

/** Progress bar, "Step 2 of 3" and the step's title, which takes focus when the step changes. */
export function StepHeader({ step, total, title, id }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const ref = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    ref.current?.focus();
  }, [step]);
  return (
    <>
      <div className={styles.bar} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <span key={i} className={mergeClasses(styles.seg, i <= step && styles.segOn)} />)}
      </div>
      <p className={styles.count}>{t('forms.stepOf', { n: step + 1, total })}</p>
      <h2 id={id} className={styles.stepTitle} tabIndex={-1} ref={ref}>{title}</h2>
    </>
  );
}

/** Back (from step 2) and the step's main button, which submits the form so its checks run. */
export function StepNav({ step, onBack, children }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <div className={styles.nav}>
      {step > 0 && <KitButton type="button" variant="secondary" onClick={onBack}>{t('forms.back')}</KitButton>}
      {children}
    </div>
  );
}

/** Tap-to-choose answers (checkboxes underneath, so keyboards and screen readers work as usual). */
export function ChipGroup({ legend, required, options, selected, onChange, error }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>
        {legend} {required && <span className={styles.required}>{t('volunteer.required')}</span>}
      </legend>
      <div className={styles.chips}>
        {options.map((o) => {
          const on = selected.includes(o.key);
          return (
            <label key={o.key} className={mergeClasses(styles.chip, on && styles.chipOn)}>
              <input type="checkbox" checked={on} onChange={(e) => onChange(o.key, e.target.checked)} />
              {o.label}
            </label>
          );
        })}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </fieldset>
  );
}

/** "Add more (optional)": the optional questions, folded. */
export function MoreSection({ label, children }) {
  const styles = useStyles();
  return (
    <details className={styles.more}>
      <summary>{label}</summary>
      <div className={styles.moreBody}>{children}</div>
    </details>
  );
}
