import React from 'react';
import { Text, makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { colors } from '../../config/theme';

/** Small uppercase leaf-green label with a leading rule (sunburst yellow on blue). tone: 'default' | 'light' */
const useStyles = makeStyles({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    fontSize: '0.8rem',
    fontWeight: '600',
    lineHeight: '1.4',
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    color: colors.leaf.text,
    ...shorthands.margin('0', '0', '16px'),
    '::before': {
      content: '""',
      width: '32px',
      height: '1px',
      flexShrink: 0,
      backgroundColor: colors.leaf.main,
    },
    '@media (max-width: 768px)': {
      fontSize: '0.72rem',
      letterSpacing: '0.12em',
    },
  },
  centered: {
    '::after': {
      content: '""',
      width: '32px',
      height: '1px',
      flexShrink: 0,
      backgroundColor: colors.leaf.main,
    },
  },
  light: {
    color: colors.sun.main,
  },
});

export default function Eyebrow({ tone = 'default', centered = false, as = 'p', className, children, ...rest }) {
  const styles = useStyles();
  return (
    <Text as={as} {...rest} className={mergeClasses(styles.base, centered && styles.centered, tone === 'light' && styles.light, className)}>
      {children}
    </Text>
  );
}
