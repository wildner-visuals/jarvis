/* Service Worker: macht die App offline nutzbar. Bei Änderungen an Dateien VERSION erhöhen. */
const VERSION = 'v17';
const CACHE = 'hub-meinbaby-' + VERSION;
const FILES = ['szene.js', 'feinschliff.js', 'passwort-auge.js', 'update-sofort.js', './', 'index.html', 'style.css', 'kopf.svg', 'gruppe.js', 'app.js', 'wachsen.js', 'essen.js', 'kalender.js', 'news.js', 'hilfe.js', 'ziehen.js', 'zoomsperre.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('hub-meinbaby-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Netz zuerst, Speicher nur als Rückfall – so kommt jede Änderung sofort an.
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
});
