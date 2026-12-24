import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import {
  People24Regular,
  Calendar24Regular,
  BookOpen24Regular,
  Heart24Regular,
  Globe24Regular,
  Star24Regular,
  ArrowRight20Regular,
} from '@fluentui/react-icons';
import { dataService } from '../services/dataService';
import { useAnalytics } from '../hooks/useAnalytics';
import { colors } from '../config/theme';
import { Button as KitButton, Card as KitCard, Container, IconTile, Section, SectionHeading } from './ui';

// The homepage shows four benefits; the full list and quick links live on /resources and /membership.
const HOME_BENEFITS = ['community', 'events', 'spiritual', 'leadership'];

const useStyles = makeStyles({
  benefitsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    listStyleType: 'none',
    ...shorthands.margin('0', '0', '40px'),
    ...shorthands.padding('0'),
    '@media (max-width: 1024px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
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
  benefitTitle: {
    display: 'block',
    fontSize: '1.2rem',
    fontWeight: 600,
    color: colors.ink.strong,
    ...shorthands.margin('20px', '0', '8px'),
    '@media (max-width: 560px)': { marginTop: '2px', fontSize: '1.05rem' },
  },
  benefitDescription: {
    display: 'block',
    fontSize: '0.95rem',
    lineHeight: 1.6,
    color: colors.ink.muted,
  },
});

const ICONS = {
  community: { icon: <People24Regular />, tone: 'blue' },
  events: { icon: <Calendar24Regular />, tone: 'leaf' },
  resources: { icon: <BookOpen24Regular />, tone: 'blue' },
  spiritual: { icon: <Heart24Regular />, tone: 'sun' },
  network: { icon: <Globe24Regular />, tone: 'leaf' },
  leadership: { icon: <Star24Regular />, tone: 'blue' },
};

function MemberBenefits() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();
  const { trackMembershipCTA } = useAnalytics();
  const [benefitsData, setBenefitsData] = useState([]);

  useEffect(() => {
    const loadBenefits = async () => {
      try {
        setBenefitsData(await dataService.getMemberBenefits());
      } catch (error) {
        console.error('Error loading member benefits:', error);
        setBenefitsData([]);
      }
    };
    loadBenefits();
  }, []);

  // CMS entries may be plain ids or objects ({ id, name, description }).
  const benefits = benefitsData
    .map((benefit) => {
      const key = benefit?.id || benefit;
      return {
        key,
        ...(ICONS[key] || { icon: benefit?.icon, tone: 'blue' }),
        title: t(`memberBenefits.${key}.title`, { defaultValue: benefit?.name || '' }),
        description: t(`memberBenefits.${key}.description`, { defaultValue: benefit?.description || '' }),
      };
    })
    .filter((benefit) => HOME_BENEFITS.includes(benefit.key));

  const openResources = (event) => {
    event.preventDefault();
    trackMembershipCTA('All member resources', 'member_benefits');
    navigate('/resources');
  };

  return (
    <Section id="member-benefits" tone="white" aria-labelledby="member-benefits-title">
      <Container>
        <SectionHeading
          id="member-benefits-title"
          eyebrow={t('memberBenefits.eyebrow')}
          title={t('memberBenefits.title')}
          subtitle={t('memberBenefits.subtitle')}
        />
        <ul className={styles.benefitsGrid}>
          {benefits.map((benefit) => (
            <li key={benefit.key}>
              <KitCard className={styles.card}>
                <IconTile tone={benefit.tone}>{benefit.icon}</IconTile>
                <Text as="h3" className={styles.benefitTitle}>{benefit.title}</Text>
                <Text as="p" className={styles.benefitDescription}>{benefit.description}</Text>
              </KitCard>
            </li>
          ))}
        </ul>
        <KitButton variant="link" href="/resources" iconAfter={<ArrowRight20Regular />} onClick={openResources}>
          {t('memberBenefits.allResources')}
        </KitButton>
      </Container>
    </Section>
  );
}

export default MemberBenefits;
