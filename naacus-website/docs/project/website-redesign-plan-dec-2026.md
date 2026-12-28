# NAACUS Website Redesign Plan

**Date:** December 24, 2026
**Audience:** NAACUS leadership, Convention 2027 committee, communications, IT
**Builds on:** [homepage-review-implementation-plan-aug-2026.md](homepage-review-implementation-plan-aug-2026.md) (content rules, readiness flags) and [design-system.md](../engineering/design-system.md) (logo-anchored design kit)
**Status:** Proposed. Phase 1 can start now; items marked *Owner input* wait for the named content.

> **Priorities, in order:** (1) the homepage, (2) the NAACUS & ACCCRUS National Convention 2027 as the featured event, with its own page, (3) the rest of the site moved onto the design kit.

## 1. Where we are

| Area | State today |
|---|---|
| Design kit | Done: logo-anchored palette (globe blue, sunburst, leaf green, ring indigo), Inter + Source Serif 4, `src/components/ui/` (Button, Section, Container, Eyebrow, Card, IconTile, SectionHeading), `/design-system` reference page, Design Kit artifact. |
| Homepage | Rebuilt on the kit in the approved order: Hero → Convention 2027 → Mission → Why Join → Benefits → Ministries → Testimonials → Contact. Gallery, Events, Newsletter and contact form are behind flags (off). |
| Convention 2027 | One canonical record (`src/data/convention2027.js`): dates, Philadelphia, schedule, update email, `registrationUrl: null`. Shown as a homepage teaser and as the featured card on `/events`. **No dedicated page.** The hero's "Convention 2027" button only scrolls to the teaser. |
| Convention 2025 | Has its own page (`/2025`, accomplishments) and a venue map (`/convention-map`): the patterns to reuse for 2027. |
| Inner pages | Still on the old layouts (emoji icons, mixed spacing, old cards): About, Membership, Events, Ministries, Resources, Volunteer, Donation, FAQ, Contact, Newsletters, Leadership. |

**Timing:** the convention opens **July 29, 2027**, about 7 months from now. Registration, hotel and programme pages must be ready before registration opens, not before the event.

## 2. Goals and success measures

| Goal | Measure (GA4, see [ga4-ai-first-event-map.md](../engineering/ga4-ai-first-event-map.md)) |
|---|---|
| Visitors understand NAACUS and the convention in the first screen | Hero CTA click rate; bounce rate on `/` |
| The convention is the site's main conversion path | Clicks from home → `/2027`; update-email sign-ups; registration clicks once it opens |
| Membership grows | Clicks to `/membership` and dues registration completions |
| Bilingual and accessible | EN/FR parity check passes; jest-axe passes; Lighthouse accessibility ≥ 95 |
| Fast on phones | Lighthouse mobile performance ≥ 85; hero LCP < 2.5s |

## 3. Homepage redesign (Priority 1)

The order stays as approved in August; the work is depth, emphasis and conversion.

| # | Section | Change | Needs |
|---|---|---|---|
| 1 | **Hero** | Add a slim **convention announcement bar** above the header ("NAACUS & ACCCRUS National Convention · Philadelphia · July 29–Aug 1, 2027 → Learn more"), dismissible, driven by `convention2027`. Make the hero's Convention button link to `/2027` (it scrolls today). Use optimised, responsive hero images (WebP, `srcset`) for LCP. | Approved hero photos and rights |
| 2 | **Convention 2027 feature** | Promote from teaser to a **featured event band** in deep globe blue with sunburst accents: title, dates, city, a live countdown (days to July 29), the two-part schedule, the flyer, and CTAs "View convention details" (→ `/2027`) + "Get updates" (mailto now, form later). When registration opens, the primary CTA becomes "Register" automatically from `registrationUrl`. | Nothing to start; registration URL later |
| 3 | Mission | Keep. Add the motto "Together with Christ" with the seal as a quiet visual. | — |
| 4 | Why Join | Keep the band. Replace the long paragraph with three short value statements. | Owner wording |
| 5 | Membership benefits | Reduce from six cards + link chips to four cards + one "All resources" link; move quick links to Resources. | — |
| 6 | Ministries | Add a photo to each card once approved photos exist (flag `showMinistryPhotos`). | Photos |
| 7 | Testimonials | Show three featured quotes with a "Read more stories" expander instead of all seven; add young-adult and clergy voices when approved. | New testimonials |
| 8 | **Upcoming events** (flag `showHomeEvents`) | Turn on with the date-aware list from `eventsData`, convention pinned first. | Verified event records |
| 9 | Gallery (flag `showHomeGallery`) | Captioned photo strip from 2025 convention. | Approved photos + captions |
| 10 | Newsletter (flag `showHomeNewsletter`) | Connect to a real list provider before turning on. | Provider decision |
| 11 | Contact & Donate | Add a short donate callout ("Support the mission") linking to `/donation`. | Finance approval of wording |

**Acceptance:** one `h1`; every CTA has a real destination; no unverified numbers; EN/FR parity; jest-axe and the `App.test.js` homepage tests pass; desktop, tablet and 390px mobile screenshots reviewed.

## 4. Convention 2027 featured event (Priority 1)

### 4.1 New page: `/2027` (plus `/convention-2027` redirect)

One page that becomes the convention's home through the event. All facts come from `convention2027.js`; each block appears only when its content is ready.

| Block | Content | Flag / readiness |
|---|---|---|
| **Event hero** | Title, "NAACUS & ACCCRUS", dates, Philadelphia, countdown, primary CTA (Get updates → Register), flyer. Deep globe blue with the sunburst ray motif from the kit cover. | Ready |
| Key facts strip | When · Where · Who it's for · Language(s) · Format (in person) | Ready except audience/language wording |
| **Schedule** | Two parts today (Jul 27–29 ACCCRUS Clergy & Religious Gathering; Jul 29–Aug 1 National Convention). Later expands to a day-by-day programme with tabs per day. | Day-by-day: `showConvention2027Programme` |
| Theme & purpose | Convention theme, scripture, why attend | *Owner input*: theme |
| Speakers & celebrants | Cards with photo, name, role | `showConvention2027Speakers` |
| **Registration** | Ticket types, prices, deadlines, Register button (external or Stripe) | `registrationUrl` set + `ShowRegisterButton` = Yes in SharePoint |
| Venue & hotel | Venue name, address, map (reuse `ConventionMapPage` pattern), hotel block, booking link, cut-off date | `showConvention2027Venue` |
| Travel | Airport (BWI), transport, parking | With venue |
| Sponsors & exhibitors | Logo wall + "Become a sponsor" (PDF / email) | `showConvention2027Sponsors` |
| Volunteer | Link to `/volunteer` with convention roles | Ready (link) |
| FAQ | Convention-specific questions (reuse FAQ component) | *Owner input* |
| Contact | info@naacus.org | Ready |
| Past convention | Link to `/2025` highlights as proof | Ready |

### 4.2 Data model changes (`src/data/convention2027.js`)

Add optional, null-by-default fields so content can be switched on without code changes: `theme`, `venue { name, address, mapUrl }`, `hotel { name, bookingUrl, cutoffDate }`, `registration { url, opensOn, closesOn, tiers[] }`, `speakers[]`, `sponsors[]`, `programme[]` (per day), `faq[]`. Render each block only when its data exists **and** its flag is on. Add the matching EN/FR keys in `public/locales/{en,fr}/pages/` (new `convention-2027.json`) and expose the record to Decap CMS per [cms-content-coverage.md](../engineering/cms-content-coverage.md).

### 4.3 Featured everywhere, from one source

- Homepage announcement bar + feature band (section 3).
- `/events`: the existing featured card links to `/2027`.
- Header: "2025" nav item becomes "Convention 2027" (keep `/2025` under About › Past conventions).
- Footer: "Convention 2027" link.
- SEO: page title/description, Open Graph image (the flyer), and `Event` JSON-LD (name, dates, location, organizer, `eventStatus`, offers when registration opens).
- Add to calendar (.ics download) from the canonical dates.
- GA4: `convention_cta_click` with `placement` (bar, hero, home_band, events, page) to see which entry point converts.

### 4.4 Lifecycle

| Phase | Dates (proposed) | Site behaviour |
|---|---|---|
| Save the date | Now → registration opens | Get-updates CTA, countdown, schedule, flyer |
| Registration open | *Owner input* | Register CTA everywhere; prices; hotel block |
| Final month | Late June 2027 | Day-by-day programme, venue map, live updates |
| During event | Jul 27–Aug 1 | "Happening now" state, livestream/photos links |
| After | August 2027 | Page becomes a highlights page like `/2025`; bar removed; homepage band swaps to the next event |

## 5. Rest of the site (Priority 2–3)

Move each page onto the kit (Section, SectionHeading, Card, IconTile, Button); remove emoji icons; one page-hero pattern for all inner pages (`PageHero` component: eyebrow, title, lead, optional image).

| Wave | Pages | Why first |
|---|---|---|
| A | Events, Membership, Donation | Directly feed the convention and membership goals |
| B | About, Leadership, Ministries + Ministry detail, Volunteer | Credibility and engagement |
| C | Resources, Prayer library, Newsletters, FAQ, Contact, Privacy, 404 | Utility pages |

New shared components: `PageHero`, `AnnouncementBar`, `Countdown`, `EventHero`, `ScheduleTimeline`, `SpeakerCard`, `SponsorWall`, `FactsStrip`, `FAQList`. Each is added to `src/components/ui/`, the `/design-system` page and the Design Kit artifact.

## 6. Phased delivery

| Phase | Scope | Target | Exit criteria |
|---|---|---|---|
| **1. Convention page foundation** | `/2027` page with ready blocks (hero, facts, schedule, contact, updates CTA, past convention), announcement bar, countdown, hero/footer/header links, JSON-LD, .ics, GA4 events | Mid-January 2027 | Page live from canonical data; all flags for missing content off; tests + a11y pass |
| **2. Homepage polish** | Feature band upgrade, Why Join/Benefits/Testimonials trims, donate callout, image optimisation | End of January 2027 | Lighthouse targets met; owner sign-off on screenshots |
| **3. Registration readiness** | Registration, venue, hotel, sponsors, speakers blocks wired to data + CMS | Before registration opens (*owner date*) | Owner supplies content; flags on one by one |
| **4. Inner pages wave A** | Events, Membership, Donation on the kit | February 2027 | Visual QA + tests |
| **5. Waves B and C** | Remaining pages | March–April 2027 | Old ad-hoc styles removed |
| **6. Event operations** | Programme, live state, post-event highlights | June–August 2027 | Lifecycle states verified |

## 7. Decisions and content needed from owners

| # | Needed | Owner | Blocks |
|---|---|---|---|
| 1 | Convention theme and short description | Convention committee | `/2027` theme block |
| 2 | Registration opening date, platform (Stripe on site vs external) and ticket tiers | Committee + finance | Phase 3 |
| 3 | Venue and hotel block details | Committee | Venue/travel blocks |
| 4 | Speakers/celebrants list with photos and consent | Committee | Speakers block |
| 5 | Sponsorship packages | Committee + finance | Sponsors block |
| 6 | Approved hero, ministry and 2025 gallery photos with rights | Communications | Hero, ministries, gallery |
| 7 | Newsletter provider | Communications + IT | Newsletter section |
| 8 | Confirm nav change ("2025" → "Convention 2027") | Leadership | Header |
| 9 | French translations of new copy | Communications | Release of each block |

## 8. Rules that apply to every phase

- No invented facts: dates, prices, speakers, attendance, or partner claims come only from owners (August plan policy).
- Incomplete blocks stay behind flags in `src/config/featureFlags.js`, off by default.
- New copy goes into `public/locales/{en,fr}/pages/*.json`, then `npm run sync:locale-sections`.
- Use the kit components and `colors` tokens; no new hardcoded colours.
- `npm run lint`, tests and `npm run check:translations` pass before every commit.
