/**
 * Recurring gatherings shown on the homepage ("Pray and gather with us").
 * Recurring items show a day, never a date, so the section does not go stale.
 * Add a `day` (monday…sunday) and `time` only once confirmed by the ministry.
 */
export const gatherings = [
  {
    id: 'womenWeekly',
    ministryId: 'women',
    frequency: 'weekly',
    // day: 'monday', // a member testimony mentions Monday; set once the Women's Ministry confirms
    mode: 'online',
    contactEmail: 'womenministry@naacus.org',
  },
  {
    id: 'womenMonthly',
    ministryId: 'women',
    frequency: 'monthly',
    mode: 'online',
    contactEmail: 'womenministry@naacus.org',
  },
];

export default gatherings;
