/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2027-01-01-fluessig';
  const TITLE = 'Neu im Tagebuch';
  const NEWS = [
    ['Flüssiger:', 'Der Hintergrund läuft beim Scrollen und Tippen weiter, ohne zu stocken.'],
    ['Dein Account:', 'Der Text liegt jetzt in deinem Account in der Cloud, du kommst mit dem Account-Code auf jedem Gerät hinein. Fotos bleiben auf diesem Gerät.'],
    ['Deine Woche:', 'Oben siehst du mit Wochentagen, wann du geschrieben hast und wie es dir ging.'],
    ['Festgehalten:', 'Nach dem Schreiben gibt es einen kleinen Abschluss mit deiner Serie.'],
  ];
  const KEY = 'tagebuch.news';
  try { if (localStorage.getItem(KEY) === NEWS_ID) return; } catch (e) { return; }

  const el = (tag, style, text) => {
    const n = document.createElement(tag);
    if (style) n.style.cssText = style;
    if (text) n.textContent = text;
    return n;
  };
  const back = el('div', 'position:fixed;inset:0;z-index:10000;background:rgba(20,16,28,.6);display:flex;align-items:flex-end;justify-content:center');
  const card = el('div', 'width:100%;max-width:620px;max-height:85vh;overflow:auto;padding:22px 20px calc(20px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:var(--surface);color:var(--fg)');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', TITLE);
  const list = el('ul', 'list-style:disc;margin:0 0 6px;padding-left:22px');
  NEWS.forEach(([head, text]) => {
    const li = el('li', 'margin-bottom:12px');
    li.append(el('b', '', head), ' ' + text);
    list.append(li);
  });
  const ok = el('button', '', 'Verstanden');
  ok.className = 'btn';
  ok.type = 'button';
  ok.addEventListener('click', () => { localStorage.setItem(KEY, NEWS_ID); back.remove(); });
  card.append(el('b', 'display:block;margin-bottom:14px;font-size:19px;text-align:center', TITLE), list, ok);
  back.append(card);
  document.body.append(back);
})();
