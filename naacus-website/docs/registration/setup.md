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
| Conference items | Name, price, **Options** (sizes, `S,M,L,XL`), **Stock** or **StockByOption** (`S:60,M:90`), **Max per order**, **Sales end**. Status Published |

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
`STRIPE_SECRET_KEY`. A restricted key works too, with write access to Checkout Sessions
and read access to Prices and Promotion Codes.

## 3. SharePoint lists and the Entra app

Follow **[sharepoint-admin.md](sharepoint-admin.md)** (for the Microsoft 365 admin, about 20 minutes).
It covers the site, the committee group, the app registration (`Sites.Selected` on this site only,
`Mail.Send` limited to one mailbox) and the setup script that creates all 8 lists:

```bash
cd api && node scripts/provision-sharepoint.js --site https://<tenant>.sharepoint.com/sites/<site> --dry-run
```

The lists and their columns are defined once in `api/src/store/schema.js`; the tests check
that every column the server writes exists there.

## 4. Azure app settings

Static Web App → Settings → Environment variables (Production). On the Free plan, secrets are
stored here (encrypted); the Graph client secret is also kept in Key Vault `naacus-kv` as
`GraphClientSecret`: when renewing it (it expires after 2 years), update both.

| Setting | Example | Notes |
|---|---|---|
| `REGISTRATION_ENABLED` | `true` | Server switch. The site's buttons also need `showConvention2027Registration` in `src/config/featureFlags.js`. |
| `STRIPE_SECRET_KEY` | `sk_test_…` | Secret |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` | Secret |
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

1. Turn on `showConvention2027Registration`, deploy, and open `/2027/register`.
2. Register a family. On Stripe's page, pay with card `4242 4242 4242 4242`, any future
   date, any CVC.
3. Check the confirmation page, the email, the Orders and Attendees lists (status `paid`),
   Session choices (`confirmed`, or `waiting` for a full session), Item orders (`paid`), and
   the payment in Stripe.
4. Also try: cancelling on Stripe's page (banner, nothing charged), a refund from Stripe
   (status `refunded`), and an unknown promo code.

## 6. Check-in at the conference

Each paid registration gets a **check-in code** (QR) in its confirmation email and on the
confirmation page. The code holds only a link to the committee's check-in screen, filtered to
the registration number. That screen is inside the committee's private SharePoint site, so
anyone else who scans a code sees nothing.

1. **Attendees columns** (`node scripts/provision-sharepoint.js` adds them; it needs
   `fullcontrol` while it runs): `ItemsToHandOut` (written by the site on each registration's
   first person when it is paid), `CheckedIn` and `ItemsGiven` (ticked by volunteers).
2. **Attendees views**: `Check-in desk` (file `Checkin desk.aspx`: SharePoint drops the hyphen; paid, grouped by registration number, with Checked in,
   Items to hand out and Items given), `Not arrived yet`, `Arrived`, `Items not given`. The QR
   link opens `Check-in desk` with `?FilterField1=OrderNumber&FilterValue1=<number>`.
3. **Optional app setting** `REGISTRATION_CHECKIN_URL`: another check-in address, with
   `{number}` where the registration number goes. Without it the site uses
   `https://naacus.sharepoint.com/sites/NAACUS2027/Lists/Attendees/Checkin%20desk.aspx?FilterField1=OrderNumber&FilterValue1={number}`.

If the columns are not there yet, payments still go through: the site only logs that it could
not write the items to hand out.

## Local development

`npm start` runs the real server code (`src/setupProxy.js`) against an in-memory copy of the
SharePoint lists with sample prices, sessions and items, and no payment. Promo code `TEST27` works. To see the notices,
start with `REGISTRATION_MOCK_STATE=not_open` (or `closed`, `sold_out`). Server tests:
`cd api && npm test`.
