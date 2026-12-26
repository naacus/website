# NAACUS newsletter

One signup across the site, three rhythms (Weekly, Monthly, special announcements) plus
NAACUS 2027 conference updates, and a one-click way to change or stop it from every email. All on
NAACUS's own Microsoft 365 and Azure: no outside mailing service.

Mockup (approved 2026-12-26): the NAACUS canvas, page *Newsletter · signup & preferences*.

## How it works

```
Website forms ──► /api/newsletter/* (Azure Functions in the Static Web App)
                    │  Microsoft Graph, app "NAACUS website (registration)"
                    ├─► SharePoint list "Newsletter subscribers" (NAACUS 2027 site)
                    └─► confirmation / manage-link / conference welcome emails from newsletter@naacus.org
Power Automate ──► reads the subscribers list ──► Weekly digest and committee mailings from newsletter@naacus.org
```

| Where | What people do | What happens |
|---|---|---|
| /newsletters (full form), footer (compact) | email, how often, optional name and language | saved as **Pending**; a confirmation email; nothing else is sent until they click it |
| Conference pages, registration page ("Keep me posted") | email only | **Active at once** for conference updates; a welcome email; no confirmation |
| /newsletter/confirm?token=… | open the link in the email | the page confirms (it posts the token, so mail scanners that open links don't confirm for anyone) |
| /newsletter/manage?token=… | link at the bottom of every email | change how often, topics, language, name; unsubscribe from everything; subscribe again in one click |

The site never says whether an address is already on the list: an address that is already active
gets an email with its manage link, and the page shows the same "Check your inbox" message.

Code: `api/src/newsletter/` (schema, store, emails, handlers), `src/components/newsletter/`,
`src/pages/NewsletterPages.js`. Tests: `api/test/newsletter.test.js`.

## The lists (NAACUS 2027 SharePoint site)

| List | Edited by | Purpose |
|---|---|---|
| **Newsletter subscribers** | the website | one row per address: Title = email, FirstName, Language, Frequency (Weekly/Monthly/None), Announcements, Conference2027, Status (Pending/Active/Unsubscribed), Token, Source, dates |
| **Newsletter news** | the committee | short news items (EN, optional FR, link). Published rows go into the next Weekly email |
| **Newsletter mailings** | the committee | the monthly issue, special announcements and conference news. Set Status to **Send** and Power Automate emails the audience |

Rules for the committee:
- Never delete a subscriber row and never edit **Token**. To stop someone's emails, set Status to
  *Unsubscribed*.
- An address someone asks to remove by phone or email: find the row, set *Unsubscribed*.
- Export to Excel works as for the registration lists.

## Setup (done once)

1. **Lists**: `GRAPH_ACCESS_TOKEN=… node api/scripts/provision-sharepoint.js --site https://naacus.sharepoint.com/sites/NAACUS2027 --newsletter`
   (signed in as a site owner with *Sites.Manage.All*, or as the app with *fullcontrol*). It prints
   the list IDs. Safe to run again.
2. **Exchange** (PowerShell, `Connect-ExchangeOnline`):
   - shared mailbox **newsletter@naacus.org** (already exists);
   - the flow owner gets *Full access* and *Send As* on it;
   - the app's Mail.Send scope *NAACUS conference sender only* covers `conference@naacus.org` **and**
     `newsletter@naacus.org` (RecipientRestrictionFilter), and nothing else;
   - **DKIM** for naacus.org: `New-DkimSigningConfig -DomainName naacus.org -Enabled $false`, add the
     two CNAME records it prints (`selector1._domainkey`, `selector2._domainkey`) in Cloudflare DNS
     (DNS only, not proxied), then `Set-DkimSigningConfig -Identity naacus.org -Enabled $true`.
     Without DKIM, newsletters are likely to land in spam.
3. **Static Web App settings** (Azure portal › naccus-website › Environment variables):

   | Setting | Value |
   |---|---|
   | `SHAREPOINT_NEWSLETTER_SUBSCRIBERS_LIST_ID` | from step 1 |
   | `NEWSLETTER_MAIL_FROM` | `newsletter@naacus.org` |
   | `NEWSLETTER_REPLY_TO` | `info@naacus.org` (default): where replies go, and the contact shown at the bottom of every email |
   | `NEWSLETTER_SITE_ID` | only if the list moves to another SharePoint site (and the app is granted that site) |

   The existing `GRAPH_*` and `SHAREPOINT_SITE_ID` settings are reused. Until the list ID is set, the
   forms answer "We couldn't save that just now".
4. **Power Automate**: the two flows in [power-automate.md](power-automate.md).
5. **Test**: sign up on www.naacus.org with your own address, confirm, open the manage link, change
   the frequency, unsubscribe, subscribe again; then "Keep me posted" on /2027 with another address.

## Local development

`npm start` runs the real server code against an in-memory list (src/setupProxy.js). Emails are not
sent: their links are printed in the terminal (`[newsletter mock] confirm email to …: http://…`).

## Growing

Power Automate and Exchange comfortably handle about 1,500 subscribers. Past that, keep the lists,
the website and the flows' logic, and send through **Azure Communication Services Email** on the
NAACUS Azure subscription instead of Outlook (about $0.25 per 1,000 emails, proper bounce handling
and one-click unsubscribe headers).
