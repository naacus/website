# SharePoint setup for NAACUS 2027 registration · for the Microsoft 365 admin

About 15–20 minutes. You need a **Global administrator** or **SharePoint administrator** plus
**Application administrator** role, and an Exchange administrator for step 5.

All registration data goes into **8 lists** on one SharePoint site. The website reaches that
site, and only that site, through its own app registration. Nobody types a password or a
secret into a file, a chat or an email: the secret goes straight into Azure Key Vault.

| List | Holds | Filled in by |
|---|---|---|
| Registration settings | Opening and closing dates, price periods, total capacity | Committee |
| Ticket prices | One row per ticket type, early-bird / regular / late prices | Committee |
| Sessions | The schedule: speakers, rooms, capacity | Committee |
| Conference items | T-shirts and other items for sale, stock, photo. The **Photo** picture column can't be made by the setup script: add it by hand (List settings › Create column › Image, named `Photo`) | Committee |
| Orders | One row per registration | Website |
| Attendees | One row per person | Website |
| Session choices | One row per person per session | Website |
| Item orders | One row per item bought; "PickedUp" ticked at check-in | Website |

## 1. The site and the committee group

1. Use the NAACUS 2027 site, or create a **private Team site** for it
   (SharePoint admin center → Sites → Active sites → Create).
2. Write down its address, for example `https://<tenant>.sharepoint.com/sites/NAACUS2027`.
3. Site settings → Site permissions: put the **registration committee** in the site's
   **Members** group (they can edit lists). Remove "Everyone except external users" if it is
   there. These lists hold personal details: only the committee should see them.

## 2. The website's app registration

1. Microsoft Entra admin center → Applications → App registrations → **New registration**.
   - Name: `NAACUS website (registration)`
   - Supported account types: **this organizational directory only**
   - No redirect URI.
2. On its Overview page, note the **Application (client) ID** and **Directory (tenant) ID**.
   They are identifiers, not secrets.
3. **Certificates & secrets** → New client secret, 24 months. Copy the **Value** once,
   straight into Azure Key Vault as a new secret named `GraphClientSecret`. Do not save it
   anywhere else.
4. **API permissions** → Add a permission → Microsoft Graph → **Application permissions**:
   - `Sites.Selected` only

   Then **Grant admin consent**. Do **not** add `Mail.Send` here: an Entra `Mail.Send` grant covers
   every mailbox. Email permission is given in Exchange, limited to one mailbox (step 5).

`Sites.Selected` alone gives access to **no** site. Step 3 grants it one.

## 3. Give the app access to the NAACUS 2027 site only

In **Graph Explorer** (https://developer.microsoft.com/graph/graph-explorer), signed in as
the admin. Consent to `Sites.FullControl.All` for Graph Explorer if it asks.

1. Find the site ID:

   `GET https://graph.microsoft.com/v1.0/sites/<tenant>.sharepoint.com:/sites/NAACUS2027?$select=id`

2. Grant the app **full control for the setup** (it creates the lists):

   `POST https://graph.microsoft.com/v1.0/sites/<site-id>/permissions`

   ```json
   {
     "roles": ["fullcontrol"],
     "grantedToIdentities": [
       { "application": { "id": "<client-id>", "displayName": "NAACUS website (registration)" } }
     ]
   }
   ```

   Note the permission `id` in the answer. If Graph refuses `fullcontrol`, use `owner`.

3. After step 4 (the lists exist), lower it to **write** for daily use:

   `PATCH https://graph.microsoft.com/v1.0/sites/<site-id>/permissions/<permission-id>`

   ```json
   { "roles": ["write"] }
   ```

## 4. Create the lists (setup script)

On your own computer, in a terminal, from the website's repository:

```bash
cd naacus-website/api
npm ci

export GRAPH_TENANT_ID=<tenant-id>
export GRAPH_CLIENT_ID=<client-id>
read -s GRAPH_CLIENT_SECRET   # paste the secret value; nothing shows on screen
export GRAPH_CLIENT_SECRET

# 1. See what it will create (sends nothing):
node scripts/provision-sharepoint.js --site https://<tenant>.sharepoint.com/sites/NAACUS2027 --dry-run

# 2. Create everything:
node scripts/provision-sharepoint.js --site https://<tenant>.sharepoint.com/sites/NAACUS2027

unset GRAPH_CLIENT_SECRET
```

The script:

- creates the 8 lists with every column and index;
- adds the starting rows: the 7 settings (empty values) and the 7 ticket types (no prices yet,
  status Draft);
- prints the **site and list IDs** to copy into the website's Azure settings (step 6).

It is safe to run again: it only adds what is missing and never deletes or changes rows.

Then do step 3.3 (lower the app to **write**).

## 5. Confirmation emails: one sending mailbox

Done for NAACUS on 2026-12-26: shared mailbox `conference@naacus.org`, Exchange **RBAC for
Applications**. In Exchange Online PowerShell (`Connect-ExchangeOnline`):

```powershell
# Once per organization (it can take hours before the steps below are accepted)
if ((Get-OrganizationConfig).IsDehydrated) { Enable-OrganizationCustomization }

New-Mailbox -Shared -Name 'NAACUS 2027 Conference' -PrimarySmtpAddress conference@naacus.org
New-ServicePrincipal -AppId <client-id> -ObjectId <enterprise-app-object-id> -DisplayName 'NAACUS website (registration)'
New-ManagementScope -Name 'NAACUS conference sender only' `
  -RecipientRestrictionFilter "PrimarySmtpAddress -eq 'conference@naacus.org'"
New-ManagementRoleAssignment -App <client-id> -Role 'Application Mail.Send' `
  -CustomResourceScope 'NAACUS conference sender only'

# Check: InScope True for the sender, False for any other mailbox
Test-ServicePrincipalAuthorization -Identity <client-id> -Resource conference@naacus.org
Test-ServicePrincipalAuthorization -Identity <client-id> -Resource info@naacus.org
```

Right after `Enable-OrganizationCustomization`, Exchange may refuse the role assignment
("You must be assigned a delegating role assignment…") for several hours. Wait and retry.

## 6. The website's settings in Azure

Azure portal → the Static Web App → Settings → **Environment variables**:

| Setting | Value |
|---|---|
| `GRAPH_TENANT_ID` | Directory (tenant) ID |
| `GRAPH_CLIENT_ID` | Application (client) ID |
| `GRAPH_CLIENT_SECRET` | Key Vault reference to `GraphClientSecret` |
| `SHAREPOINT_SITE_ID` and the 8 `SHAREPOINT_…_LIST_ID` | As printed by the setup script |
| `REGISTRATION_MAIL_FROM` | The sending mailbox, e.g. `conference@naacus.org` |

## 7. Committee views (optional, 2 minutes each)

Microsoft Graph cannot create list views, so these are made by hand (list → All items →
Create new view):

| List | View | How |
|---|---|---|
| Orders | Paid | Filter Status = paid, sort by CreatedAt |
| Attendees | By order | Group by OrderNumber |
| Session choices | Room lists | Filter Status = confirmed, group by SessionTitle, sort by Title |
| Item orders | T-shirts by size | Filter Status = paid, group by Title, show totals of Quantity |
| Item orders | Pick-up | Filter Status = paid, sort by PayerName |

Each view can be exported to Excel from the list toolbar.

## Checklist

- [ ] Site address and committee in Members
- [ ] App registration; secret in Key Vault only
- [ ] Sites.Selected, admin consent (no Entra Mail.Send)
- [ ] App granted fullcontrol on the site → lists created → lowered to write
- [ ] Exchange Mail.Send scoped to the sender (InScope True for it, False for others)
- [ ] IDs in the Static Web App settings
