import {
  groupByRegistration, matches, conferenceTime, loginUrl, numberFromScan, applyCheckinAppTags,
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

test('times are shown in Philadelphia time', () => {
  expect(conferenceTime('2027-07-29T13:42:00Z', 'en')).toBe('9:42 AM');
  expect(conferenceTime('2027-07-29T13:42:00Z', 'fr')).toBe('09:42');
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
