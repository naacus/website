import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import { getMinistryById } from '../data/ministriesData';
import { gatherings } from '../data/gatherings';
import { dataService } from '../services/dataService';
import { useAnalytics } from '../hooks/useAnalytics';
import useOpenCoordinatorRoles, { isRoleOpenInRoster } from '../hooks/useOpenCoordinatorRoles';
import { featureFlags } from '../config/featureFlags';
import { colors, fonts } from '../config/theme';
import { highlightText, getSearchQueryFromUrl } from '../utils/highlightUtils';
import PageWrapper from './PageWrapper';
import { Button, Card, Eyebrow } from './ui';
import { isModifiedClick } from '../utils/linkClicks';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';

const DEFAULT_HERO_PHOTO = '/images/hero/1ece201.webp';
const HERO_PHOTOS = {
  women: NAACUS_2025_PHOTOS.geleTable.src,
  youth: '/images/hero/2074c6e.webp',
  youngAdults: '/images/hero/2074c6e.webp',
  men: '/images/hero/0cddcc4.webp',
};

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
    gridTemplateColumns: '5px minmax(0, 1fr)',
    ...shorthands.gap('10px'),
    fontSize: '0.95rem',
    lineHeight: 1.55,
    color: colors.ink.body,
  },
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
    ...shorthands.padding('32px', '36px'),
    ...shorthands.borderRadius('24px'),
    backgroundColor: 'var(--blue-950)',
  },
  quote: {
    ...shorthands.margin('0', '0', '18px'),
    fontFamily: fonts.serif,
    fontStyle: 'italic',
    fontSize: '1.3rem',
    lineHeight: 1.55,
    color: '#ffffff',
  },
  figcaption: { fontSize: '15px', color: '#C9D4EA', '& b': { color: '#ffffff' } },
  bullet: {
    width: '5px',
    height: '5px',
    marginTop: '9px',
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'var(--ink-muted)',
  },
  facts: {
    ...shorthands.margin('0', '0', '20px'),
    display: 'grid',
    ...shorthands.gap('16px'),
    '& dd': { ...shorthands.margin('0') },
    '& a': { color: 'var(--blue-700)', fontWeight: 600 },
  },
  support: {
    display: 'block',
    marginTop: '14px',
    textAlign: 'center',
    fontWeight: 600,
    color: 'var(--blue-700)',
    textDecoration: 'none',
    ':hover': { textDecoration: 'underline', textUnderlineOffset: '4px' },
  },
  gathering: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('4px'),
    ...shorthands.padding('20px', '22px'),
    ...shorthands.borderRadius('20px'),
    backgroundColor: 'var(--sun-50)',
  },
  gatheringLabel: { fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#6B6D00' },
  gatheringTitle: { fontSize: '1rem', color: 'var(--blue-950)' },
  gatheringMeta: { fontSize: '0.9rem', color: colors.ink.muted },
  back: {
    fontWeight: 600,
    color: 'var(--blue-700)',
    textDecoration: 'none',
    ':hover': { textDecoration: 'underline', textUnderlineOffset: '4px' },
  },
});

function ministryKey(ministry) {
  return ministry.title.replace(/^NAACUS\s+/i, '').toLowerCase();
}

function MinistryDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const styles = useStyles();
  const openRoles = useOpenCoordinatorRoles();
  const { trackCTA } = useAnalytics();
  const searchQuery = getSearchQueryFromUrl(location);
  const ministry = useMemo(() => getMinistryById(id), [id]);
  const [testimony, setTestimony] = useState(null);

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
          onClick={(event) => { if (isModifiedClick(event)) return; event.preventDefault(); navigate('/fellowship-ministries'); }}
        >{t('ministryDetail.allMinistries')}</Button>
      </PageWrapper>
    );
  }

  const { paragraphs, lists } = parseMinistryDescription(ministry.fullDescription, ministry.mission);
  const rich = (text) =>
    searchQuery ? <span dangerouslySetInnerHTML={{ __html: highlightText(text, searchQuery) }} /> : text;
  const joinMailto = `mailto:${ministry.email}?subject=${encodeURIComponent(`${ministry.title} – ${t('ministryDetail.joinSubject')}`)}`;
  const photo = featureFlags.showMinistryPhotos && ministry.photo ? ministry.photo : HERO_PHOTOS[ministry.id] || DEFAULT_HERO_PHOTO;
  const meets = t(`ministryDetail.meets.${ministry.id}`, { defaultValue: '' });
  const gathering = gatherings.find((g) => g.ministryId === ministry.id);
  const quoteText = testimony && (testimony.text.length > 260 ? `${testimony.text.slice(0, 257).trim()}…` : testimony.text);

  return (
    <PageWrapper
      hero={{
        eyebrow: ministry.title,
        crumb: ministry.title,
        crumbs: [{ label: t('header.nav.ministries'), to: '/fellowship-ministries' }],
        title: t(`ministryDetail.headlines.${ministry.id}`, { defaultValue: ministry.title }),
        lede: paragraphs[0] || ministry.description,
        photo,
        photoAlt: '',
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

          {lists.length > 0 && (
            <div className={styles.listGrid}>
              {lists.map((list) => (
                <div key={list.title} className={styles.listCard}>
                  <Text as="h3" className={styles.listTitle}>{list.title}</Text>
                  <ul className={styles.list}>
                    {list.items.map((item) => (
                      <li key={item} className={styles.listItem}>
                        <span className={styles.bullet} aria-hidden="true" />
                        <span>{rich(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {paragraphs.slice(1).map((paragraph) => (
            <Text as="p" key={paragraph.slice(0, 40)} className={styles.paragraph}>{rich(paragraph)}</Text>
          ))}

          {testimony && (
            <figure className={styles.figure}>
              <blockquote className={styles.quote}>“{quoteText}”</blockquote>
              <figcaption className={styles.figcaption}>
                <b>{testimony.author}</b>
                {testimony.location && <span> · {testimony.location}</span>}
              </figcaption>
            </figure>
          )}
        </div>

        <aside className={styles.aside} aria-label={t('ministryDetail.getInvolved')}>
          <Card variant="outline" className={styles.contactCard}>
            <dl className={styles.facts}>
              <div>
                <dt className={styles.asideLabel}>{t('ministryDetail.coordinator')}</dt>
                <dd className={styles.asideName}>{ministry.coordinator && !isRoleOpenInRoster(ministry, openRoles) ? ministry.coordinator : t('ministryDetail.coordinatorOpen')}</dd>
              </div>
              {meets && (
                <div>
                  <dt className={styles.asideLabel}>{t('ministryDetail.howWeMeet')}</dt>
                  <dd className={styles.asideName}>{meets}</dd>
                </div>
              )}
              <div>
                <dt className={styles.asideLabel}>{t('ministryDetail.emailLabel')}</dt>
                <dd className={styles.asideText}><a href={`mailto:${ministry.email}`} onClick={() => trackCTA('ministry', 'email_coordinator', ministry.id)}>{ministry.email}</a></dd>
              </div>
            </dl>
            <Button href={joinMailto} block onClick={() => trackCTA('ministry', 'join_ministry', ministry.id)}>
              {t('ministryDetail.join')}
            </Button>
            <a
              className={styles.support}
              href="/donation"
              onClick={(event) => { if (isModifiedClick(event)) return; event.preventDefault(); trackCTA('ministry', 'support_ministry', ministry.id); navigate('/donation'); }}
            >
              {t('ministryDetail.support')}
            </a>
          </Card>

          {gathering && (
            <div className={styles.gathering}>
              <span className={styles.gatheringLabel}>{t('ministryDetail.regularGathering')}</span>
              <b className={styles.gatheringTitle}>{t(`gatherings.items.${gathering.id}`)}</b>
              <span className={styles.gatheringMeta}>{t(`gatherings.mode.${gathering.mode}`)}</span>
            </div>
          )}

          <a
            className={styles.back}
            href="/fellowship-ministries"
            onClick={(event) => { if (isModifiedClick(event)) return; event.preventDefault(); navigate('/fellowship-ministries'); }}
          >
            <span aria-hidden="true">←</span> {t('ministryDetail.allMinistries')}
          </a>
        </aside>
      </div>
    </PageWrapper>
  );
}

export default MinistryDetail;
