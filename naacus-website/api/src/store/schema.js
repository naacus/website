'use strict';

// The SharePoint lists behind registration and the conference page's content, on the NAACUS 2027 site. One definition used by
// the setup script (scripts/provision-sharepoint.js) and checked against the server's column
// maps by the tests, so the lists and the code never drift apart.
//
// Column types: text, note (several lines), number, currency (US dollars), boolean, date,
// datetime, choice, choices (several values), image (a picture: Graph can't create it, so the
// setup script asks for it to be added by hand). "Title" is SharePoint's built-in first column;
// `title` says what it holds in each list.

const ORDER_STATUS = ['pending', 'paid', 'expired', 'cancelled', 'refunded'];
const PUBLISH_STATUS = ['Draft', 'Published', 'Cancelled'];
const WEBSITE_STATUS = ['Draft', 'Published'];
const TICKET_TYPES = ['adult', 'senior', 'young_adult', 'youth', 'child', 'infant', 'clergy'];

const t = (name, extra = {}) => ({ name, type: 'text', ...extra });

// A check is { formula, message }. Formulas name columns by the name SharePoint shows (displayName).
// Graph can't set checks, so the setup script lists any missing one to add by hand.

/** Column checks used by the committee's lists: blank is always allowed. */
const notNegative = (display, message) => ({ formula: `=OR(ISBLANK([${display}]),[${display}]>=0)`, message });

const PRICE_MESSAGE = "A price can't be negative.";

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
      // Longer texts (Value stops at 255 characters), one per language: used by message rows such as PhotoNotice.
      { name: 'MessageEn', displayName: 'Message (English)', type: 'note' },
      { name: 'MessageFr', displayName: 'Message (French)', type: 'note' },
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
      { Title: 'ShowRegisterButton', Value: 'No', Notes: 'Yes or No. Yes = “Register now” on naacus.org (conference page, home page, banner), between the open and close dates. No = “Save the date” and “Get updates”. Keep No while registration is in Stripe test mode.' },
      { Title: 'PhotoNotice', Notes: 'The “Photos and video” notice: on the registration review, just above Pay, and on the Privacy page (section 3.3). Fill in Message (English) and Message (French): both, or the website keeps its own text. An email address in the text becomes a link. The terms checkbox under it stays the same.' },
    ],
  },
  {
    key: 'ticketPrices',
    rowCheck: {
      // Each pair is compared when both are filled in (early-bird with late too, if regular is empty).
      formula: '=AND(OR(ISBLANK([Early-bird price]),ISBLANK([Regular price]),[Early-bird price]<=[Regular price]),OR(ISBLANK([Regular price]),ISBLANK([Late price]),[Regular price]<=[Late price]),OR(ISBLANK([Early-bird price]),ISBLANK([Late price]),[Early-bird price]<=[Late price]))',
      message: 'Prices must go up: early-bird, then regular, then late.',
    },
    displayName: 'Ticket prices',
    description: 'One row per ticket type. Prices in US dollars; leave a price empty to not sell that ticket in that period.',
    title: 'Ticket name in English',
    editedBy: 'committee',
    columns: [
      { name: 'TicketType', type: 'choice', choices: TICKET_TYPES, required: true, indexed: true },
      t('TitleFr'),
      t('WhoEn'),
      t('WhoFr'),
      { name: 'EarlyBirdPrice', displayName: 'Early-bird price', type: 'currency', check: notNegative('Early-bird price', PRICE_MESSAGE) },
      { name: 'RegularPrice', displayName: 'Regular price', type: 'currency', check: notNegative('Regular price', PRICE_MESSAGE) },
      { name: 'LatePrice', displayName: 'Late price', type: 'currency', check: notNegative('Late price', PRICE_MESSAGE) },
      { name: 'DayPassPrice', displayName: 'Day pass price', type: 'currency', check: notNegative('Day pass price', PRICE_MESSAGE) },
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
    rowCheck: { formula: '=OR(ISBLANK([Ends]),[Ends]>[Starts])', message: 'The end must be after the start.' },
    displayName: 'Sessions',
    description: 'The conference schedule. One row per session. Sessions with the same day and start time become “choose one”.',
    title: 'Session title in English',
    editedBy: 'committee',
    columns: [
      t('TitleFr'),
      // Date-and-time columns: SharePoint keeps them in UTC; the committee types them in the site's
      // time zone (Eastern, Philadelphia), and the website shows them in each visitor's own.
      { name: 'Starts', type: 'datetime', required: true, indexed: true, description: 'Day and start time, in Philadelphia (Eastern) time.' },
      { name: 'Ends', type: 'datetime', description: 'End time, in Philadelphia (Eastern) time.' },
      t('Speaker'),
      t('Room'),
      { name: 'OpenTo', type: 'choices', choices: ['Everyone', 'Adults', 'Youth', 'Children'], default: 'Everyone' },
      { name: 'SignUp', type: 'boolean', description: 'No for Masses, prayer, keynotes and meals (shown as “Everyone · no sign-up”).' },
      n('Capacity', { description: 'Empty = no limit', check: { formula: '=OR(ISBLANK([Capacity]),[Capacity]>=1)', message: 'Capacity must be at least 1, or left empty.' } }),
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
      { name: 'Price', type: 'currency', required: true, check: notNegative('Price', PRICE_MESSAGE) },
      t('Options', { description: 'Sizes or options, comma-separated (S,M,L,XL). Empty = no options.' }),
      { name: 'SalesEnd', type: 'date', description: 'Optional. Last day to pre-order this item, if earlier than ItemPreorderEndsOn in Registration settings.' },
      n('SortOrder'),
      { name: 'Photo', type: 'image', description: 'Shown on the registration form and attached to the confirmation email. JPG or PNG.' },
      { name: 'Status', type: 'choice', choices: PUBLISH_STATUS, default: 'Draft' },
    ],
  },

  // ---- what the conference page shows (www.naacus.org/2027), filled in by the committee ----
  // Read by the website when it is built, every night (scripts/fetch-website-content.js).
  {
    key: 'speakers',
    displayName: 'Speakers',
    description: 'Speakers and celebrants on the conference page. Only Published rows are shown, in Sort order. Both languages are required.',
    title: 'Name',
    editedBy: 'committee',
    columns: [
      { name: 'RoleEn', displayName: 'Role (English)', type: 'text', required: true },
      { name: 'RoleFr', displayName: 'Role (French)', type: 'text', required: true },
      { name: 'TitleEn', displayName: 'Title (English)', type: 'note', required: true },
      { name: 'TitleFr', displayName: 'Title (French)', type: 'note', required: true },
      { name: 'Photo', type: 'image', description: 'Square, at least 320 × 320 pixels. Without one the card shows an icon.' },
      n('SortOrder', { displayName: 'Sort order' }),
      { name: 'Status', type: 'choice', choices: WEBSITE_STATUS, default: 'Draft' },
    ],
    seed: [
      { Title: 'Bishop Jerome Feudjio', RoleEn: 'Opening Mass', RoleFr: 'Messe d’ouverture', TitleEn: 'Bishop of Saint Thomas, U.S. Virgin Islands, and episcopal liaison for African Catholics in the United States.', TitleFr: 'Évêque de Saint Thomas (îles Vierges américaines) et évêque référent pour les catholiques africains aux États-Unis.', SortOrder: 1, Status: 'Published' },
      { Title: 'Fr. Cornelius Ejiogu, S.S.J.', RoleEn: 'Keynote speaker', RoleFr: 'Conférencier principal', TitleEn: 'Pastor of Our Lady of Perpetual Help, Archdiocese of Washington, and consultant for African Catholics in the United States.', TitleFr: 'Curé d’Our Lady of Perpetual Help, archidiocèse de Washington, et consultant pour les catholiques africains aux États-Unis.', SortOrder: 2, Status: 'Published' },
      { Title: 'Bishop Efren V. Esmilla', RoleEn: 'Closing Mass', RoleFr: 'Messe de clôture', TitleEn: 'Auxiliary Bishop of Philadelphia, Archdiocese of Philadelphia.', TitleFr: 'Évêque auxiliaire de Philadelphie, archidiocèse de Philadelphie.', SortOrder: 3, Status: 'Published' },
    ],
  },
  {
    key: 'faq',
    displayName: 'Questions and answers',
    description: 'The questions and answers on the conference page, also read by Google. Only Published rows are shown, in Sort order. Both languages are required.',
    title: 'Question (English)',
    editedBy: 'committee',
    columns: [
      { name: 'QuestionFr', displayName: 'Question (French)', type: 'text', required: true },
      { name: 'AnswerEn', displayName: 'Answer (English)', type: 'note', required: true },
      { name: 'AnswerFr', displayName: 'Answer (French)', type: 'note', required: true },
      { name: 'AnswerOpenEn', displayName: 'Answer once registration opens (English)', type: 'note', description: 'Optional. Used when ShowRegisterButton is Yes.' },
      { name: 'AnswerOpenFr', displayName: 'Answer once registration opens (French)', type: 'note', description: 'Optional. Used when ShowRegisterButton is Yes.' },
      n('SortOrder', { displayName: 'Sort order' }),
      { name: 'Status', type: 'choice', choices: WEBSITE_STATUS, default: 'Draft' },
    ],
    // Today's eight questions, word for word.
    seed: [
      { Title: 'When and where is the conference?', QuestionFr: 'Quand et où a lieu la conférence ?', AnswerEn: 'Thursday, July 29 to Sunday, August 1, 2027, at Neumann University, 1 Neumann Drive, Aston, Pennsylvania 19014, in the Philadelphia area.', AnswerFr: 'Du jeudi 29 juillet au dimanche 1er août 2027, à Neumann University, 1 Neumann Drive, Aston (Pennsylvanie) 19014, dans la région de Philadelphie.', SortOrder: 1, Status: 'Published' },
      { Title: 'When does registration open, and how much does it cost?', QuestionFr: 'Quand les inscriptions ouvrent-elles, et combien cela coûte-t-il ?', AnswerEn: 'Registration opens soon. Prices are announced the day it opens. Select Get updates and we’ll email you that day.', AnswerFr: 'Les inscriptions ouvrent bientôt. Les tarifs seront annoncés le jour de l’ouverture. Choisissez « Recevoir les nouvelles » et nous vous écrirons ce jour-là.', AnswerOpenEn: 'Registration is open. Select Register now on this page; prices are shown on the registration form.', AnswerOpenFr: 'Les inscriptions sont ouvertes. Choisissez « S’inscrire » sur cette page ; les tarifs figurent sur le formulaire d’inscription.', SortOrder: 2, Status: 'Published' },
      { Title: 'Who can attend?', QuestionFr: 'Qui peut participer ?', AnswerEn: 'Everyone: adults, young adults, youth (13–17) with a parent or chaperone, children (5–12) with a parent or guardian, priests, religious and seminarians.', AnswerFr: 'Tout le monde : adultes, jeunes adultes, jeunes (13–17 ans) avec un parent ou un accompagnateur, enfants (5–12 ans) avec un parent ou un tuteur, prêtres, religieux et séminaristes.', SortOrder: 3, Status: 'Published' },
      { Title: 'Can I register my whole family together?', QuestionFr: 'Puis-je inscrire toute ma famille en une fois ?', AnswerEn: 'Yes. One registration covers the whole family, paid securely by card, with the confirmation by email straight away.', AnswerFr: 'Oui. Une seule inscription pour toute la famille, payée en toute sécurité par carte, avec la confirmation par e-mail tout de suite.', SortOrder: 4, Status: 'Published' },
      { Title: 'Where can I stay?', QuestionFr: 'Où loger ?', AnswerEn: 'In the Neumann University residence hall, at the Hampton Inn & Suites Chadds Ford, or at the Best Western Plus Concordville Hotel. All three are on the conference map, and room rates are shared when registration opens.', AnswerFr: 'À la résidence de Neumann University, au Hampton Inn & Suites Chadds Ford ou au Best Western Plus Concordville Hotel. Les trois figurent sur le plan de la conférence ; les tarifs des chambres seront communiqués à l’ouverture des inscriptions.', SortOrder: 5, Status: 'Published' },
      { Title: 'How do I get there?', QuestionFr: 'Comment venir ?', AnswerEn: 'Philadelphia International Airport (PHL) is the nearest airport. Parking details at Neumann University will be shared before the conference.', AnswerFr: 'L’aéroport le plus proche est l’aéroport international de Philadelphie (PHL). Les informations sur le stationnement à Neumann University seront communiquées avant la conférence.', SortOrder: 6, Status: 'Published' },
      { Title: 'What will I get if I sign up for updates?', QuestionFr: 'Que vais-je recevoir si je m’inscris aux nouvelles ?', AnswerEn: 'Conference news only: the day registration opens, the programme and travel information, until August 2027. Every email has an unsubscribe link.', AnswerFr: 'Uniquement les nouvelles de la conférence : le jour de l’ouverture des inscriptions, le programme et les informations de voyage, jusqu’en août 2027. Chaque e-mail contient un lien de désabonnement.', SortOrder: 7, Status: 'Published' },
      { Title: 'Who organizes the conference?', QuestionFr: 'Qui organise la conférence ?', AnswerEn: 'NAACUS, the National Association of African Catholics in the United States. Questions: info@naacus.org or the contact page, naacus.org/contact.', AnswerFr: 'La NAACUS, l’Association nationale des catholiques africains aux États-Unis. Questions : info@naacus.org ou la page de contact, naacus.org/contact.', SortOrder: 8, Status: 'Published' },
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
      // Written by the desk computer that prints badges (www.naacus.org/2027/checkin): when, and by whom.
      { name: 'BadgePrintedAt', displayName: 'Badge printed at', type: 'datetime' },
      { name: 'BadgePrintedBy', displayName: 'Badge printed by', type: 'text' },
      { name: 'BadgePrints', displayName: 'Badges printed', type: 'number' },
      // The last print's own ID ("current~last cancelled"): retries and "put back" name their print.
      { name: 'BadgePrintId', displayName: 'Badge print ID', type: 'text' },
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
      { name: 'Starts', type: 'datetime', description: 'When the session starts (stored in UTC).' },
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
      { name: 'Action', type: 'choice', choices: ['checkedIn', 'checkInUndone', 'itemHandedOut', 'itemUndone', 'itemsGiven', 'itemsUndone', 'badgePrinted', 'badgeReprinted', 'badgeCancelled', 'detailsCorrected'] },
      t('OrderNumber', { indexed: true }),
      t('Person'),
      t('Item'),
    ],
  },
];

/**
 * Microsoft Graph columnDefinition for one column of the schema (null: add it by hand).
 * A lookup column points at another list on the same site: `listIdOf(displayName)` gives its id
 * (without it, or if that list is missing, the column is left for later).
 */
function graphColumn(col, listIdOf = () => null) {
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
    case 'lookup': {
      const listId = listIdOf(col.list);
      return listId ? { ...base, lookup: { listId, columnName: 'Title', allowMultipleValues: !!col.multiple } } : null;
    }
    case 'image': return null;
    default:
      throw new Error(`unknown column type ${col.type} for ${col.name}`);
  }
}

const listByKey = (key) => LISTS.find((list) => list.key === key);

module.exports = { LISTS, graphColumn, notNegative, listByKey, ORDER_STATUS, PUBLISH_STATUS, TICKET_TYPES };
