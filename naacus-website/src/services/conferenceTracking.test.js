import { resetSignupCount, trackSignup } from './conferenceAnalytics';
import { attributionForSignup, captureAttribution, channelFor } from './attribution';
import { sendToGoogleAnalytics } from './googleAnalyticsService';

jest.mock('./googleAnalyticsService', () => ({ sendToGoogleAnalytics: jest.fn() }));

const memoryStorage = () => {
  const data = {};
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
};

describe('conference_updates_signup', () => {
  beforeEach(() => { jest.clearAllMocks(); window.localStorage.clear(); resetSignupCount(); });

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
    captureAttribution({ search: '?utm_source=google&utm_medium=cpc&utm_campaign=naacus-2027&gclid=SECRET123', referrer: '', storage, now: 1 });
    const sent = attributionForSignup({ storage, now: 2 });
    expect(sent).toEqual(expect.objectContaining({ utmSource: 'google', utmMedium: 'cpc', utmCampaign: 'naacus-2027', channel: 'Google Ads', adClick: true }));
    expect(JSON.stringify(sent)).not.toContain('SECRET123');
    expect(JSON.stringify(storage.data)).not.toContain('SECRET123');
  });

  test('a later plain visit does not erase the campaign landing', () => {
    const storage = memoryStorage();
    captureAttribution({ search: '?utm_source=facebook&utm_medium=social', referrer: '', storage, now: 1 });
    delete window.naacusAttribution;
    const kept = captureAttribution({ search: '', referrer: 'https://www.google.com/', storage, now: 2 });
    expect(kept.channel).toBe('Facebook');
  });

  test.each([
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
