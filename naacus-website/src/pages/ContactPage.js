import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Contact from '../components/Contact';
import { PageHero } from '../components/ui';
import { useAnalytics } from '../hooks/useAnalytics';

export default function ContactPage() {
  const { t } = useTranslation();
  const { trackPageViewEvent } = useAnalytics();

  useEffect(() => {
    trackPageViewEvent('ContactPage');
  }, [trackPageViewEvent]);
  return (
    <>
      <PageHero eyebrow={t('header.nav.contact')} title={t('contact.heroTitle')} lede={t('contact.heroLede')} />
      <Contact asPage />
    </>
  );
}
