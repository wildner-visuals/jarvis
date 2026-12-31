// Version erhöhen, wenn sich Dateien ändern
const VERSION = 'hub-gesten-v3';
const FILES = ['./', 'index.html', 'style.css', 'gesten.js', 'figur.js', 'app.js', 'hilfe.js', 'zoomsperre.js', 'update-sofort.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hub-gesten-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Erst aus dem Speicher (unterwegs oft schlechtes Netz), im Hintergrund erneuern.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const alt = await c.match(e.request, { ignoreSearch: true });
    const neu = fetch(e.request.url, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (alt) { e.waitUntil(neu.catch(() => {})); return alt; }
    return neu;
  }));
});
