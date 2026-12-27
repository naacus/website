# Membership and volunteers: committee guide

Everything lives in five lists on the NAACUS 2027 SharePoint site. Only the site's Members
group can open them: they hold personal details.

| List | Who edits | What it is for |
|---|---|---|
| **Membership settings** | Committee | How dues work (below). Change **Value** only. |
| **Membership fees** | Committee | One row per membership type: **Registration fee**, **Annual dues**. |
| **Members** | Website (committee: Status, Notes) | One row per member or group. |
| **Membership payments** | Website only | One row per payment, for finance. Never edit. |
| **Volunteer applications** | Website (committee: Status, Assigned to, Notes) | One row per application. |

## Prices: Membership fees

- **Registration fee** is paid once, when someone joins.
- **Annual dues**: leave empty for a type that pays no dues (the starting rows have no dues for groups).
- Only rows with Status **Published** show on the website. Set a row to Draft to stop offering that type.
- A new price applies to the next person who joins or renews. Payments already made don't change.

## How dues work: Membership settings

| Setting | Values | What it does |
|---|---|---|
| DuesPeriod | `12 months` or `Calendar year` | 12 months: dues last one year from the payment day. Calendar year: dues cover January to December for everyone; paid in the last *ReminderDaysBefore* days of a year, they also cover the next year. |
| FirstYearDues | `Paid at joining` or `Included in registration fee` | Paid at joining: new members pay the fee plus the first year of dues. Included: the first year is free and dues start the year after. |
| ReminderDaysBefore | a number, for example `30` | When the reminder email goes out. A second reminder goes on the last day. |

A mistyped value is ignored and the default (shown above first) is used.

## Members

| Status | Meaning |
|---|---|
| Awaiting payment | Filled in the form but didn't finish paying. The website reuses the row if they try again. |
| Active | Paid, dues not due soon (groups without dues stay Active). |
| Dues due | Dues end within *ReminderDaysBefore* days. The member got a reminder with a payment link. |
| Lapsed | Dues ended. The member can still renew from "Pay your annual dues" on naacus.org. |
| Cancelled | Set by the committee. The website no longer changes it or sends reminders. |

- **Dues paid through** is the last day covered. The website moves it forward after each payment.
- Rows marked **Test** were made while Stripe was in test mode: delete them before going live.
- Don't delete rows: set Status to Cancelled instead.
- Refunds are made in Stripe. Then set the member's Status by hand.

## Volunteer applications

1. A new application arrives with Status **New** and the applicant gets a "we received it" email.
2. Set **Assigned to** and **Contacted** when someone reaches out.
3. Set **Accepted**: within the hour the applicant gets the welcome email, and **Welcome sent on** is filled in.
4. **Not now** sends nothing.

## Emails

All emails come from the website's mailbox, in the person's language (English or French),
with replies going to info@naacus.org:

- Welcome to NAACUS, with the PDF receipt
- Thank you for renewing, with the PDF receipt
- Your link to pay your dues (asked for on the website; works 24 hours)
- Dues reminder (before and on the last day; its button works 45 days)
- We received your volunteer application
- Welcome to the volunteer team (when Status becomes Accepted)
