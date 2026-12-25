import React from 'react';
import { Text, makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { colors } from '../../config/theme';
import Eyebrow from './Eyebrow';

const useStyles = makeStyles({
  root: {
    maxWidth: '760px',
    marginBottom: '56px',
    '@media (max-width: 768px)': {
      marginBottom: '40px',
    },
  },
  center: {
    textAlign: 'center',
    marginLeft: 'auto',
    marginRight: 'auto',
  },
  title: {
    display: 'block',
    fontSize: 'clamp(2rem, 3.6vw, 3rem)',
    lineHeight: '1.08',
    color: 'var(--blue-950)',
    fontWeight: '600',
    letterSpacing: '-0.02em',
    ...shorthands.margin('0'),
  },
  titleLight: {
    color: '#ffffff',
  },
  subtitle: {
    display: 'block',
    fontSize: '1.125rem',
    lineHeight: '1.7',
    color: colors.ink.muted,
    ...shorthands.margin('18px', '0', '0'),
    '@media (max-width: 768px)': {
      fontSize: '1.025rem',
    },
  },
  subtitleLight: {
    color: 'rgba(255, 255, 255, 0.78)',
  },
});

/**
 * Consistent section heading: optional eyebrow, serif title, optional lead.
 * align: 'left' | 'center'; tone: 'default' | 'light' (for navy sections)
 */
export default function SectionHeading({
  id,
  eyebrow,
  title,
  subtitle,
  align = 'left',
  tone = 'default',
  as = 'h2',
  className,
}) {
  const styles = useStyles();
  const isCenter = align === 'center';
  const isLight = tone === 'light';

  return (
    <div className={mergeClasses(styles.root, isCenter && styles.center, className)}>
      {eyebrow && <Eyebrow tone={tone} centered={isCenter}>{eyebrow}</Eyebrow>}
      <Text as={as} id={id} className={mergeClasses(styles.title, isLight && styles.titleLight)}>
        {title}
      </Text>
      {subtitle && (
        <Text as="p" className={mergeClasses(styles.subtitle, isLight && styles.subtitleLight)}>
          {subtitle}
        </Text>
      )}
    </div>
  );
}
