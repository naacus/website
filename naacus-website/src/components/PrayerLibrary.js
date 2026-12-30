import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  shorthands,
  mergeClasses,
} from '@fluentui/react-components';
import { Dismiss24Regular } from '@fluentui/react-icons';
import { getAfricanCountries, getPrayerTypes, getPrayerVideos } from '../data/prayerLibraryData';
import { usePhotoBandStyles, photoBandVars } from '../components/ui/photoBand';
import { NAACUS_2025_BANDS } from '../data/naacus2025Photos';
import { useAnalytics } from '../hooks/useAnalytics';
import { Button, Eyebrow, Weave } from './ui';

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };
const TILE = [['#041a47', '#fff687'], ['#0047b9', '#ffffff'], ['#4b7413', '#ffffff'], ['#fffbd1', '#6b5a00']];
const SUBMIT_MAILTO = `mailto:info@naacus.org?subject=${encodeURIComponent('Prayer video submission')}`;

const useStyles = makeStyles({
  hero: { backgroundColor: 'var(--blue-950)', color: '#ffffff', position: 'relative', overflow: 'hidden' },
  weave: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  heroInner: {
    ...wrap,
    paddingTop: '80px',
    paddingBottom: '96px',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('20px'),
    alignItems: 'center',
    textAlign: 'center',
    '@media (max-width: 768px)': { paddingTop: '56px', paddingBottom: '72px' },
  },
  h1: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2.5rem, 6.5vw, 4.5rem)', lineHeight: 1.02, maxWidth: '940px', color: '#ffffff' },
  lede: { ...shorthands.margin('0'), fontSize: '19px', lineHeight: 1.65, color: 'var(--blue-100)', maxWidth: '680px' },
  stats: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', ...shorthands.gap('48px', '24px'), marginTop: '12px', ...shorthands.padding('0'), listStyleType: 'none' },
  statValue: { ...serif, display: 'block', fontSize: '44px', lineHeight: 1.15, color: 'var(--sun-300)' },
  statLabel: { fontSize: '14px', color: '#c9d4ea' },

  library: { ...shorthands.padding('72px', '0', '96px'), '@media (max-width: 768px)': { ...shorthands.padding('56px', '0', '64px') } },
  libInner: { ...wrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('28px') },
  libHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.gap('20px'), flexWrap: 'wrap' },
  h2: { ...serif, ...shorthands.margin('0'), fontSize: '36px', color: 'var(--blue-950)' },
  filters: { display: 'flex', ...shorthands.gap('10px'), flexWrap: 'wrap' },
  select: {
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 500,
    color: 'var(--ink-body)',
    backgroundColor: '#ffffff',
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('0', '36px', '0', '16px'),
    minHeight: '44px',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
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
  tile: {
    width: '100%',
    height: '100%',
    fontFamily: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
    ...shorthands.padding('0'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#ffffff',
    ':hover': { boxShadow: '0 18px 36px -26px rgba(4,26,71,.45)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  tileTop: { height: '150px', width: '100%', position: 'relative', display: 'grid', placeItems: 'center', backgroundSize: 'cover', backgroundPosition: 'center' },
  tileShade: { position: 'absolute', inset: 0, opacity: 0.82 },
  tileLang: { ...serif, position: 'absolute', left: '18px', top: '14px', fontSize: '13px', letterSpacing: '0.06em', textTransform: 'uppercase', zIndex: 1 },
  play: {
    position: 'relative',
    zIndex: 1,
    width: '54px',
    height: '54px',
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'rgba(255,255,255,.92)',
    color: 'var(--blue-950)',
    display: 'grid',
    placeItems: 'center',
  },
  youth: {
    position: 'absolute',
    right: '14px',
    top: '12px',
    zIndex: 1,
    fontSize: '12px',
    fontWeight: 700,
    backgroundColor: 'var(--sun-300)',
    color: 'var(--blue-950)',
    ...shorthands.padding('3px', '10px'),
    ...shorthands.borderRadius('999px'),
  },
  tileBody: { ...shorthands.padding('18px', '20px'), display: 'flex', flexDirection: 'column', ...shorthands.gap('4px') },
  tileTitle: { ...serif, fontSize: '20px', color: 'var(--blue-950)' },
  tileMeta: { fontSize: '14px', color: 'var(--ink-muted)' },
  empty: { ...shorthands.margin('0'), ...shorthands.padding('32px'), textAlign: 'center', color: 'var(--ink-muted)', ...shorthands.border('1px', 'dashed', 'var(--line-control)'), ...shorthands.borderRadius('22px') },
  clear: { ...shorthands.margin('12px', 'auto', '0'), display: 'block' },

  submit: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('88px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  submitGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
    ...shorthands.gap('64px'),
    alignItems: 'center',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  submitText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), alignItems: 'flex-start' },
  submitTitle: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2rem, 3.6vw, 2.75rem)', lineHeight: 1.08, color: 'var(--blue-950)' },
  body: { ...shorthands.margin('0'), fontSize: '17px', lineHeight: 1.7, color: 'var(--ink-muted)' },
  steps: { ...shorthands.margin('0'), ...shorthands.padding('0'), listStyleType: 'none', display: 'flex', flexDirection: 'column', ...shorthands.gap('12px') },
  step: {
    display: 'flex',
    ...shorthands.gap('16px'),
    alignItems: 'center',
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('16px'),
    ...shorthands.padding('16px', '20px'),
    fontSize: '16px',
    color: 'var(--ink-body)',
  },
  stepNum: {
    ...serif,
    flexShrink: 0,
    width: '36px',
    height: '36px',
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'var(--blue-950)',
    color: 'var(--sun-300)',
    display: 'grid',
    placeItems: 'center',
    fontSize: '16px',
  },

  dialogHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.gap('12px') },
  close: {
    ...shorthands.border('0'),
    backgroundColor: 'transparent',
    cursor: 'pointer',
    color: 'var(--ink-body)',
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    ...shorthands.borderRadius('12px'),
    ':focus-visible': { outline: '3px solid var(--blue-500)' },
  },
  video: { width: '100%', aspectRatio: '16 / 9', ...shorthands.border('0'), ...shorthands.borderRadius('12px') },
  prayerText: { marginTop: '16px', maxHeight: '240px', overflowY: 'auto', whiteSpace: 'pre-line', lineHeight: 1.7, color: 'var(--ink-body)' },
});

const PlayIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
);

const youTubeEmbed = (url) => {
  const match = url && url.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}?autoplay=1&rel=0` : null;
};

function PrayerLibrary() {
  const { t } = useTranslation();
  const styles = useStyles();
  const band = usePhotoBandStyles();
  const { trackCTA } = useAnalytics();
  const [filterPrayer, setFilterPrayer] = useState('all');
  const [filterLanguage, setFilterLanguage] = useState('all');
  const [filterCountry, setFilterCountry] = useState('all');
  const [selected, setSelected] = useState(null);

  const prayerTypes = getPrayerTypes();
  const countries = getAfricanCountries();
  // Only videos the media team has published are shown or counted.
  const published = useMemo(() => getPrayerVideos().filter((video) => Boolean(video.videoUrl)), []);
  const languages = useMemo(() => [...new Set(published.map((v) => v.language))].sort(), [published]);
  const countryOptions = useMemo(() => {
    const ids = new Set(published.flatMap((v) => v.countryIds || []));
    return countries.filter((country) => ids.has(country.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [published, countries]);

  const prayerName = (id) => {
    const prayer = prayerTypes.find((p) => p.id === id);
    return prayer ? t(prayer.nameKey, { defaultValue: prayer.latinName || id }) : id;
  };

  const shown = published.filter((video) => {
    if (filterPrayer !== 'all' && video.prayerTypeId !== filterPrayer) return false;
    if (filterLanguage !== 'all' && video.language !== filterLanguage) return false;
    if (filterCountry !== 'all' && !(video.countryIds || []).includes(filterCountry)) return false;
    return true;
  });

  const stats = [
    { key: 'prayers', value: prayerTypes.length, label: t('prayerLibrary.revamp.statPrayers') },
    { key: 'languages', value: languages.length, label: t('prayerLibrary.revamp.statLanguages') },
    { key: 'countries', value: countryOptions.length, label: t('prayerLibrary.revamp.statCountries') },
    { key: 'youth', value: published.filter((v) => v.featuresYouth).length, label: t('prayerLibrary.revamp.statYouth') },
  ].filter((stat) => stat.value > 0);

  const clearFilters = () => {
    setFilterPrayer('all');
    setFilterLanguage('all');
    setFilterCountry('all');
    trackCTA('prayer_library', 'clear_filters', 'prayer_library');
  };

  const filtered = filterPrayer !== 'all' || filterLanguage !== 'all' || filterCountry !== 'all';

  return (
    <>
      <section className={mergeClasses(styles.hero, band.band)} style={photoBandVars(NAACUS_2025_BANDS.altarCloth)} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <Eyebrow as="span" tone="light">{t('prayerLibrary.heroEyebrow')}</Eyebrow>
          <h1 id="page-title" className={styles.h1}>{t('prayerLibrary.revamp.title')}</h1>
          <p className={styles.lede}>{t('prayerLibrary.subtitle')}</p>
          <ul className={styles.stats}>
            {stats.map((stat) => (
              <li key={stat.key}>
                <b className={styles.statValue}>{stat.value}</b>
                <span className={styles.statLabel}>{stat.label}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.weave} aria-hidden="true"><Weave height={12} /></div>
      </section>

      <section id="prayer-library" className={styles.library} aria-labelledby="prayer-library-title">
        <div className={styles.libInner}>
          <div className={styles.libHead}>
            <h2 id="prayer-library-title" className={styles.h2}>{t('prayerLibrary.revamp.browse')}</h2>
            <div className={styles.filters}>
              <label>
                <span className="visually-hidden">{t('prayerLibrary.filters.prayer')}</span>
                <select className={styles.select} value={filterPrayer} onChange={(e) => { setFilterPrayer(e.target.value); trackCTA('prayer_library', 'filter_prayer', e.target.value); }}>
                  <option value="all">{t('prayerLibrary.filters.allPrayers')}</option>
                  {prayerTypes.map((p) => <option key={p.id} value={p.id}>{prayerName(p.id)}</option>)}
                </select>
              </label>
              <label>
                <span className="visually-hidden">{t('prayerLibrary.filters.language')}</span>
                <select className={styles.select} value={filterLanguage} onChange={(e) => { setFilterLanguage(e.target.value); trackCTA('prayer_library', 'filter_language', e.target.value); }}>
                  <option value="all">{t('prayerLibrary.filters.allLanguages')}</option>
                  {languages.map((language) => <option key={language} value={language}>{language}</option>)}
                </select>
              </label>
              <label>
                <span className="visually-hidden">{t('prayerLibrary.filters.country')}</span>
                <select className={styles.select} value={filterCountry} onChange={(e) => { setFilterCountry(e.target.value); trackCTA('prayer_library', 'filter_country', e.target.value); }}>
                  <option value="all">{t('prayerLibrary.filters.allCountries')}</option>
                  {countryOptions.map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}
                </select>
              </label>
            </div>
          </div>

          {shown.length > 0 ? (
            <ul className={styles.grid}>
              {shown.map((video, index) => {
                const [bg, fg] = TILE[index % TILE.length];
                return (
                  <li key={video.id}>
                    <button
                      type="button"
                      className={styles.tile}
                      onClick={() => { setSelected(video); trackCTA('prayer_library', 'play_video', video.title); }}
                      aria-label={t('prayerLibrary.openPrayer', { title: video.title })}
                    >
                      <span className={styles.tileTop} style={video.thumbnailUrl ? { backgroundImage: `url(${video.thumbnailUrl})` } : undefined}>
                        <span className={styles.tileShade} style={{ backgroundColor: bg }} />
                        <span className={styles.tileLang} style={{ color: fg }}>{video.language}</span>
                        {video.featuresYouth && <span className={styles.youth}>{t('prayerLibrary.revamp.youth')}</span>}
                        <span className={styles.play}><PlayIcon /></span>
                      </span>
                      <span className={styles.tileBody}>
                        <b className={styles.tileTitle}>{prayerName(video.prayerTypeId)}</b>
                        <span className={styles.tileMeta}>{video.parish || video.contributor}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div>
              <p className={styles.empty}>{published.length ? t('prayerLibrary.noResults') : t('prayerLibrary.revamp.none')}</p>
              {filtered && <Button variant="secondary" className={styles.clear} onClick={clearFilters}>{t('prayerLibrary.filters.clear')}</Button>}
            </div>
          )}
        </div>
      </section>

      <section className={styles.submit} aria-labelledby="prayer-submit-title">
        <div className={styles.submitGrid}>
          <div className={styles.submitText}>
            <Eyebrow as="span">{t('prayerLibrary.revamp.addVoice')}</Eyebrow>
            <h2 id="prayer-submit-title" className={styles.submitTitle}>{t('prayerLibrary.submit.button')}</h2>
            <p className={styles.body}>{t('prayerLibrary.revamp.submitText')}</p>
            <Button size="lg" href={SUBMIT_MAILTO} onClick={() => trackCTA('prayer_library', 'submit_open', 'mailto')}>
              {t('prayerLibrary.submit.button')}
            </Button>
          </div>
          <ol className={styles.steps}>
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n} className={styles.step}>
                <span className={styles.stepNum} aria-hidden="true">{n}</span>
                {t(`prayerLibrary.revamp.step${n}`)}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Dialog open={Boolean(selected)} onOpenChange={(_, data) => { if (!data.open) setSelected(null); }}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>
              <span className={styles.dialogHeader}>
                <span>{selected?.title}</span>
                <button type="button" className={styles.close} onClick={() => setSelected(null)} aria-label={t('prayerLibrary.revamp.close')}>
                  <Dismiss24Regular />
                </button>
              </span>
            </DialogTitle>
            <DialogContent>
              {selected?.videoUrl && youTubeEmbed(selected.videoUrl) && (
                <iframe
                  className={styles.video}
                  src={youTubeEmbed(selected.videoUrl)}
                  title={selected.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              )}
              {selected?.prayerText && <p className={styles.prayerText}>{selected.prayerText}</p>}
            </DialogContent>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </>
  );
}

export default PrayerLibrary;
