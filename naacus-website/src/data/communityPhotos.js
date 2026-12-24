/**
 * Homepage "Our community in action" gallery.
 *
 * Add only photos NAACUS has approved for publication (consent for identifiable
 * people; parental consent for minors). Compress to WebP (~1600px wide) in
 * public/images/community/. The gallery stays hidden until at least three
 * photos are listed and featureFlags.showHomeGallery is on.
 *
 * Each entry: { src, alt, category } where category is one of:
 * 'convention' | 'prayer' | 'youth' | 'culture' | 'leadership' | 'family'
 * The first entry is shown large.
 */
export const communityPhotos = [
  {
    src: '/images/hero/0cddcc4.webp',
    alt: 'NAACUS members in traditional African attire gathered for a group photo at the National Convention',
    category: 'convention',
  },
  {
    src: '/images/hero/1ece201.webp',
    alt: 'Members gathered together inside a church sanctuary',
    category: 'prayer',
  },
  {
    src: '/images/hero/2074c6e.webp',
    alt: 'Members in colorful African dress at an outdoor community celebration',
    category: 'culture',
  },
];

export default communityPhotos;
