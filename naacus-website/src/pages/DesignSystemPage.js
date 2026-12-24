import React, { useEffect } from 'react';
import { Text, makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import {
  ArrowRight20Regular,
  Heart20Regular,
  People24Regular,
  Calendar24Regular,
  BookOpen24Regular,
  Globe24Regular,
} from '@fluentui/react-icons';
import { colors, fonts, shadows, borderRadius } from '../config/theme';
import { Button, Card, Container, Eyebrow, IconTile, Section, SectionHeading } from '../components/ui';

/**
 * Internal living reference for the NAACUS design kit.
 * Not linked from navigation; marked noindex. Copy here is developer-facing documentation.
 */
const useStyles = makeStyles({
  hero: {
    paddingTop: 'calc(160px + var(--announcement-height, 0px))',
    '@media (max-width: 768px)': { paddingTop: 'calc(120px + var(--announcement-height, 0px))' },
  },
  group: {
    marginBottom: '72px',
  },
  groupTitle: {
    display: 'block',
    fontSize: '1.5rem',
    fontWeight: '600',
    ...shorthands.margin('0', '0', '8px'),
  },
  groupNote: {
    display: 'block',
    color: colors.ink.muted,
    ...shorthands.margin('0', '0', '28px'),
  },
  swatches: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
    ...shorthands.gap('16px'),
  },
  swatch: {
    ...shorthands.borderRadius('14px'),
    ...shorthands.border('1px', 'solid', colors.surface.line),
    ...shorthands.overflow('hidden'),
    backgroundColor: '#ffffff',
  },
  chip: {
    height: '88px',
  },
  swatchMeta: {
    ...shorthands.padding('12px', '14px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('2px'),
  },
  swatchName: { fontWeight: '600', color: colors.ink.strong, fontSize: '0.9rem' },
  swatchValue: { fontFamily: 'Menlo, monospace', fontSize: '0.8rem', color: colors.ink.muted },
  typeRow: {
    display: 'grid',
    gridTemplateColumns: '180px 1fr',
    alignItems: 'baseline',
    ...shorthands.gap('24px'),
    ...shorthands.padding('20px', '0'),
    ...shorthands.borderBottom('1px', 'solid', colors.surface.line),
    '@media (max-width: 640px)': { gridTemplateColumns: '1fr', ...shorthands.gap('6px') },
  },
  typeLabel: { fontFamily: 'Menlo, monospace', fontSize: '0.8rem', color: colors.ink.muted },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('16px'),
  },
  darkPanel: {
    ...shorthands.padding('32px'),
    ...shorthands.borderRadius('16px'),
    backgroundColor: colors.primary.darkest,
    marginTop: '16px',
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr' },
  },
  tokenBox: {
    width: '120px',
    height: '80px',
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', colors.surface.line),
    display: 'flex',
    alignItems: 'flex-end',
    ...shorthands.padding('10px'),
    fontFamily: 'Menlo, monospace',
    fontSize: '0.75rem',
    color: colors.ink.muted,
  },
  toneDemo: {
    ...shorthands.borderRadius('16px'),
    ...shorthands.overflow('hidden'),
    ...shorthands.border('1px', 'solid', colors.surface.line),
    marginBottom: '16px',
  },
  cardTitle: { display: 'block', fontSize: '1.15rem', fontWeight: '600', color: colors.ink.strong, margin: '20px 0 8px' },
  cardText: { display: 'block', color: colors.ink.muted, lineHeight: '1.6' },
  code: {
    display: 'block',
    whiteSpace: 'pre',
    overflowX: 'auto',
    fontFamily: 'Menlo, monospace',
    fontSize: '0.82rem',
    lineHeight: '1.6',
    backgroundColor: colors.primary.darkest,
    color: '#DFE6F2',
    ...shorthands.padding('20px', '24px'),
    ...shorthands.borderRadius('12px'),
    marginTop: '20px',
  },
});

const palette = [
  { group: 'Logo blue', items: [['Deep globe blue', colors.primary.darkest], ['Blue hover', colors.primary.dark], ['★ Logo globe blue', colors.primary.main], ['Focus blue', colors.primary.light], ['★ Ring indigo', colors.indigo.main]] },
  { group: 'Logo leaf green', items: [['★ Wordmark green', colors.leaf.main], ['★ Africa green', colors.leaf.bright], ['Leaf text', colors.leaf.text], ['Leaf tint', colors.leaf.light]] },
  { group: 'Logo sunburst', items: [['★ Sunburst', colors.sun.main], ['Sun tint', colors.sun.light], ['IHS olive', colors.sun.olive]] },
  { group: 'Ink', items: [['Ink strong', colors.ink.strong], ['Ink body', colors.ink.body], ['Ink muted', colors.ink.muted]] },
  { group: 'Surfaces', items: [['White', colors.surface.white], ['Ivory', colors.surface.ivory], ['Leaf tint', colors.surface.leaf], ['Mist', colors.surface.mist], ['Line', colors.surface.line]] },
  { group: 'Status', items: [['Error', colors.status.error], ['Success', colors.status.success]] },
];

const typeScale = [
  ['Display / h1', { fontFamily: fonts.serif, fontSize: 'clamp(3rem, 6.4vw, 5.5rem)', fontWeight: 600, lineHeight: 1.02, letterSpacing: '-0.025em' }, 'Together with Christ'],
  ['Section / h2', { fontFamily: fonts.serif, fontSize: 'clamp(2rem, 3.4vw, 2.75rem)', fontWeight: 600, lineHeight: 1.12, letterSpacing: '-0.02em' }, 'Our Mission'],
  ['Lead (serif)', { fontFamily: fonts.serif, fontSize: '1.6rem', lineHeight: 1.5 }, 'Uniting African Catholics across the United States.'],
  ['Card title / h3', { fontFamily: fonts.sans, fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em' }, 'Women’s Ministry'],
  ['Body', { fontFamily: fonts.sans, fontSize: '1rem', lineHeight: 1.65 }, 'Faith formation, leadership development, cultural celebration and service.'],
  ['Eyebrow', { fontFamily: fonts.sans, fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: colors.leaf.text }, 'Save the date'],
];

function Group({ title, note, children }) {
  const styles = useStyles();
  return (
    <div className={styles.group}>
      <Text as="h2" className={styles.groupTitle}>{title}</Text>
      {note && <Text as="p" className={styles.groupNote}>{note}</Text>}
      {children}
    </div>
  );
}

export default function DesignSystemPage() {
  const styles = useStyles();

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => document.head.removeChild(meta);
  }, []);

  return (
    <>
      <Section tone="ivory" spacing="md" className={styles.hero}>
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="NAACUS Design Kit"
            title="Design system reference"
            subtitle="Tokens and components for building consistent NAACUS pages. Tokens live in src/config/theme.js; components in src/components/ui."
          />
        </Container>
      </Section>

      <Section tone="white">
        <Container>
          <Group title="Color" note="Every brand colour comes from the NAACUS logo (★ = sampled exactly). Logo blue carries actions, sunburst yellow highlights on blue, leaf green marks accents. Use Leaf text for green text on light backgrounds.">
            {palette.map((block) => (
              <div key={block.group} style={{ marginBottom: 28 }}>
                <Eyebrow>{block.group}</Eyebrow>
                <div className={styles.swatches}>
                  {block.items.map(([name, value]) => (
                    <div key={name} className={styles.swatch}>
                      <div className={styles.chip} style={{ backgroundColor: value }} />
                      <div className={styles.swatchMeta}>
                        <span className={styles.swatchName}>{name}</span>
                        <span className={styles.swatchValue}>{value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </Group>

          <Group title="Typography" note="Source Serif 4 for display headings (h1/h2 are serif site-wide). Inter for UI and body copy. Both self-hosted.">
            {typeScale.map(([label, style, sample]) => (
              <div key={label} className={styles.typeRow}>
                <span className={styles.typeLabel}>{label}</span>
                <span style={{ color: colors.ink.strong, ...style }}>{sample}</span>
              </div>
            ))}
          </Group>

          <Group title="Buttons" note="<Button variant='primary|secondary|sun|outlineLight|link|linkLight' size href icon iconAfter>. One primary action per view; use link for tertiary actions.">
            <div className={styles.row}>
              <Button iconAfter={<ArrowRight20Regular />}>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="sun" icon={<Heart20Regular />}>Sun</Button>
              <Button variant="link" iconAfter={<ArrowRight20Regular />}>Link action</Button>
              <Button size="md">Medium</Button>
              <Button size="md" variant="secondary">Medium secondary</Button>
            </div>
            <div className={mergeClasses(styles.row, styles.darkPanel)}>
              <Button variant="sun" iconAfter={<ArrowRight20Regular />}>Sun on blue</Button>
              <Button variant="outlineLight">Outline light</Button>
              <Button variant="linkLight">Link light</Button>
            </div>
            <Text className={styles.code}>{`import { Button } from '../components/ui';

<Button onClick={join} iconAfter={<ArrowRight20Regular />}>Become a Member</Button>
<Button variant="secondary" href="/events">View events</Button>`}</Text>
          </Group>

          <Group title="Cards & icon tiles" note="<Card variant='elevated|outline|tinted' interactive>, <IconTile tone='blue|sun|leaf|light' size='md|lg'>.">
            <div className={styles.grid3}>
              <Card interactive>
                <IconTile><People24Regular /></IconTile>
                <Text className={styles.cardTitle}>Elevated · interactive</Text>
                <Text className={styles.cardText}>Default card for feature grids. Lifts on hover with a leaf-green edge.</Text>
              </Card>
              <Card variant="outline">
                <IconTile tone="sun"><Calendar24Regular /></IconTile>
                <Text className={styles.cardTitle}>Outline</Text>
                <Text className={styles.cardText}>Quiet container for lists, quotes and contact details.</Text>
              </Card>
              <Card variant="tinted">
                <IconTile tone="leaf"><BookOpen24Regular /></IconTile>
                <Text className={styles.cardTitle}>Tinted</Text>
                <Text className={styles.cardText}>Ivory card for use on white sections.</Text>
              </Card>
            </div>
          </Group>

          <Group title="Section tones" note="<Section tone='white|ivory|leaf|mist|navy' spacing='lg|md|sm'> + <Container size='narrow|default|wide'>. Alternate tones to separate content; reserve navy for one emphasis band per page.">
            {['white', 'ivory', 'leaf', 'mist', 'navy'].map((tone) => (
              <div key={tone} className={styles.toneDemo}>
                <Section tone={tone} spacing="sm" as="div">
                  <Container>
                    <SectionHeading
                      as="h3"
                      eyebrow={`tone="${tone}"`}
                      title="Section heading"
                      subtitle="Eyebrow, serif title and lead paragraph from <SectionHeading>."
                      tone={tone === 'navy' ? 'light' : 'default'}
                    />
                  </Container>
                </Section>
              </div>
            ))}
          </Group>

          <Group title="Radius & elevation">
            <div className={styles.row}>
              {Object.entries(borderRadius).filter(([k]) => k !== 'full').map(([name, value]) => (
                <div key={name} className={styles.tokenBox} style={{ borderRadius: value }}>{name} · {value}</div>
              ))}
            </div>
            <div className={styles.row} style={{ marginTop: 24 }}>
              {['card', 'cardHover', 'md', 'lg'].map((name) => (
                <div key={name} className={styles.tokenBox} style={{ boxShadow: shadows[name], borderRadius: 14, border: 'none' }}>{name}</div>
              ))}
            </div>
          </Group>

          <Group title="Icons" note="Fluent UI icons (Regular, 20/24px) inside IconTile. Do not use emoji as icons.">
            <div className={styles.row}>
              <IconTile><Globe24Regular /></IconTile>
              <IconTile tone="sun"><Heart20Regular /></IconTile>
              <IconTile tone="leaf"><BookOpen24Regular /></IconTile>
              <IconTile size="md"><Calendar24Regular /></IconTile>
            </div>
          </Group>
        </Container>
      </Section>
    </>
  );
}
