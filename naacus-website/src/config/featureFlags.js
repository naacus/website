// Centralized feature toggles for content that is not ready for publication.
export const featureFlags = {
  showHomeGallery: true,
  showHomeEvents: false,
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
  showConvention2027Speakers: true,
  showConvention2027Stay: true,
  // The registration switch is ShowRegisterButton in SharePoint (src/hooks/useRegistrationUrl.js).
  showConvention2027Venue: true,
  showConvention2027Sponsors: false,
  showConvention2027Faq: true,
};

export default featureFlags;