// Service worker: guarda o app inteiro no aparelho e responde sempre do cache (funciona 100% offline).
// __BUILD__ é trocado pelo identificador do commit no deploy; cada versão tem seu próprio cache, montado de uma vez.
const VERSION = '__BUILD__';
const CACHE = `gastos-${VERSION}`;
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/tokens.css',
  'css/app.css',
  'src/main.js',
  'src/domain/ledger.js',
  'src/domain/messages.js',
  'src/domain/money.js',
  'src/storage/store.js',
  'src/ui/money-input.js',
  'src/ui/screens.js',
  'src/ui/sheet.js',
  'src/ui/toast.js',
  'src/ui/util.js',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gastos-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') return (await cache.match('index.html')) ?? fetch(req);
    return fetch(req);
  })());
});
