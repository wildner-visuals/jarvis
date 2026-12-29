// Gelesen wird nur der eigene, aktuelle Speicher. Warum: caches.match() ohne Namen nimmt den ältesten, auch eine alte Fassung.
// Netz zuerst, Cache nur als Offline-Reserve. Nur eigene Dateien, nie Daten aus der Datenbank.
const C='hub-prompter-v17';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','style.css','config.js','daten.js','app.js','szene.js', 'feinschliff.js','zoomsperre.js','manifest.webmanifest','icon.png'].map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k.startsWith('hub-prompter-')&&k!==C).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.open(C).then(c=>c.match(e.request))))});
