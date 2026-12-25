import React from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { colors } from '../../config/theme';

/**
 * Page section with consistent vertical rhythm and background tones.
 *
 * tone:    'white' | 'paper' | 'ivory' | 'leaf' | 'mist' | 'navy' ('sand' = alias of 'leaf')
 * spacing: 'lg' (default, 96/64px) | 'md' (72/48px) | 'sm' (56/40px) | 'none'
 * Two adjacent sections with the same tone collapse to one gap plus a hairline (App.css).
 */
const useStyles = makeStyles({
  base: {
    position: 'relative',
    paddingLeft: '32px',
    paddingRight: '32px',
    '@media (max-width: 768px)': {
      paddingLeft: '20px',
      paddingRight: '20px',
    },
  },
  lg: {
    paddingTop: 'var(--section-y)',
    paddingBottom: 'var(--section-y)',
  },
  md: {
    paddingTop: 'var(--section-y-md)',
    paddingBottom: 'var(--section-y-md)',
  },
  sm: {
    paddingTop: '56px',
    paddingBottom: '56px',
    '@media (max-width: 768px)': { paddingTop: '40px', paddingBottom: '40px' },
  },
  none: {},
  white: { backgroundColor: '#ffffff' },
  paper: { backgroundColor: colors.surface.paper },
  ivory: { backgroundColor: colors.surface.ivory },
  leaf: { backgroundColor: colors.surface.leaf },
  sand: { backgroundColor: colors.surface.leaf },
  mist: { backgroundColor: colors.surface.mist },
  navy: {
    backgroundColor: colors.primary.darkest,
    backgroundImage: 'radial-gradient(ellipse 80% 60% at 85% 0%, rgba(46, 106, 209, 0.55) 0%, rgba(4, 26, 71, 0) 60%), radial-gradient(ellipse 60% 50% at 0% 100%, rgba(150, 201, 74, 0.14) 0%, rgba(4, 26, 71, 0) 60%)',
    color: '#ffffff',
  },
  divider: {
    ...shorthands.borderTop('1px', 'solid', colors.surface.line),
  },
});

export default function Section({
  as: Component = 'section',
  tone = 'white',
  spacing = 'lg',
  divider = false,
  className,
  children,
  ...rest
}) {
  const styles = useStyles();
  return (
    <Component
      className={mergeClasses('kit-section', `kit-tone-${tone === 'sand' ? 'leaf' : tone}`, styles.base, styles[spacing], styles[tone], divider && styles.divider, className)}
      {...rest}
    >
      {children}
    </Component>
  );
}
