import React from 'react';
import { 
  makeStyles,
  shorthands,
  tokens,
  Text,
  Card,
  Button
} from '@fluentui/react-components';
import { Image24Regular, Video24Regular } from '@fluentui/react-icons';
import { getGalleryItems } from '../data/galleryData';
import { useAnalytics } from '../hooks/useAnalytics';

const useStyles = makeStyles({
  gallery: {
    backgroundColor: '#FAFAF3',
    ...shorthands.padding('50px', '20px'),
  },
  sectionTitle: {
    fontSize: '2rem',
    textAlign: 'center',
    marginBottom: '16px',
    color: tokens.colorNeutralForeground1,
    fontWeight: '600',
    display: 'block',
    letterSpacing: '-0.02em',
    '@media (max-width: 768px)': {
      fontSize: '1.5rem',
    },
  },
  sectionSubtitle: {
    fontSize: '1.125rem',
    textAlign: 'center',
    marginBottom: '40px',
    color: tokens.colorNeutralForeground2,
    maxWidth: '800px',
    margin: '0 auto 40px',
    lineHeight: '1.6',
    display: 'block',
    '@media (max-width: 768px)': {
      fontSize: '1rem',
      padding: '0 10px',
    },
  },
  content: {
    maxWidth: '1200px',
    ...shorthands.margin('0', 'auto'),
  },
  galleryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    ...shorthands.gap('24px'),
    marginBottom: '32px',
    '@media (max-width: 768px)': {
      gridTemplateColumns: '1fr',
    },
  },
  galleryCard: {
    ...shorthands.padding('0'),
    ...shorthands.overflow('hidden'),
    ...shorthands.transition('all', '0.3s', 'ease'),
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
    ...shorthands.borderRadius('8px'),
    '&:hover': {
      transform: 'translateY(-8px)',
      boxShadow: tokens.shadow16,
    },
  },
  imageContainer: {
    width: '100%',
    height: '250px',
    backgroundColor: '#f0f7ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '4rem',
    color: tokens.colorBrandBackground,
  },
  cardContent: {
    ...shorthands.padding('20px'),
  },
  cardTitle: {
    fontSize: '1.2rem',
    fontWeight: '600',
    marginBottom: '10px',
    color: tokens.colorNeutralForeground1,
    display: 'block',
    '@media (max-width: 768px)': {
      fontSize: '1.05rem',
    },
  },
  cardDescription: {
    fontSize: '1rem',
    lineHeight: '1.6',
    color: tokens.colorNeutralForeground2,
    marginBottom: '15px',
    display: 'block',
  },
  ctaSection: {
    textAlign: 'center',
    ...shorthands.padding('32px', '20px'),
    backgroundColor: '#f0f7ff',
    ...shorthands.borderRadius('12px'),
  },
  ctaText: {
    fontSize: '1.2rem',
    marginBottom: '20px',
    color: tokens.colorNeutralForeground1,
    fontWeight: '500',
    display: 'block',
    textAlign: 'center',
  },
});

function Gallery() {
  const styles = useStyles();
  const { trackContactCTA, trackResourceDownload } = useAnalytics();

  const galleryItems = getGalleryItems();

  const handleGalleryItemClick = (itemTitle) => {
    trackResourceDownload(itemTitle, 'gallery');
  };

  const handleContactShare = () => {
    trackContactCTA('Contact to Share', 'gallery_cta');
    const element = document.getElementById('contact');
    if (element) element.scrollIntoView({ behavior: 'smooth' });
  };

  // Render icon based on type
  const renderIcon = (type) => {
    switch (type) {
      case 'video':
        return <Video24Regular />;
      case 'photos':
      default:
        return <Image24Regular />;
    }
  };

  return (
    <section id="gallery" className={styles.gallery}>
      <Text as="h2" className={styles.sectionTitle}>Gallery & Videos</Text>
      <Text as="p" className={styles.sectionSubtitle}>
        Explore photos and videos from NAACUS events, conferences, liturgical celebrations, 
        and community activities that bring African Catholics together in faith and fellowship.
      </Text>
      <div className={styles.content}>
        <div className={styles.galleryGrid}>
          {galleryItems.map((item) => (
            <Card key={item.id} className={styles.galleryCard} onClick={() => handleGalleryItemClick(item.title)}>
              <div className={styles.imageContainer}>
                {renderIcon(item.type)}
              </div>
              <div className={styles.cardContent}>
                <Text className={styles.cardTitle}>{item.title}</Text>
                <Text className={styles.cardDescription}>{item.description}</Text>
              </div>
            </Card>
          ))}
        </div>
        <div className={styles.ctaSection}>
          <Text as="p" className={styles.ctaText}>
            Want to share photos or videos from your local NAACUS events?
          </Text>
          <Button 
            appearance="primary" 
            size="large"
            onClick={handleContactShare}
          >
            Contact Us to Share
          </Button>
        </div>
      </div>
    </section>
  );
}

export default Gallery;
