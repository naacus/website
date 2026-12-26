/**
 * Events Data for NAACUS
 * Automatically categorizes events into past or upcoming based on start/end dates.
 */

import { convention2027 } from './convention2027';

// Only real, confirmed events. Never add sample or placeholder events: they would show on the site.
const allEventsSource = [
  {
    id: 'past-2025-youth-ministry-st-carlo-acutis',
    title: 'Youth Ministry Zoom Event: Millennial Saint - St. Carlo Acutis',
    startDate: '2025-12-05T12:00:00',
    endDate: '2025-12-05T12:00:00',
    location: 'Zoom (Virtual)',
    format: 'zoom',
    description:
      'A special Youth Ministry event exploring "The Life & Examples of St. Carlo Acutis for Our Youths in This Year of Hope." Youth presenters Branden Tamwo (Cameroonian) and Chris Nnawuihe (Nigerian), both from the African and Igbo Catholic community New Jersey, delivered inspiring presentations about the Millennial Saint.',
    highlights: [
      'The way St. Carlo spread the Gospel was unique',
      'Whatever you are good at, use it to spread the Gospel',
      'He was an influencer before being an influencer became a thing',
      'Healing miracles through his intercession',
      'He used simple authenticity online',
      'He showed that you don\'t need to be a monk to be a Saint',
      'He showed that Faith & science are not enemies',
      'He practiced radical kindness',
      'He had joy to the end despite his illness',
      'He is a Patron of the internet',
      'He demonstrated deep purpose & daily prayer',
      'Smart phones are not a barrier to prayer',
      'The Eucharist is "my highway to heaven"',
    ],
    attendees: '24',
    status: 'completed',
  },
  {
    ...convention2027,
    description: 'Gather with African Catholics from across the United States in the Philadelphia area for prayer, fellowship, and formation.',
    status: 'upcoming',
  },
];

const now = new Date();

// Date-only strings ("2027-07-29") are parsed by JS as UTC midnight, which is the
// previous evening in US time zones. Read them as local calendar dates instead.
const toLocalDate = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);

const sortByStartAsc = (a, b) => toLocalDate(a.startDate) - toLocalDate(b.startDate);
const sortByStartDesc = (a, b) => toLocalDate(b.startDate) - toLocalDate(a.startDate);

const formatDateRange = (start, end) => {
  const startDate = toLocalDate(start);
  const endDate = toLocalDate(end);

  const sameYear = startDate.getFullYear() === endDate.getFullYear();
  const sameMonth = startDate.getMonth() === endDate.getMonth();
  const sameDay = startDate.getDate() === endDate.getDate();

  const formatMonthDay = (date) =>
    new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(date);
  const formatMonthDayYear = (date) =>
    new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(date);

  // Same day - show single date
  if (sameYear && sameMonth && sameDay) {
    return formatMonthDayYear(startDate);
  }

  if (sameYear && sameMonth) {
    const month = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(startDate);
    return `${month} ${startDate.getDate()}-${endDate.getDate()}, ${startDate.getFullYear()}`;
  }

  if (sameYear) {
    return `${formatMonthDay(startDate)} - ${formatMonthDay(endDate)}, ${startDate.getFullYear()}`;
  }

  return `${formatMonthDayYear(startDate)} - ${formatMonthDayYear(endDate)}`;
};

const allEvents = allEventsSource.map((event) => ({
  ...event,
  year: toLocalDate(event.startDate).getFullYear(),
  date: formatDateRange(event.startDate, event.endDate),
}));

// Date-only end dates last the whole day; explicit times end when stated.
const eventEndsAt = (value) => {
  const end = toLocalDate(value);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) end.setHours(23, 59, 59, 999);
  return end;
};

export const eventsData = (() => {
  const pastEvents = allEvents
    .filter((event) => eventEndsAt(event.endDate) < now)
    .sort(sortByStartDesc);

  const upcomingEvents = allEvents
    .filter((event) => eventEndsAt(event.endDate) >= now)
    .sort(sortByStartAsc);

  return { pastEvents, upcomingEvents };
})();

export const getEventsByYear = (year) => {
  const past = eventsData.pastEvents.filter((event) => event.year === year);
  const upcoming = eventsData.upcomingEvents.filter((event) => event.year === year);
  return { past, upcoming };
};

export const getAllYears = () => {
  const years = Array.from(new Set(allEvents.map((event) => event.year))).sort((a, b) => a - b);
  return years;
};
