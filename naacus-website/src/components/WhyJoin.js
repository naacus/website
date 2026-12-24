import React from 'react';
import { Text, makeStyles, shorthands } from '@fluentui/react-components';
import { ArrowRight20Regular } from '@fluentui/react-icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { handleNavigation } from '../services/navigationService';
import { Button, Container, Section, SectionHeading } from './ui';
import { colors } from '../config/theme';

const useStyles = makeStyles({
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    ...shorthands.gap('32px'),
    marginBottom: '64px',
    '@media (max-width: 768px)': {
      marginBottom: '40px',
    },
  },
  heading: {
    marginBottom: '0',
  },
  outcomes: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    listStyleType: 'none',
    ...shorthands.padding('0'),
    ...shorthands.margin('0'),
    ...shorthands.borderTop('1px', 'solid', 'rgba(255, 255, 255, 0.16)'),
    '@media (min-width: 521px) and (max-width: 960px)': {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
    '@media (max-width: 520px)': {
      gridTemplateColumns: '1fr',
    },
  },
  outcome: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('14px'),
    ...shorthands.padding('28px', '24px', '8px', '0'),
    '@media (max-width: 520px)': {
      flexDirection: 'row',
      alignItems: 'baseline',
      ...shorthands.padding('20px', '0'),
      ...shorthands.borderBottom('1px', 'solid', 'rgba(255, 255, 255, 0.12)'),
    },
  },
  number: {
    fontFamily: "'Source Serif 4 Variable', Georgia, serif",
    fontSize: '0.95rem',
    fontWeight: '600',
    color: colors.leaf.main,
    letterSpacing: '0.06em',
    minWidth: '28px',
  },
  outcomeText: {
    fontFamily: "'Source Serif 4 Variable', Georgia, serif",
    fontSize: '1.45rem',
    fontWeight: '500',
    lineHeight: '1.25',
    color: '#ffffff',
  },
});

const WhyJoin = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();
  const outcomes = ['faith', 'connection', 'heritage', 'leadership', 'service'];

  return (
    <Section id="why-join" tone="navy" aria-labelledby="why-join-title">
      <Container>
        <div className={styles.header}>
          <SectionHeading
            id="why-join-title"
            eyebrow={t('whyJoin.eyebrow')}
            title={t('whyJoin.title')}
            subtitle={t('whyJoin.description')}
            tone="light"
            className={styles.heading}
          />
          <Button variant="sun" iconAfter={<ArrowRight20Regular />} onClick={() => handleNavigation({ path: '/membership', sectionId: null, currentPathname: '/', navigate })}>
            {t('whyJoin.cta')}
          </Button>
        </div>
        <ol className={styles.outcomes}>
          {outcomes.map((outcome, index) => (
            <li key={outcome} className={styles.outcome}>
              <span className={styles.number} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <Text className={styles.outcomeText}>{t(`whyJoin.outcomes.${outcome}`)}</Text>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
};

export default WhyJoin;
