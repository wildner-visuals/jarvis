/* Service Worker: macht das Cockpit offline nutzbar. Bei Änderungen an Dateien VERSION erhöhen. */
const VERSION = 'v36';
const CACHE = 'hub-lougenuss-cockpit-' + VERSION;
const FILES = ['feinschliff.js', 'szene.js', 'passwort-auge.js', 'update-sofort.js', './', 'index.html', 'style.css', 'cloud.js', 'app.js', 'kalender.js', 'mengen.js', 'groesse.js', 'kopf.svg', 'zoomsperre.js', 'hilfe.js', 'news.js', 'push.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('hub-lougenuss-cockpit-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
});

// --- Web-Push (gemeinsam) ---
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) {}
  event.waitUntil(self.registration.showNotification(d.title || 'Nachricht', { body: d.text || '', data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow('./'));
});
