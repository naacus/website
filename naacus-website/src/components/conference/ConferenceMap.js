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

const PIN_COLORS = { venue: 'var(--blue-950)', hotel: 'var(--blue-700)', restaurant: 'var(--indigo-600)', church: 'var(--sun-300)', airport: 'var(--leaf-500)', transport: 'var(--leaf-500)', parking: 'var(--leaf-500)', service: 'var(--blue-700)' };
const PIN_TEXT = { venue: 'var(--sun-300)', church: 'var(--blue-950)', airport: 'var(--blue-950)', transport: 'var(--blue-950)', parking: 'var(--blue-950)' };

// Category filters for the places around the venue; the venue itself is always shown.
const CATEGORY_META = {
  venue: { labelKey: 'events.mapHub.categories.venue', defaultLabel: 'Venues' },
  church: { labelKey: 'events.mapHub.categories.church', defaultLabel: 'Churches' },
  hotel: { labelKey: 'events.mapHub.categories.hotel', defaultLabel: 'Hotels' },
  airport: { labelKey: 'events.mapHub.categories.airport', defaultLabel: 'Airports' },
  parking: { labelKey: 'events.mapHub.categories.parking', defaultLabel: 'Parking' },
  transport: { labelKey: 'events.mapHub.categories.transport', defaultLabel: 'Transit' },
  restaurant: { labelKey: 'events.mapHub.categories.restaurant', defaultLabel: 'Restaurants' },
  service: { labelKey: 'events.mapHub.categories.service', defaultLabel: 'Services' },
};

// One height for the panel and the map on desktop, so both fit on screen under the sticky header.
// --map-offset: anything else pinned under the header (the page's "On this page" bar).
const DESK_HEIGHT = 'clamp(360px, calc(100vh - var(--header-height) - var(--map-offset, 0px) - 48px), 820px)';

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
  // overflow visible: App.css hides overflow on every <section>, which would stop the map sticking on phones.
  mapSection: { ...shorthands.overflow('visible'), ...shorthands.padding('88px', '0', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0', '0') } },
  mapGrid: {
    ...lwrap,
    display: 'grid',
    gridTemplateColumns: '380px minmax(0,1fr)',
    ...shorthands.gap('24px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('16px') },
  },
  panel: {
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('16px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('10px'),
    backgroundColor: '#ffffff',
    boxSizing: 'border-box',
    // Desktop: the panel and the map share one height that fits the screen; only the list scrolls.
    height: DESK_HEIGHT,
    '@media (max-width: 960px)': { height: 'auto' },
    '@media (max-width: 768px)': { ...shorthands.padding('16px') },
  },
  // The part of the panel that scrolls on desktop: the places, the "more" groups and the search.
  scroller: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('10px'),
    ...shorthands.margin('0', '-8px'),
    ...shorthands.padding('0', '8px', '4px'),
    // A visible scrollbar, so it is clear the list scrolls.
    scrollbarWidth: 'thin',
    scrollbarColor: 'var(--blue-300, #9db4e0) transparent',
    '@media (max-width: 960px)': { overflowY: 'visible' },
  },
  scrollWrap: { position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
  // Shadow and "more below" button at the bottom of the list while there is more to see (desktop only).
  moreBelow: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: '64px', pointerEvents: 'none',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: '6px',
    backgroundImage: 'linear-gradient(to bottom, rgba(255,255,255,0), #ffffff 70%)',
    '@media (max-width: 960px)': { display: 'none' },
  },
  moreBelowBtn: {
    pointerEvents: 'auto', fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', ...shorthands.gap('6px'),
    minHeight: '32px', ...shorthands.padding('0', '14px'), ...shorthands.borderRadius('999px'), ...shorthands.border('none'),
    backgroundColor: 'var(--blue-950)', color: '#ffffff', fontSize: '13px', fontWeight: 600, cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(4,26,71,0.25)',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  topShade: {
    position: 'absolute', left: 0, right: 0, top: 0, height: '14px', pointerEvents: 'none', zIndex: 1,
    backgroundImage: 'linear-gradient(to top, rgba(255,255,255,0), rgba(4,26,71,0.08))',
    '@media (max-width: 960px)': { display: 'none' },
  },
  search: { display: 'flex', flexDirection: 'column', ...shorthands.gap('10px'), ...shorthands.margin('0') },
  searchButton: { width: '100%' },
  hint: { ...shorthands.margin('0'), fontSize: '12.5px', lineHeight: 1.45, color: 'var(--ink-muted)' },
  // Desktop: one slim segmented bar. Phones: wrapped 44px chips.
  chips: { flexShrink: 0,
    display: 'grid', gridTemplateColumns: 'repeat(5, auto)',
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'), ...shorthands.borderRadius('10px'), ...shorthands.overflow('hidden'),
    '@media (max-width: 768px)': { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('6px'), ...shorthands.border('none'), ...shorthands.borderRadius('0'), ...shorthands.overflow('visible') },
  },
  chip: {
    fontFamily: 'inherit',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.border('none'),
    // Dividers between segments (not before the first).
    ':not(:first-child)': { ...shorthands.borderLeft('1px', 'solid', 'var(--line-control)') },
    ...shorthands.padding('0', '6px'),
    minHeight: '32px',
    fontSize: '12px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    color: 'var(--ink-body)',
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    ':hover': { backgroundColor: 'var(--surface-paper)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '-3px' },
    '@media (max-width: 768px)': {
      minHeight: '44px', ...shorthands.padding('0', '14px'), fontSize: '14px', fontWeight: 500,
      ...shorthands.border('1.5px', 'solid', 'var(--line-control)'), ...shorthands.borderRadius('999px'),
    },
  },
  venueCard: { flexShrink: 0, display: 'flex', ...shorthands.gap('10px'), alignItems: 'center', backgroundColor: 'var(--surface-paper)', ...shorthands.borderRadius('14px'), ...shorthands.padding('8px', '10px') },
  routesLabel: { flexShrink: 0, fontWeight: 600, fontSize: '12px', letterSpacing: '0.02em', color: 'var(--ink-muted)', marginBottom: '-4px' },
  // Fixed height so the list below does not jump when the hint becomes the route count.
  countRow: { flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.gap('12px'), height: '40px', '@media (max-width: 768px)': { height: '48px' } },
  clear: {
    fontFamily: 'inherit', backgroundColor: 'transparent', ...shorthands.border('none'), color: 'var(--blue-700)', fontWeight: 600, fontSize: '13px',
    minHeight: '32px', '@media (max-width: 768px)': { minHeight: '44px' }, ...shorthands.padding('0', '4px'), cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  pick: {
    flexGrow: 1, minWidth: 0, display: 'flex', ...shorthands.gap('10px'), alignItems: 'center', textAlign: 'left', fontFamily: 'inherit', color: 'inherit',
    backgroundColor: 'transparent', ...shorthands.border('none'), ...shorthands.padding('4px'), ...shorthands.margin('-4px'), ...shorthands.borderRadius('10px'),
    minHeight: '36px', '@media (max-width: 768px)': { minHeight: '44px' }, cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  pickOn: { backgroundColor: 'var(--surface-mist)' },
  numOn: { boxShadow: '0 0 0 3px #ffffff, 0 0 0 5px var(--blue-700)' },
  routeTime: { fontSize: '12.5px', fontWeight: 600, color: 'var(--blue-700)' },
  pinOn: { outline: '3px solid var(--blue-700)', outlineOffset: '2px' },
  badge: { alignSelf: 'flex-start', fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#6b5a00', backgroundColor: 'var(--sun-50)', ...shorthands.padding('1px', '7px'), ...shorthands.borderRadius('999px') },
  more: {
    fontFamily: 'inherit', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', minHeight: '40px', '@media (max-width: 768px)': { minHeight: '44px' }, textAlign: 'left',
    backgroundColor: 'transparent', ...shorthands.border('none'), borderBottom: '1px solid var(--line-warm)', ...shorthands.padding('0'),
    fontSize: '14px', fontWeight: 600, color: 'var(--blue-700)', cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  dot: { flexShrink: 0, width: '12px', height: '12px', ...shorthands.borderRadius('50%'), ...shorthands.margin('0', '7px') },
  dotOn: { boxShadow: '0 0 0 3px #ffffff, 0 0 0 5px var(--blue-700)' },
  smallPin: { display: 'block', width: '18px', height: '18px', ...shorthands.borderRadius('50%'), ...shorthands.border('3px', 'solid', '#ffffff'), boxShadow: '0 1px 5px rgba(0,0,0,0.35)', boxSizing: 'border-box' },
  // The venue: a gold star on navy, always on top of the other pins.
  venueTag: {
    width: '34px', height: '34px', display: 'grid', placeItems: 'center', ...shorthands.borderRadius('50%'), boxSizing: 'border-box',
    backgroundColor: 'var(--blue-950)', color: 'var(--sun-300)', ...shorthands.border('3px', 'solid', '#ffffff'),
    fontSize: '16px', lineHeight: 1, boxShadow: '0 2px 8px rgba(0,0,0,0.35)',
  },
  chipOn: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.borderColor('var(--blue-950)'), ':hover': { backgroundColor: 'var(--blue-900, #0a2a66)' } },
  count: { fontSize: '12.5px', lineHeight: 1.4, color: 'var(--ink-muted)' },
  list: { listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), borderTop: '1px solid var(--line-warm)' },
  item: { display: 'flex', alignItems: 'center', ...shorthands.gap('10px'), ...shorthands.padding('8px', '0'), borderBottom: '1px solid var(--line-warm)' },
  num: { flexShrink: 0, width: '26px', height: '26px', ...shorthands.borderRadius('50%'), display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: '12.5px' },
  itemText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('2px'), flexGrow: 1, minWidth: 0 },
  itemName: { color: 'var(--blue-950)', fontSize: '14px', lineHeight: 1.3 },
  itemMeta: { fontSize: '12.5px', lineHeight: 1.4, color: 'var(--ink-muted)' },
  directions: {
    alignSelf: 'center',
    fontSize: '13px',
    fontWeight: 600,
    color: 'var(--blue-700)',
    textDecoration: 'none',
    minHeight: '36px', '@media (max-width: 768px)': { minHeight: '44px' },
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.padding('0', '4px'),
    ':hover': { textDecoration: 'underline' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  pending: { ...shorthands.margin('0'), fontSize: '14px', lineHeight: 1.55, color: 'var(--ink-muted)' },
  // Phones: the map first, then the list.
  mapBox: {
    position: 'sticky',
    top: 'calc(var(--header-height) + var(--map-offset, 0px) + 16px)',
    height: DESK_HEIGHT,
    ...shorthands.borderRadius('24px'),
    overflow: 'hidden',
    backgroundColor: '#eef1e6',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    // Phones: the map sits first and stays at the top of the screen while the list scrolls under it.
    '@media (max-width: 960px)': { order: -1, top: 'calc(var(--header-height) + var(--map-offset, 0px))', height: '42vh', minHeight: '260px', zIndex: 2, boxShadow: '0 6px 16px rgba(4,26,71,0.12)' },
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
});

function normalizeLocations(payload) {
  if (!payload || !Array.isArray(payload.locations)) return [];
  return payload.locations.filter((location) => typeof location.lat === 'number' && typeof location.lng === 'number' && location.category);
}

// Google's encoded polyline format (precision 5), as the route planner returns it.
export function decodePolyline(encoded = '') {
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    for (let axis = 0; axis < 2; axis += 1) {
      let shift = 0;
      let result = 0;
      let byte;
      do {
        byte = encoded.charCodeAt(index) - 63;
        index += 1;
        result |= (byte & 31) << shift;
        shift += 5;
      } while (byte >= 32 && index < encoded.length);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += delta; else lng += delta;
    }
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

// Places the committee gave (and African restaurants) are featured; the others are "nearby" extras.
const isFeatured = (location) => location.featured !== false;
// Shown before anyone chooses a category: the key places only.
const DEFAULT_CATEGORIES = ['church', 'hotel', 'airport', 'transport'];

const toggle = (set, key) => {
  const next = new Set(set);
  if (next.has(key)) next.delete(key); else next.add(key);
  return next;
};

const prefersReducedMotion = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The conference map section of the 2027 page: places with directions beside an OpenStreetMap map.
 * Leaflet loads only once the section comes near the screen.
 */
function ConferenceMap({ id = 'map', stickyOffset = '0px' }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const { trackCTA } = useAnalytics();
  const sectionRef = useRef(null);
  const scrollerRef = useRef(null);
  const [scrollState, setScrollState] = useState({ above: false, below: false });
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const leafletRef = useRef(null);
  const layerRef = useRef(null);

  const [nearView, setNearView] = useState(false);
  const [locations, setLocations] = useState([]);
  const [center, setCenter] = useState(getDefaultMapCenter());
  // Categories and places chosen for routes; both allow several at once.
  const [chosenCategories, setChosenCategories] = useState(() => new Set());
  const [chosenPlaces, setChosenPlaces] = useState(() => new Set());
  const [openGroups, setOpenGroups] = useState(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [mapState, setMapState] = useState('loading');
  // Kept apart so a retry that succeeds clears only its own message.
  const [dataError, setDataError] = useState('');
  const [mapError, setMapError] = useState('');

  const categoryLabelOne = (key) => t(`events.mapHub.revamp.routes.one.${key}`, { defaultValue: '' }) || categoryLabel(key);
  const categoryLabel = (key) => {
    const meta = CATEGORY_META[key] || {};
    return meta.labelKey ? t(meta.labelKey, { defaultValue: meta.defaultLabel || key }) : key;
  };

  const venue = locations.find((location) => location.category === 'venue') || null;
  const hasVenue = Boolean(venue);
  const places = useMemo(() => locations.filter((location) => location.category !== 'venue'), [locations]);
  const categories = useMemo(() => {
    const available = new Set(places.map((location) => location.category));
    return Object.keys(CATEGORY_META).filter((key) => key !== 'venue' && available.has(key));
  }, [places]);
  // Places shown: everything in the chosen categories, or the key places when none is chosen.
  const shownLocations = useMemo(
    () => (chosenCategories.size
      ? places.filter((location) => chosenCategories.has(location.category))
      : places.filter((location) => isFeatured(location) && DEFAULT_CATEGORIES.includes(location.category))),
    [places, chosenCategories],
  );
  // Featured places are numbered in the list and on the map; the others sit in "More … nearby" groups.
  const filteredLocations = useMemo(() => shownLocations.filter(isFeatured), [shownLocations]);
  const moreGroups = useMemo(() => categories
    .map((key) => ({ key, items: shownLocations.filter((location) => location.category === key && !isFeatured(location)) }))
    .filter((group) => group.items.length), [categories, shownLocations]);
  // Routes drawn: the chosen places; otherwise the featured places of the chosen categories.
  const routedLocations = useMemo(() => {
    const withRoute = shownLocations.filter((location) => location.route?.polyline);
    if (chosenPlaces.size) return withRoute.filter((location) => chosenPlaces.has(location.id));
    return chosenCategories.size ? withRoute.filter(isFeatured) : [];
  }, [shownLocations, chosenPlaces, chosenCategories]);
  const placeMeta = (location) => {
    const cuisines = (location.cuisine || []).filter((key) => !(key === 'african' && location.category === 'restaurant')).map((key) => t(`events.mapHub.revamp.routes.cuisines.${key}`, { defaultValue: '' })).filter(Boolean);
    const kind = location.category === 'restaurant' && isFeatured(location) ? t('events.mapHub.revamp.routes.african') : categoryLabelOne(location.category);
    return [kind, cuisines.join(', '), location.address].filter(Boolean).join(' · ');
  };
  const milesFormat = useMemo(() => new Intl.NumberFormat(i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 }), [i18n.resolvedLanguage]);
  const routeText = (route) => (route ? t('events.mapHub.revamp.routes.time', { minutes: Math.round(route.seconds / 60), miles: milesFormat.format(route.meters / 1609.344) }) : '');
  const chooseCategory = (key) => {
    setChosenCategories((current) => toggle(current, key));
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
    setChosenPlaces(new Set());
    trackCTA('map_filter', 'convention_map', key);
  };
  const choosePlace = (location) => {
    setChosenPlaces((current) => toggle(current, location.id));
    trackCTA('map_route', 'convention_map', location.name);
  };
  // The place whose map pin was activated, so its new pin gets focus back after the redraw.
  const refocusPlaceRef = useRef(null);
  const choosePlaceRef = useRef(choosePlace);
  choosePlaceRef.current = choosePlace;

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

  // Pins act like the list buttons: click, Enter or Space shows or hides that place's route.
  const activatePin = (location) => {
    refocusPlaceRef.current = location.id;
    choosePlaceRef.current(location);
  };
  const activatePinByKey = (event, location) => {
    const key = event.originalEvent?.key;
    if (key !== 'Enter' && key !== ' ') return;
    event.originalEvent.preventDefault();
    activatePin(location);
  };
  const pinHandlersRef = useRef({ click: activatePin, key: activatePinByKey });
  pinHandlersRef.current = { click: activatePin, key: activatePinByKey };

  // The venue, the numbered pins (matching the list) and the routes to the venue.
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    if (!L || !map || mapState !== 'ready') return;
    if (layerRef.current) layerRef.current.remove();
    const group = L.layerGroup().addTo(map);
    layerRef.current = group;
    const animate = !prefersReducedMotion();
    const points = [];
    const refocus = [];
    // Pins are toggle buttons for screen readers too, like the list buttons.
    const announcePin = (marker, location) => {
      const element = marker.getElement();
      if (!element) return;
      element.setAttribute('role', 'button');
      element.setAttribute('aria-pressed', String(chosenPlaces.has(location.id)));
      element.setAttribute('aria-label', location.name);
    };
    // The map frames the routes when there are some, otherwise the places shown.
    const routePoints = [];

    routedLocations.forEach((location) => {
      const line = decodePolyline(location.route.polyline);
      L.polyline(line, { color: '#ffffff', weight: 9, opacity: 0.95, interactive: false }).addTo(group);
      L.polyline(line, { color: '#0047B9', weight: 5, interactive: false }).addTo(group);
      routePoints.push(...line);
    });

    if (venue) {
      // Built with DOM nodes and textContent: names never become HTML.
      const tag = document.createElement('span');
      tag.className = styles.venueTag;
      const star = document.createElement('span');
      star.setAttribute('aria-hidden', 'true');
      star.textContent = '★';
      tag.append(star);
      L.marker([venue.lat, venue.lng], {
        icon: L.divIcon({ className: styles.pinIcon, html: tag.outerHTML, iconSize: [34, 34], iconAnchor: [17, 17] }),
        title: venue.name,
        alt: venue.name,
        keyboard: false,
        zIndexOffset: 1000,
      }).addTo(group);
      points.push([venue.lat, venue.lng]);
    }

    filteredLocations.forEach((location, index) => {
      const pin = document.createElement('span');
      pin.className = mergeClasses(styles.pin, chosenPlaces.has(location.id) && styles.pinOn);
      pin.style.backgroundColor = PIN_COLORS[location.category] || 'var(--blue-700)';
      pin.style.color = PIN_TEXT[location.category] || '#ffffff';
      pin.textContent = String(index + 1);
      const icon = L.divIcon({ className: styles.pinIcon, html: pin.outerHTML, iconSize: [32, 32], iconAnchor: [16, 16] });
      const marker = L.marker([location.lat, location.lng], { icon, title: location.name, alt: location.name, keyboard: true })
        .on('click', () => pinHandlersRef.current.click(location))
        .on('keydown', (event) => pinHandlersRef.current.key(event, location))
        .addTo(group);
      announcePin(marker, location);
      if (refocusPlaceRef.current === location.id) refocus.push(marker);
      points.push([location.lat, location.lng]);
    });

    shownLocations.filter((location) => !isFeatured(location)).forEach((location) => {
      let marker = null;
      const dot = document.createElement('span');
      dot.className = mergeClasses(styles.smallPin, chosenPlaces.has(location.id) && styles.pinOn);
      dot.style.backgroundColor = PIN_COLORS[location.category] || 'var(--blue-700)';
      marker = L.marker([location.lat, location.lng], {
        icon: L.divIcon({ className: styles.pinIcon, html: dot.outerHTML, iconSize: [18, 18], iconAnchor: [9, 9] }),
        title: location.name,
        alt: location.name,
        keyboard: true,
      })
        .on('click', () => pinHandlersRef.current.click(location))
        .on('keydown', (event) => pinHandlersRef.current.key(event, location))
        .addTo(group);
      announcePin(marker, location);
      if (refocusPlaceRef.current === location.id) refocus.push(marker);
      points.push([location.lat, location.lng]);
    });

    // Keyboard users keep their place: the pin they pressed is focused again (without scrolling the page).
    if (refocus.length) {
      refocus[0].getElement()?.focus({ preventScroll: true });
      refocusPlaceRef.current = null;
    }
    const frame = routePoints.length ? [...routePoints, ...(venue ? [[venue.lat, venue.lng]] : [])] : points;
    if (!frame.length) map.setView([center.lat, center.lng], 11, { animate });
    else if (frame.length === 1) map.setView(frame[0], 14, { animate });
    else map.fitBounds(frame, { padding: [48, 48], maxZoom: 14, animate });
  }, [filteredLocations, shownLocations, routedLocations, chosenPlaces, venue, mapState, center, styles.pin, styles.pinOn, styles.smallPin, styles.pinIcon, styles.venueTag]);

  const searchOnGoogle = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query ? `${query} near ${venueAddressLine()}` : venueAddressLine())}`;
    // Never the typed text (it can be an address): only whether something was typed.
    trackCTA('map_search', 'convention_map', query ? 'search' : 'venue');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function measureScroll() {
    const el = scrollerRef.current;
    if (!el) return;
    const scrolls = el.scrollHeight > el.clientHeight + 4;
    const above = scrolls && el.scrollTop > 4;
    const below = scrolls && el.scrollTop + el.clientHeight < el.scrollHeight - 96;
    setScrollState((current) => (current.above === above && current.below === below ? current : { above, below }));
  }
  // Re-check whenever the list changes size (categories, "more" groups, window size).
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => measureScroll());
    observer.observe(el);
    Array.from(el.children).forEach((child) => observer.observe(child));
    measureScroll();
    return () => observer.disconnect();
  });

  return (
    <section id={id} ref={sectionRef} className={styles.mapSection} aria-labelledby={`${id}-title`}>
      <div className={styles.head}>
        <Eyebrow as="span">{t('convention2027Page.revamp.mapEyebrow')}</Eyebrow>
        <h2 id={`${id}-title`} className={styles.h2}>{t('events.mapHub.revamp.title')}</h2>
        <p className={styles.lede}>{t('events.mapHub.revamp.lede')}</p>
      </div>
      <div className={styles.mapGrid}>
        <div className={styles.panel}>
          {venue && (
            <div className={styles.venueCard}>
              <span className={styles.num} style={{ backgroundColor: 'var(--blue-950)', color: 'var(--sun-300)' }} aria-hidden="true">★</span>
              <span className={styles.itemText}>
                <b className={styles.itemName}>{t('events.mapHub.revamp.routes.venue')}</b>
                <span className={styles.itemMeta}>{venue.address}</span>
              </span>
              <a
                className={styles.directions}
                href={buildGoogleDirectionsUrl(venue)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${t('events.mapHub.revamp.directions')}: ${venue.name}`}
                onClick={() => trackCTA('directions_click', 'convention_map', venue.name)}
              >
                {t('events.mapHub.revamp.directions')}
              </a>
            </div>
          )}
          <span id={`${id}-routes`} className={styles.routesLabel}>{t('events.mapHub.revamp.routes.title')}</span>
          <div className={styles.chips} role="group" aria-labelledby={`${id}-routes`}>
            {categories.map((key) => {
              const on = chosenCategories.has(key);
              return (
                <button key={key} type="button" aria-pressed={on} className={mergeClasses(styles.chip, on && styles.chipOn)} onClick={() => chooseCategory(key)}>
                  {categoryLabel(key)}
                </button>
              );
            })}
          </div>
          <div className={styles.countRow}>
            <span className={styles.count} aria-live="polite">
              {routedLocations.length
                ? t('events.mapHub.revamp.routes.count', { count: routedLocations.length })
                : t('events.mapHub.revamp.routes.hint')}
            </span>
            {(chosenCategories.size > 0 || chosenPlaces.size > 0) && (
              <button type="button" className={styles.clear} onClick={() => { setChosenCategories(new Set()); setChosenPlaces(new Set()); }}>
                {t('events.mapHub.revamp.routes.clear')}
              </button>
            )}
          </div>
          <div className={styles.scrollWrap}>
          {scrollState.above && <span className={styles.topShade} aria-hidden="true" />}
          <div className={styles.scroller} ref={scrollerRef} onScroll={measureScroll}>
          <ol className={styles.list}>
            {filteredLocations.map((location, index) => {
              const on = chosenPlaces.has(location.id);
              return (
                <li key={location.id || `${location.name}-${index}`} className={styles.item}>
                  <button type="button" aria-pressed={on} className={mergeClasses(styles.pick, on && styles.pickOn)} onClick={() => choosePlace(location)}>
                    <span className={mergeClasses(styles.num, on && styles.numOn)} style={{ backgroundColor: PIN_COLORS[location.category] || 'var(--blue-700)', color: PIN_TEXT[location.category] || '#ffffff' }} aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className={styles.itemText}>
                      <b className={styles.itemName}>{location.name}</b>
                      {location.category === 'hotel' && chosenCategories.has('hotel') && <span className={styles.badge}>{t('events.mapHub.revamp.routes.featured')}</span>}
                      <span className={styles.itemMeta}>{placeMeta(location)}</span>
                      {location.route && <span className={styles.routeTime}>{routeText(location.route)}</span>}
                    </span>
                  </button>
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
              );
            })}
          </ol>
          {moreGroups.map(({ key, items }) => {
            const open = openGroups.has(key);
            return (
              <div key={key}>
                <button type="button" className={styles.more} aria-expanded={open} aria-controls={`${id}-more-${key}`} onClick={() => setOpenGroups((current) => toggle(current, key))}>
                  <span>{t(`events.mapHub.revamp.routes.more.${key}`, { count: items.length })}</span>
                  <span aria-hidden="true">{open ? '−' : '+'}</span>
                </button>
                <ul id={`${id}-more-${key}`} className={styles.list} hidden={!open} style={{ borderTop: 'none' }}>
                  {items.map((location) => {
                    const on = chosenPlaces.has(location.id);
                    return (
                      <li key={location.id} className={styles.item}>
                        <button type="button" aria-pressed={on} className={mergeClasses(styles.pick, on && styles.pickOn)} onClick={() => choosePlace(location)}>
                          <span className={mergeClasses(styles.dot, on && styles.dotOn)} style={{ backgroundColor: PIN_COLORS[location.category] || 'var(--blue-700)' }} aria-hidden="true" />
                          <span className={styles.itemText}>
                            <b className={styles.itemName}>{location.name}</b>
                            <span className={styles.itemMeta}>{placeMeta(location)}</span>
                            {location.route && <span className={styles.routeTime}>{routeText(location.route)}</span>}
                          </span>
                        </button>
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
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {!loadingLocations && !hasVenue && <p className={styles.pending}>{t('events.mapHub.revamp.venuePending')}</p>}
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
          </div>
          {scrollState.below && (
            <div className={styles.moreBelow}>
              <button type="button" className={styles.moreBelowBtn} tabIndex={-1} onClick={() => scrollerRef.current?.scrollBy({ top: scrollerRef.current.clientHeight * 0.8, behavior: reducedMotion() ? 'auto' : 'smooth' })}>
                {t('events.mapHub.revamp.routes.scrollMore')} <span aria-hidden="true">↓</span>
              </button>
            </div>
          )}
          </div>
        </div>

        <div className={styles.mapBox} style={{ '--map-offset': stickyOffset }}>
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
