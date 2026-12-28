import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands } from '@fluentui/react-components';
import {
  BuildingRegular,
  GlobeRegular,
  HomeHeartRegular,
  HandshakeRegular,
  SparkleRegular,
} from '@fluentui/react-icons';
import { Button, Card, CtaBand, IconTile, PageHero, SectionHeading } from '../components/ui';
import { useAnalytics } from '../hooks/useAnalytics';
import { isModifiedClick } from '../utils/linkClicks';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};

const useStyles = makeStyles({
  areas: { ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  areasInner: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('48px') },
  rows: { display: 'flex', flexDirection: 'column', ...shorthands.gap('20px') },
  row3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
    ...shorthands.gap('20px'),
    alignItems: 'stretch',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  row2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
    ...shorthands.gap('20px'),
    alignItems: 'stretch',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  card: { height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', ...shorthands.gap('12px') },
  cardTitle: { fontFamily: 'var(--font-serif)', fontWeight: 600, ...shorthands.margin('8px', '0', '0'), fontSize: '22px', lineHeight: 1.25, color: 'var(--blue-950)' },
  cardText: { ...shorthands.margin('0'), fontSize: '16px', lineHeight: 1.65, color: 'var(--ink-muted)' },

  progs: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  progsGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: '400px minmax(0,1fr)',
    ...shorthands.gap('72px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  progsSide: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', ...shorthands.gap('24px') },
  list: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
    columnGap: '40px',
    borderTop: '1px solid var(--line-warm)',
    '@media (max-width: 640px)': { gridTemplateColumns: '1fr' },
  },
  item: {
    display: 'flex',
    ...shorthands.gap('14px'),
    alignItems: 'flex-start',
    ...shorthands.padding('18px', '0'),
    borderBottom: '1px solid var(--line-warm)',
    fontSize: '17px',
    fontWeight: 600,
    color: 'var(--ink-strong)',
    '::before': { content: '""', flexShrink: 0, width: '8px', height: '8px', marginTop: '9px', transform: 'rotate(45deg)', backgroundColor: 'var(--leaf-500)' },
  },

  served: { backgroundColor: 'var(--blue-950)', ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  servedInner: { ...wrap, display: 'flex', flexDirection: 'column', alignItems: 'center', ...shorthands.gap('32px') },
  chips: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', ...shorthands.gap('12px'), maxWidth: '860px', listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0') },
  chip: {
    ...shorthands.border('1.5px', 'solid', 'rgba(255,255,255,.35)'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('10px', '20px'),
    fontSize: '16px',
    fontWeight: 500,
    color: '#ffffff',
  },
  ctaWrap: { paddingTop: '96px', '@media (max-width: 768px)': { paddingTop: '64px' } },
});

const AREAS = [
  { key: 'pastoral', tone: 'blue', icon: <BuildingRegular /> },
  { key: 'heritage', tone: 'sun', icon: <GlobeRegular /> },
  { key: 'family', tone: 'leaf', icon: <HomeHeartRegular /> },
  { key: 'evangelization', tone: 'blue', icon: <SparkleRegular /> },
  { key: 'collaboration', tone: 'sun', icon: <HandshakeRegular /> },
];

const asList = (value) => (Array.isArray(value) ? value : []);

function ProgramsActivitiesPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackPageViewEvent } = useAnalytics();

  useEffect(() => {
    trackPageViewEvent('ProgramsActivitiesPage');
  }, [trackPageViewEvent]);

  const programs = asList(t('programs.revamp.list', { returnObjects: true }));
  const groups = asList(t('programs.revamp.groups', { returnObjects: true }));

  const renderCard = (area, variant) => (
    <Card key={area.key} variant={variant} className={styles.card}>
      <IconTile tone={area.tone} size="lg">{area.icon}</IconTile>
      <h3 className={styles.cardTitle}>{t(`programs.revamp.areas.${area.key}.title`)}</h3>
      <p className={styles.cardText}>{t(`programs.revamp.areas.${area.key}.text`)}</p>
    </Card>
  );

  return (
    <>
      <PageHero
        eyebrow={t('programs.revamp.eyebrow')}
        crumb={t('header.nav.programs')}
        title={t('programs.revamp.title')}
        lede={t('programs.revamp.lede')}
        photo={NAACUS_2025_PHOTOS.womensDance.src}
        photoAlt={t(NAACUS_2025_PHOTOS.womensDance.altKey)}
      />

      <section className={styles.areas} aria-labelledby="programs-areas">
        <div className={styles.areasInner}>
          <SectionHeading id="programs-areas" eyebrow={t('programs.revamp.areasEyebrow')} title={t('programs.revamp.areasTitle')} />
          <div className={styles.rows}>
            <div className={styles.row3}>{AREAS.slice(0, 3).map((area) => renderCard(area, 'elevated'))}</div>
            <div className={styles.row2}>{AREAS.slice(3).map((area) => renderCard(area, 'tinted'))}</div>
          </div>
        </div>
      </section>

      <section className={styles.progs} aria-labelledby="programs-list">
        <div className={styles.progsGrid}>
          <div className={styles.progsSide}>
            <SectionHeading id="programs-list" eyebrow={t('programs.revamp.listEyebrow')} title={t('programs.revamp.listTitle')} subtitle={t('programs.revamp.listLead')} />
            <Button variant="secondary" href="/events" onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); navigate('/events'); }}>{t('programs.revamp.seeEvents')}</Button>
          </div>
          <ul className={styles.list}>
            {programs.map((program) => <li key={program} className={styles.item}>{program}</li>)}
          </ul>
        </div>
      </section>

      <section className={styles.served} aria-labelledby="programs-served">
        <div className={styles.servedInner}>
          <SectionHeading id="programs-served" eyebrow={t('programs.revamp.servedEyebrow')} title={t('programs.revamp.servedTitle')} align="center" tone="light" />
          <ul className={styles.chips}>
            {groups.map((group) => <li key={group} className={styles.chip}>{group}</li>)}
          </ul>
        </div>
      </section>

      <div className={styles.ctaWrap}>
        <CtaBand
          title={t('programs.ctaBandTitle')}
          text={t('programs.ctaBandText')}
          primary={t('programs.ctaBandPrimary')}
          primaryHref="/fellowship-ministries"
          secondary={t('about.ctaSecondary')}
          secondaryHref="/volunteer"
        />
      </div>
    </>
  );
}

export default ProgramsActivitiesPage;
