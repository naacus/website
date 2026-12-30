import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands } from '@fluentui/react-components';
import { ChatRegular } from '@fluentui/react-icons';
import PageWrapper from '../components/PageWrapper';
import { NAACUS_2025_BANDS } from '../data/naacus2025Photos';
import { Button, IconTile, Weave } from '../components/ui';
import { trackPageView, trackFormEvent } from '../services/analyticsService';
import { isModifiedClick } from '../utils/linkClicks';

// The Microsoft Form collects and stores the responses; the page frames it.
const FORM_URL = 'https://forms.office.com/r/kEXvM7iXAq?embed=true';

const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };

const useStyles = makeStyles({
  grid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) 320px',
    ...shorthands.gap('40px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  formCard: {
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('12px'),
    backgroundColor: '#ffffff',
    boxShadow: '0 28px 56px -32px rgba(4,26,71,.3)',
    overflow: 'hidden',
  },
  iframe: { display: 'block', width: '100%', height: '720px', ...shorthands.border('0'), ...shorthands.borderRadius('16px') },
  aside: { display: 'flex', flexDirection: 'column', ...shorthands.gap('20px') },
  navy: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('34px', '28px', '28px'),
  },
  navyWeave: { position: 'absolute', left: 0, right: 0, top: 0 },
  navyTitle: { ...serif, ...shorthands.margin('0', '0', '12px'), fontSize: '24px', lineHeight: 1.2, color: '#ffffff' },
  navyText: { ...shorthands.margin('0'), fontSize: '15px', lineHeight: 1.65, color: 'var(--blue-100)' },
  card: {
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('28px'),
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('10px'),
  },
  cardTitle: { ...serif, ...shorthands.margin('6px', '0', '0'), fontSize: '20px', color: 'var(--blue-950)' },
  cardText: { ...shorthands.margin('0', '0', '6px'), fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-muted)' },
});

function FeedbackPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();

  useEffect(() => {
    trackPageView('Feedback');
    trackFormEvent('feedback_form', 'start');
  }, []);

  return (
    <PageWrapper hero={{ eyebrow: t('header.nav.feedback'), title: t('feedback.title'), lede: t('feedback.subtitle'), backdrop: { ...NAACUS_2025_BANDS.writingForm, compact: false } }}>
      <div className={styles.grid}>
        <div className={styles.formCard}>
          <iframe
            title={t('feedback.formTitle')}
            src={FORM_URL}
            className={styles.iframe}
            allowFullScreen
            onLoad={() => trackFormEvent('feedback_form')}
          />
        </div>
        <aside className={styles.aside}>
          <div className={styles.navy}>
            <div className={styles.navyWeave} aria-hidden="true"><Weave height={10} /></div>
            <h2 className={`kit-label kit-serif ${styles.navyTitle}`}>{t('feedback.nextTitle')}</h2>
            <p className={styles.navyText}>{t('feedback.nextText')}</p>
          </div>
          <div className={styles.card}>
            <IconTile tone="leaf" size="md"><ChatRegular /></IconTile>
            <h2 className={`kit-label kit-serif ${styles.cardTitle}`}>{t('feedback.answerTitle')}</h2>
            <p className={styles.cardText}>{t('feedback.answerText')}</p>
            <Button variant="link" href="/contact" onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); navigate('/contact'); }}>{t('feedback.answerCta')}</Button>
          </div>
        </aside>
      </div>
    </PageWrapper>
  );
}

export default FeedbackPage;
