import React, { useEffect } from 'react';
import Newsletters from '../components/Newsletters';
import PageWrapper from '../components/PageWrapper';
import { useAnalytics } from '../hooks/useAnalytics';

function NewslettersPage() {
  const { trackPageViewEvent } = useAnalytics();

  useEffect(() => {
    trackPageViewEvent('NewslettersPage');
  }, [trackPageViewEvent]);

  return (
    <PageWrapper>
      <Newsletters />
    </PageWrapper>
  );
}

export default NewslettersPage;
