/* „held“: die Heute-Ansicht als eigenständiger Baustein (dazu held.css, alles unter .held).
   Einbau:  const h = Held.ein(container, { lesen, aendern, frisch, hinweis, mehr })  ->  { zeichne(), auftritt(), ende() }
   lesen() = Daten (Format habit.v1) oder null · aendern(fn) = fn(daten), speichern, ggf. Promise · frisch() = Promise<true, wenn Neues da ist>
   hinweis(text, rueckgaengig?) = kurze Meldung · mehr(id) = optional, öffnet die volle Bearbeitung der App
   Keine globalen IDs. Geschrieben wird nur über aendern(); bewegte Flächen laufen nur, solange sie zu sehen sind. */
(function () {
  'use strict';
  const ruhe = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => ruhe.matches;
  const pad = (n) => String(n).padStart(2, '0');
  const tKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const vomKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const zahlText = (n) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
  const haptik = (m) => { if (navigator.vibrate) navigator.vibrate(m || 10); };
  const datumText = (k, o) => vomKey(k).toLocaleDateString('de-DE', o || { weekday: 'long', day: 'numeric', month: 'long' });
  const tageText = (n) => n + (n === 1 ? ' Tag' : ' Tage');

  function el(tag, attr, kinder) {
    const e = document.createElement(tag);
    for (const k in attr || {}) {
      if (k === 'class') e.className = attr[k]; else if (k === 'text') e.textContent = attr[k]; else e.setAttribute(k, attr[k]);
    }
    for (const c of [].concat(kinder === undefined ? [] : kinder)) if (c != null && c !== false) e.append(c);
    return e;
  }
  // Nur für feste Zeichnungen aus dieser Datei, nie für eingegebene Texte
  const svg = (inhalt, klasse, box) => { const s = document.createElement('span'); s.className = klasse || ''; s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg viewBox="' + (box || '0 0 24 24') + '">' + inhalt + '</svg>'; return s; };
  const knopf = (klasse, text, tun, label) => { const k = el('button', { type: 'button', class: klasse, text }); if (label) k.setAttribute('aria-label', label); k.addEventListener('click', tun); return k; };
  const FLAMME = '<path d="M12.6 2.5c.5 3.6-1.6 5.1-3.2 7C7.9 11.2 6.5 12.9 6.5 15.3A5.7 5.7 0 0 0 12.2 21a5.7 5.7 0 0 0 5.7-5.8c0-2.5-1.2-4.3-2.3-5.6-.2 1.5-.8 2.4-1.7 3 .6-3.7.3-7.5-1.3-10.1z"/>';

  const WORTE = { wasser: ['wasser', 'water', 'getrunken', 'glas', 'gläser'], essen: ['protein', 'eiweiß', 'eiweiss', 'essen', 'shake', 'mahlzeit'], supp: ['kreatin', 'vitamin', 'magnesium', 'omega', 'zink', 'tablette'] };
  const vorschlag = (name, emoji, ziel, schritt, kat, einheit) => ({ name, emoji, ziel, schritt, kat, einheit: einheit || '', limit: false });
  const STARTER = [
    vorschlag('Wasser', '💧', 2000, 250, 'wasser', 'ml'),
    vorschlag('Lesen', '📚', 20, 10, 'routine', 'Min'),
    vorschlag('10.000 Schritte', '👟', 10000, 1000, 'routine', 'Schritte'),
    vorschlag('Meditieren', '🧘', 10, 5, 'routine', 'Min'),
    vorschlag('Obst und Gemüse', '🥗', 5, 1, 'essen', 'Portionen'),
    vorschlag('Vitamin D', '☀️', 1, 1, 'supp'),
    vorschlag('Früh ins Bett', '😴', 1, 1, 'routine'),
    vorschlag('Raus an die frische Luft', '🌞', 1, 1, 'routine')
  ];
  const FARBEN = ['#5ef2c2', '#38d6ff', '#7aa2ff', '#b8ec7c', '#38d6ff', '#5ef2c2'];
  const PILLEN = [
    '<g transform="rotate(-38 32 32)"><rect class="p2" x="8" y="21" width="48" height="22" rx="11"/><path class="p1" d="M19 21h13v22H19a11 11 0 0 1 0-22z"/><rect x="14" y="24" width="36" height="5" rx="2.5" fill="#fff" opacity=".55"/></g>',
    '<ellipse class="p1" cx="32" cy="36" rx="23" ry="17"/><ellipse class="p2" cx="32" cy="30" rx="23" ry="17"/><path d="M16 36L48 24" stroke="#7d9cc9" stroke-width="2.5" stroke-linecap="round"/>',
    '<g transform="rotate(24 32 32)"><rect class="p3" x="17" y="10" width="30" height="46" rx="15"/><ellipse cx="26" cy="24" rx="5" ry="11" fill="#fff" opacity=".6"/></g>'
  ];

  function ein(wurzel, H) {
    let db = null, wahl = null;                // wahl: null = heute, sonst nachgetragener Tag
    let auffrischen = [], form = '', warVoll = null, vollTag = '';
    let kugelStand = 0, stoss = 0, funken = [], tuerme = [], gebaut = false, entwurf = '';
    let offenZiel = null, offenZeile = null;   // was gerade aufgeklappt ist, überlebt den Neuaufbau
    let zeigePrtz = null, zeigeZahl = null, zeigeVon = null, tagZeile = null, gruss = null, satz = null, chips = null, haupt = null;
    const reihenMerker = new Map();
    wurzel.classList.add('held');
    const innen = el('div', { class: 'hd-innen' });
    wurzel.replaceChildren(innen);

    const melde = (text, zurueck) => { if (H.hinweis) H.hinweis(text, zurueck); };
    const lesen = () => { const d = H.lesen(); if (d && Array.isArray(d.routines)) { d.log = d.log || {}; return d; } return null; };

    /* ---------- Rechnen (wie im Habit-Tracker) ---------- */
    const heute = () => tKey(new Date(Date.now() - ((db && db.grenze) || 0) * 3600e3));
    const tag = () => (wahl && wahl < heute() ? wahl : heute());
    const warten = new Map();   // Tag|id -> Wert, der noch unterwegs ist: so springt nichts zurück
    const zahl = (k, id) => (warten.has(k + '|' + id) ? warten.get(k + '|' + id) : (db.log[k] && db.log[k][id]) || 0);
    const wert = (id) => zahl(tag(), id);
    const dran = (k, r) => !Array.isArray(r.tage) || r.tage.includes((vomKey(k).getDay() + 6) % 7);
    const zaehlt = (k, r) => dran(k, r) && (!r.seit || k >= r.seit || zahl(k, r.id) > 0);
    const frei = (k) => !!(db.ruhe && db.ruhe[k]) || (db.routines.length > 0 && !db.routines.some((r) => zaehlt(k, r)));
    const ziel = (r) => Math.max(1, r.ziel || 1);
    const schritt = (r) => Math.max(1, r.schritt || 1);
    function grad(k, r) {
      const c = zahl(k, r.id);
      if (r.limit) { if (k !== heute() && !db.log[k]) return 0; return c <= r.ziel ? 1 : Math.max(0, 1 - (c - r.ziel) / ziel(r)); }
      return Math.min(c, ziel(r)) / ziel(r);
    }
    const erfuellt = (k, r) => (r.limit ? grad(k, r) >= 1 : zahl(k, r.id) >= ziel(r));
    function anteil(k) {
      const rs = db.routines.filter((r) => zaehlt(k, r));
      return rs.length ? rs.reduce((s, r) => s + grad(k, r), 0) / rs.length : 0;
    }
    const ersterTag = () => Object.keys(db.log).sort()[0];
    function serie() {
      const start = ersterTag();
      if (!start || !db.routines.length) return 0;
      let n = 0, d = vomKey(heute());
      if (!frei(tKey(d)) && anteil(tKey(d)) < 1) d = plus(d, -1);
      for (; tKey(d) >= start; d = plus(d, -1)) {
        if (frei(tKey(d))) continue;
        if (anteil(tKey(d)) < 1) break;
        n++;
      }
      return n;
    }
    function reihe(r, bis) {
      const start = ersterTag();
      if (!start || r.limit) return 0;
      let n = 0;
      for (let d = vomKey(bis); tKey(d) >= start; d = plus(d, -1)) {
        const k = tKey(d);
        if (db.ruhe && db.ruhe[k]) continue;
        if (!zaehlt(k, r)) { if (dran(k, r)) break; continue; }
        if (erfuellt(k, r)) n++; else if (k !== bis) break;
      }
      return n;
    }
    const perfekt = () => Object.keys(db.log).filter((k) => k <= heute() && !frei(k) && anteil(k) >= 1).length;
    const offeneZahl = (k) => db.routines.filter((r) => zaehlt(k, r) && !erfuellt(k, r)).length;
    function kat(r) {
      if (r.limit) return 'grenze';
      if (r.kat === 'wasser' && ziel(r) > 1) return 'wasser';
      if (r.kat === 'supp') return 'supp';
      if (r.kat === 'essen' && ziel(r) >= 20) return 'essen';
      return ziel(r) > 1 ? 'zaehler' : 'haken';
    }
    const mitEinheit = (r, c) => zahlText(c) + ' / ' + zahlText(r.ziel) + (r.einheit ? ' ' + r.einheit : '');
    const nameMit = (r) => (r.emoji ? r.emoji + ' ' : '') + r.name;

    /* ---------- Schreiben ---------- */
    const schreibe = (tun) => Promise.resolve(H.aendern(tun)).then(() => zeichne());
    function setze(aenderungen, sagen, auchZurueck, k) {
      k = k || tag();
      const vorher = {};
      for (const id in aenderungen) { vorher[id] = zahl(k, id); warten.set(k + '|' + id, Math.max(0, aenderungen[id])); }
      frischen();
      Promise.resolve(H.aendern((d) => {
        d.log = d.log || {}; d.log[k] = d.log[k] || {};
        for (const id in aenderungen) { if (aenderungen[id] > 0) d.log[k][id] = aenderungen[id]; else delete d.log[k][id]; }
      })).then(() => { for (const id in aenderungen) warten.delete(k + '|' + id); zeichne(); });
      if (sagen) melde(sagen, () => { setze(vorher, null, null, k); if (auchZurueck) auchZurueck(); });
    }
    const um = (r, delta) => setze({ [r.id]: Math.max(0, wert(r.id) + delta) }, (delta > 0 ? '+ ' : '− ') + zahlText(Math.abs(delta)) + (r.einheit ? ' ' + r.einheit : '') + ' ' + r.name);

    function anlegen(liste, getan) {
      const k = tag(), basis = db.routines.length;
      const neue = liste.map((v, i) => Object.assign({ id: 'h' + Date.now().toString(36) + i + Math.random().toString(36).slice(2, 5), farbe: FARBEN[(basis + i) % FARBEN.length], seit: getan ? k : heute() }, v));
      schreibe((d) => {
        d.routines.push(...neue);
        if (getan) { d.log = d.log || {}; d.log[k] = d.log[k] || {}; neue.forEach((r) => { d.log[k][r.id] = r.ziel; }); }
      });
      const weg = () => { const ids = new Set(neue.map((r) => r.id)); schreibe((d) => { d.routines = d.routines.filter((r) => !ids.has(r.id)); for (const t in d.log) ids.forEach((id) => delete d.log[t][id]); }); };
      melde(neue.length === 1 ? neue[0].name + ' angelegt' : neue.length + ' Gewohnheiten angelegt', weg);
      return weg;
    }
    function entfernen(r) {
      if (!window.confirm('„' + r.name + '“ wirklich entfernen? Der Verlauf dazu geht verloren.')) return;
      const id = r.id, pos = db.routines.findIndex((x) => x.id === id), kopie = Object.assign({}, r), verlauf = {};
      for (const k in db.log) if (db.log[k][id] !== undefined) verlauf[k] = db.log[k][id];
      offenZeile = null;
      schreibe((d) => { d.routines = d.routines.filter((x) => x.id !== id); for (const k in d.log) delete d.log[k][id]; });
      melde(kopie.name + ' entfernt', () => schreibe((d) => {
        if (d.routines.some((x) => x.id === id)) return;
        d.routines.splice(Math.min(pos, d.routines.length), 0, kopie);
        for (const k in verlauf) { d.log[k] = d.log[k] || {}; d.log[k][id] = verlauf[k]; }
      }));
    }
    function aendereGewohnheit(id, felder) {
      schreibe((d) => { const r = d.routines.find((x) => x.id === id); if (r) Object.assign(r, felder); });
    }

    function waehle(k) {
      wahl = k >= heute() ? null : k;
      haptik();
      zeichne();
    }

    /* ---------- Rollende Zahl ---------- */
    function rolle(e, text) {
      if (e.dataset.wert === text) return;
      const zeichen = [...text], gestalt = text.replace(/\d/g, '0');
      if (e.dataset.form !== gestalt) {
        e.dataset.form = gestalt;
        e.replaceChildren(el('span', { class: 'hd-nur-vorlesen' }), ...zeichen.map((z) => (/\d/.test(z)
          ? el('span', { class: 'hd-rad', 'aria-hidden': 'true' }, el('span', null, [...'0123456789'].map((n) => el('i', { text: n }))))
          : el('span', { class: 'hd-fest', text: z, 'aria-hidden': 'true' }))));
        e.getBoundingClientRect();
      }
      e.dataset.wert = text;
      e.firstChild.textContent = text;
      zeichen.forEach((z, i) => {
        if (!/\d/.test(z)) return;
        const s = e.children[i + 1].firstChild, soll = 'translateY(' + -z + 'em)';
        if (s.style.transform !== soll) {
          s.style.transform = soll;
          if (!still() && s.animate) s.animate([{ filter: 'blur(3px)' }, { filter: 'blur(0)' }], { duration: 500 });
        }
      });
    }

    /* ---------- Zeichenflächen: eine Schleife, 30 Bilder, nur solange sichtbar ---------- */
    const flaechen = new Set();
    let laeuft = 0, zuletzt = 0;
    const gesehen = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.target.flaeche) { e.target.flaeche.sichtbar = e.isIntersecting; wecken(); } })) : null;
    function flaeche(klasse, hoehe, male) {
      const c = el('canvas', { class: klasse, 'aria-hidden': 'true' });
      c.style.height = hoehe + 'px';
      // Nach dem ersten Aufbau ohne Auftritt: sonst wüchse die Stadt bei jeder Änderung neu
      const f = { c, male, sichtbar: !gesehen, t0: performance.now() - (gebaut ? 9000 : 0), h: hoehe };
      c.flaeche = f; flaechen.add(f); if (gesehen) gesehen.observe(c);
      return f;
    }
    function malen(f, jetzt, dt) {
      const b = f.c.clientWidth;
      if (!b) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1), bw = Math.round(b * dpr), bh = Math.round(f.h * dpr);
      if (f.c.width !== bw || f.c.height !== bh) { f.c.width = bw; f.c.height = bh; }
      const x = f.c.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, b, f.h);
      f.male(x, b, f.h, (jetzt - f.t0) / 1000, dt);
      return true;
    }
    function takt(jetzt) {
      laeuft = 0;
      if (document.hidden) return;
      if (!still() && zuletzt && jetzt - zuletzt < 32) { laeuft = requestAnimationFrame(takt); return; }
      const dt = Math.min(0.06, (jetzt - (zuletzt || jetzt - 33)) / 1000);
      zuletzt = jetzt;
      let offen = false;
      for (const f of flaechen) {
        if (f.sichtbar && malen(f, still() ? f.t0 + 9000 : jetzt, still() ? 1 : dt)) offen = true;
      }
      if (offen && !still()) laeuft = requestAnimationFrame(takt);
    }
    function wecken() { if (!laeuft) { zuletzt = 0; laeuft = requestAnimationFrame(takt); } }

    const sanft = (ist, soll, dt, k) => (still() ? soll : ist + (soll - ist) * Math.min(1, dt * (k || 5)));
    function welle(x, links, rechts, y, boden, t, hub, phase) {
      x.beginPath(); x.moveTo(links, boden);
      for (let i = links; i <= rechts; i += 4) x.lineTo(i, y + Math.sin(i / 24 + t * 2.2 + phase) * hub + Math.sin(i / 11 - t * 3.1) * hub * 0.35);
      x.lineTo(rechts, boden); x.closePath();
    }

    /* ---------- Kopf: Kugel über der Stadt der letzten 28 Tage ---------- */
    function baueBuehne() {
      const f = flaeche('hd-buehne', 404, maleBuehne);
      f.c.addEventListener('click', (e) => {
        const r = f.c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
        let treffer = null;
        for (const t of tuerme) if (Math.abs(px - t.x) <= t.w / 2 && py <= t.y + t.d / 2 && py >= t.y - t.h - t.d / 2) treffer = t;
        if (!treffer) { stoss = 1; haptik(); wecken(); return; }
        waehle(treffer.k);
      });
      zeigeZahl = el('b', { class: 'hd-riesig hd-zahl' });
      zeigeVon = el('span');
      tagZeile = el('p', { class: 'hd-tagzeile' });
      chips = el('div', { class: 'hd-chips' });
      return el('section', { class: 'hd-buehnenfeld' }, [
        f.c,
        el('div', { class: 'hd-mitte', 'aria-live': 'polite' }, [zeigeZahl, zeigeVon]),
        tagZeile, chips
      ]);
    }
    function maleBuehne(x, b, h, t, dt) {
      const k0 = tag(), soll = anteil(k0), voll = soll >= 1;
      kugelStand = sanft(kugelStand, soll, dt, 3);
      stoss = Math.max(0, stoss - dt * 1.4);
      const cx = b / 2, cy = 104 + (still() ? 0 : Math.sin(t * 0.9) * 5), R = 86;

      if (voll) {   // Strahlenkranz, wenn alles geschafft ist
        x.save(); x.translate(cx, cy); x.rotate(still() ? 0 : t * 0.12);
        for (let i = 0; i < 14; i++) {
          x.rotate(Math.PI / 7);
          const g = x.createLinearGradient(0, R, 0, R + 90);
          g.addColorStop(0, 'rgba(150,255,214,.34)'); g.addColorStop(1, 'rgba(150,255,214,0)');
          x.fillStyle = g; x.beginPath(); x.moveTo(-6, R); x.lineTo(6, R); x.lineTo(16, R + 90); x.lineTo(-16, R + 90); x.fill();
        }
        x.restore();
      }

      // Stadt: 4 Wochen, hinten die älteste, vorne die laufende
      const w = Math.min(46, (b - 16) / 5.8), d = w * 0.5, basisY = 264;
      const jetzt = vomKey(heute()), montag = plus(jetzt, -((jetzt.getDay() + 6) % 7));
      tuerme = [];
      for (let z = 0; z < 4; z++) {
        for (let s = 0; s < 7; s++) {
          const k = tKey(plus(montag, (z - 3) * 7 + s));
          const zukunft = k > heute(), an = k === k0;
          const a = zukunft ? 0 : an ? kugelStand : anteil(k);
          const hoch = klemme((t - 0.15 - (z + s) * 0.06) * 1.8, 0, 1);
          const federn = still() ? 1 : 1 - Math.pow(1 - hoch, 3) + Math.sin(hoch * Math.PI) * 0.12;
          const th = (zukunft ? 2 : 4 + a * 64) * federn;
          const px = cx + (s - z - 1.5) * w / 2, py = basisY + (s + z) * d / 2;
          turm(x, px, py, w * 0.88, d * 0.88, th, a, an, zukunft);
          if (!zukunft) tuerme.push({ x: px, y: py, w: w * 0.88, d: d * 0.88, h: th, k });
        }
      }

      const licht = x.createRadialGradient(cx, cy + R, 4, cx, cy + R, R * 1.5);
      licht.addColorStop(0, 'rgba(90,225,255,.35)'); licht.addColorStop(1, 'rgba(90,225,255,0)');
      x.fillStyle = licht; x.fillRect(cx - R * 1.6, cy, R * 3.2, R * 2);

      // Glaskugel
      x.save();
      x.beginPath(); x.arc(cx, cy, R - 9, 0, Math.PI * 2); x.clip();
      x.fillStyle = 'rgba(8,26,62,.78)'; x.fillRect(cx - R, cy - R, R * 2, R * 2);
      const spiegel = cy + (R - 9) - kugelStand * (R - 9) * 2;
      const hub = still() ? 0 : 4 + stoss * 9;
      x.fillStyle = voll ? 'rgba(130,255,205,.4)' : 'rgba(46,140,255,.55)';
      welle(x, cx - R, cx + R, spiegel - 3, cy + R, t * 0.8, hub, 2.4); x.fill();
      const g = x.createLinearGradient(0, spiegel, 0, cy + R);
      g.addColorStop(0, voll ? '#4fe0b0' : '#3fc8f5'); g.addColorStop(1, voll ? '#0d7a72' : '#1c46c6');
      x.fillStyle = g; welle(x, cx - R, cx + R, spiegel, cy + R, t, hub, 0); x.fill();
      x.fillStyle = 'rgba(255,255,255,.45)';
      for (let i = 0; i < 9; i++) {
        const lauf = ((t * (0.12 + (i % 3) * 0.05) + i * 0.37) % 1), by = cy + R - lauf * (cy + R - spiegel);
        if (by > spiegel + 6 && kugelStand > 0.05) { x.beginPath(); x.arc(cx - 50 + ((i * 47) % 100) + Math.sin(t * 2 + i) * 3, by, 1 + (i % 3) * 0.8, 0, Math.PI * 2); x.fill(); }
      }
      x.restore();
      // Ring und Glanz
      x.lineWidth = 5; x.strokeStyle = 'rgba(160,215,255,.18)';
      x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = voll ? '#8affd0' : '#8ff3ff'; x.lineCap = 'round'; x.shadowColor = x.strokeStyle; x.shadowBlur = 14;
      x.beginPath(); x.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, kugelStand)); x.stroke();
      x.shadowBlur = 0;
      const gw = -Math.PI / 2 + Math.PI * 2 * kugelStand;
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + Math.cos(gw) * R, cy + Math.sin(gw) * R, 3.5, 0, Math.PI * 2); x.fill();
      x.lineWidth = 7; x.strokeStyle = 'rgba(255,255,255,.24)';
      x.beginPath(); x.arc(cx, cy, R - 20, Math.PI * 1.08, Math.PI * 1.42); x.stroke();

      funken = funken.filter((p) => (p.leben -= dt) > 0);
      for (const p of funken) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
        x.globalAlpha = Math.min(1, p.leben); x.fillStyle = p.farbe;
        x.beginPath(); x.arc(cx + p.x, cy + p.y, p.r, 0, Math.PI * 2); x.fill();
      }
      x.globalAlpha = 1;
    }
    function turm(x, px, py, w, d, h, a, an, zukunft) {
      const o = py - h;
      const hell = an ? ['#c9fbff', '#4fd8ff', '#2596ef'] : a >= 1 ? ['#d6fff0', '#6fdcc0', '#35a99a'] : ['rgba(150,190,240,.5)', 'rgba(82,124,196,.55)', 'rgba(52,88,158,.6)'];
      if (zukunft) { x.strokeStyle = 'rgba(160,200,255,.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py - d / 2); x.lineTo(px + w / 2, py); x.lineTo(px, py + d / 2); x.lineTo(px - w / 2, py); x.closePath(); x.stroke(); return; }
      if (an) { x.shadowColor = '#5fe4ff'; x.shadowBlur = 18; }
      x.fillStyle = hell[1]; x.beginPath(); x.moveTo(px - w / 2, o); x.lineTo(px, o + d / 2); x.lineTo(px, py + d / 2); x.lineTo(px - w / 2, py); x.fill();
      x.fillStyle = hell[2]; x.beginPath(); x.moveTo(px + w / 2, o); x.lineTo(px, o + d / 2); x.lineTo(px, py + d / 2); x.lineTo(px + w / 2, py); x.fill();
      x.fillStyle = hell[0]; x.beginPath(); x.moveTo(px, o - d / 2); x.lineTo(px + w / 2, o); x.lineTo(px, o + d / 2); x.lineTo(px - w / 2, o); x.fill();
      x.shadowBlur = 0;
    }
    function feuerwerk() {
      stoss = 1;
      if (still()) return;
      for (let i = 0; i < 90; i++) {
        const w = Math.random() * Math.PI * 2, v = 80 + Math.random() * 190;
        funken.push({ x: Math.cos(w) * 80, y: Math.sin(w) * 80, vx: Math.cos(w) * v, vy: Math.sin(w) * v - 60, leben: 0.8 + Math.random(), r: 1 + Math.random() * 2.6, farbe: ['#fff', '#8affd0', '#8ff3ff', '#9db8ff'][i % 4] });
      }
      haptik([20, 40, 30]);
    }

    /* ---------- Tag wechseln ---------- */
    function baueTagwahl() {
      const k = tag(), istHeute = k === heute();
      const datum = el('input', { type: 'date', 'aria-label': 'Tag auswählen' });
      datum.max = heute(); datum.value = k;
      datum.addEventListener('change', () => { if (datum.value) waehle(datum.value); });
      const vor = knopf('hd-pfeil', '›', () => waehle(tKey(plus(vomKey(tag()), 1))), 'Einen Tag vor');
      vor.disabled = istHeute;
      return el('div', { class: 'hd-tagwahl' }, [
        knopf('hd-pfeil', '‹', () => waehle(tKey(plus(vomKey(tag()), -1))), 'Einen Tag zurück'),
        el('label', { class: 'hd-tagmitte' }, [el('b', { text: istHeute ? 'Heute' : datumText(k, { weekday: 'short', day: 'numeric', month: 'short' }) }), el('span', { text: istHeute ? 'Tippen für einen anderen Tag' : 'Nachtrag für diesen Tag' }), datum]),
        vor,
        istHeute ? null : knopf('hd-zurueck', 'Zurück zu heute', () => waehle(heute()))
      ]);
    }

    /* ---------- Sätze statt Tippen: Marken erscheinen beim Schreiben und fliegen in die Liste ---------- */
    function deuten(text) {
      return text.split(/,|;|\n|\bund\b|\+/i).map((s) => s.trim()).filter((s) => s.length > 1).slice(0, 8).map((teil) => {
        const m = teil.match(/(\d+(?:[.,]\d+)?)\s*(ml|l\b|liter|g\b|gramm|kg)?/i);
        let n = m ? Number(m[1].replace(',', '.')) : null;
        const einheit = m && m[2] ? m[2].toLowerCase() : '';
        const rest = teil.replace(m ? m[0] : '', '').replace(/\b(mal|x|gläser|glas|stück|getrunken|gegessen|genommen|gemacht|erledigt)\b/gi, '').trim().toLowerCase();
        const klein = teil.toLowerCase();
        const passt = db.routines.find((r) => r.name.toLowerCase() === klein || r.name.toLowerCase() === rest)
          || db.routines.find((r) => rest.length > 2 && (r.name.toLowerCase().includes(rest) || rest.includes(r.name.toLowerCase().replace(/ (nehmen|trinken|essen)$/, ''))))
          || db.routines.find((r) => WORTE[r.kat] && WORTE[r.kat].some((w) => klein.includes(w)));
        if (!passt) return { neu: teil.slice(0, 40), text: 'Neu: ' + teil.slice(0, 40) };
        if (n != null && /^l/.test(einheit) && /ml/i.test(passt.einheit || '')) n *= 1000;
        const plusWert = n != null ? n : ziel(passt) <= 1 ? 1 : schritt(passt);
        return { r: passt, plusWert, text: nameMit(passt) + (ziel(passt) > 1 ? ' +' + zahlText(plusWert) + (passt.einheit ? ' ' + passt.einheit : '') : '') };
      });
    }
    function baueEingabe() {
      const feld = el('input', { type: 'text', placeholder: 'z. B. Lesen, 500 ml Wasser', 'aria-label': 'Was hast du gemacht?', autocomplete: 'off', enterkeyhint: 'send', maxlength: '200', 'data-merk': 'eingabe' });
      const marken = el('div', { class: 'hd-marken', 'aria-live': 'polite' });
      const forml = el('form', { class: 'hd-karte hd-breit' }, [
        el('div', { class: 'hd-feld' }, [feld, el('button', { type: 'submit', 'aria-label': 'Eintragen' }, svg('<path d="M12 19V5M6 11l6-6 6 6"/>'))]),
        marken
      ]);
      let alt = [];
      const zeigen = () => {
        entwurf = feld.value;
        const liste = deuten(feld.value);
        marken.replaceChildren(...liste.map((m, i) => el('span', { class: 'hd-marke' + (m.neu ? ' neu' : '') + (alt[i] === m.text ? ' da' : ''), text: m.text })));
        alt = liste.map((m) => m.text);
      };
      feld.addEventListener('input', zeigen);
      feld.value = entwurf;
      if (entwurf) zeigen();
      forml.addEventListener('submit', (e) => {
        e.preventDefault();
        const liste = deuten(feld.value);
        if (!liste.length) return feld.focus();
        const aend = {}, ziele = [], k = tag();
        liste.forEach((m, i) => {
          if (!m.r) return;
          aend[m.r.id] = (aend[m.r.id] != null ? aend[m.r.id] : zahl(k, m.r.id)) + m.plusWert;
          ziele.push([marken.children[i], m.r.id]);
        });
        ziele.forEach(([von, id], i) => flieg(von, [...wurzel.querySelectorAll('[data-rid]')].find((x) => x.dataset.rid === id), i * 130));
        const neue = liste.filter((m) => m.neu).map((m) => m.neu);
        feld.value = ''; entwurf = ''; alt = [];
        setTimeout(() => {
          marken.replaceChildren();
          // Neues aus dem Satz ist gleich abgehakt: man schreibt auf, was man getan hat
          const weg = neue.length ? anlegen(neue.map((name) => vorschlag(name, '✨', 1, 1, 'routine')), true) : null;
          const n = ziele.length + neue.length;
          if (ziele.length) setze(aend, n === 1 ? '1 Eintrag gemacht' : n + ' Einträge gemacht', weg, k);
        }, still() || !ziele.length ? 0 : 450 + ziele.length * 130);
      });
      return forml;
    }
    // Bogenflug: eine Kopie der Marke löst sich und landet in ihrer Karte
    function flieg(von, nach, warte) {
      if (still() || !von || !nach || !von.animate) return;
      const a = von.getBoundingClientRect(), z = nach.getBoundingClientRect();
      const huelle = el('div', { class: 'held held-flug' }), g = el('span', { class: 'hd-marke hd-fliegt', text: von.textContent });
      g.style.left = a.left + 'px'; g.style.top = a.top + 'px';
      huelle.append(g); document.body.append(huelle);
      von.style.visibility = 'hidden';
      const dx = z.left + 16 - a.left, dy = klemme(z.top + z.height / 2, -40, innerHeight + 40) - a.height / 2 - a.top;
      const bogen = [0, 0.2, 0.4, 0.6, 0.8, 1].map((p) => ({ transform: 'translate(' + dx * p + 'px,' + (dy * p - Math.sin(p * Math.PI) * 90) + 'px) scale(' + (1 + Math.sin(p * Math.PI) * 0.15 - p * 0.35) + ')', opacity: p === 1 ? 0 : 1, offset: p }));
      const anim = g.animate(bogen, { duration: 620, delay: warte, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'both' });
      anim.onfinish = () => { huelle.remove(); nach.classList.remove('hd-gelandet'); void nach.offsetWidth; nach.classList.add('hd-gelandet'); haptik(); };
    }

    /* ---------- Liste der Haken ---------- */
    function baueHaken(rs) {
      const zeilen = rs.map((r) => {
        const z = el('button', { type: 'button', class: 'hd-zeile', 'data-rid': r.id, 'aria-pressed': 'false' }, [
          svg('<circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.5 3.5L17 9"/>', 'hd-kreis'),
          el('span', { class: 'hd-name' }, el('span', { text: nameMit(r) })),
          el('small', { class: 'hd-reihe' })
        ]);
        wischen(z, () => { const an = wert(r.id) >= 1; haptik(); setze({ [r.id]: an ? 0 : 1 }, an ? r.name + ' wieder offen' : r.name + ' erledigt'); });
        return z;
      });
      const stand = el('small');
      const k = el('section', { class: 'hd-karte' }, [el('h2', null, ['Zum Abhaken', stand]), el('div', { class: 'hd-zeilen' }, zeilen)]);
      merke(() => {
        let n = 0;
        rs.forEach((r, i) => {
          const an = wert(r.id) >= 1, s = reihe(r, tag());
          if (an) n++;
          zeilen[i].classList.toggle('an', an);
          zeilen[i].setAttribute('aria-pressed', String(an));
          zeilen[i].lastChild.textContent = s > 1 ? tageText(s) : '';
        });
        stand.textContent = n + ' von ' + rs.length;
      });
      return k;
    }
    // Antippen oder nach rechts wischen
    function wischen(z, tun) {
      let x0 = null, y0 = 0, gewischt = false;
      z.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; gewischt = false; });
      z.addEventListener('pointermove', (e) => {
        if (x0 === null) return;
        const dx = e.clientX - x0;
        if (dx > 8 && dx > Math.abs(e.clientY - y0)) { z.style.setProperty('--zug', Math.min(dx, 110) + 'px'); gewischt = dx > 70; }
      });
      const ende = () => { x0 = null; z.style.removeProperty('--zug'); };
      z.addEventListener('pointerup', () => { const w = gewischt; ende(); if (w) tun(); });
      z.addEventListener('pointercancel', () => { gewischt = false; ende(); });
      z.addEventListener('pointerleave', ende);
      z.addEventListener('click', () => { if (!gewischt) tun(); gewischt = false; });
    }

    /* ---------- Gefäße: Wasserglas und Shaker ---------- */
    function baueGefaess(r, art) {
      const shaker = art === 'essen';
      let stand = klemme(wert(r.id) / ziel(r), 0, 1), giesst = 0, teile = [];
      const f = flaeche('hd-gefaess', 210, (x, b, h, t, dt) => {
        const soll = klemme(wert(r.id) / ziel(r), 0, 1);
        stand = sanft(stand, soll, dt, 2.4);
        giesst = Math.max(0, giesst - dt);
        const cx = b / 2, oben = 40, unten = h - 10, bo = shaker ? 92 : 106, bu = shaker ? 74 : 80;
        const umriss = () => {
          x.beginPath(); x.moveTo(cx - bo / 2, oben);
          x.lineTo(cx - bu / 2, unten - 14); x.quadraticCurveTo(cx - bu / 2, unten, cx - bu / 2 + 14, unten);
          x.lineTo(cx + bu / 2 - 14, unten); x.quadraticCurveTo(cx + bu / 2, unten, cx + bu / 2, unten - 14);
          x.lineTo(cx + bo / 2, oben);
        };
        const spiegel = unten - stand * (unten - oben - 10);
        x.save(); umriss(); x.closePath(); x.clip();
        x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(cx - bo, 0, bo * 2, h);
        const g = x.createLinearGradient(0, spiegel, 0, unten);
        g.addColorStop(0, shaker ? '#d6fff0' : '#8ff3ff'); g.addColorStop(1, shaker ? '#1f9f8c' : '#1f66e0');
        x.fillStyle = g;
        if (stand > 0.005) { welle(x, cx - bo / 2 - 4, cx + bo / 2 + 4, spiegel, unten + 4, t, still() ? 0 : 1.6 + giesst * 6, 0); x.fill(); }
        x.restore();
        x.lineWidth = 3; x.strokeStyle = 'rgba(214,236,255,.75)'; umriss(); x.stroke();
        x.beginPath(); x.ellipse(cx, oben, bo / 2, 6, 0, 0, Math.PI * 2); x.stroke();
        if (shaker) {
          x.fillStyle = 'rgba(214,236,255,.9)';
          x.fillRect(cx - bo / 2 - 4, oben - 13, bo + 8, 11);
          x.beginPath(); x.moveTo(cx - bo / 2 + 10, oben - 13); x.lineTo(cx - bo / 2 + 16, oben - 27); x.lineTo(cx - bo / 2 + 36, oben - 27); x.lineTo(cx - bo / 2 + 42, oben - 13); x.fill();
        }
        x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,.18)';
        x.beginPath(); x.moveTo(cx - bo / 2 + 12, oben + 16); x.lineTo(cx - bu / 2 + 11, unten - 22); x.stroke();
        x.fillStyle = 'rgba(220,238,255,.85)'; x.strokeStyle = 'rgba(220,238,255,.5)'; x.lineWidth = 1.5; x.font = '600 12px ui-rounded, system-ui'; x.textBaseline = 'middle';
        for (let i = 1; i <= 4; i++) {
          const y = unten - (i / 4) * (unten - oben - 10);
          x.beginPath(); x.moveTo(cx + bu / 2 - 8, y); x.lineTo(cx + bo / 2 + 8, y); x.stroke();
          x.fillText(zahlText(Math.round(ziel(r) * i / 4 * 10) / 10), cx + bo / 2 + 14, y);
        }
        if (giesst > 0 && !shaker) {
          const s = x.createLinearGradient(0, 0, 0, spiegel);
          s.addColorStop(0, 'rgba(143,243,255,0)'); s.addColorStop(0.3, 'rgba(143,243,255,.95)'); s.addColorStop(1, '#63cfff');
          x.strokeStyle = s; x.lineWidth = 7 * Math.min(1, giesst * 3); x.lineCap = 'round';
          x.beginPath(); x.moveTo(cx + 3, 0);
          for (let y = 0; y <= spiegel; y += 10) x.lineTo(cx + Math.sin(y / 17 - t * 22) * 1.8, y);
          x.stroke();
          if (Math.random() < 0.8) teile.push({ x: cx, y: spiegel, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 70, leben: 0.45, r: 1.8 });
        }
        teile = teile.filter((p) => (p.leben -= dt) > 0 && p.y < unten - 4);
        for (const p of teile) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.pulver ? 320 : 260) * dt;
          if (p.pulver && p.y > spiegel) p.leben = 0;
          x.fillStyle = p.pulver ? 'rgba(226,255,243,.95)' : 'rgba(190,246,255,.9)';
          x.beginPath(); x.arc(p.x, p.y, p.r, 0, Math.PI * 2); x.fill();
        }
      });
      const gross = el('b', { class: 'hd-zahl hd-gross' }), von = el('span'), stufen = el('div', { class: 'hd-segmente', 'aria-hidden': 'true' });
      const anzahl = klemme(Math.ceil(ziel(r) / schritt(r)), 1, 16);
      for (let i = 0; i < anzahl; i++) stufen.append(el('i'));
      const gib = (n) => {
        if (!still()) {
          giesst = 1.1;
          if (shaker) for (let i = 0; i < 46; i++) teile.push({ x: f.c.clientWidth / 2 + (Math.random() - 0.5) * 34, y: -Math.random() * 60, vx: (Math.random() - 0.5) * 16, vy: 40 + Math.random() * 60, leben: 1.6, r: 1 + Math.random() * 2, pulver: true });
        }
        haptik(); um(r, n); wecken();
      };
      const s = schritt(r);
      const minus = knopf('hd-taste leise', '− ' + zahlText(s), () => { if (wert(r.id) > 0) gib(-Math.min(s, wert(r.id))); }, r.name + ' ' + zahlText(s) + ' weniger');

      // Tagesziel direkt hier ändern
      const neuZiel = el('input', { type: 'number', min: '1', max: '10000', inputmode: 'numeric', 'aria-label': 'Neues Tagesziel' });
      neuZiel.value = String(ziel(r));
      const zielForm = el('form', { class: 'hd-zielform' }, [
        el('label', null, ['Tagesziel' + (r.einheit ? ' in ' + r.einheit : ''), neuZiel]),
        el('button', { type: 'submit', class: 'hd-taste', text: 'Ziel speichern' })
      ]);
      zielForm.hidden = offenZiel !== r.id;
      zielForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const n = klemme(parseInt(neuZiel.value, 10) || 0, 0, 10000);
        if (!n) return neuZiel.focus();
        offenZiel = null; zielForm.hidden = true; zielKnopf.setAttribute('aria-expanded', 'false');
        melde('Tagesziel: ' + zahlText(n) + (r.einheit ? ' ' + r.einheit : ''));
        aendereGewohnheit(r.id, { ziel: n, schritt: Math.min(schritt(r), n) });
      });
      const zielKnopf = knopf('hd-link', 'Tagesziel ändern', () => {
        offenZiel = offenZiel === r.id ? null : r.id;
        zielForm.hidden = offenZiel !== r.id;
        zielKnopf.setAttribute('aria-expanded', String(!zielForm.hidden));
        if (!zielForm.hidden) neuZiel.focus();
      });
      zielKnopf.setAttribute('aria-expanded', String(!zielForm.hidden));

      const k = el('section', { class: 'hd-karte hd-gefaesskarte', 'data-rid': r.id }, [
        el('h2', null, [nameMit(r), el('small')]),
        el('p', { class: 'hd-stand' }, [gross, von]),
        f.c, stufen,
        el('div', { class: 'hd-knoepfe' }, [
          minus,
          knopf('hd-taste', '+ ' + zahlText(s), () => gib(s), r.name + ' plus ' + zahlText(s)),
          knopf('hd-taste', '+ ' + zahlText(s * 2), () => gib(s * 2), r.name + ' plus ' + zahlText(s * 2))
        ]),
        zielKnopf, zielForm
      ]);
      merke(() => {
        const c = wert(r.id), n = reihe(r, tag());
        rolle(gross, zahlText(c));
        von.textContent = 'von ' + zahlText(r.ziel) + (r.einheit ? ' ' + r.einheit : '');
        k.querySelector('h2 small').textContent = c >= ziel(r) ? 'Ziel erreicht' : n > 1 ? tageText(n) + ' in Folge' : '';
        k.classList.toggle('voll', c >= ziel(r));
        minus.disabled = c <= 0;
        const voll = Math.floor(klemme(c / ziel(r), 0, 1) * anzahl + 1e-6);
        [...stufen.children].forEach((i, j) => i.classList.toggle('an', j < voll));
      });
      return k;
    }

    /* ---------- Supplemente: Kapsel zerplatzt und setzt sich als Haken neu zusammen ---------- */
    function baueSupps(rs) {
      const stand = el('small');
      const kacheln = rs.map((r, i) => {
        const k = el('button', { type: 'button', class: 'hd-pille', 'data-rid': r.id, 'aria-pressed': 'false' }, [
          el('span', { class: 'hd-buehnchen' }, [
            svg(PILLEN[i % 3], 'hd-kapsel', '0 0 64 64'),
            svg('<path class="t" d="M15 33l12 12 23-25"/><path class="o" d="M15 33l12 12 23-25"/>', 'hd-haken3d', '0 0 64 64'),
            el('i', { class: 'hd-schatten' })
          ]),
          el('span', { class: 'hd-name', text: r.name }),
          el('small')
        ]);
        k.addEventListener('click', () => {
          const an = wert(r.id) >= ziel(r);
          haptik();
          if (!an && !still()) zerplatzen(k.querySelector('.hd-buehnchen'));
          setze({ [r.id]: an ? 0 : ziel(r) }, an ? r.name + ' wieder offen' : r.name + ' genommen');
        });
        return k;
      });
      const s = el('section', { class: 'hd-karte hd-hell' }, [el('h2', null, ['Supplemente', stand]), el('div', { class: 'hd-pillen' }, kacheln)]);
      merke(() => {
        let n = 0;
        rs.forEach((r, i) => {
          const an = wert(r.id) >= ziel(r), k = kacheln[i];
          if (an) n++;
          k.classList.toggle('an', an); k.setAttribute('aria-pressed', String(an));
          k.lastChild.textContent = an ? 'genommen' : mitEinheit(r, wert(r.id));
        });
        stand.textContent = n === rs.length ? 'Alle genommen' : n + ' von ' + rs.length;
      });
      return s;
    }
    function zerplatzen(buehne) {
      for (let i = 0; i < 28; i++) {
        const p = el('i', { class: 'hd-krume' });
        if (!p.animate) return;
        buehne.append(p);
        const w = (i / 28) * Math.PI * 2 + Math.random() * 0.3, v = 26 + Math.random() * 34;
        p.animate([
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
          { transform: 'translate(' + Math.cos(w) * v + 'px,' + Math.sin(w) * v + 'px) scale(1.2)', opacity: 1, offset: 0.55 },
          { transform: 'translate(0,0) scale(.2)', opacity: 0 }
        ], { duration: 700, delay: i * 4, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' }).onfinish = () => p.remove();
      }
    }

    /* ---------- Zähler mit Ring, und Höchstgrenzen ---------- */
    function baueZaehler(rs, grenze) {
      const teile = rs.map((r) => {
        const zahlE = el('b', { class: 'hd-zahl' }), unter = el('small');
        const ring = svg('<circle cx="32" cy="32" r="27" pathLength="100"/><circle class="fort" cx="32" cy="32" r="27" pathLength="100"/>', 'hd-ring', '0 0 64 64');
        const s = r.limit ? 1 : schritt(r);
        const minus = knopf('hd-rund', '−', () => { if (wert(r.id) > 0) { haptik(); um(r, -Math.min(s, wert(r.id))); } }, r.name + ' weniger');
        const mehr = knopf('hd-rund plus', '+', () => {
          haptik();
          const n = wert(r.id) + s;
          um(r, s);
          if (r.limit && n === r.ziel) melde('Grenze erreicht. Für heute reicht es, du schaffst das.', () => um(r, -s));
          else if (r.limit && n > r.ziel) melde('Über der Grenze. Morgen neu, bleib dran.', () => um(r, -s));
        }, r.name + ' plus ' + zahlText(s));
        const fertig = r.limit ? null : knopf('hd-rund fertig', '✓', () => { if (wert(r.id) < ziel(r)) { haptik(); setze({ [r.id]: ziel(r) }, r.name + ' geschafft'); } }, r.name + ' direkt auf das Ziel setzen');
        const k = el('div', { class: 'hd-zaehler', 'data-rid': r.id }, [
          el('div', { class: 'hd-ringfeld' }, [ring, el('span', { class: 'hd-emoji', text: r.emoji || '•' })]),
          el('div', { class: 'hd-zaehltext' }, [el('span', { class: 'hd-name', text: r.name }), el('p', { class: 'hd-stand' }, [zahlE, unter])]),
          el('div', { class: 'hd-rundgruppe' }, [minus, mehr, fertig])
        ]);
        merke(() => {
          const c = wert(r.id), a = r.limit ? (r.ziel ? c / r.ziel : c ? 1 : 0) : c / ziel(r), n = r.limit ? 0 : reihe(r, tag());
          ring.querySelector('.fort').style.strokeDashoffset = 100 - klemme(a, 0, 1) * 100;
          k.classList.toggle('voll', !r.limit && c >= ziel(r));
          k.classList.toggle('drueber', !!r.limit && c > r.ziel);
          minus.disabled = c <= 0;
          rolle(zahlE, zahlText(c));
          unter.textContent = r.limit ? (c > r.ziel ? zahlText(c - r.ziel) + ' über der Grenze' : 'höchstens ' + zahlText(r.ziel)) : 'von ' + zahlText(r.ziel) + (r.einheit ? ' ' + r.einheit : '') + (n > 1 ? ', ' + tageText(n) + ' in Folge' : '');
        });
        return k;
      });
      return el('section', { class: 'hd-karte' }, [el('h2', { text: grenze ? 'Im Rahmen bleiben' : 'Mitzählen' }), ...teile]);
    }

    /* ---------- Letzte 7 Tage mit Spiegelung ---------- */
    function baueWoche() {
      const stand = el('small');
      const balken = [0, 1, 2, 3, 4, 5, 6].map(() => el('button', { type: 'button', class: 'hd-saeule' }, [el('span', { class: 'hd-hoch' }, el('i')), el('span', { class: 'hd-spiegel' }, el('i')), el('small')]));
      balken.forEach((b) => b.addEventListener('click', () => { waehle(b.dataset.k); nachOben(); }));
      merke(() => {
        let summe = 0, n = 0;
        const ende = vomKey(heute());
        balken.forEach((b, i) => {
          const k = tKey(plus(ende, i - 6)), a = anteil(k);
          b.dataset.k = k;
          b.style.setProperty('--a', a);
          b.style.setProperty('--i', i);
          b.classList.toggle('gewaehlt', k === tag());
          b.classList.toggle('frei', frei(k));
          b.lastChild.textContent = frei(k) ? '☾' : datumText(k, { weekday: 'short' }).slice(0, 2);
          b.setAttribute('aria-label', datumText(k, { weekday: 'long' }) + ': ' + (frei(k) ? 'Ruhetag' : Math.round(a * 100) + ' Prozent'));
          if (!frei(k) && i < 6) { summe += a; n++; }
        });
        stand.textContent = n && summe ? 'Schnitt ' + Math.round(summe / n * 100) + ' %' : '';
      });
      return el('section', { class: 'hd-karte' }, [el('h2', null, ['Letzte 7 Tage', stand]), el('div', { class: 'hd-woche' }, balken)]);
    }

    /* ---------- Serie je Gewohnheit mit den letzten 7 Tagen ---------- */
    function baueSerien() {
      const zeilen = db.routines.map((r) => {
        const punkte = el('span', { class: 'hd-punkte', role: 'img' }, [0, 1, 2, 3, 4, 5, 6].map(() => el('i')));
        const flamme = el('span', { class: 'hd-flamme' }, [svg(FLAMME), el('b')]);
        const z = el('div', { class: 'hd-serienzeile' }, [el('span', { class: 'hd-name', text: nameMit(r) }), punkte, flamme]);
        merke(() => {
          let gut = 0;
          const ende = vomKey(heute());
          [...punkte.children].forEach((p, i) => {
            const k = tKey(plus(ende, i - 6));
            const pause = !zaehlt(k, r) || !!(db.ruhe && db.ruhe[k]);
            const ok = !pause && erfuellt(k, r) && (!r.limit || !!db.log[k]);
            if (ok) gut++;
            p.className = pause ? 'pause' : ok ? 'an' : '';
            p.style.setProperty('--a', ok || pause ? 1 : grad(k, r));
          });
          const n = reihe(r, heute());
          punkte.setAttribute('aria-label', gut + ' der letzten 7 Tage geschafft');
          flamme.classList.toggle('an', n > 0);
          flamme.lastChild.textContent = r.limit ? '–' : String(n);
          flamme.setAttribute('aria-label', r.limit ? 'Höchstgrenze ohne Serie' : tageText(n) + ' in Folge');
        });
        return z;
      });
      return el('section', { class: 'hd-karte' }, [el('h2', null, ['Serie je Gewohnheit', el('small', { text: '7 Tage' })]), ...zeilen]);
    }

    /* ---------- Rückblick 28 Tage ---------- */
    function baueRueckblick() {
      const felder = [...Array(28)].map(() => el('button', { type: 'button', class: 'hd-feldchen' }));
      felder.forEach((b) => b.addEventListener('click', () => { waehle(b.dataset.k); nachOben(); }));
      const stand = el('p', { class: 'hd-satz' });
      merke(() => {
        const ende = vomKey(heute()), start = ersterTag();
        let summe = 0, n = 0, voll = 0;
        felder.forEach((b, i) => {
          const k = tKey(plus(ende, i - 27)), f = frei(k), a = anteil(k);
          b.dataset.k = k;
          b.textContent = String(vomKey(k).getDate());
          b.style.setProperty('--a', f ? 0 : a);
          b.classList.toggle('voll', !f && a >= 1);
          b.classList.toggle('frei', f);
          b.classList.toggle('gewaehlt', k === tag());
          b.setAttribute('aria-label', datumText(k) + ': ' + (f ? 'Ruhetag' : Math.round(a * 100) + ' Prozent'));
          if (!f && start && k >= start) { summe += a; n++; if (a >= 1) voll++; }
        });
        stand.textContent = n ? 'Im Schnitt ' + Math.round(summe / n * 100) + ' %. ' + voll + (voll === 1 ? ' Tag ganz geschafft.' : ' Tage ganz geschafft.') : 'Hier füllen sich deine Tage, sobald du etwas einträgst.';
      });
      return el('section', { class: 'hd-karte' }, [el('h2', { text: 'Rückblick 28 Tage' }), el('div', { class: 'hd-raster28' }, felder), stand]);
    }

    /* ---------- Weg durchs Jahr: ein Band, auf dem ein Lichtpunkt läuft ---------- */
    function baueWeg() {
      let monate = [];
      const jahr = vomKey(heute()).getFullYear();
      const f = flaeche('hd-weg', 200, (x, b, h, t) => {
        const pkt = (p) => {
          const z = Math.min(2, Math.floor(p / 4)), in_ = p / 4 - z, vor = z % 2 ? 1 - in_ : in_;
          return [22 + vor * (b - 44), 38 + z * 58 + Math.sin(p * 1.7) * 9];
        };
        const zieh = (bis, dy) => { x.beginPath(); for (let p = 0; p <= bis + 1e-6; p += 0.08) { const [a, c] = pkt(Math.min(p, bis)); p ? x.lineTo(a, c + dy) : x.moveTo(a, c + dy); } };
        const zeichnen = still() ? 12 : klemme(t * 7, 0, 12);
        x.lineCap = 'round'; x.lineJoin = 'round';
        for (let i = 11; i >= 2; i -= 3) { x.strokeStyle = 'rgba(20,60,140,.55)'; x.lineWidth = 9; zieh(zeichnen, i); x.stroke(); }
        x.strokeStyle = 'rgba(190,220,255,.55)'; x.lineWidth = 9; zieh(zeichnen, 0); x.stroke();
        const jetzt = vomKey(heute()), stelle = jetzt.getMonth() + jetzt.getDate() / 31;
        x.strokeStyle = '#8ff3ff'; x.shadowColor = '#8ff3ff'; x.shadowBlur = 12; x.lineWidth = 6; zieh(Math.min(stelle, zeichnen), 0); x.stroke(); x.shadowBlur = 0;
        x.font = '600 12px ui-rounded, system-ui'; x.textAlign = 'center';
        for (let m = 0; m < 12; m++) {
          const [a, c] = pkt(m + 0.5), erreicht = monate[m];
          if (m + 0.5 > zeichnen) continue;
          x.fillStyle = erreicht >= 0.8 ? '#8affd0' : erreicht > 0 ? '#8ff3ff' : 'rgba(255,255,255,.75)';
          x.beginPath(); x.arc(a, c, erreicht > 0 ? 5 : 3, 0, Math.PI * 2); x.fill();
          x.fillText(new Date(jahr, m, 1).toLocaleDateString('de-DE', { month: 'short' }).replace('.', ''), a, c - 13);
        }
        const lauf = still() ? stelle : ((t * 0.16) % 1) * stelle;
        const [a, c] = pkt(lauf), puls = still() ? 0 : Math.sin(t * 5) * 1.5;
        const g = x.createRadialGradient(a, c, 1, a, c, 18);
        g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(143,243,255,0)');
        x.fillStyle = g; x.beginPath(); x.arc(a, c, 18, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(a, c, 4.5 + puls, 0, Math.PI * 2); x.fill();
      });
      const text = el('p', { class: 'hd-satz' });
      merke(() => {
        monate = [...Array(12)].map((_, m) => {
          const werte = Object.keys(db.log).filter((k) => k.startsWith(jahr + '-' + pad(m + 1))).map(anteil);
          return werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0;
        });
        const voll = Object.keys(db.log).filter((k) => k.startsWith(jahr + '-') && !frei(k) && anteil(k) >= 1).length;
        text.textContent = voll + (voll === 1 ? ' voller Tag' : ' volle Tage') + ' in diesem Jahr.';
      });
      return el('section', { class: 'hd-karte' }, [el('h2', { text: 'Dein Weg durch ' + jahr }), f.c, text]);
    }

    /* ---------- Münzen: beste Serien, zum Umdrehen ---------- */
    function baueMuenzen() {
      const band = el('div', { class: 'hd-muenzen' });
      let alt = '';
      merke(() => {
        const liste = db.routines.filter((r) => !r.limit).map((r) => ({ r, n: reihe(r, heute()) })).sort((a, b) => b.n - a.n).slice(0, 8);
        const neu = liste.map((e) => e.r.id + e.n).join();
        if (neu === alt) return;
        alt = neu;
        band.replaceChildren(...liste.map(({ r, n }) => {
          const stufe = n >= 30 ? 'mint' : n >= 7 ? 'silber' : n >= 1 ? 'blau' : 'leer';
          const m = el('button', { type: 'button', class: 'hd-muenze ' + stufe, 'aria-label': r.name + ': ' + tageText(n) + ' in Folge' }, [
            el('span', { class: 'hd-dreh' }, [el('span', { class: 'vorn', text: r.emoji || '★' }), el('span', { class: 'hinten' }, [el('b', { text: String(n) }), el('small', { text: n === 1 ? 'Tag' : 'Tage' })])]),
            el('small', { text: r.name })
          ]);
          m.addEventListener('click', () => { m.classList.toggle('um'); haptik(); });
          return m;
        }));
      });
      return el('section', { class: 'hd-karte' }, [el('h2', null, ['Münzen', el('small', { text: 'antippen zum Umdrehen' })]), band]);
    }

    /* ---------- Notiz zum Tag ---------- */
    function baueNotiz() {
      const k = tag();
      const feld = el('textarea', { rows: '3', maxlength: '400', placeholder: 'Wie war der Tag? Was lief gut, was nicht?', 'aria-label': 'Notiz zu diesem Tag', 'data-merk': 'notiz' });
      feld.value = (db.notizen && db.notizen[k]) || '';
      const sichern = () => {
        const t = feld.value.trim().slice(0, 400);
        if (t === ((db.notizen && db.notizen[k]) || '')) return;
        Promise.resolve(H.aendern((d) => { d.notizen = d.notizen || {}; if (t) d.notizen[k] = t; else delete d.notizen[k]; }));
      };
      feld.addEventListener('input', sichern);
      feld.addEventListener('change', () => { sichern(); melde('Notiz gespeichert'); });
      const d = el('details', { class: 'hd-karte hd-notiz' }, [el('summary', { text: 'Notiz zu diesem Tag' }), feld]);
      d.open = !!feld.value;
      return d;
    }

    /* ---------- Vorschläge (auch leerer Start) ---------- */
    function vorschlaege() {
      const da = db.routines.map((r) => r.name.toLowerCase());
      return STARTER.filter((v) => !da.some((n) => n.startsWith(v.name.toLowerCase())) && !(v.kat === 'wasser' && db.routines.some((r) => r.kat === 'wasser')));
    }
    const vorschlagKnoepfe = () => el('div', { class: 'hd-marken' }, vorschlaege().map((v) => knopf('hd-marke da', '+ ' + v.emoji + ' ' + v.name, () => { haptik(); anlegen([v]); })));
    function baueNeuForm() {
      const name = el('input', { type: 'text', maxlength: '40', placeholder: 'Eigene Gewohnheit', 'aria-label': 'Name der neuen Gewohnheit', 'data-merk': 'neu', required: '' });
      const z = el('input', { type: 'number', min: '1', max: '10000', inputmode: 'numeric', 'aria-label': 'Ziel pro Tag' });
      z.value = '1';
      const f = el('form', { class: 'hd-neuform' }, [name, el('label', null, ['Ziel pro Tag', z]), el('button', { type: 'submit', class: 'hd-taste', text: 'Anlegen' })]);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const n = name.value.trim();
        if (!n) return name.focus();
        const zielwert = klemme(parseInt(z.value, 10) || 1, 1, 10000);
        name.value = ''; name.blur();
        anlegen([vorschlag(n, '✨', zielwert, 1, 'routine')]);
      });
      return f;
    }
    function baueVerwalten() {
      const zeilen = db.routines.map((r) => {
        const name = el('input', { type: 'text', maxlength: '40', required: '' }); name.value = r.name;
        const z = el('input', { type: 'number', min: '1', max: '10000', inputmode: 'numeric' }); z.value = String(ziel(r));
        const s = el('input', { type: 'number', min: '1', max: '1000', inputmode: 'numeric' }); s.value = String(schritt(r));
        const f = el('form', { class: 'hd-bearbeiten' }, [
          el('label', { class: 'weit' }, ['Name', name]), el('label', null, [r.limit ? 'Höchstens pro Tag' : 'Ziel pro Tag', z]), el('label', null, ['Schritt', s]),
          el('button', { type: 'submit', class: 'hd-taste', text: 'Speichern' }),
          knopf('hd-taste leise', 'Entfernen', () => entfernen(r), r.name + ' entfernen'),
          H.mehr ? knopf('hd-link weit', 'Symbol, Farbe, Wochentage …', () => H.mehr(r.id)) : null
        ]);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const n = name.value.trim();
          if (!n) return name.focus();
          const zw = klemme(parseInt(z.value, 10) || 1, 1, 10000);
          offenZeile = null; document.activeElement.blur();
          melde(n + ' gespeichert');
          aendereGewohnheit(r.id, { name: n.slice(0, 40), ziel: zw, schritt: r.limit || zw === 1 ? 1 : klemme(parseInt(s.value, 10) || 1, 1, Math.min(1000, zw)) });
        });
        const d = el('details', { class: 'hd-eintrag' }, [el('summary', null, [el('span', { class: 'hd-name', text: nameMit(r) }), el('small', { text: (r.limit ? 'höchstens ' : '') + zahlText(r.ziel) + (r.einheit ? ' ' + r.einheit : '×') })]), f]);
        d.open = offenZeile === r.id;
        d.addEventListener('toggle', () => { if (d.open) offenZeile = r.id; else if (offenZeile === r.id) offenZeile = null; });
        return d;
      });
      return el('section', { class: 'hd-karte' }, [
        el('h2', null, ['Gewohnheiten', el('small', { text: 'antippen zum Ändern' })]),
        ...zeilen, baueNeuForm(), vorschlaege().length ? vorschlagKnoepfe() : null
      ]);
    }

    /* ---------- Aufbau ---------- */
    const merke = (fn) => auffrischen.push(fn);
    const nachOben = () => { const z = wurzel.querySelector('.hd-buehnenfeld'); if (z) z.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); };
    function grussText() {
      const h = new Date().getHours(), k = tag();
      const hallo = h < 4 ? 'Noch wach?' : h < 11 ? 'Guten Morgen.' : h < 18 ? 'Hallo.' : 'Guten Abend.';
      if (!db || !db.routines.length) return [hallo, 'Bau dir deinen Tag.'];
      if (k !== heute()) return [datumText(k), 'Nachtrag'];
      const a = anteil(k);
      return [datumText(k), frei(k) ? 'Heute ruhst du.' : a >= 1 ? 'Alles geschafft.' : a >= 0.6 ? 'Fast geschafft.' : a > 0 ? 'Guter Anfang.' : hallo];
    }
    function frischen() {
      if (!db || !haupt || !db.routines.length) return;
      const k = tag(), rs = db.routines.filter((r) => zaehlt(k, r)), ok = rs.filter((r) => erfuellt(k, r)).length;
      const a = anteil(k), ruht = frei(k);
      const [h, s] = grussText();
      gruss.textContent = h; satz.textContent = s;
      zeigeZahl.classList.toggle('ruht', ruht);
      if (ruht) { zeigeZahl.dataset.wert = zeigeZahl.dataset.form = ''; zeigeZahl.textContent = '☾'; zeigeVon.textContent = 'Ruhetag'; }
      else { rolle(zeigeZahl, String(ok)); zeigeVon.textContent = 'von ' + rs.length + ' erledigt'; }
      const offen = rs.length - ok;
      tagZeile.textContent = ruht ? 'Deine Serie bleibt bestehen.' : offen ? (k === heute() && new Date().getHours() >= 20 ? 'Es wird spät: noch ' + offen + ' offen. Ein Haken reicht.' : 'Noch ' + offen + ' offen') : '100 % geschafft';
      tagZeile.classList.toggle('spaet', !ruht && offen > 0 && k === heute() && new Date().getHours() >= 20);
      const se = serie(), pe = perfekt();
      chips.replaceChildren(
        el('span', { class: 'hd-chip' + (se ? ' an' : '') }, [svg(FLAMME), se === 1 ? '1 Tag in Folge' : se + ' Tage in Folge']),
        el('span', { class: 'hd-chip' }, pe === 1 ? '1 perfekter Tag' : pe + ' perfekte Tage')
      );
      auffrischen.forEach((fn) => fn());
      const voll = !ruht && a >= 1;
      if (voll && warVoll === false && vollTag === k) { feuerwerk(); nachOben(); setTimeout(() => melde('Alles für diesen Tag geschafft!'), 900); }
      warVoll = voll; vollTag = k;
      wurzel.classList.toggle('hd-geschafft', voll);
      wecken();
    }
    function baue() {
      // Angefangene Eingaben und den Zeiger über den Neuaufbau retten
      const aktiv = document.activeElement, merk = aktiv && wurzel.contains(aktiv) ? aktiv.dataset.merk : null;
      const neuWert = (wurzel.querySelector('[data-merk="neu"]') || {}).value;
      flaechen.forEach((f) => gesehen && gesehen.unobserve(f.c));
      flaechen.clear(); auffrischen = []; funken = []; haupt = null;
      const [h, s] = grussText();
      gruss = el('p', { text: h }); satz = el('h1', { text: s });
      const kopf = el('header', { class: 'hd-kopf' }, [gruss, satz]);
      if (!db) { innen.replaceChildren(kopf, el('p', { class: 'hd-karte hd-satz', text: 'Deine Daten sind gerade nicht erreichbar.' })); return; }
      if (!db.routines.length) {
        innen.replaceChildren(kopf, el('section', { class: 'hd-karte hd-leer' }, [
          el('h2', { text: 'Womit willst du anfangen?' }),
          el('p', { class: 'hd-satz', text: 'Tippe an, was du jeden Tag schaffen willst, oder schreib etwas Eigenes. Ziele kannst du jederzeit ändern.' }),
          vorschlagKnoepfe(), baueNeuForm()
        ]));
        return;
      }
      const k = tag();
      const rs = db.routines.filter((r) => dran(k, r));
      const von = (art) => rs.filter((r) => kat(r) === art);
      const pause = db.routines.filter((r) => !dran(k, r));
      const ruht = !!(db.ruhe && db.ruhe[k]);
      const karten = [
        baueEingabe(),
        ...von('wasser').map((r) => baueGefaess(r, 'wasser')),
        von('haken').length ? baueHaken(von('haken')) : null,
        von('supp').length ? baueSupps(von('supp')) : null,
        ...von('essen').map((r) => baueGefaess(r, 'essen')),
        von('zaehler').length ? baueZaehler(von('zaehler')) : null,
        von('grenze').length ? baueZaehler(von('grenze'), true) : null,
        baueWoche(), baueSerien(), baueRueckblick(), baueWeg(), baueMuenzen(), baueNotiz(), baueVerwalten()
      ].filter(Boolean);
      const ruheKnopf = rs.length ? knopf('hd-ruheknopf', ruht ? 'Doch kein Ruhetag' : k === heute() ? '☾ Heute Ruhetag' : '☾ Als Ruhetag eintragen', () => {
        if (!ruht) melde('Ruhetag eingetragen. Deine Serie bleibt.');
        schreibe((d) => { d.ruhe = d.ruhe || {}; if (d.ruhe[k]) delete d.ruhe[k]; else d.ruhe[k] = true; });
      }) : null;
      if (ruheKnopf) ruheKnopf.setAttribute('aria-pressed', String(ruht));
      haupt = el('div', { class: 'hd-raster' }, karten);
      innen.replaceChildren(...[
        kopf, baueTagwahl(), baueBuehne(),
        el('div', { class: 'hd-unter' }, [ruheKnopf, pause.length ? el('p', { class: 'hd-satz', text: (k === heute() ? 'Heute' : 'An diesem Tag') + ' frei: ' + pause.map(nameMit).join(', ') }) : null]),
        haupt
      ]);
      karten.forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8)));
      gebaut = true;
      frischen();
      const wieder = merk && wurzel.querySelector('[data-merk="' + merk + '"]');
      if (wieder) wieder.focus({ preventScroll: true });
      const neu = wurzel.querySelector('[data-merk="neu"]');
      if (neu && neuWert) neu.value = neuWert;
    }

    const bauart = () => (db ? heute() + tag() + JSON.stringify(db.routines) + !!(db.ruhe && db.ruhe[tag()]) : 'ohne');
    function zeichne() {
      db = lesen();
      if (db && wahl && wahl >= heute()) wahl = null;
      const h = new Date().getHours();
      wurzel.dataset.zeit = h < 5 || h >= 21 ? 'nacht' : h < 11 ? 'morgen' : h < 17 ? 'tag' : 'abend';
      const jetzt = bauart();
      if (jetzt !== form) { form = jetzt; baue(); }
      else frischen();
      wecken();
    }
    let auftrittZeit = null;
    function auftritt() {
      form = ''; gebaut = false; kugelStand = 0; warVoll = null;
      wurzel.classList.add('hd-auftritt');
      zeichne();
      clearTimeout(auftrittZeit);
      auftrittZeit = setTimeout(() => wurzel.classList.remove('hd-auftritt'), 1600);
      holen();
    }
    async function holen() { if (H.frisch && await H.frisch()) zeichne(); }

    // Licht an der Glaskante folgt dem Finger
    wurzel.addEventListener('pointerdown', (e) => {
      const k = e.target.closest && e.target.closest('.hd-karte');
      if (!k) return;
      const r = k.getBoundingClientRect();
      k.style.setProperty('--px', (e.clientX - r.left) + 'px'); k.style.setProperty('--py', (e.clientY - r.top) + 'px');
      k.classList.remove('hd-licht'); void k.offsetWidth; k.classList.add('hd-licht');
    }, { passive: true });

    let stundeMerk = '';
    const uhr = () => { const s = db ? heute() + (new Date().getHours() >= 20) : ''; if (stundeMerk && s !== stundeMerk) zeichne(); stundeMerk = s; };
    const beiSicht = () => { if (!document.hidden) { uhr(); wecken(); holen(); } };
    const beiGroesse = () => wecken();
    const beiSpeicher = () => zeichne();
    const takter = setInterval(uhr, 60000);
    document.addEventListener('visibilitychange', beiSicht);
    window.addEventListener('resize', beiGroesse);
    window.addEventListener('storage', beiSpeicher);
    ruhe.addEventListener('change', beiGroesse);

    auftritt();
    uhr();
    return {
      zeichne, auftritt,
      ende() {
        clearInterval(takter); cancelAnimationFrame(laeuft); if (gesehen) gesehen.disconnect();
        document.removeEventListener('visibilitychange', beiSicht); window.removeEventListener('resize', beiGroesse);
        window.removeEventListener('storage', beiSpeicher); ruhe.removeEventListener('change', beiGroesse);
        flaechen.clear(); wurzel.replaceChildren(); wurzel.classList.remove('held');
      }
    };
  }
  window.Held = { ein };
})();
