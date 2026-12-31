/* Reiter „2027“: die Gewohnheiten aus dem Habit-Tracker als lebende Glas-Übersicht (31.12.2026).
   Gleiche Daten wie der Habit-Tracker (habit.v1). Geschrieben wird nur über heute-apps.js (holen, ändern, senden),
   damit die Gruppe nichts verliert. Bewegte Flächen laufen nur, solange sie zu sehen sind. */
(function () {
  'use strict';
  const KEY = 'habit.v1';
  const ruhe = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => ruhe.matches;
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const tKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const vomKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const zahlText = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
  const haptik = (m) => { if (navigator.vibrate) navigator.vibrate(m || 10); };

  function el(tag, attr, kinder) {
    const e = document.createElement(tag);
    for (const k in attr || {}) {
      if (k === 'class') e.className = attr[k]; else if (k === 'text') e.textContent = attr[k]; else e.setAttribute(k, attr[k]);
    }
    for (const c of [].concat(kinder || [])) if (c != null) e.append(c);
    return e;
  }
  const svg = (inhalt, klasse, box) => { const s = document.createElement('span'); s.className = klasse || ''; s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg viewBox="' + (box || '0 0 24 24') + '">' + inhalt + '</svg>'; return s; };
  const knopf = (klasse, text, tun, label) => { const k = el('button', { type: 'button', class: klasse, text }); if (label) k.setAttribute('aria-label', label); k.addEventListener('click', tun); return k; };

  /* ---------- Daten (Rechnen wie im Habit-Tracker) ---------- */
  const lesen = () => {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.routines)) { d.log = d.log || {}; return d; } } catch (e) {}
    return null;
  };
  let db = null;
  const heute = () => tKey(new Date(Date.now() - ((db && db.grenze) || 0) * 3600e3));
  const zahl = (k, id) => (db.log[k] && db.log[k][id]) || 0;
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
  function serie(r) {
    const tage = Object.keys(db.log).sort();
    if (!tage.length) return 0;
    let n = 0;
    const jetzt = heute();
    for (let d = vomKey(jetzt); tKey(d) >= tage[0]; d = plus(d, -1)) {
      const k = tKey(d);
      if (r) {
        if (db.ruhe && db.ruhe[k]) continue;
        if (!zaehlt(k, r)) { if (dran(k, r)) break; continue; }
        if (erfuellt(k, r)) n++; else if (k !== jetzt) break;
      } else {
        if (frei(k)) continue;
        if (anteil(k) >= 1) n++; else if (k !== jetzt) break;
      }
    }
    return n;
  }
  const kat = (r) => (r.limit ? 'grenze' : r.kat === 'wasser' || r.kat === 'supp' || r.kat === 'essen' ? r.kat : ziel(r) > 1 ? 'zaehler' : 'haken');
  const mitEinheit = (r, c) => zahlText(c) + ' / ' + zahlText(r.ziel) + (r.einheit ? ' ' + r.einheit : '');

  /* ---------- Schreiben, mit Rückgängig ---------- */
  const warten = new Map();   // id -> Wert, der noch unterwegs ist: so springt nichts zurück
  function wert(id) { const k = heute(); return warten.has(id) ? warten.get(id) : zahl(k, id); }
  function setze(aenderungen, sagen, auchZurueck) {
    const k = heute(), vorher = {};
    for (const id in aenderungen) { vorher[id] = wert(id); warten.set(id, Math.max(0, aenderungen[id])); }
    frischen();
    const fertig = () => { for (const id in aenderungen) if (warten.get(id) === Math.max(0, aenderungen[id])) warten.delete(id); db = lesen() || db; frischen(); };
    const tun = (d) => {
      d.log = d.log || {}; d.log[k] = d.log[k] || {};
      for (const id in aenderungen) { if (aenderungen[id] > 0) d.log[k][id] = aenderungen[id]; else delete d.log[k][id]; }
    };
    window.JHabit.aendern(tun).then(fertig);
    if (sagen) hinweis(sagen, () => { setze(vorher); if (auchZurueck) auchZurueck(); });
  }
  const um = (r, delta) => setze({ [r.id]: Math.max(0, wert(r.id) + delta) }, (delta > 0 ? '+ ' : '− ') + zahlText(Math.abs(delta)) + ' ' + (Math.abs(delta) === 1 && r.einheit === 'Gläser' ? 'Glas' : r.einheit || '') + ' ' + r.name);

  let hinweisZeit = null;
  function hinweis(text, zurueck) {
    const h = $('j-hinweis');
    h.replaceChildren(el('span', { text }), zurueck ? knopf('', 'Rückgängig', () => { h.classList.remove('an'); zurueck(); }) : null || '');
    h.classList.add('an');
    clearTimeout(hinweisZeit);
    hinweisZeit = setTimeout(() => h.classList.remove('an'), 4200);
  }

  /* ---------- Rollende Zahl ---------- */
  function rolle(ziel_, text) {
    if (ziel_.dataset.wert === text) return;
    const zeichen = [...text];
    if (ziel_.dataset.form !== text.replace(/\d/g, '0')) {
      ziel_.dataset.form = text.replace(/\d/g, '0');
      ziel_.replaceChildren(...zeichen.map((z) => (/\d/.test(z)
        ? el('span', { class: 'j-rad', 'aria-hidden': 'true' }, el('span', null, [...'0123456789'].map((n) => el('i', { text: n }))))
        : el('span', { class: 'j-fest', text: z, 'aria-hidden': 'true' }))));
      ziel_.getBoundingClientRect();
    }
    ziel_.dataset.wert = text;
    ziel_.setAttribute('aria-label', text);
    zeichen.forEach((z, i) => {
      if (!/\d/.test(z)) return;
      const s = ziel_.children[i].firstChild;
      if (s.style.transform !== 'translateY(' + -z + 'em)') {
        s.style.transform = 'translateY(' + -z + 'em)';
        if (!still()) s.animate([{ filter: 'blur(3px)' }, { filter: 'blur(0)' }], { duration: 500 });
      }
    });
  }

  /* ---------- Zeichenflächen: eine Schleife für alle, nur solange sichtbar ---------- */
  const flaechen = new Set();
  let laeuft = 0, zuletzt = 0;
  const gesehen = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.target.flaeche) { e.target.flaeche.sichtbar = e.isIntersecting; wecken(); } })) : null;
  function flaeche(klasse, hoehe, male) {
    const c = el('canvas', { class: klasse, 'aria-hidden': 'true' });
    c.style.height = hoehe + 'px';
    const f = { c, male, sichtbar: !gesehen, t0: performance.now(), h: hoehe };
    c.flaeche = f; flaechen.add(f); if (gesehen) gesehen.observe(c);
    return f;
  }
  function malen(f, jetzt, dt) {
    const b = f.c.clientWidth;
    if (!b) return false;
    const dpr = Math.min(2, devicePixelRatio || 1), bw = Math.round(b * dpr), bh = Math.round(f.h * dpr);
    if (f.c.width !== bw || f.c.height !== bh) { f.c.width = bw; f.c.height = bh; }
    const x = f.c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, b, f.h);
    f.male(x, b, f.h, (jetzt - f.t0) / 1000, dt);
    return true;
  }
  function schleife(jetzt) {
    laeuft = 0;
    if (document.hidden || document.body.dataset.ansicht !== 'jahr') return;
    const dt = Math.min(0.05, (jetzt - (zuletzt || jetzt)) / 1000);
    zuletzt = jetzt;
    let offen = false;
    for (const f of flaechen) {
      if (!f.c.isConnected) { flaechen.delete(f); if (gesehen) gesehen.unobserve(f.c); continue; }
      if (f.sichtbar && malen(f, still() ? f.t0 + 9000 : jetzt, still() ? 1 : dt)) offen = true;
    }
    if (offen && !still()) laeuft = requestAnimationFrame(schleife);
  }
  function wecken() { if (!laeuft) { zuletzt = 0; laeuft = requestAnimationFrame(schleife); } }

  const sanft = (ist, soll, dt, k) => ist + (soll - ist) * Math.min(1, dt * (k || 5));
  function welle(x, links, rechts, y, boden, t, hub, phase) {
    x.beginPath(); x.moveTo(links, boden);
    for (let i = links; i <= rechts; i += 4) x.lineTo(i, y + Math.sin(i / 24 + t * 2.2 + phase) * hub + Math.sin(i / 11 - t * 3.1) * hub * 0.35);
    x.lineTo(rechts, boden); x.closePath();
  }

  /* ---------- Kopf: Kugel mit Flüssigkeit über der Stadt der letzten 28 Tage ---------- */
  let kugelStand = 0, stoss = 0, funken = [], tuerme = [], gewaehlt = null;
  function baueHeld() {
    const f = flaeche('j-buehne', 404, maleHeld);
    f.c.addEventListener('click', (e) => {
      const r = f.c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      let treffer = null;
      for (const t of tuerme) if (Math.abs(px - t.x) <= t.w / 2 && py <= t.y + t.d / 2 && py >= t.y - t.h - t.d / 2) treffer = t;
      if (!treffer) { gewaehlt = null; stoss = 1; haptik(); return tagText(); }
      gewaehlt = treffer.k; haptik(); tagText(); wecken();
    });
    const zahlE = el('b', { class: 'j-prozent j-zahl', id: 'j-prozent' });
    return el('section', { class: 'j-held' }, [
      f.c,
      el('div', { class: 'j-mitte', 'aria-live': 'polite' }, [zahlE, el('span', { id: 'j-prozent-unter' })]),
      el('p', { class: 'j-tag', id: 'j-tag' })
    ]);
  }
  function tagText() {
    const k = gewaehlt || heute(), rs = db.routines.filter((r) => zaehlt(k, r));
    const ok = rs.filter((r) => (k === heute() ? (r.limit ? wert(r.id) <= r.ziel : wert(r.id) >= ziel(r)) : erfuellt(k, r))).length;
    const wann = k === heute() ? 'Heute' : vomKey(k).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    $('j-tag').textContent = frei(k) ? wann + ': Ruhetag' : wann + ': ' + ok + ' von ' + rs.length + ' geschafft';
  }
  function heuteAnteil() {
    const k = heute(), rs = db.routines.filter((r) => zaehlt(k, r));
    if (!rs.length) return 0;
    return rs.reduce((s, r) => s + (r.limit ? (wert(r.id) <= r.ziel ? 1 : Math.max(0, 1 - (wert(r.id) - r.ziel) / ziel(r))) : Math.min(wert(r.id), ziel(r)) / ziel(r)), 0) / rs.length;
  }
  function maleHeld(x, b, h, t, dt) {
    const soll = heuteAnteil(), voll = soll >= 1;
    kugelStand = sanft(kugelStand, soll, dt, 3);
    stoss = Math.max(0, stoss - dt * 1.4);
    const cx = b / 2, cy = 104 + (still() ? 0 : Math.sin(t * 0.9) * 5), R = 86;

    // Sonnenaufgang, wenn alles geschafft ist
    if (voll) {
      x.save(); x.translate(cx, cy); x.rotate(t * 0.12);
      for (let i = 0; i < 14; i++) {
        x.rotate(Math.PI / 7);
        const g = x.createLinearGradient(0, R, 0, R + 90);
        g.addColorStop(0, 'rgba(255,214,140,.38)'); g.addColorStop(1, 'rgba(255,214,140,0)');
        x.fillStyle = g; x.beginPath(); x.moveTo(-6, R); x.lineTo(6, R); x.lineTo(16, R + 90); x.lineTo(-16, R + 90); x.fill();
      }
      x.restore();
    }

    // Stadt: 4 Wochen, hinten die älteste, vorne heute
    const w = Math.min(46, (b - 16) / 5.8), d = w * 0.5, basisY = 264;
    const jetzt = vomKey(heute()), montag = plus(jetzt, -((jetzt.getDay() + 6) % 7));
    tuerme = [];
    for (let reihe = 0; reihe < 4; reihe++) {
      for (let s = 0; s < 7; s++) {
        const datum = plus(montag, (reihe - 3) * 7 + s), k = tKey(datum);
        const zukunft = k > heute(), istHeute = k === heute();
        const a = zukunft ? 0 : istHeute ? kugelStand : anteil(k);
        const hoch = klemme((t - 0.15 - (reihe + s) * 0.06) * 1.8, 0, 1);
        const federn = still() ? 1 : 1 - Math.pow(1 - hoch, 3) + Math.sin(hoch * Math.PI) * 0.12;
        const th = (zukunft ? 2 : 4 + a * 64) * federn;
        const px = cx + (s - reihe - 1.5) * w / 2, py = basisY + (s + reihe) * d / 2;
        const an = gewaehlt === k || (!gewaehlt && istHeute);
        turm(x, px, py, w * 0.88, d * 0.88, th, a, an, zukunft);
        if (!zukunft) tuerme.push({ x: px, y: py, w: w * 0.88, d: d * 0.88, h: th, k });
      }
    }

    // Lichtkegel unter der Kugel
    const licht = x.createRadialGradient(cx, cy + R, 4, cx, cy + R, R * 1.5);
    licht.addColorStop(0, 'rgba(90,225,255,.35)'); licht.addColorStop(1, 'rgba(90,225,255,0)');
    x.fillStyle = licht; x.fillRect(cx - R * 1.6, cy, R * 3.2, R * 2);

    // Glaskugel
    x.save();
    x.beginPath(); x.arc(cx, cy, R - 9, 0, Math.PI * 2); x.clip();
    x.fillStyle = 'rgba(8,26,62,.72)'; x.fillRect(cx - R, cy - R, R * 2, R * 2);
    const spiegel = cy + (R - 9) - kugelStand * (R - 9) * 2;
    const hub = still() ? 0 : 4 + stoss * 9;
    x.fillStyle = voll ? 'rgba(255,200,120,.45)' : 'rgba(46,140,255,.55)';
    welle(x, cx - R, cx + R, spiegel - 3, cy + R, t * 0.8, hub, 2.4); x.fill();
    const g = x.createLinearGradient(0, spiegel, 0, cy + R);
    g.addColorStop(0, voll ? '#ffd98f' : '#63eaff'); g.addColorStop(1, voll ? '#d8782f' : '#1c55d6');
    x.fillStyle = g; welle(x, cx - R, cx + R, spiegel, cy + R, t, hub, 0); x.fill();
    x.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 9; i++) {
      const lauf = ((t * (0.12 + (i % 3) * 0.05) + i * 0.37) % 1), by = cy + R - lauf * (cy + R - spiegel);
      if (by > spiegel + 6 && kugelStand > 0.05) { x.beginPath(); x.arc(cx - 50 + ((i * 47) % 100) + Math.sin(t * 2 + i) * 3, by, 1 + (i % 3) * 0.8, 0, Math.PI * 2); x.fill(); }
    }
    x.restore();
    // Ring und Glanz
    x.lineWidth = 5; x.strokeStyle = 'rgba(160,215,255,.18)';
    x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = voll ? '#ffd98f' : '#8ff3ff'; x.lineCap = 'round'; x.shadowColor = x.strokeStyle; x.shadowBlur = 16;
    x.beginPath(); x.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, kugelStand)); x.stroke();
    x.shadowBlur = 0;
    const gw = -Math.PI / 2 + Math.PI * 2 * kugelStand;
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + Math.cos(gw) * R, cy + Math.sin(gw) * R, 3.5, 0, Math.PI * 2); x.fill();
    x.lineWidth = 7; x.strokeStyle = 'rgba(255,255,255,.28)';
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
    const hell = an ? ['#c9fbff', '#4fd8ff', '#2596ef'] : a >= 1 ? ['#dcecff', '#8db7f5', '#5b8ada'] : ['rgba(150,190,240,.5)', 'rgba(82,124,196,.55)', 'rgba(52,88,158,.6)'];
    if (zukunft) { x.strokeStyle = 'rgba(160,200,255,.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py - d / 2); x.lineTo(px + w / 2, py); x.lineTo(px, py + d / 2); x.lineTo(px - w / 2, py); x.closePath(); x.stroke(); return; }
    if (an) { x.shadowColor = '#5fe4ff'; x.shadowBlur = 20; }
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
      funken.push({ x: Math.cos(w) * 80, y: Math.sin(w) * 80, vx: Math.cos(w) * v, vy: Math.sin(w) * v - 60, leben: 0.8 + Math.random(), r: 1 + Math.random() * 2.6, farbe: ['#fff', '#ffd98f', '#8ff3ff', '#9db8ff'][i % 4] });
    }
    haptik([20, 40, 30]);
  }

  /* ---------- Sätze statt Tippen: Marken erscheinen beim Schreiben und fliegen in die Liste ---------- */
  const WORTE = { wasser: ['wasser', 'water', 'getrunken', 'glas', 'gläser'], essen: ['protein', 'eiweiß', 'eiweiss', 'essen', 'shake'], supp: ['kreatin', 'vitamin', 'magnesium', 'omega', 'zink', 'tablette'] };
  function deuten(text) {
    return text.split(/,|;|\n|\bund\b|\+/i).map((s) => s.trim()).filter((s) => s.length > 1).slice(0, 8).map((teil) => {
      const m = teil.match(/(\d+(?:[.,]\d+)?)\s*(ml|l\b|liter|g\b|gramm|kg)?/i);
      let n = m ? Number(m[1].replace(',', '.')) : null;
      const einheit = m && m[2] ? m[2].toLowerCase() : '';
      const rest = teil.replace(m ? m[0] : '', '').replace(/\b(mal|x|gläser|glas|stück|getrunken|gegessen|genommen|gemacht|erledigt)\b/gi, '').trim().toLowerCase();
      const klein = teil.toLowerCase();
      const passt = db.routines.find((r) => r.name.toLowerCase() === rest)
        || db.routines.find((r) => rest.length > 2 && (r.name.toLowerCase().includes(rest) || rest.includes(r.name.toLowerCase().replace(/ (nehmen|trinken|essen)$/, ''))))
        || db.routines.find((r) => WORTE[r.kat] && WORTE[r.kat].some((w) => klein.includes(w)));
      if (!passt) return { neu: teil.slice(0, 40), text: 'Neu: ' + teil.slice(0, 40) };
      if (n != null && /^l/.test(einheit) && /ml/i.test(passt.einheit || '')) n *= 1000;
      const plusWert = n != null ? n : ziel(passt) <= 1 ? 1 : schritt(passt);
      return { r: passt, plusWert, text: (passt.emoji ? passt.emoji + ' ' : '') + passt.name + (ziel(passt) > 1 ? ' +' + zahlText(plusWert) + (passt.einheit ? ' ' + passt.einheit : '') : '') };
    });
  }
  function baueEingabe() {
    const feld = el('input', { type: 'text', id: 'j-text', placeholder: 'z. B. Wasser, Kreatin, 30 g Protein', 'aria-label': 'Was hast du gemacht?', autocomplete: 'off', enterkeyhint: 'send', maxlength: '200' });
    const marken = el('div', { class: 'j-marken', 'aria-live': 'polite' });
    const form = el('form', { class: 'j-karte j-eingabe' }, [
      el('div', { class: 'j-feld' }, [feld, el('button', { type: 'submit', 'aria-label': 'Eintragen' }, svg('<path d="M12 19V5M6 11l6-6 6 6"/>'))]),
      marken
    ]);
    let alt = [];
    const zeigen = () => {
      const liste = deuten(feld.value);
      marken.replaceChildren(...liste.map((m, i) => el('span', { class: 'j-marke' + (m.neu ? ' neu' : '') + (alt[i] === m.text ? ' da' : ''), text: m.text })));
      alt = liste.map((m) => m.text);
    };
    feld.addEventListener('input', zeigen);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const liste = deuten(feld.value);
      if (!liste.length) return feld.focus();
      const aend = {}, ziele = [];
      liste.forEach((m, i) => {
        if (!m.r) return;
        aend[m.r.id] = (aend[m.r.id] != null ? aend[m.r.id] : wert(m.r.id)) + m.plusWert;
        ziele.push([marken.children[i], m.r.id]);
      });
      ziele.forEach(([von, id], i) => flieg(von, document.querySelector('[data-rid="' + id + '"]'), i * 130));
      const neue = liste.filter((m) => m.neu).map((m) => m.neu);
      feld.value = ''; alt = [];
      setTimeout(() => {
        marken.replaceChildren();
        // Neues aus dem Satz ist gleich für heute abgehakt: man schreibt auf, was man getan hat
        const weg = neue.length ? anlegen(neue.map((name) => ({ name, emoji: '✨', ziel: 1, schritt: 1, kat: 'routine', einheit: '' })), true) : null;
        const n = ziele.length + neue.length;
        if (ziele.length) setze(aend, n === 1 ? '1 Eintrag gemacht' : n + ' Einträge gemacht', weg);
      }, still() || !ziele.length ? 0 : 450 + ziele.length * 130);
    });
    return form;
  }
  // Bogenflug: eine Kopie der Marke löst sich und landet in ihrer Zeile
  function flieg(von, nach, warte) {
    if (still() || !von || !nach) return;
    const a = von.getBoundingClientRect(), z = nach.getBoundingClientRect();
    const g = von.cloneNode(true); g.className = 'j-marke j-fliegt';
    g.style.left = a.left + 'px'; g.style.top = a.top + 'px';
    document.body.append(g);
    von.style.visibility = 'hidden';
    const dx = z.left + 16 - a.left, dy = klemme(z.top + z.height / 2, -40, innerHeight + 40) - a.height / 2 - a.top;
    const bogen = [0, 0.2, 0.4, 0.6, 0.8, 1].map((p) => ({ transform: 'translate(' + dx * p + 'px,' + (dy * p - Math.sin(p * Math.PI) * 90) + 'px) scale(' + (1 + Math.sin(p * Math.PI) * 0.15 - p * 0.35) + ')', opacity: p === 1 ? 0 : 1, offset: p }));
    const anim = g.animate(bogen, { duration: 620, delay: warte, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'both' });
    anim.onfinish = () => { g.remove(); nach.classList.remove('j-gelandet'); void nach.offsetWidth; nach.classList.add('j-gelandet'); haptik(); };
  }

  /* ---------- Liste der Haken ---------- */
  function baueHaken(rs) {
    const zeilen = rs.map((r) => {
      const z = el('button', { type: 'button', class: 'j-zeile', 'data-rid': r.id, 'aria-pressed': 'false' }, [
        svg('<circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.5 3.5L17 9"/>', 'j-kreis'),
        el('span', { class: 'j-name', text: (r.emoji ? r.emoji + ' ' : '') + r.name }),
        el('small', { class: 'j-reihe' })
      ]);
      const um_ = () => { const an = wert(r.id) >= 1; haptik(); setze({ [r.id]: an ? 0 : 1 }, an ? r.name + ' wieder offen' : r.name + ' erledigt'); };
      wischen(z, um_);
      return z;
    });
    const stand = el('small', { id: 'j-hakenstand' });
    const k = el('section', { class: 'j-karte j-liste' }, [el('h2', null, ['Heute zu tun', stand]), ...zeilen]);
    merke(() => {
      let n = 0;
      rs.forEach((r, i) => {
        const an = wert(r.id) >= 1, s = serie(r);
        if (an) n++;
        zeilen[i].classList.toggle('an', an);
        zeilen[i].setAttribute('aria-pressed', String(an));
        zeilen[i].lastChild.textContent = s > 1 ? s + ' Tage' : '';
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
    z.addEventListener('pointerup', () => { if (gewischt) tun(); ende(); });
    z.addEventListener('pointercancel', ende);
    z.addEventListener('pointerleave', ende);
    z.addEventListener('click', () => { if (!gewischt) tun(); gewischt = false; });
  }

  /* ---------- Gefäße: Wasserglas und Shaker ---------- */
  function baueGefaess(r, art) {
    const shaker = art === 'essen';
    let stand = klemme(wert(r.id) / ziel(r), 0, 1), giesst = 0, teile = [];
    const f = flaeche('j-gefaess', 210, (x, b, h, t, dt) => {
      const soll = klemme(wert(r.id) / ziel(r), 0, 1);
      stand = sanft(stand, soll, dt, 2.4);
      giesst = Math.max(0, giesst - dt);
      const cx = b / 2, oben = 40, unten = h - 10, bo = shaker ? 92 : 106, bu = shaker ? 74 : 80;
      const form = () => {
        x.beginPath(); x.moveTo(cx - bo / 2, oben);
        x.lineTo(cx - bu / 2, unten - 14); x.quadraticCurveTo(cx - bu / 2, unten, cx - bu / 2 + 14, unten);
        x.lineTo(cx + bu / 2 - 14, unten); x.quadraticCurveTo(cx + bu / 2, unten, cx + bu / 2, unten - 14);
        x.lineTo(cx + bo / 2, oben);
      };
      const spiegel = unten - stand * (unten - oben - 10);
      x.save(); form(); x.closePath(); x.clip();
      x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(cx - bo, 0, bo * 2, h);
      const g = x.createLinearGradient(0, spiegel, 0, unten);
      g.addColorStop(0, shaker ? '#f3e2ff' : '#8ff3ff'); g.addColorStop(1, shaker ? '#8a6ee0' : '#1f66e0');
      x.fillStyle = g;
      if (stand > 0.005) { welle(x, cx - bo / 2 - 4, cx + bo / 2 + 4, spiegel, unten + 4, t, still() ? 0 : 1.6 + giesst * 6, 0); x.fill(); }
      x.restore();
      x.lineWidth = 3; x.strokeStyle = 'rgba(214,236,255,.75)'; form(); x.stroke();
      x.beginPath(); x.ellipse(cx, oben, bo / 2, 6, 0, 0, Math.PI * 2); x.stroke();
      x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,.18)';
      x.beginPath(); x.moveTo(cx - bo / 2 + 12, oben + 16); x.lineTo(cx - bu / 2 + 11, unten - 22); x.stroke();
      // Messmarken in Vierteln
      x.fillStyle = 'rgba(220,238,255,.8)'; x.strokeStyle = 'rgba(220,238,255,.5)'; x.lineWidth = 1.5; x.font = '600 11px ui-rounded, system-ui'; x.textBaseline = 'middle';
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
        if (Math.random() < 0.6) teile.push({ x: cx, y: spiegel, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 70, leben: 0.45, r: 1.8 });
      }
      teile = teile.filter((p) => (p.leben -= dt) > 0 && p.y < unten - 4);
      for (const p of teile) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.pulver ? 320 : 260) * dt;
        if (p.pulver && p.y > spiegel) p.leben = 0;
        x.fillStyle = p.pulver ? 'rgba(244,232,255,.95)' : 'rgba(190,246,255,.9)';
        x.beginPath(); x.arc(p.x, p.y, p.r, 0, Math.PI * 2); x.fill();
      }
    });
    const gross = el('b', { class: 'j-zahl j-gross' }), von = el('span');
    const gib = (n) => {
      if (!still()) {
        giesst = 1.1;
        if (shaker) for (let i = 0; i < 46; i++) teile.push({ x: f.c.clientWidth / 2 + (Math.random() - 0.5) * 34, y: -Math.random() * 60, vx: (Math.random() - 0.5) * 16, vy: 40 + Math.random() * 60, leben: 1.6, r: 1 + Math.random() * 2, pulver: true });
      }
      haptik(); um(r, n); wecken();
    };
    const s = schritt(r);
    const k = el('section', { class: 'j-karte j-gefaesskarte ' + art, 'data-rid': r.id }, [
      el('h2', null, [(r.emoji ? r.emoji + ' ' : '') + r.name, el('small')]),
      el('p', { class: 'j-stand' }, [gross, von]),
      f.c,
      el('div', { class: 'j-knoepfe' }, [
        knopf('j-taste leise', '− ' + zahlText(s), () => { if (wert(r.id) > 0) gib(-Math.min(s, wert(r.id))); }, r.name + ' ' + zahlText(s) + ' weniger'),
        knopf('j-taste', '+ ' + zahlText(s), () => gib(s), r.name + ' plus ' + zahlText(s)),
        knopf('j-taste', '+ ' + zahlText(s * 2), () => gib(s * 2), r.name + ' plus ' + zahlText(s * 2))
      ])
    ]);
    merke(() => {
      const c = wert(r.id), n = serie(r);
      rolle(gross, zahlText(c));
      von.textContent = 'von ' + zahlText(r.ziel) + (r.einheit ? ' ' + r.einheit : '');
      k.querySelector('h2 small').textContent = c >= ziel(r) ? 'Ziel erreicht' : n > 1 ? n + ' Tage in Folge' : '';
      k.classList.toggle('voll', c >= ziel(r));
    });
    return k;
  }

  /* ---------- Supplemente: Kapsel zerplatzt und setzt sich als Haken neu zusammen ---------- */
  const PILLEN = [
    '<g transform="rotate(-38 32 32)"><rect x="8" y="21" width="48" height="22" rx="11" fill="url(#jp2)"/><path d="M19 21h13v22H19a11 11 0 0 1 0-22z" fill="url(#jp1)"/><rect x="14" y="24" width="36" height="5" rx="2.5" fill="#fff" opacity=".55"/></g>',
    '<ellipse cx="32" cy="36" rx="23" ry="17" fill="url(#jp1)"/><ellipse cx="32" cy="30" rx="23" ry="17" fill="url(#jp2)"/><path d="M16 36L48 24" stroke="#7d9cc9" stroke-width="2.5" stroke-linecap="round"/>',
    '<g transform="rotate(24 32 32)"><rect x="17" y="10" width="30" height="46" rx="15" fill="url(#jp3)"/><ellipse cx="26" cy="24" rx="5" ry="11" fill="#fff" opacity=".6"/></g>'
  ];
  const VERLAEUFE = '<defs><linearGradient id="jp1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fb4ff"/><stop offset="1" stop-color="#1d46a8"/></linearGradient><linearGradient id="jp2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#a9bfe0"/></linearGradient><linearGradient id="jp3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe2a8"/><stop offset="1" stop-color="#d97b35"/></linearGradient></defs>';
  function baueSupps(rs) {
    const stand = el('small');
    const kacheln = rs.map((r, i) => {
      const k = el('button', { type: 'button', class: 'j-pille', 'data-rid': r.id, 'aria-pressed': 'false' }, [
        el('span', { class: 'j-buehnchen' }, [
          svg(VERLAEUFE + PILLEN[i % 3], 'j-kapsel', '0 0 64 64'),
          svg('<path class="t" d="M15 33l12 12 23-25"/><path class="o" d="M15 33l12 12 23-25"/>', 'j-haken3d', '0 0 64 64'),
          el('i', { class: 'j-schatten' })
        ]),
        el('span', { class: 'j-name', text: r.name }),
        el('small')
      ]);
      k.addEventListener('click', () => {
        const an = wert(r.id) >= ziel(r);
        haptik();
        if (!an && !still()) zerplatzen(k.querySelector('.j-buehnchen'));
        setze({ [r.id]: an ? 0 : ziel(r) }, an ? r.name + ' wieder offen' : r.name + ' genommen');
      });
      return k;
    });
    const s = el('section', { class: 'j-karte j-hell' }, [el('h2', null, ['Supplemente', stand]), el('div', { class: 'j-pillen' }, kacheln)]);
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
      const p = el('i', { class: 'j-krume' });
      buehne.append(p);
      const w = (i / 28) * Math.PI * 2 + Math.random() * 0.3, v = 26 + Math.random() * 34;
      p.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: 'translate(' + Math.cos(w) * v + 'px,' + Math.sin(w) * v + 'px) scale(1.2)', opacity: 1, offset: 0.55 },
        { transform: 'translate(0,0) scale(.2)', opacity: 0 }
      ], { duration: 700, delay: i * 4, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' }).onfinish = () => p.remove();
    }
  }

  /* ---------- Zähler mit Ring, und Grenzen (z. B. Zigaretten) ---------- */
  function baueZaehler(rs, grenze) {
    const teile = rs.map((r) => {
      const zahlE = el('b', { class: 'j-zahl' }), unter = el('small');
      const ring = svg('<circle cx="32" cy="32" r="27" pathLength="100"/><circle class="fort" cx="32" cy="32" r="27" pathLength="100"/>', 'j-ring', '0 0 64 64');
      const s = schritt(r);
      const k = el('div', { class: 'j-zaehler', 'data-rid': r.id }, [
        el('div', { class: 'j-ringfeld' }, [ring, el('span', { class: 'j-emoji', text: r.emoji || '•' })]),
        el('div', { class: 'j-zaehltext' }, [el('span', { class: 'j-name', text: r.name }), el('p', { class: 'j-stand' }, [zahlE, unter])]),
        knopf('j-rund', '−', () => { if (wert(r.id) > 0) { haptik(); um(r, -Math.min(s, wert(r.id))); } }, r.name + ' weniger'),
        knopf('j-rund plus', '+', () => { haptik(); um(r, s); }, r.name + ' plus ' + zahlText(s))
      ]);
      merke(() => {
        const c = wert(r.id), a = r.limit ? (r.ziel ? c / r.ziel : c ? 1 : 0) : c / ziel(r);
        ring.querySelector('.fort').style.strokeDashoffset = 100 - klemme(a, 0, 1) * 100;
        k.classList.toggle('voll', !r.limit && c >= ziel(r));
        k.classList.toggle('drueber', !!r.limit && c > r.ziel);
        rolle(zahlE, zahlText(c));
        unter.textContent = r.limit ? 'höchstens ' + zahlText(r.ziel) : 'von ' + zahlText(r.ziel) + (r.einheit ? ' ' + r.einheit : '');
      });
      return k;
    });
    return el('section', { class: 'j-karte' }, [el('h2', { text: grenze ? 'Im Rahmen bleiben' : 'Mitzählen' }), ...teile]);
  }

  /* ---------- Woche mit Spiegelung ---------- */
  function baueWoche() {
    const stand = el('small');
    const balken = [0, 1, 2, 3, 4, 5, 6].map(() => el('button', { type: 'button', class: 'j-saeule' }, [el('span', { class: 'j-hoch' }, el('i')), el('span', { class: 'j-spiegel' }, el('i')), el('small')]));
    balken.forEach((b) => b.addEventListener('click', () => { gewaehlt = b.dataset.k === heute() ? null : b.dataset.k; haptik(); tagText(); wecken(); window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' }); }));
    merke(() => {
      let summe = 0, n = 0;
      balken.forEach((b, i) => {
        const k = tKey(plus(vomKey(heute()), i - 6)), a = i === 6 ? heuteAnteil() : anteil(k);
        b.dataset.k = k;
        b.style.setProperty('--a', a);
        b.style.setProperty('--i', i);
        b.classList.toggle('heute', i === 6);
        b.lastChild.textContent = vomKey(k).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2);
        b.setAttribute('aria-label', vomKey(k).toLocaleDateString('de-DE', { weekday: 'long' }) + ': ' + Math.round(a * 100) + ' Prozent');
        if (!frei(k) && i < 6) { summe += a; n++; }
      });
      stand.textContent = n && summe ? 'Schnitt ' + Math.round(summe / n * 100) + ' %' : '';
    });
    return el('section', { class: 'j-karte' }, [el('h2', null, ['Letzte 7 Tage', stand]), el('div', { class: 'j-woche' }, balken)]);
  }

  /* ---------- Weg durch 2027: ein Band, auf dem ein Lichtpunkt läuft ---------- */
  function jahrStand() {
    const k = heute();
    let tage = 0, voll = 0;
    for (let d = new Date(2027, 0, 1, 12); tKey(d) <= k && d.getFullYear() === 2027; d = plus(d, 1)) { tage++; if (!frei(tKey(d)) && anteil(tKey(d)) >= 1) voll++; }
    return { tage, voll };
  }
  function baueWeg() {
    let monate = [];
    const f = flaeche('j-weg', 200, (x, b, h, t) => {
      const pkt = (p) => {   // p 0..12: drei Reihen zu vier Monaten, als Schlange
        const reihe = Math.min(2, Math.floor(p / 4)), in_ = p / 4 - reihe, vor = reihe % 2 ? 1 - in_ : in_;
        return [22 + vor * (b - 44), 38 + reihe * 58 + Math.sin(p * 1.7) * 9];
      };
      const zieh = (bis, dy) => { x.beginPath(); for (let p = 0; p <= bis + 1e-6; p += 0.08) { const [a, c] = pkt(Math.min(p, bis)); p ? x.lineTo(a, c + dy) : x.moveTo(a, c + dy); } };
      const zeichnen = still() ? 12 : klemme(t * 7, 0, 12);
      x.lineCap = 'round'; x.lineJoin = 'round';
      for (let i = 11; i >= 2; i -= 3) { x.strokeStyle = 'rgba(20,60,140,.55)'; x.lineWidth = 9; zieh(zeichnen, i); x.stroke(); }
      x.strokeStyle = 'rgba(190,220,255,.55)'; x.lineWidth = 9; zieh(zeichnen, 0); x.stroke();
      const jetzt = vomKey(heute());
      const stelle = jetzt.getFullYear() < 2027 ? 0 : jetzt.getFullYear() > 2027 ? 12 : jetzt.getMonth() + jetzt.getDate() / 31;
      if (stelle > 0) { x.strokeStyle = '#8ff3ff'; x.shadowColor = '#8ff3ff'; x.shadowBlur = 14; x.lineWidth = 6; zieh(Math.min(stelle, zeichnen), 0); x.stroke(); x.shadowBlur = 0; }
      x.font = '600 11px ui-rounded, system-ui'; x.textAlign = 'center';
      for (let m = 0; m < 12; m++) {
        const [a, c] = pkt(m + 0.5), erreicht = monate[m];
        if (m + 0.5 > zeichnen) continue;
        x.fillStyle = erreicht >= 0.8 ? '#ffd98f' : erreicht > 0 ? '#8ff3ff' : 'rgba(255,255,255,.75)';
        x.beginPath(); x.arc(a, c, erreicht > 0 ? 5 : 3, 0, Math.PI * 2); x.fill();
        x.fillText(new Date(2027, m, 1).toLocaleDateString('de-DE', { month: 'short' }).replace('.', ''), a, c - 13);
      }
      // Lichtpunkt: fährt vom Start bis heute und wieder; vor Neujahr probiert er den ganzen Weg
      const lauf = still() ? stelle : ((t * 0.16) % 1) * (stelle || 12);
      const [a, c] = pkt(lauf), puls = still() ? 0 : Math.sin(t * 5) * 1.5;
      const g = x.createRadialGradient(a, c, 1, a, c, 18);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(143,243,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(a, c, 18, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(a, c, 4.5 + puls, 0, Math.PI * 2); x.fill();
    });
    const satz = el('p', { class: 'j-satz' });
    merke(() => {
      const { tage, voll } = jahrStand(), y = vomKey(heute()).getFullYear();
      monate = [...Array(12)].map((_, m) => {
        const werte = Object.keys(db.log).filter((k) => k.startsWith('2027-' + pad(m + 1))).map(anteil);
        return werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0;
      });
      satz.textContent = y < 2027 ? 'Am 1. Januar geht es los. Jeder volle Tag zählt.' : voll + ' volle Tage von ' + tage + ' in diesem Jahr.';
    });
    return el('section', { class: 'j-karte j-wegkarte' }, [el('h2', { text: 'Dein Weg durch 2027' }), f.c, satz]);
  }

  /* ---------- Münzen: beste Serien, zum Umdrehen ---------- */
  function baueMuenzen() {
    const reihe = el('div', { class: 'j-muenzen' });
    let alt = '';
    merke(() => {
      const liste = db.routines.filter((r) => !r.limit).map((r) => ({ r, n: serie(r) })).sort((a, b) => b.n - a.n).slice(0, 8);
      const neu = liste.map((e) => e.r.id + e.n).join();
      if (neu === alt) return;
      alt = neu;
      reihe.replaceChildren(...liste.map(({ r, n }) => {
        const stufe = n >= 30 ? 'gold' : n >= 7 ? 'silber' : n >= 1 ? 'blau' : 'leer';
        const m = el('button', { type: 'button', class: 'j-muenze ' + stufe, 'aria-label': r.name + ': ' + n + ' Tage in Folge' }, [
          el('span', { class: 'j-dreh' }, [el('span', { class: 'vorn', text: r.emoji || '★' }), el('span', { class: 'hinten' }, [el('b', { text: String(n) }), el('small', { text: n === 1 ? 'Tag' : 'Tage' })])]),
          el('small', { text: r.name })
        ]);
        m.addEventListener('click', () => { m.classList.toggle('um'); haptik(); });
        return m;
      }));
    });
    return el('section', { class: 'j-karte' }, [el('h2', null, ['Serien', el('small', { text: 'Münze antippen' })]), reihe]);
  }

  /* ---------- Anlegen (auch leerer Start) ---------- */
  const STARTER = [
    { name: 'Wasser', emoji: '💧', ziel: 8, schritt: 1, kat: 'wasser', einheit: 'Gläser' },
    { name: 'Protein', emoji: '🥛', ziel: 120, schritt: 20, kat: 'essen', einheit: 'g' },
    { name: 'Kreatin', emoji: '💊', ziel: 5, schritt: 5, kat: 'supp', einheit: 'g' },
    { name: 'Schritte', emoji: '👟', ziel: 8000, schritt: 1000, kat: 'routine', einheit: '' },
    { name: 'Lesen', emoji: '📖', ziel: 1, schritt: 1, kat: 'routine', einheit: '' },
    { name: 'Training', emoji: '🏋️', ziel: 1, schritt: 1, kat: 'routine', einheit: '' }
  ];
  const FARBEN = ['#5ef2c2', '#8f7bff', '#b8ec7c', '#7aa2ff', '#38d6ff', '#c49bff'];
  function anlegen(liste, getan) {
    const k = heute();
    const neue = liste.map((v, i) => Object.assign({ id: 'j' + Date.now().toString(36) + i + Math.random().toString(36).slice(2, 5), farbe: FARBEN[((db && db.routines.length) || 0) % 6], seit: k }, v));
    window.JHabit.aendern((d) => {
      d.routines.push(...neue);
      if (getan) { d.log = d.log || {}; d.log[k] = d.log[k] || {}; neue.forEach((r) => { d.log[k][r.id] = 1; }); }
    }).then(() => { zeichne(); });
    const weg = () => { const ids = new Set(neue.map((r) => r.id)); window.JHabit.aendern((d) => { d.routines = d.routines.filter((r) => !ids.has(r.id)); if (d.log && d.log[k]) ids.forEach((id) => delete d.log[k][id]); }).then(() => zeichne()); };
    hinweis(neue.length === 1 ? neue[0].name + ' angelegt' : neue.length + ' Gewohnheiten angelegt', weg);
    return weg;
  }
  function baueVorschlaege(leer) {
    const da = new Set(db.routines.map((r) => r.name.toLowerCase()));
    const frei_ = STARTER.filter((v) => ![...da].some((n) => n.startsWith(v.name.toLowerCase())));
    if (!frei_.length) return null;
    return el('section', { class: 'j-karte j-neu' + (leer ? ' leer' : '') }, [
      el('h2', { text: leer ? 'Womit willst du anfangen?' : 'Dazunehmen' }),
      leer ? el('p', { class: 'j-satz', text: 'Tippe an, was du jeden Tag schaffen willst. Ziele änderst du im Habit-Tracker.' }) : null,
      el('div', { class: 'j-marken' }, frei_.map((v) => knopf('j-marke da', '+ ' + v.emoji + ' ' + v.name, () => { haptik(); anlegen([v]); })))
    ]);
  }

  /* ---------- Aufbau ---------- */
  let auffrischen = [], form = '', warVoll = null;
  const merke = (fn) => auffrischen.push(fn);
  function gruss() {
    const h = new Date().getHours(), a = db && db.routines.length ? heuteAnteil() : null;
    const hallo = h < 4 ? 'Noch wach?' : h < 11 ? 'Guten Morgen.' : h < 18 ? 'Hallo.' : 'Guten Abend.';
    const satz = a === null ? 'Bau dir dein 2027.' : a >= 1 ? 'Heute ist alles geschafft.' : a >= 0.6 ? 'Fast geschafft.' : a > 0 ? 'Guter Anfang, bleib dran.' : 'Der Tag gehört dir.';
    return [hallo, satz];
  }
  function frischen() {
    if (!db || !$('j-gruss') || !db.routines.length) return;
    const a = heuteAnteil(), k = heute();
    const [h, s] = gruss();
    $('j-gruss').textContent = h; $('j-satz').textContent = s;
    rolle($('j-prozent'), Math.round(a * 100) + '%');
    const offen = db.routines.filter((r) => zaehlt(k, r) && !(r.limit ? wert(r.id) <= r.ziel : wert(r.id) >= ziel(r))).length;
    $('j-prozent-unter').textContent = offen ? 'noch ' + offen + ' offen' : 'alles geschafft';
    tagText();
    auffrischen.forEach((fn) => fn());
    const voll = a >= 1;
    if (voll && warVoll === false) { feuerwerk(); window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' }); }
    warVoll = voll;
    document.body.classList.toggle('j-geschafft', voll);
    wecken();
  }
  function baue() {
    const wurzel = $('jahr');
    flaechen.forEach((f) => gesehen && gesehen.unobserve(f.c));
    flaechen.clear(); auffrischen = []; warVoll = null; gewaehlt = null; funken = []; teile0();
    const [h, s] = gruss();
    const kopf = el('header', { class: 'j-kopf' }, [el('p', { id: 'j-gruss', text: h }), el('h2', { id: 'j-satz', text: s })]);
    if (!db) {
      wurzel.replaceChildren(kopf, el('section', { class: 'j-karte' }, [el('h2', { text: 'Habit-Tracker verbinden' }), el('p', { class: 'j-satz', text: 'Öffne den Habit-Tracker einmal aus Jarvis, dann erscheint hier alles.' }), el('a', { class: 'j-taste', href: 'apps/habit/', text: 'Habit-Tracker öffnen' })]));
      return;
    }
    if (!db.routines.length) { wurzel.replaceChildren(kopf, baueVorschlaege(true)); return; }
    const k = heute();
    const rs = db.routines.filter((r) => dran(k, r));
    const von = (art) => rs.filter((r) => kat(r) === art);
    const karten = [
      baueEingabe(),
      von('haken').length ? baueHaken(von('haken')) : null,
      ...von('wasser').map((r) => baueGefaess(r, 'wasser')),
      von('supp').length ? baueSupps(von('supp')) : null,
      ...von('essen').map((r) => baueGefaess(r, 'essen')),
      von('zaehler').length ? baueZaehler(von('zaehler')) : null,
      von('grenze').length ? baueZaehler(von('grenze'), true) : null,
      baueWoche(), baueWeg(), baueMuenzen(), baueVorschlaege(false),
      el('a', { class: 'j-mehr', href: 'apps/habit/', text: 'Ziele ändern im Habit-Tracker' })
    ].filter(Boolean);
    const ruhetag = db.ruhe && db.ruhe[k] ? el('p', { class: 'j-karte j-satz', text: 'Heute ist Ruhetag. Du darfst trotzdem eintragen.' }) : null;
    wurzel.replaceChildren(kopf, baueHeld(), ...(ruhetag ? [ruhetag] : []), el('div', { class: 'j-raster' }, karten));
    karten.forEach((c, i) => c.style.setProperty('--i', i));
    frischen();
  }
  function teile0() { kugelStand = 0; stoss = 0; }
  const bauart = () => (db ? heute() + JSON.stringify(db.routines) + !!(db.ruhe && db.ruhe[heute()]) : 'ohne');

  let betreten = false;
  function zeichne(neuBetreten) {
    if (!$('jahr')) return;
    db = lesen();
    // Ohne Gruppe darf der erste Stand hier entstehen; mit Gruppe erst den Habit-Tracker holen lassen
    if (!db && !localStorage.getItem('gruppe.habit.aktiv')) db = { routines: [], log: {}, petName: 'Capy', grenze: 0, v: 6 };
    const jetzt = bauart();
    if (neuBetreten === true) { betreten = true; form = ''; }
    if (jetzt !== form) { form = jetzt; baue(); }
    else frischen();
    $('jahr').classList.toggle('j-auftritt', betreten);
    if (betreten) { betreten = false; setTimeout(() => $('jahr').classList.remove('j-auftritt'), 1600); }
    wecken();
  }
  // Licht an der Glaskante folgt dem Finger
  document.addEventListener('pointerdown', (e) => {
    const k = e.target.closest && e.target.closest('#jahr .j-karte');
    if (!k) return;
    const r = k.getBoundingClientRect();
    k.style.setProperty('--px', (e.clientX - r.left) + 'px'); k.style.setProperty('--py', (e.clientY - r.top) + 'px');
    k.classList.remove('j-licht'); void k.offsetWidth; k.classList.add('j-licht');
  }, { passive: true });
  // Der Lichtstrahl im Hintergrund zieht beim Scrollen mit
  addEventListener('scroll', () => { if (document.body.dataset.ansicht === 'jahr' && !still()) document.body.style.setProperty('--j-roll', Math.min(1, scrollY / 1800).toFixed(3)); }, { passive: true });
  const sichtbar = () => document.body.dataset.ansicht === 'jahr';
  document.addEventListener('visibilitychange', () => { if (!document.hidden && sichtbar()) holen(); });
  addEventListener('storage', (e) => { if (e.key === KEY && sichtbar()) zeichne(); });
  addEventListener('resize', () => { if (sichtbar()) wecken(); });
  async function holen() {
    if (window.JHabit && await window.JHabit.frisch()) { if (sichtbar()) zeichne(); }
  }

  window.J2027 = { oeffnen() { document.body.dataset.tageszeit = ((h) => (h < 5 || h >= 21 ? 'nacht' : h < 11 ? 'morgen' : h < 17 ? 'tag' : 'abend'))(new Date().getHours()); zeichne(true); holen(); } };
})();
