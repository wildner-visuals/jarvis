/* „Zu sichten“ (30. Dezember 2026): Kartenstapel für Fotos, rechts = Ja, links = Nein.
   Liste kommt als daten.sichten vom Mac, die Vorschauen (jarvis_daten, nur Pan) erst beim Öffnen.
   Das Urteil geht als Auftrag an den Mac. Nur was abgeschickt ist, zählt. */
(function () {
  'use strict';
  const MERK = 'jarvis.sichten';
  const $ = (id) => document.getElementById(id);
  let H = null;                 // api, senden, el, toast, neu (aus app.js)
  let stapel = null;            // { stapel, name, fotos }
  const bilder = new Map();     // nr -> data-URL, nur im Speicher
  let flug = false, laedt = false, fehltext = '';

  const lesen = () => { try { return JSON.parse(localStorage.getItem(MERK)) || {}; } catch (e) { return {}; } };
  const merken = (s) => { try { localStorage.setItem(MERK, JSON.stringify(s)); } catch (e) { /* Speicher voll */ } };
  // Stand des aktuellen Stapels: i = nächstes Foto, u = Urteile, w = Wünsche, auftrag = abgeschickt
  function stand() {
    const s = lesen();
    return stapel && s.stapel === stapel.stapel ? s : { stapel: stapel && stapel.stapel, i: 0, u: {}, w: {} };
  }
  const offen = () => (stapel && !stand().auftrag ? stapel.fotos.length : 0);

  function setze(v) {
    const neu = v && Array.isArray(v.fotos) && v.fotos.length ? v : null;
    if ((neu && neu.stapel) === (stapel && stapel.stapel) && (neu && neu.fotos.length) === (stapel && stapel.fotos.length)) return;
    stapel = neu; bilder.clear(); fehltext = '';
    if (sichtbar()) zeichne();
  }
  const sichtbar = () => document.body.dataset.ansicht === 'sichten';

  async function bilderLaden() {
    if (laedt || !stapel) return;
    const fehlen = stapel.fotos.filter((f) => !bilder.has(f.nr));
    if (!fehlen.length) return;
    laedt = true; fehltext = '';
    const fuer = stapel;
    try {
      for (let k = 0; k < fehlen.length && stapel === fuer; k += 8) {
        const teil = fehlen.slice(k, k + 8);
        const zeilen = await H.api('jarvis_daten?select=key,wert&key=in.(' + teil.map((f) => 'sichten_bild_' + f.nr).join(',') + ')');
        if (stapel !== fuer) break;
        teil.forEach((f) => bilder.set(f.nr, ''));
        zeilen.forEach((z) => { if (typeof z.wert === 'string' && z.wert.startsWith('data:image/')) bilder.set(Number(z.key.slice(13)), z.wert); });
        bilderSetzen();
      }
    } catch (e) { fehltext = 'Bilder nicht geladen. ' + (e.message || ''); }
    laedt = false;
    if (fehltext && sichtbar()) zeichne();
    else if (stapel !== fuer && sichtbar()) bilderLaden();
  }
  function bilderSetzen() {
    document.querySelectorAll('[data-sicht-bild]').forEach((img) => {
      const src = bilder.get(Number(img.dataset.sichtBild));
      if (src && img.getAttribute('src') !== src) img.src = src;
    });
  }
  const bild = (f) => { const a = { 'data-sicht-bild': f.nr, alt: f.titel }; if (bilder.get(f.nr)) a.src = bilder.get(f.nr); return H.el('img', a); };

  function zeichne() {
    const box = $('sicht');
    if (!box || !H) return;
    const el = H.el, s = stand();
    if (!stapel) return box.replaceChildren(el('div', { class: 'karte' }, [el('p', { text: 'Gerade ist nichts zu sichten.' }), el('p', { class: 'leise klein', text: 'Neue Fotos kommen dienstagabends vom Mac.' })]));
    if (s.auftrag) {
      box.replaceChildren(el('div', { class: 'karte' }, [el('p', { id: 'sicht-gesendet', text: 'Urteil abgeschickt.' }), el('p', { class: 'leise klein', id: 'sicht-warten', text: 'Der Mac trägt es ein, sobald er wach ist.' })]));
      return pruefen(s);
    }
    const n = stapel.fotos.length, i = Math.min(s.i, n), fertig = i >= n;
    const balken = el('i'); balken.style.width = (i / n * 100) + '%';
    const kopf = [el('div', { class: 'sicht-kopf' }, [el('span', { text: stapel.name || 'Fotos' }), el('span', { text: fertig ? 'alle gesichtet' : (n - i) + ' offen' })]),
      el('div', { class: 'sicht-balken', 'aria-hidden': 'true' }, [balken])];
    if (fehltext) {
      const nochmal = el('button', { type: 'button', class: 'link', text: 'Noch einmal laden' });
      nochmal.addEventListener('click', () => { fehltext = ''; zeichne(); });
      kopf.push(el('p', { class: 'leise klein' }, [fehltext + ' ', nochmal]));
    }
    if (fertig) box.replaceChildren(...kopf, ...schluss(s));
    else box.replaceChildren(...kopf, ...stapelBild(s, i));
    if (!fehltext) bilderLaden();
  }

  function stapelBild(s, i) {
    const el = H.el, buehne = el('div', { class: 'sicht-stapel' });
    const wunsch = el('textarea', { class: 'sicht-wunsch', maxlength: '300', placeholder: 'Wunsch dazu (freiwillig)', 'aria-label': 'Wunsch zum Foto' });
    [i + 1, i].forEach((k) => {
      const f = stapel.fotos[k];
      if (!f) return;
      const karte = el('div', { class: 'sicht-karte' + (k > i ? ' hinten' : '') }, [bild(f),
        el('div', { class: 'stempel ja', text: 'JA' }), el('div', { class: 'stempel nein', text: 'NEIN' }),
        el('div', { class: 'sicht-info' }, [el('b', { text: f.nr + ' · ' + f.titel }), f.bewegt ? el('span', { text: 'Bewegt sich: ' + f.bewegt }) : null])]);
      buehne.append(karte);
      if (k === i) ziehen(karte);
    });
    wunsch.value = s.w[stapel.fotos[i].nr] || '';
    const knopf = (klasse, text, tun, label) => { const b = el('button', { type: 'button', class: 'knopf zweit ' + klasse, text: text }); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', tun); return b; };
    const zurueck = knopf('sicht-zurueck', '↺', zurueckNehmen, 'Letztes Urteil zurücknehmen');
    zurueck.disabled = !i;
    return [buehne, wunsch, el('div', { class: 'sicht-knoepfe' }, [knopf('nein', '✕ Nein', () => urteil(false)), zurueck, knopf('ja', '✓ Ja', () => urteil(true))])];
  }

  function stempel(karte, x) {
    karte.querySelector('.stempel.ja').style.opacity = Math.max(0, x / 90);
    karte.querySelector('.stempel.nein').style.opacity = Math.max(0, -x / 90);
  }
  function ziehen(karte) {
    let ab = null, x = 0;
    karte.addEventListener('pointerdown', (e) => { ab = e.clientX; karte.setPointerCapture(e.pointerId); karte.style.transition = 'none'; });
    karte.addEventListener('pointermove', (e) => { if (ab === null) return; x = e.clientX - ab; karte.style.transform = 'translateX(' + x + 'px) rotate(' + x / 18 + 'deg)'; stempel(karte, x); });
    const los = (e) => {
      if (ab === null) return;
      ab = null; karte.style.transition = '';
      if (e.type === 'pointerup' && Math.abs(x) > 90) urteil(x > 0);
      else { karte.style.transform = ''; stempel(karte, 0); }
      x = 0;
    };
    karte.addEventListener('pointerup', los);
    karte.addEventListener('pointercancel', los);
  }
  function urteil(ja) {
    const s = stand(), karte = document.querySelector('.sicht-karte:not(.hinten)');
    if (flug || !karte || !stapel) return;
    const nr = stapel.fotos[s.i].nr;
    if (!bilder.get(nr)) { karte.style.transform = ''; stempel(karte, 0); return H.toast('Erst wenn das Bild zu sehen ist.', 'info'); }   // nie blind urteilen
    flug = true;
    stempel(karte, ja ? 90 : -90);
    karte.style.transform = 'translate(' + (ja ? 130 : -130) + '%, -6%) rotate(' + (ja ? 18 : -18) + 'deg)';
    karte.style.opacity = '0';
    const text = document.querySelector('.sicht-wunsch').value.trim();
    s.u[nr] = ja; if (text) s.w[nr] = text; else delete s.w[nr];
    s.i++;
    merken(s);
    setTimeout(() => { flug = false; zeichne(); }, 260);
  }
  function zurueckNehmen() {
    const s = stand();
    if (flug || !s.i) return;
    s.i--; merken(s); zeichne();
  }

  function schluss(s) {
    const el = H.el, ja = stapel.fotos.filter((f) => s.u[f.nr]).length;
    const raster = el('div', { class: 'sicht-raster' }, stapel.fotos.map((f) => {
      const b = el('button', { type: 'button', class: s.u[f.nr] ? '' : 'aus', 'aria-label': 'Foto ' + f.nr + ': ' + (s.u[f.nr] ? 'Ja' : 'Nein') }, [bild(f), el('span', { text: (s.u[f.nr] ? '✓ ' : '✕ ') + f.nr })]);
      b.addEventListener('click', () => {
        const neu = stand(); neu.u[f.nr] = !neu.u[f.nr]; merken(neu);
        b.classList.toggle('aus', !neu.u[f.nr]);
        b.lastChild.textContent = (neu.u[f.nr] ? '✓ ' : '✕ ') + f.nr;
        b.setAttribute('aria-label', 'Foto ' + f.nr + ': ' + (neu.u[f.nr] ? 'Ja' : 'Nein'));
        const j = stapel.fotos.filter((x) => neu.u[x.nr]).length;
        $('sicht-summe').textContent = j + ' Ja, ' + (stapel.fotos.length - j) + ' Nein';
      });
      return b;
    }));
    const wuensche = stapel.fotos.filter((f) => s.w[f.nr]).map((f) => el('li', { text: f.nr + ': ' + s.w[f.nr] }));
    const ab = el('button', { type: 'button', class: 'knopf breit', text: 'Urteil abschicken' });
    ab.addEventListener('click', () => abschicken(ab));
    const zurueck = el('button', { type: 'button', class: 'knopf zweit breit', text: '↺ Letztes zurück' });
    zurueck.addEventListener('click', zurueckNehmen);
    return [el('h2', { id: 'sicht-summe', text: ja + ' Ja, ' + (stapel.fotos.length - ja) + ' Nein' }), el('p', { class: 'leise klein', text: 'Antippen ändert das Urteil.' }),
      raster, wuensche.length ? el('ul', { class: 'sicht-wuensche' }, wuensche) : null, ab, zurueck].filter(Boolean);
  }
  async function abschicken(knopf) {
    const s = stand();
    knopf.disabled = true;
    const nummern = (wert) => stapel.fotos.map((f) => f.nr).filter((nr) => s.u[nr] === wert);
    try {
      s.auftrag = await H.senden('bots', { aktion: 'sichten_urteil', stapel: s.stapel, ja: nummern(true), nein: nummern(false), wuensche: s.w });
    } catch (e) { knopf.disabled = false; return H.toast('Nicht gesendet, deine Auswahl bleibt. ' + (e.message || ''), 'fehler'); }
    merken(s);
    zeichne(); H.neu();
    H.toast('Urteil abgeschickt.', 'ok');
  }
  // Hat der Mac das Urteil nicht angenommen, kommt es zurück zum erneuten Senden
  async function pruefen(s) {
    try {
      const z = (await H.api('jarvis_auftraege?id=eq.' + s.auftrag + '&select=status'))[0];
      if (!z || stand().auftrag !== s.auftrag) return;
      if (z.status === 'fehler') { delete s.auftrag; merken(s); zeichne(); H.neu(); H.toast('Der Mac hat das Urteil nicht angenommen. Bitte noch einmal abschicken.', 'fehler'); }
      else if (z.status === 'fertig' && $('sicht-gesendet')) { $('sicht-gesendet').textContent = 'Urteil ist am Mac eingetragen.'; $('sicht-warten').hidden = true; }
    } catch (e) { /* ohne Netz: bleibt bei „abgeschickt“ */ }
  }

  document.addEventListener('keydown', (e) => {
    if (!sichtbar() || e.target.closest('textarea, input') || document.body.classList.contains('blatt-offen')) return;
    if (e.key === 'ArrowRight') urteil(true);
    if (e.key === 'ArrowLeft') urteil(false);
  });

  window.JSichten = { init: (h) => { H = h; }, setze: setze, zeichne: zeichne, offen: offen };
})();
