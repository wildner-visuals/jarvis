/* Macht das Arbeitsbuch ohne Internet öffnbar. Erst Netz, sonst Speicher. Bei Änderungen VERSION erhöhen. */
const VERSION = 'v10';
const CACHE = 'hub-arbeitsbuch-' + VERSION;
const FILES = ['feinschliff.js', 'szene.js', 'zoomsperre.js', './', 'index.html', 'cloud.js', 'passwort-auge.js', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('hub-arbeitsbuch-') && x !== CACHE).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then(c => c.put(e.request, kopie)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || caches.match('index.html'))));
});
