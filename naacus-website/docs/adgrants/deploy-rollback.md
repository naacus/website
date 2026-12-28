# Configuration, deploy and rollback

## Configuration

**No new secrets and no new app settings.**
- The GA4 ID is public and set in `public/index.html`.
- The API uses the existing newsletter settings (Graph app and the "Newsletter subscribers"
  list).
- Nothing new goes in `REACT_APP_` variables.

| Setting | Where | Value |
|---|---|---|
| GA4 measurement ID | `public/index.html` | `G-0PWQTGEVJ6` |
| Hosts that send analytics | `public/index.html` | `www.naacus.org`, `naacus.org` |
| Debug and test analytics | address | `?debug_analytics=1` (marked internal) |
| Share image for /2027 | `src/App.js` `ROUTE_SHARE_IMAGES` | `/images/share/naacus-2027.jpg` (1200×630) |

## SharePoint columns (added December 28, 2026)

All 13 columns below are in the live list (checked with the website's app account; `ProfileKey`
is indexed). Keep this section for a new site or list.

The sign-up saves optional details and campaign labels in new columns of the
"Newsletter subscribers" list:
- `LastName`, `State`, `Diocese`, `Parish`
- `ProfileKey` (indexed), `ProfileKeyExpires`
- `UtmSource`, `UtmMedium`, `UtmCampaign`, `UtmContent`, `UtmTerm`
- `Channel`, `AdClick`

Sign-ups work before the columns exist: the extras are saved on a best-effort basis and
skipped with a log line. Add the columns with the existing script (adds missing columns only,
safe to run again):

```sh
cd api
GRAPH_ACCESS_TOKEN=$(az account get-access-token --resource-type ms-graph --query accessToken -o tsv) \
  node scripts/provision-sharepoint.js --site https://naacus.sharepoint.com/sites/NAACUS2027 --newsletter --dry-run
# then the same without --dry-run
```

## Deploy

Merging the pull request into `develop` deploys www.naacus.org (Azure Static Web Apps). After
the deploy:

1. Open `https://www.naacus.org/2027?debug_analytics=1` and run the checks in
   [verification.md](verification.md) (sign-up, dialog, French, DebugView).
2. Share the link in a private WhatsApp chat to confirm the preview picture and title.
3. Complete the GA4 and Google Ads steps in [measurement.md](measurement.md).

## Rollback

- **Code:** revert the merge commit on a branch and merge that pull request into `develop`
  (`git revert -m 1 <merge-sha>`). The previous page returns on the next deploy (a few
  minutes).
- **SharePoint:** leave the added columns in place. They are additive and the old code
  ignores them.
- **Google Ads:** pause the campaigns (or set the conversion action to Secondary) while the
  page is rolled back, so bidding does not learn from a missing conversion.

## Refreshing the diocese list

```sh
# Save https://www.usccb.org/about/bishops-and-dioceses/all-dioceses from a browser (HTML only), then:
npm run update:dioceses -- --usccb ~/Downloads/all-dioceses.html
```

The script queries Wikidata, checks the result against the USCCB page and prints what was
added, removed or changed. Review the changes with the committee before committing
`public/data/us-dioceses.json`.
