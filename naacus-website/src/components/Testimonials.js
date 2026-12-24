import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  makeStyles,
  shorthands,
  Text,
  Avatar,
} from '@fluentui/react-components';
import { dataService } from '../services/dataService';
import { colors } from '../config/theme';
import { Button, Card, Container, Section, SectionHeading } from './ui';

const FEATURED_COUNT = 3;

const useStyles = makeStyles({
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    marginBottom: '32px',
    '@media (min-width: 641px) and (max-width: 1024px)': {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
    '@media (max-width: 640px)': {
      gridTemplateColumns: '1fr',
    },
  },
  item: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    ...shorthands.margin('0'),
  },
  quoteMark: {
    display: 'block',
    fontFamily: "'Source Serif 4 Variable', Georgia, serif",
    fontSize: '4rem',
    lineHeight: '0.6',
    height: '28px',
    color: colors.leaf.main,
    marginBottom: '16px',
  },
  testimonialText: {
    display: 'block',
    fontSize: '1.02rem',
    lineHeight: '1.75',
    color: colors.ink.body,
    ...shorthands.margin('0', '0', '28px'),
  },
  author: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('14px'),
    ...shorthands.borderTop('1px', 'solid', colors.surface.line),
    paddingTop: '20px',
    marginTop: 'auto',
  },
  authorName: {
    display: 'block',
    fontSize: '1rem',
    fontWeight: '600',
    color: colors.ink.strong,
    lineHeight: '1.3',
  },
  more: {
    display: 'flex',
    justifyContent: 'center',
    marginTop: '8px',
  },
  authorLocation: {
    display: 'block',
    fontSize: '0.875rem',
    color: colors.ink.muted,
    marginTop: '2px',
  },
});

function Testimonials() {
  const { t } = useTranslation();
  const styles = useStyles();
  const [testimonials, setTestimonials] = useState([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadTestimonials = async () => {
      const data = await dataService.getTestimonials();
      if (isMounted) {
        setTestimonials(Array.isArray(data) ? data : []);
      }
    };

    loadTestimonials();

    return () => {
      isMounted = false;
    };
  }, []);

  // Entries marked `featured` in the CMS lead; otherwise the first three are shown.
  const ordered = [...testimonials.filter((item) => item.featured), ...testimonials.filter((item) => !item.featured)];
  const visible = showAll ? ordered : ordered.slice(0, FEATURED_COUNT);

  return (
    <Section id="testimonials" tone="white" aria-labelledby="testimonials-title">
      <Container>
        <SectionHeading
          id="testimonials-title"
          eyebrow={t('testimonials.eyebrow')}
          title={t('testimonials.title')}
          subtitle={t('testimonials.subtitle')}
          align="center"
        />

        <div className={styles.grid} id="testimonials-list">
          {visible.map((testimonial, index) => (
            <Card as="figure" key={index} variant="outline" className={styles.item}>
              <span className={styles.quoteMark} aria-hidden="true">“</span>
              <Text as="blockquote" className={styles.testimonialText}>
                {testimonial.text}
              </Text>
              <figcaption className={styles.author}>
                <Avatar
                  name={testimonial.author}
                  initials={testimonial.initial}
                  image={testimonial.photo ? { src: testimonial.photo } : undefined}
                  size={40}
                  color="brand"
                />
                <div>
                  <Text className={styles.authorName}>{testimonial.author}</Text>
                  <Text className={styles.authorLocation}>{testimonial.location}</Text>
                </div>
              </figcaption>
            </Card>
          ))}
        </div>

        {testimonials.length > FEATURED_COUNT && (
          <div className={styles.more}>
            <Button variant="secondary" aria-expanded={showAll} aria-controls="testimonials-list" onClick={() => setShowAll((value) => !value)}>
              {showAll ? t('testimonials.showFewer') : t('testimonials.readMore')}
            </Button>
          </div>
        )}
      </Container>
    </Section>
  );
}

export default Testimonials;
