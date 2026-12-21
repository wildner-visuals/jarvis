/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-18-alarm-notruf-fein';
  const TITLE = 'Neu: Bug-Out-Bag';
  const NEWS = [
    ['Feinschliff:', 'Knöpfe reagieren beim Antippen, Überschriften brechen sauberer um, Support und Account verdecken beim Scrollen nichts mehr und die Anmeldung trägt die Farbe der App.'],
    ['Bei Alarm mitnehmen:', 'Eine kurze Liste zum Abhaken auf der Übersicht, was du beim Gehen schnappst.'],
    ['Notrufnummern:', 'Die wichtigsten Nummern stehen unten auf der Übersicht, zum Antippen.'],
    ['Kurzer Check:', 'Ein Tipp zieht drei Dinge aus deinem Rucksack, die du kurz prüfst.'],
    ['Neue Farbe:', 'Oliv statt Orange, auch beim Symbol. Gelb und Rot bedeuten jetzt nur noch: bald oder schon abgelaufen.'],
  ];
  const KEY = 'bugoutbag.news';
  try { if (localStorage.getItem(KEY) === NEWS_ID) return; } catch (e) { return; }
  const el = (tag, style, text) => { const n = document.createElement(tag); if (style) n.style.cssText = style; if (text) n.textContent = text; return n; };
  const back = el('div', 'position:fixed;inset:0;z-index:30;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px');
  const card = el('div', 'max-width:420px;width:100%;max-height:85vh;overflow:auto;background:var(--surface,#fbfaf5);color:var(--fg,#262519);border-radius:22px;padding:22px 20px;font:15px/1.45 system-ui,sans-serif');
  card.append(el('h2', 'margin:0 0 12px;font-size:1.2rem', TITLE));
  NEWS.forEach(([k, v]) => { const p = el('p', 'margin:0 0 10px'); p.append(el('strong', '', k + ' '), document.createTextNode(v)); card.append(p); });
  const ok = el('button', 'width:100%;margin-top:6px;padding:13px;border:0;border-radius:14px;background:#a85a17;color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer', 'Alles klar');
  ok.addEventListener('click', () => { try { localStorage.setItem(KEY, NEWS_ID); } catch (e) {} back.remove(); });
  card.append(ok); back.append(card); document.body.append(back);
})();
