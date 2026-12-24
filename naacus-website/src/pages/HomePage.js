import React, { useEffect } from 'react';
import Hero from '../components/Hero';
import Conference2027Teaser from '../components/Conference2027Teaser';
import HomeMission from '../components/HomeMission';
import WhyJoin from '../components/WhyJoin';
import MemberBenefits from '../components/MemberBenefits';
import HomeMinistries from '../components/HomeMinistries';
import Testimonials from '../components/Testimonials';
import CommunityGallery from '../components/home/CommunityGallery';
import HomeGatherings from '../components/home/HomeGatherings';
import StayConnected from '../components/home/StayConnected';
import HomeContactDonate from '../components/home/HomeContactDonate';
import { featureFlags } from '../config/featureFlags';
import { siteLinks } from '../config/siteLinks';
import { useAnalytics } from '../hooks/useAnalytics';

function HomePage() {
  const { trackPageViewEvent } = useAnalytics();
  useEffect(() => {
    trackPageViewEvent('HomePage');
  }, [trackPageViewEvent]);

  return (
    <>
      <Hero />
      <Conference2027Teaser />
      <HomeMission />
      <WhyJoin />
      <MemberBenefits />
      <HomeMinistries />
      <Testimonials />
      {featureFlags.showHomeGallery && <CommunityGallery />}
      <HomeGatherings />
      {featureFlags.showHomeNewsletter && siteLinks.newsletterSignupUrl && <StayConnected />}
      <HomeContactDonate />
    </>
  );
}

export default HomePage;
