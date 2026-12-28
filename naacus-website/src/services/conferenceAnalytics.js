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

const stored = (fn) => { try { return fn(window.localStorage); } catch { return null; } };
const accepted = () => stored((s) => s.getItem('cookieConsent')) === 'accepted';

/** After Accept: a conversion already counted on this page is remembered, without sending it again. */
export function persistSignupMarker() {
  if (countedThisPage) stored((s) => s.setItem(SIGNED_UP, '1'));
}

/** After Reject: the marker is removed from the browser; this page still won't count twice. */
export function forgetSignupMarker() {
  stored((s) => s.removeItem(SIGNED_UP));
}

/**
 * Returns true when the conversion was sent (first confirmed sign-up in this browser).
 * - Debug sessions and test hosts (internal traffic) may send it every time, and never use up the
 *   browser's real conversion.
 * - With analytics off, nothing is sent and nothing is used up.
 * - The "already counted" marker is kept in the browser only after Accept; otherwise for this
 *   page only.
 */
export function trackSignup(placement, language) {
  const ga = typeof window !== 'undefined' ? window.naacusAnalytics : null;
  if (!ga || typeof window.gtag !== 'function') return false;
  if (ga.debug || !ga.live) {
    sendToGoogleAnalytics('conference_updates_signup', { placement, language });
    return true;
  }
  if (countedThisPage || (accepted() && stored((s) => s.getItem(SIGNED_UP)) === '1')) return false;
  countedThisPage = true;
  if (accepted()) stored((s) => s.setItem(SIGNED_UP, '1'));
  sendToGoogleAnalytics('conference_updates_signup', { placement, language });
  return true;
}

/** Tests only. */
export const resetSignupCount = () => { countedThisPage = false; };
