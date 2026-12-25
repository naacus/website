import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Ministries from '../components/Ministries';
import { CtaBand, PageHero } from '../components/ui';
import { useAnalytics } from '../hooks/useAnalytics';

export default function FellowshipMinistriesPage() {
  const { t } = useTranslation();
  const { trackPageViewEvent } = useAnalytics();

  useEffect(() => {
    trackPageViewEvent('FellowshipMinistriesPage');
  }, [trackPageViewEvent]);

  return (
    <>
      <PageHero
        eyebrow={t('ministries.title')}
        crumb={t('header.nav.ministries')}
        title={t('ministries.heroTitle')}
        lede={t('ministries.heroLede')}
        photo="/images/hero/1ece201.webp"
        photoAlt={t('ministries.heroPhotoAlt')}
      />
      <Ministries />
      <CtaBand
        title={t('ministries.ctaTitle')}
        text={t('ministries.ctaShort')}
        primary={t('ministries.ctaPrimary')}
        primaryHref="/volunteer"
        secondary={t('header.becomeMember')}
        secondaryHref="/membership"
      />
    </>
  );
}
