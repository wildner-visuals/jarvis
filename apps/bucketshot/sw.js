// Version erhöhen, wenn sich Dateien ändern
const VERSION = 'hub-bucketshot-v33';
const FILES = ['szene.js', 'feinschliff.js', 'gruppe.js', 'update-sofort.js', './', 'hilfe.js', 'ziehen.js', 'push.js', 'zoomsperre.js', 'index.html', 'style.css', 'app.js', 'fotos.js', 'sprache.js', 'bilder.js', 'news.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Nur eigene Speicher löschen, alle Apps teilen sich dieselbe Adresse
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hub-bucketshot-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Eigene Dateien: erst aus dem Netz, sonst aus dem Speicher.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' }).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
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
