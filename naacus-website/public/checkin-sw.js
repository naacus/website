/* Check-in app (www.naacus.org/2027/checkin): keeps the app's screens on the phone so it opens
   at once on weak Wi-Fi. Check-in data is never cached: /api and /.auth always go to the network,
   and the page shows "Offline" when they can't be reached. Registered with scope /2027/checkin. */
// Keep these names: a new name drops the saved copies, and the app couldn't start offline until
// the next online visit. Icons and other assets refresh in the background on every visit anyway.
const SHELL = 'naacus-checkin-shell-v1';
const ASSETS = 'naacus-checkin-assets-v1';
const MAX_ASSETS = 80;
// The app's own page (scripts/checkin-page.js): it carries the check-in app's install details.
const PAGE = '/checkin.html';

// The page, the scripts and styles it loads, and both languages' text are saved at install, so the installed app starts
// offline even if it is never opened online after an update.
async function precache() {
  const page = await fetch(new Request(PAGE, { cache: 'reload' }));
  if (!page.ok) throw new Error(`${PAGE}: ${page.status}`);
  const html = await page.clone().text();
  const assets = await caches.open(ASSETS);
  // The scripts and styles this page needs: any failure stops the install, and the version
  // already installed keeps working.
  const built = [...new Set([...html.matchAll(/(?:src|href)="(\/static\/[^"]+)"/g)].map((m) => m[1]))];
  await assets.addAll(built.map((path) => new Request(path, { cache: 'reload' })));
  // Nice to have offline (each refreshes on the next visit too).
  await Promise.all([
    '/checkin-manifest.json', '/icons/checkin-bar-96.png', '/icons/checkin-192.png',
    // Every label: the page loaded its language before this worker was in control.
    '/locales/en/translation.json', '/locales/fr/translation.json',
  ].map((path) => assets.add(new Request(path, { cache: 'reload' })).catch(() => {})));
  // Only now the page that needs them.
  await (await caches.open(SHELL)).put(PAGE, page);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('naacus-checkin-') && k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ASSETS)).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.auth/')) return;

  // The page itself: network first (new releases show at once), the saved copy when offline.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((res) => {
      if (res.ok) caches.open(SHELL).then((c) => c.put(PAGE, res.clone()));
      return res;
    }).catch(() => caches.match(PAGE)));
    return;
  }

  // Labels: network first, so a new release never shows with last release's text (its new labels
  // would show as their keys); the saved copy only when offline. 'no-cache' makes the browser ask the
  // server too: the label files keep one name across releases, so its own cache could be stale.
  if (url.pathname.startsWith('/locales/')) {
    event.respondWith(caches.open(ASSETS).then((cache) => fetch(request, { cache: 'no-cache' }).then((res) => {
      if (res.ok) cache.put(request, res.clone()).then(() => trim(cache));
      return res;
    }).catch(() => cache.match(request).then((saved) => saved || Response.error()))));
    return;
  }

  // Scripts, styles, fonts, icons: the saved copy at once, refreshed in the background (scripts and
  // styles have a new name each release, so a saved one is always the right one).
  if (/^\/(static|icons|fonts)\//.test(url.pathname) || url.pathname === '/checkin-manifest.json') {
    event.respondWith(caches.open(ASSETS).then(async (cache) => {
      const saved = await cache.match(request);
      const fresh = fetch(request).then((res) => {
        if (res.ok) cache.put(request, res.clone()).then(() => trim(cache));
        return res;
      }).catch(() => saved);
      return saved || fresh;
    }));
  }
});
