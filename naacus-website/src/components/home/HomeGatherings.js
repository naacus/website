import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import { ArrowRight20Regular } from '@fluentui/react-icons';
import { colors, fonts } from '../../config/theme';
import { gatherings as defaultGatherings } from '../../data/gatherings';
import { useAnalytics } from '../../hooks/useAnalytics';
import { Button, Card, Container, Section, SectionHeading } from '../ui';

const DAY_INDEX = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

const useStyles = makeStyles({
  head: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    ...shorthands.gap('24px'),
    marginBottom: '40px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
    ...shorthands.gap('20px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
  },
  card: {
    height: '100%',
    display: 'grid',
    gridTemplateColumns: '72px minmax(0, 1fr)',
    ...shorthands.gap('18px'),
  },
  badge: {
    alignSelf: 'start',
    textAlign: 'center',
    ...shorthands.borderRadius('14px'),
    backgroundColor: colors.primary.darkest,
    color: '#ffffff',
    ...shorthands.padding('12px', '0'),
  },
  badgeTop: { display: 'block', fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.12em', color: colors.sun.main, textTransform: 'uppercase' },
  badgeMain: { display: 'block', fontFamily: fonts.serif, fontSize: '1.6rem', fontWeight: 600, lineHeight: 1.1, textTransform: 'uppercase' },
  body: { display: 'flex', flexDirection: 'column', ...shorthands.gap('6px') },
  ministry: { fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.12em', color: colors.leaf.text, textTransform: 'uppercase' },
  title: { display: 'block', fontSize: '1.125rem', fontWeight: 600, color: colors.ink.strong, ...shorthands.margin('0') },
  meta: { display: 'block', fontSize: '0.95rem', color: colors.ink.muted },
  join: {
    marginTop: 'auto',
    paddingTop: '8px',
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('6px'),
    color: colors.primary.main,
    fontWeight: 600,
    fontSize: '0.95rem',
    textDecorationLine: 'none',
    ':hover': { textDecorationLine: 'underline' },
  },
});

export default function HomeGatherings({ items = defaultGatherings }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();
  const { trackCTA } = useAnalytics();
  if (!items?.length) return null;
  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  // 2023-01-01 was a Sunday: offset by the weekday index to get a localized name.
  const dayName = (day, style) =>
    new Intl.DateTimeFormat(locale, { weekday: style }).format(new Date(2023, 0, 1 + DAY_INDEX[day]));

  return (
    <Section id="gatherings" tone="ivory" aria-labelledby="gatherings-title">
      <Container>
        <div className={styles.head}>
          <SectionHeading
            id="gatherings-title"
            eyebrow={t('gatherings.eyebrow')}
            title={t('gatherings.title')}
            subtitle={t('gatherings.lead')}
          />
          <Button
            variant="secondary"
            href="/events"
            iconAfter={<ArrowRight20Regular />}
            onClick={(event) => { event.preventDefault(); navigate('/events'); }}
          >
            {t('gatherings.allEvents')}
          </Button>
        </div>
        <ul className={styles.grid}>
          {items.map((item) => {
            const subject = encodeURIComponent(`${t(`gatherings.items.${item.id}`)} – ${t('gatherings.joinSubject')}`);
            const when = [
              item.day ? t('gatherings.every', { day: dayName(item.day, 'long') }) : null,
              item.time || null,
              t(`gatherings.mode.${item.mode}`),
            ].filter(Boolean).join(' · ');
            return (
              <li key={item.id}>
                <Card className={styles.card}>
                  <div className={styles.badge} aria-hidden="true">
                    <span className={styles.badgeTop}>{t(`gatherings.frequency.${item.frequency}`)}</span>
                    <span className={styles.badgeMain}>{item.day ? dayName(item.day, 'short').replace('.', '') : '✝'}</span>
                  </div>
                  <div className={styles.body}>
                    <span className={styles.ministry}>{t(`gatherings.ministry.${item.ministryId}`)}</span>
                    <Text as="h3" className={styles.title}>{t(`gatherings.items.${item.id}`)}</Text>
                    <Text className={styles.meta}>{when}</Text>
                    <a
                      className={styles.join}
                      href={`mailto:${item.contactEmail}?subject=${subject}`}
                      onClick={() => trackCTA('gatherings', 'how_to_join', item.id)}
                    >
                      {t('gatherings.howToJoin')} <ArrowRight20Regular aria-hidden="true" />
                    </a>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}
