import React from 'react';
import { useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import Button from './Button';
import { isModifiedClick } from '../../utils/linkClicks';

const useStyles = makeStyles({
  band: {
    ...shorthands.padding('0', '32px', '96px'),
    '@media (max-width: 768px)': { ...shorthands.padding('0', '20px', '64px') },
  },
  white: { backgroundColor: '#ffffff' },
  paper: { backgroundColor: 'var(--surface-paper)' },
  ivory: { backgroundColor: 'var(--surface-ivory)' },
  none: { backgroundColor: 'transparent', ...shorthands.padding('0') },
  panel: {
    position: 'relative',
    ...shorthands.overflow('hidden'),
    maxWidth: 'var(--container)',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('56px', '64px'),
    ...shorthands.borderRadius('28px'),
    backgroundColor: 'var(--blue-700)',
    color: '#ffffff',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    ...shorthands.gap('40px'),
    alignItems: 'center',
    '@media (max-width: 860px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('28px'),
      ...shorthands.padding('36px', '28px'),
    },
  },
  sun: {
    position: 'absolute',
    right: '-220px',
    top: '-300px',
    width: '700px',
    height: '700px',
    opacity: 0.14,
    pointerEvents: 'none',
  },
  text: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('10px'),
  },
  title: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontSize: '40px',
    lineHeight: 1.1,
    color: '#ffffff',
    textWrap: 'balance',
    '@media (max-width: 860px)': { fontSize: '30px' },
  },
  body: {
    ...shorthands.margin('0'),
    maxWidth: '620px',
    fontSize: '18px',
    lineHeight: 1.6,
    color: '#DDE8FB',
  },
  phoneHide: { '@media (max-width: 640px)': { display: 'none' } },
  actions: {
    position: 'relative',
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('12px'),
    minWidth: 0,
    maxWidth: '100%',
    // Phones: full-width buttons with equal margins.
    '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
});

const RAYS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  return { x2: 380 + 380 * Math.sin(a), y2: 380 - 380 * Math.cos(a) };
});

const isInternal = (href) => typeof href === 'string' && href.startsWith('/');

/**
 * Closing call to action (revamp): blue panel with a faint sunburst, serif title,
 * a sun-yellow primary and an outline secondary. Mirrors NAACUS Design Kit › CtaBand.
 * ground: the section colour around the panel — 'white' | 'paper' | 'ivory' | 'none'.
 */
export default function CtaBand({
  title,
  text,
  primary,
  primaryHref,
  onPrimary,
  secondary,
  secondaryHref,
  secondaryOnPhone = true,
  onSecondary,
  ground = 'white',
  headingLevel = 'h2',
  className,
}) {
  const styles = useStyles();
  const navigate = useNavigate();
  const Heading = headingLevel;

  const click = (href, handler) => (event) => {
    if (handler) handler(event);
    if (!isModifiedClick(event) && isInternal(href)) {
      event.preventDefault();
      navigate(href);
    }
  };

  return (
    <section className={mergeClasses(styles.band, styles[ground], className)}>
      <div className={styles.panel}>
        <svg aria-hidden="true" focusable="false" className={styles.sun} viewBox="0 0 760 760">
          <g stroke="#FFF687" strokeWidth="4">
            {RAYS.map((r, i) => <line key={i} x1="380" y1="380" x2={r.x2} y2={r.y2} />)}
          </g>
        </svg>
        <div className={styles.text}>
          <Heading className={styles.title}>{title}</Heading>
          {text ? <p className={styles.body}>{text}</p> : null}
        </div>
        <div className={styles.actions}>
          {primary ? (
            <Button variant="sun" size="lg" href={primaryHref} onClick={click(primaryHref, onPrimary)}>{primary}</Button>
          ) : null}
          {secondary ? (
            <Button variant="outlineLight" size="lg" className={secondaryOnPhone ? undefined : styles.phoneHide} href={secondaryHref} onClick={click(secondaryHref, onSecondary)}>{secondary}</Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
