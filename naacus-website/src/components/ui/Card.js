import React from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { colors, shadows } from '../../config/theme';

/**
 * Surface for grouped content.
 * variant: 'elevated' (white, soft shadow) | 'outline' (hairline only) | 'tinted' (ivory)
 * interactive: adds hover lift + leaf-green border.
 */
const useStyles = makeStyles({
  base: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.padding('32px'),
    ...shorthands.borderRadius('16px'),
    ...shorthands.border('1px', 'solid', colors.surface.line),
    transitionProperty: 'transform, box-shadow, border-color',
    transitionDuration: '0.25s',
    transitionTimingFunction: 'ease',
    '@media (max-width: 640px)': {
      ...shorthands.padding('26px', '24px'),
    },
  },
  elevated: {
    backgroundColor: '#ffffff',
    boxShadow: shadows.card,
  },
  outline: {
    backgroundColor: '#ffffff',
  },
  tinted: {
    backgroundColor: colors.surface.ivory,
  },
  interactive: {
    '&:hover': {
      transform: 'translateY(-4px)',
      boxShadow: shadows.cardHover,
      ...shorthands.borderColor(colors.leaf.main),
    },
  },
});

export default function Card({ as: Component = 'div', variant = 'elevated', interactive = false, className, children, ...rest }) {
  const styles = useStyles();
  return (
    <Component
      className={mergeClasses('kit-card', styles.base, styles[variant], interactive && styles.interactive, className)}
      {...rest}
    >
      {children}
    </Component>
  );
}
