# NAACUS 2027 registration: setup

Registration runs on two pieces deployed with the website:

- the form at `/2027/register` (React, in `src/pages/Registration2027Page.js`)
- server functions in `api/` (Azure Functions, deployed by the Static Web App)

The committee keeps dates, ticket prices, sessions and conference items in SharePoint lists
on https://naacus.sharepoint.com/sites/NAACUS2027. The server reads them (a change shows on
the site within a minute), prices the order itself, opens a **Stripe Checkout** page with
those amounts, saves the order, session choices and items in SharePoint, and emails the
confirmation once Stripe's signed webhook says the order is paid. Unpaid orders hold their
seats and items for 35 minutes. Stripe only takes the payment: no prices are set up in Stripe. The browser never sends an amount, and no secret is in the
website's code or in a `REACT_APP_` variable.

Do everything below in **Stripe test mode** first. Switch to live keys only after a full
test registration has gone through.

## 1. What the committee fills in (SharePoint)

| List | What to enter |
|---|---|
| Registration settings | Change **Value** only: `RegistrationOpensOn`, `EarlyBirdEndsOn`, `RegularPriceEndsOn`, `RegistrationClosesOn` (YYYY-MM-DD, Philadelphia time, deadlines included), `TotalCapacity`, `DayPassDays` (comma-separated dates), `TermsVersion` |
| Ticket prices | One row per ticket type: early-bird, regular, late and day-pass prices in dollars. Empty price = not sold in that period. Set **Status** to Published |
| Sessions | One row per session: day, start and end time (24-hour, `14:00`), speaker, room. Tick **Sign up** only for sessions people choose; leave it off for Masses, prayer, keynotes and meals. **Capacity** (empty = no limit), **Waiting list**, **Open to** (Everyone, Adults, Youth, Children). Sessions with the same day and start time become "choose one". Status Published |
| Conference items | Name, price, **Options** (sizes, `S,M,L,XL`), **Stock** or **StockByOption** (`S:60,M:90`), **Max per order**, **Sales end**, **Photo** (optional, JPG or PNG: shown on the form and attached to the email). Status Published. Files under a row's **Attachments** stay in SharePoint and never show on the site |

**Files sent with every confirmation email:** put them in Documents › **Confirmation email
files** (for example the program or a venue map). Each email also carries a PDF receipt and a
photo of each item bought. All files together must stay under about 3 MB; files that don't
fit are left out (the email still goes) and the site's log names them. Keep this folder small.

Registration stays closed until the dates are filled in and at least one ticket type is
Published with a price for the current period. Children 5–12 choose only sessions opened to
Children (their own programme); infants choose nothing.

## 2. Stripe

No products or prices are needed in Stripe: the server sends each order's amounts.

### Promo codes (optional)

Create coupons and **promotion codes** in Stripe. Payers type the code on the review step;
the server checks it with Stripe before opening Checkout.

### Webhook

Developers → Webhooks → Add endpoint:

- URL: `https://www.naacus.org/api/registration/stripe-webhook`
- Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
  `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`

Copy the endpoint's **signing secret** (`whsec_…`) for `STRIPE_WEBHOOK_SECRET`.

### Keys

Developers → API keys: copy the **secret key** (`sk_test_…`, later `sk_live_…`) for
`STRIPE_SECRET_KEY`. A restricted key works too, with write access to Checkout Sessions and
Products, and read access to Prices, Promotion Codes, Payment Intents and Charges. Products: the
site makes one Stripe product per ticket and per item size the first time each sells, so Stripe
reports sales by product; without that access payments still work, with each line named only.
Payment Intents and Charges: the site reads when each payment was taken, so a payment made just
before midnight at month end is counted in its own month (and the backfill can recover what was
paid on an order refunded before its payment was recorded).

## 3. SharePoint lists and the Entra app

Follow **[sharepoint-admin.md](sharepoint-admin.md)** (for the Microsoft 365 admin, about 20 minutes).
It covers the site, the committee group, the app registration (`Sites.Selected` on this site only,
`Mail.Send` limited to one mailbox) and the setup script that creates all 8 lists:

```bash
cd api && node scripts/provision-sharepoint.js --site https://<tenant>.sharepoint.com/sites/<site> --dry-run
```

The lists and their columns are defined once in `api/src/store/schema.js`; the tests check
that every column the server writes exists there.

**Checks on the committee's lists.** Lists the committee edits carry checks so a typo can't break
the site: prices, fees and goals can't be negative; session capacity is at least 1; a Title is
unique where the site expects one row (Program availability, Regions, Membership settings,
Membership fees; not Registration settings, which has one `CheckinVolunteer` row per volunteer).
The script makes Titles unique. Microsoft Graph can neither set nor read checks, so the script
lists each one as "Check by hand": column checks go in the column's settings › **Column
Validation**, row checks (dates in order, prices going up) in **List settings › Validation
settings**. Formulas use the column names SharePoint shows, such as `[Early-bird price]`. Changing
columns needs the app raised to `fullcontrol` on the site for the run (see sharepoint-admin.md).

## 4. Azure app settings

Static Web App → Settings → Environment variables (Production). On the Free plan, secrets are
stored here (encrypted); the Graph client secret is also kept in Key Vault `naacus-kv` as
`GraphClientSecret`: when renewing it (it expires after 2 years), update both.

| Setting | Example | Notes |
|---|---|---|
| `REGISTRATION_ENABLED` | `true` | Server switch. The site's buttons also need `ShowRegisterButton` = Yes in Registration settings (docs/website-content.md). |
| `STRIPE_SECRET_KEY` | `sk_test_…` | Secret |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` | Secret |
| `STRIPE_DONATION_LINKS` | `plink_…,plink_…` | Not secret. The Donate page's 4 Stripe payment links: only payments through them are recorded in the Donations list. Leave unset until the Donations list exists (gifts are then ignored, and Stripe still gets 200). |
| `GRAPH_TENANT_ID` | | Entra tenant ID (set) |
| `GRAPH_CLIENT_ID` | | App registration's client ID (set) |
| `GRAPH_CLIENT_SECRET` | | Secret (set) |
| `SHAREPOINT_SITE_ID` | | Set |
| `SHAREPOINT_SETTINGS_LIST_ID`, `SHAREPOINT_TICKET_PRICES_LIST_ID`, `SHAREPOINT_SESSIONS_LIST_ID`, `SHAREPOINT_ITEMS_LIST_ID`, `SHAREPOINT_ORDERS_LIST_ID`, `SHAREPOINT_ATTENDEES_LIST_ID`, `SHAREPOINT_SESSION_CHOICES_LIST_ID`, `SHAREPOINT_ITEM_ORDERS_LIST_ID` | | All set, as printed by the setup script |
| `REGISTRATION_MAIL_FROM` | `conference@naacus.org` | Set |
| `REGISTRATION_REPLY_TO` | `info@naacus.org` | Default `info@naacus.org` |

Until every required setting is present, the form shows "Online registration opens soon"
and the server takes no orders.

## 5. Test run (test mode)

1. Open `/2027/register` from a direct link: it works while `ShowRegisterButton` is still No.
2. Register a family. On Stripe's page, pay with card `4242 4242 4242 4242`, any future
   date, any CVC.
3. Check the confirmation page, the email, the Orders and Attendees lists (status `paid`),
   Session choices (`confirmed`, or `waiting` for a full session), Item orders (`paid`), and
   the payment in Stripe.
4. Also try: cancelling on Stripe's page (banner, nothing charged), a refund from Stripe
   (status `refunded`), and an unknown promo code.

## 6. Check-in at the conference

Each paid registration gets a **check-in code** (QR) in its confirmation email and on the
confirmation page. The code holds only a link to the **check-in desk**,
`https://www.naacus.org/2027/checkin?r=<registration number>`.

**Who can use the desk.** Volunteers sign in with a Microsoft account (work or personal), through
the website's built-in Microsoft sign-in. The committee lists them in **Registration settings**,
one row per volunteer: Title `CheckinVolunteer`, Value the email they sign in with (Notes: their
name). Anyone else who signs in, or scans a code, sees nothing. Changes apply within a minute.

**What the desk does.**
- On a phone, a scanned code opens that registration: switch on each person who is here and
  "Items given"; allergy and accessibility notes show underneath. "No code? Search instead"
  finds a registration by name or number.
- `/2027/checkin` without a number shows all arrivals: counters, the tabs Check-in desk, Not
  arrived yet, Arrived, Items not given, and the same switches. It refreshes every 30 seconds.
- Each switch saves at once and records the time and the volunteer.

**SharePoint.** Arrivals are stored on the Attendees list: `CheckedIn`, `CheckedInAt`,
`CheckedInBy` (written by the desk) and `ItemsToHandOut` (written by the site when a
registration is paid). Items are handed out line by line on the **Item orders** list:
`PickedUp` and `PickedUpAt` on each line. The first person's `ItemsGiven`, `ItemsGivenAt` and
`ItemsGivenBy` follow the lines (ticked once every line is handed out), so the Attendees views
(Check-in desk, Not arrived yet, Arrived, Items not given) keep working as a backup; for which
item and size is still owed, filter Item orders on PickedUp = No.
`node scripts/provision-sharepoint.js` adds missing columns (it needs `fullcontrol` while it runs).

**Optional app setting** `REGISTRATION_CHECKIN_URL`: another address for the QR code, with
`{number}` where the registration number goes. Leave it empty to use the desk.

If a column is missing, payments still go through; the desk reports that it can't save.

## Local development

`npm start` runs the real server code (`src/setupProxy.js`) against an in-memory copy of the
SharePoint lists with sample prices, sessions and items, and no payment. Promo code `TEST27` works. To see the notices,
start with `REGISTRATION_MOCK_STATE=not_open` (or `closed`, `sold_out`). Server tests:
`cd api && npm test`.
