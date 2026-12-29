/* Habit-Tracker: Routinen mit Ziel und Schritt, dazu ein Capybara, das davon lebt, und eine Statistik.
   Alle Daten bleiben lokal auf dem Gerät (localStorage). */
(() => {
  'use strict';

  const KEY = 'habit.v1';
  const NEWS_ID = '2026-12-29-design';
  const NEWS_KEY = 'habit.news';
  const NEWS = [
    ['Ruhiger:', 'Nur noch eine Leuchtfarbe, deine Routinen behalten ihre eigenen Farben.'],
    ['Geschafft:', 'Sind alle Routinen erledigt, zeichnet sich ein Haken in den Ring.'],
    ['Abhaken:', 'Ein Punkt fliegt zu deinem Tagesstand, die Zahl rollt mit.'],
  ];
  const FARBEN = ['#5ef2c2', '#8f7bff', '#b8ec7c', '#7aa2ff', '#38d6ff', '#c49bff'];
  // Frühere Farben (Rosa, Gelb, Orange) auf die neue Palette umstellen, eins zu eins
  const FARBE_NEU = { '#ff6fb5': '#8f7bff', '#ffc857': '#b8ec7c', '#ff8a5b': '#38d6ff' };
  const EMOJIS = ['💪', '💊', '📚', '🧘', '🏃', '💧', '🎸', '🥗', '😴', '✍️', '🧹', '🌱', '🎯', '🧠'];
  const STUFEN = [
    { name: 'Baby-Capybara', min: 0 },
    { name: 'Jungtier', min: 40 },
    { name: 'Halbstark', min: 150 },
    { name: 'Erwachsen', min: 380 },
    { name: 'Legende', min: 800 },
  ];
  const RING_U = 2 * Math.PI * 52;
  const KATS = [['routine', 'Routinen'], ['wasser', 'Wasser'], ['essen', 'Essen'], ['supp', 'Supplements'], ['rauchen', 'Rauchen']];
  const KAT_NAME = Object.fromEntries(KATS);
  const FLAMME = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12.6 2.5c.5 3.6-1.6 5.1-3.2 7C7.9 11.2 6.5 12.9 6.5 15.3A5.7 5.7 0 0 0 12.2 21a5.7 5.7 0 0 0 5.7-5.8c0-2.5-1.2-4.3-2.3-5.6-.2 1.500-.8 2.400-1.700 3 .6-3.700.3-7.500-1.300-10.100z"/></svg>';
  const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n).toLocaleString('de-DE');
  const pad = (n) => String(n).padStart(2, '0');
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const keyZuDatum = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addTage = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const uid = () => Math.random().toString(36).slice(2, 10);

  /* ---------- Daten ---------- */
  // Vorschläge: erscheinen im Reiter „Routinen“ und werden mit einem Tipp übernommen (danach frei änderbar)
  const VORSCHLAEGE = (() => {
    const v = (name, emoji, ziel, schritt, kat, einheit = '', limit = false) => ({ name, emoji, ziel, schritt, kat, einheit, limit });
    return [
      v('Liegestütze', '💪', 100, 5, 'routine'),
      v('10.000 Schritte', '👟', 10000, 1000, 'routine', 'Schritte'),
      v('Meditieren', '🧘', 10, 5, 'routine', 'Min'),
      v('Lesen', '📚', 20, 10, 'routine', 'Min'),
      v('Dehnen', '🤸', 10, 5, 'routine', 'Min'),
      v('Tagebuch schreiben', '✍️', 1, 1, 'routine'),
      v('Dankbarkeit aufschreiben', '🙏', 1, 1, 'routine'),
      v('Sprache lernen', '🌍', 15, 5, 'routine', 'Min'),
      v('Aufräumen', '🧹', 10, 5, 'routine', 'Min'),
      v('Bett machen', '🛏️', 1, 1, 'routine'),
      v('Zähne putzen', '🪥', 2, 1, 'routine'),
      v('Kalt duschen', '🚿', 1, 1, 'routine'),
      v('Raus an die frische Luft', '🌞', 1, 1, 'routine'),
      v('Handy weg vor dem Schlafen', '📵', 1, 1, 'routine'),
      v('Früh ins Bett', '😴', 1, 1, 'routine'),
      v('Wasser', '💧', 2000, 250, 'wasser', 'ml'),
      v('Tee', '🍵', 3, 1, 'wasser', 'Tassen'),
      v('Mahlzeit', '🍽️', 1, 1, 'essen'),
      v('Snacks', '🍎', 2, 1, 'essen'),
      v('Obst und Gemüse', '🥗', 5, 1, 'essen', 'Portionen'),
      v('Eiweiß', '🥚', 3, 1, 'essen', 'Mahlzeiten'),
      v('Süßes', '🍬', 2, 1, 'essen', '', true),
      v('Kaffee', '☕', 3, 1, 'essen', 'Tassen', true),
      v('Softdrinks', '🥤', 1, 1, 'essen', '', true),
      v('Kreatin nehmen', '💊', 1, 1, 'supp'),
      v('Magnesium', '⚡', 1, 1, 'supp'),
      v('Zink', '🛡️', 1, 1, 'supp'),
      v('Jod', '🧂', 1, 1, 'supp'),
      v('Selen', '🌰', 1, 1, 'supp'),
      v('Folsäure', '🥬', 1, 1, 'supp'),
      v('Omega-3', '🐟', 1, 1, 'supp'),
      v('Eisen', '🩸', 1, 1, 'supp'),
      v('Vitamin D', '☀️', 1, 1, 'supp'),
      v('Vitamin C', '🍊', 1, 1, 'supp'),
    ].map((x, i) => ({ ...x, farbe: FARBEN[i % FARBEN.length] }));
  })();
  // Bestehende Daten bleiben unverändert; ältere Versionen bekommen nur die neuen Felder nachgetragen
  function migrieren(d) {
    if ((d.v || 0) < 5) {
      // Version 3 hatte kurz eine Zigaretten-Karte als Standard: leer und ungenutzt wieder entfernen
      d.routines = d.routines.filter((r) => !(r.limit && r.name === 'Zigaretten' && !Object.values(d.log || {}).some((t) => t && t[r.id])));
      d.routines = d.routines.map((r) => ({ kat: 'routine', einheit: '', ...r }));
      d.routines.forEach((r) => { if (r.name === 'Kreatin nehmen') r.kat = 'supp'; });
    }
    // Tagesgrenze: 0 = Mitternacht. Bis zu dieser Stunde zählt noch der Vortag.
    d.grenze = Number.isInteger(d.grenze) && d.grenze >= 0 && d.grenze <= 6 ? d.grenze : 0;
    if (!d.petName || d.petName === 'Pixel') d.petName = 'Capy';
    d.routines.forEach((r) => { r.farbe = FARBE_NEU[r.farbe] || r.farbe; });
    d.v = 6;
    return d;
  }
  // Kaputte Einträge (z. B. aus einer fremden Sicherungsdatei) dürfen die App nicht lahmlegen
  function saeubern(d) {
    d.routines = d.routines.filter((r) => r && typeof r === 'object' && r.id && typeof r.name === 'string');
    d.routines.forEach((r) => {
      if (!(r.ziel >= 1)) r.ziel = 1;
      if (!(r.schritt >= 1)) r.schritt = 1;
    });
    if (!d.log || typeof d.log !== 'object') d.log = {};
    return d;
  }
  function laden() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.routines)) return migrieren(saeubern(d));
    } catch (e) { /* kaputte Daten: neu anfangen */ }
    // Erster Start
    return { routines: [], log: {}, petName: 'Capy', grenze: 0, v: 6 };
  }
  let db = laden();
  const speichern = () => localStorage.setItem(KEY, JSON.stringify(db));

  /* ---------- Tage ---------- */
  // Der „heutige“ Tag endet um die eingestellte Tagesgrenze, nicht unbedingt um Mitternacht
  const heuteKey = () => dkey(new Date(Date.now() - db.grenze * 3600e3));
  // Angezeigter Tag: null = heute (wechselt automatisch), sonst ein vergangener Tag
  let ansicht = null;
  const tag = () => ansicht || heuteKey();
  let aktuelleSeite = 'heute';

  const zahl = (k, id) => (db.log[k] && db.log[k][id]) || 0;
  // Erfüllungsgrad einer Routine an einem Tag (0 bis 1). Höchstgrenze: drunter = voll, drüber = sinkt.
  // Vergangene Tage ohne jeden Eintrag zählen bei einer Höchstgrenze nicht (sonst gäbe es Gratis-Prozente).
  function grad(k, r) {
    const c = zahl(k, r.id);
    if (r.limit) {
      if (k !== heuteKey() && !db.log[k]) return 0;
      return c <= r.ziel ? 1 : Math.max(0, 1 - (c - r.ziel) / r.ziel);
    }
    return Math.min(c, r.ziel) / r.ziel;
  }
  function setzen(k, id, v) {
    db.log[k] = db.log[k] || {};
    if (v > 0) db.log[k][id] = v; else delete db.log[k][id];
    speichern();
  }
  /* ---------- Ruhetage ---------- */
  // r.tage: Wochentage, an denen die Routine dran ist (0 = Montag); fehlt = jeden Tag.
  // r.seit: erster Tag der Routine; davor zählt sie nur, wenn etwas nachgetragen wurde.
  // db.ruhe[Tag]: ganzer Tag frei. Ruhetage unterbrechen die Serie nicht und zählen in der Statistik nicht mit.
  const dran = (k, r) => !Array.isArray(r.tage) || r.tage.includes((keyZuDatum(k).getDay() + 6) % 7);
  const zaehlt = (k, r) => dran(k, r) && (!r.seit || k >= r.seit || zahl(k, r.id) > 0);
  const frei = (k) => !!(db.ruhe && db.ruhe[k]) || (db.routines.length > 0 && !db.routines.some((r) => zaehlt(k, r)));

  // Anteil eines Tages (0 bis 1), gemittelt über die Routinen, die an diesem Tag dran sind
  function anteil(k) {
    const rs = db.routines.filter((r) => zaehlt(k, r));
    if (!rs.length) return 0;
    return rs.reduce((s, r) => s + grad(k, r), 0) / rs.length;
  }
  const erfuellt = (k, r) => (r.limit ? grad(k, r) >= 1 : zahl(k, r.id) >= r.ziel);
  const fertigAm = (k, r) => erfuellt(k, r);
  // Alle Tage von a bis b (als Schlüssel), b eingeschlossen
  function tageZwischen(a, b) {
    const out = [];
    for (let d = keyZuDatum(a); dkey(d) <= b && out.length < 4000; d = addTage(d, 1)) out.push(dkey(d));
    return out;
  }
  // Zeitraum für die Statistik: n Tage bis heute, 0 = seit dem ersten Eintrag
  function tageListe(n) {
    const ende = heuteKey();
    if (n) return tageZwischen(dkey(addTage(keyZuDatum(ende), -(n - 1))), ende);
    const alle = Object.keys(db.log).filter((k) => Object.values(db.log[k] || {}).some((v) => v > 0)).sort();
    return alle.length ? tageZwischen(alle[0], ende) : [ende];
  }

  /* ---------- Tamagotchi-Logik ---------- */
  // Energie: heute am meisten, dazu die Tage davor. Volle Woche = 100.
  function energie() {
    if (!db.routines.length) return 0;
    const basis = keyZuDatum(heuteKey());
    const a = (i) => { const k = dkey(addTage(basis, -i)); return frei(k) ? 1 : anteil(k); };
    const rest = (a(3) + a(4) + a(5) + a(6)) / 4;
    return Math.round(100 * (0.5 * a(0) + 0.25 * a(1) + 0.15 * a(2) + 0.1 * rest));
  }
  function stimmung(e) {
    if (e >= 70) return 'strahlt';
    if (e >= 40) return 'zufrieden';
    if (e >= 15) return 'muede';
    return 'traurig';
  }
  const STIMMUNG_TEXT = {
    strahlt: 'Du hältst dich dran. Ich glühe vor Energie!',
    zufrieden: 'Läuft rund. Ein bisschen mehr, dann strahle ich.',
    muede: 'Ich werd müde … Gib mir ein paar Routinen.',
    traurig: 'Ich bin vernachlässigt. Bitte, nur eine kleine Runde?',
  };
  // Punkte: jede Einheit zählt 1, ein voll erledigter Tag 10 extra
  function punkte() {
    let p = 0;
    for (const k in db.log) {
      for (const r of db.routines) {
        if (r.limit) continue;
        const c = Math.min(zahl(k, r.id), r.ziel);
        if (c > 0) p += c;
        if (c >= r.ziel && c > 0) p += 10;
      }
    }
    return p;
  }
  function stufe() {
    const p = punkte();
    let i = 0;
    STUFEN.forEach((s, j) => { if (p >= s.min) i = j; });
    const next = STUFEN[i + 1];
    return { index: i, punkte: p, next };
  }
  function serie() {
    let s = 0;
    let d = keyZuDatum(heuteKey());
    const alle = Object.keys(db.log).sort();
    const start = alle[0];
    if (!start || !db.routines.length) return 0;
    if (!frei(dkey(d)) && anteil(dkey(d)) < 1) d = addTage(d, -1);
    for (; dkey(d) >= start; d = addTage(d, -1)) {
      const k = dkey(d);
      if (frei(k)) continue; // Ruhetag: Serie läuft weiter
      if (anteil(k) < 1) break;
      s++;
    }
    return s;
  }

  // Tage in Folge für eine einzelne Routine. Freie Tage zählen nicht, ein noch offener Tag bricht nichts ab.
  function reihe(r, bis) {
    const start = Object.keys(db.log).sort()[0];
    if (!start || r.limit) return 0;
    let n = 0;
    for (let d = keyZuDatum(bis); dkey(d) >= start; d = addTage(d, -1)) {
      const k = dkey(d);
      if (db.ruhe && db.ruhe[k]) continue;
      if (!zaehlt(k, r)) { if (dran(k, r)) break; continue; }
      if (erfuellt(k, r)) n++;
      else if (k !== bis) break;
    }
    return n;
  }

  /* ---------- Capybara als SVG ---------- */
  // Fünf Stufen: wächst in der Größe, bekommt dazu kleine Begleiter auf dem Kopf
  function capySVG(stage, mood) {
    const lacht = mood === 'strahlt';
    const sad = mood === 'traurig';
    const muede = mood === 'muede';
    const skala = [0.6, 0.72, 0.84, 0.95, 1.06][stage];

    const beine = '<rect x="50" y="146" width="18" height="30" rx="8" fill="#4a3020"/><rect x="76" y="150" width="18" height="26" rx="8" fill="#4a3020"/><rect x="106" y="150" width="18" height="26" rx="8" fill="#4a3020"/><rect x="132" y="146" width="18" height="30" rx="8" fill="#4a3020"/>';
    const koerper = '<ellipse cx="100" cy="120" rx="66" ry="48" fill="url(#pg)"/>';
    const ohren = '<circle cx="62" cy="58" r="10" fill="#4a3020"/><circle cx="138" cy="58" r="10" fill="#4a3020"/><circle cx="62" cy="58" r="5" fill="#9a6a43"/><circle cx="138" cy="58" r="5" fill="#9a6a43"/>';
    const kopf = '<rect x="44" y="50" width="112" height="80" rx="38" fill="url(#pg)"/>';
    const nase = '<ellipse cx="100" cy="114" rx="26" ry="13" fill="#4a3020"/><circle cx="91" cy="112" r="2.6" fill="#2b1a10"/><circle cx="109" cy="112" r="2.6" fill="#2b1a10"/>';

    // Augen
    let augen;
    if (lacht) {
      augen = '<path d="M70 92 q9 -11 18 0 M112 92 q9 -11 18 0" stroke="#1a100a" stroke-width="4.5" fill="none" stroke-linecap="round"/>';
    } else if (muede) {
      augen = '<path d="M70 94 h18 M112 94 h18" stroke="#1a100a" stroke-width="4.5" stroke-linecap="round"/>';
    } else if (sad) {
      augen = '<g class="augen"><ellipse cx="79" cy="94" rx="6" ry="7" fill="#1a100a"/><ellipse cx="121" cy="94" rx="6" ry="7" fill="#1a100a"/><path d="M68 86 l20 4 M132 86 l-20 4" stroke="#1a100a" stroke-width="3" stroke-linecap="round"/><path d="M130 100 q-3 8 0 11 q3 -3 0 -11z" fill="#7aa2ff"/></g>';
    } else {
      augen = '<g class="augen"><circle cx="80" cy="92" r="6.5" fill="#1a100a"/><circle cx="120" cy="92" r="6.5" fill="#1a100a"/><circle cx="82" cy="90" r="2" fill="#fff"/><circle cx="122" cy="90" r="2" fill="#fff"/></g>';
    }

    // Mund
    let mund;
    if (lacht) mund = '<path d="M92 126 q8 7 16 0" stroke="#1a100a" stroke-width="3" fill="none" stroke-linecap="round"/>';
    else if (muede) mund = '<path d="M94 127 h12" stroke="#1a100a" stroke-width="3" stroke-linecap="round"/>';
    else if (sad) mund = '<path d="M92 130 q8 -6 16 0" stroke="#1a100a" stroke-width="3" fill="none" stroke-linecap="round"/>';
    else mund = '<path d="M93 127 q7 4 14 0" stroke="#1a100a" stroke-width="3" fill="none" stroke-linecap="round"/>';

    const wangen = lacht
      ? '<ellipse cx="60" cy="108" rx="8" ry="5" fill="#e88f7a" opacity=".4"/><ellipse cx="140" cy="108" rx="8" ry="5" fill="#e88f7a" opacity=".4"/>'
      : '';

    // Begleiter auf dem Kopf, je nach Stufe
    const vogel = stage >= 2
      ? '<g class="vogel"><ellipse cx="146" cy="46" rx="9" ry="6" fill="#7fdcff"/><circle cx="154" cy="41" r="4.5" fill="#7fdcff"/><path d="M158 41 l6 2 l-6 2z" fill="#a9bcff"/><circle cx="155" cy="40" r="1.2" fill="#1a100a"/><path d="M138 46 q-6 -6 -2 -12 q6 4 6 12z" fill="#7fdcff"/></g>'
      : '';
    const blume = stage >= 3
      ? '<g transform="translate(70 46)"><circle cx="0" cy="-7" r="5" fill="#b9a6ff"/><circle cx="6.5" cy="-2" r="5" fill="#b9a6ff"/><circle cx="4" cy="5.5" r="5" fill="#b9a6ff"/><circle cx="-4" cy="5.5" r="5" fill="#b9a6ff"/><circle cx="-6.5" cy="-2" r="5" fill="#b9a6ff"/><circle r="3.5" fill="#7fdcff"/></g>'
      : '';
    const orange = stage >= 4
      ? '<g class="orange" transform="translate(100 40)"><circle r="15" fill="#ff9f43"/><circle r="11" fill="#ffd08a"/><path d="M0 -11 V11 M-11 0 H11 M-8 -8 L8 8 M8 -8 L-8 8" stroke="#ff9f43" stroke-width="2"/><path d="M0 -15 q4 -8 12 -6 q-4 6 -12 6z" fill="#5ef2c2"/></g>'
      : '';
    const brille = stage >= 4
      ? '<rect x="66" y="84" width="28" height="16" rx="6" fill="#0b0d1e"/><rect x="106" y="84" width="28" height="16" rx="6" fill="#0b0d1e"/><path d="M94 90 h12" stroke="#0b0d1e" stroke-width="3"/>'
      : '';
    const zzz = muede || sad
      ? '<text class="zzz" x="150" y="50" font-family="ui-rounded,system-ui" font-size="20" font-weight="800" fill="#fff">z</text>'
      : '';
    const funken = lacht && stage >= 2
      ? '<path class="funk" d="M24 60 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4z" fill="#a9bcff"/><circle class="funk" cx="176" cy="140" r="4" fill="#5ef2c2"/>'
      : '';

    return `<svg viewBox="0 0 200 210" role="img" aria-label="Dein Capybara, Stufe ${stage + 1}">
  <defs>
    <linearGradient id="pg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style="stop-color:var(--a)"/>
      <stop offset="1" style="stop-color:var(--b)"/>
    </linearGradient>
  </defs>
  ${funken}
  <g transform="translate(100 180) scale(${skala}) translate(-100 -180)">
    <g class="koerper">
      ${beine}
      ${koerper}
      ${ohren}
      ${kopf}
      ${nase}
      ${wangen}
      ${augen}
      ${mund}
      ${brille}
      ${blume}
      ${orange}
      ${vogel}
      ${zzz}
    </g>
  </g>
</svg>`;
  }

  /* ---------- Heute ---------- */
  let ringVorher = null, ringTag = null;
  function renderHeute() {
    const k = tag();
    const istHeute = k === heuteKey();
    // Ab 20 Uhr: offene Routinen des heutigen Tages als sanfter Hinweis
    const offenAbend = istHeute && new Date().getHours() >= 20 ? db.routines.filter((r) => zaehlt(k, r) && !erfuellt(k, r)).length : 0;
    $('abend-habit').hidden = !offenAbend;
    $('abend-habit').textContent = `Es wird spät: noch ${offenAbend} ${offenAbend === 1 ? 'Routine' : 'Routinen'} offen. Ein Haken reicht.`;
    if (!istHeute && k > heuteKey()) ansicht = null;
    const T = tag();
    const datum = keyZuDatum(T);
    $('datum').textContent = datum.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    $('tag-titel').textContent = istHeute ? 'Letzte 7 Tage' : datum.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
    $('tag-hinweis').textContent = istHeute ? 'Tippen für einen anderen Tag' : 'Nachtrag für diesen Tag';
    $('tag-datum').max = heuteKey();
    $('tag-datum').value = T;
    // Tagesnotiz: wird pro Tag gespeichert (db.notizen[Tag])
    const notiz = $('tag-notiz');
    if (document.activeElement !== notiz) notiz.value = (db.notizen && db.notizen[T]) || '';
    $('tagesnotiz').open = !!(db.notizen && db.notizen[T]);
    $('tag-vor').disabled = istHeute;
    $('tag-heute').hidden = istHeute;
    if (aktuelleSeite === 'heute') $('titel').textContent = istHeute ? 'Heute' : 'Nachtrag';

    // Woche: die 7 Tage bis zum angezeigten Tag
    $('woche').innerHTML = [6, 5, 4, 3, 2, 1, 0].map((i) => {
      const d = addTage(datum, -i);
      const schluessel = dkey(d);
      const p = Math.round(anteil(schluessel) * 100);
      const kurz = WOCHENTAGE[(d.getDay() + 6) % 7];
      const gewaehlt = schluessel === T;
      return `<button class="tag ${gewaehlt ? 'heute' : ''}${frei(schluessel) ? ' ruhe' : ''}" data-tag="${schluessel}" aria-label="${kurz}, ${frei(schluessel) ? 'Ruhetag' : p + ' Prozent'}"><span>${i === 0 && istHeute ? 'Heute' : esc(kurz)}</span><div class="kreis" style="--p:${p}"><b>${frei(schluessel) ? '☾' : p >= 100 ? '✓' : ''}</b></div></button>`;
    }).join('');

    // Ring
    const f = anteil(T);
    $('ring-fg').style.strokeDashoffset = String(RING_U * (1 - f));
    $('ring-pct').textContent = Math.round(f * 100) + ' %';
    const rc = document.querySelector('.ring-card');
    const komplett = db.routines.length > 0 && f >= 1;
    if (komplett && ringVorher !== null && ringVorher < 1 && ringTag === T) {
      rc.classList.remove('feier'); void rc.offsetWidth; rc.classList.add('feier');
      setTimeout(() => toast('🎉 Alles für heute geschafft!'), 700);
    }
    rc.classList.toggle('komplett', komplett);
    ringVorher = f; ringTag = T;
    const heuteDran = db.routines.filter((r) => dran(T, r));
    const fertig = heuteDran.filter((r) => fertigAm(T, r)).length;
    const ruht = !!(db.ruhe && db.ruhe[T]);
    const ganzFrei = db.routines.length > 0 && !heuteDran.length;
    rc.classList.toggle('ruhe', ruht || ganzFrei);
    if (ruht || ganzFrei) $('ring-pct').textContent = 'Ruhetag';
    $('ruhe').hidden = !db.routines.length || ganzFrei;
    $('ruhe').textContent = ruht ? 'Doch kein Ruhetag' : istHeute ? '☾ Heute Ruhetag' : '☾ Als Ruhetag eintragen';
    $('ruhe').setAttribute('aria-pressed', String(ruht));
    const pause = db.routines.filter((r) => !dran(T, r));
    $('pause').hidden = !pause.length;
    $('pause').textContent = `Heute frei: ${pause.map((r) => `${r.emoji} ${r.name}`).join(', ')}`.replace('Heute', istHeute ? 'Heute' : 'An diesem Tag');
    $('ring-sub').textContent = ruht || ganzFrei ? 'Deine Serie bleibt bestehen' : db.routines.length
      ? komplett ? `Alles geschafft${serie() > 1 ? `, ${serie()} Tage in Folge` : ''}` : `${fertig} von ${heuteDran.length} Routinen erledigt`
      : 'Noch nichts angelegt';

    // Serie
    const s = serie();
    const serieEl = $('serie');
    serieEl.hidden = s === 0;
    serieEl.innerHTML = `${FLAMME}<span>${s} ${s === 1 ? 'Tag' : 'Tage'}</span>`;
    serieEl.setAttribute('aria-label', `Serie: ${s} ${s === 1 ? 'Tag' : 'Tage'}`);

    // Liste
    $('leer').hidden = db.routines.length > 0;
    rc.hidden = $('tagesnotiz').hidden = !db.routines.length;
    $('liste').innerHTML = KATS.map(([kat, titel]) => {
      const rs = heuteDran.filter((r) => (r.kat || 'routine') === kat);
      return rs.length ? `<h3 class="gruppe">${titel}</h3>` + rs.map((r) => {
        const c = zahl(T, r.id);
        if (r.limit) {
          const ueber = c > r.ziel;
          const kaestchen = Array.from({ length: Math.max(r.ziel, c) }, (_, i) =>
            `<span class="zig ${i < c ? (i >= r.ziel ? 'ueber' : 'an') : ''}"></span>`).join('');
          const rest = r.ziel - c;
          return `<article class="karte limit ${ueber ? 'ueber' : ''}" style="--c:${esc(r.farbe)}" data-id="${esc(r.id)}">
            <div class="karte-kopf">
              <div class="emo">${esc(r.emoji)}</div>
              <div class="info">
                <h3>${esc(r.name)}</h3>
                <p><b>${fmt(c)}</b> / ${fmt(r.ziel)} max.${r.einheit ? ' ' + esc(r.einheit) : ''} · ${ueber ? `${fmt(c - r.ziel)} über der Grenze` : rest === 0 ? 'Grenze erreicht, keine mehr' : `noch ${fmt(rest)} erlaubt`}</p>
              </div>
            </div>
            <div class="zigs" aria-label="${fmt(c)} von ${fmt(r.ziel)}">${kaestchen}</div>
            <div class="schritte">
              <button data-act="zmin" ${c <= 0 ? 'disabled' : ''}>−1</button>
              <button class="plus" data-act="zplus">+1</button>
            </div>
          </article>`;
        }
        const p = Math.min(100, Math.round((c / r.ziel) * 100));
        const done = c >= r.ziel;
        const folge = reihe(r, T);
        const kopf = `
          <div class="karte-kopf">
            <div class="emo">${esc(r.emoji)}</div>
            <div class="info">
              <h3>${esc(r.name)}</h3>
              <p>${r.ziel > 1 ? `<b>${fmt(c)}</b> / ${fmt(r.ziel)}${r.einheit ? ' ' + esc(r.einheit) : ''}` : done ? 'Erledigt' : 'Noch offen'}${folge >= 2 ? ` · <span class="folge">🔥 ${folge} Tage</span>` : ''}</p>
            </div>
            ${r.ziel > 1
              ? `<button class="fertig-btn" data-act="voll" aria-label="${esc(r.name)} direkt auf Ziel setzen">✓</button>`
              : `<button class="fertig-btn" data-act="toggle" aria-pressed="${done}" aria-label="${esc(r.name)} abhaken">✓</button>`}
          </div>`;
        const aktion = r.ziel === 1
          ? ''
          : `<div class="bar"><i style="width:${p}%"></i></div>
             <div class="schritte">
               <button data-act="minus" ${c <= 0 ? 'disabled' : ''}>−${fmt(r.schritt)}</button>
               <button class="plus" data-act="plus" ${done ? 'disabled' : ''}>+${fmt(r.schritt)}</button>
             </div>`;
        return `<article class="karte ${done ? 'fertig' : ''}" style="--c:${esc(r.farbe)}" data-id="${esc(r.id)}">${kopf}${aktion}</article>`;
      }).join('') : '';
    }).join('');

    renderPet();
  }

  $('ruhe').addEventListener('click', () => {
    const k = tag();
    db.ruhe = db.ruhe || {};
    if (db.ruhe[k]) delete db.ruhe[k]; else { db.ruhe[k] = true; toast('☾ Ruhetag eingetragen. Deine Serie bleibt.'); }
    speichern();
    render();
  });

  function wechsle(delta) {
    const neu = dkey(addTage(keyZuDatum(tag()), delta));
    if (neu > heuteKey()) return;
    ansicht = neu >= heuteKey() ? null : neu;
    render();
  }
  // Tagesnotiz: beim Tippen sichern (nichts geht verloren, wenn die App zugeht); leer löscht sie
  function notizSichern(e) {
    const t = e.target.value.trim().slice(0, 400);
    db.notizen = db.notizen || {};
    if (t) db.notizen[tag()] = t; else delete db.notizen[tag()];
    speichern();
  }
  $('tag-notiz').addEventListener('input', notizSichern);
  $('tag-notiz').addEventListener('change', (e) => { notizSichern(e); toast('Notiz gespeichert'); });
  $('tag-zurueck').addEventListener('click', () => wechsle(-1));
  $('tag-vor').addEventListener('click', () => wechsle(1));
  $('tag-heute').addEventListener('click', () => { ansicht = null; render(); });
  $('tag-datum').addEventListener('change', (e) => {
    const v = e.target.value;
    if (!v) return;
    ansicht = v >= heuteKey() ? null : v;
    render();
  });
  $('woche').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tag]');
    if (!b) return;
    const v = b.dataset.tag;
    ansicht = v >= heuteKey() ? null : v;
    render();
  });

  function veraendern(id, dir, voll = false) {
    const r = db.routines.find((x) => x.id === id);
    if (!r) return;
    const k = tag();
    const c = zahl(k, r.id);
    let nv;
    if (voll) nv = r.ziel;
    else nv = Math.max(0, Math.min(r.ziel, c + dir * r.schritt));
    if (nv === c) return;
    setzen(k, r.id, nv);
    if (nv >= r.ziel && c < r.ziel) toast(`${r.emoji} ${r.name}: geschafft!`);
    if (navigator.vibrate) navigator.vibrate(12);
    const ab = document.querySelector(`.karte[data-id="${CSS.escape(r.id)}"] [data-act="${r.ziel > 1 && !voll ? 'plus' : 'voll'}"], .karte[data-id="${CSS.escape(r.id)}"] .fertig-btn`)?.getBoundingClientRect();
    render();
    // Punkt fliegt zum Tagesstand, wenn der zu sehen ist (feinschliff.js)
    const pct = $('ring-pct').getBoundingClientRect();
    if (ab && nv >= r.ziel && c < r.ziel && pct.top > 40) window.Feinschliff?.bogen({ getBoundingClientRect: () => ab }, $('ring-pct'));
    // Animation nur für die gerade geänderte Karte
    const karte = document.querySelector(`.karte[data-id="${CSS.escape(r.id)}"]`);
    const geschafft = nv >= r.ziel && c < r.ziel;
    if (karte) { const k = geschafft ? 'geschafft' : 'pop'; karte.classList.add(k); setTimeout(() => karte.classList.remove(k), 650); }
    if (geschafft && navigator.vibrate) navigator.vibrate([12, 40, 18]);
  }

  $('liste').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('.karte').dataset.id;
    const act = btn.dataset.act;
    if (act === 'plus') veraendern(id, +1);
    else if (act === 'minus') veraendern(id, -1);
    else if (act === 'voll') veraendern(id, 0, true);
    else if (act === 'zplus' || act === 'zmin') {
      const r = db.routines.find((x) => x.id === id);
      if (!r) return;
      const k = tag();
      const c = zahl(k, id);
      const nv = Math.max(0, c + (act === 'zplus' ? 1 : -1));
      setzen(k, id, nv);
      if (act === 'zplus' && nv === r.ziel) toast(`${r.emoji} Grenze erreicht. Für heute reicht es, du schaffst das.`);
      else if (act === 'zplus' && nv > r.ziel) toast('Über der Grenze. Morgen neu, bleib dran.');
      if (navigator.vibrate) navigator.vibrate(12);
      render();
    }
    else if (act === 'toggle') {
      const r = db.routines.find((x) => x.id === id);
      if (r) veraendern(id, fertigAm(tag(), r) ? -1 : +1);
    }
  });

  /* ---------- Capybara ---------- */
  function renderPet() {
    const e = energie();
    const st = stufe();
    const m = stimmung(e);
    const wrap = $('pet');
    wrap.dataset.mood = m;
    wrap.innerHTML = capySVG(st.index, m);
    $('pet-name').textContent = db.petName + ' ✎';
    $('pet-stufe').textContent = `${STUFEN[st.index].name} · Stufe ${st.index + 1} von ${STUFEN.length}`;

    const offen = frei(heuteKey()) ? [] : db.routines
      .filter((r) => dran(heuteKey(), r))
      .map((r) => ({ r, rest: r.ziel - zahl(heuteKey(), r.id) }))
      .filter((x) => !x.r.limit && x.rest > 0);
    const hinweis = !db.routines.length
      ? 'Leg eine Routine an, dann kann ich wachsen.'
      : offen.length
        ? `Heute noch offen: ${offen.map((x) => `${x.r.name}${x.r.ziel > 1 ? ` (${fmt(x.rest)} übrig)` : ''}`).join(', ')}.`
        : frei(heuteKey()) ? 'Heute ist Ruhetag. Ich mach ein Nickerchen im Wasser.' : 'Alles erledigt. Ich glühe!';
    $('sprech').textContent = `${STIMMUNG_TEXT[m]} ${hinweis}`;

    $('energie-wert').textContent = e + ' %';
    $('energie-bar').style.width = e + '%';

    const vonStufe = STUFEN[st.index].min;
    const bisNext = st.next ? st.next.min : st.punkte;
    const span = st.next ? st.next.min - vonStufe : 1;
    const prozent = st.next ? Math.min(100, ((st.punkte - vonStufe) / span) * 100) : 100;
    $('naechste').textContent = st.next ? `bis ${st.next.name}` : 'abgeschlossen';
    $('wachstum-wert').textContent = st.next ? `${fmt(st.punkte)} / ${fmt(bisNext)}` : `${fmt(st.punkte)} Punkte`;
    $('wachstum-bar').style.width = prozent + '%';
  }

  $('pet-name').addEventListener('click', () => {
    const neu = prompt('Wie soll dein Capybara heißen?', db.petName);
    if (neu && neu.trim()) {
      db.petName = neu.trim().slice(0, 20);
      speichern();
      render();
    }
  });

  /* ---------- Wochenrückblick ---------- */
  let wocheZurueck = null; // 0 = laufende Woche, 1 = letzte Woche …
  const montag = (n) => { const h = keyZuDatum(heuteKey()); return addTage(h, -((h.getDay() + 6) % 7) - 7 * n); };
  function wochenWerte(n) {
    const a = montag(n);
    const ende = dkey(addTage(a, 6)) < heuteKey() ? dkey(addTage(a, 6)) : heuteKey();
    const tage = tageZwischen(dkey(a), ende);
    const gezaehlt = tage.filter((k) => !frei(k));
    const schnitt = gezaehlt.length ? gezaehlt.reduce((s, k) => s + anteil(k), 0) / gezaehlt.length : 0;
    const proRoutine = db.routines.map((r) => {
      const t = gezaehlt.filter((k) => zaehlt(k, r));
      return { r, n: t.length, q: t.length ? t.reduce((s, k) => s + grad(k, r), 0) / t.length : 0 };
    }).filter((x) => x.n).sort((x, y) => y.q - x.q);
    return { a, b: addTage(a, 6), tage, schnitt, voll: gezaehlt.filter((k) => anteil(k) >= 1).length, gezaehlt: gezaehlt.length, ruhe: tage.filter((k) => frei(k)).length, proRoutine, leer: !tage.some((k) => db.log[k] && Object.keys(db.log[k]).length) };
  }
  const kurzDatum = (d) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  function rueckblickDaten() {
    // Montags ist die neue Woche noch leer: dann zuerst die letzte Woche zeigen
    if (wocheZurueck === null) wocheZurueck = wochenWerte(0).leer && !wochenWerte(1).leer ? 1 : 0;
    const w = wochenWerte(wocheZurueck);
    const v = wochenWerte(wocheZurueck + 1);
    const diff = v.leer || w.leer ? null : Math.round(w.schnitt * 100) - Math.round(v.schnitt * 100);
    const beste = w.proRoutine[0];
    const schwach = w.proRoutine.length > 1 ? w.proRoutine[w.proRoutine.length - 1] : null;
    return { w, diff, beste, schwach: schwach && schwach.q < 1 ? schwach : null };
  }
  // Wochenziel: 5 ganze Tage. Zeigt, wie viele noch fehlen (nur für die laufende Woche)
  const WOCHENZIEL = 5;
  function zielZeile(w) {
    const fehlen = Math.max(0, WOCHENZIEL - w.voll);
    return `<p class="wochenziel">${fehlen ? `Wochenziel ${WOCHENZIEL} ganze Tage: noch <b>${fehlen}</b> ${fehlen === 1 ? 'Tag' : 'Tage'} fehlen.` : `Wochenziel ${WOCHENZIEL} ganze Tage geschafft.`}</p>`;
  }
  function renderRueckblick() {
    const { w, diff, beste, schwach } = rueckblickDaten();
    $('rb-titel').textContent = wocheZurueck === 0 ? 'Diese Woche' : wocheZurueck === 1 ? 'Letzte Woche' : `Vor ${wocheZurueck} Wochen`;
    $('rb-zeit').textContent = `${kurzDatum(w.a)} bis ${kurzDatum(w.b)}`;
    $('rb-vor').disabled = wocheZurueck === 0;
    $('rb-teilen').hidden = w.leer;
    $('rb-inhalt').innerHTML = w.leer ? '<p class="hint kl">In dieser Woche ist nichts eingetragen.</p>' : `
      <div class="rb-gross"><b>${Math.round(w.schnitt * 100)} %</b>${diff === null ? '' : `<span class="rb-diff ${diff >= 0 ? 'hoch' : 'runter'}">${diff > 0 ? '▲ +' : diff < 0 ? '▼ ' : '= '}${diff} zur Vorwoche</span>`}</div>
      <div class="rb-balken" aria-hidden="true">${w.tage.map((k, i) => `<div><i class="${frei(k) ? 'ruhe' : ''}" style="--h:${frei(k) ? 100 : Math.max(4, Math.round(anteil(k) * 100))}%"></i><span>${WOCHENTAGE[i]}</span></div>`).join('')}${WOCHENTAGE.slice(w.tage.length).map((t) => `<div><i class="kommt" style="--h:4%"></i><span>${t}</span></div>`).join('')}</div>
      ${wocheZurueck === 0 ? zielZeile(w) : ''}
      <p><b>${w.voll}</b> von ${w.gezaehlt} Tagen ganz geschafft${w.ruhe ? `, dazu ${w.ruhe} ${w.ruhe === 1 ? 'Ruhetag' : 'Ruhetage'}` : ''}.</p>
      ${beste && beste.q > 0 ? `<p>Am besten lief: <b>${esc(beste.r.emoji)} ${esc(beste.r.name)}</b> (${Math.round(beste.q * 100)} %)</p>` : ''}
      ${schwach ? `<p>Da geht noch was: <b>${esc(schwach.r.emoji)} ${esc(schwach.r.name)}</b> (${Math.round(schwach.q * 100)} %)</p>` : ''}`;
  }
  $('rb-zurueck').addEventListener('click', () => { wocheZurueck++; renderRueckblick(); });
  $('rb-vor').addEventListener('click', () => { wocheZurueck = Math.max(0, wocheZurueck - 1); renderRueckblick(); });
  // Rückblick als Bild (1080 x 1350), nur auf dem Gerät gezeichnet
  function rueckblickBild() {
    const { w, diff } = rueckblickDaten();
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 1350;
    const x = c.getContext('2d');
    const schrift = (px, fett) => { x.font = `${fett ? 800 : 500} ${px}px -apple-system, system-ui, sans-serif`; };
    const text = (t, px, farbe, y, fett) => { schrift(px, fett); x.fillStyle = farbe; x.fillText(t, 540, y); };
    const g = x.createLinearGradient(0, 0, 1080, 1350);
    g.addColorStop(0, '#141a33'); g.addColorStop(1, '#0b0d1c');
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    x.textAlign = 'center';
    text('Meine Woche', 66, '#ffffff', 140, true);
    text(`${kurzDatum(w.a)} bis ${kurzDatum(w.b)}`, 36, '#a9bcff', 200);
    text(`${Math.round(w.schnitt * 100)} %`, 220, '#5ef2c2', 460, true);
    if (diff !== null) text(`${diff >= 0 ? '+' : ''}${diff} zur Vorwoche`, 38, '#a9bcff', 530);
    WOCHENTAGE.forEach((name, i) => {
      const k = w.tage[i];
      const q = !k ? 0 : frei(k) ? 1 : anteil(k);
      const links = 90 + i * 132;
      const h = Math.max(14, Math.round(q * 420));
      x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(links, 600, 108, 420);
      x.fillStyle = k && frei(k) ? '#3a4270' : '#8f7bff'; if (k) x.fillRect(links, 1020 - h, 108, h);
      schrift(34); x.fillStyle = '#a9bcff'; x.fillText(name, links + 54, 1070);
    });
    text(`${w.voll} von ${w.gezaehlt} Tagen ganz geschafft`, 46, '#ffffff', 1170, true);
    text(`Serie: ${serie()} ${serie() === 1 ? 'Tag' : 'Tage'}`, 46, '#5ef2c2', 1245, true);
    return c;
  }
  $('rb-teilen').addEventListener('click', async () => {
    const [kopf, daten] = rueckblickBild().toDataURL('image/png').split(',');
    const datei = new File([Uint8Array.from(atob(daten), (z) => z.charCodeAt(0))], 'meine-woche.png', { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [datei] })) await navigator.share({ files: [datei] });
      else {
        const a = document.createElement('a');
        a.href = kopf + ',' + daten; a.download = datei.name; a.click();
        toast('Bild gespeichert');
      }
    } catch (e) { if (!e || e.name !== 'AbortError') toast('Teilen hat nicht geklappt'); }
  });

  /* ---------- Statistik ---------- */
  let zeitraum = 30; // 0 = alles
  function renderStatistik() {
    // Noch gar nichts eingetragen: freundlicher Hinweis statt einer Wand aus Nullen
    $('stat-leer').hidden = Object.values(db.log).some((t) => t && Object.keys(t).length);
    document.querySelectorAll('#zeitraum button').forEach((b) => b.classList.toggle('an', Number(b.dataset.tage) === zeitraum));
    renderRueckblick();
    const tage = tageListe(zeitraum).filter((k) => !frei(k));
    const ende = heuteKey();
    const werte = tage.map((k) => anteil(k));

    // Kennzahlen
    const schnitt = werte.length ? werte.reduce((s, v) => s + v, 0) / werte.length : 0;
    const volle = werte.filter((v) => v >= 1).length;
    let laengste = 0;
    let lauf = 0;
    for (const k of tageListe(0)) {
      if (frei(k)) continue;
      if (anteil(k) >= 1) { lauf++; laengste = Math.max(laengste, lauf); } else lauf = 0;
    }
    let abgeschlossen = 0;
    for (const k of tage) for (const r of db.routines) if (zaehlt(k, r) && fertigAm(k, r)) abgeschlossen++;
    const st = stufe();
    const kenn = [
      ['Ø Erfüllung', `${Math.round(schnitt * 100)} %`, `über ${tage.length} ${tage.length === 1 ? 'Tag' : 'Tage'}`],
      ['Volle Tage', `${volle}`, `von ${tage.length}`],
      ['Aktuelle Serie', `${serie()}`, 'Tage am Stück'],
      ['Längste Serie', `${laengste}`, 'Tage, insgesamt'],
      ['Abgeschlossen', `${fmt(abgeschlossen)}`, 'Routinen-Tage'],
      ['Punkte', `${fmt(st.punkte)}`, STUFEN[st.index].name],
    ];
    $('kennzahlen').innerHTML = kenn.map(([t, w, s]) =>
      `<div class="kenn"><span>${esc(t)}</span><b>${esc(w)}</b><small>${esc(s)}</small></div>`).join('');

    // Verlauf: ein Balken pro Tag
    const letzte = tage.slice(-120);
    const bw = 320 / letzte.length;
    const balken = letzte.map((k, i) => {
      const p = anteil(k);
      const h = Math.max(p > 0 ? 3 : 0, p * 140);
      return `<rect x="${(i * bw + 0.5).toFixed(2)}" y="${(146 - h).toFixed(2)}" width="${Math.max(1, bw - 1.2).toFixed(2)}" height="${h.toFixed(2)}" rx="1.5" fill="var(--accent)" opacity="${(0.3 + 0.7 * p).toFixed(2)}"/>`;
    }).join('');
    $('verlauf').innerHTML = `<line x1="0" x2="320" y1="6" y2="6" stroke="rgba(255,255,255,.12)" stroke-dasharray="3 4"/><line x1="0" x2="320" y1="76" y2="76" stroke="rgba(255,255,255,.08)" stroke-dasharray="3 4"/><line x1="0" x2="320" y1="146" y2="146" stroke="rgba(255,255,255,.2)"/>${balken}`;
    $('verlauf-achse').innerHTML = letzte.length ? `<span>${esc(keyZuDatum(letzte[0]).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }))}</span><span>${esc(keyZuDatum(ende).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }))}</span>` : '';

    // Kalender: 12 Wochen, Montag oben
    const heute = keyZuDatum(ende);
    const montagIdx = (heute.getDay() + 6) % 7;
    const start = addTage(heute, -(montagIdx + 7 * 11));
    const zellen = tageZwischen(dkey(start), ende).map((k) => {
      const p = Math.round(anteil(k) * 100);
      const f = frei(k);
      return `<i ${f ? 'class="ruhe" ' : ''}style="--h:${f ? 0 : p}" title="${esc(keyZuDatum(k).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }))}: ${f ? 'Ruhetag' : p + ' %'}"></i>`;
    });
    // Platz bis zum Ende der Woche auffüllen, damit das Raster stimmt
    while (zellen.length % 7) zellen.push('<i class="leer-feld"></i>');
    $('kalender').innerHTML = zellen.join('');

    // Wochentage: Ø pro Wochentag
    const summe = Array(7).fill(0);
    const anzahl = Array(7).fill(0);
    for (const k of tage) {
      const i = (keyZuDatum(k).getDay() + 6) % 7;
      summe[i] += anteil(k);
      anzahl[i]++;
    }
    $('wochentage').innerHTML = WOCHENTAGE.map((t, i) => {
      const p = anzahl[i] ? Math.round((summe[i] / anzahl[i]) * 100) : 0;
      return `<div class="wz"><span>${t}</span><div class="bar"><i style="width:${p}%"></i></div><b>${p} %</b></div>`;
    }).join('');

    const quoten = summe.map((s, i) => (anzahl[i] >= 2 ? s / anzahl[i] : -1));
    const top = quoten.indexOf(Math.max(...quoten));
    const unten = Math.min(...quoten.filter((q) => q >= 0));
    if (quoten[top] > 0 && quoten[top] > unten) {
      const lang = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
      $('wochentage').insertAdjacentHTML('beforeend', `<p class="hint kl">Dein stärkster Tag: <b>${lang[top]}</b> mit ${Math.round(quoten[top] * 100)} %.</p>`);
    }

    // Pro Routine
    $('routinen-stat').innerHTML = db.routines.length ? db.routines.map((r) => {
      const erstes = Object.keys(db.log).filter((k) => db.log[k] && db.log[k][r.id] !== undefined).sort()[0];
      const relevant = erstes ? tage.filter((k) => k >= erstes && dran(k, r) && (!r.limit || db.log[k])) : [];
      const erf = relevant.filter((k) => erfuellt(k, r)).length;
      const quote = relevant.length ? Math.round((erf / relevant.length) * 100) : 0;
      const summeR = tage.reduce((s, k) => s + zahl(k, r.id), 0);
      const einheit = r.einheit ? ' ' + esc(r.einheit) : '';
      const zusatz = r.limit
        ? `Insgesamt ${fmt(summeR)}${einheit}, Ø ${relevant.length ? (summeR / relevant.length).toFixed(1).replace('.', ',') : '0'} pro Tag`
        : `Insgesamt ${fmt(summeR)}${einheit}`;
      return `<div class="rs" style="--c:${esc(r.farbe)}">
        <div class="rs-kopf"><span class="emo">${esc(r.emoji)}</span><div class="info"><h3>${esc(r.name)}</h3><p>${erf} von ${relevant.length} Tagen erfüllt · ${zusatz}</p></div><b>${quote} %</b></div>
        <div class="bar"><i style="width:${quote}%"></i></div>
      </div>`;
    }).join('') : '<p class="hint">Noch keine Routinen, also noch nichts zu zählen.</p>';
  }
  document.querySelectorAll('#zeitraum button').forEach((b) => b.addEventListener('click', () => {
    zeitraum = Number(b.dataset.tage);
    renderStatistik();
  }));

  /* ---------- Routinen verwalten ---------- */
  function renderVerwalten() {
    $('verwalten').innerHTML = db.routines.length
      ? db.routines.map((r) => `
        <button class="verwalten-zeile" data-edit="${esc(r.id)}" style="--c:${esc(r.farbe)}">
          <span class="emo">${esc(r.emoji)}</span>
          <span class="info"><h3>${esc(r.name)}</h3><p>${KAT_NAME[r.kat || 'routine']} · ${r.limit ? 'Höchstens' : 'Ziel'} ${fmt(r.ziel)}${r.einheit ? ' ' + esc(r.einheit) : ''}${r.limit ? ' pro Tag' : r.ziel > 1 ? ` · Schritt ${fmt(r.schritt)}` : ' · Häkchen'}${Array.isArray(r.tage) ? ' · ' + r.tage.map((i) => WOCHENTAGE[i]).join(' ') : ''}</p></span>
          <span aria-hidden="true" style="color:var(--muted)">›</span>
        </button>`).join('')
      : '<p class="hint">Noch keine Routinen.</p>';
  }
  function renderVorschlaege() {
    const hat = new Set(db.routines.map((r) => r.name.trim().toLowerCase()));
    const offen = VORSCHLAEGE.filter((x) => !hat.has(x.name.toLowerCase()));
    $('vorschlaege').hidden = !offen.length;
    $('vorschlaege-liste').innerHTML = KATS.map(([kat, titel]) => {
      const gruppe = offen.filter((x) => x.kat === kat);
      if (!gruppe.length) return '';
      return `<p class="feld-titel">${titel}</p><div class="chips">${gruppe.map((x) =>
        `<button type="button" class="chip" data-vorschlag="${esc(x.name)}" style="--c:${esc(x.farbe)}"><span>${esc(x.emoji)}</span> ${esc(x.name)}${x.limit ? ' (max.)' : ''}</button>`).join('')}</div>`;
    }).join('');
  }
  $('vorschlaege-liste').addEventListener('click', (e) => {
    const b = e.target.closest('[data-vorschlag]');
    if (!b) return;
    const x = VORSCHLAEGE.find((v) => v.name === b.dataset.vorschlag);
    if (!x) return;
    db.routines.push({ id: uid(), seit: heuteKey(), ...x });
    speichern();
    toast(`${x.emoji} ${x.name} ist in deiner Liste. Antippen zum Anpassen.`);
    render();
  });
  $('verwalten').addEventListener('click', (e) => {
    const z = e.target.closest('[data-edit]');
    if (z) oeffneForm(db.routines.find((x) => x.id === z.dataset.edit));
  });

  // Tagesgrenze
  function renderGrenze() {
    if ($('grenze').value !== String(db.grenze)) $('grenze').value = String(db.grenze);
  }
  $('grenze').addEventListener('change', (e) => {
    db.grenze = Number(e.target.value);
    speichern();
    toast(`Dein Tag endet jetzt um ${String(db.grenze).padStart(2, '0')}:00 Uhr`);
    render();
  });

  let formEmoji = EMOJIS[0];
  let formEigen = null; // Symbol der bearbeiteten Routine, falls es nicht in der Auswahl steht (z. B. aus den Vorschlägen)
  let formFarbe = FARBEN[0];
  let formTage = [0, 1, 2, 3, 4, 5, 6];
  let formId = null;

  function bauFormAuswahl() {
    $('f-emojis').innerHTML = (formEigen ? [formEigen, ...EMOJIS] : EMOJIS).map((e) =>
      `<button type="button" data-emo="${esc(e)}" aria-pressed="${e === formEmoji}">${esc(e)}</button>`).join('');
    $('f-farben').innerHTML = FARBEN.map((c) =>
      `<button type="button" data-farbe="${c}" style="--c:${c}" aria-pressed="${c === formFarbe}" aria-label="Farbe ${c}"></button>`).join('');
  }
  $('f-emojis').addEventListener('click', (e) => {
    const b = e.target.closest('[data-emo]');
    if (b) { formEmoji = b.dataset.emo; bauFormAuswahl(); }
  });
  function bauTage() {
    $('f-tage').innerHTML = WOCHENTAGE.map((t, i) => `<button type="button" data-wt="${i}" aria-pressed="${formTage.includes(i)}">${t}</button>`).join('');
  }
  $('f-tage').addEventListener('click', (e) => {
    const b = e.target.closest('[data-wt]');
    if (!b) return;
    const i = Number(b.dataset.wt);
    const neu = formTage.includes(i) ? formTage.filter((x) => x !== i) : [...formTage, i].sort();
    if (!neu.length) { toast('Mindestens ein Tag muss bleiben'); return; }
    formTage = neu;
    bauTage();
  });
  $('f-farben').addEventListener('click', (e) => {
    const b = e.target.closest('[data-farbe]');
    if (b) { formFarbe = b.dataset.farbe; bauFormAuswahl(); }
  });

  function oeffneForm(r) {
    formId = r ? r.id : null;
    formEmoji = r ? r.emoji : EMOJIS[db.routines.length % EMOJIS.length];
    formEigen = r && r.emoji && !EMOJIS.includes(r.emoji) ? r.emoji : null;
    formFarbe = r ? r.farbe : FARBEN[db.routines.length % FARBEN.length];
    $('form-titel').textContent = r ? 'Routine bearbeiten' : 'Neue Routine';
    $('f-name').value = r ? r.name : '';
    $('f-ziel').value = r ? r.ziel : 1;
    $('f-schritt').value = r ? r.schritt : 1;
    $('f-kat').value = r ? (r.kat || 'routine') : 'routine';
    $('f-einheit').value = r ? (r.einheit || '') : '';
    $('f-limit').checked = !!(r && r.limit);
    $('f-loeschen').hidden = !r;
    formTage = r && Array.isArray(r.tage) ? [...r.tage] : [0, 1, 2, 3, 4, 5, 6];
    bauFormAuswahl();
    bauTage();
    clearTimeout($('sheet')._zu); $('sheet').classList.remove('zu');
    $('sheet').hidden = false;
    setTimeout(() => $('f-name').focus(), 50);
  }
  // Weich schließen (bei reduzierter Bewegung sofort)
  function schliesse(el) {
    if (el.hidden) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.hidden = true; return; }
    el.classList.add('zu');
    clearTimeout(el._zu);
    el._zu = setTimeout(() => { el.hidden = true; el.classList.remove('zu'); }, 180);
  }
  const schliesseForm = () => schliesse($('sheet'));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('sheet').hidden) schliesseForm();
    else if (!$('news').hidden) $('btn-news').click();
  });

  $('btn-neu').addEventListener('click', () => oeffneForm(null));
  $('f-abbruch').addEventListener('click', schliesseForm);
  $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) schliesseForm(); });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('f-speichern').querySelector('.fs-ring')) return;
    const name = $('f-name').value.trim();
    if (!name || $('sheet').classList.contains('zu')) return;
    const ziel = Math.max(1, Math.min(10000, parseInt($('f-ziel').value, 10) || 1));
    let schritt = Math.max(1, Math.min(1000, parseInt($('f-schritt').value, 10) || 1));
    const limit = $('f-limit').checked;
    if (ziel === 1 || limit) schritt = 1;
    schritt = Math.min(schritt, ziel);
    const kat = KAT_NAME[$('f-kat').value] ? $('f-kat').value : 'routine';
    const einheit = $('f-einheit').value.trim().slice(0, 12);
    const daten = { name, emoji: formEmoji, ziel, schritt, farbe: formFarbe, kat, einheit, limit, tage: formTage.length === 7 ? undefined : formTage };
    if (formId) {
      Object.assign(db.routines.find((x) => x.id === formId), daten);
    } else {
      db.routines.push({ id: uid(), seit: heuteKey(), ...daten });
    }
    const text = formId ? 'Gespeichert' : 'Routine angelegt';
    speichern();
    render();
    await window.Feinschliff?.ring('#f-speichern').haken(150);
    schliesseForm();
    toast(text);
  });

  $('f-loeschen').addEventListener('click', () => {
    if (!formId) return;
    const r = db.routines.find((x) => x.id === formId);
    if (!confirm(`„${r.name}“ wirklich löschen? Der Verlauf dazu geht verloren.`)) return;
    // Für „Rückgängig“: Routine, Position und Verlauf merken
    const pos = db.routines.indexOf(r), id = formId, verlauf = {};
    for (const k in db.log) if (db.log[k][id] !== undefined) verlauf[k] = db.log[k][id];
    db.routines = db.routines.filter((x) => x.id !== id);
    for (const k in db.log) delete db.log[k][id];
    speichern();
    schliesseForm();
    toast('Routine gelöscht', () => {
      db.routines.splice(Math.min(pos, db.routines.length), 0, r);
      for (const k in verlauf) { db.log[k] = db.log[k] || {}; db.log[k][id] = verlauf[k]; }
      speichern(); render(); toast('Wiederhergestellt');
    });
    render();
  });

  /* ---------- Sichern / Laden ---------- */
  $('btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `habit-tracker-${heuteKey()}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });
  $('btn-import').addEventListener('click', () => $('datei-import').click());
  $('datei-import').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if (!d || !Array.isArray(d.routines)) throw new Error('falsch');
        if (!confirm('Die Daten auf diesem Gerät werden durch die Datei ersetzt. Weiter?')) return;
        db = migrieren(saeubern({ routines: d.routines, log: d.log || {}, petName: d.petName || 'Capy', grenze: d.grenze, v: d.v, notizen: d.notizen || {}, ruhe: d.ruhe || {} }));
        speichern();
        toast('Geladen');
        render();
      } catch (err) {
        toast('Die Datei passt nicht');
      }
    };
    reader.readAsText(f);
  });

  /* ---------- Navigation ---------- */
  const TITEL = { heute: 'Heute', pet: 'Capybara', statistik: 'Statistik', routinen: 'Routinen' };
  function zeige(view) {
    aktuelleSeite = view;
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + view));
    document.querySelectorAll('.nav').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    $('titel').textContent = view === 'heute' && tag() !== heuteKey() ? 'Nachtrag' : TITEL[view];
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('.nav').forEach((b) => b.addEventListener('click', () => zeige(b.dataset.view)));
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => {
    zeige(b.dataset.goto);
    oeffneForm(null);
  }));

  /* ---------- Hilfen ---------- */
  let toastTimer;
  function toast(text, rueckgaengig) {
    const t = $('toast');
    t.textContent = text;
    if (rueckgaengig) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Rückgängig';
      b.addEventListener('click', () => { t.hidden = true; rueckgaengig(); });
      t.append(b);
    }
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, rueckgaengig ? 5000 : 1800);
  }

  function render() {
    renderHeute();
    renderVerwalten();
    renderVorschlaege();
    renderGrenze();
    renderStatistik();
  }

  /* ---------- Neuigkeiten ---------- */
  function zeigeNeuigkeiten() {
    if (localStorage.getItem(NEWS_KEY) === NEWS_ID) return;
    $('news-liste').innerHTML = NEWS.map((t) => `<li>${esc(t)}</li>`).join('');
    $('news').hidden = false;
  }
  $('btn-news').addEventListener('click', () => {
    localStorage.setItem(NEWS_KEY, NEWS_ID);
    schliesse($('news'));
  });

  /* ---------- Start ---------- */
  speichern();
  render();
  zeigeNeuigkeiten();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  // Tageswechsel (z. B. App über Nacht offen): neu zeichnen, solange kein Nachtrag angezeigt wird
  // Auch der Abend-Hinweis ab 20 Uhr soll ohne Antippen erscheinen
  const stand = () => heuteKey() + (new Date().getHours() >= 20 ? ' abend' : '');
  let letzterStand = stand();
  const nachsehen = () => { if (stand() !== letzterStand) { letzterStand = stand(); render(); } };
  setInterval(nachsehen, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) nachsehen(); });
})();
