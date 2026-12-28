# Ad Grants checklist

Check Google's current Ad Grants policies before launch; they change. This list covers the
landing page and the account rules NAACUS usually needs.

## Landing page (done in code; check after each deploy)

- [x] HTTPS on www.naacus.org, fast on phones, no pop-ups at load
- [x] Clear nonprofit mission and 501(c)(3) line in the footer, contact email, privacy policy
- [x] Real, specific content: dates, venue, programme, speakers, FAQ, travel and stay
- [x] One clear action (Get updates), shown in the first screen on desktop and phone
- [x] No commercial ads; registration and prices only when the committee opens them
- [x] No unconfirmed dates, speakers, prices or programme details
- [x] English and French
- [x] Conversion counted once, only after the server confirms
- [x] No personal data to GA or Google Ads; analytics only on the live host

## Account (in Google Ads; the committee or account manager)

- [ ] GA4 linked, `conference_updates_signup` imported as the primary conversion (Count: One)
- [ ] Auto-tagging on
- [ ] Location targeting: United States (or the states the committee chooses)
- [ ] Each campaign: at least 2 ad groups, each with at least 2 responsive search ads
- [ ] At least 2 sitelinks per campaign, for example Programme, Where to stay, FAQ, Travel
      (`/2027#programme`, `/2027#stay`, `/2027#faq`, `/2027#travel`)
- [ ] Keywords: no single words (except the NAACUS name), no very generic ones;
      pause any with Quality Score 1–2
- [ ] Search campaigns only; no audience lists, Customer Match, remarketing or religious
      targeting
- [ ] Account click-through rate of at least 5% each month (Google checks two months in a row)
- [ ] Answer Google's yearly program survey when it arrives

## Monthly

- [ ] CTR at least 5%, conversions recording, no disapproved ads
- [ ] Remove or rewrite low-CTR keywords and ads
- [ ] Compare GA4 sign-ups with the SharePoint list (`Channel` = Google Ads)
- [ ] Update ads when registration opens (swap "Get updates" wording for "Register")
