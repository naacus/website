import React from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';

const useStyles = makeStyles({
  stepper: { display: 'inline-flex', alignItems: 'center', ...shorthands.gap('4px'), flexShrink: 0 },
  button: {
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    ...shorthands.padding('0'),
    ...shorthands.borderRadius('50%'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    backgroundColor: '#ffffff',
    color: 'var(--blue-700)',
    fontFamily: 'inherit',
    fontSize: '20px',
    fontWeight: 600,
    lineHeight: 1,
    cursor: 'pointer',
    ':hover:enabled': { ...shorthands.borderColor('var(--blue-700)') },
    ':disabled': { color: '#b9b3a6', ...shorthands.borderColor('#e4dfd4'), backgroundColor: 'var(--surface-paper)', cursor: 'default' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  count: { minWidth: '26px', textAlign: 'center', fontSize: '17px', fontWeight: 700, color: 'var(--blue-950)' },
  zero: { color: 'var(--ink-muted)', fontWeight: 500 },
});

/** The one − / + counter used for every item: on its card and in "Your order". */
export default function ItemStepper({ count, onChange, max, fewerLabel, moreLabel }) {
  const styles = useStyles();
  return (
    <span className={styles.stepper}>
      <button type="button" className={styles.button} aria-label={fewerLabel} disabled={count === 0} onClick={() => onChange(count - 1)}>−</button>
      <span className={mergeClasses(styles.count, count === 0 && styles.zero)}>{count}</span>
      <button type="button" className={styles.button} aria-label={moreLabel} disabled={!max} onClick={() => onChange(count + 1)}>+</button>
    </span>
  );
}
