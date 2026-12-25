import React, { useEffect } from 'react';
import Newsletters from '../components/Newsletters';
import PageWrapper from '../components/PageWrapper';
import { useTranslation } from 'react-i18next';
import { useAnalytics } from '../hooks/useAnalytics';

function NewslettersPage() {
  const { t } = useTranslation();
  const { trackPageViewEvent } = useAnalytics();

  useEffect(() => {
    trackPageViewEvent('NewslettersPage');
  }, [trackPageViewEvent]);

  return (
    <PageWrapper hero={{ eyebrow: t('header.nav.newsletters'), title: t('newsletters.heroTitle'), lede: t('newsletters.subtitle'), photo: '/images/hero/0cddcc4.webp', photoAlt: t('about.heroPhotoAlt') }}>
      <Newsletters />
    </PageWrapper>
  );
}

export default NewslettersPage;
