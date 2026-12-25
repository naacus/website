/**
 * Background pictures behind the NAACUS 2027 page title, in display order.
 *
 * To swap a picture (for example the new bishop photo for `clergy`):
 *   1. Put the original in public/images/hero/ and run `npm run optimize:images`
 *      (or just `npm run build`): it writes a .webp next to it.
 *   2. Change `src` below to the new .webp, and `position` so faces sit right of the text.
 *   3. Update the picture's description in public/locales/{en,fr}/pages/convention-2027.json
 *      (convention2027Page.carousel.slides.<id>.alt). Leave `credit` out for NAACUS's own photos.
 *
 * layout: 'full' fills the whole band; 'side' fills the right two-thirds and fades in under the text.
 */
export const conferenceSlides = [
  {
    id: 'skyline',
    src: '/images/hero/philadelphia-skyline.webp',
    position: '50% 12%',
    layout: 'full',
    credit: {
      author: 'Laura Byrne',
      url: 'https://wordpress.org/photos/photo/61862d3612/',
      license: 'CC0',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    },
  },
  {
    id: 'cathedral',
    src: '/images/hero/cathedral-basilica-philadelphia.webp',
    position: '40% 26%',
    layout: 'side',
    credit: {
      author: 'Beyond My Ken',
      url: 'https://commons.wikimedia.org/wiki/File:2013_Cathedral_Basilica_of_Saints_Peter_and_Paul_from_side.jpg',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      cropped: true,
    },
  },
  {
    id: 'clergy',
    src: '/images/hero/1ece201.webp',
    position: '50% 24%',
    layout: 'side',
  },
  {
    id: 'family',
    src: '/images/hero/0cddcc4.webp',
    position: '62% 40%',
    layout: 'side',
  },
];

/** Seconds each picture stays before the next one, while the slideshow plays. */
export const CONFERENCE_SLIDE_SECONDS = 7;
