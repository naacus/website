import React from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { siteLinks } from '../../config/siteLinks';

const ICONS = {
  facebook: <path d="M14 8h3V4.5h-3c-2.5 0-4 1.7-4 4.2V11H7.5v3.5H10V21h3.6v-6.5h2.8l.5-3.5h-3.3V9c0-.6.4-1 1-1Z" fill="currentColor" />,
  youtube: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="m10.5 9.5 4.5 2.5-4.5 2.5Z" fill="currentColor" />
    </>
  ),
  instagram: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="16.8" cy="7.2" r="1.1" fill="currentColor" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9.2 8.6c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c.6 1.1 1.5 2 2.6 2.6l.6-.5c.2-.1.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3 0 .5-.4.7-.5.3-1.3.5-2 .3-2.3-.6-4.3-2.6-4.9-4.9-.2-.7 0-1.5.3-2Z" fill="currentColor" />
    </>
  ),
  linkedin: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 10.5V16M8 8v.01M11.5 16v-3.2c0-1.4.9-2.3 2-2.3s1.9.8 1.9 2.2V16M11.5 10.5V16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </>
  ),
};

const LABELS = {
  facebook: 'Facebook',
  youtube: 'YouTube',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  linkedin: 'LinkedIn',
};

const useStyles = makeStyles({
  list: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('10px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
  },
  link: {
    width: '44px',
    height: '44px',
    ...shorthands.borderRadius('50%'),
    display: 'inline-grid',
    placeItems: 'center',
    transition: 'background-color 0.2s ease',
  },
  light: {
    backgroundColor: '#EAF1FC',
    color: '#0047B9',
    ':hover': { backgroundColor: '#D6E3F8' },
  },
  dark: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    color: '#ffffff',
    ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.2)' },
  },
});

/** Social profile icons. Renders only the networks that have a link in siteLinks.social. */
export default function SocialLinks({ tone = 'light', className, label = 'NAACUS on social media' }) {
  const styles = useStyles();
  const entries = Object.entries(siteLinks.social || {}).filter(([key, url]) => url && ICONS[key]);
  if (entries.length === 0) return null;
  return (
    <ul className={mergeClasses(styles.list, className)} aria-label={label}>
      {entries.map(([key, url]) => (
        <li key={key}>
          <a
            className={mergeClasses(styles.link, tone === 'dark' ? styles.dark : styles.light)}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={LABELS[key]}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">{ICONS[key]}</svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
