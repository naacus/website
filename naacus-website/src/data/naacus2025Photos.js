/**
 * Photos from the NAACUS 2025 National Conference, by Sikapalens LLC (web use licensed to NAACUS).
 * Chosen from the photographer's gallery: no close-ups of children. Alt text is in the locale
 * section photos2025.<key>.
 *
 * Files: public/images/naacus2025/<key>.webp (1000px wide) and <key>-640.webp.
 * These are the gallery's web previews; ask Sikapalens for full-size files before using any of
 * them full-width (the slideshow needs 1920px).
 */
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

/**
 * Photos shown behind a page header under a navy shade (decorative: no alt text). Same gallery and
 * licence; key → public/images/naacus2025/<key>.webp and <key>-640.webp.
 */
const band = (key) => ({ key, src: `/images/naacus2025/${key}.webp` });

export const NAACUS_2025_BANDS = {
  altarCloth: band('altar-cloth'),
  leadersStoles: band('leaders-stoles'),
  questionMic: band('question-mic'),
  bannerMembers: band('banner-members'),
  handshake: band('handshake'),
  writingForm: band('writing-form'),
};

export default NAACUS_2025_PHOTOS;
