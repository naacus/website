/**
 * Photos from the NAACUS 2025 National Conference, by Sikapalens LLC (web use licensed to NAACUS).
 * Chosen from the photographer's gallery: no close-ups of children. Alt text is in the locale
 * section photos2025.<key>; the credit is in the site footer (photos2025.footerCredit) and under the 2025 page photos.
 *
 * Files: public/images/naacus2025/<key>.webp (1000px wide) and <key>-640.webp.
 * These are the gallery's web previews; ask Sikapalens for full-size files before using any of
 * them full-width (the slideshow needs 1920px).
 */
export const PHOTO_CREDIT_URL = 'https://www.sikapalens.com';

const photo = (key, height = 750) => ({
  key,
  src: `/images/naacus2025/${key}.webp`,
  srcSet: `/images/naacus2025/${key}-640.webp 640w, /images/naacus2025/${key}.webp 1000w`,
  width: 1000,
  height,
  altKey: `photos2025.${key}`,
});

export const NAACUS_2025_PHOTOS = {
  leadersSisters: photo('leaders-sisters', 706),
  leadersGroup: photo('leaders-group'),
  sistersAssembly: photo('sisters-assembly'),
  welcomeTeam: photo('welcome-team'),
  assemblyHall: photo('assembly-hall'),
  gymWide: photo('gym-wide'),
  applause: photo('applause'),
  friendsDress: photo('friends-dress'),
  volunteers: photo('volunteers'),
  guestPlate: photo('guest-plate'),
  geleTable: photo('gele-table', 667),
  womensDance: photo('womens-dance'),
  danceJoy: photo('dance-joy'),
  sisterDance: photo('sister-dance'),
};

export default NAACUS_2025_PHOTOS;
