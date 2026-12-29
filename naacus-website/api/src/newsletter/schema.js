'use strict';

// The 3 SharePoint lists behind the newsletter. One definition, used by the setup script
// (scripts/provision-sharepoint.js --newsletter) and checked against the server's column map
// by the tests. The Power Automate flows (docs/newsletter/power-automate.md) read the same
// internal names, so rename nothing here without changing the flows.

const { DEFAULT_REGIONS } = require('../outreach/core');

const REGION_NAMES = Object.keys(DEFAULT_REGIONS);
const FREQUENCIES = ['Weekly', 'Monthly', 'None'];
const STATUSES = ['Pending', 'Active', 'Unsubscribed'];
const LANGUAGES = ['en', 'fr'];
const AUDIENCES = ['Newsletter issue', 'Special announcement', 'Conference 2027', 'Everyone'];
const MAILING_STATUSES = ['Draft', 'Send', 'Sending', 'Sent', 'Failed'];

const t = (name, extra = {}) => ({ name, type: 'text', ...extra });

const NEWSLETTER_LISTS = [
  {
    key: 'newsletterSubscribers',
    displayName: 'Newsletter subscribers',
    description: 'Filled in by the website. One row per email address. To stop someone’s emails, set Status to Unsubscribed; do not delete rows.',
    title: 'Email address (lower case)',
    titleIndexed: true,
    editedBy: 'site',
    columns: [
      t('FirstName'),
      { name: 'Language', type: 'choice', choices: LANGUAGES, default: 'en' },
      { name: 'Frequency', type: 'choice', choices: FREQUENCIES, default: 'Weekly', indexed: true },
      { name: 'Announcements', type: 'boolean' },
      { name: 'Conference2027', type: 'boolean', indexed: true },
      { name: 'Status', type: 'choice', choices: STATUSES, default: 'Pending', indexed: true },
      t('Token', { indexed: true, description: 'Secret in the person’s manage link. Never share or change it.' }),
      t('Source'),
      { name: 'SubscribedAt', type: 'datetime' },
      { name: 'ConfirmSentAt', type: 'datetime' },
      { name: 'ConfirmedAt', type: 'datetime' },
      { name: 'UnsubscribedAt', type: 'datetime' },
      // Conference 2027 sign-ups: the optional "Help us plan" step (never sent to ad platforms).
      t('LastName'),
      t('State', { description: 'U.S. state or territory, as chosen on the form.' }),
      t('Diocese', { description: 'Diocese or eparchy, picked from the USCCB / Wikidata list on the form or typed in.' }),
      t('Parish'),
      // Outreach region from the diocese or state (None = outside the four regions); added 2026-12.
      { name: 'Region', type: 'choice', choices: [...REGION_NAMES, 'None'], indexed: true },
      t('ProfileKey', { indexed: true, description: 'One-time key (hashed) for the optional details step. Never share or change it.' }),
      { name: 'ProfileKeyExpires', type: 'datetime' },
      // Where the sign-up came from (campaign links): no personal data.
      t('UtmSource'),
      t('UtmMedium'),
      t('UtmCampaign'),
      t('UtmContent'),
      t('UtmTerm'),
      t('Channel', { description: 'Google Ads, Facebook, Instagram, YouTube, WhatsApp, Email, Parish, Search, Referral or Direct.' }),
      { name: 'AdClick', type: 'boolean', displayName: 'Came from a Google Ads click' },
    ],
  },
  {
    key: 'newsletterNews',
    displayName: 'Newsletter news',
    description: 'Written by the committee. Each Published row goes into the next Weekly email. French columns are optional; English is used when empty.',
    title: 'Headline in English',
    editedBy: 'committee',
    columns: [
      { name: 'Summary', type: 'note' },
      t('TitleFr'),
      { name: 'SummaryFr', type: 'note' },
      t('Link', { description: 'Full address of the page to read more, for example https://www.naacus.org/2027' }),
      { name: 'PublishedOn', type: 'datetime', indexed: true },
      { name: 'Status', type: 'choice', choices: ['Draft', 'Published'], default: 'Draft', indexed: true },
    ],
  },
  {
    key: 'newsletterMailings',
    displayName: 'Newsletter mailings',
    description: 'Written by the committee: the monthly issue, special announcements and conference news. Set Status to Send and Power Automate emails the audience.',
    title: 'Subject in English',
    editedBy: 'committee',
    columns: [
      { name: 'BodyEn', type: 'richnote', displayName: 'Body (English)' },
      t('SubjectFr', { displayName: 'Subject (French)' }),
      { name: 'BodyFr', type: 'richnote', displayName: 'Body (French)' },
      { name: 'Audience', type: 'choice', choices: AUDIENCES, default: 'Newsletter issue', required: true },
      { name: 'Status', type: 'choice', choices: MAILING_STATUSES, default: 'Draft', indexed: true },
      { name: 'SentAt', type: 'datetime' },
      { name: 'SentCount', type: 'number' },
    ],
  },
];

const newsletterListByKey = (key) => NEWSLETTER_LISTS.find((list) => list.key === key);

module.exports = {
  NEWSLETTER_LISTS, newsletterListByKey, FREQUENCIES, STATUSES, LANGUAGES, AUDIENCES, MAILING_STATUSES,
};
