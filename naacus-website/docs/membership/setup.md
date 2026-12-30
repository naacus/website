# Membership and volunteers: setup

The forms on /membership, /dues-registration and /volunteer call the website's API
(`api/src/members`). The API writes to SharePoint with the website's app registration and
takes payments with the same Stripe account and webhook as conference registration.

## 1. Lists

```
GRAPH_ACCESS_TOKEN=$(az account get-access-token --resource-type ms-graph --query accessToken -o tsv) \
  node api/scripts/provision-sharepoint.js --site https://naacus.sharepoint.com/sites/NAACUS2027 --membership
```

Run it as a **site owner** signed in to the Azure CLI. Or sign in as the website's app, as for the
registration lists, after raising its site permission to `fullcontrol`
(docs/registration/sharepoint-admin.md, step 3); lower it back to `write` afterwards.

Creates the 5 lists with their columns and starting rows (settings, and the fees shown on the
site before: Individual $20 + $10 dues, groups $200 and $300). Safe to run again. It prints the
list IDs for step 2.

## 2. Azure app settings (Static Web App)

| Setting | Value |
|---|---|
| SHAREPOINT_MEMBERSHIP_SETTINGS_LIST_ID | from step 1 |
| SHAREPOINT_MEMBERSHIP_FEES_LIST_ID | from step 1 |
| SHAREPOINT_MEMBERS_LIST_ID | from step 1 |
| SHAREPOINT_MEMBERSHIP_PAYMENTS_LIST_ID | from step 1 |
| SHAREPOINT_VOLUNTEER_APPLICATIONS_LIST_ID | from step 1 |
| MEMBERSHIP_TASKS_KEY | a long random secret (also a GitHub secret, step 3) |
| MEMBERSHIP_MAIL_FROM | optional; defaults to REGISTRATION_MAIL_FROM |

The Graph, Stripe and webhook settings are the registration ones. Stripe sends membership
payments to the same webhook address; the API tells them apart (`metadata.kind = membership`).

## 3. Hourly job

The Power Automate flow **NAACUS website hourly tasks** (scheduled, every hour, one run at a time)
calls `POST /api/membership/tasks` with the header `x-tasks-key` = the app setting
**MEMBERSHIP_TASKS_KEY** (HTTP action: retry None, timeout 4 minutes, Secure inputs on). If the key
changes, paste the new value into the flow and save.

For a manual run, use GitHub: Actions > Membership tasks > Run workflow
(`.github/workflows/membership-tasks.yml`, needs the repository secret **MEMBERSHIP_TASKS_KEY** with the
same value). GitHub's own schedule was removed because it ran hours late.

Each run also refreshes Outreach insights and sends the outreach follow-ups (`api/src/outreach/followups.js`):

- **Now open in your region**: once to each Notify me row whose program is open in its region, in the
  person's language; Told is then ticked.
- **Weekly digest**: from Monday 8 a.m. Eastern, each active diocesan leader (Diocesan leaders: role
  Diocesan leader, a Diocese, an email in NAACUS account) gets the members and volunteers of the 7 days
  before that Monday, in their diocese, who ticked "Share with my diocesan leader". The Language column
  picks English or French; **Last digest** records the week (written before sending), so a week is never
  sent twice. No new people, no email. Over 10 people, the email shows the totals and the 10 most
  recent, and attaches everyone as a CSV file (UTF-8, opens in Excel or Google Sheets). Both columns are created by `provision-sharepoint.js --outreach`.

## 4. Existing members (before switching over)

The dues page sends links only to people in the **Members** list. Before announcing it, the
committee adds current members there (one row each): Member number in the site's format,
`NAACUS-M-` + 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no I, O, 0 or 1), for example
`NAACUS-M-K7Q2MD`, unique for each member (payments are matched on it, so an older numbering
can't be used; keep any old number in the committee's own records), Membership type, Status **Active** (or Dues due / Lapsed),
first and last name, Email (lower case), Language, and **Dues paid through**. Anyone not on the
list who asks for a link sees "write to info@naacus.org", and the committee adds them.

## 5. Going live

Stripe live keys switch membership out of test mode too (no "Test only" notice, no TEST in
email subjects). Before that, delete the Members and Membership payments rows marked Test.
