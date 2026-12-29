import { venueMoment, localTime, otherLocalDay } from './localTime';
import { formatTime, formatSessionMoment } from '../components/registration/RegistrationExtras';

// Formats as a computer set to `zone` would: every local time on the site goes through Intl.
const inZone = (zone, run) => {
  const Real = Intl.DateTimeFormat;
  const Fake = function DateTimeFormat(locales, options = {}) { return new Real(locales, { timeZone: zone, ...options }); };
  Fake.prototype = Real.prototype;
  Fake.supportedLocalesOf = Real.supportedLocalesOf;
  Intl.DateTimeFormat = Fake;
  try { run(); } finally { Intl.DateTimeFormat = Real; }
};

test('a Philadelphia clock time becomes the real moment (EDT in summer, EST in winter)', () => {
  expect(venueMoment('2027-07-29', '09:00').toISOString()).toBe('2027-07-29T13:00:00.000Z');
  expect(venueMoment('2027-01-15', '09:00').toISOString()).toBe('2027-01-15T14:00:00.000Z');
  expect(venueMoment('2027-07-29', '')).toBeNull();
});

test('session times show in the visitor’s own time zone', () => {
  inZone('America/New_York', () => {
    expect(formatTime('09:00', 'en', '2027-07-29')).toBe('9:00 AM');
    expect(formatSessionMoment('2027-07-29', '09:00', 'en')).toBe('Thu, Jul 29, 9:00 AM');
  });
  inZone('America/Los_Angeles', () => {
    expect(formatTime('09:00', 'en', '2027-07-29')).toBe('6:00 AM');
    expect(formatSessionMoment('2027-07-29', '09:00', 'en')).toBe('Thu, Jul 29, 6:00 AM');
  });
  inZone('Africa/Lagos', () => expect(localTime(venueMoment('2027-07-29', '09:00'), 'en')).toBe('2:00 PM'));
});

test('a session that falls on another day for the visitor carries its weekday', () => {
  inZone('Africa/Lagos', () => {
    expect(otherLocalDay(venueMoment('2027-07-29', '20:00'), '2027-07-29')).toBe(true);
    expect(formatTime('20:00', 'en', '2027-07-29')).toBe('Fri 1:00 AM');
    expect(formatSessionMoment('2027-07-29', '20:00', 'en')).toBe('Fri, Jul 30, 1:00 AM');
  });
});

test('a session ending at midnight ends on the next day for the visitor too', () => {
  const { formatEndTime } = require('../components/registration/RegistrationExtras');
  inZone('America/Los_Angeles', () => expect(formatEndTime('20:00', '00:00', 'en', '2027-07-31')).toBe('9:00 PM'));
  inZone('Africa/Lagos', () => expect(formatEndTime('20:00', '00:00', 'en', '2027-07-31')).toBe('Sun 5:00 AM'));
  inZone('America/New_York', () => expect(formatEndTime('20:00', '00:00', 'en', '2027-07-31')).toBe('Sun 12:00 AM'));
});
