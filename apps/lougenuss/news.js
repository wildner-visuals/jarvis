/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-22-pruefung';
  const TITLE = 'Neu im Lougenuss-Cockpit';
  const NEWS = [
    ['Nichts geht verloren:', 'Ohne Name oder Datum speichert die App nicht mehr, und bevor deine Eingaben weg wären, fragt sie dich.'],
    ['Lieferung vergessen?', 'Ist ein Liefertag vorbei und das Projekt nicht „Geliefert“, steht es zwei Wochen auf „Heute“.'],
    ['Rechnungen:', 'Die Zeilen ergeben jetzt auf den Cent die Summe, und du wirst bei doppelter Nummer gewarnt.']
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
