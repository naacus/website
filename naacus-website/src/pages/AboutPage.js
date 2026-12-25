import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Container, CtaBand, PageHero, Section, SectionHeading } from '../components/ui';
import { dataService } from '../services/dataService';
import { useAnalytics } from '../hooks/useAnalytics';

// Icon tile tints, cycled across "What we do" (blue, sun, leaf).
const TINTS = [
  { bg: 'var(--surface-mist)', fg: 'var(--blue-700)' },
  { bg: 'var(--sun-50)', fg: '#6B6D00' },
  { bg: 'var(--leaf-50)', fg: 'var(--leaf-700)' },
];

const ICONS = [
  'M12 3v18M5 9h14', // cross
  'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', // music
  'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z', // heart
  'M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4zM20 5h-6M20 5v13h-6', // book
  'M3 11v2a2 2 0 0 0 2 2h2l5 4V5L7 9H5a2 2 0 0 0-2 2zM16 8a5 5 0 0 1 0 8', // voice
  'M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z', // star
];

const RULES = ['var(--blue-700)', 'var(--leaf-500)', 'var(--sun-300)', 'var(--blue-950)'];

const useStyles = makeStyles({
  pillars: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('28px'),
    ...shorthands.overflow('hidden'),
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr' },
  },
  pillar: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('14px'),
    ...shorthands.padding('44px', '40px'),
    borderRight: '1px solid var(--line-warm)',
    '@media (max-width: 900px)': {
      borderRight: 'none',
      borderBottom: '1px solid var(--line-warm)',
      ...shorthands.padding('32px', '28px'),
    },
  },
  pillarPaper: { backgroundColor: 'var(--surface-paper)' },
  pillarNavy: {
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    borderRight: 'none',
    '@media (max-width: 900px)': { borderBottom: 'none' },
  },
  numeral: {
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: '15px',
    color: 'var(--leaf-700)',
  },
  numeralLight: { color: 'var(--sun-300)' },
  pillarTitle: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: '30px',
    letterSpacing: '-0.02em',
    color: 'var(--blue-950)',
  },
  pillarTitleLight: { color: '#ffffff' },
  pillarText: {
    ...shorthands.margin('0'),
    fontSize: '17px',
    lineHeight: 1.7,
    color: 'var(--ink-muted)',
  },
  motto: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontStyle: 'italic',
    fontSize: '26px',
    lineHeight: 1.35,
    color: 'var(--sun-300)',
  },
  pillarTextLight: { fontSize: '16px', color: '#C9D4EA' },

  split: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 0.8fr) minmax(0, 1.2fr)',
    ...shorthands.gap('80px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('40px') },
  },
  stickyHead: {
    position: 'sticky',
    top: 'calc(var(--header-height) + 24px)',
    marginBottom: 0,
    '@media (max-width: 960px)': { position: 'static' },
  },
  workList: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    '@media (max-width: 640px)': { gridTemplateColumns: '1fr' },
  },
  workItem: {
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('10px'),
    ...shorthands.padding('28px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    backgroundColor: '#ffffff',
  },
  workIcon: {
    width: '48px',
    height: '48px',
    ...shorthands.borderRadius('14px'),
    display: 'grid',
    placeItems: 'center',
  },
  workTitle: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: '21px',
    lineHeight: 1.25,
    color: 'var(--blue-950)',
  },
  workText: {
    ...shorthands.margin('0'),
    fontSize: '15.5px',
    lineHeight: 1.6,
    color: 'var(--ink-muted)',
  },

  serveGrid: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    ...shorthands.gap('28px', '20px'),
    '@media (max-width: 900px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  },
  serveItem: {
    paddingTop: '16px',
    fontSize: '18px',
    fontWeight: 600,
    color: 'var(--blue-950)',
  },
  serveClosing: {
    ...shorthands.margin('40px', '0', '0'),
    maxWidth: '760px',
    fontSize: '17px',
    lineHeight: 1.7,
    color: 'var(--ink-muted)',
  },

  objectives: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '48px',
    '@media (max-width: 768px)': { gridTemplateColumns: '1fr' },
  },
  objective: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr)',
    ...shorthands.gap('16px'),
    ...shorthands.padding('24px', '0'),
    borderTop: '1px solid var(--line-warm)',
  },
  objectiveNum: {
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: '24px',
    lineHeight: 1.2,
    color: 'var(--leaf-700)',
  },
  objectiveTitle: {
    ...shorthands.margin('0', '0', '6px'),
    fontFamily: 'var(--font-sans)',
    fontSize: '18px',
    fontWeight: 600,
    color: 'var(--blue-950)',
  },
  objectiveText: {
    ...shorthands.margin('0'),
    fontSize: '15.5px',
    lineHeight: 1.6,
    color: 'var(--ink-muted)',
  },
});

const ROMAN = ['I.', 'II.', 'III.'];

export default function AboutPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { trackPageViewEvent } = useAnalytics();
  const [work, setWork] = useState([]);
  const communities = dataService.getCommunitiesServed();
  const objectives = dataService.getObjectives();

  useEffect(() => {
    trackPageViewEvent('AboutPage');
  }, [trackPageViewEvent]);

  useEffect(() => {
    let alive = true;
    dataService.getWhatWeDo()
      .then((data) => { if (alive) setWork(Array.isArray(data) ? data : []); })
      .catch(() => { if (alive) setWork([]); });
    return () => { alive = false; };
  }, []);

  const serveList = Array.isArray(communities) ? communities : [];
  const objectiveList = Array.isArray(objectives) ? objectives : [];

  return (
    <>
      <PageHero
        eyebrow={t('about.title')}
        crumb={t('header.nav.about')}
        title={t('about.heroTitle')}
        lede={t('about.heroLede')}
        photo="/images/hero/0cddcc4.webp"
        photoAlt={t('about.heroPhotoAlt')}
      />

      <Section tone="white" aria-label={t('about.pillarsLabel')}>
        <Container>
          <div className={styles.pillars}>
            <article className={styles.pillar}>
              <span className={styles.numeral} aria-hidden="true">{ROMAN[0]}</span>
              <h2 className={styles.pillarTitle}>{t('about.mission.title')}</h2>
              <p className={styles.pillarText}>{t('about.mission.description')}</p>
            </article>
            <article className={mergeClasses(styles.pillar, styles.pillarPaper)}>
              <span className={styles.numeral} aria-hidden="true">{ROMAN[1]}</span>
              <h2 className={styles.pillarTitle}>{t('about.vision.title')}</h2>
              <p className={styles.pillarText}>{t('about.vision.description')}</p>
            </article>
            <article className={mergeClasses(styles.pillar, styles.pillarNavy)}>
              <span className={mergeClasses(styles.numeral, styles.numeralLight)} aria-hidden="true">{ROMAN[2]}</span>
              <h2 className={mergeClasses(styles.pillarTitle, styles.pillarTitleLight)}>{t('about.motto.title')}</h2>
              <p className={styles.motto}>{t('footer.motto')}</p>
              <p className={mergeClasses(styles.pillarText, styles.pillarTextLight)}>{t('about.motto.description')}</p>
            </article>
          </div>
        </Container>
      </Section>

      {work.length > 0 && (
        <Section tone="paper" aria-labelledby="about-work">
          <Container>
            <div className={styles.split}>
              <SectionHeading
                id="about-work"
                eyebrow={t('whatWeDo.title')}
                title={t('about.workTitle')}
                subtitle={t('whatWeDo.subtitle')}
                className={styles.stickyHead}
              />
              <ol className={styles.workList}>
                {work.map((item, index) => {
                  const tint = TINTS[index % TINTS.length];
                  return (
                    <li key={item.title}>
                      <div className={styles.workItem}>
                        <span className={styles.workIcon} style={{ backgroundColor: tint.bg, color: tint.fg }} aria-hidden="true">
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d={ICONS[index % ICONS.length]} />
                          </svg>
                        </span>
                        <h3 className={styles.workTitle}>{item.title}</h3>
                        <p className={styles.workText}>{item.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Container>
        </Section>
      )}

      {serveList.length > 0 && (
        <Section tone="white" aria-labelledby="about-serve">
          <Container>
            <SectionHeading
              id="about-serve"
              eyebrow={t('whoWeServe.title')}
              title={t('about.serveTitle')}
              subtitle={t('whoWeServe.subtitle')}
            />
            <ul className={styles.serveGrid}>
              {serveList.map((community, index) => (
                <li
                  key={community.text}
                  className={styles.serveItem}
                  style={{ borderTop: `3px solid ${RULES[index % RULES.length]}` }}
                >
                  {community.text}
                </li>
              ))}
            </ul>
            <p className={styles.serveClosing}>{t('whoWeServe.closingText')}</p>
          </Container>
        </Section>
      )}

      {objectiveList.length > 0 && (
        <Section tone="white" aria-labelledby="about-objectives">
          <Container>
            <SectionHeading
              id="about-objectives"
              eyebrow={t('about.objectivesEyebrow')}
              title={t('objectives.title')}
              subtitle={t('objectives.subtitle')}
            />
            <ol className={styles.objectives}>
              {objectiveList.map((objective, index) => (
                <li key={objective.title} className={styles.objective}>
                  <span className={styles.objectiveNum} aria-hidden="true">{String(objective.number || index + 1).padStart(2, '0')}</span>
                  <div>
                    <h3 className={styles.objectiveTitle}>{objective.title}</h3>
                    <p className={styles.objectiveText}>{objective.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Container>
        </Section>
      )}

      <CtaBand
        title={t('about.ctaTitle')}
        text={t('about.ctaText')}
        primary={t('header.becomeMember')}
        primaryHref="/membership"
        secondary={t('about.ctaSecondary')}
        secondaryHref="/volunteer"
      />
    </>
  );
}

