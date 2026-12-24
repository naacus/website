import React from 'react';
import { Text, makeStyles, shorthands } from '@fluentui/react-components';
import { ArrowRight20Regular } from '@fluentui/react-icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { handleNavigation } from '../services/navigationService';
import { colors } from '../config/theme';
import { Button } from './ui';

const useStyles = makeStyles({
  section: {
    backgroundColor: '#ffffff',
    ...shorthands.padding('var(--section-y)', '32px'),
    '@media (max-width: 768px)': {
      ...shorthands.padding('var(--section-y)', '20px'),
    },
  },
  content: {
    maxWidth: '1200px',
    ...shorthands.margin('0', 'auto'),
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 4fr) minmax(0, 7fr)',
    ...shorthands.gap('72px'),
    alignItems: 'start',
    '@media (max-width: 900px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('28px'),
    },
  },
  titleBlock: {
    position: 'relative',
    paddingTop: '28px',
    '::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      left: 0,
      width: '56px',
      height: '3px',
      ...shorthands.borderRadius('2px'),
      backgroundColor: colors.leaf.main,
    },
  },
  title: {
    display: 'block',
    fontSize: 'clamp(2.25rem, 3.6vw, 3rem)',
    lineHeight: '1.08',
    ...shorthands.margin('0'),
    fontWeight: '600',
    letterSpacing: '-0.02em',
  },
  description: {
    display: 'block',
    fontFamily: "'Source Serif 4 Variable', Georgia, serif",
    fontSize: 'clamp(1.35rem, 2.1vw, 1.75rem)',
    fontWeight: '400',
    lineHeight: '1.5',
    color: colors.ink.strong,
    letterSpacing: '-0.005em',
    ...shorthands.margin('0', '0', '36px'),
    paddingTop: '24px',
    '@media (max-width: 900px)': {
      paddingTop: '0',
    },
  },
});

function HomeMission() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();

  return (
    <section id="mission" className={`kit-section kit-tone-white ${styles.section}`} aria-labelledby="mission-title">
      <div className={styles.content}>
        <div className={styles.titleBlock}>
          <Text as="h2" id="mission-title" className={styles.title}>{t('mission.title')}</Text>
        </div>
        <div>
          <Text as="p" className={styles.description}>{t('mission.description')}</Text>
          <Button
            variant="link"
            iconAfter={<ArrowRight20Regular />}
            onClick={() => handleNavigation({ path: '/about', sectionId: null, currentPathname: '/', navigate })}
          >
            {t('mission.cta')}
          </Button>
        </div>
      </div>
    </section>
  );
}

export default HomeMission;
