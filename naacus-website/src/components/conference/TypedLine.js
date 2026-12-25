import React, { useEffect, useRef, useState } from 'react';
import { makeStyles, shorthands } from '@fluentui/react-components';
import { prefersReducedMotion, isPrerender } from '../../utils/motion';

const START_MS = 1800;
const TYPE_MS = 85;
const ERASE_MS = 40;
const HOLD_MS = 1900;

const useStyles = makeStyles({
  line: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('4px'),
    minHeight: '44px',
    // Short laptop screens: tuck the 44px button into the gaps around it.
    '@media (min-width: 961px) and (max-height: 760px)': { ...shorthands.margin('-6px', '0') },
    '@media (max-width: 768px)': { ...shorthands.margin('-6px', '0') },
  },
  text: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 400,
    fontSize: '24px',
    lineHeight: 1.25,
    color: '#ffffff',
    whiteSpace: 'nowrap',
    '@media (min-width: 961px) and (max-height: 760px)': { fontSize: '20px' },
    '@media (max-width: 768px)': { fontSize: '18px' },
  },
  word: { fontWeight: 600, color: 'var(--sun-300)' },
  caret: {
    display: 'inline-block',
    width: '2px',
    height: '1em',
    marginLeft: '3px',
    verticalAlign: '-0.14em',
    backgroundColor: 'var(--sun-300)',
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
  // 44px target around a small 28px circle.
  toggle: {
    flexShrink: 0,
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    ...shorthands.padding('0'),
    ...shorthands.border('none'),
    backgroundColor: 'transparent',
    color: '#ffffff',
    cursor: 'pointer',
    '& > span': {
      width: '28px',
      height: '28px',
      display: 'grid',
      placeItems: 'center',
      ...shorthands.borderRadius('50%'),
      ...shorthands.border('1px', 'solid', 'rgba(255,255,255,.55)'),
      backgroundColor: 'rgba(4,26,71,.6)',
    },
    ':hover > span': { backgroundColor: 'var(--blue-700)' },
    ':focus-visible': { outline: 'none' },
    ':focus-visible > span': { outline: '3px solid var(--sun-300)', outlineOffset: '2px' },
  },
});

/**
 * "Four days of <word>": types each word, holds it, erases it, in a loop, with a pause button.
 * Reduced motion (or a prerender snapshot): the first word, still. Screen readers hear `sentence` once.
 */
export default function TypedLine({ prefix, words, sentence, pauseLabel, playLabel }) {
  const styles = useStyles();
  const list = Array.isArray(words) && words.length ? words : [''];
  const [still] = useState(() => prefersReducedMotion() || isPrerender());
  const [playing, setPlaying] = useState(!still);
  const [text, setText] = useState(list[0]);
  const index = useRef(0);
  const erasing = useRef(true);

  // Stop for good if the visitor turns reduced motion on while the page is open.
  useEffect(() => {
    const query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (!query?.addEventListener) return undefined;
    const onChange = () => { if (query.matches) setPlaying(false); };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!playing) {
      setText(list[index.current]);
      erasing.current = true;
      return undefined;
    }
    let timer;
    let current = list[index.current];
    const tick = () => {
      let wait = erasing.current ? ERASE_MS : TYPE_MS;
      if (erasing.current) {
        if (current.length) current = current.slice(0, -1);
        else { erasing.current = false; index.current = (index.current + 1) % list.length; }
      } else {
        const full = list[index.current];
        current = full.slice(0, current.length + 1);
        if (current === full) { erasing.current = true; wait = HOLD_MS; }
      }
      setText(current);
      timer = setTimeout(tick, wait);
    };
    timer = setTimeout(tick, START_MS);
    return () => clearTimeout(timer);
    // `list` comes from translations; restart only when the words themselves change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, list.join('|')]);

  return (
    <div className={styles.line}>
      <p className={styles.text}>
        <span className={styles.srOnly}>{sentence}</span>
        <span aria-hidden="true">
          {prefix} <b className={styles.word}>{text}</b>
          {playing && <span className={styles.caret} />}
        </span>
      </p>
      {!still && (
        <button type="button" className={styles.toggle} onClick={() => setPlaying((value) => !value)} aria-label={playing ? pauseLabel : playLabel}>
          <span>
            <svg aria-hidden="true" focusable="false" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <path d={playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z'} />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
