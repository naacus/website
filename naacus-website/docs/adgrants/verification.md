# Verification

Run on localhost (dev server with the in-memory API mock), December 28, 2026.

## Automated

| Check | Result |
|---|---|
| Front-end tests (`CI=true npx react-scripts test --watchAll=false`) | all pass, including `ConferenceUpdatesForm.test.js` and `conferenceTracking.test.js` |
| API tests (`cd api && npm test`) | all pass, including the conference sign-up, attribution and details-step tests |
| Lint (`npm run lint`) | clean |
| Translations (`npm run check:translations`) | EN/FR parity passes |
| Images (`node scripts/optimize-images.js --check`) | all have WebP |

What the new tests cover:
- No success and no conversion before the server confirms.
- Each error (invalid email, server, not confirmed, rate limit, network) shows a message and
  counts nothing.
- The conversion fires once per browser, without personal data.
- Campaign labels are kept, but the Google Ads click id never is.
- The diocese gives the state; a two-state diocese asks which; an eparchy or a typed name asks
  for any state.
- Skip saves nothing.
- Server: details are saved once with a one-time key; expired and wrong keys save nothing;
  sign-ups work without the new columns.

## In the browser

| Check | Result |
|---|---|
| Facts band and "On this page" bar without scrolling | 1920×1080, 1440×900 (EN and FR), 1366×768, 1280×720. A 1024×768 screen needs a short scroll. |
| 390 and 768 wide | no horizontal scrolling; all buttons at least 44px tall |
| Sign-up flow | invalid email message; the confirmation takes the form's place at the same height (nothing moves); dialog opens; Skip and Save work; the "Thank you" card fades out after about 6 seconds |
| Keyboard | Tab reaches the form, Enter submits, focus moves into the dialog and stays out of the page behind, Esc closes it and returns focus to the confirmation |
| Reduced motion | jump links and the "Thank you" card have no animation |
| "On this page" highlight | every link, at 1440 and 390, with and without reduced motion |
| Diocese field | 205 suggestions; Philadelphia saves PA without asking; Washington asks DC or MD; Gallup asks NM or AZ; eparchy or typed name asks any state |
| Share tags | /2027 canonical `https://www.naacus.org/2027`, 1200×630 share image (99 KB); other pages keep the logo |
| Analytics on localhost | nothing sent (no gtag) unless `?debug_analytics=1` |

## After deploy (to do on www.naacus.org)

1. `/2027?debug_analytics=1`: sign up with a test address and check DebugView for the events
   and that the key event fires once.
2. Repeat in French (FR in the top bar).
3. Share the link in a private chat to check the preview.
4. Delete the test subscriber from the SharePoint list.
