import React, { useEffect } from 'react';
import Ministries from '../components/Ministries';
import PageWrapper from '../components/PageWrapper';
import { useAnalytics } from '../hooks/useAnalytics';

export default function FellowshipMinistriesPage() {
  const { trackPageViewEvent } = useAnalytics();

  useEffect(() => {
    trackPageViewEvent('FellowshipMinistriesPage');
  }, [trackPageViewEvent]);

  return (
    <PageWrapper>
      <Ministries />
    </PageWrapper>
  );
}
