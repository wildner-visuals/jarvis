/* Netz zuerst, Cache nur als Rückfall. Daten (Supabase) werden nie gecacht. */
const CACHE = 'jarvis-v12';
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'sprache.js', 'plus.js', 'hub.js', 'zurueck.js', 'app.js', 'zoomsperre.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('jarvis-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
/* Push-Nachrichten vom Mac anzeigen; Tipp darauf öffnet die App */
self.addEventListener('push', e => {
  let daten = {};
  try { daten = e.data ? e.data.json() : {}; } catch (err) { daten = { text: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(daten.titel || 'Jarvis', {
    body: daten.text || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'jarvis'
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(fenster => {
    const offen = fenster.find(f => f.url.includes('jarvis'));
    return offen ? offen.focus() : clients.openWindow('./');
  }));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' })
    .then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
