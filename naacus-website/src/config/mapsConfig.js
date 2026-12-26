// Neumann University, Aston, PA: venue of the NAACUS 2027 National Conference.
const FALLBACK_CENTER = { lat: 39.87556, lng: -75.44047 };

export function getDefaultMapCenter() {
  return FALLBACK_CENTER;
}

export function buildGoogleDirectionsUrl(location) {
  if (!location) {
    return 'https://www.google.com/maps';
  }

  if (typeof location.lat === 'number' && typeof location.lng === 'number') {
    return `https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`;
  }

  const query = encodeURIComponent(location.address || location.name || 'NAACUS 2027 National Conference');
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}
