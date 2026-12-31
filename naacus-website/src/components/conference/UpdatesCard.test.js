import { cardAllowed, skippedPath, CARD_KEY, SEEN_KEY, HIDE_DAYS } from './UpdatesCard';

const DAY = 24 * 60 * 60 * 1000;

describe('UpdatesCard rules', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

  it('skips the pages with their own sign-up, payments, check-in and privacy', () => {
    ['/2027', '/2027/register', '/donation', '/dues-registration', '/checkin', '/privacy'].forEach((p) => expect(skippedPath(p)).toBe(true));
    ['/', '/about', '/events', '/2025', '/20270'].forEach((p) => expect(skippedPath(p)).toBe(false));
    ['/Donation', '/PRIVACY', '/2027/Register'].forEach((p) => expect(skippedPath(p)).toBe(true));
  });

  it('shows once per visit', () => {
    expect(cardAllowed()).toBe(true);
    sessionStorage.setItem(SEEN_KEY, 'true');
    expect(cardAllowed()).toBe(false);
  });

  it('stays hidden for 30 days after a close, then comes back', () => {
    const now = Date.now();
    localStorage.setItem(CARD_KEY, JSON.stringify({ dismissedAt: now - (HIDE_DAYS - 1) * DAY }));
    expect(cardAllowed(now)).toBe(false);
    localStorage.setItem(CARD_KEY, JSON.stringify({ dismissedAt: now - (HIDE_DAYS + 1) * DAY }));
    expect(cardAllowed(now)).toBe(true);
  });

  it('never shows again after a sign-up', () => {
    localStorage.setItem(CARD_KEY, JSON.stringify({ subscribed: true }));
    expect(cardAllowed()).toBe(false);
  });
});

describe('sign-up from any form', () => {
  it('stops the card once any conference form records a sign-up', () => {
    localStorage.clear(); sessionStorage.clear();
    // eslint-disable-next-line global-require
    const { markUpdatesSubscribed } = require('../../services/updatesCardState');
    markUpdatesSubscribed();
    expect(cardAllowed()).toBe(false);
  });
});
