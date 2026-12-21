/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-18-jahr-erinnerung-fein';
  const TITLE = 'Neu in der Anouk-App';
  const NEWS = [
    ['Feinschliff:', 'Knöpfe reagieren beim Antippen, Überschriften brechen sauberer um und alles ist mit der Tastatur besser zu sehen.'],
    ['Wochenfotos im Jahr:', 'Auf der Startseite siehst du, wie viele Wochenfotos du dieses Jahr schon gemacht hast.'],
    ['Vor einem Jahr:', 'Hast du an einem Tag schon mal eine Erinnerung geschrieben, zeigt die Startseite sie am selben Tag des Jahres wieder.'],
    ['Lebenstag:', 'Oben siehst du, der wievielte Lebenstag heute ist und wann der nächste Monatstag kommt.'],
    ['Ruhigeres Blau:', 'Das Gelb ist weg, App und Symbol sind jetzt durchgehend blau.'],
    ['Abends besser lesbar:', 'Im Dunkelmodus siehst du wieder, was gerade dran ist, und die Datumsfelder sind hell genug.'],
  ];
  const KEY = 'anouk.news';
  try { if (localStorage.getItem(KEY) === NEWS_ID) return; } catch (e) { return; }
  const el = (tag, style, text) => { const n = document.createElement(tag); if (style) n.style.cssText = style; if (text) n.textContent = text; return n; };
  const back = el('div', 'position:fixed;inset:0;z-index:30;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px');
  const card = el('div', 'max-width:420px;width:100%;max-height:85vh;overflow:auto;background:var(--card,#fff);color:var(--text,#1d2a35);border-radius:22px;padding:22px 20px;font:15px/1.45 system-ui,sans-serif');
  card.append(el('h2', 'margin:0 0 12px;font-size:1.2rem', TITLE));
  NEWS.forEach(([k, v]) => { const p = el('p', 'margin:0 0 10px'); p.append(el('strong', '', k + ' '), document.createTextNode(v)); card.append(p); });
  const ok = el('button', 'width:100%;margin-top:6px;padding:13px;border:0;border-radius:14px;background:var(--accent,#2b3a4a);color:var(--accent-t,#fff);font:700 16px system-ui,sans-serif;cursor:pointer', 'Alles klar');
  ok.addEventListener('click', () => { try { localStorage.setItem(KEY, NEWS_ID); } catch (e) {} back.remove(); });
  card.append(ok); back.append(card); document.body.append(back);
})();
