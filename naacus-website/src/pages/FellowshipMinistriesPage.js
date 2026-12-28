import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Ministries from '../components/Ministries';
import { CtaBand, PageHero } from '../components/ui';
import { useAnalytics } from '../hooks/useAnalytics';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';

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
        photo={NAACUS_2025_PHOTOS.sisterDance.src}
        photoAlt={t(NAACUS_2025_PHOTOS.sisterDance.altKey)}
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
