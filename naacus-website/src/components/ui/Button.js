import React from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { colors } from '../../config/theme';

/**
 * NAACUS design-kit button.
 *
 * variant: 'primary' | 'secondary' | 'sun' | 'outlineLight' | 'link' | 'linkLight'  ('gold' = alias of 'sun')
 * size:    'md' | 'lg'
 * Renders a <button> by default, or an <a> when `href` is supplied.
 */
const useStyles = makeStyles({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.gap('10px'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.border('1.5px', 'solid', 'transparent'),
    fontFamily: 'inherit',
    fontWeight: '600',
    lineHeight: '1',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
    boxSizing: 'border-box',
    // Long labels (often French) wrap on narrow screens instead of being clipped
    '@media (max-width: 640px)': { whiteSpace: 'normal', textAlign: 'center', lineHeight: '1.25' },
    textDecoration: 'none',
    cursor: 'pointer',
    transitionProperty: 'background-color, color, border-color, box-shadow, transform',
    transitionDuration: '0.2s',
    '& svg': {
      flexShrink: 0,
      transitionProperty: 'transform',
      transitionDuration: '0.2s',
    },
    '&:hover svg:last-child': {
      transform: 'translateX(3px)',
    },
    '&:focus-visible': {
      outline: `3px solid ${colors.primary.light}`,
      outlineOffset: '3px',
    },
    '&:disabled': {
      opacity: 0.5,
      cursor: 'not-allowed',
    },
  },
  md: {
    height: '44px',
    ...shorthands.padding('0', '20px'),
    fontSize: '0.95rem',
  },
  lg: {
    height: '54px',
    ...shorthands.padding('0', '28px'),
    fontSize: '1rem',
  },
  primary: {
    backgroundColor: colors.primary.main,
    color: '#ffffff',
    boxShadow: '0 10px 24px -12px rgba(0, 71, 185, 0.7)',
    '&:hover': {
      backgroundColor: colors.primary.dark,
      transform: 'translateY(-1px)',
    },
  },
  secondary: {
    backgroundColor: '#ffffff',
    color: colors.primary.main,
    ...shorthands.borderColor('#C3D3EE'),
    '&:hover': {
      ...shorthands.borderColor(colors.primary.main),
      backgroundColor: colors.surface.mist,
    },
  },
  sun: {
    backgroundColor: colors.sun.main,
    color: colors.primary.darkest,
    boxShadow: '0 12px 28px -12px rgba(255, 246, 135, 0.45)',
    '&:hover': {
      backgroundColor: colors.sun.light,
      transform: 'translateY(-1px)',
    },
    '&:focus-visible': {
      outline: '3px solid #ffffff',
    },
  },
  outlineLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    color: '#ffffff',
    ...shorthands.borderColor('rgba(255, 255, 255, 0.5)'),
    backdropFilter: 'blur(6px)',
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.14)',
      ...shorthands.borderColor('#ffffff'),
    },
    '&:focus-visible': {
      outline: '3px solid #ffffff',
    },
  },
  link: {
    height: 'auto',
    ...shorthands.padding('0', '0', '6px'),
    ...shorthands.borderRadius('0'),
    ...shorthands.border('none'),
    ...shorthands.borderBottom('1.5px', 'solid', colors.leaf.main),
    backgroundColor: 'transparent',
    color: colors.primary.main,
    '&:hover': {
      color: colors.primary.dark,
    },
    '&:focus-visible': {
      ...shorthands.borderRadius('4px'),
    },
  },
  linkLight: {
    height: 'auto',
    ...shorthands.padding('0', '0', '6px'),
    ...shorthands.borderRadius('0'),
    ...shorthands.border('none'),
    ...shorthands.borderBottom('1.5px', 'solid', 'rgba(255, 246, 135, 0.6)'),
    backgroundColor: 'transparent',
    color: '#ffffff',
    '&:hover': {
      color: colors.sun.light,
      borderBottomColor: colors.sun.main,
    },
    '&:focus-visible': {
      outline: '3px solid #ffffff',
      ...shorthands.borderRadius('4px'),
    },
  },
  block: {
    width: '100%',
  },
});

const Button = React.forwardRef(function Button(
  { variant = 'primary', size = 'lg', href, icon, iconAfter, block, className, children, type, ...rest },
  ref,
) {
  const styles = useStyles();
  if (variant === 'gold') variant = 'sun';
  const isLink = variant === 'link' || variant === 'linkLight';
  const classes = mergeClasses(
    styles.base,
    !isLink && styles[size],
    styles[variant],
    block && styles.block,
    className,
  );
  const content = (
    <>
      {icon && <span aria-hidden="true" style={{ display: 'inline-flex' }}>{icon}</span>}
      {children}
      {iconAfter && <span aria-hidden="true" style={{ display: 'inline-flex' }}>{iconAfter}</span>}
    </>
  );

  if (href) {
    return (
      <a ref={ref} href={href} className={classes} {...rest}>
        {content}
      </a>
    );
  }

  return (
    <button ref={ref} type={type || 'button'} className={classes} {...rest}>
      {content}
    </button>
  );
});

export default Button;
