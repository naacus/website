import React from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';

/** Centered content column. size: 'narrow' (760) | 'default' (1200) | 'wide' (1360) */
const useStyles = makeStyles({
  base: {
    width: '100%',
    ...shorthands.margin('0', 'auto'),
  },
  narrow: { maxWidth: '760px' },
  default: { maxWidth: '1200px' },
  wide: { maxWidth: '1360px' },
});

export default function Container({ size = 'default', className, children, ...rest }) {
  const styles = useStyles();
  return (
    <div className={mergeClasses(styles.base, styles[size], className)} {...rest}>
      {children}
    </div>
  );
}
