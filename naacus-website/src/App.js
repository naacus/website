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
import RegistrationConfirmationPage from './pages/RegistrationConfirmationPage';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import ChatWidget from './components/ChatWidget';
import CookieConsent from './components/CookieConsent';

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
    const isKnownRoute = Boolean(routeMetaKeys[location.pathname]) || /^\/ministries\//.test(location.pathname);
    const isNotFoundRoute = location.pathname === '/404.html' || !isKnownRoute;
    const isMinistryDetail = /^\/ministries\//.test(location.pathname);
    const keyBase = isMinistryDetail
      ? 'meta.routes.ministryDetail'
      : (isNotFoundRoute ? 'meta.routes.notFound' : (routeMetaKeys[location.pathname] || 'meta.default'));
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

  // The check-in desk is an app for volunteers (installable): its own bar, no site header or footer.
  const isApp = location.pathname.replace(/\/+$/, '').toLowerCase() === '/2027/checkin';

  return (
    <div className="App">
      {!isApp && <a href="#main-content" className="skip-link">Skip to main content</a>}
      {!isApp && <SiteTopBar />}
      {!isApp && <Header />}
      <main id="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/donation" element={<DonationPage />} />
          <Route path="/dues-registration" element={<DuesRegistrationPage />} />
          <Route path="/2025" element={<Event2025Page />} />
          <Route path="/2027" element={<Convention2027Page />} />
          <Route path="/2027/register" element={<Registration2027Page />} />
          <Route path="/2027/register/confirmation" element={<RegistrationConfirmationPage />} />
          <Route path="/2027/checkin" element={<CheckinDeskPage />} />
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
          <CookieConsent />
        </>
      )}
    </div>
  );
}

function App() {
  useEffect(() => {
    initializeTelemetry();
    setTelemetryAttributes({
      'app.name': 'naacus-website',
      'app.runtime': 'browser',
    });

    // Only initialize Google Analytics if user has accepted cookies
    const cookieConsent = localStorage.getItem('cookieConsent');
    if (cookieConsent === 'accepted') {
      initializeGoogleAnalytics();
      // Ensure we send an initial page_view on first load
      trackPageView(document.title || window.location.pathname);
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
        <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AppContent />
        </Router>
      </ErrorBoundary>
    </FluentProvider>
  );
}

export default App;
