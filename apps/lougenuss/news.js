/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-22-hintergrund';
  const TITLE = 'Neu im Lougenuss-Cockpit';
  const NEWS = [
    ['Lebendiger Hintergrund:', 'Im Hintergrund fallen Blüten und Puderzucker.'],
    ['Mehrwertsteuer:', 'Den Satz kannst du jetzt unter „Einstellungen“ wählen, zum Beispiel 7 %.'],
    ['Alte Belege', 'behalten ihren Satz. Der neue gilt für alles, was du ab jetzt anlegst.']
  ];
  const KEY = 'lougenuss-cockpit.news';
  try { if (localStorage.getItem(KEY) === NEWS_ID) return; } catch (e) { return; }
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const back = el('div', 'news-hg');
  const card = el('div', 'news-blatt');
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', TITLE);
  const list = el('ul');
  NEWS.forEach(([head, text]) => { const li = el('li'); li.append(el('b', '', head), ' ' + text); list.append(li); });
  const ok = el('button', 'primary', 'Verstanden'); ok.type = 'button';
  ok.addEventListener('click', () => { localStorage.setItem(KEY, NEWS_ID); back.remove(); });
  card.append(el('div', 'news-griff'), el('h2', '', TITLE), list, ok);
  back.append(card);
  document.body.append(back);
  ok.focus();
})();
