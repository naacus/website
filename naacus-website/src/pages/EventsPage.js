import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  makeStyles,
  shorthands,
  tokens,
  Text,
  Card,
  Button,
} from '@fluentui/react-components';
import { Events } from '../components/events/Events';
import { useAnalytics } from '../hooks/useAnalytics';
import PageWrapper from '../components/PageWrapper';
import { Button as UiButton } from '../components/ui';

const useStyles = makeStyles({
  pageTop: {
    maxWidth: '760px',
  },
  title: {
    display: 'block',
    fontSize: '1.95rem',
    fontWeight: '700',
    color: tokens.colorNeutralForeground1,
    marginBottom: '10px',
    '@media (max-width: 768px)': {
      fontSize: '1.5rem',
    },
  },
  subtitle: {
    display: 'block',
    fontSize: '1.03rem',
    color: tokens.colorNeutralForeground2,
    lineHeight: '1.65',
    marginBottom: '18px',
    maxWidth: '860px',
  },
  planningGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('14px'),
    marginBottom: '14px',
    '@media (max-width: 920px)': {
      gridTemplateColumns: '1fr',
    },
  },
  planningCard: {
    ...shorthands.padding('16px', '14px'),
  },
  planningTitle: {
    display: 'block',
    fontWeight: '700',
    color: tokens.colorBrandForeground1,
    marginBottom: '8px',
  },
  planningText: {
    display: 'block',
    fontSize: '0.96rem',
    lineHeight: '1.6',
    color: tokens.colorNeutralForeground2,
  },
  actionRow: {
    display: 'flex',
    ...shorthands.gap('12px'),
    flexWrap: 'wrap',
  },
  pageBottom: {
    display: 'grid',
    ...shorthands.gap('24px'),
  },
  supportCard: {
    ...shorthands.padding('32px'),
    backgroundColor: '#FAFAF3',
  },
  supportTitle: {
    display: 'block',
    fontSize: '1.2rem',
    fontWeight: '700',
    marginBottom: '8px',
    color: tokens.colorNeutralForeground1,
  },
  supportBody: {
    display: 'block',
    color: tokens.colorNeutralForeground2,
    lineHeight: '1.6',
    marginBottom: '14px',
  },
});

function EventsPage() {
  const { t } = useTranslation();
  const { trackPageViewEvent } = useAnalytics();
  const styles = useStyles();
  const navigate = useNavigate();

  useEffect(() => {
    trackPageViewEvent('EventsPage');
  }, [trackPageViewEvent]);
  return (
    <PageWrapper
      hero={{
        eyebrow: t('events.landing.eyebrow'),
        crumb: t('header.nav.events'),
        title: t('events.landing.title'),
        lede: t('events.landing.subtitle'),
        photo: '/images/hero/2074c6e.webp',
        photoAlt: t('volunteer.heroPhotoAlt'),
        children: (
          <>
            <UiButton size="md" href="/membership" onClick={(e) => { e.preventDefault(); navigate('/membership'); }}>{t('events.landing.actions.primary')}</UiButton>
            <UiButton size="md" variant="secondary" href="/contact" onClick={(e) => { e.preventDefault(); navigate('/contact'); }}>{t('events.landing.actions.secondary')}</UiButton>
          </>
        ),
      }}
    >

      <Events />

      <section className={styles.pageBottom} aria-label={t('events.landing.cards.expect.title')}>
        <div className={styles.planningGrid}>
          {['expect', 'registration', 'audience'].map((key) => (
            <Card key={key} className={styles.planningCard}>
              <Text as="h3" className={styles.planningTitle}>{t(`events.landing.cards.${key}.title`)}</Text>
              <Text as="p" className={styles.planningText}>{t(`events.landing.cards.${key}.body`)}</Text>
            </Card>
          ))}
        </div>
        <Card className={styles.supportCard}>
          <Text as="h2" className={styles.supportTitle}>{t('events.support.title')}</Text>
          <Text as="p" className={styles.supportBody}>{t('events.support.body')}</Text>
          <div className={styles.actionRow}>
            <Button appearance="primary" onClick={() => navigate('/volunteer')}>{t('events.support.actions.primary')}</Button>
            <Button appearance="secondary" onClick={() => navigate('/contact')}>{t('events.support.actions.secondary')}</Button>
          </div>
        </Card>
      </section>
    </PageWrapper>
  );
}

export default EventsPage;
