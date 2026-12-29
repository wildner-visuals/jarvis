// Version erhöhen, wenn sich Dateien ändern
const VERSION = 'hub-tagebuch-v24';
const FILES = ['feinschliff.js', 'szene.js', 'update-sofort.js', './', 'hilfe.js', 'ziehen.js', 'index.html', 'style.css', 'logic.js', 'app.js', 'fotos.js', 'gruppe.js', 'news.js', 'zoomsperre.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hub-tagebuch-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Eigene Dateien: erst aus dem Netz, sonst aus dem Speicher. Einträge liegen nie im Cache.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' }).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
