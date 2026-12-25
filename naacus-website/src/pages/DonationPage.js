import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, tokens } from '@fluentui/react-components';
import PageWrapper from '../components/PageWrapper';
import { Button, Weave } from '../components/ui';
import PaymentItemCard from '../components/PaymentItemCard';
import paymentConfig from '../config/paymentConfig';
import { useAnalytics } from '../hooks/useAnalytics';
import useStripeBuyButtonScript from '../hooks/useStripeBuyButtonScript';
import { startSpan } from '../services/telemetryService';
import { isModifiedClick } from '../utils/linkClicks';

const useStyles = makeStyles({
  section: {
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.padding('40px', '20px', '24px'),
    '@media (min-width: 769px)': {
      ...shorthands.padding('72px', '20px', '24px'),
    },
  },
  heading: {
    display: 'block',
    fontSize: '2rem',
    textAlign: 'center',
    marginBottom: '12px',
    color: tokens.colorNeutralForeground1,
    fontWeight: '600',
    '@media (max-width: 768px)': {
      fontSize: '1.5rem',
    },
  },
  subheading: {
    display: 'block',
    fontSize: '1rem',
    color: tokens.colorNeutralForeground2,
    textAlign: 'center',
    maxWidth: '820px',
    margin: '0 auto 28px',
    lineHeight: '1.5',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    '@media (max-width: 768px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('14px'),
    },
  },
  sectionWrap: {
    marginBottom: '36px',
    '@media (max-width: 768px)': {
      marginBottom: '24px',
    },
  },
  card: {
    minHeight: '230px',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.padding('18px', '16px'),
    transitionProperty: 'transform, box-shadow',
    transitionDuration: '220ms',
    transitionTimingFunction: 'ease',
    '&:hover': {
      transform: 'translateY(-2px)',
      boxShadow: tokens.shadow8,
    },
  },
  stripeCard: {
    textAlign: 'center',
    alignItems: 'center',
  },
  initiativeTitle: {
    fontSize: '1.18rem',
    fontWeight: '600',
    color: tokens.colorNeutralForeground1,
    lineHeight: '1.3',
    marginTop: '0',
    marginBottom: '8px',
    display: 'block',
  },
  initiativeDescription: {
    color: tokens.colorNeutralForeground2,
    fontSize: '0.98rem',
    lineHeight: '1.5',
    margin: '12px 0 0',
    textAlign: 'center',
    display: 'block',
  },
  cta: {
    marginTop: 'auto',
    minHeight: '40px',
    fontWeight: '700',
  },
  buyButtonWrap: {
    marginTop: '14px',
    width: '100%',
    display: 'grid',
    placeItems: 'center',
    '& > stripe-buy-button': {
      width: 'min(100%, 420px)',
      justifySelf: 'center',
    },
  },
  layout: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) 320px',
    ...shorthands.gap('32px'),
    alignItems: 'start',
    '@media (max-width: 1024px)': { gridTemplateColumns: '1fr' },
  },
  main: {
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('32px'),
    backgroundColor: '#ffffff',
    boxShadow: '0 28px 56px -32px rgba(4,26,71,.3)',
    '@media (max-width: 560px)': { ...shorthands.padding('22px', '16px') },
  },
  mainTitle: { fontFamily: 'var(--font-serif)', fontWeight: 600, ...shorthands.margin('0', '0', '6px'), fontSize: '24px', color: 'var(--blue-950)' },
  mainText: { ...shorthands.margin('0', '0', '24px'), fontSize: '15.5px', lineHeight: 1.6, color: 'var(--ink-muted)' },
  mainNote: { ...shorthands.margin('20px', '0', '0'), fontSize: '13px', color: 'var(--ink-muted)', textAlign: 'center' },
  aside: { display: 'flex', flexDirection: 'column', ...shorthands.gap('20px'), position: 'sticky', top: 'calc(var(--header-height) + 24px)', '@media (max-width: 1024px)': { position: 'static' } },
  navy: { position: 'relative', overflow: 'hidden', backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.borderRadius('22px'), ...shorthands.padding('34px', '26px', '26px') },
  navyWeave: { position: 'absolute', left: 0, right: 0, top: 0 },
  navyKicker: { fontSize: '12px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--leaf-400)' },
  navyTitle: { fontFamily: 'var(--font-serif)', fontWeight: 600, ...shorthands.margin('8px', '0'), fontSize: '26px', lineHeight: 1.15, color: 'var(--sun-300)' },
  navyText: { ...shorthands.margin('0'), fontSize: '14.5px', lineHeight: 1.6, color: 'var(--blue-100)' },
  sideCard: { ...shorthands.border('1px', 'solid', 'var(--line-warm)'), ...shorthands.borderRadius('22px'), ...shorthands.padding('24px'), backgroundColor: 'var(--surface-paper)', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', ...shorthands.gap('8px') },
  cardTitle: { ...shorthands.margin('0'), fontSize: '17px', fontWeight: 700, color: 'var(--blue-950)' },
  cardText: { ...shorthands.margin('0'), fontSize: '14.5px', lineHeight: 1.6, color: 'var(--ink-muted)' },
});

function DonationPage() {
  const navigate = useNavigate();
  const styles = useStyles();
  const { t } = useTranslation();
  const { trackCTA } = useAnalytics();
  const stripePublishableKey = paymentConfig.stripe.publishableKey;

  const donationInitiativesFromCms = t('donation.initiativesPage.itemsList', {
    returnObjects: true,
    defaultValue: [],
  });

  const donationInitiatives = Array.isArray(donationInitiativesFromCms)
    ? donationInitiativesFromCms.map((item, index) => ({
      id: item.id || `initiative-${index + 1}`,
      title: item.title || '',
      description: item.description || '',
      buyButtonId: item.buyButtonId || '',
      stripeLinkId: item.stripeLinkId || item.stripeUrl || 'https://donate.naacus.org',
    }))
    : [];

  const openDonationItems = donationInitiatives;
  const donationItemsCount = openDonationItems.length;

  useStripeBuyButtonScript({ stripePublishableKey, items: openDonationItems });

  useEffect(() => {
    const span = startSpan('donation_page.view', {
      'page.name': 'donation',
      'initiatives.count': donationItemsCount,
    });
    trackCTA('donation_page', 'view_initiatives', 'donation');
    span.end({ code: 1 });
  }, [trackCTA, donationItemsCount]);

  const handleDonateClick = (initiativeTitle) => {
    trackCTA('donation_page', 'select_initiative', initiativeTitle);
  };

  const ALLOWED_STRIPE_HOSTS = ['donate.naacus.org', 'buy.stripe.com'];

  const isAllowedStripeUrl = (url) => {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' && ALLOWED_STRIPE_HOSTS.includes(parsed.hostname);
    } catch {
      return false;
    }
  };

  const resolveStripeUrl = (value) => {
    const raw = typeof value === 'string' ? value.trim() : '';
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    return `https://buy.stripe.com/${raw.replace(/^\/+/, '')}`;
  };

  const openStripeLink = (initiative) => {
    const label = initiative.title || initiative.id;
    const resolvedStripeUrl = resolveStripeUrl(initiative.stripeLinkId);
    const span = startSpan('donation_page.open_stripe_link', {
      'donation.initiative': label,
      'donation.url': resolvedStripeUrl,
    });
    handleDonateClick(label);
    if (isAllowedStripeUrl(resolvedStripeUrl)) {
      window.open(resolvedStripeUrl, '_blank', 'noopener,noreferrer');
    } else {
      console.warn(`Blocked navigation to disallowed URL: ${resolvedStripeUrl}`);
    }
    span.end({ code: 1 });
  };

  const trackBuyButtonInteraction = (initiative) => {
    const label = initiative.title || initiative.id || 'donation_item';
    const span = startSpan('donation_page.buy_button_interaction', {
      'donation.initiative': label,
      'donation.buy_button_id': initiative.buyButtonId,
    });
    trackCTA('donation_page', 'buy_button_interaction', label);
    span.end({ code: 1 });
  };

  return (
    <PageWrapper
      hero={{
        eyebrow: t('header.donate'),
        title: t('donation.initiativesPage.revamp.title'),
        lede: t('donation.initiativesPage.subtitle'),
      }}
    >
      <section className={styles.section}>
        <div className={styles.layout}>
        <div className={styles.main}>
          <h2 className={`kit-label kit-serif ${styles.mainTitle}`}>{t('donation.initiativesPage.revamp.chooseTitle')}</h2>
          <p className={styles.mainText}>{t('donation.initiativesPage.revamp.chooseText')}</p>
          <div className={styles.grid}>
            {openDonationItems.map((initiative) => (
              <PaymentItemCard
                key={initiative.id}
                item={initiative}
                stripePublishableKey={stripePublishableKey}
                cardClassName={styles.card}
                stripeCardClassName={styles.stripeCard}
                titleClassName={styles.initiativeTitle}
                descriptionClassName={styles.initiativeDescription}
                buyButtonWrapClassName={styles.buyButtonWrap}
                fallbackButtonClassName={styles.cta}
                fallbackButtonText={t('donation.initiativesPage.donateButton')}
                onFallbackClick={openStripeLink}
                onBuyButtonClick={trackBuyButtonInteraction}
                descriptionAfterAction
              />
            ))}
          </div>
          <p className={styles.mainNote}>{t('donation.initiativesPage.revamp.secureNote')}</p>
        </div>
        <aside className={styles.aside}>
          <div className={styles.navy}>
            <div className={styles.navyWeave} aria-hidden="true"><Weave height={10} /></div>
            <span className={styles.navyKicker}>{t('donation.initiativesPage.revamp.giftKicker')}</span>
            <p className={styles.navyTitle}>{t('donation.initiativesPage.revamp.giftTitle')}</p>
            <p className={styles.navyText}>{t('donation.initiativesPage.revamp.giftText')}</p>
          </div>
          <div className={styles.sideCard}>
            <h3 className={`kit-label ${styles.cardTitle}`}>{t('donation.initiativesPage.revamp.duesTitle')}</h3>
            <p className={styles.cardText}>{t('donation.initiativesPage.revamp.duesText')}</p>
            <Button variant="link" href="/dues-registration" onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); navigate('/dues-registration'); }}>
              {t('donation.initiativesPage.revamp.duesCta')}
            </Button>
          </div>
          <div className={styles.sideCard}>
            <h3 className={`kit-label ${styles.cardTitle}`}>{t('donation.initiativesPage.revamp.otherTitle')}</h3>
            <p className={styles.cardText}>{t('donation.initiativesPage.helpText')}</p>
            <Button variant="link" href="/contact" onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); navigate('/contact'); }}>
              {t('donation.initiativesPage.contactLinkText')}
            </Button>
          </div>
        </aside>
        </div>
      </section>
    </PageWrapper>
  );
}

export default DonationPage;
