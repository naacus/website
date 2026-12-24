import React from 'react';
import { 
  makeStyles,
  shorthands,
  tokens
} from '@fluentui/react-components';

const useStyles = makeStyles({
  page: {
    // Offset for the fixed 76px (64px mobile) header, the optional announcement bar, plus breathing room.
    ...shorthands.padding('0', '32px', '96px'),
    paddingTop: 'calc(124px + var(--announcement-height, 0px))',
    backgroundColor: tokens.colorNeutralBackground1,
    '@media (max-width: 768px)': {
      ...shorthands.padding('0', '20px', '64px'),
      paddingTop: 'calc(96px + var(--announcement-height, 0px))',
    },
  },
  container: {
    maxWidth: '1200px',
    margin: '0 auto',
  },
});

export default function PageWrapper({ children }) {
  const styles = useStyles();
  return (
    <div className={`${styles.page} page-content`}>
      <div className={styles.container}>
        {children}
      </div>
    </div>
  );
}
