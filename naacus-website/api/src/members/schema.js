'use strict';

// The 5 SharePoint lists behind membership and volunteering, on the same site as registration.
// One definition, used by the setup script (scripts/provision-sharepoint.js --membership) and
// checked against the server's column maps by the tests. Rename nothing without the maps in store.js.

const MEMBER_STATUSES = ['Awaiting payment', 'Active', 'Dues due', 'Lapsed', 'Cancelled'];
const VOLUNTEER_STATUSES = ['New', 'Contacted', 'Accepted', 'Not now'];
const MEMBERSHIP_TYPES = ['Individual', 'Group 2 to 100', 'Group more than 100'];
const PAYMENT_KINDS = ['Registration and first dues', 'Registration', 'Annual dues'];
const LANGUAGES = ['en', 'fr'];
const REGION_NAMES = ['Northeast', 'Midwest', 'South', 'West'];

const t = (name, extra = {}) => ({ name, type: 'text', ...extra });
const { notNegative } = require('../store/schema');
const note = (name, extra = {}) => ({ name, type: 'note', ...extra });
const FEE_MESSAGE = "A fee can't be negative.";

const DUES_PERIODS = ['12 months', 'Calendar year'];
const FIRST_YEAR_DUES = ['Paid at joining', 'Included in registration fee'];

const MEMBERSHIP_LISTS = [
  {
    key: 'membershipSettings',
    titleUnique: true,
    displayName: 'Membership settings',
    description: 'Edited by the committee. How membership dues work. One row per setting; change Value only.',
    title: 'Setting name (do not change)',
    editedBy: 'committee',
    columns: [
      t('Value'),
      note('Notes'),
    ],
    seed: [
      { Title: 'DuesPeriod', Value: '12 months', Notes: '12 months = dues last one year from the day they are paid. Calendar year = dues cover January to December, for everyone (paid in the last ReminderDaysBefore days of a year, they also cover the next year).' },
      { Title: 'FirstYearDues', Value: 'Paid at joining', Notes: 'Paid at joining = new members pay the registration fee plus the first year of dues. Included in registration fee = the first year is free; dues start the year after.' },
      { Title: 'ReminderDaysBefore', Value: '30', Notes: 'Days before dues end when the reminder email goes out. A second reminder goes on the day itself.' },
    ],
  },
  {
    key: 'membershipFees',
    titleUnique: true,
    displayName: 'Membership fees',
    description: 'Edited by the committee. One row per membership type. Annual dues empty = no dues for that type. Only Published rows show on the website.',
    title: 'Membership type (Individual, Group 2 to 100, Group more than 100)',
    editedBy: 'committee',
    columns: [
      { name: 'RegistrationFee', type: 'currency', displayName: 'Registration fee', required: true, check: notNegative('Registration fee', FEE_MESSAGE) },
      { name: 'AnnualDues', type: 'currency', displayName: 'Annual dues', check: notNegative('Annual dues', FEE_MESSAGE) },
      { name: 'Status', type: 'choice', choices: ['Draft', 'Published'], default: 'Draft' },
    ],
    seed: [
      { Title: 'Individual', RegistrationFee: 20, AnnualDues: 10, Status: 'Published' },
      { Title: 'Group 2 to 100', RegistrationFee: 200, Status: 'Published' },
      { Title: 'Group more than 100', RegistrationFee: 300, Status: 'Published' },
    ],
  },
  {
    key: 'members',
    displayName: 'Members',
    description: 'Filled in by the website. One row per member or group. The committee may change Status and Notes; to stop a membership set Status to Cancelled, do not delete rows.',
    title: 'Member number',
    titleIndexed: true,
    editedBy: 'site',
    columns: [
      { name: 'MembershipType', type: 'choice', choices: MEMBERSHIP_TYPES, displayName: 'Membership type' },
      { name: 'Status', type: 'choice', choices: MEMBER_STATUSES, default: 'Awaiting payment', indexed: true },
      t('FirstName', { displayName: 'First name' }),
      t('LastName', { displayName: 'Last name' }),
      t('Email', { indexed: true, description: 'Lower case. Used to send dues links.' }),
      t('Phone'),
      { name: 'DateOfBirth', type: 'date', displayName: 'Date of birth' },
      t('Street'), t('City'), t('State'), t('ZipCode', { displayName: 'ZIP code' }), t('Country'),
      t('GroupName', { displayName: 'Group name' }),
      { name: 'GroupMemberCount', type: 'number', displayName: 'Group members (about)' },
      t('ParishName', { displayName: 'Parish' }), t('ParishCity', { displayName: 'Parish city' }),
      t('ParishState', { displayName: 'Parish state' }), t('Diocese'), t('Community', { displayName: 'Community or group' }),
      t('CountryOfOrigin', { displayName: 'Country of origin' }), t('YearsInUS', { displayName: 'Years in the U.S.' }),
      t('Occupation'), note('Skills'), note('MinistryInterests', { displayName: 'Ministry interests' }),
      t('EmergencyName', { displayName: 'Emergency contact' }), t('EmergencyRelationship', { displayName: 'Emergency relationship' }),
      t('EmergencyPhone', { displayName: 'Emergency phone' }),
      t('CommunicationPreferences', { displayName: 'Contact by' }), t('HearAbout', { displayName: 'Heard about NAACUS' }),
      note('WhyJoin', { displayName: 'Why they join' }),
      { name: 'Language', type: 'choice', choices: LANGUAGES, default: 'en' },
      { name: 'JoinedOn', type: 'datetime', displayName: 'Joined on' },
      { name: 'DuesPaidThrough', type: 'date', displayName: 'Dues paid through', indexed: true },
      t('RemindersSent', { displayName: 'Reminders sent', description: 'Filled in by the website.' }),
      t('StripeSessionId', { description: 'Filled in by the website.' }),
      t('DuesToken', { indexed: true, description: 'Secret in the member’s dues link. Never share or change it.' }),
      { name: 'DuesTokenExpires', type: 'datetime' },
      t('ReminderToken', { indexed: true, description: 'Secret in the reminder emails’ link. Never share or change it.' }),
      { name: 'ReminderTokenExpires', type: 'datetime' },
      { name: 'DuesLinkSentAt', type: 'datetime', description: 'Filled in by the website.' },
      { name: 'DuesLinkPending', type: 'boolean', description: 'A dues link email to resend (the hourly task tries again).' },
      { name: 'TestMode', type: 'boolean', displayName: 'Test' },
      note('Notes'),
      // Outreach by region: written by the website after the row is saved (see outreach/).
      { name: 'Region', type: 'choice', choices: [...REGION_NAMES, 'None'], indexed: true },
      { name: 'ShareWithLeader', type: 'boolean', displayName: 'Share with diocesan leader' },
    ],
  },
  {
    key: 'membershipPayments',
    displayName: 'Membership payments',
    description: 'Filled in by the website: one row per membership payment. Never edit; refunds are made in Stripe.',
    title: 'Member number',
    titleIndexed: true,
    editedBy: 'site',
    columns: [
      { name: 'Kind', type: 'choice', choices: PAYMENT_KINDS },
      { name: 'AmountPaid', type: 'currency', displayName: 'Amount paid' },
      { name: 'PeriodFrom', type: 'date', displayName: 'Dues from' },
      { name: 'PeriodThrough', type: 'date', displayName: 'Dues through' },
      { name: 'PaidAt', type: 'datetime', displayName: 'Paid at' },
      // Unique: two servers recording the same payment at once can't both add a row.
      t('StripeSessionId', { indexed: true, unique: true }),
      t('StripePaymentIntentId'),
      { name: 'MemberUpdatedAt', type: 'datetime', description: 'When the member row was updated for this payment.' },
      { name: 'EmailClaimedAt', type: 'datetime', description: 'Set just before the receipt is sent, so two servers never both send it.' },
      { name: 'EmailSentAt', type: 'datetime' },
      { name: 'TestMode', type: 'boolean', displayName: 'Test' },
    ],
  },
  {
    key: 'volunteerApplications',
    displayName: 'Volunteer applications',
    description: 'Filled in by the website. The committee sets Status (Accepted sends the welcome email within the hour), Assigned to and Notes.',
    title: 'Reference',
    titleIndexed: true,
    editedBy: 'site',
    columns: [
      { name: 'Status', type: 'choice', choices: VOLUNTEER_STATUSES, default: 'New', indexed: true },
      t('FirstName', { displayName: 'First name' }), t('LastName', { displayName: 'Last name' }),
      t('Email'), t('Phone'), t('City'), t('State'), t('ZipCode', { displayName: 'ZIP code' }),
      t('LanguagesSpoken', { displayName: 'Languages' }), note('Skills'),
      note('VolunteerInterests', { displayName: 'Interests' }), t('PreferredRole', { displayName: 'Preferred role' }),
      t('Availability', { displayName: 'Days' }), t('TimePreference', { displayName: 'Time of day' }),
      t('HoursPerMonth', { displayName: 'Hours per month' }), note('PreviousExperience', { displayName: 'Experience' }),
      note('SpecialSkills', { displayName: 'Special skills' }),
      { name: 'BackgroundCheckConsent', type: 'boolean', displayName: 'Background check OK' },
      t('EmergencyName', { displayName: 'Emergency contact' }), t('EmergencyRelationship', { displayName: 'Emergency relationship' }),
      t('EmergencyPhone', { displayName: 'Emergency phone' }),
      note('WhyVolunteer', { displayName: 'Why they volunteer' }),
      { name: 'Language', type: 'choice', choices: LANGUAGES, default: 'en' },
      { name: 'SubmittedOn', type: 'datetime', displayName: 'Submitted on' },
      t('AssignedTo', { displayName: 'Assigned to' }),
      { name: 'WelcomeSentOn', type: 'datetime', displayName: 'Welcome sent on' },
      note('Notes'),
      t('Diocese'),
      t('Parish'),
      // Outreach by region: written by the website after the row is saved (see outreach/).
      { name: 'Region', type: 'choice', choices: [...REGION_NAMES, 'None'], indexed: true },
      { name: 'ShareWithLeader', type: 'boolean', displayName: 'Share with diocesan leader' },
    ],
  },
];

const membershipListByKey = (key) => MEMBERSHIP_LISTS.find((list) => list.key === key);

module.exports = {
  DUES_PERIODS, FIRST_YEAR_DUES, MEMBERSHIP_LISTS, membershipListByKey, MEMBER_STATUSES, VOLUNTEER_STATUSES, MEMBERSHIP_TYPES, PAYMENT_KINDS,
};
