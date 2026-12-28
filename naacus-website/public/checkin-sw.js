/* Check-in app (www.naacus.org/2027/checkin): keeps the app's screens on the phone so it opens
   at once on weak Wi-Fi. Check-in data is never cached: /api and /.auth always go to the network,
   and the page shows "Offline" when they can't be reached. Registered with scope /2027/checkin. */
const SHELL = 'naacus-checkin-shell-v2';
const ASSETS = 'naacus-checkin-assets-v2';
const MAX_ASSETS = 80;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.add(new Request('/index.html', { cache: 'reload' }))).then(() => self.skipWaiting()));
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
      if (res.ok) caches.open(SHELL).then((c) => c.put('/index.html', res.clone()));
      return res;
    }).catch(() => caches.match('/index.html')));
    return;
  }

  // Scripts, styles, fonts, icons, translations: the saved copy at once, refreshed in the background.
  if (/^\/(static|locales|icons|fonts)\//.test(url.pathname) || url.pathname === '/checkin-manifest.json') {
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
