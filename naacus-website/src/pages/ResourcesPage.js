import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, CtaBand, Eyebrow, PageHero } from '../components/ui';
import { getPublishedNewsletters } from '../data/newslettersData';
import { faqData } from '../data/faqData';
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
const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };
const COVER = ['#0047b9', '#96c94a', '#fff687', '#041a47'];

const useStyles = makeStyles({
  areas: { ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('56px', '0') } },
  areaGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
    ...shorthands.gap('24px'),
    listStyleType: 'none',
    marginTop: 0,
    marginBottom: 0,
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  area: {
    height: '100%',
    boxSizing: 'border-box',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('32px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('14px'),
    backgroundColor: '#ffffff',
  },
  icon: { width: '52px', height: '52px', ...shorthands.borderRadius('16px'), display: 'grid', placeItems: 'center' },
  areaTitle: { ...serif, ...shorthands.margin('6px', '0', '0'), fontSize: '26px', color: 'var(--blue-950)' },
  areaText: { ...shorthands.margin('0'), fontSize: '16px', lineHeight: 1.6, color: 'var(--ink-muted)' },
  links: { listStyleType: 'none', ...shorthands.margin('auto', '0', '0'), ...shorthands.padding('8px', '0', '0'), borderTop: '1px solid var(--line-warm)' },
  link: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    ...shorthands.padding('12px', '0'),
    minHeight: '44px',
    boxSizing: 'border-box',
    borderBottom: '1px solid var(--line-warm)',
    color: 'var(--blue-700)',
    fontWeight: 600,
    textDecoration: 'none',
    ':hover': { color: 'var(--blue-950)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  linkLast: { borderBottom: 'none' },

  news: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('56px', '0') } },
  newsInner: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('32px') },
  newsHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', ...shorthands.gap('24px'), flexWrap: 'wrap' },
  stack: { display: 'flex', flexDirection: 'column', ...shorthands.gap('12px') },
  h2: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2rem, 3.6vw, 2.75rem)', lineHeight: 1.08, color: 'var(--blue-950)' },
  issues: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
    ...shorthands.gap('20px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 960px)': { gridTemplateColumns: 'repeat(2,minmax(0,1fr))' },
  },
  issue: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('12px'),
    textDecoration: 'none',
    color: 'inherit',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '4px', ...shorthands.borderRadius('18px') },
  },
  cover: {
    position: 'relative',
    aspectRatio: '3 / 4',
    ...shorthands.borderRadius('18px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    backgroundColor: '#ffffff',
    ...shorthands.padding('22px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('8px'),
    overflow: 'hidden',
    boxShadow: '0 18px 36px -28px rgba(4,26,71,.45)',
  },
  coverBar: { height: '8px', width: '48px', ...shorthands.borderRadius('999px') },
  coverTitle: { ...serif, fontSize: '22px', color: 'var(--blue-950)' },
  coverDate: { fontSize: '14px', color: 'var(--ink-muted)' },
  coverFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%', opacity: 0.18 },
  issueMeta: { display: 'flex', justifyContent: 'space-between', fontSize: '15px', color: 'var(--blue-950)' },
  issueRead: { color: 'var(--blue-700)', fontWeight: 600 },
  newsNote: { ...shorthands.margin('0'), fontSize: '17px', lineHeight: 1.7, color: 'var(--ink-muted)', maxWidth: '720px' },

  faq: { ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  faqGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,.8fr) minmax(0,1.2fr)',
    ...shorthands.gap('64px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  faqSide: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), alignItems: 'flex-start' },
  search: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('10px'),
    width: '100%',
    boxSizing: 'border-box',
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('0', '18px'),
    minHeight: '52px',
    backgroundColor: '#ffffff',
    color: 'var(--ink-muted)',
    ':focus-within': { outline: '3px solid var(--blue-500)', outlineOffset: '1px' },
    '& input': {
      fontFamily: 'inherit',
      fontSize: '16px',
      ...shorthands.border('0'),
      outlineStyle: 'none',
      flexGrow: 1,
      minWidth: 0,
      backgroundColor: 'transparent',
      color: 'var(--ink-strong)',
    },
  },
  textLink: { fontWeight: 600, color: 'var(--blue-700)', textDecoration: 'none', ...shorthands.padding('10px', '0'), ':hover': { textDecoration: 'underline' } },
  faqList: { display: 'flex', flexDirection: 'column', borderTop: '1px solid var(--line-warm)' },
  details: {
    borderBottom: '1px solid var(--line-warm)',
    '& summary': {
      ...serif,
      cursor: 'pointer',
      listStyleType: 'none',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      ...shorthands.gap('16px'),
      ...shorthands.padding('22px', '0'),
      fontSize: '20px',
      color: 'var(--blue-950)',
    },
    '& summary::-webkit-details-marker': { display: 'none' },
    '& summary::after': { content: '"+"', fontFamily: 'var(--font-sans)', fontSize: '24px', fontWeight: 400, color: 'var(--blue-700)' },
    '&[open] summary::after': { content: '"−"' },
    '& summary:focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
    '& p': { ...shorthands.margin('0', '0', '22px'), fontSize: '16px', lineHeight: 1.7, color: 'var(--ink-muted)', maxWidth: '680px' },
  },
  none: { ...shorthands.padding('22px', '0'), ...shorthands.margin('0'), color: 'var(--ink-muted)' },
});

const AREA_ICONS = {
  formation: { d: 'M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4zM20 5h-6M20 5v13h-6', bg: '#eaf1fc', fg: '#0047b9' },
  contacts: { d: 'M4 6h16v12H4zM4 7l8 6 8-6', bg: '#f2f7e8', fg: '#3d5e10' },
  help: { d: 'M12 3l8 3v6c0 4.4-3.4 8.3-8 9-4.6-.7-8-4.6-8-9V6z', bg: '#fffbd1', fg: '#6b5a00' },
};

// Every link points to a real page, inbox or service already used on the site.
const AREAS = [
  {
    key: 'formation',
    links: [
      { key: 'prayers', href: '/prayer-library' },
      { key: 'readings', href: 'https://bible.usccb.org/daily-bible-reading' },
      { key: 'documents', href: '/contact' },
    ],
  },
  {
    key: 'contacts',
    links: [
      { key: 'women', href: '/ministries/women' },
      { key: 'youth', href: '/ministries/youth' },
      { key: 'coordinators', href: '/leadership' },
    ],
  },
  {
    key: 'help',
    links: [
      { key: 'crisis', href: 'https://988lifeline.org' },
      { key: 'support', href: '/contact' },
      { key: 'advisers', href: '/leadership' },
    ],
  },
];
// The questions the mockup previews, matched by text so ids can change.
const FAQ_PREVIEW = ['What is NAACUS?', 'How can I become a member?', 'Is there a membership fee?', 'When is the next NAACUS conference?', 'How can I get involved with NAACUS?', 'Does NAACUS support multiple languages?'];

const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);

function ResourcesPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackPageViewEvent, trackCTA } = useAnalytics();
  const [query, setQuery] = useState('');

  useEffect(() => {
    trackPageViewEvent('ResourcesPage');
  }, [trackPageViewEvent]);

  const go = (href) => (event) => {
    if (/^https?:|^mailto:|^tel:/.test(href)) {
      trackCTA('resources', 'external_link', href);
      return;
    }
    if (isModifiedClick(event)) return;
    event.preventDefault();
    navigate(href);
  };

  const issues = getPublishedNewsletters().slice(0, 4);
  const preview = useMemo(() => {
    const picked = FAQ_PREVIEW.map((question) => faqData.find((faq) => faq.question === question)).filter(Boolean);
    const base = picked.length ? picked : faqData.slice(0, 6);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return faqData.filter((faq) => `${faq.question} ${faq.answer}`.toLowerCase().includes(q)).slice(0, 8);
  }, [query]);

  return (
    <>
      <PageHero
        eyebrow={t('header.nav.resources')}
        crumb={t('header.nav.resources')}
        title={t('resourcesPage.heroTitle')}
        lede={t('resourcesPage.heroLede')}
        photo={NAACUS_2025_PHOTOS.sistersAssembly.src}
        photoAlt={t(NAACUS_2025_PHOTOS.sistersAssembly.altKey)}
      />
      <section className={styles.areas} aria-label={t('resourcesPage.areasLabel')}>
        <ul className={styles.areaGrid}>
          {AREAS.map((area) => {
            const icon = AREA_ICONS[area.key];
            return (
              <li key={area.key}>
                <article className={styles.area} aria-labelledby={`resources-${area.key}`}>
                  <span className={styles.icon} style={{ backgroundColor: icon.bg, color: icon.fg }} aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={icon.d} /></svg>
                  </span>
                  <h2 id={`resources-${area.key}`} className={styles.areaTitle}>{t(`resourcesPage.areas.${area.key}.title`)}</h2>
                  <p className={styles.areaText}>{t(`resourcesPage.areas.${area.key}.text`)}</p>
                  <ul className={styles.links}>
                    {area.links.map((link, index) => {
                      const external = /^https?:/.test(link.href);
                      return (
                        <li key={link.key}>
                          <a
                            className={mergeClasses(styles.link, index === area.links.length - 1 && styles.linkLast)}
                            href={link.href}
                            onClick={go(link.href)}
                            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          >
                            {t(`resourcesPage.areas.${area.key}.links.${link.key}`)}
                            <span aria-hidden="true">{external ? '↗' : '→'}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={styles.news} aria-labelledby="resources-newsletters">
          <div className={styles.newsInner}>
            <div className={styles.newsHead}>
              <div className={styles.stack}>
                <Eyebrow as="span">{t('header.nav.newsletters')}</Eyebrow>
                <h2 id="resources-newsletters" className={styles.h2}>{t('newsletters.heroTitle')}</h2>
              </div>
              {issues.length > 0 ? (
                <Button size="lg" href="/newsletters" onClick={go('/newsletters')}>{t('resourcesPage.allIssues')}</Button>
              ) : (
                <Button size="lg" href="/newsletters#subscribe" onClick={go('/newsletters#subscribe')}>{t('resourcesPage.subscribe')}</Button>
              )}
            </div>
            {issues.length > 0 ? (
            <ul className={styles.issues}>
              {issues.map((issue, index) => (
                <li key={issue.id}>
                  <a className={styles.issue} href={issue.url} target="_blank" rel="noopener noreferrer" aria-label={`${t('resourcesPage.read')}: ${issue.title}`}>
                    <span className={styles.cover} aria-hidden="true">
                      <span className={styles.coverBar} style={{ backgroundColor: COVER[index % COVER.length] }} />
                      <b className={styles.coverTitle}>NAACUS News</b>
                      <span className={styles.coverDate}>{issue.date}</span>
                      <span className={styles.coverFoot} style={{ backgroundColor: COVER[index % COVER.length] }} />
                    </span>
                    <span className={styles.issueMeta}>
                      <b>{issue.date}</b>
                      <span className={styles.issueRead}>{t('resourcesPage.read')}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            ) : (
              <p className={styles.newsNote}>{t('resourcesPage.newsNote')}</p>
            )}
          </div>
        </section>

      <section className={styles.faq} aria-labelledby="resources-faq">
        <div className={styles.faqGrid}>
          <div className={styles.faqSide}>
            <Eyebrow as="span">{t('resourcesPage.faqEyebrow')}</Eyebrow>
            <h2 id="resources-faq" className={styles.h2}>{t('resourcesPage.faqTitle')}</h2>
            <label className={styles.search}>
              <SearchIcon />
              <span className="visually-hidden">{t('resourcesPage.faqSearchLabel')}</span>
              <input type="search" placeholder={t('resourcesPage.faqSearchPlaceholder')} value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <a className={styles.textLink} href="/faq" onClick={go('/faq')}>{t('resourcesPage.allQuestions')} →</a>
          </div>
          <div className={styles.faqList} aria-live="polite">
            {preview.map((faq, index) => (
              <details key={faq.id} className={styles.details} open={index === 0 && !query}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
            {preview.length === 0 && <p className={styles.none}>{t('resourcesPage.noMatch')}</p>}
          </div>
        </div>
      </section>
      <CtaBand
        title={t('resourcesPage.ctaTitle')}
        text={t('resourcesPage.ctaText')}
        primary={t('header.becomeMember')}
        primaryHref="/membership"
        secondary={t('resourcesPage.ctaSecondary')}
        secondaryHref="/volunteer"
      />
    </>
  );
}

export default ResourcesPage;
