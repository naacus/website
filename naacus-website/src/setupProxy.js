/* eslint-disable */
// LOCAL DEVELOPMENT ONLY. Create React App loads this file in `npm start` and never in a build,
// so nothing here reaches www.naacus.org. It runs the real registration server code (api/)
// against an in-memory copy of the committee's SharePoint lists, filled with SAMPLE data
// (prices, sessions, items), and a stand-in for Stripe whose "payment" jumps straight to the
// confirmation page. Set REGISTRATION_MOCK_STATE=not_open|closed|sold_out to see the notices.

const fs = require('fs');
const path = require('path');
const { loadConfig, LIST_SETTINGS } = require('../api/src/config');
const { createMemoryStore } = require('../api/src/store/memory');
const { clearEventDataCache } = require('../api/src/eventData');
const { getCatalog, getProgramme } = require('../api/src/handlers/catalog');
const { getWorshipAid } = require('../api/src/worship/handler');
const { getItemPhoto } = require('../api/src/handlers/itemPhoto');
const website = require('../api/src/handlers/website');
const { listByKey } = require('../api/src/store/schema');
const { createMailer } = require('../api/src/email');
const { createOrder } = require('../api/src/handlers/createOrder');
const { getOrderStatus } = require('../api/src/handlers/orderStatus');
const { cancelOrder } = require('../api/src/handlers/cancelOrder');
const checkinDesk = require('../api/src/handlers/checkinDesk');
const newsletter = require('../api/src/newsletter/handlers');
const { createMemoryNewsletterStore } = require('../api/src/newsletter/store');
const { manageUrl, confirmUrl } = require('../api/src/newsletter/emails');
const members = require('../api/src/members/handlers');
const { createMemoryMembershipStore } = require('../api/src/members/store');
const { createMembershipMailer } = require('../api/src/members/emails');
const outreach = require('../api/src/outreach/handlers');
const { createMemoryOutreachStore } = require('../api/src/outreach/store');

const SITE = 'http://localhost:3000';
const config = loadConfig({
  REGISTRATION_ENABLED: 'true',
  SITE_URL: SITE,
  STRIPE_SECRET_KEY: 'sk_local',
  STRIPE_WEBHOOK_SECRET: 'whsec_local',
  GRAPH_TENANT_ID: 'local',
  GRAPH_CLIENT_ID: 'local',
  GRAPH_CLIENT_SECRET: 'local',
  SHAREPOINT_SITE_ID: 'local',
  REGISTRATION_MAIL_FROM: 'conference@naacus.org',
  ...Object.fromEntries(Object.values(LIST_SETTINGS).map((name) => [name, 'local'])),
});

const STATE = process.env.REGISTRATION_MOCK_STATE || 'open';
const settings = {
  RegistrationOpensOn: STATE === 'not_open' ? '2099-01-01' : '2026-01-01',
  EarlyBirdEndsOn: '2027-03-31',
  RegularPriceEndsOn: '2027-06-30',
  RegistrationClosesOn: STATE === 'closed' ? '2026-01-02' : '2027-07-15',
  TotalCapacity: STATE === 'sold_out' ? '1' : '',
  DayPassDays: '2027-07-29,2027-07-30,2027-07-31,2027-08-01',
  TermsVersion: '2027-1',
  // Pre-order date for the items: REGISTRATION_MOCK_PREORDER=2026-12-01 shows them closed, '' removes the date.
  ItemPreorderEndsOn: process.env.REGISTRATION_MOCK_PREORDER ?? '2027-06-30',
  // The site's Register button: REGISTRATION_MOCK_BUTTON=Yes shows it, as the committee would set it.
  ShowRegisterButton: process.env.REGISTRATION_MOCK_BUTTON || 'No',
};

// Sample prices in dollars, as the committee would type them in SharePoint.
const PRICES = [
  ['adult', 180, 72], ['senior', 150, 60], ['young_adult', 140, 56], ['youth', 90, 36],
  ['child', 50, 20], ['infant', 0, 0], ['clergy', 120, 48],
];

const { venueMoment, venueEnd } = require('../api/src/venueTime');
// Sessions as stored in SharePoint: Starts/Ends in UTC, from Philadelphia clock times.
const s = (id, Title, Day, StartTime, EndTime, extra = {}) => ({
  id, Title, TitleFr: extra.fr || Title, Starts: venueMoment(Day, StartTime).toISOString(), Ends: venueEnd(Day, StartTime, EndTime).toISOString(), Status: 'Published',
  OpenTo: ['Everyone'], SignUp: false, ...extra,
});
const THU = '2027-07-29'; const FRI = '2027-07-30'; const SAT = '2027-07-31'; const SUN = '2027-08-01';
const SESSIONS = [
  s(1, 'Opening Mass', THU, '17:00', '18:30', { Room: 'Grand ballroom', fr: 'Messe d’ouverture' }),
  s(2, 'Welcome dinner', THU, '19:00', '21:00', { Room: 'Exhibit hall', fr: 'Dîner d’accueil' }),
  s(3, 'Morning prayer', FRI, '07:30', '08:00', { Room: 'Grand ballroom', fr: 'Prière du matin' }),
  s(4, 'Holy Mass', FRI, '08:00', '09:00', { Room: 'Grand ballroom', fr: 'Sainte messe' }),
  s(5, 'Keynote', FRI, '09:30', '10:45', { Speaker: 'Speaker A', Room: 'Grand ballroom', fr: 'Conférence d’ouverture' }),
  s(11, 'Faith and family across two cultures', FRI, '11:00', '12:15', { Speaker: 'Speaker B', Room: 'Room 201', SignUp: true, Capacity: 120, OpenTo: ['Adults'], WaitingList: true, fr: 'Foi et famille entre deux cultures' }),
  s(12, 'Leading a parish association', FRI, '11:00', '12:15', { Speaker: 'Speaker C', Room: 'Room 202', SignUp: true, Capacity: 60, OpenTo: ['Adults'], WaitingList: true, fr: 'Animer une association paroissiale' }),
  s(13, 'Vocations: listening to God’s call', FRI, '11:00', '12:15', { Speaker: 'Speaker D', Room: 'Room 203', SignUp: true, Capacity: 40, OpenTo: ['Adults', 'Youth'], WaitingList: true, fr: 'Vocations : écouter l’appel de Dieu' }),
  s(14, 'Youth track: faith that speaks your language', FRI, '11:00', '12:15', { Speaker: 'Speaker J', Room: 'Room 105', SignUp: true, Capacity: 80, OpenTo: ['Youth'], fr: 'Parcours jeunes : une foi qui parle ta langue' }),
  s(6, 'Lunch', FRI, '12:30', '13:45', { Room: 'Exhibit hall', fr: 'Déjeuner' }),
  s(21, 'Marriage enrichment', FRI, '14:00', '15:15', { Speaker: 'Speaker F', Room: 'Room 201', SignUp: true, Capacity: 60, OpenTo: ['Adults'], fr: 'Enrichissement du mariage' }),
  s(22, 'Youth ministry that lasts', FRI, '14:00', '15:15', { Speaker: 'Speaker G', Room: 'Room 202', SignUp: true, Capacity: 60, OpenTo: ['Adults', 'Youth'], fr: 'Une pastorale des jeunes qui dure' }),
  s(23, 'Advocacy and social justice', FRI, '14:00', '15:15', { Speaker: 'Speaker H', Room: 'Room 203', SignUp: true, Capacity: 60, OpenTo: ['Adults', 'Youth'], fr: 'Plaidoyer et justice sociale' }),
  s(7, 'Cultural evening', FRI, '18:30', '21:30', { Room: 'Grand ballroom', fr: 'Soirée culturelle' }),
  s(8, 'Holy Mass', SAT, '08:00', '09:00', { Room: 'Grand ballroom', fr: 'Sainte messe' }),
  s(31, 'Leading in the parish', SAT, '11:00', '12:15', { Speaker: 'Speaker K', Room: 'Room 202', SignUp: true, Capacity: 80, OpenTo: ['Adults'], fr: 'Diriger dans la paroisse' }),
  s(32, 'African Catholic heritage in the U.S. Church', SAT, '11:00', '12:15', { Speaker: 'Speaker E', Room: 'Room 204', SignUp: true, Capacity: 90, OpenTo: ['Adults', 'Youth'], fr: 'L’héritage catholique africain dans l’Église des États-Unis' }),
  s(33, 'Youth rally', SAT, '14:00', '15:30', { Speaker: 'Speaker L', Room: 'Room 105', SignUp: true, Capacity: 100, OpenTo: ['Youth'], fr: 'Rassemblement des jeunes' }),
  s(9, 'Closing Mass', SUN, '10:00', '12:00', { Room: 'Grand ballroom', fr: 'Messe de clôture' }),
];

// Sample photos (drawings) for three items; the program book has none, as an item can.
const photoPath = (name) => `/sites/NAACUS2027/SiteAssets/Lists/local/${name}.jpg`;
const photoColumn = (name) => JSON.stringify({ type: 'thumbnail', fileName: `${name}.jpg`, serverRelativeUrl: photoPath(name) });
const PHOTOS = Object.fromEntries(['tshirt', 'tote', 'rosary'].map((name) => [
  photoPath(name), fs.readFileSync(path.join(__dirname, '..', 'api', 'test', 'fixtures', 'items', `${name}.jpg`)),
]));
const ITEMS = [
  { id: 41, Title: 'Conference T-shirt', TitleFr: 'T-shirt de la conférence', DescriptionEn: 'Cotton, unisex fit, with the NAACUS 2027 design.', DescriptionFr: 'Coton, coupe unisexe, avec le motif NAACUS 2027.', Price: 20, Options: 'S,M,L,XL,2XL,3XL', SortOrder: 1, Status: 'Published', Photo: photoColumn('tshirt') },
  { id: 42, Title: 'Tote bag', TitleFr: 'Sac en toile', DescriptionEn: 'Canvas bag with the conference logo.', DescriptionFr: 'Sac en toile avec le logo de la conférence.', Price: 12, SortOrder: 2, Status: 'Published', Photo: photoColumn('tote') },
  { id: 43, Title: 'Rosary with conference medal', TitleFr: 'Chapelet avec médaille de la conférence', DescriptionEn: 'Blessed at the opening Mass.', DescriptionFr: 'Béni à la messe d’ouverture.', Price: 15, SortOrder: 3, Status: 'Published', Photo: photoColumn('rosary') },
  { id: 44, Title: 'Commemorative program book', TitleFr: 'Livret-programme souvenir', DescriptionEn: 'Schedule, speakers and photos of the 2027 conference.', DescriptionFr: 'Programme, intervenants et photos de la conférence 2027.', Price: 10, SortOrder: 4, Status: 'Published' },
];

const W = (Section, Kind, SortOrder, Title, PartFr, extra = {}) => ({ Section, Kind, SortOrder, Title, PartFr, ...extra });
const WORSHIP = [
  W('Introductory Rites', 'Hymn', 1, 'Entrance hymn', 'Chant d’entrée', { ReferenceEn: '[HYMN TITLE]', Hymnal: '[PAGE]' }),
  W('Introductory Rites', 'Prayer', 2, 'Gloria', 'Gloria'),
  W('Liturgy of the Word', 'Reading', 1, 'First reading', 'Première lecture', { ReferenceEn: '[REFERENCE]', People: '[NAME, PARISH]' }),
  W('Liturgy of the Word', 'Psalm', 2, 'Responsorial Psalm', 'Psaume', { ReferenceEn: '[PSALM]', TextEn: 'Response: [RESPONSE]', TextFr: 'Refrain : [REFRAIN]' }),
  W('Liturgy of the Word', 'Reading', 3, 'Second reading', 'Deuxième lecture', { ReferenceEn: '[REFERENCE]', People: '[NAME, PARISH]' }),
  W('Liturgy of the Word', 'Acclamation', 4, 'Gospel acclamation', 'Acclamation de l’Évangile', { TextEn: 'Alleluia', TextFr: 'Alléluia' }),
  W('Liturgy of the Word', 'Reading', 5, 'Gospel', 'Évangile', { ReferenceEn: '[REFERENCE]' }),
  W('Liturgy of the Word', 'Prayer', 6, 'Prayer of the Faithful', 'Prière universelle', { TextEn: 'Response: Lord, hear our prayer.', TextFr: 'Refrain : Seigneur, écoute-nous.', People: '[READERS, IN SEVERAL LANGUAGES]' }),
  W('Liturgy of the Eucharist', 'Hymn', 1, 'Offertory hymn', 'Chant d’offertoire', { ReferenceEn: '[HYMN TITLE]', Hymnal: '[PAGE]' }),
  W('Liturgy of the Eucharist', 'Hymn', 2, 'Communion hymn', 'Chant de communion', { ReferenceEn: '[HYMN TITLE]', Hymnal: '[PAGE]' }),
  W('Concluding Rites', 'Hymn', 1, 'Recessional hymn', 'Chant de sortie', { ReferenceEn: '[HYMN TITLE]', Hymnal: '[PAGE]' }),
];

clearEventDataCache();
const store = createMemoryStore({
  settings: [
    ...Object.entries(settings).map(([Title, Value], i) => ({ id: String(i + 1), Title, Value })),
    { id: '99', Title: 'CheckinVolunteer', Value: 'volunteer@example.org' },
    // The committee's Photos and video notice: REGISTRATION_MOCK_PHOTO_NOTICE=1 shows a sample; unset = the site's own text.
    ...(process.env.REGISTRATION_MOCK_PHOTO_NOTICE ? [{
      id: '98',
      Title: 'PhotoNotice',
      MessageEn: 'Sample text from SharePoint. If a photo on naacus.org or our social media shows you up close (not in a group or crowd) and you’d like it removed, write to info@naacus.org. We’ll review each request. We can’t edit group photos, videos or live streams.',
      MessageFr: 'Texte d’exemple venant de SharePoint. Si une photo publiée sur naacus.org ou nos réseaux sociaux vous montre en gros plan (et non dans un groupe ou une foule) et que vous souhaitez qu’elle soit retirée, écrivez à info@naacus.org. Nous examinerons chaque demande. Nous ne pouvons pas modifier les photos de groupe, les vidéos ni les diffusions en direct.',
    }] : []),
  ],
  ticketPrices: PRICES.map(([TicketType, price, day], i) => ({
    id: String(i + 1), TicketType, EarlyBirdPrice: price, RegularPrice: price, LatePrice: price, DayPassPrice: day, SortOrder: i + 1, Status: 'Published',
  })),
  sessions: SESSIONS.map((row) => ({ ...row, id: String(row.id) })),
  items: ITEMS.map((row) => ({ ...row, id: String(row.id) })),
  // The conference page's content lists, as first filled in.
  speakers: listByKey('speakers').seed.map((row, i) => ({ ...row, id: String(i + 1) })),
  faq: listByKey('faq').seed.map((row, i) => ({ ...row, id: String(i + 1) })),
  // The liturgy team's worship aid for the Opening Mass, with the mockup's placeholders.
  worship: WORSHIP.map((row, i) => ({ Status: 'Published', MassLookupId: '1', ...row, id: String(i + 1) })),
}, { photos: PHOTOS });
// Seats already taken by earlier (sample) registrations: one session nearly full, one full.
store.createSessionChoices([
  ...Array.from({ length: 54 }, (_, i) => ({ orderNumber: 'NAACUS27-SAMPLE', position: i + 1, sessionId: 12, status: 'confirmed' })),
  ...Array.from({ length: 40 }, (_, i) => ({ orderNumber: 'NAACUS27-SAMPLE', position: i + 1, sessionId: 13, status: 'confirmed' })),
]);
if (STATE === 'sold_out') store.createOrder({ number: 'NAACUS27-SAMPLE', status: 'paid', ticketCount: 1 }, []);

// Check-in desk: two sample paid registrations. Sign-in stand-in: CHECKIN_MOCK_EMAIL (default
// volunteer@example.org, on the volunteer list); "none" = signed out; any other email = not listed.
const person = (position, firstName, lastName, type, extra = {}) => ({
  position, firstName, lastName, fullName: `${firstName} ${lastName}`, type, pass: 'full', badgeName: firstName, parish: 'St. Cyprian', dietary: 'none', ...extra,
});
store.createOrder({ number: 'NAACUS27-7KQ2MD', status: 'paid', ticketCount: 4 }, [
  person(1, 'Joseph', 'Okafor', 'adult'),
  person(2, 'Grace', 'Okafor', 'adult', { dietary: 'vegetarian' }),
  person(3, 'Daniel', 'Okafor', 'youth'),
  person(4, 'Ruth', 'Okafor', 'child', { dietaryNote: 'Allergy to peanuts' }),
]);
store.setItemsToHandOut('NAACUS27-7KQ2MD', '2 × Conference T-shirt · M, 1 × Conference T-shirt · XL, 1 × Tote bag');
// Their item lines (handed out one by one at the desk).
const line = (orderNumber, itemId, label, option, quantity) => ({ orderNumber, itemId, label, option, quantity, unitPriceCents: 2000, status: 'paid' });
store.createItemOrders([
  line('NAACUS27-7KQ2MD', 1, 'Conference T-shirt · M', 'M', 2),
  line('NAACUS27-7KQ2MD', 1, 'Conference T-shirt · XL', 'XL', 1),
  line('NAACUS27-7KQ2MD', 2, 'Tote bag', '', 1),
  line('NAACUS27-H3RW8P', 1, 'Conference T-shirt · L', 'L', 2),
]);
store.setItemsToHandOut('NAACUS27-H3RW8P', '2 × Conference T-shirt · L');
store.createOrder({ number: 'NAACUS27-H3RW8P', status: 'paid', ticketCount: 2 }, [
  person(1, 'Marie', 'Kabongo', 'adult', { parish: 'Notre-Dame', dietary: 'halal', pass: 'day', days: '2027-07-30,2027-07-31' }),
  person(2, 'Patrick', 'Kabongo', 'senior', { parish: 'Notre-Dame', badgeName: 'Pat', accessibility: 'Wheelchair access' }),
]);
// CHECKIN_MOCK_MANY=60 adds that many sample registrations, to see search and pages at the desk.
const MANY = Math.min(500, Number(process.env.CHECKIN_MOCK_MANY) || 0);
const LAST = ['Mbuyi', 'Nkemelu', 'Diallo', 'Mensah', 'Tshibangu', 'Abebe', 'Kamara', 'Ndiaye', 'Owusu', 'Mutombo'];
const FIRST = ['Paul', 'Esther', 'Jean', 'Agnès', 'Samuel', 'Fatou', 'Kofi', 'Ama', 'Thérèse', 'Emmanuel'];
for (let i = 0; i < MANY; i += 1) {
  const number = `NAACUS27-T${String(i).padStart(4, '0')}`;
  const last = LAST[i % LAST.length];
  const size = 1 + (i % 3);
  store.createOrder({ number, status: 'paid', ticketCount: size }, Array.from({ length: size }, (_, j) => person(j + 1, FIRST[(i + j) % FIRST.length], last, j === 2 ? 'child' : 'adult', { parish: `St. ${last}` })));
  if (i % 4 === 0) store.createItemOrders([line(number, 1, `Conference T-shirt · ${['S', 'M', 'L', 'XL'][i % 4 === 0 ? (i / 4) % 4 : 0]}`, 'M', 1)]);
}
const mockEmail = process.env.CHECKIN_MOCK_EMAIL || 'volunteer@example.org';
const mockPrincipal = () => (mockEmail === 'none' ? null : { email: mockEmail });

// Stand-in for Stripe: Checkout "pays" at once and returns to the confirmation page.
// REGISTRATION_MOCK_BACK=1 makes it press "Back" instead (returns to the form, unpaid).
const sessions = new Map();
const stripe = {
  promotionCodes: { async list({ code }) { return { data: String(code).toUpperCase() === 'TEST27' ? [{ id: 'promo_local' }] : [] }; } },
  checkout: {
    sessions: {
      async create(params) {
        const id = `cs_test_local${Math.random().toString(36).slice(2, 14)}`;
        const amount = params.line_items.reduce((sum, l) => sum + l.price_data.unit_amount * l.quantity, 0);
        sessions.set(id, { metadata: params.metadata, amount: params.discounts ? Math.round(amount * 0.9) : amount });
        if (process.env.REGISTRATION_MOCK_BACK === '1') {
          sessions.get(id).back = true;
          return { id, url: params.cancel_url.replace(SITE, '') };
        }
        return { id, url: params.success_url.replace(SITE, '').replace('{CHECKOUT_SESSION_ID}', id) };
      },
      async retrieve(id) {
        const saved = sessions.get(id);
        return saved && !saved.back
          ? { id, status: 'complete', payment_status: 'paid', amount_total: saved.amount, payment_intent: `pi_${id}`, metadata: saved.metadata }
          : { id, status: 'open', payment_status: 'unpaid', metadata: {} };
      },
      async expire(id) {
        const saved = sessions.get(id);
        if (!saved || !saved.back) throw new Error('session is complete');
        return { id, status: 'expired' };
      },
    },
  },
};
// Emails are not sent. With REGISTRATION_MOCK_MAIL_DIR set, each confirmation is saved there
// (email.html and its attachments) by the real mailer, to check them locally.
const mailDir = process.env.REGISTRATION_MOCK_MAIL_DIR;
const sendConfirmation = mailDir
  ? createMailer(async (_, req) => {
    const m = req.body.message;
    const dir = path.join(mailDir, `${Date.now()}`);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'email.html'), `<p><b>${m.subject}</b></p>${m.body.content}`);
    m.attachments.forEach((a) => fs.writeFileSync(path.join(dir, a.name), Buffer.from(a.contentBytes, 'base64')));
    console.log(`[registration mock] confirmation saved in ${dir}`);
  }, { from: 'local@example.org', replyTo: 'info@naacus.org', filesFolder: 'Confirmation email files' }, { store, testMode: true })
  : async () => {};
const log = (m) => console.log(`[registration mock] ${m}`);

function readJson(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch { resolve(null); }
    });
  });
}

const send = (res, { status, body }) => res.status(status).json(body);

// Newsletter: the real server code on an in-memory list. Emails are not sent: their links are
// printed in this terminal, so the confirm and manage pages can be tried.
const newsletterDeps = {
  store: createMemoryNewsletterStore(),
  // Declared further down; read when a request comes in.
  get outreachStore() { return outreachStore; },
  now: () => Date.now(),
  log: (m) => console.log(`[newsletter mock] ${m}`),
  send: async (kind, sub) => {
    const link = kind === 'confirm' ? confirmUrl(SITE, sub.token, sub.language) : manageUrl(SITE, sub.token, sub.language);
    console.log(`[newsletter mock] ${kind} email to ${sub.email}: ${link}`);
  },
};

module.exports = function setupRegistrationMock(app) {
  app.get('/.auth/me', (req, res) => res.json({ clientPrincipal: mockEmail === 'none' ? null : { identityProvider: 'aad', userDetails: mockEmail, userRoles: ['anonymous', 'authenticated'] } }));
  app.get('/.auth/login/aad', (req, res) => res.redirect(req.query.post_login_redirect_uri || '/'));
  app.get('/.auth/logout', (req, res) => res.redirect(req.query.post_logout_redirect_uri || '/'));
  app.get('/api/checkin/me', async (req, res) => send(res, await checkinDesk.whoAmI({ store, principal: mockPrincipal() })));
  app.get('/api/checkin/attendees', async (req, res) => send(res, await checkinDesk.listAttendees({ store, principal: mockPrincipal(), number: req.query.number || '' })));
  app.post('/api/checkin/attendees/:id', async (req, res) => send(res, await checkinDesk.updateAttendee({ store, principal: mockPrincipal(), id: req.params.id, body: await readJson(req) })));
  app.post('/api/checkin/attendees/:id/details', async (req, res) => send(res, await checkinDesk.correctDetails({ store, principal: mockPrincipal(), id: req.params.id, body: await readJson(req) })));
  app.get('/api/checkin/activity', async (req, res) => send(res, await checkinDesk.listActivity({ store, principal: mockPrincipal(), mine: req.query.mine === '1' })));
  app.post('/api/checkin/items/:id', async (req, res) => send(res, await checkinDesk.updateItemLine({ store, principal: mockPrincipal(), id: req.params.id, body: await readJson(req) })));

  app.get('/api/registration/items/:id/photo', async (req, res) => {
    const result = await getItemPhoto({ store, id: req.params.id, size: req.query.size, log });
    if (result.status !== 200) return res.status(result.status).end();
    return res.set({ 'Content-Type': result.contentType, 'Cache-Control': 'public, max-age=3600' }).send(result.body);
  });
  app.get('/api/registration/catalog', async (req, res) => send(res, await getCatalog({ config, store, log })));
  app.get('/api/conference/worship', async (req, res) => send(res, await getWorshipAid({ config, store, log })));
  app.get('/api/conference/programme', async (req, res) => send(res, await getProgramme({ config, store, log })));
  app.get('/api/website/status', async (req, res) => send(res, await website.getWebsiteStatus({ config, store, stripe, log })));
  app.get('/api/website/content', async (req, res) => send(res, await website.getWebsiteContent({ store, log })));

  app.post('/api/registration/orders', async (req, res) => {
    const body = await readJson(req);
    if (!body) return res.status(400).json({ code: 'invalid_json' });
    return send(res, await createOrder({ config, stripe, store, body, log }));
  });

  app.post('/api/registration/orders/:number/cancel', async (req, res) => {
    const body = await readJson(req);
    return send(res, await cancelOrder({ stripe, store, number: req.params.number, sessionId: body?.session || '', log }));
  });

  app.get('/api/registration/orders/:number', async (req, res) => send(res, await getOrderStatus({
    config, stripe, store, sendConfirmation, number: req.params.number, sessionId: req.query.session, log,
  })));

  const nl = (run) => async (req, res) => send(res, await run({ ...newsletterDeps, body: await readJson(req) }));
  app.post('/api/newsletter/subscribe', nl(newsletter.subscribe));
  app.post('/api/newsletter/profile', nl(newsletter.saveProfile));
  app.post('/api/newsletter/resend', nl(newsletter.resend));
  app.post('/api/newsletter/confirm', nl(newsletter.confirm));
  app.post('/api/newsletter/preferences', nl(newsletter.savePreferences));
  app.post('/api/newsletter/unsubscribe', nl(newsletter.unsubscribe));
  app.post('/api/newsletter/resubscribe', nl(newsletter.resubscribe));
  app.get('/api/newsletter/preferences', async (req, res) => send(res, await newsletter.getPreferences({ ...newsletterDeps, token: req.query.token })));

  // Membership and volunteering: the real server code on in-memory lists, with the committee's
  // starting fees and settings. A member with dues due (dues@example.org) can ask for a dues link.
  const md = (run) => async (req, res) => send(res, await run({ ...membershipDeps, now: new Date(), body: await readJson(req) }));
  app.get('/api/membership/fees', async (req, res) => send(res, await members.getFees({ ...membershipDeps, now: new Date() })));
  app.post('/api/membership/join', md(members.join));
  app.get('/api/membership/members/:number', async (req, res) => send(res, await members.getMemberStatus({
    ...membershipDeps, now: new Date(), number: req.params.number, sessionId: req.query.session,
  })));
  app.post('/api/membership/dues-link', md(members.sendDuesLink));
  app.get('/api/membership/dues', async (req, res) => send(res, await members.getDues({ ...membershipDeps, now: new Date(), token: req.query.link })));
  app.post('/api/membership/dues', md(members.payDues));
  app.post('/api/volunteer/applications', md(members.applyToVolunteer));

  // Outreach by region on in-memory lists. Volunteer applications open only in the Northeast and
  // South by default, so "Notify me" can be tried (OUTREACH_MOCK_VOLUNTEER=Nationwide to open it).
  app.get('/api/outreach', async (req, res) => send(res, await outreach.getOutreach({ store: outreachStore })));
  app.post('/api/outreach/notify', async (req, res) => {
    const result = await outreach.notifyMe({ store: outreachStore, body: await readJson(req) });
    console.log(`[outreach mock] notify me: ${JSON.stringify(outreachStore.notify[outreachStore.notify.length - 1] || {})}`);
    send(res, result);
  });
  app.post('/api/membership/tasks', md(members.runTasks));
};

const membershipStore = createMemoryMembershipStore({
  fees: [
    { type: 'Individual', registrationFee: 20, annualDues: 10, status: 'Published' },
    { type: 'Group 2 to 100', registrationFee: 200, annualDues: null, status: 'Published' },
    { type: 'Group more than 100', registrationFee: 300, annualDues: null, status: 'Published' },
  ],
  settings: (process.env.MEMBERSHIP_MOCK_SETTINGS || '').split(';').filter(Boolean).map((pair) => {
    const [name, value] = pair.split('=');
    return { name, value };
  }),
  members: [{
    number: 'NAACUS-M-DUES42', type: 'Individual', status: 'Dues due', firstName: 'Joseph', lastName: 'Okafor',
    email: 'dues@example.org', language: 'en', duesPaidThrough: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
  }],
});
const outreachStore = createMemoryOutreachStore({
  availability: process.env.OUTREACH_MOCK_VOLUNTEER === 'Nationwide' ? null
    : [{ program: 'Volunteer applications', scope: 'Regions', regions: ['Northeast', 'South'] }],
});
const membershipDeps = {
  config: { siteUrl: SITE },
  stripe,
  store: membershipStore,
  outreach: outreachStore,
  testMode: true,
  log: (m) => console.log(`[membership mock] ${m}`),
  send: createMembershipMailer(async (_, req) => {
    const m = req.body.message;
    const link = (m.body.content.match(/href="([^"]*(?:dues-registration\?link|ministries)[^"]*)"/) || [])[1];
    console.log(`[membership mock] email "${m.subject}" to ${m.toRecipients[0].emailAddress.address}${link ? `: ${link.replace(/&amp;/g, '&')}` : ''}`);
    if (!mailDir) return;
    const dir = path.join(mailDir, `members-${Date.now()}`);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'email.html'), `<p><b>${m.subject}</b></p>${m.body.content}`);
    (m.attachments || []).forEach((a) => fs.writeFileSync(path.join(dir, a.name), Buffer.from(a.contentBytes, 'base64')));
  }, { from: 'local@example.org', replyTo: 'info@naacus.org', siteUrl: SITE, testMode: true }),
};

