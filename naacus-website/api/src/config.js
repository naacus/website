'use strict';

// Server settings from the Static Web App's application settings (never from the browser).
// Dates, prices, capacity, sessions and items are not here: the committee keeps them in the
// SharePoint lists (see eventData.js). A missing setting keeps registration closed.

const LIST_SETTINGS = {
  settingsListId: 'SHAREPOINT_SETTINGS_LIST_ID',
  ticketPricesListId: 'SHAREPOINT_TICKET_PRICES_LIST_ID',
  sessionsListId: 'SHAREPOINT_SESSIONS_LIST_ID',
  itemsListId: 'SHAREPOINT_ITEMS_LIST_ID',
  ordersListId: 'SHAREPOINT_ORDERS_LIST_ID',
  attendeesListId: 'SHAREPOINT_ATTENDEES_LIST_ID',
  sessionChoicesListId: 'SHAREPOINT_SESSION_CHOICES_LIST_ID',
  itemOrdersListId: 'SHAREPOINT_ITEM_ORDERS_LIST_ID',
};

function loadConfig(env = process.env) {
  const graph = {
    tenantId: env.GRAPH_TENANT_ID || '',
    clientId: env.GRAPH_CLIENT_ID || '',
    clientSecret: env.GRAPH_CLIENT_SECRET || '',
    siteId: env.SHAREPOINT_SITE_ID || '',
  };
  Object.entries(LIST_SETTINGS).forEach(([key, name]) => { graph[key] = env[name] || ''; });
  // Optional: the check-in desk's log of who did what (Activity). Without it the desk still works.
  graph.checkinLogListId = env.SHAREPOINT_CHECKIN_LOG_LIST_ID || '';
  return {
    enabled: env.REGISTRATION_ENABLED === 'true',
    siteUrl: (env.SITE_URL || 'https://www.naacus.org').replace(/\/$/, ''),
    // Optional: the check-in screen's address, with {number} for the registration number.
    checkinUrl: env.REGISTRATION_CHECKIN_URL || '',
    currency: (env.REGISTRATION_CURRENCY || 'usd').toLowerCase(),
    stripe: {
      secretKey: env.STRIPE_SECRET_KEY || '',
      webhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
      // The Donate page's Stripe payment links (plink_…, comma-separated): only payments made through
      // them are recorded as gifts. Empty = gifts are not recorded (Stripe notices still answered 200).
      donationLinks: (env.STRIPE_DONATION_LINKS || '').split(/[\s,]+/).filter((id) => /^plink_/.test(id)),
    },
    graph,
    mail: {
      from: env.REGISTRATION_MAIL_FROM || '',
      replyTo: env.REGISTRATION_REPLY_TO || 'info@naacus.org',
      // Folder in the site's Documents library: every file in it goes with each confirmation.
      filesFolder: env.REGISTRATION_EMAIL_FILES_FOLDER || 'Confirmation email files',
    },
    // Membership and volunteering: 5 lists on the registration site (scripts/provision-sharepoint.js --membership).
    membership: {
      siteId: env.MEMBERSHIP_SITE_ID || graph.siteId,
      settingsListId: env.SHAREPOINT_MEMBERSHIP_SETTINGS_LIST_ID || '',
      feesListId: env.SHAREPOINT_MEMBERSHIP_FEES_LIST_ID || '',
      membersListId: env.SHAREPOINT_MEMBERS_LIST_ID || '',
      paymentsListId: env.SHAREPOINT_MEMBERSHIP_PAYMENTS_LIST_ID || '',
      volunteersListId: env.SHAREPOINT_VOLUNTEER_APPLICATIONS_LIST_ID || '',
      from: env.MEMBERSHIP_MAIL_FROM || env.REGISTRATION_MAIL_FROM || '',
      replyTo: env.MEMBERSHIP_REPLY_TO || 'info@naacus.org',
      // Secret shared with the hourly GitHub job (.github/workflows/membership-tasks.yml).
      tasksKey: env.MEMBERSHIP_TASKS_KEY || '',
    },
    // The newsletter's list may live on another SharePoint site; by default the same one.
    newsletter: {
      siteId: env.NEWSLETTER_SITE_ID || graph.siteId,
      subscribersListId: env.SHAREPOINT_NEWSLETTER_SUBSCRIBERS_LIST_ID || '',
      from: env.NEWSLETTER_MAIL_FROM || '',
      replyTo: env.NEWSLETTER_REPLY_TO || 'info@naacus.org',
    },
  };
}

/** Names of the settings still missing before orders can be taken. */
function missingSettings(config) {
  const missing = [];
  if (!config.enabled) missing.push('REGISTRATION_ENABLED');
  if (!config.stripe.secretKey) missing.push('STRIPE_SECRET_KEY');
  if (!config.stripe.webhookSecret) missing.push('STRIPE_WEBHOOK_SECRET');
  const g = config.graph;
  if (!g.tenantId) missing.push('GRAPH_TENANT_ID');
  if (!g.clientId) missing.push('GRAPH_CLIENT_ID');
  if (!g.clientSecret) missing.push('GRAPH_CLIENT_SECRET');
  if (!g.siteId) missing.push('SHAREPOINT_SITE_ID');
  Object.entries(LIST_SETTINGS).forEach(([key, name]) => { if (!g[key]) missing.push(name); });
  if (!config.mail.from) missing.push('REGISTRATION_MAIL_FROM');
  return missing;
}

/**
 * True unless the site holds a live Stripe key. While it is true, the form and the
 * confirmation email say registrations are for testing only; live keys remove the notice.
 */
function isTestMode(config) {
  return !/^(sk|rk)_live_/.test(config.stripe.secretKey || '');
}

module.exports = { loadConfig, missingSettings, isTestMode, LIST_SETTINGS };
