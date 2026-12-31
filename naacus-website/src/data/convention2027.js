// Canonical record for the NAACUS 2027 National Conference.
// Every surface (homepage, /2027, /events, announcement bar, JSON-LD, .ics) reads from here.
// Optional blocks stay null/empty until owners supply verified content; the page renders a
// block only when its data exists AND its readiness flag in src/config/featureFlags.js is on.

export const convention2027 = {
  id: 'upcoming-2027-convention',
  title: 'NAACUS 2027 National Conference',
  pagePath: '/2027',
  startDate: '2027-07-29',
  endDate: '2027-08-01',
  location: 'Neumann University, Aston, Pennsylvania',
  // The conference's name and identity stay "Philadelphia"; the venue is in the Philadelphia area.
  city: 'Philadelphia',
  region: 'PA',
  country: 'US',
  format: 'in-person',
  // General NAACUS inbox until the committee publishes a dedicated convention address.
  contactEmail: 'info@naacus.org',
  // The site's own registration form (api/ + /2027/register). Shown only with the switch on.
  registrationUrl: '/2027/register',
  // Image used for link previews and structured data. Replace with the 1200x630 event banner when exported.
  shareImage: '/images/naacus-logo.jpg',
  schedule: [
    {
      id: 'national-convention',
      startDate: '2027-07-29',
      endDate: '2027-08-01',
      translationKey: 'conference2027.schedule.nationalConvention',
    },
  ],
  // Given by the committee in December 2026; text in conference2027.theme (EN/FR).
  theme: { translationKey: 'conference2027.theme' },
  // Confirmed by the committee in December 2026.
  venue: {
    name: 'Neumann University',
    address: '1 Neumann Dr',
    locality: 'Aston',
    postalCode: '19014',
    lat: 39.87556,
    lng: -75.44047,
  },
  hotel: null, // { name, bookingUrl, cutoffDate }
  // Where to stay, from the committee (December 2026). Rates and booking come when registration opens.
  // `key` names the translated label and note under convention2027Page.stay.
  accommodation: [
    { id: 'neumann-residence', key: 'residence', kind: 'campus', address: '1 Neumann Dr, Aston, PA 19014', lat: 39.87556, lng: -75.44047 },
    { id: 'hampton-chadds-ford', name: 'Hampton Inn & Suites Chadds Ford', kind: 'hotel', address: '40 State Farm Dr, Glen Mills, PA 19342', lat: 39.88346, lng: -75.54105 },
    { id: 'best-western-concordville', name: 'Best Western Plus Concordville Hotel', kind: 'hotel', address: '675 Conchester Hwy, Glen Mills, PA 19342', lat: 39.88471, lng: -75.52421 },
  ],
  registration: null, // { url, opensOn, closesOn, tiers: [] }
  programme: [],
  // Speakers and the FAQ come from the committee's SharePoint lists: src/data/websiteContent.json,
  // refreshed at every build (scripts/fetch-website-content.js).
  sponsors: [],
};

const parseCalendarDate = (value) => new Date(`${value}T00:00:00Z`);

export const formatConventionDateRange = (startDate, endDate, locale = 'en-US') => {
  const start = parseCalendarDate(startDate);
  const end = parseCalendarDate(endDate);
  const month = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
  const monthDay = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: 'UTC' });

  if (start.getUTCFullYear() === end.getUTCFullYear() && start.getUTCMonth() === end.getUTCMonth()) {
    return `${month.format(start)} ${start.getUTCDate()}-${end.getUTCDate()}, ${end.getUTCFullYear()}`;
  }

  return `${monthDay.format(start)}-${monthDay.format(end)}, ${end.getUTCFullYear()}`;
};

/**
 * Returns the registration link: a path on this site (/2027/register) or an https URL;
 * null when none is published yet.
 */
export const getConventionRegistrationUrl = (event = convention2027) => {
  const url = event.registration?.url || event.registrationUrl;
  if (!url || url === '#') return null;
  if (/^\/(?!\/)[A-Za-z0-9/_-]*$/.test(url)) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
};

/**
 * The registration link to show visitors: only while the switch is on (ShowRegisterButton in
 * SharePoint, read by src/hooks/useRegistrationUrl.js) AND a valid link is set. Otherwise null,
 * and every surface shows "Save the date" with "Get conference updates".
 */
export const getOpenRegistrationUrl = (event = convention2027, open = false) =>
  (open === true ? getConventionRegistrationUrl(event) : null);

/** Outside links open in a new tab; the site's own pages open in place. */
export const registrationLinkProps = (url) => (url && /^https?:/i.test(url) ? { target: '_blank', rel: 'noopener noreferrer' } : {});

/** Absolute form of a registration link, for structured data and emails. */
export const absoluteRegistrationUrl = (url) => (url && url.startsWith('/') ? `https://www.naacus.org${url}` : url);

/** Where "Get updates" leads: the "Keep me posted" box on the conference page (no email to write). */
export const CONVENTION_UPDATES_PATH = '/2027#updates';

const DAY_MS = 24 * 60 * 60 * 1000;
const localDate = (value) => {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * The moment the countdowns count to: the programme's opening time when set (`startsAt`, with its
 * time zone), else midnight at the start of the opening day in Philadelphia (EDT in July), so every
 * visitor sees the same moment wherever they are.
 */
export const conventionStartsAt = (event = convention2027) => event.startsAt || `${event.startDate}T00:00:00-04:00`;

/** Whole calendar days from `now` until the opening day (0 on the day itself, negative after). */
export const getDaysUntilConvention = (now = new Date(), event = convention2027) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((localDate(event.startDate) - today) / DAY_MS);
};

/** 'upcoming' before the opening day, 'live' during the event, 'past' after the last day. */
export const getConventionPhase = (now = new Date(), event = convention2027) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (today < localDate(event.startDate)) return 'upcoming';
  if (today <= localDate(event.endDate)) return 'live';
  return 'past';
};

const icsDate = (value) => value.replace(/-/g, '');
const addOneDay = (value) => {
  const date = parseCalendarDate(value);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};
const icsEscape = (value) => String(value).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');

/** An all-day iCalendar event spanning the convention (DTEND is exclusive per RFC 5545). */
export const buildConventionIcs = (event = convention2027, { url = 'https://www.naacus.org/2027', description = '' } = {}) =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NAACUS//Conference 2027//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@naacus.org`,
    'DTSTAMP:20261224T000000Z',
    `DTSTART;VALUE=DATE:${icsDate(event.startDate)}`,
    `DTEND;VALUE=DATE:${icsDate(addOneDay(event.endDate))}`,
    `SUMMARY:${icsEscape(event.title)}`,
    `LOCATION:${icsEscape(venueAddressLine(event))}`,
    `DESCRIPTION:${icsEscape(description || url)}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');

/** "Neumann University, 1 Neumann Dr, Aston, PA 19014" (falls back to the general location). */
export const venueAddressLine = (event = convention2027) => (event.venue
  ? `${event.venue.name}, ${event.venue.address}, ${event.venue.locality}, ${event.region} ${event.venue.postalCode}`
  : event.location);

/** schema.org Event structured data, limited to verified fields. */
export const buildConventionJsonLd = (event = convention2027, { url = 'https://www.naacus.org/2027', description = '', registrationUrl = null, soldOut = false, speakers = [] } = {}) => {
  // The speakers and celebrants the page already shows, as the event's performers.
  const performer = (Array.isArray(speakers) ? speakers : [])
    .filter((speaker) => speaker && typeof speaker.name === 'string' && speaker.name.trim())
    .map((speaker) => ({ '@type': 'Person', name: speaker.name.trim() }));
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    startDate: event.startDate,
    endDate: event.endDate,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url,
    ...(description ? { description } : {}),
    image: [`https://www.naacus.org${event.shareImage}`],
    location: {
      '@type': 'Place',
      name: event.venue?.name || event.location,
      address: {
        '@type': 'PostalAddress',
        addressLocality: event.venue?.locality || event.city,
        addressRegion: event.region,
        addressCountry: event.country,
        ...(event.venue?.address ? { streetAddress: event.venue.address } : {}),
        ...(event.venue?.postalCode ? { postalCode: event.venue.postalCode } : {}),
      },
    },
    organizer: [
      { '@type': 'Organization', name: 'National Association of African Catholics in the United States (NAACUS)', url: 'https://www.naacus.org' },
    ],
    ...(performer.length ? { performer } : {}),
    ...(registrationUrl ? { offers: { '@type': 'Offer', url: absoluteRegistrationUrl(registrationUrl), availability: 'https://schema.org/InStock' } } : {}),
    // Every place taken: search engines are told the tickets are sold out (closed: no offer at all).
    ...(!registrationUrl && soldOut ? { offers: { '@type': 'Offer', url: absoluteRegistrationUrl(event.registrationUrl || '/2027/register'), availability: 'https://schema.org/SoldOut' } } : {}),
  };
};
