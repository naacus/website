import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, Eyebrow, Field, PageHero, SectionHeading, Weave } from '../components/ui';
import { getPublishedNewsletters, NEWSLETTER_SUBSCRIBE_MAILTO } from '../data/newslettersData';
import { useAnalytics } from '../hooks/useAnalytics';

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };
const COVERS = [
  ['var(--blue-950)', 'var(--sun-300)'],
  ['var(--sun-50)', 'var(--blue-950)'],
  ['var(--leaf-50)', 'var(--leaf-700)'],
  ['var(--surface-mist)', 'var(--blue-700)'],
];

const useStyles = makeStyles({
  latest: { ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  latestGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: '420px minmax(0,1fr)',
    ...shorthands.gap('64px'),
    alignItems: 'center',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  cover: {
    height: '360px',
    ...shorthands.borderRadius('24px'),
    backgroundColor: 'var(--blue-950)',
    position: 'relative',
    overflow: 'hidden',
    boxShadow: '0 32px 64px -28px rgba(4,26,71,.5)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    ...shorthands.padding('32px'),
    boxSizing: 'border-box',
    '@media (max-width: 960px)': { height: '280px' },
  },
  coverText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('10px') },
  coverKicker: { fontSize: '12.8px', fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--leaf-400)' },
  coverTitle: { ...serif, fontSize: '44px', lineHeight: 1.05, color: 'var(--sun-300)' },
  coverMotto: { color: 'var(--blue-100)' },
  latestText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('18px'), alignItems: 'flex-start' },
  h2: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2rem, 3.6vw, 2.75rem)', lineHeight: 1.1, color: 'var(--blue-950)' },
  bullets: { ...shorthands.margin('0'), ...shorthands.padding('0'), listStyleType: 'none', display: 'flex', flexDirection: 'column', ...shorthands.gap('12px'), fontSize: '17px', color: 'var(--ink-body)' },
  bullet: {
    display: 'flex',
    ...shorthands.gap('12px'),
    '::before': { content: '""', flexShrink: 0, width: '8px', height: '8px', marginTop: '9px', transform: 'rotate(45deg)', backgroundColor: 'var(--leaf-500)' },
  },
  actions: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('12px'), marginTop: '8px' },

  archive: { ...shorthands.padding('0', '0', '96px') },
  archiveInner: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('32px') },
  archiveHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', ...shorthands.gap('32px'), flexWrap: 'wrap' },
  chips: { display: 'flex', ...shorthands.gap('8px'), flexWrap: 'wrap' },
  chip: {
    fontFamily: 'inherit',
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('0', '16px'),
    minHeight: '44px',
    fontSize: '14.5px',
    fontWeight: 500,
    color: 'var(--ink-body)',
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  chipOn: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.borderColor('var(--blue-950)') },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
    ...shorthands.gap('20px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 1080px)': { gridTemplateColumns: 'repeat(3,minmax(0,1fr))' },
    '@media (max-width: 768px)': { gridTemplateColumns: 'repeat(2,minmax(0,1fr))' },
    '@media (max-width: 480px)': { gridTemplateColumns: '1fr' },
  },
  card: {
    height: '100%',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('20px'),
    overflow: 'hidden',
    backgroundColor: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
  },
  cardTop: { height: '170px', display: 'flex', alignItems: 'flex-end', ...shorthands.padding('18px'), boxSizing: 'border-box' },
  cardMonth: { ...serif, fontSize: '26px', lineHeight: 1.1 },
  cardBody: { ...shorthands.padding('20px', '22px', '22px'), display: 'flex', flexDirection: 'column', ...shorthands.gap('8px'), flexGrow: 1 },
  cardTitle: { ...shorthands.margin('0'), fontSize: '18px', color: 'var(--blue-950)' },
  cardLead: { fontSize: '14px', color: 'var(--ink-muted)', flexGrow: 1 },
  cardLink: { fontWeight: 600, color: 'var(--blue-700)', textDecoration: 'none', ':hover': { textDecoration: 'underline' } },

  soonText: { ...shorthands.margin('0'), fontSize: '17px', lineHeight: 1.7, color: 'var(--ink-muted)', maxWidth: '720px' },

  subscribe: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('72px', '0') },
  subGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) 520px',
    ...shorthands.gap('48px'),
    alignItems: 'end',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('24px') },
  },
  subHead: { display: 'flex', flexDirection: 'column', ...shorthands.gap('10px') },
  subTitle: { ...serif, ...shorthands.margin('0'), fontSize: '36px', color: 'var(--blue-950)' },
  subText: { ...shorthands.margin('0'), color: 'var(--ink-muted)', fontSize: '17px' },
  form: { display: 'flex', ...shorthands.gap('12px'), alignItems: 'flex-end', '@media (max-width: 480px)': { flexDirection: 'column', alignItems: 'stretch' } },
  formField: { flexGrow: 1 },
});

const leadStory = (issue) => issue.articles?.[0]?.title || '';

function NewslettersPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { trackPageViewEvent, trackCTA } = useAnalytics();
  const [year, setYear] = useState('all');
  const [email, setEmail] = useState('');

  useEffect(() => {
    trackPageViewEvent('NewslettersPage');
  }, [trackPageViewEvent]);

  const issues = useMemo(() => getPublishedNewsletters(), []);
  const [latest, ...past] = issues;
  const years = [...new Set(past.map((issue) => issue.year))].sort((a, b) => b - a);
  const shown = year === 'all' ? past : past.filter((issue) => issue.year === year);

  // No list provider yet: the request goes to the NAACUS inbox from the reader's email app.
  const subscribe = (event) => {
    event.preventDefault();
    trackCTA('newsletters', 'subscribe', 'mailto');
    const body = encodeURIComponent(`${t('newslettersPage.subscribeBody')}\n${email}`);
    window.location.href = `${NEWSLETTER_SUBSCRIBE_MAILTO}&body=${body}`;
  };

  return (
    <>
      <PageHero
        eyebrow={t('header.nav.newsletters')}
        crumb={t('header.nav.newsletters')}
        crumbs={[{ label: t('header.nav.resources'), to: '/resources' }]}
        title={t('newsletters.heroTitle')}
        lede={t('newslettersPage.lede')}
        photo="/images/hero/0cddcc4.webp"
        photoAlt={t('hero.photoAlt')}
      />

      {latest ? (
        <>
          <section className={styles.latest} aria-labelledby="newsletters-latest">
            <div className={styles.latestGrid}>
              <div className={styles.cover} aria-hidden="true">
                <Weave height={10} />
                <span className={styles.coverText}>
                  <span className={styles.coverKicker}>{t('newslettersPage.kicker')}</span>
                  <span className={styles.coverTitle}>{latest.date}</span>
                  <span className={styles.coverMotto}>{t('newslettersPage.motto')}</span>
                </span>
              </div>
              <div className={styles.latestText}>
                <Eyebrow as="span">{t('newslettersPage.latest')}</Eyebrow>
                <h2 id="newsletters-latest" className={styles.h2}>{latest.title}</h2>
                {latest.articles?.length > 0 && (
                  <ul className={styles.bullets}>
                    {latest.articles.slice(0, 3).map((article) => <li key={article.id} className={styles.bullet}>{article.title}</li>)}
                  </ul>
                )}
                <div className={styles.actions}>
                  <Button size="lg" href={latest.url} target="_blank" rel="noopener noreferrer">{t('newslettersPage.readOnline')}</Button>
                </div>
              </div>
            </div>
          </section>

          {past.length > 0 && (
            <section className={styles.archive} aria-labelledby="newsletters-archive">
              <div className={styles.archiveInner}>
                <div className={styles.archiveHead}>
                  <SectionHeading id="newsletters-archive" eyebrow={t('newslettersPage.archiveEyebrow')} title={t('newslettersPage.archiveTitle')} />
                  {years.length > 1 && (
                    <div className={styles.chips} role="group" aria-label={t('newslettersPage.yearLabel')}>
                      {['all', ...years].map((y) => (
                        <button key={y} type="button" aria-pressed={year === y} className={mergeClasses(styles.chip, year === y && styles.chipOn)} onClick={() => setYear(y)}>
                          {y === 'all' ? t('newslettersPage.allYears') : y}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <ul className={styles.grid}>
                  {shown.map((issue, index) => {
                    const [bg, fg] = COVERS[index % COVERS.length];
                    return (
                      <li key={issue.id}>
                        <article className={styles.card}>
                          <div className={styles.cardTop} style={{ backgroundColor: bg }} aria-hidden="true">
                            <span className={styles.cardMonth} style={{ color: fg }}>{issue.date}</span>
                          </div>
                          <div className={styles.cardBody}>
                            <h3 className={styles.cardTitle}>{issue.title}</h3>
                            <span className={styles.cardLead}>{leadStory(issue)}</span>
                            <a className={styles.cardLink} href={issue.url} target="_blank" rel="noopener noreferrer">{t('newslettersPage.readIssue')} →</a>
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          )}
        </>
      ) : (
        <section className={styles.latest} aria-labelledby="newsletters-soon">
          <div className={styles.latestGrid}>
            <div className={styles.cover} aria-hidden="true">
              <Weave height={10} />
              <span className={styles.coverText}>
                <span className={styles.coverKicker}>{t('newslettersPage.kicker')}</span>
                <span className={styles.coverTitle}>NAACUS News</span>
                <span className={styles.coverMotto}>{t('newslettersPage.motto')}</span>
              </span>
            </div>
            <div className={styles.latestText}>
              <Eyebrow as="span">{t('newslettersPage.latest')}</Eyebrow>
              <h2 id="newsletters-soon" className={styles.h2}>{t('newslettersPage.soonTitle')}</h2>
              <p className={styles.soonText}>{t('newslettersPage.soonText')}</p>
              <div className={styles.actions}>
                <Button size="lg" href={NEWSLETTER_SUBSCRIBE_MAILTO}>{t('newslettersPage.subscribe')}</Button>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className={styles.subscribe} aria-labelledby="newsletters-subscribe">
        <div className={styles.subGrid}>
          <div className={styles.subHead}>
            <h2 id="newsletters-subscribe" className={styles.subTitle}>{t('newslettersPage.nextIssue')}</h2>
            <p className={styles.subText}>{t('newslettersPage.cadence')}</p>
          </div>
          <form className={styles.form} onSubmit={subscribe} aria-labelledby="newsletters-subscribe">
            <Field className={styles.formField} label={t('newslettersPage.email')} type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit">{t('newslettersPage.subscribe')}</Button>
          </form>
        </div>
      </section>
    </>
  );
}

export default NewslettersPage;
