import { useEffect, useState } from 'react';

/** True when the visitor asks for reduced motion. */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** True while react-snap takes the prerendered snapshot: animations would freeze mid-way into the HTML. */
export const isPrerender = () => typeof navigator !== 'undefined' && navigator.userAgent === 'ReactSnap';

/**
 * Counts from 0 up to `target` once, easing out over `duration` ms.
 * Reduced motion or a prerender snapshot: shows `target` straight away. Never below 0.
 */
export function useCountUp(target, duration = 1300) {
  const end = Math.max(0, Number(target) || 0);
  const [value, setValue] = useState(() => (prefersReducedMotion() || isPrerender() ? end : 0));

  useEffect(() => {
    if (prefersReducedMotion() || isPrerender() || typeof window.requestAnimationFrame !== 'function') {
      setValue(end);
      return undefined;
    }
    let frame;
    const startedAt = window.performance.now();
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - startedAt) / duration));
      setValue(Math.round(end * (1 - (1 - k) ** 3)));
      if (k < 1) frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [end, duration]);

  return value;
}
