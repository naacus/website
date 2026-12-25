// Centralized feature toggles for content that is not ready for publication.
export const featureFlags = {
  showHomeGallery: true,
  showHomeEvents: false,
  showHomeNewsletter: false, // also needs siteLinks.newsletterSignupUrl
  // Homepage Contact & Donate (wording from NAACUS leadership; no tax-deductibility claim).
  showHomeDonate: true,
  showHomeContactForm: false,
  showHomeSocialLinks: false,
  showOpenRoleResourceCards: false,
  // Ministry header photos: off until owners supply approved photos (ministry.photo).
  showMinistryPhotos: false,
  // NAACUS 2027 National Conference (/2027). The announcement bar uses verified dates only.
  showConventionAnnouncementBar: true,
  // Off until owners supply verified content (docs/project/website-redesign-plan-dec-2026.md §4).
  showConvention2027Programme: false,
  showConvention2027Speakers: false,
  // THE registration switch. Off: "Save the date" + "Get conference updates" everywhere.
  // On (with registrationUrl set in src/data/convention2027.js): "Registration is open" + "Register now".
  showConvention2027Registration: false,
  showConvention2027Venue: false,
  showConvention2027Sponsors: false,
  showConvention2027Faq: false,
};

export default featureFlags;