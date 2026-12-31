/* „Seite anpassen“: Aussehen und Aufbau von Heute, je Gerät gespeichert. Ohne Auswahl bleibt alles wie gehabt. */
(function () {
  const KEY = 'jarvis.aussehen';
  const lies = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const schreib = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* Speicher voll */ } };
  const KARTEN = [['programm', 'Upload-Kalender', 't-programm'], ['kanaele', 'Heute online', 't-kanaele'], ['kontingent', 'Verbraucht bei Claude', 't-kontingent'], ['heute', 'Termine', 't-heute'], ['braucht', 'Braucht dich', 't-braucht'],
    ['vorschlaege', 'Vorschläge vom Tagesbot', 't-vorschlaege'], ['sitzungen', 'Sitzungen', 't-sitzungen'], ['mac', 'Mac', 't-mac'], ['besuch', 'Besuch', 'besuch-karte'], ['ideen', 'Ideen', 't-ideen', true]]; // true: am Handy erst auf Wunsch
  const KNOEPFE = [['idee-knopf', 'Idee'], ['zeit-knopf', 'Ich habe Zeit'], ['fokus-knopf', 'Fokus']];
  const FARBEN = [['', 'Bernstein', '#e8a24a'], ['petrol', 'Petrol', '#5fa8a0'], ['stahl', 'Stahlblau', '#7f9fc6'], ['moos', 'Moos', '#9db884'], ['eis', 'Eis', '#cfd9df']];
  const $ = (id) => document.getElementById(id);
  let H = null;

  function reihenfolge(v) {
    const ids = KARTEN.map((k) => k[0]), folge = (v.ordnung || []).filter((id) => ids.includes(id));
    // Neue Karten kommen hinter ihren Vorgänger, nicht ans Ende einer alten eigenen Reihenfolge
    ids.forEach((id, i) => { if (!folge.includes(id)) folge.splice(folge.indexOf(ids[i - 1]) + 1, 0, id); });
    return folge;
  }
  const sichtbar = (v, k) => (v.karten || {})[k[0]] ?? !k[3];

  function anwenden() {
    const v = lies(), wurzel = document.documentElement;
    const farbe = FARBEN.find((f) => f[0] && f[0] === v.farbe);
    if (farbe) wurzel.style.setProperty('--lampe', farbe[2]); else wurzel.style.removeProperty('--lampe');
    wurzel.dataset.bild = v.bild || '';
    wurzel.dataset.schrift = v.schrift || '';
    const folge = reihenfolge(v);
    KARTEN.forEach((k) => {
      const e = $(k[2]), wahl = (v.karten || {})[k[0]];
      if (!e) return;
      e.classList.toggle('anp-aus', wahl === false);
      e.classList.toggle('anp-dazu', wahl === true);
      e.style.setProperty('--ordnung', folge.indexOf(k[0]));   // gilt nur am Handy (style.css)
    });
    KNOEPFE.forEach(([id]) => { const e = $(id); if (e) e.classList.toggle('anp-aus', (v.ohne || []).includes(id)); });
  }

  function setze(aendern) {
    const v = lies(); aendern(v); schreib(v); anwenden();
    if (window.JSzene) window.JSzene.setzen({});
    if (H.neu) H.neu();
    const blatt = $('plus-hg').firstElementChild, y = blatt.scrollTop;
    oeffnen(); blatt.scrollTop = y;
  }

  function chip(text, an, tun, name) {
    const b = H.el('button', { type: 'button', class: 'chip' + (an ? ' aktiv' : ''), 'aria-pressed': String(an), text });
    if (name) b.setAttribute('aria-label', name);
    b.addEventListener('click', tun);
    return b;
  }
  const wahl = (titel, feld, v, punkte) => [H.el('h3', { class: 'vk-zwischen', text: titel }),
    H.el('div', { class: 'vk-chips' }, punkte.map(([wert, name]) => chip(name, String(v[feld] || '') === wert, () => setze((n) => { n[feld] = wert; }))))];

  function oeffnen() {
    const v = lies(), folge = reihenfolge(v);
    const zeilen = folge.map((id, i) => {
      const k = KARTEN.find((x) => x[0] === id), an = sichtbar(v, k);
      const schalter = H.el('input', { type: 'checkbox', role: 'switch', 'aria-label': k[1] + ' zeigen' });
      schalter.checked = an;
      schalter.addEventListener('change', () => setze((n) => { n.karten = { ...n.karten, [id]: schalter.checked }; }));
      const pfeil = (d, zeichen, wort) => {
        const b = chip(zeichen, false, () => setze((n) => { const f = folge.slice(); [f[i], f[i + d]] = [f[i + d], f[i]]; n.ordnung = f; }), k[1] + ' ' + wort);
        b.disabled = !folge[i + d];
        return b;
      };
      return H.el('div', { class: 'anp-zeile' }, [H.el('label', null, [schalter, H.el('span', { text: k[1] })]), pfeil(-1, '↑', 'höher'), pfeil(1, '↓', 'tiefer')]);
    });
    const apps = H.el('button', { type: 'button', class: 'knopf zweit breit', text: 'Meine Apps wählen' });
    apps.addEventListener('click', H.apps);
    const zurueck = H.el('button', { type: 'button', class: 'link ruhig', text: 'Alles wie am Anfang' });
    zurueck.addEventListener('click', () => {
      const alt = lies();
      setze((n) => Object.keys(n).forEach((k) => delete n[k]));
      H.toast('Zurückgesetzt.', 'ok', { text: 'Rückgängig', tun: () => setze((n) => Object.assign(n, alt)) });
    });
    H.blatt('Seite anpassen', [
      ...wahl('Farbe', 'farbe', v, FARBEN),
      ...wahl('Himmel im Fenster', 'himmel', v, [['', 'Nach Uhrzeit'], ['morgen', 'Morgen'], ['tag', 'Tag'], ['abend', 'Abend'], ['nacht', 'Nacht']]),
      ...wahl('Fensterbild (Handy)', 'bild', v, [['', 'Groß'], ['klein', 'Klein'], ['aus', 'Aus']]),
      ...wahl('Schrift (Handy)', 'schrift', v, [['', 'Normal'], ['gross', 'Größer']]),
      H.el('h3', { class: 'vk-zwischen', text: 'Knöpfe' }),
      H.el('div', { class: 'vk-chips' }, KNOEPFE.map(([id, name]) => {
        const an = !(v.ohne || []).includes(id);
        return chip(name, an, () => setze((n) => { n.ohne = an ? [...(n.ohne || []), id] : (n.ohne || []).filter((x) => x !== id); }));
      })),
      ...wahl('Zeilen bei „Braucht dich“ (Handy)', 'zeilen', v, [['2', '2'], ['', '3'], ['8', '8']]),
      H.el('h3', { class: 'vk-zwischen', text: 'Karten' }),
      H.el('p', { class: 'sub', text: 'Ein- und ausschalten. Die Reihenfolge gilt am Handy.' }),
      ...zeilen, apps, zurueck
    ]);
  }

  window.JAnpassen = {
    himmel: () => lies().himmel || '',
    zeilen: () => Number(lies().zeilen) || 3,
    init(hilfen) {
      H = hilfen;
      document.querySelectorAll('[data-anpassen]').forEach((b) => b.addEventListener('click', () => { oeffnen(); $('plus-zu').focus(); }));
      window.addEventListener('storage', (e) => { if (e.key === KEY) anwenden(); });
    }
  };
  anwenden();
})();
