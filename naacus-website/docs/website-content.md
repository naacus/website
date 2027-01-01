# Conference page content from SharePoint

The committee changes four things on www.naacus.org from the NAACUS 2027 SharePoint site,
without a developer.

| What | Where in SharePoint | Shows on the website |
|---|---|---|
| Register button | Registration › Registration setup › Registration settings, row `ShowRegisterButton` (Yes or No) | Within a minute |
| Speakers | Website › Speakers | The next morning |
| Questions and answers | Website › Questions and answers | The next morning |
| Photos and video notice | Registration › Registration setup › Registration settings, row `PhotoNotice`, columns **Message (English)** and **Message (French)** | Within a minute |

## Register button

`ShowRegisterButton` = Yes shows "Register now" on the conference page, the home page, the events
page and the top banner. The FAQ answers then use their "once registration opens" text. The button
shows only between `RegistrationOpensOn` and `RegistrationClosesOn`, and only when registration is
set up on the server. Anything else, including an error, shows "Save the date" and "Get updates".

- API: `GET /api/website/status` → `{ "registerButton": true | false }` (api/src/handlers/website.js)
- Website: `src/hooks/useRegistrationUrl.js`, asked once per page load
- Local: `REGISTRATION_MOCK_BUTTON=Yes npm start`

## Photos and video notice

The notice people read on the registration review, just above Pay, and in section 3.3 of the
Privacy page. The committee words it: fill in **Message (English)** and **Message (French)** on the
`PhotoNotice` row. Both are needed; with one empty, the website keeps its own text (the wording
approved on 2027-01-01, in `locales/*/convention-2027.json` `registration2027.review.photoText` and
`locales/*/website-shell.json` `footer.privacyPhotos.notice`). The text is shown as plain text:
a new line starts a new paragraph and an email address becomes a link. The terms checkbox under it
and the Privacy page's last paragraph (children, printed material) stay in the website.

- API: `event.photoNotice` (api/src/eventData.js), in `GET /api/registration/catalog` and `GET /api/website/status` as `photoNotice: { en, fr } | null`
- Website: `src/components/PhotoNoticeText.js`; the Privacy page reads it with `usePhotoNotice()` (src/hooks/useRegistrationUrl.js)
- Local: `REGISTRATION_MOCK_PHOTO_NOTICE=1 npm start` shows a sample text

## Speakers and questions

Only Published rows with both English and French are shown, in Sort order. Setting a row to Draft
takes it off the website; nothing needs deleting.

They are written into the page when the website is built, so Google can read them:

1. `npm run build` runs `scripts/fetch-website-content.js` first. It reads
   `GET /api/website/content` on www.naacus.org: no SharePoint access or secret is needed in the build.
2. Speaker photos come through `GET /api/website/speakers/{id}/photo` and are saved as
   `public/images/speakers/sp-<id>.webp` (320 px) and `-160.webp`. A speaker without a SharePoint
   photo keeps the photo the site already has for the same name.
3. The result goes to `src/data/websiteContent.json` (committed, the starting content) and
   `public/data/website-content.json` (the live copy).

When the API can't be reached, the build uses the live site's last copy, then the committed file.
A list that doesn't exist reads as null and keeps the current content; an empty list (all Draft)
hides that section.

The deploy workflow rebuilds every night at 08:00 UTC (3 a.m. in Philadelphia in winter, 4 a.m.
in summer). Run the workflow by hand (Actions › Azure Static Web Apps CI/CD › Run workflow) for a
change that can't wait.

## Lists

Created by `node api/scripts/provision-sharepoint.js --site https://naacus.sharepoint.com/sites/NAACUS2027 --website`,
which also adds the `ShowRegisterButton` row (as No), the `PhotoNotice` row (empty) with the Message (English) and Message (French) columns, and the starting rows. It never changes a row that exists. Columns are in
`api/src/store/schema.js`. The Photo column is an image column, added by hand.

- **Speakers**: Name (Title), RoleEn, RoleFr, TitleEn, TitleFr, Photo, SortOrder, Status (Draft, Published)
- **Questions and answers**: Question (English) (Title), QuestionFr, AnswerEn, AnswerFr, AnswerOpenEn,
  AnswerOpenFr, SortOrder, Status (Draft, Published)

Emails and naacus.org addresses in an answer become links on the page.

## Worship aid (/2027/worship)

The digital worship aid of each Mass comes from the **Worship aids** list on the NAACUS 2027 site,
filled in by the liturgy team. One row per part of a Mass:

- **Part (English)** and **Part (French)**: First reading / Première lecture.
- **Mass**: the Mass, picked from the Sessions list.
- **Section**: Introductory Rites, Liturgy of the Word, Liturgy of the Eucharist or Concluding Rites.
  Each section is its own page; a section with no row is skipped.
- **Kind**: Reading, Psalm, Acclamation, Hymn, Prayer or Other. **Sort order** within the section.
- **Reference**: for a reading, Isaiah 55:1–3; for a hymn, its title. French is optional (empty =
  same as English).
- **Text (English)** and **Text (French)**: the psalm response, an acclamation or a prayer. Both or
  neither. Hymn words only once the licence (OneLicense or CCLI) is confirmed; until then the page
  says the words come later.
- **Hymnal page**: shown as "Hymnal p. 512". **People**: who reads or sings.
- **Status**: only Published rows show. Phones with the page open pick up changes within about 5 minutes.

A Mass appears at naacus.org/2027/worship once it has one Published row. Created by
`node api/scripts/provision-sharepoint.js --site https://naacus.sharepoint.com/sites/NAACUS2027 --worship`
(a new list: the app needs fullcontrol on the site while it runs). Columns are in
`api/src/worship/schema.js`; the website finds the list by its name, so no app setting is needed.
