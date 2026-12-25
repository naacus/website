import React, { useEffect } from 'react';
import Programs from '../components/Programs';
import PageWrapper from '../components/PageWrapper';
import { useTranslation } from 'react-i18next';
import { useAnalytics } from '../hooks/useAnalytics';

function ProgramsActivitiesPage() {
  const { t } = useTranslation();
  const { trackPageViewEvent } = useAnalytics();

  useEffect(() => {
    trackPageViewEvent('ProgramsActivitiesPage');
  }, [trackPageViewEvent]);
  return (
    <PageWrapper hero={{ eyebrow: t('header.nav.programs'), title: t('programs.heroTitle'), lede: t('programs.subtitle'), photo: '/images/hero/82b9252.webp', photoAlt: t('resourcesPage.landing.heroPhotoAlt') }} cta={{ title: t('programs.ctaBandTitle'), text: t('programs.ctaBandText'), primary: t('programs.ctaBandPrimary'), primaryHref: '/fellowship-ministries', secondary: t('about.ctaSecondary'), secondaryHref: '/volunteer' }}>
      <Programs />
    </PageWrapper>
  );
}

export default ProgramsActivitiesPage;
