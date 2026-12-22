// Service worker: keeps a copy of every app file so the app opens offline.
// Bump CACHE whenever you change any file, so phones pick up the new version.

const CACHE = 'decks-v3';
const FILES = [
  './', './index.html', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './fonts/cinzel-latin-600-normal.woff2',
  './fonts/cormorant-garamond-latin-500-normal.woff2',
  './fonts/cormorant-garamond-latin-600-normal.woff2',
  './css/base.css', './css/cards.css', './css/table.css', './css/screens.css',
  './js/app.js', './js/db.js', './js/store.js', './js/engine.js', './js/random.js',
  './js/backup.js', './js/cards.js', './js/emblems.js', './js/gestures.js', './js/ui.js',
  './js/screens/home.js', './js/screens/folder.js', './js/screens/tiles.js',
  './js/screens/table.js', './js/screens/combo-table.js',
  './js/screens/deck-editor.js', './js/screens/card-editor.js', './js/screens/paste-list.js',
  './js/screens/combo-editor.js', './js/screens/settings.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// Cache first, then network. Navigations fall back to the app page.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) =>
      hit || fetch(e.request).catch(() => (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
