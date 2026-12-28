/* The check-in app's offline worker (public/checkin-sw.js), run with a fake network and cache. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load(network) {
  const handlers = {};
  const store = new Map();
  const cache = {
    match: async (req) => store.get(typeof req === 'string' ? req : new URL(req.url).pathname),
    put: async (req, res) => { store.set(new URL(req.url).pathname, res); },
    keys: async () => [...store.keys()],
    delete: async (k) => store.delete(k),
  };
  const res = (body) => ({ ok: true, body, clone() { return res(body); } });
  const self = { location: { origin: 'https://www.naacus.org' }, addEventListener: (type, fn) => { handlers[type] = fn; } };
  const fetch = async (req, init = {}) => { network.calls.push(init.cache); if (!network.up) throw new Error('offline'); return res(network.files[new URL(req.url).pathname]); };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../public/checkin-sw.js'), 'utf8'), {
    self, fetch, URL, Request: class {}, Response: { error: () => ({ ok: false }) }, caches: { open: async () => cache, keys: async () => [] },
  });
  const get = (pathname) => new Promise((resolve) => {
    handlers.fetch({ request: { method: 'GET', mode: 'cors', url: `https://www.naacus.org${pathname}` }, respondWith: (p) => resolve(p) });
  });
  return { get, store };
}

test('labels come from the network first, so a new release never shows last release\'s text', async () => {
  const network = { up: true, files: { '/locales/en/translation.json': 'v1' }, calls: [] };
  const sw = load(network);
  expect((await sw.get('/locales/en/translation.json')).body).toBe('v1');
  expect(network.calls).toEqual(['no-cache']);
  network.files['/locales/en/translation.json'] = 'v2';
  expect((await sw.get('/locales/en/translation.json')).body).toBe('v2');
});

test('offline, the labels saved last time are used', async () => {
  const network = { up: true, files: { '/locales/fr/translation.json': 'fr' }, calls: [] };
  const sw = load(network);
  await sw.get('/locales/fr/translation.json');
  await new Promise((r) => { setTimeout(r, 0); });
  network.up = false;
  expect((await sw.get('/locales/fr/translation.json')).body).toBe('fr');
});
