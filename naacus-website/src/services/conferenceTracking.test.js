import { forgetSignupMarker, persistSignupMarker, resetSignupCount, trackSignup } from './conferenceAnalytics';
import { attributionForSignup, captureAttribution, channelFor, forgetAttribution, persistAttribution } from './attribution';
import { sendToGoogleAnalytics } from './googleAnalyticsService';

jest.mock('./googleAnalyticsService', () => ({ sendToGoogleAnalytics: jest.fn() }));

const memoryStorage = () => {
  const data = {};
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; }, data };
};

describe('conference_updates_signup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    window.localStorage.setItem('cookieConsent', 'accepted');
    window.naacusAnalytics = { id: 'G-TEST', live: true, debug: false };
    window.gtag = jest.fn();
    resetSignupCount();
  });
  afterAll(() => { delete window.naacusAnalytics; delete window.gtag; });

  test('debug sessions can repeat it and never use up the real conversion', () => {
    window.naacusAnalytics.debug = true;
    expect(trackSignup('hero', 'en')).toBe(true);
    expect(trackSignup('hero', 'fr')).toBe(true);
    expect(window.localStorage.getItem('naacus27-updates-signup')).toBeNull();
  });

  test('sign-up before the cookie choice, then Accept, then reload: counted once', () => {
    window.localStorage.removeItem('cookieConsent');
    expect(trackSignup('hero', 'en')).toBe(true);
    expect(window.localStorage.getItem('naacus27-updates-signup')).toBeNull();
    window.localStorage.setItem('cookieConsent', 'accepted');
    persistSignupMarker();
    expect(sendToGoogleAnalytics).toHaveBeenCalledTimes(1);
    resetSignupCount(); // a new page load
    expect(trackSignup('hero', 'en')).toBe(false);
  });

  test('withdrawing consent removes the marker', () => {
    trackSignup('hero', 'en');
    window.localStorage.setItem('cookieConsent', 'rejected');
    forgetSignupMarker();
    expect(window.localStorage.getItem('naacus27-updates-signup')).toBeNull();
  });

  test('after Reject, nothing is kept in the browser', () => {
    window.localStorage.setItem('cookieConsent', 'rejected');
    expect(trackSignup('hero', 'en')).toBe(true);
    expect(window.localStorage.getItem('naacus27-updates-signup')).toBeNull();
    expect(trackSignup('final', 'en')).toBe(false); // still once per page
  });

  test('with analytics off, nothing is sent or used up', () => {
    delete window.naacusAnalytics;
    expect(trackSignup('hero', 'en')).toBe(false);
    expect(sendToGoogleAnalytics).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('naacus27-updates-signup')).toBeNull();
  });

  test('is sent once per browser, with no personal data', () => {
    expect(trackSignup('hero', 'en')).toBe(true);
    expect(trackSignup('final', 'en')).toBe(false); // a second form on the same page
    resetSignupCount(); // a new page view in the same browser
    expect(trackSignup('hero', 'fr')).toBe(false);
    expect(sendToGoogleAnalytics).toHaveBeenCalledTimes(1);
    expect(sendToGoogleAnalytics).toHaveBeenCalledWith('conference_updates_signup', { placement: 'hero', language: 'en' });
  });
});

describe('attribution', () => {
  beforeEach(() => { delete window.naacusAttribution; });

  test('keeps the campaign labels and only notes that an ad click id was there', () => {
    const storage = memoryStorage();
    captureAttribution({ search: '?utm_source=google&utm_medium=cpc&utm_campaign=naacus-2027&gclid=SECRET123', referrer: '', storage, now: 1, persist: true });
    const sent = attributionForSignup({ storage, now: 2 });
    expect(sent).toEqual(expect.objectContaining({ utmSource: 'google', utmMedium: 'cpc', utmCampaign: 'naacus-2027', channel: 'Google Ads', adClick: true }));
    expect(JSON.stringify(sent)).not.toContain('SECRET123');
    expect(JSON.stringify(storage.data)).not.toContain('SECRET123');
  });

  test('a later plain visit does not erase the campaign landing', () => {
    const storage = memoryStorage();
    captureAttribution({ search: '?utm_source=facebook&utm_medium=social', referrer: '', storage, now: 1, persist: true });
    delete window.naacusAttribution;
    const kept = captureAttribution({ search: '', referrer: 'https://www.google.com/', storage, now: 2, persist: true });
    expect(kept.channel).toBe('Facebook');
  });

  test('without consent the labels stay in memory only', () => {
    const storage = memoryStorage();
    captureAttribution({ search: '?utm_source=whatsapp', referrer: '', storage, now: 1, persist: false });
    expect(storage.data).toEqual({});
    expect(attributionForSignup({ storage, now: 2 }).channel).toBe('WhatsApp');
  });

  test('labels kept in memory before consent are saved once the visitor accepts', () => {
    const storage = memoryStorage();
    captureAttribution({ search: '?utm_source=google&utm_medium=cpc', referrer: '', storage, now: 1, persist: false });
    expect(storage.data).toEqual({});
    persistAttribution({ storage });
    delete window.naacusAttribution;
    expect(attributionForSignup({ storage, now: 2 }).channel).toBe('Google Ads');
  });

  test('after a withdrawal, saved labels are removed and not read back', () => {
    const storage = memoryStorage();
    captureAttribution({ search: '?utm_source=google&utm_medium=cpc', referrer: '', storage, now: 1, persist: true });
    forgetAttribution({ storage });
    expect(storage.data).toEqual({});
    storage.setItem('naacus27-attribution', JSON.stringify({ at: 1, utm: { source: 'old' }, adClick: false, channel: 'Referral' }));
    expect(captureAttribution({ search: '', referrer: '', storage, now: 2, persist: false }).channel).toBe('Direct');
  });

  test('a look-alike host is not treated as naacus.org', () => {
    const storage = memoryStorage();
    expect(captureAttribution({ search: '', referrer: 'https://evilnaacus.org/x', storage, now: 1 }).channel).toBe('Referral');
    delete window.naacusAttribution;
    expect(captureAttribution({ search: '', referrer: 'https://www.naacus.org/', storage: memoryStorage(), now: 1 }).channel).toBe('Direct');
  });

  test.each([
    [{ utm: { source: 'st-cyprian', medium: 'bulletin' }, referrer: 'm.facebook.com' }, 'Parish'],
    [{ adClick: true }, 'Google Ads'],
    [{ utm: { source: 'whatsapp' } }, 'WhatsApp'],
    [{ utm: { source: 'st-cyprian', medium: 'bulletin' } }, 'Parish'],
    [{ utm: { source: 'naacus', medium: 'email' } }, 'Email'],
    [{ referrer: 'www.bing.com' }, 'Search'],
    [{}, 'Direct'],
  ])('channel for %j is %s', (input, channel) => {
    expect(channelFor(input)).toBe(channel);
  });
});
