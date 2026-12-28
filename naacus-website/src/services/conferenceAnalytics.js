/**
 * GA4 events for the NAACUS 2027 Get updates sign-up (docs/adgrants/measurement.md).
 * No personal data is ever sent: only where on the page, the language, and an error reason.
 *
 *  get_updates_click          a Get updates button or link that leads to the form
 *  conference_form_start      first typing in a Get updates email field (once per form per page view)
 *  conference_updates_signup  the server saved the sign-up: the key event, imported into Google Ads.
 *                             Once per browser: a refresh, a second form or a second address
 *                             doesn't count again.
 *  conference_form_error      invalid_email | rate_limited | server | network
 */
import { sendToGoogleAnalytics } from './googleAnalyticsService';

const SIGNED_UP = 'naacus27-updates-signup';
let countedThisPage = false;

export const trackGetUpdatesClick = (placement) => sendToGoogleAnalytics('get_updates_click', { placement });

export const trackFormStart = (placement) => sendToGoogleAnalytics('conference_form_start', { placement });

export const trackFormError = (placement, reason) => sendToGoogleAnalytics('conference_form_error', { placement, reason });

/** Returns true when the conversion was sent (first confirmed sign-up in this browser). */
export function trackSignup(placement, language) {
  if (countedThisPage) return false;
  let before = false;
  try { before = window.localStorage.getItem(SIGNED_UP) === '1'; } catch { before = false; }
  countedThisPage = true;
  if (before) return false;
  try { window.localStorage.setItem(SIGNED_UP, '1'); } catch { /* counted for this page only */ }
  sendToGoogleAnalytics('conference_updates_signup', { placement, language });
  return true;
}

/** Tests only. */
export const resetSignupCount = () => { countedThisPage = false; };
