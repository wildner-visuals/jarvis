// Version erhöhen, wenn sich Dateien ändern
const VERSION = 'hub-habit-v41';
const FILES = ['held.js', 'held.css', 'szene.js', 'feinschliff.js', 'gruppe.js', 'update-sofort.js', './', 'hilfe.js', 'pushplatz.js', 'ziehen.js', 'index.html', 'style.css', 'app.js', 'push.js', 'zoomsperre.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hub-habit-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Eigene Dateien: erst aus dem Netz (damit Änderungen sofort ankommen), sonst aus dem Speicher.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' }).then((r) => {
      const copy = r.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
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
