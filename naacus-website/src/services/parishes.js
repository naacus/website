// Finding a parish: a ZIP code (Zippopotam.us) or a city (OpenStreetMap Nominatim) gives a point,
// then the U.S. parish directory (updateparishdata.org) lists the nearest parishes. Only the place
// typed is sent, never anything about the person. The parish then sets diocese, state, city and ZIP.

import { fold, findDiocese, stateCode } from './outreach';

/** { lat, lon } for a 5-digit ZIP code or a U.S. city name; null when not found. */
export async function locate(query) {
  const q = String(query || '').trim();
  if (!q) return null;
  try {
    if (/^\d{5}$/.test(q)) {
      const res = await fetch(`https://api.zippopotam.us/us/${q}`);
      if (!res.ok) return null;
      const place = (await res.json()).places?.[0];
      return place ? { lat: Number(place.latitude), lon: Number(place.longitude) } : null;
    }
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const hit = (await res.json())[0];
    return hit ? { lat: Number(hit.lat), lon: Number(hit.lon) } : null;
  } catch {
    return null;
  }
}

/** The 30 nearest parishes: { id, name, city, zip, state (code), dioceseName, dioceseType }. */
export async function nearbyParishes({ lat, lon }) {
  try {
    const res = await fetch(`https://apiv4.updateparishdata.org/Churchs/?lat=${lat}&long=${lon}&pg=1`);
    if (!res.ok) return [];
    const data = await res.json();
    return (Array.isArray(data) ? data : []).map((c) => ({
      id: String(c.id || ''),
      name: String(c.name || '').trim(),
      city: String(c.church_address_city_name || '').trim(),
      zip: String(c.church_address_postal_code || '').trim().slice(0, 5),
      state: stateCode(c.church_address_providence_name),
      dioceseName: String(c.diocese_name || ''),
      dioceseType: String(c.diocese_type_name || ''),
    })).filter((p) => p.name);
  } catch {
    return [];
  }
}

// The parish directory names Eastern Catholic eparchies and the military archdiocese differently
// from the official list: "<its name> [<rite>]" → official name.
const ALIASES = {
  'military services of the united states military archdiocese': 'Archdiocese for the Military Services, USA',
  'holy protection of mary of phoenix ruthenian': 'Byzantine Catholic Eparchy of Phoenix',
  'passaic ruthenian': 'Byzantine Catholic Eparchy of Passaic',
  'pittsburgh ruthenian': 'Byzantine Catholic Archeparchy of Pittsburgh',
  'parma ruthenian': 'Eparchy of Parma',
  'newton greek melkite': 'Eparchy of Newton',
  'our lady of lebanon of los angeles maronite': 'Maronite Catholic Eparchy of Our Lady of Lebanon of Los Angeles',
  'saint maron of brooklyn maronite': 'Eparchy of St. Maron of Brooklyn',
  'our lady of nareg in glendale armenian': 'Armenian Catholic Eparchy of Our Lady of Nareg in the United States of America and Canada',
  'philadelphia ukrainian': 'Ukrainian Catholic Archeparchy of Philadelphia',
  'saint nicholas of chicago ukrainian': 'Ukrainian Catholic Eparchy of Chicago',
  'saint josaphat in parma ukrainian': 'Ukrainian Catholic Eparchy of Saint Josaphat in Parma',
  'stamford ukrainian': 'Ukrainian Catholic Eparchy of Stamford',
  'saint george s in canton romanian': 'Eparchy of St. George in Canton for the Romanians',
  'saint thomas the apostle of detroit chaldean': 'Chaldean Catholic Eparchy of Saint Thomas the Apostle of Detroit',
  'saint peter the apostle of san diego chaldean': 'Chaldean Catholic Eparchy of Saint Peter The Apostle',
  'saint thomas of chicago syro malabar': 'St. Thomas Syro-Malabar Catholic Eparchy of Chicago',
  'our lady of deliverance of newark syriac': 'Syriac Catholic Eparchy of Our Lady of Deliverance in the United States',
  'chair of saint peter': 'Personal Ordinariate of the Chair of Saint Peter',
};

/** The official diocese of a parish from the directory, or null (the person then chooses it). */
export function dioceseOfParish(list, parish) {
  const alias = ALIASES[fold(parish.dioceseName)];
  if (alias) return findDiocese(list, alias);
  if (/\[/.test(parish.dioceseName)) return null; // another Eastern Catholic name: let the person choose
  const name = parish.dioceseName.replace(/\s*\(.*?\)\s*/g, ' ').trim(); // "Santa Fe (New Mexico)"
  const type = /arch/i.test(parish.dioceseType) ? 'Archdiocese' : 'Diocese';
  return findDiocese(list, `${type} of ${name}`) || findDiocese(list, `Diocese of ${name}`) || findDiocese(list, `Archdiocese of ${name}`);
}
