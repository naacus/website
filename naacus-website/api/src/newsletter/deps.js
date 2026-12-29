'use strict';

/**
 * What the newsletter handlers get from the HTTP adapter (api/src/index.js). Kept here so the wiring
 * is tested: the outreach store lets sign-ups follow the committee's Program availability switch.
 */
function newsletterDeps(d, log = () => {}) {
  return {
    store: d.newsletterStore,
    send: d.sendNewsletterMail,
    outreachStore: d.outreachStore,
    now: () => Date.now(),
    log,
  };
}

module.exports = { newsletterDeps };
