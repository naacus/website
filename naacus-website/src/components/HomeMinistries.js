import React, { useEffect, useState } from 'react';
import { Text, makeStyles, shorthands } from '@fluentui/react-components';
import {
  Heart24Regular,
  People24Regular,
  PeopleTeam24Regular,
  PersonAccounts24Regular,
  ArrowRight20Regular,
} from '@fluentui/react-icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { dataService } from '../services/dataService';
import { handleNavigation } from '../services/navigationService';
import { colors } from '../config/theme';
import { Button, Card, Container, IconTile, Section, SectionHeading } from './ui';

const featuredMinistryIds = ['women', 'youth', 'youngAdults', 'men'];

const ministryIcons = {
  women: <PersonAccounts24Regular />,
  youth: <PeopleTeam24Regular />,
  youngAdults: <Heart24Regular />,
  men: <People24Regular />,
};

const useStyles = makeStyles({
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    ...shorthands.gap('24px'),
    marginBottom: '56px',
    '@media (max-width: 768px)': {
      marginBottom: '40px',
    },
  },
  heading: {
    marginBottom: '0',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    '@media (max-width: 1024px)': {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
    '@media (max-width: 560px)': {
      gridTemplateColumns: '1fr',
    },
  },
  card: {
    height: '100%',
    '@media (max-width: 560px)': {
      display: 'grid',
      gridTemplateColumns: 'auto minmax(0, 1fr)',
      columnGap: '16px',
      alignItems: 'start',
      ...shorthands.padding('20px'),
      '& > *': { gridColumn: '2' },
      '& > *:first-child': { gridColumn: '1', gridRow: '1 / span 3', marginBottom: '0' },
    },
  },
  icon: {
    marginBottom: '28px',
  },
  cardTitle: {
    display: 'block',
    color: colors.ink.strong,
    fontSize: '1.2rem',
    fontWeight: '600',
    letterSpacing: '-0.01em',
    ...shorthands.margin('0', '0', '10px'),
  },
  description: {
    display: 'block',
    color: colors.ink.muted,
    lineHeight: '1.65',
    flexGrow: 1,
    ...shorthands.margin('0', '0', '28px'),
    '@media (max-width: 560px)': { marginBottom: '12px', fontSize: '0.95rem' },
  },
  cardLink: {
    alignSelf: 'flex-start',
    justifySelf: 'start',
  },
});

const HomeMinistries = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();
  const [ministries, setMinistries] = useState([]);

  useEffect(() => {
    let isMounted = true;

    const loadMinistries = async () => {
      try {
        const data = await dataService.getMinistries();
        if (!isMounted) return;

        const verifiedMinistries = featuredMinistryIds
          .map((id) => data.find((ministry) => ministry.id === id))
          .filter((ministry) => ministry?.title && ministry?.description);
        setMinistries(verifiedMinistries);
      } catch (error) {
        if (isMounted) setMinistries([]);
      }
    };

    loadMinistries();
    return () => {
      isMounted = false;
    };
  }, []);

  const navigateTo = (path) => {
    handleNavigation({ path, sectionId: null, currentPathname: '/', navigate });
  };

  return (
    <Section id="home-ministries" tone="ivory" aria-labelledby="home-ministries-title">
      <Container>
        <div className={styles.header}>
          <SectionHeading
            id="home-ministries-title"
            eyebrow={t('homeMinistries.eyebrow')}
            title={t('homeMinistries.title')}
            subtitle={t('homeMinistries.subtitle')}
            className={styles.heading}
          />
          <Button variant="secondary" iconAfter={<ArrowRight20Regular />} onClick={() => navigateTo('/fellowship-ministries')}>
            {t('homeMinistries.viewAll')}
          </Button>
        </div>
        {ministries.length > 0 && (
          <div className={styles.grid}>
            {ministries.map((ministry, index) => (
              <Card key={ministry.id} interactive className={styles.card}>
                <IconTile tone={index % 2 === 0 ? 'blue' : 'sun'} className={styles.icon}>
                  {ministryIcons[ministry.id]}
                </IconTile>
                <Text as="h3" className={styles.cardTitle}>
                  {t(`homeMinistries.items.${ministry.id}.title`, { defaultValue: ministry.title })}
                </Text>
                <Text as="p" className={styles.description}>
                  {t(`homeMinistries.items.${ministry.id}.description`, { defaultValue: ministry.description })}
                </Text>
                <Button
                  variant="link"
                  className={styles.cardLink}
                  iconAfter={<ArrowRight20Regular />}
                  onClick={() => navigateTo(`/ministries/${ministry.id}`)}
                >
                  {t('homeMinistries.viewDetails')}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </Container>
    </Section>
  );
};

export default HomeMinistries;