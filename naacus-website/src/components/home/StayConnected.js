import React from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import { colors } from '../../config/theme';
import { siteLinks } from '../../config/siteLinks';
import { Container, Eyebrow, Section, SocialLinks } from '../ui';

const useStyles = makeStyles({
  grid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 0.9fr)',
    ...shorthands.gap('64px'),
    alignItems: 'center',
    '@media (max-width: 860px)': { gridTemplateColumns: '1fr', ...shorthands.gap('36px') },
  },
  title: { display: 'block', color: '#ffffff', fontSize: 'clamp(1.8rem, 3vw, 2.5rem)', lineHeight: 1.12, ...shorthands.margin('16px', '0', '14px') },
  lead: { display: 'block', color: '#d6e3f8', fontSize: '1.0625rem', lineHeight: 1.65, marginBottom: '24px' },
  form: {
    display: 'flex',
    ...shorthands.gap('10px'),
    maxWidth: '520px',
    '@media (max-width: 520px)': { flexDirection: 'column' },
  },
  input: {
    flexGrow: 1,
    height: '50px',
    ...shorthands.borderRadius('999px'),
    ...shorthands.border('0'),
    ...shorthands.padding('0', '22px'),
    fontSize: '16px',
  },
  submit: {
    height: '50px',
    ...shorthands.padding('0', '26px'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.border('0'),
    backgroundColor: colors.sun.main,
    color: colors.primary.darkest,
    fontWeight: 600,
    fontSize: '15px',
    cursor: 'pointer',
  },
  follow: {
    '@media (min-width: 861px)': { ...shorthands.borderLeft('1px', 'solid', 'rgba(255, 255, 255, 0.16)'), paddingLeft: '48px' },
  },
  followLabel: { display: 'block', fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.16em', color: colors.sun.main, marginBottom: '14px', textTransform: 'uppercase' },
  note: { display: 'block', color: '#9fb0d4', fontSize: '0.9rem', marginTop: '16px' },
});

/** Newsletter signup + social profiles. Hidden pieces stay hidden until their links exist in siteLinks. */
export default function StayConnected() {
  const { t } = useTranslation();
  const styles = useStyles();
  const hasSignup = Boolean(siteLinks.newsletterSignupUrl);
  const hasWhatsApp = Boolean(siteLinks.social?.whatsapp);

  return (
    <Section id="stay-connected" tone="navy" spacing="md" aria-labelledby="stay-connected-title">
      <Container>
        <div className={styles.grid}>
          <div>
            <Eyebrow tone="light">{t('stayConnected.eyebrow')}</Eyebrow>
            <Text as="h2" id="stay-connected-title" className={styles.title}>{t('stayConnected.title')}</Text>
            <Text as="p" className={styles.lead}>{t('stayConnected.lead')}</Text>
            {hasSignup && (
              <form className={styles.form} action={siteLinks.newsletterSignupUrl} method="post" target="_blank">
                <label htmlFor="newsletter-email" className="visually-hidden" style={{ position: 'absolute', left: '-9999px' }}>
                  {t('stayConnected.placeholder')}
                </label>
                <input id="newsletter-email" name="EMAIL" type="email" required autoComplete="email" className={styles.input} placeholder={t('stayConnected.placeholder')} />
                <button type="submit" className={styles.submit}>{t('stayConnected.subscribe')}</button>
              </form>
            )}
          </div>
          <div className={styles.follow}>
            <span className={styles.followLabel}>{t('stayConnected.follow')}</span>
            <SocialLinks tone="dark" label={t('stayConnected.follow')} />
            {hasWhatsApp && <Text className={styles.note}>{t('stayConnected.whatsappNote')}</Text>}
          </div>
        </div>
      </Container>
    </Section>
  );
}
