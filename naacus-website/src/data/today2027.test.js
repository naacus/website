import { conferenceDays, openingDay, sessionState, sessionsOn, venueDay } from './today2027';

const event = { startDate: '2027-07-29', endDate: '2027-08-01' };
const s = (id, startsAt, endsAt, day = '2027-07-31') => ({ id, day, startsAt, endsAt });

test('the four conference days, across the month end', () => {
  expect(conferenceDays(event)).toEqual(['2027-07-29', '2027-07-30', '2027-07-31', '2027-08-01']);
});

test('the Philadelphia day, not the UTC day', () => {
  // 11:30 PM in Philadelphia on Jul 30 is already Jul 31 in UTC.
  expect(venueDay(Date.parse('2027-07-31T03:30:00Z'))).toBe('2027-07-30');
});

test('opens on today during the conference, else on the first day', () => {
  const days = conferenceDays(event);
  expect(openingDay(days, Date.parse('2027-07-31T14:40:00Z'))).toBe('2027-07-31');
  expect(openingDay(days, Date.parse('2026-12-31T15:00:00Z'))).toBe('2027-07-29');
});

test('sessions of one day in time order', () => {
  const list = [s(2, '2027-07-31T14:30:00Z'), s(1, '2027-07-31T13:00:00Z'), s(3, '2027-07-30T23:00:00Z', null, '2027-07-30')];
  expect(sessionsOn(list, '2027-07-31').map((x) => x.id)).toEqual([1, 2]);
});

test('now, past and next; a session without an end lasts until the next one', () => {
  const keynote = s(10, '2027-07-31T14:30:00Z', '2027-07-31T15:15:00Z');
  const at = (iso) => Date.parse(iso);
  expect(sessionState(keynote, at('2027-07-31T14:40:00Z'))).toBe('now');
  expect(sessionState(keynote, at('2027-07-31T15:15:00Z'))).toBe('past');
  expect(sessionState(keynote, at('2027-07-31T14:00:00Z'))).toBe('next');

  const open = s(1, '2027-07-31T13:00:00Z', null);
  const next = s(2, '2027-07-31T13:45:00Z', null);
  expect(sessionState(open, at('2027-07-31T13:40:00Z'), [open, next])).toBe('now');
  expect(sessionState(open, at('2027-07-31T13:50:00Z'), [open, next])).toBe('past');
  expect(sessionState(next, at('2027-07-31T14:30:00Z'), [open, next])).toBe('now'); // one hour by default
});
