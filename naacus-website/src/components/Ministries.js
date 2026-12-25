import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import {
  Megaphone24Regular,
  PersonAccounts24Regular,
  PeopleTeam24Regular,
  Heart24Regular,
  People24Regular,
  HandRight24Regular,
  Book24Regular,
  Money24Regular,
  Video24Regular,
  Mail24Regular,
  News24Regular,
  CalendarLtr24Regular,
  MusicNote224Regular,
  PeopleCommunity24Regular,
} from '@fluentui/react-icons';
import { dataService } from '../services/dataService';
import { useAnalytics } from '../hooks/useAnalytics';
import useOpenCoordinatorRoles, { isRoleOpenInRoster } from '../hooks/useOpenCoordinatorRoles';
import { Container, Section } from './ui';

/** Ministries that serve members at a stage of life; every other entry is a service committee. */
export const PASTORAL_IDS = ['women', 'youth', 'youngAdults', 'men', 'disabilities', 'liturgy'];

export const hasCoordinator = (ministry) =>
  Boolean(ministry?.coordinator) && !/open|to be announced|tba/i.test(ministry.coordinator);

const ICONS = {
  advocacy: <Megaphone24Regular />,
  women: <PersonAccounts24Regular />,
  youth: <PeopleTeam24Regular />,
  youngAdults: <Heart24Regular />,
  men: <People24Regular />,
  disabilities: <HandRight24Regular />,
  outreach: <PeopleCommunity24Regular />,
  resources: <Book24Regular />,
  finance: <Money24Regular />,
  media: <Video24Regular />,
  fundraising: <Mail24Regular />,
  newsletter: <News24Regular />,
  liturgy: <CalendarLtr24Regular />,
  anec: <MusicNote224Regular />,
};

const TINTS = [
  { bg: 'var(--surface-mist)', fg: 'var(--blue-700)' },
  { bg: 'var(--leaf-50)', fg: '#3D5E10' },
  { bg: 'var(--sun-50)', fg: '#6B5A00' },
];

const focus = {
  ':focus-visible': {
    outlineStyle: 'solid',
    outlineWidth: '3px',
    outlineColor: 'var(--blue-500)',
    outlineOffset: '3px',
  },
};

const useStyles = makeStyles({
  headRow: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    ...shorthands.gap('24px', '8px'),
    marginBottom: '28px',
  },
  h2: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontSize: '40px',
    lineHeight: 1.1,
    color: 'var(--blue-950)',
    '@media (max-width: 768px)': { fontSize: '32px' },
  },
  aside: {
    fontSize: '15px',
    color: 'var(--ink-muted)',
  },
  grid: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    '@media (max-width: 1024px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 640px)': { gridTemplateColumns: '1fr' },
  },
  card: {
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('14px'),
    ...shorthands.padding('30px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    backgroundColor: '#ffffff',
    color: 'inherit',
    textDecorationLine: 'none',
    transitionProperty: 'border-color, box-shadow, transform',
    transitionDuration: '0.2s',
    ':hover': {
      ...shorthands.borderColor('var(--blue-700)'),
      boxShadow: '0 16px 32px -24px rgba(4, 26, 71, 0.45)',
    },
    ...focus,
  },
  cardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shorthands.gap('12px'),
  },
  icon: {
    width: '52px',
    height: '52px',
    flexShrink: 0,
    ...shorthands.borderRadius('16px'),
    display: 'grid',
    placeItems: 'center',
  },
  state: {
    fontSize: '12.5px',
    fontWeight: 600,
    ...shorthands.padding('5px', '10px'),
    ...shorthands.borderRadius('999px'),
    whiteSpace: 'nowrap',
  },
  stateLed: { backgroundColor: 'var(--leaf-50)', color: '#3D5E10' },
  stateOpen: { backgroundColor: '#FFF3DC', color: '#7A4B00' },
  cardTitle: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: '24px',
    lineHeight: 1.2,
    color: 'var(--blue-950)',
  },
  cardText: {
    ...shorthands.margin('0'),
    flex: 1,
    fontSize: '15.5px',
    lineHeight: 1.6,
    color: 'var(--ink-muted)',
  },
  cardLink: {
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--blue-700)',
  },
  committees: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.overflow('hidden'),
    backgroundColor: 'var(--surface-paper)',
    '@media (max-width: 1024px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 640px)': { gridTemplateColumns: '1fr' },
  },
  committee: {
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('8px'),
    ...shorthands.padding('26px', '28px'),
    boxShadow: '1px 1px 0 var(--line-warm)',
    color: 'inherit',
    textDecorationLine: 'none',
    ':hover': { backgroundColor: '#ffffff' },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '3px',
      outlineColor: 'var(--blue-500)',
      outlineOffset: '-3px',
    },
  },
  committeeTitle: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-sans)',
    fontSize: '18px',
    fontWeight: 600,
    color: 'var(--blue-950)',
  },
  arrow: { color: 'var(--blue-700)' },
  committeeText: {
    ...shorthands.margin('0'),
    fontSize: '15px',
    lineHeight: 1.55,
    color: 'var(--ink-muted)',
  },
});

function Ministries() {
  const { t } = useTranslation();
  const styles = useStyles();
  const openRoles = useOpenCoordinatorRoles();
  const { trackMinistry } = useAnalytics();
  const [ministries, setMinistries] = useState([]);

  useEffect(() => {
    let alive = true;
    dataService.getMinistries()
      .then((data) => { if (alive) setMinistries(Array.isArray(data) ? data : []); })
      .catch(() => { if (alive) setMinistries([]); });
    return () => { alive = false; };
  }, []);

  const pastoral = ministries.filter((m) => PASTORAL_IDS.includes(m.id));
  const committees = ministries.filter((m) => !PASTORAL_IDS.includes(m.id));

  return (
    <>
      {pastoral.length > 0 && (
        <Section tone="white" spacing="md" aria-labelledby="ministries-pastoral">
          <Container>
            <div className={styles.headRow}>
              <h2 id="ministries-pastoral" className={styles.h2}>{t('ministries.pastoralTitle')}</h2>
              <span className={styles.aside}>{t('ministries.pastoralAside')}</span>
            </div>
            <ul className={styles.grid}>
              {pastoral.map((ministry, index) => {
                const tint = TINTS[index % TINTS.length];
                const led = hasCoordinator(ministry) && !isRoleOpenInRoster(ministry, openRoles);
                return (
                  <li key={ministry.id}>
                    <Link
                      to={`/ministries/${ministry.id}`}
                      className={styles.card}
                      onClick={() => trackMinistry(ministry.title, 'card_click')}
                    >
                      <span className={styles.cardTop}>
                        <span className={styles.icon} style={{ backgroundColor: tint.bg, color: tint.fg }} aria-hidden="true">
                          {ICONS[ministry.iconKey] || <People24Regular />}
                        </span>
                        <span className={mergeClasses(styles.state, led ? styles.stateLed : styles.stateOpen)}>
                          {led ? t('ministries.coordinatorInPlace') : t('ministries.coordinatorOpen')}
                        </span>
                      </span>
                      <h3 className={styles.cardTitle}>{ministry.title}</h3>
                      <p className={styles.cardText}>{ministry.description}</p>
                      <span className={styles.cardLink}>{t('ministries.visit')} <span aria-hidden="true">→</span></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Container>
        </Section>
      )}

      {committees.length > 0 && (
        <Section tone="white" spacing="md" aria-labelledby="ministries-committees">
          <Container>
            <div className={styles.headRow}>
              <h2 id="ministries-committees" className={styles.h2}>{t('ministries.committeesTitle')}</h2>
              <span className={styles.aside}>{t('ministries.committeesAside')}</span>
            </div>
            <ul className={styles.committees}>
              {committees.map((ministry) => (
                <li key={ministry.id}>
                  <Link
                    to={`/ministries/${ministry.id}`}
                    className={styles.committee}
                    onClick={() => trackMinistry(ministry.title, 'card_click')}
                  >
                    <h3 className={styles.committeeTitle}>
                      {ministry.title} <span className={styles.arrow} aria-hidden="true">→</span>
                    </h3>
                    <p className={styles.committeeText}>{ministry.description}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      )}
    </>
  );
}

export default Ministries;
