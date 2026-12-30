import { badgeFor, badgeKind, layout, needsBadge, slotStyle } from './BadgePrint';

const en = { 'checkin2027.badges.card.dayPass': 'Day pass', 'checkin2027.badges.roles.attendee': 'Attendee', 'checkin2027.badges.roles.clergy': 'Clergy', 'checkin2027.badges.roles.youth': 'Youth' };
const fr = { 'checkin2027.badges.roles.attendee': 'Participant', 'checkin2027.badges.roles.clergy': 'Clergé', 'checkin2027.badges.roles.youth': 'Jeune' };
const tEn = (key) => en[key] || key;
const tFr = (key) => fr[key] || key;

test('adults and seniors are both "Attendee"; infants get no badge', () => {
  expect(badgeKind({ type: 'adult' })).toBe('attendee');
  expect(badgeKind({ type: 'senior' })).toBe('attendee');
  expect(badgeKind({ type: 'young_adult' })).toBe('young');
  expect(badgeKind({ type: 'clergy', pass: 'day' })).toBe('day');
  expect(needsBadge({ type: 'infant' })).toBe(false);
  expect(needsBadge({ type: 'child' })).toBe(true);
});

test('a badge shows the badge name, full name, parish and diocese, and the band in English and French', () => {
  const b = badgeFor({ id: 'x', type: 'clergy', firstName: 'Emmanuel', badgeName: 'Fr. Emmanuel', fullName: 'Emmanuel Okafor', parish: 'St. Augustine', diocese: 'Archdiocese of Baltimore' }, tEn, tFr);
  expect(b).toMatchObject({ name: 'Fr. Emmanuel', fullName: 'Emmanuel Okafor', where: 'St. Augustine · Archdiocese of Baltimore', left: 'Clergy', right: 'Clergé' });
  expect(badgeFor({ type: 'youth', firstName: 'Amara', lastName: 'Nwosu' }, tEn, tFr)).toMatchObject({ name: 'Amara', fullName: 'Amara Nwosu', where: '', right: 'Jeune' });
});

test('a day pass prints the day in English and French', () => {
  const one = badgeFor({ type: 'adult', pass: 'day', days: '2027-07-30', firstName: 'Marie' }, tEn, tFr);
  expect(one.left).toBe('Day pass');
  expect(one.right).toBe('Fri, July 30 · ven. 30 juillet');
  const two = badgeFor({ type: 'adult', pass: 'day', days: ['2027-07-31', '2027-08-01'], firstName: 'Marie' }, tEn, tFr);
  expect(two.right).toBe('Sat, Jul 31 & Sun, Aug 1 · sam. 31 juil. & dim. 1 août');
});

test('badges fill the sheet from the next position, then go on to a new sheet', () => {
  expect(layout(2, 3)).toEqual({ places: [{ sheet: 0, position: 3 }, { sheet: 0, position: 4 }], after: 5 });
  expect(layout(3, 5)).toEqual({ places: [{ sheet: 0, position: 5 }, { sheet: 0, position: 6 }, { sheet: 1, position: 1 }], after: 2 });
  expect(layout(1, 6).after).toBe(1);
});

test('positions sit 2 across and 3 down, 1 in from the top and 0.25 in from the sides', () => {
  expect(slotStyle(1)).toEqual({ left: '0.25in', top: '1in' });
  expect(slotStyle(4)).toEqual({ left: '4.25in', top: '4in' });
  expect(slotStyle(5)).toEqual({ left: '0.25in', top: '7in' });
});
