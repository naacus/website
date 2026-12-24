import { useEffect, useRef, useState } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.(REDUCED_MOTION_QUERY)?.matches);

// react-snap prerenders pages in Chromium with this user agent (its default). The
// saved HTML must show everything, so prerendering never arms an entrance.
const isPrerendering = () =>
  typeof navigator !== 'undefined' && /ReactSnap/i.test(navigator.userAgent || '');

/**
 * Plays an entrance once, the first time the element scrolls into view.
 *
 * - `armed` is true only after mount, when motion is allowed, the browser can
 *   observe visibility and the page is not being prerendered. Server-rendered and
 *   prerendered HTML is never armed, so content is always visible without JavaScript.
 * - `revealed` turns true when the element is at least `threshold` visible
 *   (immediately when motion is reduced or observation is unavailable).
 */
export function useRevealOnce({ threshold = 0.25 } = {}) {
  const ref = useRef(null);
  const [armed, setArmed] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion() || isPrerendering() || typeof window.IntersectionObserver !== 'function') {
      setRevealed(true);
      return undefined;
    }

    setArmed(true);
    const observer = new window.IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, armed, revealed };
}

/**
 * Counts from 0 to `target` once `start` is true, easing out over `duration` ms.
 * Returns `target` straight away when motion is reduced or `start` never arms.
 */
export function useCountUp(target, { start, armed, duration = 1300 } = {}) {
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (!armed || prefersReducedMotion()) {
      setValue(target);
      return undefined;
    }
    if (!start) {
      setValue(0);
      return undefined;
    }

    let frame;
    const startedAt = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      setValue(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, start, armed, duration]);

  return value;
}
