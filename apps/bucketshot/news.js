/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2027-01-01-fluessig';
  const TITLE = 'Neu: Bucket Shot';
  const NEWS = [
    ['Flüssiger:', 'Der Hintergrund läuft beim Scrollen und Tippen weiter, ohne zu stocken.'],
    ['Stand:', 'Beim Scrollen siehst du oben immer, wie viele Shots schon im Kasten sind.'],
    ['Abhaken:', 'Ein Punkt fliegt vom Haken nach oben zum Stand.'],
    ['Alles gedreht?', 'Dann steht oben „Alles im Kasten“ mit Haken.'],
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
