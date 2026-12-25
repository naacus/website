import React, { useEffect } from 'react';
import PrayerLibrary from '../components/PrayerLibrary';
import PageWrapper from '../components/PageWrapper';
import { useTranslation } from 'react-i18next';
import { useAnalytics } from '../hooks/useAnalytics';

export default function PrayerLibraryPage() {
  const { t } = useTranslation();
  const { trackPageViewEvent } = useAnalytics();

  useEffect(() => {
    trackPageViewEvent('PrayerLibraryPage');
  }, [trackPageViewEvent]);
  return (
    <PageWrapper hero={{ eyebrow: t('prayerLibrary.heroEyebrow'), title: t('prayerLibrary.title'), lede: t('prayerLibrary.subtitle') }}>
      <PrayerLibrary />
    </PageWrapper>
  );
}
