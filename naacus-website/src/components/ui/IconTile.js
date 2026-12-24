import React from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { colors } from '../../config/theme';

/** Rounded square holding a Fluent icon. tone: 'blue' | 'sun' | 'leaf' | 'light' ('navy', 'gold', 'green' are aliases); size: 'md' | 'lg' */
const useStyles = makeStyles({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...shorthands.borderRadius('14px'),
  },
  md: { width: '44px', height: '44px', '& svg': { fontSize: '22px' } },
  lg: { width: '52px', height: '52px', '& svg': { fontSize: '26px' } },
  blue: { backgroundColor: colors.surface.mist, color: colors.primary.main },
  sun: { backgroundColor: colors.sun.light, color: colors.sun.olive },
  leaf: { backgroundColor: colors.leaf.light, color: colors.leaf.text },
  light: { backgroundColor: 'rgba(255, 255, 255, 0.1)', color: colors.sun.main },
});

const toneAliases = { navy: 'blue', gold: 'sun', green: 'leaf' };

export default function IconTile({ tone = 'blue', size = 'lg', className, children }) {
  const styles = useStyles();
  const resolvedTone = toneAliases[tone] || tone;
  return (
    <span aria-hidden="true" className={mergeClasses(styles.base, styles[size], styles[resolvedTone], className)}>
      {children}
    </span>
  );
}
