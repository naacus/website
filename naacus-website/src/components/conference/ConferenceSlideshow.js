import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { CONFERENCE_SLIDE_SECONDS, conferenceSlides } from '../../data/conferenceSlides';

const PANEL = 'rgba(4,26,71,.82)';

const useStyles = makeStyles({
  slide: {
    position: 'absolute',
    inset: 0,
    ...shorthands.margin('0'),
    transitionProperty: 'opacity',
    transitionDuration: '1s',
    transitionTimingFunction: 'ease',
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
  },
  img: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    height: '100%',
    objectFit: 'cover',
    display: 'block',
  },
  full: { width: '100%' },
  // Right two-thirds, fading in from the text side so faces stay clear of the words.
  side: {
    width: '66%',
    WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 34%)',
    maskImage: 'linear-gradient(90deg, transparent, #000 34%)',
    '@media (max-width: 860px)': { width: '100%', WebkitMaskImage: 'none', maskImage: 'none' },
  },
  shade: {
    position: 'absolute',
    inset: 0,
    backgroundImage:
      'linear-gradient(90deg, rgba(4,26,71,.95) 0%, rgba(4,26,71,.9) 34%, rgba(4,26,71,.7) 47%, rgba(4,26,71,.22) 64%, rgba(4,26,71,.06) 100%)',
    '@media (max-width: 860px)': { backgroundImage: 'none', backgroundColor: 'rgba(4,26,71,.72)' },
  },
  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('14px', '8px'),
  },
  buttons: { display: 'flex', ...shorthands.gap('8px') },
  control: {
    width: '44px',
    height: '44px',
    ...shorthands.borderRadius('50%'),
    ...shorthands.border('1.5px', 'solid', 'rgba(255,255,255,.6)'),
    backgroundColor: PANEL,
    color: '#ffffff',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    ...shorthands.padding('0'),
    ':hover': { backgroundColor: 'var(--blue-700)' },
    ':focus-visible': { outline: '3px solid var(--sun-300)', outlineOffset: '2px' },
  },
  caption: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#ffffff',
    backgroundColor: PANEL,
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('8px', '16px'),
  },
  credit: {
    fontSize: '12.5px',
    color: '#ffffff',
    backgroundColor: PANEL,
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('6px', '14px'),
    '& a': { color: '#ffffff' },
    '& a:hover': { color: 'var(--sun-300)' },
    '& a:focus-visible': { outline: '2px solid var(--sun-300)', outlineOffset: '2px' },
  },
});

const reducedMotionQuery = () =>
  typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

/**
 * Slideshow state: plays every CONFERENCE_SLIDE_SECONDS unless the visitor prefers reduced motion,
 * stops when they step through by hand, and can be paused or resumed.
 */
export function useConferenceSlideshow(slides = conferenceSlides) {
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !reducedMotionQuery()?.matches);
  // The pointer is over the controls: hold the current slide until it leaves.
  const [hovering, setHovering] = useState(false);
  // Pictures load the first time they are shown or are next in line, not all at once.
  const [seen, setSeen] = useState(() => new Set([0, 1 % count]));

  useEffect(() => {
    const query = reducedMotionQuery();
    if (!query?.addEventListener) return undefined;
    const onChange = () => { if (query.matches) setPlaying(false); };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!playing || hovering || count < 2) return undefined;
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), CONFERENCE_SLIDE_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [playing, hovering, count]);

  useEffect(() => {
    setSeen((previous) => {
      const next = (index + 1) % count;
      if (previous.has(index) && previous.has(next)) return previous;
      return new Set([...previous, index, next]);
    });
  }, [index, count]);

  const step = useCallback((by) => {
    setPlaying(false);
    setIndex((current) => (current + by + count) % count);
  }, [count]);

  return {
    slides,
    index,
    playing,
    seen,
    previous: () => step(-1),
    next: () => step(1),
    toggle: () => setPlaying((value) => !value),
    // Keyboard focus arriving in the controls (from outside) pauses for good, so a focused
    // credit link never changes or disappears; visitors resume with Play.
    controlEvents: {
      onFocus: (event) => {
        // Keyboard only (:focus-visible): a mouse click on Pause or Play must not pause first.
        const keyboard = typeof event.target.matches === 'function' && event.target.matches(':focus-visible');
        if (keyboard && !event.currentTarget.contains(event.relatedTarget)) setPlaying(false);
      },
      onPointerEnter: () => setHovering(true),
      onPointerLeave: () => setHovering(false),
    },
  };
}

/** The pictures and their shade; place first inside a `position: relative` hero. */
export function ConferenceSlides({ show }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <>
      {show.slides.map((slide, i) => {
        const active = i === show.index;
        return (
          <div key={slide.id} className={styles.slide} style={{ opacity: active ? 1 : 0 }} aria-hidden={!active}>
            {show.seen.has(i) && (
              <img
                className={mergeClasses(styles.img, slide.layout === 'full' ? styles.full : styles.side)}
                src={slide.src}
                alt={t(`convention2027Page.carousel.slides.${slide.id}.alt`)}
                style={{ objectPosition: slide.position }}
                decoding="async"
                fetchPriority={i === 0 ? 'high' : 'auto'}
              />
            )}
          </div>
        );
      })}
      <div className={styles.shade} aria-hidden="true" />
    </>
  );
}

export function SlideCredit({ credit, className }) {
  const { t } = useTranslation();
  const styles = useStyles();
  if (!credit) return null;
  return (
    <span className={mergeClasses(styles.credit, className)}>
      {t('convention2027Page.carousel.photo')}{' '}
      <a href={credit.url} target="_blank" rel="noopener noreferrer">{credit.author}</a>,{' '}
      <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer">{credit.license}</a>
      {credit.cropped ? `, ${t('convention2027Page.carousel.cropped')}` : ''}
    </span>
  );
}

const PATHS = {
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
  play: 'M8 5v14l11-7z',
};

function Icon({ name }) {
  const filled = name === 'pause' || name === 'play';
  return (
    <svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'}
      strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

/**
 * Caption, credit, and previous / pause / next buttons for the current picture.
 * compact: buttons only on screen; the caption is still read by screen readers, and the photo
 * credits are listed at the bottom of the page.
 */
export function ConferenceSlideControls({ show, className, compact = false }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const slide = show.slides[show.index];
  return (
    <div role="group" aria-label={t('convention2027Page.carousel.label')} className={mergeClasses(styles.bar, className)} {...show.controlEvents}>
      <span className={styles.buttons}>
        <button type="button" className={styles.control} onClick={show.previous} aria-label={t('convention2027Page.carousel.previous')}>
          <Icon name="previous" />
        </button>
        <button type="button" className={styles.control} onClick={show.toggle}
          aria-label={show.playing ? t('convention2027Page.carousel.pause') : t('convention2027Page.carousel.play')}>
          <Icon name={show.playing ? 'pause' : 'play'} />
        </button>
        <button type="button" className={styles.control} onClick={show.next} aria-label={t('convention2027Page.carousel.next')}>
          <Icon name="next" />
        </button>
      </span>
      <span className={compact ? 'visually-hidden' : styles.caption} aria-live={show.playing ? 'off' : 'polite'}>
        {t(`convention2027Page.carousel.slides.${slide.id}.caption`)}
      </span>
      {!compact && <SlideCredit credit={slide.credit} />}
    </div>
  );
}
