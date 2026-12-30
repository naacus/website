import { makeStyles } from '@fluentui/react-components';

/**
 * A conference photo behind a page header, under the navy shade the Donate page uses. The header keeps
 * its own layout; put `styles.band` and `style={photoBandVars(photo)}` on it, and the onPhoto classes
 * on its text (eyebrow, title, lede, breadcrumb).
 */
export const PHOTO_BAND = {
  backgroundColor: 'var(--blue-950)',
  backgroundImage: 'linear-gradient(90deg, rgba(4,26,71,.95) 0%, rgba(4,26,71,.82) 45%, rgba(4,26,71,.40) 100%), var(--hero-photo)',
  backgroundSize: 'cover',
  backgroundPosition: 'center 35%',
  '@media (max-width: 768px)': {
    backgroundImage: 'linear-gradient(180deg, rgba(4,26,71,.95) 0%, rgba(4,26,71,.86) 55%, rgba(4,26,71,.62) 100%), var(--hero-photo-sm)',
  },
};

/** CSS variables for a photo ({ src } ending in .webp; the -640.webp copy is used on phones). */
export const photoBandVars = (photo) => ({
  '--hero-photo': `url(${photo.src})`,
  '--hero-photo-sm': `url(${photo.src.replace(/\.webp$/, '-640.webp')})`,
});

export const usePhotoBandStyles = makeStyles({
  band: { ...PHOTO_BAND, borderBottomColor: 'transparent' },
  onPhoto: { color: 'rgba(255,255,255,.88) !important' },
  onPhotoLinks: {
    color: 'rgba(255,255,255,.88) !important',
    '& a': { color: 'rgba(255,255,255,.88) !important' },
    '& a:hover': { color: '#ffffff !important' },
    '& a:focus-visible': { outlineColor: '#FFF687 !important' },
  },
  // Keyboard focus on the photo: sunburst yellow (the site's blue ring is hard to see on navy).
  onPhotoFocus: { '& :focus-visible': { outlineColor: '#FFF687 !important' } },
  onPhotoEyebrow: { color: '#B9E07A !important' },
  onPhotoTitle: { color: '#ffffff !important' },
  onPhotoLede: { color: 'rgba(255,255,255,.92) !important' },
  // Form labels that sit straight on the photo (not inside a card).
  onPhotoLabels: { '& label': { color: '#ffffff !important' } },
});
