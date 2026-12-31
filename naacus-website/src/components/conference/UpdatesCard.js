import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands } from '@fluentui/react-components';
import ConferenceUpdatesForm from './ConferenceUpdatesForm';
import { useRegistrationState } from '../../hooks/useRegistrationUrl';
import { getConventionPhase } from '../../data/convention2027';
import { CARD_KEY } from '../../services/updatesCardState';

export { CARD_KEY };

// "Get updates" corner card (mockup approved on the canvas, page "Get updates · corner card").
// A small card at the bottom left, never a dialog: it covers no content, traps no focus, and
// comes after the page in the tab order. It uses the conference page's sign-up form.

export const SEEN_KEY = 'naacusUpdatesCardSeen'; // this visit (sessionStorage)
export const HIDE_DAYS = 30;
export const DELAY_MS = 30000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Pages that have their own sign-up, take a payment, or must stay uncluttered.
const SKIP = ['/2027', '/donation', '/dues-registration', '/checkin', '/privacy'];
// Routes match without regard to case (/Donation shows the donation page), so this does too.
export const skippedPath = (path = '') => {
  const lower = path.toLowerCase();
  return SKIP.some((p) => lower === p || lower.startsWith(`${p}/`));
};

const read = (store, key) => {
  try { return JSON.parse(store.getItem(key) || 'null'); } catch { return null; }
};
const write = (store, key, value) => {
  try { store.setItem(key, JSON.stringify(value)); } catch { /* private mode: shows again next visit */ }
};

/** Whether this browser should still see the card (not subscribed, not closed in the last 30 days). */
export function cardAllowed(now = Date.now()) {
  if (typeof window === 'undefined') return false;
  const saved = read(window.localStorage, CARD_KEY);
  if (saved?.subscribed) return false;
  if (saved?.dismissedAt && now - saved.dismissedAt < HIDE_DAYS * DAY_MS) return false;
  return !read(window.sessionStorage, SEEN_KEY);
}

const useStyles = makeStyles({
  card: {
    position: 'fixed',
    left: '24px',
    bottom: '24px',
    zIndex: 1000,
    width: '400px',
    maxWidth: 'calc(100vw - 32px)',
    // Short screens (a phone held sideways): the card scrolls inside, so ✕ stays on screen.
    maxHeight: 'calc(100vh - 48px)',
    overflowY: 'auto',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('20px', '20px', '16px'),
    boxShadow: '0 28px 56px -24px rgba(4, 26, 71, 0.45)',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('12px'),
    animationName: { from: { opacity: 0, transform: 'translateY(16px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
    animationDuration: '260ms',
    animationTimingFunction: 'ease-out',
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
    '@media (max-width: 560px)': { left: '16px', right: '16px', bottom: '16px', width: 'auto', maxWidth: 'none', maxHeight: 'calc(100vh - 32px)' },
  },
  close: {
    position: 'absolute',
    top: '10px',
    right: '10px',
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    ...shorthands.border('0'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: 'transparent',
    color: 'var(--ink-muted)',
    fontSize: '20px',
    cursor: 'pointer',
    ':hover': { backgroundColor: 'var(--surface-mist)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  head: { display: 'flex', ...shorthands.gap('14px'), alignItems: 'center', paddingRight: '40px' },
  tile: {
    width: '56px',
    height: '60px',
    flexShrink: 0,
    ...shorthands.borderRadius('14px'),
    background: 'radial-gradient(circle at 20% 25%, #FFF8B8, #FFE95C 65%, #FFE14A)',
    color: '#041A47',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 1,
  },
  day: { fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '26px' },
  month: { fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: '#0047B9', marginTop: '3px' },
  eyebrow: { margin: '0 0 3px', fontSize: '11.5px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--leaf-700)' },
  title: { margin: 0, fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '21px', lineHeight: 1.2, color: 'var(--blue-950)' },
  text: { margin: 0, fontSize: '15px', lineHeight: 1.55, color: 'var(--ink-muted)' },
  donePad: { paddingRight: '40px' },
});

export default function UpdatesCard() {
  const { t } = useTranslation();
  const styles = useStyles();
  const uid = useId();
  const { pathname } = useLocation();
  const registration = useRegistrationState();
  const [open, setOpen] = useState(false);
  const [signedUp, setSignedUp] = useState(false);
  const cardRef = useRef(null);
  // Off for everyone once registration opens, closes or fills up, and after the conference.
  const campaignOn = registration === 'soon' && getConventionPhase() === 'upcoming';
  const eligible = campaignOn && !skippedPath(pathname);

  // Shows after half the page is scrolled or 30 seconds, and only once the cookie banner is answered.
  useEffect(() => {
    if (!eligible || open || !cardAllowed()) return undefined;
    let triggered = false;
    let wait = null;
    const show = () => {
      if (!localStorage.getItem('cookieConsent')) return false;
      // Not while the chat panel is open: the visitor may be typing in it.
      if (document.querySelector('[data-chat-open]')) return false;
      if (!cardAllowed()) return true;
      write(window.sessionStorage, SEEN_KEY, true);
      setOpen(true);
      return true;
    };
    const trigger = () => {
      if (triggered) return;
      triggered = true;
      if (!show()) wait = setInterval(() => { if (show()) clearInterval(wait); }, 1000);
    };
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max >= 0.5) trigger();
    };
    const timer = setTimeout(trigger, DELAY_MS);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      clearInterval(wait);
      window.removeEventListener('scroll', onScroll);
    };
  }, [eligible, open]);

  // A page without the card (or registration opening) closes it for good: it never comes back
  // with an emptied form when the visitor returns to another page.
  useEffect(() => {
    if (!eligible && open) setOpen(false);
  }, [eligible, open]);

  // On a phone the round buttons at the bottom right step aside while the card is open.
  const visible = open && eligible;
  useEffect(() => {
    if (!visible) return undefined;
    document.body.dataset.updatesCard = 'open';
    return () => { delete document.body.dataset.updatesCard; };
  }, [visible]);

  const close = useCallback(() => {
    // Another tab may have recorded a sign-up since this card opened: never overwrite it.
    if (!signedUp && !read(window.localStorage, CARD_KEY)?.subscribed) write(window.localStorage, CARD_KEY, { dismissedAt: Date.now() });
    setOpen(false);
  }, [signedUp]);

  // The form itself records the sign-up for every placement; the card only changes what it shows.
  const subscribed = useCallback(() => setSignedUp(true), []);

  // Esc closes the card wherever focus is, unless a dialog (the optional details step) is open.
  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [visible, close]);

  if (!visible) return null;
  return (
    <aside ref={cardRef} className={styles.card} aria-labelledby={`${uid}-title`}>
      <button type="button" className={styles.close} onClick={close} aria-label={t('conferenceUpdates.close')}>✕</button>
      {!signedUp && (
        <>
          <div className={styles.head}>
            <div className={styles.tile} aria-hidden="true">
              <span className={styles.day}>{t('updatesCard.day')}</span>
              <span className={styles.month}>{t('updatesCard.month')}</span>
            </div>
            <div>
              <p className={styles.eyebrow}>{t('updatesCard.dates')}</p>
              <p id={`${uid}-title`} className={styles.title}>{t('updatesCard.title')}</p>
            </div>
          </div>
          <p className={styles.text}>{t('updatesCard.text')}</p>
        </>
      )}
      {signedUp && <span id={`${uid}-title`} hidden>{t('updatesCard.title')}</span>}
      <ConferenceUpdatesForm placement="corner" heading={t('updatesCard.title')} onSubscribed={subscribed} className={signedUp ? styles.donePad : undefined} />
    </aside>
  );
}
