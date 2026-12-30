import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import PageWrapper from '../components/PageWrapper';
import { Button } from '../components/ui';
import useNoIndex from '../components/registration/useNoIndex';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';
import { convention2027, formatConventionDateRange } from '../data/convention2027';
import { isModifiedClick } from '../utils/linkClicks';

// Stripe's Donate payment links send donors here after paying ("After payment" redirect, set in Stripe).
// The page shows no amount or name: Stripe emails the receipt, and the webhook records the gift.
const useStyles = makeStyles({
  section: {
    position: 'relative',
    zIndex: 1,
    marginTop: '-64px',
    ...shorthands.padding('0', '20px', '56px'),
    '@media (max-width: 768px)': { marginTop: '-56px', ...shorthands.padding('0', '20px', '32px') },
  },
  wrap: { maxWidth: '1200px', ...shorthands.margin('0', 'auto') },
  card: {
    maxWidth: '860px',
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', '#E6E1D4'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('30px', '32px'),
    boxShadow: '0 18px 40px -16px rgba(4, 26, 71, .35)',
    '@media (max-width: 768px)': { ...shorthands.padding('20px') },
  },
  ok: {
    display: 'flex',
    alignItems: 'flex-start',
    ...shorthands.gap('16px'),
    paddingBottom: '22px',
    marginBottom: '22px',
    borderBottom: '1px solid #EEE9DD',
  },
  tick: {
    flexShrink: 0,
    width: '44px',
    height: '44px',
    ...shorthands.borderRadius('50%'),
    backgroundColor: '#E9F5DA',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    '::after': {
      content: '""',
      width: '12px',
      height: '20px',
      borderRight: '3px solid #3C7A0A',
      borderBottom: '3px solid #3C7A0A',
      transform: 'rotate(45deg) translate(-2px, -3px)',
    },
  },
  okTitle: { display: 'block', fontSize: '17px', fontWeight: 600, color: 'var(--blue-950)', marginBottom: '4px' },
  okText: { margin: '0', fontSize: '14.5px', lineHeight: 1.5, color: '#4A5370' },
  next: {
    margin: '0 0 12px !important',
    fontSize: '15px !important',
    lineHeight: '1.4 !important',
    fontWeight: '600 !important',
    letterSpacing: 'normal !important',
    color: 'var(--blue-950) !important',
    fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif) !important',
  },
  links: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('12px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 768px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  link: {
    display: 'block',
    height: '100%',
    boxSizing: 'border-box',
    minHeight: '44px',
    ...shorthands.padding('16px'),
    ...shorthands.border('1px', 'solid', '#E6E1D4'),
    ...shorthands.borderRadius('14px'),
    textDecorationLine: 'none',
    ':hover': { ...shorthands.borderColor('var(--blue-700)') },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '2px' },
  },
  linkTitle: { display: 'block', color: '#0047B9', fontSize: '15px', fontWeight: 600, marginBottom: '4px' },
  linkText: { display: 'block', color: '#4A5370', fontSize: '13.5px', lineHeight: 1.45 },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('12px'),
    marginTop: '20px',
    '@media (max-width: 768px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
});

export default function DonationThanksPage() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  useNoIndex();
  const k = (key) => t(`donation.thanks.${key}`);
  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  const conference = `${formatConventionDateRange(convention2027.startDate, convention2027.endDate, locale)} · ${convention2027.venue.name}, ${convention2027.venue.locality}, ${convention2027.region}`;
  const go = (to) => (e) => { if (isModifiedClick(e)) return; e.preventDefault(); navigate(to); };

  const next = [
    { to: '/2027', title: t('header.nav.conference2027'), text: conference },
    { to: '/newsletters', title: k('newsletterTitle'), text: k('newsletterText') },
    { to: '/membership', title: k('memberTitle'), text: k('memberText') },
  ];

  return (
    <PageWrapper
      hero={{
        eyebrow: t('header.donate'),
        title: k('title'),
        lede: k('lede'),
        backdrop: NAACUS_2025_PHOTOS.guestPlate,
        crumbs: [{ to: '/donation', label: t('header.donate') }],
        crumb: k('crumb'),
      }}
    >
      <section className={styles.section} aria-label={k('received')}>
        <div className={styles.wrap}>
          <div className={styles.card}>
            <div className={styles.ok} role="status">
              <span className={styles.tick} aria-hidden="true" />
              <div>
                <strong className={styles.okTitle}>{k('received')}</strong>
                <p className={styles.okText}>{k('receipt')}</p>
              </div>
            </div>
            <h2 className={styles.next}>{k('next')}</h2>
            <ul className={styles.links}>
              {next.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} className={styles.link}>
                    <span className={styles.linkTitle}>{n.title}</span>
                    <span className={styles.linkText}>{n.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className={mergeClasses(styles.actions)}>
              <Button href="/" onClick={go('/')}>{k('home')}</Button>
              <Button variant="secondary" href="/donation" onClick={go('/donation')}>{k('again')}</Button>
            </div>
          </div>
        </div>
      </section>
    </PageWrapper>
  );
}
