/* Neue Version sofort übernehmen: nach einem Update einmal neu laden,
   aber nicht mitten in einer Eingabe. Eigene Datei, damit jede App sie gleich hat. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  // Nur wenn schon vorher ein Service Worker die Seite steuerte, ist es ein Update (nicht die Erstinstallation)
  // Beim ersten Öffnen aus Jarvis steuert dessen Service Worker die Seite, das ist kein Update dieser App
  const steuert = navigator.serviceWorker.controller;
  let hatteSchonEine = !!steuert && steuert.scriptURL === new URL('sw.js', document.baseURI).href;
  let neuGeladen = false;
  const tippt = () => {
    const a = document.activeElement;
    return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Erstinstallation: ab jetzt ist jeder weitere Wechsel ein Update (die Seite kann tagelang offen bleiben)
    if (!hatteSchonEine) { hatteSchonEine = (navigator.serviceWorker.controller || {}).scriptURL === new URL('sw.js', document.baseURI).href; return; }
    if (neuGeladen) return;
    neuGeladen = true;
    if (!tippt()) return location.reload();
    // Nachsehen statt auf „focusout“ warten: das bleibt aus, wenn das Feld mit seiner Seite verschwindet
    const warten = setInterval(() => { if (!tippt()) { clearInterval(warten); location.reload(); } }, 1000);
  });
})();
