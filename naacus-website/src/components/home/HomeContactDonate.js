import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import { ArrowRight20Regular, Heart20Regular, Checkmark20Regular } from '@fluentui/react-icons';
import { colors, fonts } from '../../config/theme';
import { featureFlags } from '../../config/featureFlags';
import { useAnalytics } from '../../hooks/useAnalytics';
import { Button, Container, Eyebrow, Section } from '../ui';

const DONATE_ITEMS = ['programs', 'leadership', 'youth', 'outreach', 'events', 'resources'];

const useStyles = makeStyles({
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('32px'),
    alignItems: 'stretch',
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr', ...shorthands.gap('20px') },
  },
  single: { gridTemplateColumns: 'minmax(0, 720px)' },
  card: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('40px'),
    '@media (max-width: 560px)': { ...shorthands.padding('28px', '22px') },
  },
  contact: { ...shorthands.border('1px', 'solid', colors.surface.line), backgroundColor: '#ffffff' },
  donate: { backgroundColor: colors.sun.light },
  title: { display: 'block', fontSize: 'clamp(1.7rem, 2.6vw, 2.25rem)', lineHeight: 1.12, color: colors.ink.strong, ...shorthands.margin('16px', '0', '14px') },
  text: { display: 'block', fontSize: '1rem', lineHeight: 1.65, color: colors.ink.muted, marginBottom: '22px' },
  donateText: { color: colors.ink.body, marginBottom: '18px' },
  facts: { display: 'grid', ...shorthands.gap('16px') },
  factLabel: { display: 'block', fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.12em', color: colors.leaf.text, textTransform: 'uppercase' },
  factValue: { display: 'block', fontWeight: 600, color: colors.ink.strong, marginTop: '2px' },
  link: { color: colors.primary.main },
  list: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('10px', '20px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  item: { display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', ...shorthands.gap('10px'), fontSize: '0.95rem', lineHeight: 1.5, color: colors.ink.body },
  check: { color: colors.leaf.text, marginTop: '1px' },
  closing: { display: 'block', fontFamily: fonts.serif, fontStyle: 'italic', fontSize: '1.1rem', lineHeight: 1.5, color: colors.ink.strong, marginTop: '20px' },
  actions: {
    marginTop: 'auto',
    paddingTop: '28px',
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('12px'),
    '@media (max-width: 520px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
});

/** Homepage "Contact & Donate" row: two equal cards, actions on one baseline. */
export default function HomeContactDonate() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();
  const { trackCTA, trackMembershipCTA } = useAnalytics();
  const email = t('contact.emailValue');
  const go = (path, track) => (event) => { event.preventDefault(); track?.(); navigate(path); };
  const showDonate = featureFlags.showHomeDonate;

  return (
    <Section id="contact" tone="white" aria-label={t('contact.title')}>
      <Container>
        <div className={`${styles.grid} ${showDonate ? '' : styles.single}`}>
          <div className={`${styles.card} ${styles.contact}`}>
            <Eyebrow>{t('contact.eyebrow')}</Eyebrow>
            <Text as="h2" id="contact-title" className={styles.title}>{t('contact.title')}</Text>
            <Text as="p" className={styles.text}>{t('homeContact.text')}</Text>
            <div className={styles.facts}>
              <div>
                <span className={styles.factLabel}>{t('contact.emailLabel')}</span>
                <a className={`${styles.factValue} ${styles.link}`} href={`mailto:${email}`}>{email}</a>
              </div>
              <div>
                <span className={styles.factLabel}>{t('contact.joinUsLabel')}</span>
                <span className={styles.factValue}>{t('contact.joinUsValue')}</span>
              </div>
              <div>
                <span className={styles.factLabel}>{t('contact.communityLabel')}</span>
                <span className={styles.factValue}>{t('contact.communityValue')}</span>
              </div>
            </div>
            <div className={styles.actions}>
              <Button href="/contact" iconAfter={<ArrowRight20Regular />} onClick={go('/contact', () => trackCTA('contact', 'contact_us', 'home_contact'))}>
                {t('homeContact.contactCta')}
              </Button>
              <Button variant="secondary" href="/membership" onClick={go('/membership', () => trackMembershipCTA('Become a Member', 'home_contact'))}>
                {t('heroButtons.becomeMember')}
              </Button>
            </div>
          </div>

          {showDonate && (
            <div className={`${styles.card} ${styles.donate}`}>
              <Eyebrow>{t('homeDonate.eyebrow')}</Eyebrow>
              <Text as="h2" className={styles.title}>{t('homeDonate.title')}</Text>
              <Text as="p" className={`${styles.text} ${styles.donateText}`}>{t('homeDonate.intro')}</Text>
              <ul className={styles.list}>
                {DONATE_ITEMS.map((key) => (
                  <li key={key} className={styles.item}>
                    <Checkmark20Regular className={styles.check} aria-hidden="true" />
                    <span>{t(`homeDonate.items.${key}`)}</span>
                  </li>
                ))}
              </ul>
              <Text as="p" className={styles.closing}>{t('homeDonate.closing')}</Text>
              <div className={styles.actions}>
                <Button href="/donation" icon={<Heart20Regular />} onClick={go('/donation', () => trackCTA('donation', 'donate', 'home_donate'))}>
                  {t('header.donate')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Container>
    </Section>
  );
}
