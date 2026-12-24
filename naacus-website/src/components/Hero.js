import React, { useRef, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  makeStyles,
  mergeClasses,
  shorthands,
  Text,
} from '@fluentui/react-components';
import { useNavigate } from 'react-router-dom';
import { handleNavigation } from '../services/navigationService';
import { useAnalytics } from '../hooks/useAnalytics';
import { ArrowRight20Regular } from '@fluentui/react-icons';
import { Button, Eyebrow } from './ui';
import { convention2027, getConventionPhase, getDaysUntilConvention } from '../data/convention2027';
import { colors, fonts } from '../config/theme';

const useStyles = makeStyles({
  hero: {
    position: 'relative',
    backgroundColor: '#ffffff',
    ...shorthands.padding('0', '32px'),
    paddingTop: 'calc(100px + var(--announcement-height, 0px))',
    '@media (max-width: 768px)': {
      ...shorthands.padding('0', '12px'),
      paddingTop: 'calc(76px + var(--announcement-height, 0px))',
    },
  },
  frame: {
    position: 'relative',
    maxWidth: '1376px',
    minHeight: 'min(78vh, 680px)',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.borderRadius('28px'),
    overflow: 'hidden',
    backgroundColor: colors.primary.darkest,
    display: 'flex',
    alignItems: 'flex-end',
    ...shorthands.padding('64px', '72px'),
    '@media (max-width: 900px)': {
      minHeight: 'auto',
      display: 'block',
      ...shorthands.padding('0'),
      overflow: 'visible',
      backgroundColor: 'transparent',
    },
  },
  backgroundSlideshow: {
    position: 'absolute',
    inset: 0,
    zIndex: 0,
    overflow: 'hidden',
    '@media (max-width: 900px)': {
      position: 'relative',
      height: '300px',
      ...shorthands.borderRadius('22px', '22px', '0', '0'),
    },
  },
  backgroundImage: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center 30%',
    opacity: 0,
    transition: 'opacity 1.6s ease-in-out',
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
  },
  backgroundImageActive: {
    opacity: 1,
  },
  card: {
    position: 'relative',
    zIndex: 2,
    width: '100%',
    maxWidth: '600px',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('44px'),
    boxShadow: '0 30px 60px -24px rgba(4, 26, 71, 0.5)',
    '@media (max-width: 900px)': {
      maxWidth: 'none',
      ...shorthands.borderRadius('0', '0', '22px', '22px'),
      ...shorthands.border('1px', 'solid', colors.surface.line),
      borderTopWidth: '0',
      boxShadow: 'none',
      ...shorthands.padding('26px', '22px'),
    },
  },
  heroTitle: {
    display: 'block',
    fontSize: 'clamp(2.75rem, 5vw, 4.25rem)',
    fontWeight: '600',
    lineHeight: '1.02',
    letterSpacing: '-0.025em',
    color: colors.ink.strong,
    ...shorthands.margin('0', '0', '18px'),
  },
  heroDescription: {
    display: 'block',
    fontSize: '1.0625rem',
    lineHeight: '1.7',
    color: colors.ink.body,
    ...shorthands.margin('0', '0', '28px'),
  },
  heroButtons: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    '@media (max-width: 520px)': {
      flexDirection: 'column',
      alignItems: 'stretch',
    },
  },
  badge: {
    position: 'absolute',
    zIndex: 3,
    right: '40px',
    top: '40px',
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('14px'),
    ...shorthands.padding('18px', '22px'),
    ...shorthands.borderRadius('20px'),
    backgroundColor: colors.primary.darkest,
    color: '#ffffff',
    textDecorationLine: 'none',
    boxShadow: '0 18px 40px -16px rgba(0, 0, 0, 0.5)',
    // A soft sunburst ring every 3 s marks the convention as live news.
    animationName: {
      '0%, 100%': { boxShadow: '0 18px 40px -16px rgba(0, 0, 0, 0.5), 0 0 0 0 rgba(255, 246, 135, 0)' },
      '50%': { boxShadow: '0 18px 40px -16px rgba(0, 0, 0, 0.5), 0 0 0 7px rgba(255, 246, 135, 0.28)' },
    },
    animationDuration: '3s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
    transition: 'transform 0.2s ease',
    ':hover': { transform: 'translateY(-2px)', color: '#ffffff' },
    ':focus-visible': { outlineWidth: '3px', outlineStyle: 'solid', outlineColor: colors.sun.main, outlineOffset: '3px' },
    '@media (max-width: 900px)': {
      right: '12px',
      top: '12px',
      ...shorthands.padding('12px', '16px'),
    },
  },
  badgeDays: {
    fontFamily: fonts.serif,
    fontWeight: 600,
    fontSize: '2.5rem',
    lineHeight: 1,
    color: colors.sun.main,
    '@media (max-width: 900px)': { fontSize: '1.75rem' },
  },
  badgeText: {
    fontSize: '0.875rem',
    lineHeight: 1.4,
    '& strong': { color: colors.sun.main },
  },
  dots: {
    position: 'absolute',
    zIndex: 3,
    right: '40px',
    bottom: '32px',
    display: 'flex',
    ...shorthands.gap('8px'),
    '@media (max-width: 900px)': {
      top: '270px',
      bottom: 'auto',
      right: '20px',
    },
  },
  dot: {
    width: '28px',
    height: '3px',
    ...shorthands.border('none'),
    ...shorthands.padding('0'),
    ...shorthands.borderRadius('2px'),
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.85)',
    },
    '&:focus-visible': {
      outline: '2px solid #ffffff',
      outlineOffset: '4px',
    },
  },
  dotActive: {
    backgroundColor: '#FFF687',
    width: '44px',
  },
});

function Hero() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackMembershipCTA, trackConventionCTA, trackMinistryCTA } = useAnalytics();
  const heroRef = useRef(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const defaultHeroImages = [
    '/images/hero/0cddcc4.webp',
    '/images/hero/1ece201.webp',
    '/images/hero/2074c6e.webp',
  ];

  const [heroImages, setHeroImages] = useState(defaultHeroImages);

  useEffect(() => {
    let isMounted = true;

    const loadHeroImages = async () => {
      try {
        const response = await fetch('/content/hero-images.json', { cache: 'no-store' });
        if (!response.ok) {
          return;
        }

        const payload = await response.json();
        if (!isMounted) {
          return;
        }

        if (Array.isArray(payload?.images) && payload.images.length > 0) {
          const sanitized = payload.images
            .map((item) => {
              if (typeof item === 'string') {
                return item.trim();
              }

              if (item && typeof item === 'object' && typeof item.image === 'string') {
                return item.image.trim();
              }

              return '';
            })
            .filter((item) => item.length > 0);

          if (sanitized.length > 0) {
            setHeroImages(sanitized);
            setCurrentImageIndex(0);
          }
        }
      } catch (error) {
        // Keep defaults when content config cannot be loaded.
      }
    };

    loadHeroImages();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (reducedMotion?.matches) return undefined;
    const interval = setInterval(() => {
      setCurrentImageIndex((prevIndex) => (prevIndex + 1) % heroImages.length);
    }, 8000);

    return () => clearInterval(interval);
  }, [heroImages.length]);

  const handleJoinClick = () => {
    trackMembershipCTA('Join Community', 'hero_primary_cta');
    handleNavigation({ path: '/membership', sectionId: null, currentPathname: '/', navigate });
  };

  const handleMinistriesClick = () => {
    trackMinistryCTA('Explore Our Ministries', 'hero_secondary_cta');
    handleNavigation({ path: '/fellowship-ministries', sectionId: null, currentPathname: '/', navigate });
  };

  const handleConventionClick = (event) => {
    event.preventDefault();
    trackConventionCTA('Countdown badge', 'hero');
    navigate(convention2027.pagePath);
  };

  const showBadge = getConventionPhase() === 'upcoming';
  const daysToGo = getDaysUntilConvention();
  const conventionCity = i18n.resolvedLanguage === 'fr' && convention2027.city === 'Philadelphia' ? 'Philadelphie' : convention2027.city;

  return (
    <section id="home" className={styles.hero} ref={heroRef} aria-labelledby="hero-title">
      <div className={styles.frame}>
        <div className={styles.backgroundSlideshow} aria-hidden="true">
          {heroImages.map((src, index) => (
            <img
              key={src}
              src={src}
              alt=""
              width="1920"
              height="1080"
              decoding="async"
              loading={index === 0 ? 'eager' : 'lazy'}
              fetchPriority={index === 0 ? 'high' : 'low'}
              className={mergeClasses(styles.backgroundImage, index === currentImageIndex ? styles.backgroundImageActive : '')}
            />
          ))}
        </div>

        {showBadge && (
          <a href={convention2027.pagePath} className={styles.badge} onClick={handleConventionClick}>
            <span className={styles.badgeDays}>{daysToGo}</span>
            <span className={styles.badgeText}>
              {t('hero.countdownText')}
              <br />
              <strong>{t('hero.countdownLink', { city: conventionCity })} →</strong>
            </span>
          </a>
        )}

        <div className={styles.card}>
          <Eyebrow>{t('hero.eyebrow')}</Eyebrow>
          <Text as="h1" id="hero-title" className={styles.heroTitle}>{t('hero.title').trim()}</Text>
          <Text as="p" className={styles.heroDescription}>{t('hero.description')}</Text>
          <div className={styles.heroButtons}>
            <Button onClick={handleJoinClick} iconAfter={<ArrowRight20Regular />}>
              {t('heroButtons.becomeMember')}
            </Button>
            <Button variant="secondary" onClick={handleMinistriesClick}>
              {t('heroButtons.exploreMinistries')}
            </Button>
          </div>
        </div>

        {heroImages.length > 1 && (
          <div className={styles.dots}>
            {heroImages.map((src, index) => (
              <button
                key={src}
                type="button"
                className={mergeClasses(styles.dot, index === currentImageIndex ? styles.dotActive : '')}
                onClick={() => setCurrentImageIndex(index)}
                aria-label={t('hero.slideLabel', { number: index + 1, total: heroImages.length })}
                aria-pressed={index === currentImageIndex}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default Hero;
