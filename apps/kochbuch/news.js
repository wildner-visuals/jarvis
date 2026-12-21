/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-18-schnell-zufall-fein';
  const TITLE = 'Neu im Kochbuch';
  const NEWS = [
    ['Feinschliff:', 'Knöpfe reagieren beim Antippen, Überschriften brechen sauberer um, Support und Account verdecken beim Scrollen nichts mehr und die Anmeldung trägt die Farbe der App.'],
    ['Was koche ich heute?', 'Der Würfel bei den Rezepten zieht ein Rezept aus deiner Sammlung.'],
    ['Bis 30 Minuten:', 'Ein Tipp zeigt nur Rezepte, die höchstens eine halbe Stunde dauern.'],
    ['Nach Gängen:', 'Auf der Einkaufsliste sortiert ein Tipp alles nach Obst & Gemüse, Kühlregal, Brot und so weiter.'],
    ['Neue Farbe:', 'Das Kochbuch ist jetzt kräutergrün statt orange, mit passendem Symbol und ruhigerem Dunkelmodus.'],
  ];
  const KEY = 'kochbuch.news';
  try { if (localStorage.getItem(KEY) === NEWS_ID) return; } catch (e) { return; }
  const el = (tag, style, text) => { const n = document.createElement(tag); if (style) n.style.cssText = style; if (text) n.textContent = text; return n; };
  const back = el('div', 'position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center');
  const card = el('div', 'box-sizing:border-box;width:100%;max-width:560px;max-height:85vh;overflow:auto;background:var(--card,#fff);color:var(--text,#1a2520);border-radius:24px 24px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom));font:15px/1.45 -apple-system,system-ui,sans-serif;animation:nUp .26s cubic-bezier(.2,.8,.2,1)');
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', TITLE);
  const st = el('style'); st.textContent = '@keyframes nUp{from{transform:translateY(40px);opacity:0}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}';
  card.append(el('h2', 'margin:0 0 12px;font-size:19px', '✨ ' + TITLE));
  NEWS.forEach(([k, v]) => { const p = el('p', 'margin:0 0 10px'); p.append(el('strong', '', k + ' '), document.createTextNode(v)); card.append(p); });
  const ok = el('button', 'width:100%;min-height:50px;margin-top:6px;border:0;border-radius:14px;background:var(--accent,#2f6b4c);color:#fff;font:650 16px -apple-system,system-ui,sans-serif;cursor:pointer', 'Alles klar');
  ok.type = 'button';
  ok.addEventListener('click', () => { try { localStorage.setItem(KEY, NEWS_ID); } catch (e) {} back.remove(); });
  card.append(ok); back.append(st, card); document.body.append(back);
})();
