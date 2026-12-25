import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, tokens, mergeClasses } from '@fluentui/react-components';
import { ChatRegular, LockClosedRegular, MailRegular } from '@fluentui/react-icons';
import PageWrapper from '../components/PageWrapper';
import { Button, IconTile, SectionHeading } from '../components/ui';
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
    maxWidth: '780px',
    margin: '0 auto 28px',
    lineHeight: '1.5',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    marginBottom: '36px',
    '@media (max-width: 768px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('14px'),
      marginBottom: '24px',
    },
  },
  card: {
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
    margin: '0',
    display: 'block',
  },
  amountPill: {
    display: 'inline-block',
    marginTop: '10px',
    fontSize: '0.83rem',
    fontWeight: '700',
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground1,
    ...shorthands.padding('4px', '10px'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.border('1px', 'solid', tokens.colorBrandStroke1),
  },
  cta: {
    marginTop: 'auto',
    minHeight: '40px',
    fontWeight: '700',
  },
  paymentArea: {
    marginTop: '14px',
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
  help: {
    listStyleType: 'none',
    ...shorthands.margin('48px', '0', '0'),
    ...shorthands.padding('24px', '28px'),
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr)) auto',
    ...shorthands.gap('24px'),
    alignItems: 'center',
    backgroundColor: 'var(--surface-paper)',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  helpItem: { display: 'flex', alignItems: 'center', ...shorthands.gap('14px') },
  helpTitle: { display: 'block', fontSize: '15px', color: 'var(--blue-950)' },
  helpText: { display: 'block', fontSize: '13.5px', lineHeight: 1.5, color: 'var(--ink-muted)' },
  helpAction: { justifySelf: 'end', '@media (max-width: 960px)': { justifySelf: 'start' } },
});

const HELP = [
  { key: 'secure', tone: 'blue', icon: <LockClosedRegular /> },
  { key: 'receipt', tone: 'sun', icon: <MailRegular /> },
  { key: 'other', tone: 'leaf', icon: <ChatRegular /> },
];

function DuesRegistrationPage() {
  const styles = useStyles();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { trackCTA } = useAnalytics();
  const stripePublishableKey = paymentConfig.stripe.publishableKey;

  const duesItemsFromCms = t('donation.duesRegistrationPage.itemsList', {
    returnObjects: true,
    defaultValue: [],
  });

  const duesItems = Array.isArray(duesItemsFromCms)
    ? duesItemsFromCms.map((item, index) => ({
      id: item.id || `dues-item-${index + 1}`,
      title: item.title || '',
      description: item.description || '',
      amountLabel: item.amountLabel || '',
      buyButtonId: item.buyButtonId || '',
      stripeLinkId: item.stripeLinkId || item.stripeUrl || 'https://donate.naacus.org',
    }))
    : [];
  const duesItemsCount = duesItems.length;

  useEffect(() => {
    const span = startSpan('dues_page.view', {
      'page.name': 'dues_registration',
      'dues.items.count': duesItemsCount,
    });
    trackCTA('dues_page', 'view_dues_registration', 'dues_registration');
    span.end({ code: 1 });
  }, [trackCTA, duesItemsCount]);

  useStripeBuyButtonScript({ stripePublishableKey, items: duesItems });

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

  const openStripeLink = (item) => {
    const label = item.title || item.id;
    const resolvedStripeUrl = resolveStripeUrl(item.stripeLinkId);
    const span = startSpan('dues_page.open_stripe_link', {
      'dues.item': label,
      'dues.url': resolvedStripeUrl,
    });
    trackCTA('dues_page', 'pay_now', label);
    if (isAllowedStripeUrl(resolvedStripeUrl)) {
      window.open(resolvedStripeUrl, '_blank', 'noopener,noreferrer');
    } else {
      console.warn(`Blocked navigation to disallowed URL: ${resolvedStripeUrl}`);
    }
    span.end({ code: 1 });
  };

  const trackBuyButtonInteraction = (item) => {
    const label = item.title || item.id;
    const span = startSpan('dues_page.buy_button_interaction', {
      'dues.item': label,
      'dues.buy_button_id': item.buyButtonId,
    });
    trackCTA('dues_page', 'buy_button_interaction', label);
    span.end({ code: 1 });
  };

  return (
    <PageWrapper
      hero={{
        eyebrow: t('header.nav.duesRegistration'),
        title: t('donation.duesRegistrationPage.title'),
        lede: t('donation.duesRegistrationPage.subtitle'),
        photo: '/images/hero/0cddcc4.webp',
        photoAlt: t('donation.duesRegistrationPage.heroPhotoAlt'),
      }}
    >
      <section className={styles.section}>
        <SectionHeading
          eyebrow={t('donation.duesRegistrationPage.revamp.eyebrow')}
          title={t('donation.duesRegistrationPage.revamp.title')}
          subtitle={t('donation.duesRegistrationPage.revamp.subtitle')}
        />

        <div className={styles.grid}>
          {duesItems.map((item) => (
            <PaymentItemCard
              key={item.id}
              item={item}
              stripePublishableKey={stripePublishableKey}
              cardClassName={styles.card}
              stripeCardClassName={styles.stripeCard}
              titleClassName={styles.initiativeTitle}
              descriptionClassName={styles.initiativeDescription}
              amountClassName={styles.amountPill}
              buyButtonWrapClassName={styles.buyButtonWrap}
              fallbackButtonClassName={mergeClasses(styles.cta, styles.paymentArea)}
              fallbackButtonText={t('donation.duesRegistrationPage.payButton')}
              onFallbackClick={openStripeLink}
              onBuyButtonClick={trackBuyButtonInteraction}
              hideDetailsWhenStripe
              showAmountLabel
            />
          ))}
        </div>

        <ul className={styles.help} aria-label={t('donation.duesRegistrationPage.revamp.helpLabel')}>
          {HELP.map((item) => (
            <li key={item.key} className={styles.helpItem}>
              <IconTile tone={item.tone} size="md">{item.icon}</IconTile>
              <span>
                <b className={styles.helpTitle}>{t(`donation.duesRegistrationPage.revamp.${item.key}.title`)}</b>
                <span className={styles.helpText}>{t(`donation.duesRegistrationPage.revamp.${item.key}.text`)}</span>
              </span>
            </li>
          ))}
          <li className={styles.helpAction}>
            <Button variant="secondary" href="/contact" onClick={(e) => { if (isModifiedClick(e)) return; e.preventDefault(); navigate('/contact'); }}>
              {t('donation.duesRegistrationPage.contactLinkText')}
            </Button>
          </li>
        </ul>
      </section>
    </PageWrapper>
  );
}

export default DuesRegistrationPage;
