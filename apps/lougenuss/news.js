/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-18-kopie-vorjahr-fein';
  const TITLE = 'Neu im Lougenuss-Cockpit';
  const NEWS = [
    ['Feinschliff:', 'Knöpfe reagieren beim Antippen, Überschriften brechen sauberer um und alles ist mit der Tastatur besser zu sehen.'],
    ['Als Kopie anlegen:', 'Jedes Angebot und jede Rechnung lässt sich als Kopie mit neuer Nummer anlegen.'],
    ['Vorjahr:', 'Auf der Startseite steht der Umsatz des Vorjahres neben dem aktuellen.'],
    ['Umsatz je Monat:', 'In der Auswertung zeigt ein Diagramm, in welchen Monaten Geld eingegangen ist.'],
    ['Überfällige Rechnungen:', 'Nach deiner Mahnfrist (Einstellungen) schlägt das Cockpit eine Erinnerung vor. Verschickt wird nichts von allein.'],
    ['Neues Aussehen:', 'Blüte als Symbol wie auf deiner Website, dazu eine dunkle Ansicht, die dem Handy folgt.']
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
