# Measurement: GA4 and Google Ads

GA4 property: **G-0PWQTGEVJ6**. The tag loads only on `www.naacus.org` and `naacus.org`
(`public/index.html`). Localhost, preview and test hosts send nothing unless
`?debug_analytics=1` is added, and then every hit is marked `traffic_type=internal`.

## Events

| Event | When | Parameters |
|---|---|---|
| `page_view` | GA's own (Enhanced Measurement, including history changes). Keep it on. | – |
| `get_updates_click` | A Get updates button is pressed | `placement` |
| `conference_form_start` | First typing in a Get updates email field, once per form per page view | `placement` |
| `conference_updates_signup` | **Key event.** The server confirmed the sign-up. Once per browser: a refresh, a second form or a second address does not count again. | `placement`, `language` |
| `conference_form_error` | The sign-up failed | `placement`, `reason` (`invalid_email`, `rate_limited`, `server`, `network`) |

`placement` is `hero`, `mid`, `final` or `registration`. No email, name or other personal data is
ever sent.

## GA4 setup (once)

1. **Key event:** Admin › Events (or Key events) › mark `conference_updates_signup` as a key event.
   It appears after the first live sign-up; it can also be created ahead under Key events ›
   New key event with that exact name.
2. **Custom dimensions:** Admin › Custom definitions › create event-scoped dimensions
   `placement`, `language` and `reason`, to see which form and language convert.
3. **Internal traffic filter:** Admin › Data settings › Data filters › Internal Traffic. It
   matches `traffic_type = internal`, which the page sets for debug sessions and non-live hosts.
   Leave it in **Testing** while checking DebugView, then switch it to **Active**.
4. **Enhanced Measurement:** keep Page views on, with "Page changes based on browser history
   events" checked (the site is a single-page app).

## Google Ads (Ad Grants account)

1. **Link:** GA4 Admin › Product links › Google Ads links › link the Ad Grants account
   (needs admin on both).
2. **Import the conversion:** Google Ads › Goals › Conversions › New conversion action ›
   Import › Google Analytics 4 properties › Web › `conference_updates_signup`.
   - Count: **One** (one conversion per ad click)
   - Primary action, category **Sign-up**, value: none
   - Click-through window 30 days
3. **Auto-tagging:** Account settings › Auto-tagging **on** (adds `gclid`; the page records only
   that one was present).
4. **Final URL:** `https://www.naacus.org/2027`. Optional tracking template, so GA4 and the
   SharePoint list show the campaign name:
   `{lpurl}?utm_source=google&utm_medium=cpc&utm_campaign={_campaign}`
   with a custom parameter `{_campaign}` per campaign, for example `naacus-2027`.
5. **Bidding:** once conversions record, Maximize conversions (Ad Grants allows bids over
   $2 only with conversion-based bidding).

## Consent Mode v2

- **Defaults** come from the cookie banner choice saved in `localStorage.cookieConsent`:
  accepted → `analytics_storage`, `ad_storage`, `ad_user_data` granted; otherwise denied.
- **`ad_personalization`** is always denied: no remarketing or personalized ads.
- Accept or Reject updates consent at once, without a reload (`updateAnalyticsConsent`).
- `url_passthrough` is on, so ad clicks can still be measured without cookies.
- With storage denied, GA4 receives cookieless pings (modelled), and the key event can still be
  imported.

## Never

- Upload contact lists, subscriber emails or any religious information to Google Ads, GA4
  or any ad platform (no Customer Match, no audience uploads).
- Add personal data to event parameters or page addresses.
- Turn on remarketing or personalized-ads signals for this property.

## Checking it works

1. Open `https://www.naacus.org/2027?debug_analytics=1` (debug mode is kept for the tab).
2. GA4 › Admin › DebugView: `page_view`, then `conference_form_start`, `get_updates_click` and
   `conference_updates_signup` after signing up with a test address you control.
3. Google Tag Assistant (tagassistant.google.com) shows the consent state per hit.
4. Remove the test subscriber afterwards from the SharePoint list "Newsletter subscribers".
5. In Google Ads, the conversion action shows "Recording conversions" within about a day of the
   first real sign-up from an ad.

## Reporting

- **GA4:** Reports › Engagement › Events, filtered on `conference_updates_signup` and broken
  down by `placement`. For campaigns: Acquisition › Traffic acquisition, with the key event
  column.
- **SharePoint:** the "Newsletter subscribers" list has `Channel`, `UtmSource`, `UtmMedium`,
  `UtmCampaign`, `UtmContent`, `UtmTerm` and `AdClick` per sign-up, plus the optional
  `State`, `Diocese` and `Parish`. A list view grouped by `Channel` (or `Diocese`) gives the
  committee its own numbers without GA.

## Private values in page addresses

`public/index.html` removes `token`, `search`, `q`, `r`, `email` and `session_id` from the page
address sent to GA4 (first page and every page change inside the site), so newsletter manage
links, search text and registration numbers never reach Analytics. Campaign labels (`utm_…`) and
ad click ids are kept.
