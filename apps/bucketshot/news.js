/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-18-drehliste-fein';
  const TITLE = 'Neu: Bucket Shot';
  const NEWS = [
    ['Feinschliff:', 'Knöpfe reagieren beim Antippen, Überschriften brechen sauberer um, Support und Account verdecken beim Scrollen nichts mehr und die Anmeldung trägt die Farbe der App.'],
    ['Drehliste teilen:', 'Die offenen Shots als Text, nach Kategorie und Ort sortiert.'],
    ['Als Vorlage kopieren:', 'Ein Projekt mit denselben Shots, alle wieder offen, für die nächste Reise.'],
    ['Was drehe ich jetzt?', 'Ein Tipp zieht dir einen offenen Shot, wenn du nicht weißt, womit du anfangen sollst.'],
    ['Filmstreifen:', 'Jedes Projekt zeigt auf der Startseite die nächsten offenen Motive und den Fortschritt in Prozent.'],
    ['Shot-Ideen:', 'Die Vorschläge zum Ankreuzen werden wieder richtig angezeigt.'],
    ['Aufgeräumt:', 'Ruhigere Farben in den Skizzen, klarere Auswahl, und „Speichern“ bleibt in langen Fenstern immer sichtbar.'],
  ];
  const KEY = 'bucketshot.news';
  try { if (localStorage.getItem(KEY) === NEWS_ID) return; } catch (e) { return; }
  const el = (tag, style, text) => { const n = document.createElement(tag); if (style) n.style.cssText = style; if (text) n.textContent = text; return n; };
  // Gleiche Klassen wie die übrigen Fenster
  const back = el('div', 'z-index:30'); back.className = 'overlay';
  const card = el('div'); card.className = 'sheet neuig'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', TITLE);
  const griff = el('div'); griff.className = 'griff';
  card.append(griff, el('h2', '', TITLE));
  NEWS.forEach(([k, v]) => { const p = el('p'); p.append(el('strong', '', k + ' '), document.createTextNode(v)); card.append(p); });
  const ok = el('button', '', 'Alles klar'); ok.className = 'btn primary';
  ok.addEventListener('click', () => { try { localStorage.setItem(KEY, NEWS_ID); } catch (e) {} back.remove(); });
  card.append(ok); back.append(card); document.body.append(back);
})();
