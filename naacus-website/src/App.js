import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { FluentProvider } from '@fluentui/react-components';
import { customTheme } from './config/theme';
import { useTranslation } from 'react-i18next';
import './App.css';
import { initializeGoogleAnalytics } from './services/googleAnalyticsService';
import { trackPageRefresh, trackScrollDepth, resetScrollDepthTracking, trackPageView } from './services/analyticsService';
import { initializeTelemetry, setTelemetryAttributes, trackRouteTelemetry, startSpan } from './services/telemetryService';
import ErrorBoundary from './components/ErrorBoundary';
import Header from './components/Header';
import SiteTopBar from './components/SiteTopBar';
import HomePage from './pages/HomePage';
import Event2025Page from './pages/Event2025Page';
import EventsPage from './pages/EventsPage';
import MembershipPage from './pages/MembershipPage';
import VolunteerPage from './pages/VolunteerPage';
import AboutPage from './pages/AboutPage';
import LeadershipPage from './pages/LeadershipPage';
import FellowshipMinistriesPage from './pages/FellowshipMinistriesPage';
import MinistryDetail from './components/MinistryDetail';
import ProgramsActivitiesPage from './pages/ProgramsActivitiesPage';
import ResourcesPage from './pages/ResourcesPage';
import NewslettersPage from './pages/NewslettersPage';
import { NewsletterConfirmPage, NewsletterManagePage } from './pages/NewsletterPages';
import ContactPage from './pages/ContactPage';
import PrivacyPage from './pages/PrivacyPage';
import DonationPage from './pages/DonationPage';
import DonationThanksPage from './pages/DonationThanksPage';
import DuesRegistrationPage from './pages/DuesRegistrationPage';
import { MembershipWelcomePage } from './pages/MembershipPages';
import FAQPage from './pages/FAQPage';
import FeedbackPage from './pages/FeedbackPage';
import PrayerLibraryPage from './pages/PrayerLibraryPage';
import NotFoundPage from './pages/NotFoundPage';
import DesignSystemPage from './pages/DesignSystemPage';
import Convention2027Page from './pages/Convention2027Page';
import Registration2027Page from './pages/Registration2027Page';
import CheckinDeskPage from './pages/CheckinDeskPage';
import ConferenceTodayPage from './pages/ConferenceTodayPage';
import WorshipAidPage from './pages/WorshipAidPage';
import RegistrationConfirmationPage from './pages/RegistrationConfirmationPage';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import ChatWidget from './components/ChatWidget';
import CookieConsent from './components/CookieConsent';
import UpdatesCard from './components/conference/UpdatesCard';
import { captureAttribution } from './services/attribution';

const SITE_ORIGIN = 'https://www.naacus.org';
const DEFAULT_SHARE_IMAGE = { src: '/images/naacus-logo.jpg', width: 512, height: 512 };
// Pages with their own share picture (WhatsApp, Facebook and search previews): 1200x630, under 300 KB.
const ROUTE_SHARE_IMAGES = { '/2027': { src: '/images/share/naacus-2027.jpg', width: 1200, height: 630 } };

/** Creates or updates one tag in <head>. */
function setHeadTag(selector, tagName, attrs, valueAttr, value) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement(tagName);
    Object.entries(attrs).forEach(([k, v]) => tag.setAttribute(k, v));
    document.head.appendChild(tag);
  }
  tag.setAttribute(valueAttr, value);
}

const routeMetaKeys = {
  '/': 'meta.routes.home',
  '/about': 'meta.routes.about',
  '/events': 'meta.routes.events',
  '/resources': 'meta.routes.resources',
  '/membership': 'meta.routes.membership',
  '/contact': 'meta.routes.contact',
  '/privacy': 'meta.routes.privacy',
  '/volunteer': 'meta.routes.volunteer',
  '/donation': 'meta.routes.donation',
  '/donation/thank-you': 'meta.routes.donationThanks',
  '/prayer-library': 'meta.routes.prayerLibrary',
  '/newsletters': 'meta.routes.newsletters',
  '/faq': 'meta.routes.faq',
  '/feedback': 'meta.routes.feedback',
  '/leadership': 'meta.routes.leadership',
  '/fellowship-ministries': 'meta.routes.fellowshipMinistries',
  '/programs-activities': 'meta.routes.programsActivities',
  '/dues-registration': 'meta.routes.duesRegistration',
  '/membership/welcome': 'meta.routes.membershipWelcome',
  '/2025': 'meta.routes.naacus2025',
  '/2027': 'meta.routes.convention2027',
  '/2027/register': 'meta.routes.registration2027',
  '/2027/register/confirmation': 'meta.routes.registration2027Confirmation',
  '/2027/checkin': 'meta.routes.checkin2027',
  '/2027/today': 'meta.routes.today2027',
  '/2027/worship': 'meta.routes.worship2027',
  '/design-system': 'meta.default',
};

// Component to handle scroll tracking and page changes
function AppContent() {
  const { t, i18n } = useTranslation();
  const location = useLocation();

  // Start each new page at the top (in-page #anchors keep their own scrolling).
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    // Redirect-only alias: let the destination record the page view.
    if (location.pathname === '/convention-2027' || location.pathname === '/convention-map') return;
    // A Mass's pages in the worship aid share the worship aid's title.
    const routeKey = /^\/2027\/worship\//.test(location.pathname) ? '/2027/worship' : location.pathname;
    const isKnownRoute = Boolean(routeMetaKeys[routeKey]) || /^\/ministries\//.test(location.pathname);
    const isNotFoundRoute = location.pathname === '/404.html' || !isKnownRoute;
    const isMinistryDetail = /^\/ministries\//.test(location.pathname);
    const keyBase = isMinistryDetail
      ? 'meta.routes.ministryDetail'
      : (isNotFoundRoute ? 'meta.routes.notFound' : (routeMetaKeys[routeKey] || 'meta.default'));
    const currentMeta = {
      title: isNotFoundRoute
        ? t('meta.routes.notFound.title', { defaultValue: '404 - Page Not Found | NAACUS' })
        : t(`${keyBase}.title`, { defaultValue: 'NAACUS | National Association of African Catholics in the United States' }),
      description: t(`${keyBase}.description`, { defaultValue: 'NAACUS serves African Catholic communities in the United States through faith, fellowship, and service.' }),
    };

    document.title = currentMeta.title;

    let descriptionTag = document.querySelector('meta[name="description"]');
    if (!descriptionTag) {
      descriptionTag = document.createElement('meta');
      descriptionTag.setAttribute('name', 'description');
      document.head.appendChild(descriptionTag);
    }
    descriptionTag.setAttribute('content', currentMeta.description);

    // Canonical address and share preview for every page (the live host, whatever host serves it).
    const pageUrl = `${SITE_ORIGIN}${location.pathname === '/' ? '/' : location.pathname.replace(/\/$/, '')}`;
    const share = ROUTE_SHARE_IMAGES[location.pathname] || DEFAULT_SHARE_IMAGE;
    const shareImage = `${SITE_ORIGIN}${share.src}`;
    if (!isNotFoundRoute) setHeadTag('link[rel="canonical"]', 'link', { rel: 'canonical' }, 'href', pageUrl);
    setHeadTag('meta[property="og:title"]', 'meta', { property: 'og:title' }, 'content', currentMeta.title);
    setHeadTag('meta[property="og:description"]', 'meta', { property: 'og:description' }, 'content', currentMeta.description);
    setHeadTag('meta[property="og:url"]', 'meta', { property: 'og:url' }, 'content', pageUrl);
    setHeadTag('meta[property="og:image"]', 'meta', { property: 'og:image' }, 'content', shareImage);
    setHeadTag('meta[property="og:image:width"]', 'meta', { property: 'og:image:width' }, 'content', String(share.width));
    setHeadTag('meta[property="og:image:height"]', 'meta', { property: 'og:image:height' }, 'content', String(share.height));
    setHeadTag('meta[name="twitter:image"]', 'meta', { name: 'twitter:image' }, 'content', shareImage);

    trackRouteTelemetry(location.pathname, document.title || location.pathname);

    // Reset scroll depth tracking when route changes
    resetScrollDepthTracking();
    // Send a page_view for route changes
    trackPageView(document.title || location.pathname);
  }, [location.pathname, t, i18n.language]);

  useEffect(() => {
    // Track scroll depth
    const handleScroll = () => {
      trackScrollDepth();
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // The check-in desk (volunteers), the "Today" programme and the worship aid (attendees, from a QR code)
  // are apps: their own bar, no site header or footer.
  const appPath = location.pathname.replace(/\/+$/, '').toLowerCase();
  const isApp = ['/2027/checkin', '/2027/today'].includes(appPath) || /^\/2027\/worship(\/|$)/.test(appPath);

  return (
    <div className="App">
      {!isApp && <a href="#main-content" className="skip-link">Skip to main content</a>}
      {!isApp && <SiteTopBar />}
      {!isApp && <Header />}
      <main id="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/donation" element={<DonationPage />} />
          <Route path="/donation/thank-you" element={<DonationThanksPage />} />
          <Route path="/dues-registration" element={<DuesRegistrationPage />} />
          <Route path="/2025" element={<Event2025Page />} />
          <Route path="/2027" element={<Convention2027Page />} />
          <Route path="/2027/register" element={<Registration2027Page />} />
          <Route path="/2027/register/confirmation" element={<RegistrationConfirmationPage />} />
          <Route path="/2027/checkin" element={<CheckinDeskPage />} />
          <Route path="/2027/today" element={<ConferenceTodayPage />} />
          <Route path="/2027/worship" element={<WorshipAidPage />} />
          <Route path="/2027/worship/:massId" element={<WorshipAidPage />} />
          <Route path="/2027/worship/:massId/:section" element={<WorshipAidPage />} />
          <Route path="/convention-2027" element={<Navigate to="/2027" replace />} />
          <Route path="/events" element={<EventsPage />} />
          {/* The map is now a section of the 2027 page; old links land on it. */}
          <Route path="/convention-map" element={<Navigate to="/2027#map" replace />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/leadership" element={<LeadershipPage />} />
          <Route path="/fellowship-ministries" element={<FellowshipMinistriesPage />} />
          <Route path="/ministries/:id" element={<MinistryDetail />} />
          <Route path="/programs-activities" element={<ProgramsActivitiesPage />} />
          <Route path="/membership" element={<MembershipPage />} />
          <Route path="/membership/welcome" element={<MembershipWelcomePage />} />
          <Route path="/volunteer" element={<VolunteerPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/prayer-library" element={<PrayerLibraryPage />} />
          <Route path="/newsletters" element={<NewslettersPage />} />
          <Route path="/newsletter/confirm" element={<NewsletterConfirmPage />} />
          <Route path="/newsletter/manage" element={<NewsletterManagePage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/faq" element={<FAQPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/design-system" element={<DesignSystemPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {!isApp && (
        <>
          <Footer />
          <BackToTop />
          <ChatWidget />
          <UpdatesCard />
          <CookieConsent />
        </>
      )}
    </div>
  );
}

function App() {
  useEffect(() => {
    initializeTelemetry();
    captureAttribution();
    setTelemetryAttributes({
      'app.name': 'naacus-website',
      'app.runtime': 'browser',
    });

    // Page views and events follow the cookie choice through Consent Mode (public/index.html);
    // the user properties below write to this browser's storage, so only after Accept.
    const cookieConsent = localStorage.getItem('cookieConsent');
    if (cookieConsent === 'accepted') {
      initializeGoogleAnalytics();
    }

    // Track page refresh/reload
    const navigationEntries = performance.getEntriesByType('navigation');
    if (navigationEntries.length > 0 && navigationEntries[0].type === 'reload') {
      trackPageRefresh();

      const refreshSpan = startSpan('ui.page_refresh', {
        'app.route': window.location.pathname,
      });
      refreshSpan.end({ code: 1 });
    }
  }, []);

  return (
    <FluentProvider theme={customTheme}>
      <ErrorBoundary>
        <Router>
          <AppContent />
        </Router>
      </ErrorBoundary>
    </FluentProvider>
  );
}

export default App;
