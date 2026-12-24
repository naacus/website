import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import { ArrowRight20Regular } from '@fluentui/react-icons';
import { colors, fonts } from '../../config/theme';
import { communityPhotos } from '../../data/communityPhotos';
import { Button, Container, Section, SectionHeading } from '../ui';

const useStyles = makeStyles({
  head: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    ...shorthands.gap('24px'),
    marginBottom: '40px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gridAutoRows: '200px',
    ...shorthands.gap('16px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 860px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridAutoRows: '170px' },
  },
  tile: {
    position: 'relative',
    ...shorthands.overflow('hidden'),
    ...shorthands.borderRadius('18px'),
    backgroundColor: colors.surface.mist,
    ...shorthands.margin('0'),
  },
  first: { gridColumn: 'span 2', gridRow: 'span 2' },
  img: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  caption: {
    position: 'absolute',
    left: '12px',
    bottom: '12px',
    backgroundColor: 'rgba(4, 26, 71, 0.85)',
    color: '#ffffff',
    fontSize: '0.8rem',
    fontWeight: 600,
    ...shorthands.padding('6px', '12px'),
    ...shorthands.borderRadius('999px'),
  },
  quote: {
    gridColumn: 'span 2',
    ...shorthands.borderRadius('18px'),
    backgroundColor: colors.primary.darkest,
    color: '#ffffff',
    ...shorthands.padding('28px'),
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    ...shorthands.gap('10px'),
    fontFamily: fonts.serif,
    fontSize: '1.4rem',
    lineHeight: 1.3,
  },
  quoteBy: { fontFamily: fonts.sans, color: colors.sun.main, fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.12em' },
});

/** "Our community in action": approved photos only (src/data/communityPhotos.js). */
export default function CommunityGallery({ photos = communityPhotos }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();
  if (!Array.isArray(photos) || photos.length < 3) return null;
  const shown = photos.slice(0, 5);

  return (
    <Section id="community" tone="white" aria-labelledby="community-title">
      <Container>
        <div className={styles.head}>
          <SectionHeading
            id="community-title"
            eyebrow={t('communityGallery.eyebrow')}
            title={t('communityGallery.title')}
            subtitle={t('communityGallery.lead')}
          />
          <Button
            variant="secondary"
            href="/2025"
            iconAfter={<ArrowRight20Regular />}
            onClick={(event) => { event.preventDefault(); navigate('/2025'); }}
          >
            {t('communityGallery.cta')}
          </Button>
        </div>
        <ul className={styles.grid}>
          {shown.map((photo, index) => (
            <li key={photo.src} className={`${styles.tile} ${index === 0 ? styles.first : ''}`}>
              <figure style={{ margin: 0, height: '100%' }}>
                <img className={styles.img} src={photo.src} alt={photo.alt} loading="lazy" decoding="async" />
                <figcaption className={styles.caption}>{t(`communityGallery.categories.${photo.category}`)}</figcaption>
              </figure>
            </li>
          ))}
          <li className={styles.quote}>
            <Text as="p" style={{ margin: 0, fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', color: 'inherit' }}>
              “{t('communityGallery.quote')}”
            </Text>
            <span className={styles.quoteBy}>NAACUS</span>
          </li>
        </ul>
      </Container>
    </Section>
  );
}
