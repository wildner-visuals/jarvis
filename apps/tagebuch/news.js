/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-18-stimmung-fein';
  const TITLE = 'Neu im Tagebuch';
  const NEWS = [
    ['Feinschliff:', 'Knöpfe reagieren beim Antippen, Überschriften brechen sauberer um und alles ist mit der Tastatur besser zu sehen.'],
    ['Stimmung filtern:', 'Über der Liste kannst du nach einer Stimmung filtern, zum Beispiel nur die fröhlichen Tage.'],
    ['Diese Woche:', 'Auf der Startseite siehst du die Stimmung der letzten 7 Tage auf einen Blick.'],
    ['Jahr in Farben', 'Unter deinen Einträgen kannst du aufklappen, wie dein Jahr gestimmt war: ein Kästchen je Tag.'],
    ['Ruhigeres Dunkel:', 'Flieder und Pflaume statt Rosa, dazu ein neues App-Symbol.'],
    ['Liste auf einen Blick:', 'Der Tag steht groß neben jedem Eintrag. Drucken findest du jetzt neben der Suche.'],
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
