import {
  groupByRegistration, matches, conferenceTime, loginUrl, numberFromScan, applyCheckinAppTags, itemsSummary, conferenceMoment,
} from './checkin2027';

test('groups people by registration, in position order', () => {
  const groups = groupByRegistration([
    { orderNumber: 'B', position: 2 }, { orderNumber: 'A', position: 1 }, { orderNumber: 'B', position: 1 },
  ]);
  expect(groups.map((g) => g.number)).toEqual(['B', 'A']);
  expect(groups[0].people.map((p) => p.position)).toEqual([1, 2]);
});

test('search ignores case and accents, and finds numbers and badge names', () => {
  const p = { fullName: 'Hélène Mbuyi', firstName: 'Hélène', lastName: 'Mbuyi', badgeName: 'Lena', orderNumber: 'NAACUS27-7KQ2MD' };
  expect(matches(p, 'helene')).toBe(true);
  expect(matches(p, 'lena')).toBe(true);
  expect(matches(p, '7kq2')).toBe(true);
  expect(matches(p, 'okafor')).toBe(false);
});

// Formats as a computer set to `zone` would: every local time on the site goes through Intl.
const inZone = (zone, run) => {
  const Real = Intl.DateTimeFormat;
  const Fake = function DateTimeFormat(locales, options = {}) { return new Real(locales, { timeZone: zone, ...options }); };
  Fake.prototype = Real.prototype;
  Fake.supportedLocalesOf = Real.supportedLocalesOf;
  Intl.DateTimeFormat = Fake;
  try { run(); } finally { Intl.DateTimeFormat = Real; }
};

test('times are shown in the time zone of the device', () => {
  inZone('America/New_York', () => {
    expect(conferenceTime('2027-07-29T13:42:00Z', 'en')).toBe('9:42 AM');
    expect(conferenceTime('2027-07-29T13:42:00Z', 'fr')).toBe('09:42');
  });
  inZone('America/Los_Angeles', () => expect(conferenceTime('2027-07-29T13:42:00Z', 'en')).toBe('6:42 AM'));
  inZone('Africa/Lagos', () => expect(conferenceTime('2027-07-29T13:42:00Z', 'fr')).toBe('14:42'));
});

test('sign-in returns to the same page', () => {
  expect(loginUrl('/2027/checkin?r=NAACUS27-AB')).toBe('/.auth/login/aad?post_login_redirect_uri=%2F2027%2Fcheckin%3Fr%3DNAACUS27-AB');
});


test('a scanned code gives the registration number from our link or the bare number', () => {
  expect(numberFromScan('https://www.naacus.org/2027/checkin?r=NAACUS27-7KQ2MD')).toBe('NAACUS27-7KQ2MD');
  expect(numberFromScan('naacus27-7kq2md')).toBe('NAACUS27-7KQ2MD');
  expect(numberFromScan('https://evil.example/2027/checkin?r=NAACUS27-7KQ2MD')).toBeNull();
  expect(numberFromScan('https://www.naacus.org/donate')).toBeNull();
  expect(numberFromScan('hello')).toBeNull();
  expect(numberFromScan('https://naacus.sharepoint.com/sites/NAACUS2027/Lists/Attendees/Checkin%20desk.aspx?FilterField1=OrderNumber&FilterValue1=NAACUS27-538SUS')).toBe('NAACUS27-538SUS');
  expect(numberFromScan('https://evil.sharepoint.com/x?FilterField1=OrderNumber&FilterValue1=NAACUS27-538SUS')).toBeNull();
});

test('the app tags replace the website ones while the page is open, then come back', () => {
  document.head.innerHTML = '<link rel="manifest" href="/manifest.json"><meta name="theme-color" content="#000000">';
  const restore = applyCheckinAppTags(document);
  expect(document.head.querySelector('link[rel="manifest"]').getAttribute('href')).toBe('/checkin-manifest.json');
  expect(document.head.querySelector('link[rel="icon"]').getAttribute('href')).toBe('/icons/checkin-32.png');
  expect(document.head.querySelector('meta[name="apple-mobile-web-app-title"]').getAttribute('content')).toBe('Check-in');
  restore();
  expect(document.head.querySelector('link[rel="manifest"]').getAttribute('href')).toBe('/manifest.json');
  expect(document.head.querySelector('meta[name="theme-color"]').getAttribute('content')).toBe('#000000');
  expect(document.head.querySelector('meta[name="apple-mobile-web-app-title"]')).toBeNull();
});

test('items summary: one row per item and size, most still owed first, with who is owed', () => {
  const holder = (orderNumber, fullName, itemLines) => ({ orderNumber, fullName, itemLines });
  const rows = itemsSummary([
    holder('NAACUS27-AAAA', 'Joseph Okafor', [
      { itemId: 1, label: 'Conference T-shirt · M', option: 'M', quantity: 2, pickedUp: true },
      { itemId: 1, label: 'Conference T-shirt · XL', option: 'XL', quantity: 1, pickedUp: false },
      { itemId: 2, label: 'Tote bag', option: '', quantity: 1, pickedUp: true },
    ]),
    holder('NAACUS27-BBBB', 'Marie Kabongo', [{ itemId: 1, label: 'Conference T-shirt · XL', option: 'XL', quantity: 2, pickedUp: false }]),
    { orderNumber: 'NAACUS27-BBBB', fullName: 'Patrick Kabongo' },
  ]);
  expect(rows.map((r) => [r.name, r.option, r.bought, r.given, r.owed])).toEqual([
    ['Conference T-shirt', 'XL', 3, 0, 3],
    ['Conference T-shirt', 'M', 2, 2, 0],
    ['Tote bag', '', 1, 1, 0],
  ]);
  expect(rows[0].owedBy).toEqual([{ number: 'NAACUS27-AAAA', name: 'Joseph Okafor', quantity: 1 }, { number: 'NAACUS27-BBBB', name: 'Marie Kabongo', quantity: 2 }]);
});

test('a time from another day carries its weekday', () => inZone('America/New_York', () => {
  const now = new Date('2027-07-30T14:00:00Z');
  expect(conferenceMoment('2027-07-30T13:05:00Z', 'en', now)).toBe('9:05 AM');
  expect(conferenceMoment('2027-07-29T14:05:00Z', 'en', now)).toBe('Thu 10:05 AM');
  expect(conferenceMoment('2027-07-29T14:05:00Z', 'fr', now)).toBe('jeu. 10:05');
}));

describe('Activity refresh: only new rows, merged in', () => {
  const { activityAfter, mergeActivity } = require('./checkin2027');
  const row = (id, at) => ({ id, at, by: 'a@x.org', action: 'checkedIn', orderNumber: 'N', person: id, item: '' });
  const shown = { available: true, activity: [row('2', '2027-07-29T18:00:10.000Z'), row('1', '2027-07-29T18:00:00.000Z')], truncated: false, full: true };

  it('asks from two minutes before the newest row, or for everything', () => {
    expect(activityAfter(shown)).toBe('2027-07-29T17:58:10.000Z');
    expect(activityAfter(null)).toBe('');
    expect(activityAfter({ error: true })).toBe('');
    expect(activityAfter({ available: true, activity: [] })).toBe('');
    // Five minutes after the last full list, the whole list is asked for again.
    expect(activityAfter(shown, 5 * 60 * 1000)).toBe('');
    expect(activityAfter(shown, 4 * 60 * 1000)).toBe('2027-07-29T17:58:10.000Z');
  });

  it('merges new rows by id, newest first, without repeats', () => {
    const merged = mergeActivity(shown, { available: true, activity: [row('3', '2027-07-29T18:01:00.000Z'), row('2', '2027-07-29T18:00:10.000Z')], full: false });
    expect(merged.activity.map((a) => a.id)).toEqual(['3', '2', '1']);
    expect(merged.truncated).toBe(false);
  });

  it('takes a full answer as it is, and keeps at most 1000 rows', () => {
    const full = { available: true, activity: [row('9', '2027-07-29T19:00:00.000Z')], truncated: false, full: true };
    expect(mergeActivity(shown, full)).toBe(full);
    const many = { available: true, activity: Array.from({ length: 1000 }, (_, i) => row(`o${i}`, `2027-07-29T10:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}.000Z`)).reverse(), truncated: false, full: true };
    const merged = mergeActivity(many, { available: true, activity: [row('new', '2027-07-29T20:00:00.000Z')], full: false });
    expect(merged.activity).toHaveLength(1000);
    expect(merged.activity[0].id).toBe('new');
    expect(merged.truncated).toBe(true);
  });
});
