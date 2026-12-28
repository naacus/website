# www.naacus.org/2027 for Google Ad Grants

The landing page for the NAACUS 2027 National Conference ads. Its one goal is a **Get updates**
sign-up (an email address), counted as a conversion once per browser.

| Document | For |
|---|---|
| [measurement.md](measurement.md) | GA4 and Google Ads setup: events, key event, conversion import, internal traffic, consent |
| [checklist.md](checklist.md) | Ad Grants account and page checklist, before and after launch |
| [deploy-rollback.md](deploy-rollback.md) | Configuration, SharePoint columns, deploy, rollback |
| [verification.md](verification.md) | What was tested, and how to re-test |

## What the page does

- **Hero:** the conference name, theme, dates and place (no unconfirmed details), an email-only
  Get updates form with the consent line under the button, and the three confirmed speakers.
  When, where, countdown and registration status show on the first screen of a desktop, with
  the "On this page" bar under them.
- **Sign-up:** success shows only after the server saves the address. Then an optional
  **Help us plan** dialog asks for first and last name, diocese (suggested from the official list,
  which also gives the state), parish and language. Skipping it is fine.
- **More forms:** the same sign-up in a mid-page band and in the final section.
- **Sections:** Why attend, photos from NAACUS 2025 (Sikapalens LLC), the programme, speakers,
  venue, registration, where to stay, map, travel, and an 8-question FAQ (also as FAQPage data
  for search).
- **Privacy:** nothing personal goes to Google Analytics or Google Ads. The sign-up stores the
  campaign labels (utm_*), a channel name and whether a Google Ads click id was present (never
  the id itself) with the subscriber in SharePoint.

## Code map

| Part | Where |
|---|---|
| Page | `src/pages/Convention2027Page.js` |
| Form and dialog | `src/components/conference/ConferenceUpdatesForm.js` |
| GA4 events | `src/services/conferenceAnalytics.js` |
| Campaign labels | `src/services/attribution.js` |
| GA4 loading and Consent Mode | `public/index.html` (inline script), `src/services/googleAnalyticsService.js`, `src/components/CookieConsent.js` |
| Share and canonical tags | `src/App.js` (`ROUTE_SHARE_IMAGES`, `setHeadTag`) |
| Diocese list | `public/data/us-dioceses.json`, built by `scripts/update-dioceses.js` |
| 2025 photos | `public/images/naacus2025/`, `src/data/naacus2025Photos.js` |
| API | `api/src/newsletter/handlers.js` (`subscribeConference`, `saveProfile`), route `POST /api/newsletter/profile` |
