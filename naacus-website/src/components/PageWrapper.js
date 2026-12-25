import React from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { CtaBand, PageHero } from './ui';

const useStyles = makeStyles({
  page: {
    // The header is sticky and in flow, so this is breathing room only.
    ...shorthands.padding('56px', '32px', '96px'),
    backgroundColor: '#ffffff',
    '@media (max-width: 768px)': {
      ...shorthands.padding('40px', '20px', '64px'),
    },
  },
  // Below a page hero the body opens with a compact section gap (bodies often add their own).
  afterHero: {
    paddingTop: 'var(--section-y-md)',
  },
  // Followed by a CtaBand, which brings its own top edge and bottom padding.
  beforeCta: {
    paddingBottom: 'var(--section-y)',
  },
  container: {
    maxWidth: '1200px',
    margin: '0 auto',
  },
});

/**
 * Interior page layout.
 * hero: PageHero props — renders the revamp page hero above the body (the body then omits its own h1)
 * cta:  CtaBand props — renders the closing call to action below the body
 */
export default function PageWrapper({ hero, cta, children }) {
  const styles = useStyles();
  return (
    <>
      {hero ? <PageHero {...hero} /> : null}
      <div className={mergeClasses(styles.page, hero && styles.afterHero, cta && styles.beforeCta, 'page-content')}>
        <div className={styles.container}>
          {children}
        </div>
      </div>
      {cta ? <CtaBand {...cta} /> : null}
    </>
  );
}
