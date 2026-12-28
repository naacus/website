import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Container, CtaBand, PageHero, Section, SectionHeading } from '../components/ui';
import { useAnalytics } from '../hooks/useAnalytics';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';

// Icon tile tints, cycled across "What we do" (blue, sun, leaf).
const TINTS = [
  { bg: 'var(--surface-mist)', fg: 'var(--blue-700)' },
  { bg: 'var(--sun-50)', fg: '#6B6D00' },
  { bg: 'var(--leaf-50)', fg: 'var(--leaf-700)' },
];
const asList = (value) => (Array.isArray(value) ? value : []);

// Mock order: faith formation, leadership, culture, evangelization, advocacy, service.
const ICONS = [
  'M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4zM20 5h-6M20 5v13h-6', // book
  'M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z', // star
  'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', // music
  'M12 3v18M5 9h14', // cross
  'M3 11v2a2 2 0 0 0 2 2h2l5 4V5L7 9H5a2 2 0 0 0-2 2zM16 8a5 5 0 0 1 0 8', // voice
  'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z', // heart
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
  // App.css clips every section; a sticky child needs its section to stay unclipped.
  stickySection: { overflow: 'visible' },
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
    ...shorthands.gap('20px', '28px'),
    '@media (max-width: 900px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  },
  serveItem: {
    paddingTop: '16px',
    fontSize: '18px',
    fontWeight: 600,
    color: 'var(--blue-950)',
  },
  serveTitle: {
    display: 'block',
    fontSize: '18px',
    fontWeight: 600,
    color: 'var(--blue-950)',
  },
  serveText: {
    display: 'block',
    marginTop: '6px',
    fontSize: '15.5px',
    fontWeight: 400,
    lineHeight: 1.55,
    color: 'var(--ink-muted)',
  },
});

const ROMAN = ['I.', 'II.', 'III.'];

export default function AboutPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { trackPageViewEvent } = useAnalytics();
  const work = asList(t('about.work', { returnObjects: true }));
  const serveList = asList(t('about.serve', { returnObjects: true }));

  useEffect(() => {
    trackPageViewEvent('AboutPage');
  }, [trackPageViewEvent]);


  return (
    <>
      <PageHero
        eyebrow={t('about.title')}
        crumb={t('header.nav.about')}
        title={t('about.heroTitle')}
        lede={t('about.heroLede')}
        photo={NAACUS_2025_PHOTOS.leadersSisters.src}
        photoAlt={t(NAACUS_2025_PHOTOS.leadersSisters.altKey)}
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
        <Section tone="paper" aria-labelledby="about-work" className={styles.stickySection}>
          <Container>
            <div className={styles.split}>
              <SectionHeading
                id="about-work"
                eyebrow={t('whatWeDo.title')}
                title={t('about.workTitle')}
                subtitle={t('about.workSubtitle')}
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
              subtitle={t('about.serveSubtitle')}
            />
            <ul className={styles.serveGrid}>
              {serveList.map((group, index) => (
                <li
                  key={group.title}
                  className={styles.serveItem}
                  style={{ borderTop: `3px solid ${RULES[index % RULES.length]}` }}
                >
                  <span className={styles.serveTitle}>{group.title}</span>
                  <span className={styles.serveText}>{group.text}</span>
                </li>
              ))}
            </ul>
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

