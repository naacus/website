import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import {
  Heart24Regular,
  People24Regular,
  Calendar24Regular,
  Star24Regular,
  HandRight24Regular,
  Globe24Regular,
  ArrowRight20Regular,
} from '@fluentui/react-icons';
import { useAnalytics } from '../hooks/useAnalytics';
import { colors } from '../config/theme';
import { Button as KitButton, Card as KitCard, Container, IconTile, Section, SectionHeading } from './ui';

// Homepage benefits approved by NAACUS leadership ("Why become a member?").
// Copy lives in memberBenefits.home.<key> (EN/FR locale files).
const BENEFITS = [
  { key: 'faith', icon: <Heart24Regular />, tone: 'sun' },
  { key: 'connect', icon: <People24Regular />, tone: 'blue' },
  { key: 'events', icon: <Calendar24Regular />, tone: 'leaf' },
  { key: 'leadership', icon: <Star24Regular />, tone: 'blue' },
  { key: 'serve', icon: <HandRight24Regular />, tone: 'leaf' },
  { key: 'heritage', icon: <Globe24Regular />, tone: 'sun' },
];

// Qualitative indicators (leadership asked not to publish unverified numbers).
const INDICATORS = ['network', 'membership', 'events', 'ministries'];

const ROW_ON_PHONE = {
  '@media (max-width: 560px)': {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: '16px',
    alignItems: 'start',
    ...shorthands.padding('20px'),
    '& > *': { gridColumn: '2' },
    '& > *:first-child': { gridColumn: '1', gridRow: '1 / span 3', marginBottom: '0' },
  },
};

const useStyles = makeStyles({
  benefitsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    listStyleType: 'none',
    ...shorthands.margin('0', '0', '40px'),
    ...shorthands.padding('0'),
    '@media (min-width: 561px) and (max-width: 1024px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  card: {
    height: '100%',
    ...ROW_ON_PHONE,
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
  indicators: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    listStyleType: 'none',
    ...shorthands.margin('0', '0', '40px'),
    ...shorthands.padding('28px', '0', '0'),
    ...shorthands.borderTop('1px', 'solid', colors.surface.line),
    '@media (min-width: 561px) and (max-width: 1024px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr', ...shorthands.gap('14px') },
  },
  indicator: {
    display: 'grid',
    gridTemplateColumns: '10px minmax(0, 1fr)',
    alignItems: 'baseline',
    ...shorthands.gap('12px'),
    fontWeight: 600,
    color: colors.ink.body,
    lineHeight: 1.45,
  },
  mark: {
    width: '10px',
    height: '10px',
    ...shorthands.borderRadius('2px'),
    backgroundColor: colors.leaf.main,
    transform: 'rotate(45deg)',
  },
});

function MemberBenefits() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();
  const { trackMembershipCTA } = useAnalytics();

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
          {BENEFITS.map((benefit) => (
            <li key={benefit.key}>
              <KitCard className={styles.card}>
                <IconTile tone={benefit.tone}>{benefit.icon}</IconTile>
                <Text as="h3" className={styles.benefitTitle}>{t(`memberBenefits.home.${benefit.key}.title`)}</Text>
                <Text as="p" className={styles.benefitDescription}>{t(`memberBenefits.home.${benefit.key}.description`)}</Text>
              </KitCard>
            </li>
          ))}
        </ul>
        <ul className={styles.indicators} aria-label={t('memberBenefits.eyebrow')}>
          {INDICATORS.map((key) => (
            <li key={key} className={styles.indicator}>
              <span className={styles.mark} aria-hidden="true" />
              <span>{t(`memberBenefits.indicators.${key}`)}</span>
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
