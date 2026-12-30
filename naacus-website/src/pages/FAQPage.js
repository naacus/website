import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { ChatHelpRegular, PeopleAddRegular } from '@fluentui/react-icons';
import { Button, Card, Eyebrow, Field, IconTile } from '../components/ui';
import { faqData, faqCategories } from '../data/faqData';
import { usePhotoBandStyles, photoBandVars } from '../components/ui/photoBand';
import { NAACUS_2025_BANDS } from '../data/naacus2025Photos';
import { useAnalytics } from '../hooks/useAnalytics';
import { getSearchQueryFromUrl } from '../utils/highlightUtils';
import { isModifiedClick } from '../utils/linkClicks';

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };

const useStyles = makeStyles({
  hero: { backgroundColor: 'var(--surface-paper)', borderBottom: '1px solid var(--line-warm)' },
  heroInner: { ...wrap, paddingTop: '56px', paddingBottom: '56px', display: 'flex', flexDirection: 'column', ...shorthands.gap('16px') },
  crumbs: {
    fontSize: '13px',
    color: 'var(--ink-muted)',
    '& ol': { display: 'flex', listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), ...shorthands.gap('6px') },
    '& li + li::before': { content: '"/"', marginRight: '6px' },
    '& a': { color: 'var(--ink-muted)', textDecoration: 'none' },
  },
  h1: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2.5rem, 5vw, 3.5rem)', lineHeight: 1.05, color: 'var(--blue-950)', maxWidth: '860px' },
  lede: { ...shorthands.margin('0'), fontSize: '19px', lineHeight: 1.65, color: 'var(--ink-muted)', maxWidth: '720px' },
  tools: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), marginTop: '8px', maxWidth: '720px' },
  chips: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('8px') },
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
  // On the header photo the chosen chip is sunburst yellow, like the Leadership page's chosen button.
  chipOnPhoto: { backgroundColor: 'var(--sun-300, #FFF687)', color: 'var(--blue-950)', ...shorthands.borderColor('var(--sun-300, #FFF687)') },

  body: { ...shorthands.padding('72px', '0', '96px'), overflow: 'visible', '@media (max-width: 768px)': { ...shorthands.padding('48px', '0', '64px') } },
  grid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) 360px',
    ...shorthands.gap('64px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('40px') },
  },
  groups: { display: 'flex', flexDirection: 'column', ...shorthands.gap('48px') },
  group: { display: 'flex', flexDirection: 'column' },
  groupTitle: { ...serif, ...shorthands.margin('0', '0', '8px'), fontSize: '28px', color: 'var(--blue-950)' },
  details: {
    borderBottom: '1px solid var(--line-warm)',
    scrollMarginTop: '24px',
    '& summary': {
      listStyleType: 'none',
      cursor: 'pointer',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      ...shorthands.gap('24px'),
      ...shorthands.padding('20px', '4px'),
      fontSize: '18px',
      fontWeight: 600,
      color: 'var(--blue-950)',
    },
    '& summary::-webkit-details-marker': { display: 'none' },
    '& summary:focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
    '& summary::after': {
      content: '"+"',
      flexShrink: 0,
      width: '32px',
      height: '32px',
      ...shorthands.borderRadius('50%'),
      display: 'grid',
      placeItems: 'center',
      backgroundColor: 'var(--surface-mist)',
      color: 'var(--blue-700)',
      fontSize: '20px',
      lineHeight: 1,
    },
    '&[open] summary::after': { content: '"−"', backgroundColor: 'var(--blue-950)', color: 'var(--sun-300)' },
  },
  answer: { ...shorthands.margin('0'), ...shorthands.padding('0', '4px', '22px'), fontSize: '16px', lineHeight: 1.7, color: 'var(--ink-muted)', maxWidth: '720px' },
  mark: { backgroundColor: 'var(--sun-300)', color: 'inherit', ...shorthands.padding('0', '2px'), ...shorthands.borderRadius('3px') },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', ...shorthands.gap('16px'), color: 'var(--ink-muted)', fontSize: '17px' },

  aside: { display: 'flex', flexDirection: 'column', ...shorthands.gap('20px'), position: 'sticky', top: 'calc(var(--header-height) + 24px)', '@media (max-width: 960px)': { position: 'static' } },
  asideCard: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', ...shorthands.gap('12px') },
  asideTitle: { ...serif, ...shorthands.margin('8px', '0', '0'), fontSize: '22px', color: 'var(--blue-950)' },
  asideText: { ...shorthands.margin('0', '0', '8px'), fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-muted)' },
});

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Wraps search matches in <mark> as React nodes: no HTML strings, so a search can never inject markup. */
function Highlight({ text, query, className }) {
  const q = query.trim();
  if (!q) return text;
  const parts = text.split(new RegExp(`(${escapeRegExp(q)})`, 'gi'));
  return parts.map((part, index) =>
    part.toLowerCase() === q.toLowerCase() ? <mark key={index} className={className}>{part}</mark> : <React.Fragment key={index}>{part}</React.Fragment>
  );
}

function FAQPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const band = usePhotoBandStyles();
  const navigate = useNavigate();
  const { trackCTA } = useAnalytics();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const urlSearchQuery = getSearchQueryFromUrl(location);
  const [searchTerm, setSearchTerm] = useState(urlSearchQuery || '');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [openIds, setOpenIds] = useState(() => (searchParams.get('id') ? [searchParams.get('id')] : ['about-1']));

  // Deep links (?id=) open and scroll to their question; a global search (?q=) pre-fills the box.
  useEffect(() => {
    const faqId = searchParams.get('id');
    if (faqId) {
      setOpenIds([faqId]);
      const timer = setTimeout(() => document.getElementById(`faq-${faqId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [searchParams]);

  useEffect(() => {
    if (urlSearchQuery) setSearchTerm(urlSearchQuery);
  }, [urlSearchQuery]);

  const query = searchTerm.trim().toLowerCase();
  const groups = useMemo(() => {
    const matches = faqData.filter((faq) => {
      if (selectedCategory && faq.category !== selectedCategory) return false;
      return !query || faq.question.toLowerCase().includes(query) || faq.answer.toLowerCase().includes(query);
    });
    return Object.values(faqCategories)
      .map((category) => ({ category, items: matches.filter((faq) => faq.category === category) }))
      .filter((group) => group.items.length > 0);
  }, [query, selectedCategory]);

  const categories = Object.values(faqCategories).filter((category) => faqData.some((faq) => faq.category === category));

  const toggle = (faq) => (event) => {
    const open = event.currentTarget.open;
    setOpenIds((prev) => (open ? [...new Set([...prev, faq.id])] : prev.filter((id) => id !== faq.id)));
    if (open) trackCTA('faq', 'faq_opened', faq.question);
  };

  const go = (path) => (event) => {
    if (isModifiedClick(event)) return;
    event.preventDefault();
    navigate(path);
  };

  const categoryLabel = (category) => t(`faq.categories.${category}`, { defaultValue: category });

  return (
    <>
      <section className={mergeClasses(styles.hero, band.band)} style={photoBandVars(NAACUS_2025_BANDS.questionMic)} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <nav className={mergeClasses(styles.crumbs, band.onPhotoLinks)} aria-label={t('header.breadcrumb')}>
            <ol>
              <li><a href="/" onClick={go('/')}>{t('header.nav.home')}</a></li>
              <li aria-current="page">{t('header.nav.faq')}</li>
            </ol>
          </nav>
          <Eyebrow as="span" className={band.onPhotoEyebrow}>{t('header.nav.faq')}</Eyebrow>
          <h1 id="page-title" className={mergeClasses(styles.h1, band.onPhotoTitle)}>{t('faq.title')}</h1>
          <p className={mergeClasses(styles.lede, band.onPhotoLede)}>{t('faq.subtitle')}</p>
          <div className={mergeClasses(styles.tools, band.onPhotoLabels)}>
            <Field
              label={t('faq.revamp.searchLabel')}
              type="search"
              placeholder={t('faq.revamp.searchPlaceholder')}
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
            <div className={mergeClasses(styles.chips, band.onPhotoFocus)} role="group" aria-label={t('faq.filterByCategory')}>
              {[null, ...categories].map((category) => (
                <button
                  key={category || 'all'}
                  type="button"
                  aria-pressed={selectedCategory === category}
                  className={mergeClasses(styles.chip, selectedCategory === category && styles.chipOn, selectedCategory === category && styles.chipOnPhoto)}
                  onClick={() => {
                    setSelectedCategory(category);
                    trackCTA('faq', 'category_filter', category || 'all');
                  }}
                >
                  {category ? categoryLabel(category) : t('faq.revamp.all')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.body} aria-label={t('faq.revamp.questions')}>
        <div className={styles.grid}>
          <div className={styles.groups} aria-live="polite">
            {groups.length > 0 ? (
              groups.map((group) => (
                <section key={group.category} className={styles.group} aria-labelledby={`faq-group-${group.category}`}>
                  <h2 id={`faq-group-${group.category}`} className={styles.groupTitle}>{categoryLabel(group.category)}</h2>
                  {group.items.map((faq) => (
                    <details key={faq.id} id={`faq-${faq.id}`} className={styles.details} open={Boolean(query) || openIds.includes(faq.id)} onToggle={toggle(faq)}>
                      <summary><span><Highlight text={faq.question} query={searchTerm} className={styles.mark} /></span></summary>
                      <p className={styles.answer}><Highlight text={faq.answer} query={searchTerm} className={styles.mark} /></p>
                    </details>
                  ))}
                </section>
              ))
            ) : (
              <div className={styles.empty}>
                <p style={{ margin: 0 }}>{t('faq.noResults')}</p>
                <Button variant="secondary" onClick={() => { setSearchTerm(''); setSelectedCategory(null); }}>{t('faq.clearFilters')}</Button>
              </div>
            )}
          </div>

          <aside className={styles.aside}>
            <Card variant="tinted" className={styles.asideCard}>
              <IconTile tone="blue" size="lg"><ChatHelpRegular /></IconTile>
              <h3 className={styles.asideTitle}>{t('faq.revamp.stillTitle')}</h3>
              <p className={styles.asideText}>{t('faq.revamp.stillText')}</p>
              <Button href="/contact" onClick={go('/contact')} block>{t('faq.revamp.contact')}</Button>
            </Card>
            <Card variant="outline" className={styles.asideCard}>
              <IconTile tone="sun" size="lg"><PeopleAddRegular /></IconTile>
              <h3 className={styles.asideTitle}>{t('faq.revamp.newTitle')}</h3>
              <p className={styles.asideText}>{t('faq.revamp.newText')}</p>
              <Button variant="link" href="/membership" onClick={go('/membership')}>{t('header.becomeMember')}</Button>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}

export default FAQPage;
