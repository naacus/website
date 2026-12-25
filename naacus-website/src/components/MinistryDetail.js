import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands, Text } from '@fluentui/react-components';
import {
  ArrowRight20Regular,
  Mail20Regular,
  CheckmarkCircle20Regular,
} from '@fluentui/react-icons';
import { getMinistryById } from '../data/ministriesData';
import { convention2027, formatConventionDateRange } from '../data/convention2027';
import { dataService } from '../services/dataService';
import { useAnalytics } from '../hooks/useAnalytics';
import { featureFlags } from '../config/featureFlags';
import { colors, fonts } from '../config/theme';
import { highlightText, getSearchQueryFromUrl } from '../utils/highlightUtils';
import PageWrapper from './PageWrapper';
import { Button, Card, Eyebrow } from './ui';

/**
 * Splits a ministry's fullDescription into paragraphs and titled lists.
 * A block whose first line ends with ":" and whose other lines start with "- "
 * becomes a list ("Core Values - Spiritual and Cultural:", "Goals and Objectives:").
 */
export function parseMinistryDescription(text = '', mission = '') {
  const paragraphs = [];
  const lists = [];
  text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .forEach((block) => {
      const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
      const [first, ...rest] = lines;
      const items = rest.filter((line) => line.startsWith('- ')).map((line) => line.slice(2).trim());
      if (first.endsWith(':') && items.length > 0 && items.length === rest.length) {
        lists.push({ title: first.slice(0, -1).trim(), items });
        return;
      }
      // "Mission and Purpose:" repeats the mission shown above; skip the duplicate.
      if (first.endsWith(':') && rest.join(' ').trim() === mission.trim()) return;
      paragraphs.push(first.endsWith(':') ? rest.join(' ') : lines.join(' '));
    });
  return { paragraphs: paragraphs.filter(Boolean), lists };
}

const useStyles = makeStyles({
  layout: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 340px',
    alignItems: 'start',
    ...shorthands.gap('56px'),
    '@media (max-width: 1024px)': { gridTemplateColumns: '1fr', ...shorthands.gap('40px') },
  },
  main: {
    display: 'grid',
    ...shorthands.gap('48px'),
  },
  missionQuote: {
    ...shorthands.margin('0'),
    fontFamily: fonts.serif,
    fontWeight: 400,
    fontSize: 'clamp(1.375rem, 2.4vw, 1.75rem)',
    lineHeight: 1.45,
    color: 'var(--blue-950)',
  },
  h2: {
    display: 'block',
    fontFamily: fonts.serif,
    fontWeight: 600,
    fontSize: '32px',
    lineHeight: 1.15,
    letterSpacing: '-0.02em',
    color: 'var(--blue-950)',
    ...shorthands.margin('0', '0', '18px'),
  },
  listCard: {
    ...shorthands.padding('28px'),
    ...shorthands.borderRadius('22px'),
    backgroundColor: 'var(--surface-paper)',
  },
  dot: {
    flexShrink: 0,
    width: '8px',
    height: '8px',
    marginTop: '7px',
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'var(--leaf-500)',
  },
  contactCard: {
    boxShadow: '0 20px 40px -24px rgba(4, 26, 71, 0.25)',
    ...shorthands.borderRadius('24px'),
  },
  paragraph: {
    display: 'block',
    fontSize: '1.0625rem',
    lineHeight: 1.7,
    color: colors.ink.body,
    ...shorthands.margin('0', '0', '14px'),
  },
  listGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    '@media (max-width: 720px)': { gridTemplateColumns: '1fr' },
  },
  listTitle: {
    display: 'block',
    fontFamily: fonts.serif,
    fontSize: '22px',
    fontWeight: 600,
    color: 'var(--blue-950)',
    ...shorthands.margin('0', '0', '14px'),
  },
  list: {
    display: 'grid',
    ...shorthands.gap('10px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
  },
  listItem: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    ...shorthands.gap('10px'),
    fontSize: '0.95rem',
    lineHeight: 1.55,
    color: colors.ink.body,
  },
  listIcon: { color: colors.leaf.text, marginTop: '1px' },
  chips: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('12px'),
    '@media (max-width: 640px)': { gridTemplateColumns: '1fr' },
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
  },
  chip: {
    display: 'flex',
    alignItems: 'flex-start',
    ...shorthands.gap('12px'),
    ...shorthands.padding('16px', '18px'),
    ...shorthands.borderRadius('16px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    fontSize: '15.5px',
    lineHeight: 1.45,
    color: colors.ink.body,
  },
  aside: {
    display: 'grid',
    ...shorthands.gap('20px'),
    position: 'sticky',
    top: 'calc(var(--header-height) + 24px)',
    '@media (max-width: 1024px)': { position: 'static' },
  },
  asideLabel: {
    display: 'block',
    fontSize: '0.72rem',
    fontWeight: 600,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: colors.leaf.text,
    marginBottom: '8px',
  },
  asideName: {
    display: 'block',
    fontSize: '1.125rem',
    fontWeight: 600,
    color: colors.ink.strong,
    marginBottom: '4px',
  },
  asideText: {
    display: 'block',
    fontSize: '0.95rem',
    lineHeight: 1.6,
    color: colors.ink.muted,
    marginBottom: '16px',
    overflowWrap: 'anywhere',
  },
  figure: {
    ...shorthands.margin('0'),
    backgroundColor: 'var(--blue-950)',
    ...shorthands.borderColor('var(--blue-950)'),
    color: '#C9D4EA',
    '& span': { color: 'var(--sun-300)' },
    '& p, & .fui-Text': { color: '#C9D4EA' },
  },
  quote: {
    ...shorthands.margin('0', '0', '14px'),
    fontFamily: fonts.serif,
    fontStyle: 'italic',
    fontSize: '1.15rem',
    lineHeight: 1.55,
    color: '#ffffff',
  },
  promo: {
    backgroundColor: colors.primary.darkest,
    color: '#ffffff',
    ...shorthands.borderColor(colors.primary.darkest),
  },
  promoLabel: { color: colors.sun.main },
  promoTitle: {
    display: 'block',
    fontFamily: fonts.serif,
    fontSize: '1.5rem',
    lineHeight: 1.2,
    fontWeight: 600,
    color: '#ffffff',
    marginBottom: '6px',
  },
  promoText: { display: 'block', color: '#d6e3f8', marginBottom: '18px' },
});

function ministryKey(ministry) {
  return ministry.title.replace(/^NAACUS\s+/i, '').toLowerCase();
}

function MinistryDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const { trackCTA, trackConventionCTA } = useAnalytics();
  const searchQuery = getSearchQueryFromUrl(location);
  const ministry = useMemo(() => getMinistryById(id), [id]);
  const [testimony, setTestimony] = useState(null);
  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (ministry) trackCTA('page_view', 'ministry_detail', ministry.title);
  }, [id, ministry, trackCTA]);

  // Only show a member testimony that names this ministry; never a generic one.
  useEffect(() => {
    let active = true;
    setTestimony(null);
    if (!ministry) return undefined;
    dataService.getTestimonials().then((items) => {
      if (!active || !Array.isArray(items)) return;
      const key = ministryKey(ministry).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // Whole-name match: "men's ministry" must not match inside "women's ministry".
      const pattern = new RegExp(`(^|[^a-z])${key}([^a-z]|$)`, 'i');
      setTestimony(items.find((item) => pattern.test(item?.text || '')) || null);
    }).catch(() => {});
    return () => { active = false; };
  }, [ministry]);

  if (!ministry) {
    return (
      <PageWrapper hero={{ title: t('ministryDetail.notFound'), crumbs: [{ label: t('header.nav.ministries'), to: '/fellowship-ministries' }] }}>
        <Button
          href="/fellowship-ministries"
          variant="secondary"
          onClick={(event) => { event.preventDefault(); navigate('/fellowship-ministries'); }}
        >{t('ministryDetail.allMinistries')}</Button>
      </PageWrapper>
    );
  }

  const { paragraphs, lists } = parseMinistryDescription(ministry.fullDescription, ministry.mission);
  const rich = (text) =>
    searchQuery ? <span dangerouslySetInnerHTML={{ __html: highlightText(text, searchQuery) }} /> : text;
  const joinMailto = `mailto:${ministry.email}?subject=${encodeURIComponent(`${ministry.title} – ${t('ministryDetail.joinSubject')}`)}`;
  const showPhoto = featureFlags.showMinistryPhotos && ministry.photo;

  return (
    <PageWrapper
      hero={{
        eyebrow: t('ministryDetail.eyebrow'),
        crumb: ministry.title,
        title: ministry.title,
        lede: ministry.description,
        crumbs: [{ label: t('header.nav.ministries'), to: '/fellowship-ministries' }],
        photo: showPhoto ? ministry.photo : undefined,
        children: (
          <Button
            href={joinMailto}
            icon={<Mail20Regular />}
            onClick={() => trackCTA('ministry', 'join_ministry', ministry.id)}
          >
            {t('ministryDetail.join')}
          </Button>
        ),
      }}
    >

      <div className={styles.layout}>
        <div className={styles.main}>
          {ministry.mission && (
            <section aria-labelledby="ministry-mission">
              <Eyebrow as="h2" id="ministry-mission" className="kit-label">{t('ministryDetail.mission')}</Eyebrow>
              <blockquote className={styles.missionQuote}>{rich(ministry.mission)}</blockquote>
            </section>
          )}

          {paragraphs.length > 0 && (
            <section aria-labelledby="ministry-about">
              <Text as="h2" id="ministry-about" className={styles.h2}>{t('ministryDetail.about')}</Text>
              {paragraphs.map((paragraph) => (
                <Text as="p" key={paragraph.slice(0, 40)} className={styles.paragraph}>{rich(paragraph)}</Text>
              ))}
            </section>
          )}

          {lists.length > 0 && (
            <div className={styles.listGrid}>
              {lists.map((list) => (
                <div key={list.title} className={styles.listCard}>
                  <Text as="h3" className={styles.listTitle}>{list.title}</Text>
                  <ul className={styles.list}>
                    {list.items.map((item) => (
                      <li key={item} className={styles.listItem}>
                        <CheckmarkCircle20Regular className={styles.listIcon} aria-hidden="true" />
                        <span>{rich(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {ministry.programs?.length > 0 && (
            <section aria-labelledby="ministry-programs">
              <Text as="h2" id="ministry-programs" className={styles.h2}>{t('ministryDetail.programs')}</Text>
              <ul className={styles.chips}>
                {ministry.programs.map((program) => (
                  <li key={program} className={styles.chip}><span className={styles.dot} aria-hidden="true" />{program}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className={styles.aside} aria-label={t('ministryDetail.getInvolved')}>
          <Card variant="outline" className={styles.contactCard}>
            <span className={styles.asideLabel}>{t('ministryDetail.coordinator')}</span>
            {ministry.coordinator ? (
              <Text className={styles.asideName}>{ministry.coordinator}</Text>
            ) : (
              <Text className={styles.asideName}>{t('ministryDetail.coordinatorOpen')}</Text>
            )}
            <Text className={styles.asideText}>{ministry.email}</Text>
            <Button
              variant="secondary"
              href={`mailto:${ministry.email}`}
              icon={<Mail20Regular />}
              onClick={() => trackCTA('ministry', 'email_coordinator', ministry.id)}
            >
              {t('ministryDetail.email')}
            </Button>
          </Card>

          {testimony && (
            <Card as="figure" variant="outline" className={mergeClasses('on-dark', styles.figure)}>
              <span className={styles.asideLabel}>{t('ministryDetail.testimony')}</span>
              <blockquote className={styles.quote}>“{testimony.text.length > 260 ? `${testimony.text.slice(0, 257).trim()}…` : testimony.text}”</blockquote>
              <figcaption>
                <Text className={styles.asideName}>{testimony.author}</Text>
                {testimony.location && <Text className={styles.asideText}>{testimony.location}</Text>}
              </figcaption>
            </Card>
          )}

          <Card className={`on-dark ${styles.promo}`}>
            <span className={mergeClasses(styles.asideLabel, styles.promoLabel)}>{t('conference2027.featuredEyebrow')}</span>
            <Text as="h2" className={`kit-label kit-serif ${styles.promoTitle}`}>{t('ministryDetail.promoTitle')}</Text>
            <Text className={styles.promoText}>
              {formatConventionDateRange(convention2027.startDate, convention2027.endDate, locale)}
            </Text>
            <Button
              variant="sun"
              href={convention2027.pagePath}
              iconAfter={<ArrowRight20Regular />}
              onClick={(event) => {
                event.preventDefault();
                trackConventionCTA('View details', 'ministry_aside');
                navigate(convention2027.pagePath);
              }}
            >
              {t('conference2027.detailsCta')}
            </Button>
          </Card>
        </aside>
      </div>
    </PageWrapper>
  );
}

export default MinistryDetail;
