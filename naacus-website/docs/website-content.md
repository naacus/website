# Conference page content from SharePoint

The committee changes three things on www.naacus.org/2027 from the NAACUS 2027 SharePoint site,
without a developer.

| What | Where in SharePoint | Shows on the website |
|---|---|---|
| Register button | Registration › Registration setup › Registration settings, row `ShowRegisterButton` (Yes or No) | Within a minute |
| Speakers | Website › Speakers | The next morning |
| Questions and answers | Website › Questions and answers | The next morning |

## Register button

`ShowRegisterButton` = Yes shows "Register now" on the conference page, the home page, the events
page and the top banner. The FAQ answers then use their "once registration opens" text. The button
shows only between `RegistrationOpensOn` and `RegistrationClosesOn`, and only when registration is
set up on the server. Anything else, including an error, shows "Save the date" and "Get updates".

- API: `GET /api/website/status` → `{ "registerButton": true | false }` (api/src/handlers/website.js)
- Website: `src/hooks/useRegistrationUrl.js`, asked once per page load
- Local: `REGISTRATION_MOCK_BUTTON=Yes npm start`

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
which also adds the `ShowRegisterButton` row (as No) and the starting rows. Columns are in
`api/src/store/schema.js`. The Photo column is an image column, added by hand.

- **Speakers**: Name (Title), RoleEn, RoleFr, TitleEn, TitleFr, Photo, SortOrder, Status (Draft, Published)
- **Questions and answers**: Question (English) (Title), QuestionFr, AnswerEn, AnswerFr, AnswerOpenEn,
  AnswerOpenFr, SortOrder, Status (Draft, Published)

Emails and naacus.org addresses in an answer become links on the page.
