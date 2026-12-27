# Newsletter: the Power Automate flows

Two cloud flows send everything the website doesn't send itself. They use **standard connectors
only** (SharePoint, Office 365 Outlook, Schedule, Data operations, Control), so the Microsoft 365
licence covers them and no Premium licence is needed.

| Flow | Starts | Sends to |
|---|---|---|
| **Newsletter · Weekly** | Mondays, 8:00 Eastern | Weekly readers, *only if there is news from the last 7 days* |
| **Newsletter · Mailings** | a committee member sets a row of *Newsletter mailings* to **Send** | the row's Audience (below) |

The website sends the confirmation, "manage your subscription" and conference welcome emails itself
(api/src/newsletter). Nobody ever writes or sends an email by hand to subscribe or unsubscribe.

## Before you start

- The 3 lists exist on the **NAACUS 2027** SharePoint site: *Newsletter subscribers*, *Newsletter news*,
  *Newsletter mailings* (`node api/scripts/provision-sharepoint.js --site … --newsletter`).
- The shared mailbox **newsletter@naacus.org** exists and you (the flow owner) have *Send As* and *Full
  access* on it (docs/newsletter/README.md, step 2).
- Sign in to <https://make.powerautomate.com> as that same account. Each flow uses two connections,
  made the first time you add an action: **SharePoint** and **Office 365 Outlook**.

Names below matter: expressions refer to actions by name (spaces become `_`). Rename each action
exactly as written (… menu › Rename) right after you add it.

## The pieces every flow shares

**Template** (*Data operation › Compose*): paste the whole of `docs/newsletter/email-template.html`.
It is the same NAACUS look as every email the website sends: the official NAACUS logo
(`https://www.naacus.org/images/naacus-logo.jpg`), the colour band, and a footer with
info@naacus.org and the address the email was sent to. The file is generated from
`api/src/emailBrand.js` (`node api/scripts/build-email-template.js`); a test fails if it drifts.

Inside the loop over subscribers (named **For each subscriber**), add these *Compose* actions in
this order. `S` stands for `items('For_each_subscriber')`: type the full form in the expression box.

| Action name | Expression |
|---|---|
| **Lang** | `coalesce(items('For_each_subscriber')?['Language']?['Value'], 'en')` |
| **Manage link** | `concat('https://www.naacus.org/newsletter/manage?token=', items('For_each_subscriber')?['Token'], '&lang=', outputs('Lang'))` |
| **Greeting** | `concat(if(equals(outputs('Lang'),'fr'),'Bonjour','Hello'), if(empty(items('For_each_subscriber')?['FirstName']),'',concat(' ',items('For_each_subscriber')?['FirstName'])), ',')` |

Then **Send an email from a shared mailbox (V2)** (Office 365 Outlook), named **Send**:

- Original Mailbox Address: `newsletter@naacus.org`
- To: expression `items('For_each_subscriber')?['Title']`
- Subject / Body: given per flow below (Body is an expression: click in the box, then *fx*)
- Show advanced options › Reply To: `info@naacus.org`

Then **Delay** (Schedule), named **Pause**: 2 seconds. Exchange accepts about 30 messages a minute
from one mailbox; the pause keeps the flow under it.

On **For each subscriber**: … › Settings › Concurrency control **Off** (one at a time).
On each **Get items** of subscribers: … › Settings › Pagination **On**, Threshold `5000`, and
*Top Count* `5000` in the action.

## Flow 1 · Newsletter · Weekly

1. **Recurrence** (Schedule): Interval `1`, Frequency `Week`, Time zone *(UTC-05:00) Eastern Time*,
   On these days `Monday`, At these hours `8`, At these minutes `0`.
2. **Get items** (SharePoint), named **Get news**: Site *NAACUS 2027*, List *Newsletter news*.
   Filter Query (as an expression):
   `concat('Status eq ''Published'' and PublishedOn ge ''', addDays(utcNow(), -7), '''')`
   Order By `PublishedOn desc`, Top Count `20`.
3. **Condition**: expression `length(body('Get_news')?['value'])` *is equal to* `0`.
   In **If yes**: **Terminate**, Status *Succeeded*. (No news, no email.)
4. **Select** (Data operation), named **Rows EN**: From `body('Get_news')?['value']`. Switch the
   map to text mode and enter:
   ```
   concat('<tr><td style="padding:16px 0;border-top:1px solid #e9e2cf"><div style="font-family:Georgia,serif;font-size:18px;font-weight:bold;color:#041a47">', item()?['Title'], '</div><div style="color:#5b6078;font-size:15px">', coalesce(item()?['Summary'], ''), '</div>', if(empty(item()?['Link']), '', concat('<a href="', item()?['Link'], '" style="color:#0047b9;font-weight:bold;font-size:15px">Read more</a>')), '</td></tr>')
   ```
5. **Select**, named **Rows FR**: same, with `coalesce(item()?['TitleFr'], item()?['Title'])`,
   `coalesce(item()?['SummaryFr'], item()?['Summary'], '')` and `Lire la suite`.
6. **Compose** named **Content EN**:
   `concat('<p style="margin:0 0 8px">Here is what’s new this week.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0">', join(body('Rows_EN'), ''), '</table>')`
   and **Content FR**: same with `Voici les nouvelles de la semaine.` and `body('Rows_FR')`.
7. **Compose** named **Template** (see above).
8. **Get items** named **Get readers**: List *Newsletter subscribers*,
   Filter Query `Status eq 'Active' and Frequency eq 'Weekly'` (pagination on, see above).
9. **Apply to each** named **For each subscriber**, over `body('Get_readers')?['value']`, with
   *Lang*, *Manage link*, *Greeting* (above), then:
   - **Compose** named **Footer**:
     ```
     if(equals(outputs('Lang'),'fr'),
       concat('Vous recevez ce message chaque semaine à ', items('For_each_subscriber')?['Title'], '.<br><a href="', outputs('Manage_link'), '" style="color:#0047b9">Changer la fréquence</a> · <a href="', outputs('Manage_link'), '" style="color:#0047b9">Se désabonner</a>'),
       concat('You get this email every week as ', items('For_each_subscriber')?['Title'], '.<br><a href="', outputs('Manage_link'), '" style="color:#0047b9">Change how often</a> · <a href="', outputs('Manage_link'), '" style="color:#0047b9">Unsubscribe</a>'))
     ```
   - **Send**: Subject
     `if(equals(outputs('Lang'),'fr'), concat('Cette semaine à la NAACUS · ', formatDateTime(utcNow(), 'd MMMM', 'fr-FR')), concat('This week at NAACUS · ', formatDateTime(utcNow(), 'MMMM d')))`
     Body:
     ```
     replace(replace(replace(replace(replace(replace(outputs('Template'),
       '{{LANG}}', outputs('Lang')),
       '{{TITLE}}', if(equals(outputs('Lang'),'fr'), 'Bulletin de la semaine', 'This week')),
       '{{GREETING}}', outputs('Greeting')),
       '{{CONTENT}}', if(equals(outputs('Lang'),'fr'), outputs('Content_FR'), outputs('Content_EN'))),
       '{{FOOTER}}', outputs('Footer')),
       '{{SENTTO}}', concat(if(equals(outputs('Lang'),'fr'), 'Ce message a été envoyé à ', 'This email was sent to '), items('For_each_subscriber')?['Title'], '.'))
     ```
   - **Pause** (2 seconds).

## Flow 2 · Newsletter · Mailings

The committee writes a row in **Newsletter mailings** (Subject, Body (English), optional French,
Audience) and, when it is ready, sets **Status** to **Send**.

1. Trigger **When an item is created or modified** (SharePoint): Site *NAACUS 2027*, List
   *Newsletter mailings*. … › Settings › Trigger conditions, add:
   `@equals(triggerOutputs()?['body/Status/Value'], 'Send')`
2. **Update item** named **Mark sending**: Id = *ID* from the trigger, Title = *Title* from the
   trigger, Status = `Sending`. (Status is no longer *Send*, so the flow does not start again.)
3. **Compose** named **Audience filter**:
   ```
   if(equals(triggerOutputs()?['body/Audience/Value'], 'Newsletter issue'), 'Status eq ''Active'' and Frequency ne ''None''',
   if(equals(triggerOutputs()?['body/Audience/Value'], 'Special announcement'), 'Status eq ''Active'' and Announcements eq 1',
   if(equals(triggerOutputs()?['body/Audience/Value'], 'Conference 2027'), '(Conference2027 eq 1 and Status ne ''Unsubscribed'') or (Announcements eq 1 and Status eq ''Active'')',
   'Status eq ''Active'' or (Conference2027 eq 1 and Status ne ''Unsubscribed'')')))
   ```
4. **Compose** named **Template** (see above).
5. **Get items** named **Get readers**: List *Newsletter subscribers*, Filter Query =
   `outputs('Audience_filter')` (pagination on).
6. **For each subscriber** over `body('Get_readers')?['value']`, with *Lang*, *Manage link*,
   *Greeting*, then:
   - **Compose** named **Footer**: as in Flow 1, with *You get this email because you subscribed to
     NAACUS news.* / *Vous recevez ce message car vous êtes abonné aux nouvelles de la NAACUS.*
     in place of the "every week" sentence.
   - **Send**: Subject
     `if(and(equals(outputs('Lang'),'fr'), not(empty(triggerOutputs()?['body/SubjectFr']))), triggerOutputs()?['body/SubjectFr'], triggerOutputs()?['body/Title'])`
     Body: the Flow 1 expression, with `'{{TITLE}}', if(equals(outputs('Lang'),'fr'), 'Bulletin', 'Newsletter')` and
     `'{{CONTENT}}', if(and(equals(outputs('Lang'),'fr'), not(empty(triggerOutputs()?['body/BodyFr']))), triggerOutputs()?['body/BodyFr'], triggerOutputs()?['body/BodyEn'])`.
   - **Pause** (2 seconds).
7. **Update item** named **Mark sent**: Id, Title from the trigger; Status `Sent`;
   SentAt `utcNow()`; SentCount `length(body('Get_readers')?['value'])`.
8. **Update item** named **Mark failed**: Status `Failed`. … › Configure run after: only *has
   failed* and *has timed out* of **For each subscriber**.

### Who gets what

| Audience | Who |
|---|---|
| Newsletter issue | Active, with Weekly or Monthly |
| Special announcement | Active, with Special announcements ticked |
| Conference 2027 | Everyone who asked for conference updates (no confirmation needed), plus Active readers with Special announcements |
| Everyone | All Active subscribers, plus conference-only subscribers |

Unsubscribed rows never get anything. Pending rows (newsletter not confirmed yet) get only
Conference 2027 mailings, and only if they asked for conference updates.

## Test before the first real send

1. In *Newsletter subscribers*, check that your own address is there and Active (sign up on the
   website and confirm).
2. In Flow 2, temporarily set Get readers' filter to `Title eq 'your.address@…'`, write a mailing
   row with Audience *Everyone*, set Status to *Send*, and check the email (English and French).
3. Put the filter back to `outputs('Audience_filter')`.

## Limits to keep in mind

- Exchange: about 30 messages a minute and 10,000 recipients a day per mailbox. The 2-second pause
  means 500 subscribers take about 20 minutes.
- Power Automate (Microsoft 365 licence): about 6,000 actions a day per user. Each email costs about
  6 actions, so roughly 1,000 emails a day across both flows.
- Past about 1,500 subscribers, keep SharePoint and the website as they are and move the sending to
  Azure Communication Services Email (docs/newsletter/README.md, "Growing").
