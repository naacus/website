import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands, Text, Spinner } from '@fluentui/react-components';
import 'leaflet/dist/leaflet.css';
import { Button, Eyebrow, Field } from '../ui';
import { venueAddressLine } from '../../data/convention2027';
import { useAnalytics } from '../../hooks/useAnalytics';
import { buildGoogleDirectionsUrl, getDefaultMapCenter } from '../../config/mapsConfig';

// The conference map on /2027: OpenStreetMap tiles drawn with Leaflet (no key, no billing).
// Directions and "Search near the conference" open Google Maps in a new tab, which needs no key.

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const PIN_COLORS = { venue: 'var(--blue-950)', hotel: 'var(--blue-700)', church: 'var(--sun-300)', airport: 'var(--leaf-500)', transport: 'var(--leaf-500)', parking: 'var(--leaf-500)', service: 'var(--blue-700)' };
const PIN_TEXT = { venue: 'var(--sun-300)', church: 'var(--blue-950)', airport: 'var(--blue-950)', transport: 'var(--blue-950)', parking: 'var(--blue-950)' };

const CATEGORY_META = {
  all: { labelKey: 'events.mapHub.categories.all', defaultLabel: 'All' },
  venue: { labelKey: 'events.mapHub.categories.venue', defaultLabel: 'Venues' },
  church: { labelKey: 'events.mapHub.categories.church', defaultLabel: 'Churches' },
  hotel: { labelKey: 'events.mapHub.categories.hotel', defaultLabel: 'Hotels' },
  airport: { labelKey: 'events.mapHub.categories.airport', defaultLabel: 'Airports' },
  parking: { labelKey: 'events.mapHub.categories.parking', defaultLabel: 'Parking' },
  transport: { labelKey: 'events.mapHub.categories.transport', defaultLabel: 'Transit' },
  service: { labelKey: 'events.mapHub.categories.service', defaultLabel: 'Services' },
};

const lwrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const lserif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };

const useStyles = makeStyles({
  head: { ...lwrap, display: 'flex', flexDirection: 'column', ...shorthands.gap('14px'), marginBottom: '36px' },
  h2: { ...lserif, ...shorthands.margin('0'), fontSize: 'clamp(2rem, 3.6vw, 2.75rem)', lineHeight: 1.08, color: 'var(--blue-950)', maxWidth: '760px' },
  lede: { ...shorthands.margin('0'), fontSize: '17px', lineHeight: 1.7, color: 'var(--ink-muted)', maxWidth: '720px' },
  mapSection: { ...shorthands.padding('88px', '0', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0', '0') } },
  mapGrid: {
    ...lwrap,
    display: 'grid',
    gridTemplateColumns: '400px minmax(0,1fr)',
    ...shorthands.gap('24px'),
    alignItems: 'stretch',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  panel: {
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('24px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('16px'),
    backgroundColor: '#ffffff',
    '@media (max-width: 768px)': { ...shorthands.padding('20px') },
  },
  search: { display: 'flex', flexDirection: 'column', ...shorthands.gap('10px'), ...shorthands.margin('0') },
  searchButton: { width: '100%' },
  hint: { ...shorthands.margin('0'), fontSize: '13px', lineHeight: 1.5, color: 'var(--ink-muted)' },
  chips: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('6px') },
  chip: {
    fontFamily: 'inherit',
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('0', '14px'),
    minHeight: '44px',
    fontSize: '14px',
    fontWeight: 500,
    color: 'var(--ink-body)',
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  chipOn: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.borderColor('var(--blue-950)') },
  count: { fontSize: '13px', color: 'var(--ink-muted)' },
  list: { listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), borderTop: '1px solid var(--line-warm)' },
  item: { display: 'flex', ...shorthands.gap('14px'), ...shorthands.padding('14px', '0'), borderBottom: '1px solid var(--line-warm)' },
  num: { flexShrink: 0, width: '32px', height: '32px', ...shorthands.borderRadius('50%'), display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: '14px' },
  itemText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('2px'), flexGrow: 1, minWidth: 0 },
  itemName: { color: 'var(--blue-950)' },
  itemMeta: { fontSize: '14px', color: 'var(--ink-muted)' },
  directions: {
    alignSelf: 'center',
    fontSize: '14px',
    fontWeight: 600,
    color: 'var(--blue-700)',
    textDecoration: 'none',
    minHeight: '44px',
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.padding('0', '4px'),
    ':hover': { textDecoration: 'underline' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  pending: { ...shorthands.margin('0'), fontSize: '14px', lineHeight: 1.55, color: 'var(--ink-muted)' },
  // Phones: the map first, then the list.
  mapBox: {
    position: 'relative',
    minHeight: '640px',
    ...shorthands.borderRadius('24px'),
    overflow: 'hidden',
    backgroundColor: '#eef1e6',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    '@media (max-width: 960px)': { minHeight: '420px', order: -1 },
  },
  mapCanvas: { position: 'absolute', inset: 0, zIndex: 0 },
  mapOverlay: { position: 'absolute', inset: '0', display: 'grid', placeItems: 'center', backgroundColor: '#f5f6f8', zIndex: 500 },
  pinIcon: { backgroundColor: 'transparent', ...shorthands.border('none') },
  pin: {
    width: '32px',
    height: '32px',
    ...shorthands.borderRadius('50%'),
    display: 'grid',
    placeItems: 'center',
    fontFamily: 'var(--font-sans)',
    fontWeight: 700,
    fontSize: '14px',
    ...shorthands.border('3px', 'solid', '#ffffff'),
    boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
    boxSizing: 'border-box',
  },
  popup: { display: 'flex', flexDirection: 'column', ...shorthands.gap('4px'), fontFamily: 'var(--font-sans)', fontSize: '14px', lineHeight: 1.45, color: 'var(--ink-body)', minWidth: '200px' },
  popupName: { color: 'var(--blue-950)', fontSize: '15px' },
  popupMeta: { color: 'var(--ink-muted)' },
  popupLink: { fontWeight: 600, color: 'var(--blue-700)', marginTop: '4px' },
});

function normalizeLocations(payload) {
  if (!payload || !Array.isArray(payload.locations)) return [];
  return payload.locations.filter((location) => typeof location.lat === 'number' && typeof location.lng === 'number' && location.category);
}

const prefersReducedMotion = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The conference map section of the 2027 page: places with directions beside an OpenStreetMap map.
 * Leaflet loads only once the section comes near the screen.
 */
function ConferenceMap({ id = 'map' }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { trackCTA } = useAnalytics();
  const sectionRef = useRef(null);
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const leafletRef = useRef(null);
  const layerRef = useRef(null);

  const [nearView, setNearView] = useState(false);
  const [locations, setLocations] = useState([]);
  const [center, setCenter] = useState(getDefaultMapCenter());
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [mapState, setMapState] = useState('loading');
  // Kept apart so a retry that succeeds clears only its own message.
  const [dataError, setDataError] = useState('');
  const [mapError, setMapError] = useState('');

  const categoryLabel = (key) => {
    const meta = CATEGORY_META[key] || {};
    return meta.labelKey ? t(meta.labelKey, { defaultValue: meta.defaultLabel || key }) : key;
  };

  const filteredLocations = useMemo(
    () => locations.filter((location) => activeCategory === 'all' || location.category === activeCategory),
    [locations, activeCategory],
  );
  const hasVenue = locations.some((location) => location.category === 'venue');
  const categories = useMemo(() => {
    const available = new Set(locations.map((location) => location.category));
    return ['all', ...Object.keys(CATEGORY_META).filter((key) => key !== 'all' && available.has(key))];
  }, [locations]);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof window.IntersectionObserver !== 'function') {
      setNearView(true);
      return undefined;
    }
    const observer = new window.IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNearView(true);
        observer.disconnect();
      }
    }, { rootMargin: '600px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch('/content/convention-map-locations.json', { cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) throw new Error('MAP_DATA_LOAD_FAILED');
        return response.json();
      })
      .then((payload) => {
        if (!mounted) return;
        setLocations(normalizeLocations(payload));
        setDataError('');
        if (typeof payload.center?.lat === 'number' && typeof payload.center?.lng === 'number') setCenter(payload.center);
      })
      .catch(() => {
        if (mounted) setDataError(t('events.mapHub.errors.mapDataLoadFailed', { defaultValue: 'Unable to load convention map data.' }));
      })
      .finally(() => { if (mounted) setLoadingLocations(false); });
    return () => { mounted = false; };
  }, [t]);

  // Leaflet and the map, once the section is near the screen.
  useEffect(() => {
    if (!nearView || !mapRef.current || mapInstanceRef.current) return undefined;
    let canceled = false;
    import('leaflet')
      .then(({ default: L }) => {
        if (canceled || !mapRef.current || mapInstanceRef.current) return;
        const still = prefersReducedMotion();
        const start = getDefaultMapCenter();
        const map = L.map(mapRef.current, {
          center: [start.lat, start.lng],
          zoom: 11,
          scrollWheelZoom: false,
          zoomAnimation: !still,
          fadeAnimation: !still,
          markerZoomAnimation: !still,
        });
        // Tiles load on their own after this: if a whole view loads without a single tile, the
        // tile server is out of reach, so say so instead of leaving pins on a blank map.
        let tilesShown = 0;
        // The site sends "Referrer-Policy: same-origin"; OpenStreetMap's tile servers block requests
        // without a Referer, so the tiles alone send the site's origin (never the page path).
        L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION, referrerPolicy: 'strict-origin-when-cross-origin' })
          .on('tileload', () => { tilesShown += 1; setMapError(''); })
          .on('load', () => {
            if (!tilesShown) setMapError(t('events.mapHub.errors.mapsInitFailed', { defaultValue: 'The map failed to load.' }));
          })
          .addTo(map);
        leafletRef.current = L;
        mapInstanceRef.current = map;
        setMapError('');
        setMapState('ready');
      })
      .catch(() => {
        if (canceled) return;
        setMapState('error');
        setMapError(t('events.mapHub.errors.mapsInitFailed', { defaultValue: 'The map failed to load.' }));
      });
    return () => { canceled = true; };
  }, [nearView, t]);

  // Keep the map sized to its box (the grid changes between phone and desktop layouts).
  useEffect(() => {
    const node = mapRef.current;
    if (mapState !== 'ready' || !node || typeof window.ResizeObserver !== 'function') return undefined;
    const observer = new window.ResizeObserver(() => mapInstanceRef.current?.invalidateSize());
    observer.observe(node);
    return () => observer.disconnect();
  }, [mapState]);

  useEffect(() => () => {
    mapInstanceRef.current?.remove();
    mapInstanceRef.current = null;
  }, []);

  // Numbered pins, matching the list; each opens a popup with a directions link.
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    if (!L || !map || mapState !== 'ready') return;
    if (layerRef.current) layerRef.current.remove();
    const group = L.layerGroup().addTo(map);
    layerRef.current = group;
    const animate = !prefersReducedMotion();

    if (!filteredLocations.length) {
      map.setView([center.lat, center.lng], 11, { animate });
      return;
    }

    const points = filteredLocations.map((location, index) => {
      const pin = document.createElement('span');
      pin.className = styles.pin;
      pin.style.backgroundColor = PIN_COLORS[location.category] || 'var(--blue-700)';
      pin.style.color = PIN_TEXT[location.category] || '#ffffff';
      pin.textContent = String(index + 1);
      const icon = L.divIcon({ className: styles.pinIcon, html: pin.outerHTML, iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -18] });

      // Built with DOM nodes and textContent: place names never become HTML.
      const popup = document.createElement('div');
      popup.className = styles.popup;
      const name = document.createElement('strong');
      name.className = styles.popupName;
      name.textContent = location.name;
      const meta = document.createElement('span');
      meta.className = styles.popupMeta;
      meta.textContent = [categoryLabel(location.category), location.address].filter(Boolean).join(' · ');
      const link = document.createElement('a');
      link.className = styles.popupLink;
      link.href = buildGoogleDirectionsUrl(location);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = t('events.mapHub.revamp.directions');
      link.addEventListener('click', () => trackCTA('directions_click', 'convention_map', location.name));
      popup.append(name, meta, link);

      L.marker([location.lat, location.lng], { icon, title: location.name, alt: location.name, keyboard: true })
        .bindPopup(popup)
        .addTo(group);
      return [location.lat, location.lng];
    });

    if (points.length === 1) map.setView(points[0], 14, { animate });
    else map.fitBounds(points, { padding: [48, 48], animate });
    // categoryLabel reads t only; listing t covers it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredLocations, mapState, center, t, trackCTA, styles.pin, styles.pinIcon, styles.popup, styles.popupName, styles.popupMeta, styles.popupLink]);

  const searchOnGoogle = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query ? `${query} near ${venueAddressLine()}` : venueAddressLine())}`;
    trackCTA('map_search', 'convention_map', query || 'venue');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <section id={id} ref={sectionRef} className={styles.mapSection} aria-labelledby={`${id}-title`}>
      <div className={styles.head}>
        <Eyebrow as="span">{t('convention2027Page.revamp.mapEyebrow')}</Eyebrow>
        <h2 id={`${id}-title`} className={styles.h2}>{t('events.mapHub.revamp.title')}</h2>
        <p className={styles.lede}>{t('events.mapHub.revamp.lede')}</p>
      </div>
      <div className={styles.mapGrid}>
        <div className={styles.panel}>
          <form className={styles.search} role="search" onSubmit={searchOnGoogle}>
            <Field
              label={t('events.mapHub.revamp.searchLabel')}
              type="search"
              placeholder={t('events.mapHub.revamp.searchPlaceholder')}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            <Button type="submit" variant="secondary" size="md" className={styles.searchButton}>
              {t('events.mapHub.revamp.searchButton')}
            </Button>
            <p className={styles.hint}>{t('events.mapHub.revamp.searchHint')}</p>
          </form>
          <div className={styles.chips} role="group" aria-label={t('events.mapHub.revamp.categoriesLabel')}>
            {categories.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={activeCategory === key}
                className={mergeClasses(styles.chip, activeCategory === key && styles.chipOn)}
                onClick={() => {
                  setActiveCategory(key);
                  trackCTA('map_filter', 'convention_map', key);
                }}
              >
                {categoryLabel(key)}
              </button>
            ))}
          </div>
          <span className={styles.count} aria-live="polite">
            {t('events.mapHub.map.showingCount', { count: filteredLocations.length, defaultValue: `Showing ${filteredLocations.length} locations` })}
          </span>
          <ol className={styles.list}>
            {filteredLocations.map((location, index) => (
              <li key={location.id || `${location.name}-${index}`} className={styles.item}>
                <span className={styles.num} style={{ backgroundColor: PIN_COLORS[location.category] || 'var(--blue-700)', color: PIN_TEXT[location.category] || '#ffffff' }} aria-hidden="true">
                  {index + 1}
                </span>
                <span className={styles.itemText}>
                  <b className={styles.itemName}>{location.name}</b>
                  <span className={styles.itemMeta}>{categoryLabel(location.category)}{location.address ? ` · ${location.address}` : ''}</span>
                </span>
                <a
                  className={styles.directions}
                  href={buildGoogleDirectionsUrl(location)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t('events.mapHub.revamp.directions')}: ${location.name}`}
                  onClick={() => trackCTA('directions_click', 'convention_map', location.name)}
                >
                  {t('events.mapHub.revamp.directions')}
                </a>
              </li>
            ))}
          </ol>
          {!loadingLocations && !hasVenue && <p className={styles.pending}>{t('events.mapHub.revamp.venuePending')}</p>}
        </div>

        <div className={styles.mapBox}>
          <div ref={mapRef} className={styles.mapCanvas} role="region" aria-label={t('events.mapHub.map.ariaLabel', { defaultValue: 'Conference locations map' })} />
          {(loadingLocations || (mapState === 'loading' && !mapError && !dataError)) && (
            <div className={styles.mapOverlay}>
              <Spinner size="medium" label={t('events.mapHub.map.initializing', { defaultValue: 'Loading the map…' })} />
            </div>
          )}
          {!loadingLocations && (dataError || mapError) && (
            <div className={styles.mapOverlay} role="status"><Text>{dataError || mapError}</Text></div>
          )}
        </div>
      </div>
    </section>
  );
}

export default ConferenceMap;
