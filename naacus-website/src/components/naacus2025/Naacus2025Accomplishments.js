import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { getNaacus2025Events } from '../../data/naacus2025EventsData';
import { CONVENTION_UPDATES_PATH } from '../../data/convention2027';
import { Button, CtaBand, PageHero, SectionHeading } from '../ui';
import { NAACUS_2025_PHOTOS } from '../../data/naacus2025Photos';

const GALLERY_URL = 'https://www.sikapalens.com/kwame-frimpong---family--kids-birthday-graduation';

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em' };

const useStyles = makeStyles({
  credit: { ...shorthands.margin('12px', '0', '0'), fontSize: '13px', color: 'var(--ink-muted)' },
  glance: { paddingTop: '56px' },
  wrap,
  stats: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    borderTop: '1px solid var(--line)',
    borderBottom: '1px solid var(--line)',
    '@media (max-width: 900px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 480px)': { gridTemplateColumns: '1fr' },
  },
  stat: {
    display: 'flex',
    alignItems: 'flex-start',
    ...shorthands.gap('14px'),
    ...shorthands.padding('24px', '24px', '24px', '0'),
    fontSize: '16px',
    fontWeight: 600,
    lineHeight: 1.45,
    color: 'var(--ink-strong)',
    '::before': {
      content: '""',
      flexShrink: 0,
      width: '8px',
      height: '8px',
      marginTop: '8px',
      transform: 'rotate(45deg)',
      backgroundColor: 'var(--leaf-500)',
    },
  },

  programme: { ...shorthands.padding('88px', '0', '96px'), overflow: 'visible', '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  progGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: '360px minmax(0,1fr)',
    ...shorthands.gap('72px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  progSide: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('24px'),
    position: 'sticky',
    top: 'calc(var(--header-height) + 24px)',
    '@media (max-width: 960px)': { position: 'static' },
  },
  tabs: { display: 'flex', flexDirection: 'column', ...shorthands.gap('8px') },
  tab: {
    fontFamily: 'inherit',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    textAlign: 'left',
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('9px', '18px'),
    minHeight: '48px',
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--ink-body)',
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  tabOn: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.borderColor('var(--blue-950)') },
  tabMeta: { fontWeight: 400, color: 'var(--ink-muted)', fontSize: '14px' },
  tabMetaOn: { color: 'var(--blue-100)' },
  list: { listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), borderTop: '1px solid var(--line-warm)' },
  item: {
    display: 'grid',
    gridTemplateColumns: '170px minmax(0,1fr)',
    ...shorthands.gap('24px'),
    alignItems: 'start',
    ...shorthands.padding('20px', '0'),
    borderBottom: '1px solid var(--line-warm)',
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr', ...shorthands.gap('6px') },
  },
  time: { ...serif, fontSize: '18px', lineHeight: 1.35, color: 'var(--blue-700)' },
  what: { display: 'flex', flexDirection: 'column', ...shorthands.gap('4px') },
  title: { fontSize: '18px', color: 'var(--blue-950)' },
  meta: { fontSize: '15px', lineHeight: 1.5, color: 'var(--ink-muted)' },

  gallery: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  galInner: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('40px') },
  galHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', ...shorthands.gap('32px'), flexWrap: 'wrap' },
  mosaic: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr 1fr',
    gridTemplateRows: '220px 220px',
    ...shorthands.gap('16px'),
    '@media (max-width: 768px)': { gridTemplateColumns: '1fr 1fr', gridTemplateRows: '200px 160px 88px' },
  },
  photo: { width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...shorthands.borderRadius('20px'), backgroundColor: 'var(--blue-950)' },
  photoBig: { gridRow: 'span 2', '@media (max-width: 768px)': { gridRow: 'auto', gridColumn: 'span 2' } },
  more: {
    gridColumn: 'span 2',
    ...shorthands.borderRadius('20px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-warm)'),
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.gap('10px'),
    color: 'var(--blue-700)',
    fontWeight: 600,
    backgroundColor: '#ffffff',
    textDecoration: 'none',
    ':hover': { borderColor: 'var(--blue-700)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  ctaWrap: { paddingTop: '96px', '@media (max-width: 768px)': { paddingTop: '64px' } },
});

const dayLabel = (day) => day.replace(/,\s*\d{4}$/, '');

function Naacus2025Accomplishments() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { hash } = useLocation();

  // In-app links such as /2025#gallery change the URL without a native jump; scroll once the section exists.
  useEffect(() => {
    if (!hash) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hash]);
  const tabRefs = useRef([]);

  const days = useMemo(() => {
    const groups = [];
    getNaacus2025Events().forEach((event) => {
      let group = groups.find((g) => g.day === event.day);
      if (!group) {
        group = { day: event.day, events: [] };
        groups.push(group);
      }
      group.events.push(event);
    });
    return groups;
  }, []);
  // Open on the main conference day, as the mockup does.
  const [active, setActive] = useState(Math.min(1, days.length - 1));
  const current = days[active] || { day: '', events: [] };

  const onTabKey = (event, index) => {
    const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight';
    const back = event.key === 'ArrowUp' || event.key === 'ArrowLeft';
    if (!forward && !back) return;
    event.preventDefault();
    const next = (index + (forward ? 1 : -1) + days.length) % days.length;
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const facts = [t('naacus2025.dates'), t('naacus2025.revamp.city'), t('naacus2025.revamp.hostedBy'), t('naacus2025.revamp.themeFrom')];

  return (
    <>
      <PageHero
        eyebrow={t('naacus2025.heroEyebrow')}
        crumb={t('header.nav.naacus2025')}
        crumbs={[{ label: t('header.nav.events'), to: '/events' }]}
        title={t('naacus2025.subtitle')}
        lede={t('naacus2025.heroLede')}
        photo={NAACUS_2025_PHOTOS.leadersGroup.src}
        photoAlt={t(NAACUS_2025_PHOTOS.leadersGroup.altKey)}
      />

      <section className={styles.glance} aria-label={t('naacus2025.revamp.atAGlance')}>
        <div className={styles.wrap}>
          <ul className={styles.stats}>
            {facts.map((fact) => <li key={fact} className={styles.stat}>{fact}</li>)}
          </ul>
        </div>
      </section>

      <section id="naacus2025" className={styles.programme} aria-labelledby="naacus2025-programme">
        <div className={styles.progGrid}>
          <div className={styles.progSide}>
            <SectionHeading
              id="naacus2025-programme"
              eyebrow={t('naacus2025.revamp.programmeEyebrow')}
              title={t('naacus2025.revamp.programmeTitle')}
              subtitle={t('naacus2025.revamp.programmeLead')}
            />
            <div className={styles.tabs} role="tablist" aria-label={t('naacus2025.revamp.dayLabel')} aria-orientation="vertical">
              {days.map((group, index) => (
                <button
                  key={group.day}
                  ref={(node) => { tabRefs.current[index] = node; }}
                  type="button"
                  role="tab"
                  id={`naacus2025-tab-${index}`}
                  aria-selected={index === active}
                  aria-controls="naacus2025-panel"
                  tabIndex={index === active ? 0 : -1}
                  className={mergeClasses(styles.tab, index === active && styles.tabOn)}
                  onClick={() => setActive(index)}
                  onKeyDown={(event) => onTabKey(event, index)}
                >
                  {dayLabel(group.day)}
                  <span className={mergeClasses(styles.tabMeta, index === active && styles.tabMetaOn)}>
                    {t('naacus2025.revamp.sessions', { count: group.events.length })}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <ol className={styles.list} role="tabpanel" id="naacus2025-panel" aria-labelledby={`naacus2025-tab-${active}`}>
            {current.events.map((event) => (
              <li key={event.id} className={styles.item}>
                <span className={styles.time}>{event.time}</span>
                <span className={styles.what}>
                  <b className={styles.title}>{event.title}</b>
                  <span className={styles.meta}>{[event.presenter, event.location].filter(Boolean).join(' · ')}</span>
                  {event.summary && <span className={styles.meta}>{event.summary}</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="gallery" className={styles.gallery} aria-labelledby="naacus2025-gallery">
        <div className={styles.galInner}>
          <div className={styles.galHead}>
            <SectionHeading id="naacus2025-gallery" eyebrow={t('naacus2025.revamp.galleryEyebrow')} title={t('naacus2025.revamp.galleryTitle')} />
            <Button variant="secondary" href={GALLERY_URL} target="_blank" rel="noopener noreferrer">{t('naacus2025.revamp.seeAll')}</Button>
          </div>
          <div className={styles.mosaic}>
            {[NAACUS_2025_PHOTOS.gymWide, NAACUS_2025_PHOTOS.geleTable, NAACUS_2025_PHOTOS.danceJoy].map((photo, i) => (
              <img
                key={photo.key}
                className={mergeClasses(styles.photo, i === 0 && styles.photoBig)}
                src={photo.src}
                srcSet={photo.srcSet}
                sizes={i === 0 ? '(max-width: 768px) 100vw, 60vw' : '(max-width: 768px) 50vw, 30vw'}
                alt={t(photo.altKey)}
                loading="lazy"
              />
            ))}
            <a className={styles.more} href={GALLERY_URL} target="_blank" rel="noopener noreferrer">
              {t('naacus2025.revamp.browseGallery')} <span aria-hidden="true">→</span>
            </a>
          </div>
          <p className={styles.credit}>{t('photos2025.credit')}</p>
        </div>
      </section>

      <div className={styles.ctaWrap}>
        <CtaBand
          title={t('naacus2025.ctaBandTitle')}
          text={t('naacus2025.ctaBandText')}
          primary={t('naacus2025.ctaBandPrimary')}
          primaryHref="/2027"
          secondary={t('naacus2025.ctaBandSecondary')}
          secondaryHref={CONVENTION_UPDATES_PATH}
        />
      </div>
    </>
  );
}

export default Naacus2025Accomplishments;
