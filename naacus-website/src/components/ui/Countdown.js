import React, { useEffect, useState } from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { colors, fonts } from '../../config/theme';

const useStyles = makeStyles({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('14px'),
    ...shorthands.padding('10px', '18px', '10px', '10px'),
    ...shorthands.borderRadius('999px'),
  },
  light: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    ...shorthands.border('1px', 'solid', 'rgba(255, 255, 255, 0.18)'),
    color: '#ffffff',
  },
  default: {
    backgroundColor: colors.surface.mist,
    ...shorthands.border('1px', 'solid', colors.surface.lineCool),
    color: colors.ink.strong,
  },
  number: {
    minWidth: '56px',
    height: '44px',
    ...shorthands.padding('0', '12px'),
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.borderRadius('999px'),
    fontFamily: fonts.serif,
    fontSize: '1.5rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  numberLight: { backgroundColor: colors.sun.main, color: colors.primary.darkest },
  numberDefault: { backgroundColor: colors.primary.main, color: '#ffffff' },
  label: {
    fontSize: '0.95rem',
    fontWeight: 600,
    lineHeight: 1.3,
  },
});

/**
 * Days-to-go pill. `getDays(now)` returns whole days; `formatLabel(days)` returns the text.
 * Re-evaluates every hour so an open tab rolls over at midnight. Announces as plain text
 * (no live region) so screen readers are not interrupted.
 */
export default function Countdown({ getDays, formatLabel, ariaLabel, tone = 'default', className }) {
  const styles = useStyles();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  const days = getDays(now);
  if (days < 0) return null;
  const isLight = tone === 'light';

  return (
    <div className={mergeClasses(styles.root, isLight ? styles.light : styles.default, className)} aria-label={ariaLabel} role="group">
      {days > 0 && (
        // Read with the label ("217" + "days to go"): labels carry no number of their own.
        <span className={mergeClasses(styles.number, isLight ? styles.numberLight : styles.numberDefault)}>
          {days}
        </span>
      )}
      <span className={styles.label}>{formatLabel(days)}</span>
    </div>
  );
}
