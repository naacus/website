'use strict';

// The 8 SharePoint lists behind registration, on the NAACUS 2027 site. One definition used by
// the setup script (scripts/provision-sharepoint.js) and checked against the server's column
// maps by the tests, so the lists and the code never drift apart.
//
// Column types: text, note (several lines), number, currency (US dollars), boolean, date,
// datetime, choice, choices (several values), image (a picture: Graph can't create it, so the
// setup script asks for it to be added by hand). "Title" is SharePoint's built-in first column;
// `title` says what it holds in each list.

const ORDER_STATUS = ['pending', 'paid', 'expired', 'cancelled', 'refunded'];
const PUBLISH_STATUS = ['Draft', 'Published', 'Cancelled'];
const TICKET_TYPES = ['adult', 'senior', 'young_adult', 'youth', 'child', 'infant', 'clergy'];

const t = (name, extra = {}) => ({ name, type: 'text', ...extra });
const n = (name, extra = {}) => ({ name, type: 'number', ...extra });

const LISTS = [
  // ---- filled in by the committee ----
  {
    key: 'settings',
    displayName: 'Registration settings',
    description: 'Dates and capacity for NAACUS 2027 registration. One row per setting; change Value only.',
    title: 'Setting name (do not change)',
    editedBy: 'committee',
    columns: [
      t('Value'),
      { name: 'Notes', type: 'note' },
    ],
    seed: [
      { Title: 'RegistrationOpensOn', Notes: 'First day to register online (YYYY-MM-DD). Before it the site shows “Online registration opens soon”.' },
      { Title: 'EarlyBirdEndsOn', Notes: 'Last day of early-bird prices (YYYY-MM-DD). Empty = no early-bird period.' },
      { Title: 'RegularPriceEndsOn', Notes: 'Last day of regular prices (YYYY-MM-DD). After it, late prices. Empty = no late period.' },
      { Title: 'RegistrationClosesOn', Notes: 'Last day to register online (YYYY-MM-DD).' },
      { Title: 'ItemPreorderEndsOn', Notes: 'Last day to pre-order conference items (YYYY-MM-DD). Empty = items sold until registration closes. An item’s own SalesEnd can stop it earlier.' },
      { Title: 'TotalCapacity', Notes: 'Optional. Total people. When reached, “Registration is full”.' },
      { Title: 'DayPassDays', Notes: 'Optional. Days sold as day passes, comma-separated (2027-07-30,2027-07-31). Empty = full conference only.' },
      { Title: 'TermsVersion', Value: '2027-1', Notes: 'Saved with each order when the payer accepts the terms.' },
    ],
  },
  {
    key: 'ticketPrices',
    displayName: 'Ticket prices',
    description: 'One row per ticket type. Prices in US dollars; leave a price empty to not sell that ticket in that period.',
    title: 'Ticket name in English',
    editedBy: 'committee',
    columns: [
      { name: 'TicketType', type: 'choice', choices: TICKET_TYPES, required: true, indexed: true },
      t('TitleFr'),
      t('WhoEn'),
      t('WhoFr'),
      { name: 'EarlyBirdPrice', type: 'currency' },
      { name: 'RegularPrice', type: 'currency' },
      { name: 'LatePrice', type: 'currency' },
      { name: 'DayPassPrice', type: 'currency' },
      { name: 'CountsAsAdult', type: 'boolean' },
      n('SortOrder'),
      { name: 'Status', type: 'choice', choices: PUBLISH_STATUS, default: 'Draft' },
    ],
    seed: [
      { Title: 'Adult', TicketType: 'adult', TitleFr: 'Adulte', WhoEn: '18 to 64', WhoFr: '18 à 64 ans', CountsAsAdult: true, SortOrder: 1, Status: 'Draft' },
      { Title: 'Senior', TicketType: 'senior', TitleFr: 'Aîné', WhoEn: '65 and over', WhoFr: '65 ans et plus', CountsAsAdult: true, SortOrder: 2, Status: 'Draft' },
      { Title: 'Young adult', TicketType: 'young_adult', TitleFr: 'Jeune adulte', WhoEn: '18 to 30', WhoFr: '18 à 30 ans', CountsAsAdult: true, SortOrder: 3, Status: 'Draft' },
      { Title: 'Youth', TicketType: 'youth', TitleFr: 'Jeune', WhoEn: '13 to 17', WhoFr: '13 à 17 ans', CountsAsAdult: false, SortOrder: 4, Status: 'Draft' },
      { Title: 'Child', TicketType: 'child', TitleFr: 'Enfant', WhoEn: '5 to 12', WhoFr: '5 à 12 ans', CountsAsAdult: false, SortOrder: 5, Status: 'Draft' },
      { Title: 'Infant', TicketType: 'infant', TitleFr: 'Bébé', WhoEn: 'Under 5', WhoFr: 'Moins de 5 ans', CountsAsAdult: false, SortOrder: 6, Status: 'Draft', EarlyBirdPrice: 0, RegularPrice: 0, LatePrice: 0, DayPassPrice: 0 },
      { Title: 'Religious and seminarians', TicketType: 'clergy', TitleFr: 'Religieux et séminaristes', WhoEn: 'Deacons, sisters, brothers, seminarians', WhoFr: 'Diacres, religieuses, religieux, séminaristes', CountsAsAdult: true, SortOrder: 7, Status: 'Draft' },
    ],
  },
  {
    key: 'sessions',
    displayName: 'Sessions',
    description: 'The conference schedule. One row per session. Sessions with the same day and start time become “choose one”.',
    title: 'Session title in English',
    editedBy: 'committee',
    columns: [
      t('TitleFr'),
      { name: 'Day', type: 'date', required: true, indexed: true },
      t('StartTime', { description: '24-hour time, for example 07:30 or 14:00' }),
      t('EndTime', { description: '24-hour time, for example 08:00 or 15:15' }),
      t('Speaker'),
      t('Room'),
      { name: 'OpenTo', type: 'choices', choices: ['Everyone', 'Adults', 'Youth', 'Children'], default: 'Everyone' },
      { name: 'SignUp', type: 'boolean', description: 'No for Masses, prayer, keynotes and meals (shown as “Everyone · no sign-up”).' },
      n('Capacity', { description: 'Empty = no limit' }),
      { name: 'WaitingList', type: 'boolean' },
      { name: 'DescriptionEn', type: 'note' },
      { name: 'DescriptionFr', type: 'note' },
      { name: 'Status', type: 'choice', choices: PUBLISH_STATUS, default: 'Draft', indexed: true },
    ],
  },
  {
    key: 'items',
    displayName: 'Conference items',
    description: 'Items pre-ordered with registration and picked up at check-in. Made in the quantities ordered: no stock or per-order limit. Prices in US dollars.',
    title: 'Item name in English',
    editedBy: 'committee',
    columns: [
      t('TitleFr'),
      { name: 'DescriptionEn', type: 'note' },
      { name: 'DescriptionFr', type: 'note' },
      { name: 'Price', type: 'currency', required: true },
      t('Options', { description: 'Sizes or options, comma-separated (S,M,L,XL). Empty = no options.' }),
      { name: 'SalesEnd', type: 'date', description: 'Optional. Last day to pre-order this item, if earlier than ItemPreorderEndsOn in Registration settings.' },
      n('SortOrder'),
      { name: 'Photo', type: 'image', description: 'Shown on the registration form and attached to the confirmation email. JPG or PNG.' },
      { name: 'Status', type: 'choice', choices: PUBLISH_STATUS, default: 'Draft' },
    ],
  },

  // ---- filled in by the site ----
  {
    key: 'orders',
    displayName: 'Orders',
    description: 'One row per registration, written by naacus.org. Do not edit Status or the amounts by hand.',
    title: 'Registration number',
    editedBy: 'site',
    titleIndexed: true,
    columns: [
      { name: 'Status', type: 'choice', choices: ORDER_STATUS, indexed: true },
      { name: 'CreatedAt', type: 'datetime' },
      { name: 'PaidAt', type: 'datetime' },
      t('PayerFirstName'), t('PayerLastName'), t('PayerEmail'), t('PayerPhone'),
      t('Country'), t('Region'), t('City'), t('Chapter'), t('GroupName'), t('Language'),
      { name: 'PayerAttending', type: 'boolean' },
      t('EmergencyName'), t('EmergencyPhone'), t('PhotoConsent'),
      t('TermsVersion'), { name: 'TermsAcceptedAt', type: 'datetime' },
      t('Pass'), t('Days'), n('TicketCount'),
      { name: 'TicketsJson', type: 'note' },
      { name: 'ItemsJson', type: 'note' },
      t('Currency'), n('TotalCents'), n('AmountPaidCents'), n('RefundedCents'),
      t('PromoCode'), t('StripeSessionId'),
      t('StripePaymentIntentId', { indexed: true }),
      { name: 'ConfirmationSentAt', type: 'datetime' },
      // Accounting, written by the site once paid (and after a refund). Views: "Money in".
      { name: 'TicketsTotal', displayName: 'Registration fees', type: 'currency', description: 'Tickets at list price, before any promo code.' },
      { name: 'ItemsTotal', displayName: 'Items', type: 'currency', description: 'Conference items at list price.' },
      { name: 'DiscountTotal', displayName: 'Discounts', type: 'currency', description: 'Promo codes: list price minus what Stripe charged.' },
      { name: 'AmountPaid', displayName: 'Amount paid', type: 'currency' },
      { name: 'Refunded', type: 'currency' },
      { name: 'PaidMonth', displayName: 'Month paid', type: 'text', description: 'YYYY-MM, Philadelphia time. Group by it for money in by month.' },
    ],
  },
  {
    key: 'attendees',
    displayName: 'Attendees',
    description: 'One row per person, written by naacus.org.',
    title: 'Full name',
    editedBy: 'site',
    columns: [
      t('OrderNumber', { indexed: true }),
      { name: 'OrderStatus', type: 'choice', choices: ORDER_STATUS, indexed: true },
      n('Position'),
      { name: 'AttendeeType', type: 'choice', choices: TICKET_TYPES },
      t('Pass'), t('Days'), t('FirstName'), t('LastName'), t('BadgeName'), t('Email'),
      t('Parish'), t('Diocese'),
      // Optional: an African country's people ("Congolese (DR Congo)"), "Other: …" or "Prefer not to say".
      { name: 'EthnicCommunity', displayName: 'Ethnic community', type: 'text' },
      t('Dietary'), t('DietaryNote'),
      { name: 'Accessibility', type: 'note' },
      // Check-in desk: the site writes the items on each registration's first person when it is
      // paid; volunteers tick Checked in and Items given.
      { name: 'ItemsToHandOut', displayName: 'Items to hand out', type: 'note' },
      { name: 'CheckedIn', displayName: 'Checked in', type: 'boolean' },
      { name: 'ItemsGiven', displayName: 'Items given', type: 'boolean' },
      // Written by the check-in desk at www.naacus.org/2027/checkin: when, and which volunteer.
      { name: 'CheckedInAt', displayName: 'Checked in at', type: 'datetime' },
      { name: 'CheckedInBy', displayName: 'Checked in by', type: 'text' },
      { name: 'ItemsGivenAt', displayName: 'Items given at', type: 'datetime' },
      { name: 'ItemsGivenBy', displayName: 'Items given by', type: 'text' },
      // Accounting, written by the site once paid. View: "Fees by ticket".
      { name: 'TicketPrice', displayName: 'Ticket price', type: 'currency', description: 'What this ticket cost, at list price.' },
      { name: 'PricePeriod', displayName: 'Price period', type: 'choice', choices: ['Early-bird', 'Regular', 'Late'] },
    ],
  },
  {
    key: 'sessionChoices',
    displayName: 'Session choices',
    description: 'One row per person per session, written by naacus.org. Counts and room lists come from here.',
    title: 'Attendee full name',
    editedBy: 'site',
    columns: [
      t('OrderNumber', { indexed: true }),
      n('AttendeePosition'),
      n('SessionId', { indexed: true }),
      t('SessionTitle'),
      { name: 'Day', type: 'date' },
      t('StartTime'),
      t('Room'),
      { name: 'Status', type: 'choice', choices: ['held', 'confirmed', 'waiting', 'cancelled'], indexed: true },
    ],
  },
  {
    key: 'itemOrders',
    displayName: 'Item orders',
    description: 'One row per item bought, written by naacus.org. Tick PickedUp at check-in.',
    title: 'Item and option',
    editedBy: 'site',
    columns: [
      t('OrderNumber', { indexed: true }),
      t('PayerName'),
      n('ItemId', { indexed: true }),
      t('Option'),
      n('Quantity'),
      n('UnitPriceCents'),
      { name: 'Status', type: 'choice', choices: ['held', 'paid', 'refunded', 'cancelled'], indexed: true },
      { name: 'PickedUp', type: 'boolean' },
      { name: 'PickedUpAt', type: 'datetime', displayName: 'Picked up at', description: 'Written by the check-in desk.' },
      { name: 'PickedUpBy', type: 'text', displayName: 'Picked up by', description: 'The volunteer who handed it out (their sign-in).' },
      // Accounting, written by the site once paid. View: "Sales by item".
      { name: 'ItemName', displayName: 'Item', type: 'text' },
      { name: 'LineTotal', displayName: 'Line total', type: 'currency', description: 'Quantity × unit price.' },
    ],
  },
  {
    key: 'checkinLog',
    displayName: 'Check-in log',
    description: 'One row for every switch turned on or off at the check-in desk: who, what and when. Written by naacus.org; never changed afterwards.',
    title: 'What happened',
    editedBy: 'site',
    columns: [
      { name: 'At', type: 'datetime', indexed: true },
      t('By', { indexed: true }),
      { name: 'Action', type: 'choice', choices: ['checkedIn', 'checkInUndone', 'itemHandedOut', 'itemUndone', 'itemsGiven', 'itemsUndone'] },
      t('OrderNumber', { indexed: true }),
      t('Person'),
      t('Item'),
    ],
  },
];

/** Microsoft Graph columnDefinition for one column of the schema (null: add it by hand). */
function graphColumn(col) {
  const base = {
    name: col.name,
    displayName: col.displayName || col.name,
    ...(col.description ? { description: col.description } : {}),
    ...(col.required ? { required: true } : {}),
    ...(col.indexed ? { indexed: true } : {}),
    // SharePoint refuses a second row with the same value (the column must be indexed).
    ...(col.unique ? { indexed: true, enforceUniqueValues: true } : {}),
  };
  switch (col.type) {
    case 'text': return { ...base, text: { maxLength: 255 } };
    case 'note': return { ...base, text: { allowMultipleLines: true, linesForEditing: 6 } };
    case 'richnote': return { ...base, text: { allowMultipleLines: true, linesForEditing: 12, textType: 'richText' } };
    case 'number': return { ...base, number: { decimalPlaces: 'none' } };
    case 'currency': return { ...base, currency: { locale: 'en-us' } };
    case 'boolean': return { ...base, boolean: {} };
    case 'date': return { ...base, dateTime: { format: 'dateOnly', displayAs: 'standard' } };
    case 'datetime': return { ...base, dateTime: { format: 'dateTime', displayAs: 'standard' } };
    case 'choice':
    case 'choices':
      return {
        ...base,
        choice: { choices: col.choices, displayAs: col.type === 'choices' ? 'checkBoxes' : 'dropDownMenu', allowTextEntry: false },
        ...(col.default ? { defaultValue: { value: col.default } } : {}),
      };
    case 'image': return null;
    default:
      throw new Error(`unknown column type ${col.type} for ${col.name}`);
  }
}

const listByKey = (key) => LISTS.find((list) => list.key === key);

module.exports = { LISTS, graphColumn, listByKey, ORDER_STATUS, PUBLISH_STATUS, TICKET_TYPES };
