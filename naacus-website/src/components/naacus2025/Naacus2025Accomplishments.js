import React from 'react';
import { useTranslation } from 'react-i18next';
import { 
  makeStyles,
  shorthands,
  tokens,
  Text,
  Card,
  Button
} from '@fluentui/react-components';
import { 
  Calendar24Regular, 
  People24Regular, 
  Location24Regular,
  Clock24Regular,
} from '@fluentui/react-icons';
import { getNaacus2025Events } from '../../data/naacus2025EventsData';
import { getConventionUpdatesMailto } from '../../data/convention2027';
import { CtaBand, PageHero } from '../ui';

const useStyles = makeStyles({
  facts: {
    ...shorthands.margin('0'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('18px'),
    ...shorthands.padding('32px'),
    ...shorthands.borderRadius('24px'),
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    boxShadow: '0 24px 48px -28px rgba(4, 26, 71, 0.35)',
  },
  fact: {
    display: 'flex',
    alignItems: 'flex-start',
    ...shorthands.gap('14px'),
  },
  factIcon: {
    width: '44px',
    height: '44px',
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--surface-mist)',
    color: 'var(--blue-700)',
  },
  factLabel: {
    fontSize: '12.5px',
    fontWeight: 600,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: 'var(--leaf-700)',
  },
  factValue: {
    ...shorthands.margin('2px', '0', '0'),
    fontSize: '16.5px',
    fontWeight: 600,
    lineHeight: 1.4,
    color: 'var(--blue-950)',
  },
  factGoal: {
    ...shorthands.margin('4px', '0', '0'),
    ...shorthands.padding('16px', '0', '0'),
    borderTop: '1px solid var(--line-warm)',
    fontFamily: 'var(--font-serif)',
    fontStyle: 'italic',
    fontSize: '18px',
    lineHeight: 1.45,
    color: 'var(--blue-950)',
  },
  accomplishments: {
    backgroundColor: '#ffffff',
    ...shorthands.padding('var(--section-y-md)', '32px', 'var(--section-y)'),
    '@media (max-width: 768px)': {
      ...shorthands.padding('var(--section-y-md)', '20px', 'var(--section-y)'),
    },
  },
  hero: {
    position: 'relative',
    background: `linear-gradient(135deg, #0d196b 0%, #1428A0 50%, #1e38c4 75%, #2d6b00 100%)`,
    color: tokens.colorNeutralForegroundInverted,
    ...shorthands.padding('20px', '20px'),
    paddingTop: '30px',
    textAlign: 'center',
    marginBottom: '0px',
    overflow: 'hidden',
  },
  heroContent: {
    position: 'relative',
    zIndex: 2,
    maxWidth: '1000px',
    margin: '0 auto',
  },
  badge: {
    display: 'inline-block',
    backgroundColor: '#E8D4C0',
    color: '#1a3a52',
    fontSize: '0.9rem',
    fontWeight: '700',
    ...shorthands.padding('8px', '20px'),
    ...shorthands.borderRadius('30px'),
    marginBottom: '20px',
    letterSpacing: '1px',
    textTransform: 'uppercase',
    boxShadow: '0 4px 15px rgba(232, 212, 192, 0.35)',
  },
  title: {
    fontSize: '3.5rem',
    fontWeight: '700',
    marginBottom: '16px',
    color: tokens.colorNeutralForegroundInverted,
    display: 'block',
    textAlign: 'center',
    lineHeight: '1.2',
    letterSpacing: '-0.02em',
    textShadow: '0 2px 10px rgba(0, 0, 0, 0.3)',
    '@media (max-width: 768px)': {
      fontSize: '1.9rem',
    },
  },
  subtitle: {
    fontSize: '1.5rem',
    marginBottom: '24px',
    fontWeight: '400',
    color: tokens.colorNeutralForegroundInverted,
    display: 'block',
    textAlign: 'center',
    lineHeight: '1.4',
    opacity: 0.95,
    '@media (max-width: 768px)': {
      fontSize: '1.2rem',
    },
  },
  conferenceInfo: {
    maxWidth: '900px',
    margin: '0 auto 40px',
    ...shorthands.padding('30px'),
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    ...shorthands.borderRadius('12px'),
    backdropFilter: 'blur(10px)',
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    ...shorthands.gap('20px'),
    marginTop: '20px',
  },
  infoItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    ...shorthands.gap('8px'),
  },
  infoIcon: {
    fontSize: '1.5rem',
    color: '#E8D4C0',
  },
  infoLabel: {
    fontSize: '0.9rem',
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
  infoValue: {
    fontSize: '1.1rem',
    fontWeight: '600',
    color: tokens.colorNeutralForegroundInverted,
    textAlign: 'center',
  },
  content: {
    maxWidth: '1200px',
    ...shorthands.margin('0', 'auto'),
  },
  sectionTitle: {
    display: 'block',
    ...shorthands.margin('0', '0', '16px'),
    fontFamily: 'var(--font-serif)',
    fontSize: 'clamp(2rem, 3.6vw, 2.5rem)',
    lineHeight: 1.1,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    color: 'var(--blue-950)',
  },
  sectionDescription: {
    display: 'block',
    maxWidth: '760px',
    ...shorthands.margin('0', '0', '40px'),
    fontSize: '1.125rem',
    lineHeight: 1.7,
    color: 'var(--ink-muted)',
  },
  eventsContainer: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    ...shorthands.gap('30px'),
    marginBottom: '40px',
    '@media (max-width: 768px)': {
      gridTemplateColumns: '1fr',
    },
  },
  eventCard: {
    ...shorthands.padding('30px'),
    ...shorthands.transition('all', '0.3s', 'ease'),
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
    ...shorthands.borderRadius('12px'),
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.borderLeft('4px', 'solid', '#E8D4C0'),
    '&:hover': {
      transform: 'translateX(8px)',
      boxShadow: tokens.shadow16,
    },
  },
  eventCardMuted: {
    ...shorthands.padding('16px', '24px'),
    ...shorthands.transition('all', '0.3s', 'ease'),
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.04)',
    ...shorthands.borderRadius('8px'),
    backgroundColor: tokens.colorNeutralBackground3,
    ...shorthands.borderLeft('3px', 'solid', tokens.colorNeutralStroke1),
    '&:hover': {
      transform: 'translateX(4px)',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    },
  },
  eventHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '20px',
    ...shorthands.gap('20px'),
    flexWrap: 'wrap',
  },
  eventTitleSection: {
    flex: '1',
    minWidth: '250px',
  },
  eventDay: {
    fontSize: '0.9rem',
    fontWeight: '700',
    color: '#1a3a52',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    marginBottom: '8px',
    display: 'block',
  },
  eventTitle: {
    fontSize: '1.2rem',
    fontWeight: '600',
    marginBottom: '8px',
    color: tokens.colorNeutralForeground1,
    display: 'block',
    lineHeight: '1.3',
  },
  eventPresenter: {
    fontSize: '1rem',
    color: tokens.colorNeutralForeground2,
    fontStyle: 'italic',
    display: 'block',
  },
  eventMeta: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('8px'),
    alignItems: 'flex-end',
  },
  metaItem: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    fontSize: '0.95rem',
    color: tokens.colorNeutralForeground2,
  },
  metaIcon: {
    fontSize: '1.2rem',
    color: '#1a3a52',
  },
  eventContent: {
    marginTop: '20px',
  },
  eventDescription: {
    fontSize: '1rem',
    lineHeight: '1.6',
    color: tokens.colorNeutralForeground2,
    marginBottom: '20px',
    display: 'block',
  },
  ctaSection: {
    textAlign: 'center',
    marginTop: '40px',
  },
  ctaTitle: {
    fontSize: '1.5rem',
    fontWeight: '600',
    marginBottom: '20px',
    color: tokens.colorNeutralForeground1,
    display: 'block',
    textAlign: 'center',
  },
  ctaDescription: {
    fontSize: '1.2rem',
    marginBottom: '30px',
    color: tokens.colorNeutralForeground2,
    maxWidth: '700px',
    margin: '0 auto 30px',
    lineHeight: '1.6',
    display: 'block',
    textAlign: 'center',
  },
  ctaButton: {
    backgroundColor: '#E8D4C0',
    color: '#1a3a52',
    fontSize: '0.95rem',
    fontWeight: '700',
    ...shorthands.padding('12px', '28px'),
    height: 'auto',
    ...shorthands.borderRadius('30px'),
    boxShadow: '0 4px 20px rgba(232, 212, 192, 0.35)',
    ...shorthands.transition('all', '0.3s', 'ease'),
    '&:hover': {
      backgroundColor: '#F0E0D4',
      transform: 'scale(1.05)',
      boxShadow: '0 6px 25px rgba(232, 212, 192, 0.5)',
    },
  },
  gallerySection: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    ...shorthands.gap('8px', '32px'),
    ...shorthands.padding('32px', '36px'),
    ...shorthands.borderRadius('24px'),
    backgroundColor: 'var(--surface-paper)',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    marginBottom: '40px',
    '@media (max-width: 720px)': { gridTemplateColumns: '1fr' },
  },
  galleryTitle: {
    display: 'block',
    gridColumn: '1',
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontSize: '24px',
    fontWeight: 600,
    color: 'var(--blue-950)',
  },
  galleryDescription: {
    display: 'block',
    gridColumn: '1',
    ...shorthands.margin('0'),
    fontSize: '1rem',
    lineHeight: 1.6,
    color: 'var(--ink-muted)',
  },
  galleryButton: {
    gridColumn: '2',
    gridRow: '1 / span 2',
    backgroundColor: 'var(--blue-700)',
    color: '#ffffff',
    fontWeight: 600,
    fontSize: '0.95rem',
    ...shorthands.padding('12px', '24px'),
    height: '44px',
    ...shorthands.borderRadius('999px'),
    ':hover': { backgroundColor: 'var(--blue-800)', color: '#ffffff' },
    '@media (max-width: 720px)': { gridColumn: '1', gridRow: 'auto', justifySelf: 'start' },
  },
});

function Naacus2025Accomplishments() {
  const { t } = useTranslation();
  const styles = useStyles();

  // Get conference events from data service
  const events = getNaacus2025Events();


  return (
    <>
      <PageHero
        eyebrow={t('naacus2025.heroEyebrow')}
        crumb={t('header.nav.naacus2025')}
        crumbs={[{ label: t('header.nav.events'), to: '/events' }]}
        title={t('naacus2025.subtitle')}
        lede={t('naacus2025.heroLede')}
        aside={
          <dl className={styles.facts}>
            {[
              [<Calendar24Regular key="i" />, t('naacus2025.factDates'), t('naacus2025.dates')],
              [<Location24Regular key="i" />, t('naacus2025.factLocation'), t('naacus2025.location')],
              [<People24Regular key="i" />, t('naacus2025.factHost'), t('naacus2025.host')],
            ].map(([icon, label, value]) => (
              <div key={label} className={styles.fact}>
                <span className={styles.factIcon} aria-hidden="true">{icon}</span>
                <div>
                  <dt className={styles.factLabel}>{label}</dt>
                  <dd className={styles.factValue}>{value}</dd>
                </div>
              </div>
            ))}
            <p className={styles.factGoal}>{t('naacus2025.goal')}</p>
          </dl>
        }
      />

      <div id="naacus2025" className={styles.accomplishments}>
      <div className={styles.content}>
        <Text as="h2" className={styles.sectionTitle}>
          {t('naacus2025.scheduleTitle')}
        </Text>
        
        <Text as="p" className={styles.sectionDescription}>
          {t('naacus2025.scheduleDescription')}
        </Text>

        {/* Photo Gallery Callout */}
        <div className={styles.gallerySection}>
          <Text as="h3" className={styles.galleryTitle}>
            {t('naacus2025.galleryTitle')}
          </Text>
          <Text as="p" className={styles.galleryDescription}>
            {t('naacus2025.galleryDescription')}
          </Text>
          <Button
            as="a"
            href="https://www.sikapalens.com/kwame-frimpong---family--kids-birthday-graduation"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.galleryButton}
          >
            {t('naacus2025.galleryButton')}
          </Button>
        </div>

        <div className={styles.eventsContainer}>
          {events.map((event) => {
            const hasPresenter = Boolean(event.presenter);
            return (
            <Card key={event.id} className={hasPresenter ? styles.eventCard : styles.eventCardMuted}>
              <div className={styles.eventHeader}>
                <div className={styles.eventTitleSection}>
                  <Text className={styles.eventDay}>{event.day}</Text>
                  <Text className={styles.eventTitle}>{event.title}</Text>
                  {hasPresenter && (
                    <Text className={styles.eventPresenter}>{t('naacus2025.presenter')} {event.presenter}</Text>
                  )}
                </div>
                
                <div className={styles.eventMeta}>
                  <div className={styles.metaItem}>
                    <Clock24Regular className={styles.metaIcon} />
                    <span>{event.time}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <Location24Regular className={styles.metaIcon} />
                    <span>{event.location}</span>
                  </div>
                </div>
              </div>

              {/* Summaries, videos and photos appear only once real content is added
                  to naacus2025EventsData (summary / videoUrl / photosUrl); no placeholders. */}
              {event.summary && (
                <div className={styles.eventContent}>
                  <Text className={styles.eventDescription}>
                    <strong>{t('naacus2025.summary')}</strong> {event.summary}
                  </Text>
                </div>
              )}
            </Card>
            );
          })}
        </div>
      </div>
      </div>
      <CtaBand
        ground="ivory"
        title={t('naacus2025.ctaBandTitle')}
        text={t('naacus2025.ctaBandText')}
        primary={t('naacus2025.ctaBandPrimary')}
        primaryHref="/2027"
        secondary={t('naacus2025.ctaBandSecondary')}
        secondaryHref={getConventionUpdatesMailto()}
      />
    </>
  );
}

export default Naacus2025Accomplishments;
