'use strict';

// The SharePoint lists behind outreach by region, on the website content site (next to Speakers).
// The committee edits the first four; the website fills Notify me and Outreach insights. The server
// finds them by display name, so no new app settings are needed (scripts/provision-sharepoint.js --outreach).

const { PROGRAMS, DEFAULT_REGIONS } = require('./core');

const REGION_NAMES = Object.keys(DEFAULT_REGIONS);
const SCOPES = ['Nationwide', 'Regions', 'Closed'];
const ROLES = ['Diocesan leader', 'Regional coordinator'];
const LANGUAGES = ['en', 'fr'];

const t = (name, extra = {}) => ({ name, type: 'text', ...extra });
const { notNegative } = require('../store/schema');

const OUTREACH_LISTS = [
  {
    key: 'programAvailability',
    titleUnique: true,
    rowCheck: { formula: '=OR(ISBLANK([Opens]),ISBLANK([Closes]),[Closes]>=[Opens])', message: 'The closing date must be on or after the opening date.' },
    displayName: 'Program availability',
    description: 'Edited by the committee. Where each program is open. Nationwide = everywhere; Regions = only the regions ticked; Closed = nowhere. Opens and Closes are optional (Philadelphia dates).',
    title: 'Program (do not change)',
    editedBy: 'committee',
    columns: [
      { name: 'Scope', type: 'choice', choices: SCOPES, default: 'Nationwide', required: true },
      // From the Regions list, so a region the committee adds there can be picked here too.
      { name: 'Regions', type: 'lookup', list: 'Regions', multiple: true, description: 'Used only when Scope is Regions.' },
      { name: 'Opens', type: 'date' },
      { name: 'Closes', type: 'date' },
      { name: 'Notes', type: 'note' },
    ],
    seed: Object.values(PROGRAMS).map((title) => ({ Title: title, Scope: 'Nationwide' })),
  },
  {
    key: 'outreachRegions',
    titleUnique: true,
    displayName: 'Regions',
    description: 'Edited by the committee. The regions and their states (two-letter codes, separated by commas). Starts as the four U.S. Census regions.',
    title: 'Region name',
    editedBy: 'committee',
    columns: [
      { name: 'States', type: 'note', required: true },
    ],
    seed: Object.entries(DEFAULT_REGIONS).map(([Title, states]) => ({ Title, States: states.join(', ') })),
  },
  {
    key: 'diocesanLeaders',
    displayName: 'Diocesan leaders',
    description: 'Edited by the committee. One row per diocesan leader or regional coordinator. Feeds the coverage figures on the Coordinator insights page.',
    title: 'Leader name',
    editedBy: 'committee',
    columns: [
      t('Diocese', { description: 'Exactly as on the website’s diocese list. Empty for a regional coordinator.' }),
      { name: 'Region', type: 'lookup', list: 'Regions', required: true },
      { name: 'Role', type: 'choice', choices: ROLES, default: 'Diocesan leader' },
      t('Account', { displayName: 'NAACUS account' }),
      { name: 'Since', type: 'date' },
      { name: 'Active', type: 'boolean', description: 'Untick when the person steps down; keep the row.' },
      { name: 'Language', type: 'choice', choices: LANGUAGES, default: 'en', description: 'Language of the weekly digest: en = English, fr = French.' },
      t('LastDigest', { displayName: 'Last digest', description: 'Filled in by the website: the Monday of the last weekly digest. Do not edit.' }),
    ],
  },
  {
    key: 'fundraisingCampaigns',
    rowCheck: { formula: '=[Ends]>=[Starts]', message: 'The end date must be on or after the start date.' },
    displayName: 'Fundraising campaigns',
    description: 'Edited by the committee. Gifts made between Starts and Ends from the regions chosen (or everywhere) count toward the goal.',
    title: 'Campaign name',
    editedBy: 'committee',
    columns: [
      { name: 'Scope', type: 'choice', choices: ['Nationwide', 'Regions'], default: 'Nationwide', required: true },
      { name: 'Regions', type: 'lookup', list: 'Regions', multiple: true },
      { name: 'Goal', type: 'currency', check: notNegative('Goal', "A goal can't be negative.") },
      { name: 'Starts', type: 'date', required: true },
      { name: 'Ends', type: 'date', required: true },
    ],
  },
  {
    key: 'notifyMe',
    displayName: 'Notify me',
    description: 'Filled in by the website: people waiting for a program to open in their region. The committee marks Told once they have been emailed.',
    title: 'Email (lower case)',
    titleIndexed: true,
    editedBy: 'site',
    columns: [
      { name: 'Program', type: 'choice', choices: Object.values(PROGRAMS), indexed: true },
      t('Diocese'),
      { name: 'Region', type: 'choice', choices: [...REGION_NAMES, 'None'], indexed: true },
      t('State'),
      { name: 'Language', type: 'choice', choices: LANGUAGES, default: 'en' },
      { name: 'AskedOn', type: 'datetime', displayName: 'Asked on' },
      { name: 'Told', type: 'boolean' },
    ],
  },
  {
    key: 'outreachInsights',
    displayName: 'Outreach insights',
    description: 'Filled in by the website every hour: counts and totals only, no names. Shown read-only on the Coordinator insights page. Do not edit.',
    title: 'Region',
    editedBy: 'site',
    columns: [
      t('OpenNow', { displayName: 'Open now' }),
      { name: 'Members', type: 'number' },
      { name: 'Volunteers', type: 'number' },
      { name: 'Newsletter', type: 'number' },
      { name: 'NotifyMe', type: 'number', displayName: 'Notify me' },
      { name: 'Raised', type: 'currency' },
      { name: 'Gifts', type: 'number' },
      t('Leaders', { displayName: 'Dioceses with a leader' }),
      { name: 'UpdatedAt', type: 'datetime', displayName: 'Updated at' },
    ],
  },
  {
    key: 'donations',
    displayName: 'Donations',
    description: 'Filled in by the website from Stripe’s signed payment notices: one row per gift from the Donate page. No names: those stay in Stripe. Do not edit.',
    title: 'Stripe payment',
    titleIndexed: true,
    editedBy: 'site',
    columns: [
      // Unique, so two notices for one payment arriving together can't add two rows.
      t('Payment', { unique: true, description: 'Stripe payment reference (one row per payment).' }),
      t('Initiative'),
      { name: 'Amount', type: 'currency' },
      { name: 'Refunded', type: 'currency', description: 'Amount refunded in Stripe, if any.' },
      t('State', { description: 'Two-letter state the donor chose (optional); OUT = outside the U.S.' }),
      // Text, not a choice: regions the committee adds or renames are kept as they are.
      t('Region', { indexed: true, description: 'Region from the Regions list at the time of the gift; None = outside the U.S.' }),
      { name: 'GivenOn', type: 'datetime', displayName: 'Given on' },
      { name: 'Test', type: 'boolean', description: 'A Stripe test-mode gift.' },
    ],
  },
];

const outreachListByKey = (key) => OUTREACH_LISTS.find((list) => list.key === key);

module.exports = { OUTREACH_LISTS, outreachListByKey, REGION_NAMES, SCOPES, ROLES };
