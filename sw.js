/* Netz zuerst, Cache nur als Rückfall. Daten (Supabase) werden nie gecacht. */
const CACHE = 'jarvis-v158';
const FILES = ['held.js', 'held.css', 'habit-fenster.js', 'habit-fenster.css', 'feinschliff.js', 'passwort-auge.js', 'update-sofort.js', './', 'index.html', 'style.css', 'config.js', 'sprache.js', 'plus.js', 'hub.js', 'heute-apps.js', 'sichten.js', 'stapel.js', 'rechner.js', 'apps/kochbuch/mengen.js', 'zurueck.js', 'klappen.js', 'programm.js', 'app.js', 'zoomsperre.js', 'szene.js', 'anpassen.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  // Symbole der Kacheln, damit das Dashboard auch ohne Netz vollständig ist
  ...['todo', 'habit', 'anouk', 'meinbaby', 'kochbuch', 'vergissmeinnicht', 'haus', 'bugoutbag'].map(a => 'apps/' + a + '/icons/icon-192.png'),
  // QR-Codes zum Vorzeigen, auch ohne Netz
  ...['todo', 'habit', 'anouk', 'meinbaby', 'kochbuch', 'vergissmeinnicht', 'haus', 'bugoutbag', 'fuerdich', 'unterstuetzung', 'bucketshot', 'wochenbild', 'levelirl', 'rauchfrei', 'lager', 'lougenuss', 'finanzrechner', 'tagebuch', 'prompter', 'gesten', 'kammer', 'arbeitsbuch', 'w-lougenuss', 'w-wildner', 'w-fabrik', 'w-eisberg', 'w-arbeitsbuch', 'w-cockpit-tinkerbell', 'w-cockpit-gast', 'w-kanaele', 'w-roblox', 'w-lds', 'w-lokal'].map(a => 'qr/' + a + '.png')];

// „reload“: sonst landen bis zu 10 Minuten alte Dateien aus dem Browser-Speicher im neuen Offline-Stand
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
  // Netz zuerst. Antwortet es nach 2,5 s noch nicht (schwaches Netz), kommt der Stand aus dem Speicher.
  const netz = fetch(e.request, { cache: 'no-cache' })
    .then(res => {
      // Ohne „?…“ ablegen, sonst bleibt bei data.json?<Zeit> für immer der älteste Stand der Rückfall
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(url.search ? url.origin + url.pathname : e.request, copy)); }
      return res;
    });
  const gespeichert = () => caches.match(e.request, { ignoreSearch: true });
  const zuLangsam = new Promise(fertig => setTimeout(fertig, 2500)).then(gespeichert).then(t => t || netz);
  e.respondWith(Promise.race([netz, zuLangsam]).catch(gespeichert));
  e.waitUntil(netz.catch(() => {}));
});
