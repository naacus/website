import { useEffect, useState } from 'react';
import { isPrerender } from '../utils/motion';

/** Splits the time left (ms) into whole days, hours, minutes and seconds; never below 0. */
export const splitTimeLeft = (ms) => {
  const total = Math.max(0, Math.ceil((Number(ms) || 0) / 1000)); // rounds up: 0 only once it is over
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    done: total === 0,
  };
};

/** Two digits for hours, minutes and seconds, so the countdown keeps its width. */
export const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Time left until `target` (a date string with its time zone, or a Date), ticking on each new
 * second. Stops at 0. The prerender snapshot keeps one fixed reading: the page re-renders on load.
 */
export default function useCountdown(target) {
  const end = new Date(target).getTime();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (isPrerender() || !Number.isFinite(end)) return undefined;
    let timer;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current < end) timer = setTimeout(tick, 1000 - (current % 1000) + 10);
    };
    tick();
    return () => clearTimeout(timer);
  }, [end]);

  return splitTimeLeft(end - now);
}
