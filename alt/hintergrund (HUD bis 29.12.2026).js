/* Live-Hintergrund: eigenes HUD mit drehenden Ringen, Kern, Sechsecken und Datenbalken (22. Dezember 2026).
   Ringe werden einmal gezeichnet und dann nur gedreht (schont den Akku). Pausiert, wenn Jarvis nicht sichtbar ist. */
(() => {
  const c = document.createElement('canvas');
  c.id = 'hud'; c.setAttribute('aria-hidden', 'true');
  document.body.prepend(c);
  const g = c.getContext('2d');
  const ruhe = matchMedia('(prefers-reduced-motion: reduce)');
  const hell = matchMedia('(prefers-color-scheme: light)');
  const TAU = Math.PI * 2;
  let w, h, dpr, R, mx, my, ringe, fest, punkte, farbe, farbe2, zuletzt = 0, lauf = 0;

  const ebene = (bw, bh) => { const e = document.createElement('canvas'); e.width = bw * dpr; e.height = bh * dpr; const x = e.getContext('2d'); x.scale(dpr, dpr); return [e, x]; };
  const bogen = (x, r, von, bis, breite, alpha, f = farbe) => { x.beginPath(); x.arc(0, 0, r, von * TAU, bis * TAU); x.lineWidth = breite; x.globalAlpha = alpha; x.strokeStyle = f; x.stroke(); };

  // Ein Ring als eigenes Bild, Drehzahl in Umdrehungen pro Sekunde
  function ring(radius, tempo, malen) {
    const s = Math.ceil(radius * 2 + 24), [e, x] = ebene(s, s);
    x.translate(s / 2, s / 2); malen(x, radius);
    return { e, s, tempo };
  }

  function bauen() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    c.width = w * dpr; c.height = h * dpr;
    const css = getComputedStyle(document.documentElement);
    farbe = css.getPropertyValue('--akzent').trim(); farbe2 = css.getPropertyValue('--akzent2').trim();
    const breit = w >= 1000;
    R = breit ? Math.min(w, h) * .46 : w * .56;
    mx = breit ? w * .7 : w * .5; my = breit ? h * .52 : h * .4;

    ringe = [
      ring(R, 1 / 240, (x, r) => { // Skala
        for (let i = 0; i < 144; i++) { const a = i / 144 * TAU, l = i % 12 ? 5 : 13; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a) * (r - l), Math.sin(a) * (r - l)); x.globalAlpha = i % 12 ? .45 : .9; x.strokeStyle = farbe; x.lineWidth = 1; x.stroke(); }
        bogen(x, r + 8, .05, .3, 1, .6); bogen(x, r + 8, .55, .8, 1, .6);
      }),
      ring(R * .84, -1 / 70, (x, r) => { // dicke Segmente
        bogen(x, r, 0, .22, 9, .35); bogen(x, r, .25, .29, 9, .7); bogen(x, r, .5, .68, 9, .2, farbe2); bogen(x, r - 9, .1, .62, 1, .6);
      }),
      ring(R * .68, 1 / 45, (x, r) => { // gestrichelt mit Knoten
        x.setLineDash([3, 7]); bogen(x, r, 0, 1, 4, .5, farbe2); x.setLineDash([]);
        for (const p of [.08, .41, .77]) { const a = p * TAU; x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, 4, 0, TAU); x.globalAlpha = 1; x.fillStyle = farbe; x.fill(); bogen(x, r, p, p + .09, 2, .8); }
      }),
      ring(R * .48, -1 / 30, (x, r) => { // Blende
        for (let i = 0; i < 24; i++) bogen(x, r, i / 24, i / 24 + .028, 14, i % 6 ? .22 : .6);
        bogen(x, r + 13, .3, .9, 1.5, .7);
      }),
      ring(R * .3, 1 / 18, (x, r) => { bogen(x, r, 0, .3, 3, .9); bogen(x, r, .4, .55, 3, .9); bogen(x, r, .65, .93, 3, .9); bogen(x, r - 8, 0, 1, 1, .4); })
    ];

    // Feste Teile: Raster, Fadenkreuz, Sechsecke, Eckklammern, Leiterbahnen
    const [e, x] = ebene(w, h); fest = e;
    x.strokeStyle = farbe; x.lineWidth = 1;
    x.globalAlpha = .07; x.beginPath();
    for (let i = 0; i <= w; i += 44) { x.moveTo(i + .5, 0); x.lineTo(i + .5, h); }
    for (let i = 0; i <= h; i += 44) { x.moveTo(0, i + .5); x.lineTo(w, i + .5); }
    x.stroke();
    x.globalAlpha = .3; x.beginPath();
    x.moveTo(mx - R * 1.35, my); x.lineTo(mx - R * 1.05, my); x.moveTo(mx + R * 1.05, my); x.lineTo(mx + R * 1.35, my);
    x.moveTo(mx, my - R * 1.25); x.lineTo(mx, my - R * 1.05); x.moveTo(mx, my + R * 1.05); x.lineTo(mx, my + R * 1.25);
    x.stroke();
    const eck = (px, py, sx, sy) => { x.moveTo(px, py + 34 * sy); x.lineTo(px, py); x.lineTo(px + 34 * sx, py); };
    x.globalAlpha = .7; x.lineWidth = 2; x.beginPath();
    eck(10, 10, 1, 1); eck(w - 10, 10, -1, 1); eck(10, h - 10, 1, -1); eck(w - 10, h - 10, -1, -1);
    x.stroke(); x.lineWidth = 1;
    const sechs = (px, py, r, a) => { x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(px + Math.cos(i / 6 * TAU) * r, py + Math.sin(i / 6 * TAU) * r); x.closePath(); x.globalAlpha = a; x.stroke(); };
    const s = 18, wabe = (ox, oy) => [[0, 0, .5], [1.5, .87, .3], [1.5, -.87, .18], [3, 0, .4], [0, 1.74, .15]].forEach(([i, j, a]) => sechs(ox + i * s, oy + j * s, s - 2, a));
    wabe(w - 96, 74); wabe(30, h - 190);
    x.globalAlpha = .45; x.beginPath();
    x.moveTo(0, h * .72); x.lineTo(w * .14, h * .72); x.lineTo(w * .2, h * .76); x.lineTo(w * .36, h * .76);
    x.moveTo(w, h * .2); x.lineTo(w * .86, h * .2); x.lineTo(w * .8, h * .16); x.lineTo(w * .62, h * .16);
    x.stroke();
    x.fillStyle = farbe;
    for (const [px, py] of [[w * .36, h * .76], [w * .62, h * .16]]) { x.beginPath(); x.arc(px, py, 3, 0, TAU); x.fill(); }

    punkte = Array.from({ length: breit ? 70 : 34 }, () => ({ x: Math.random() * w, y: Math.random() * h, v: 4 + Math.random() * 12, r: .6 + Math.random() * 1.4 }));
  }

  function malen(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.globalAlpha = 1; g.drawImage(fest, 0, 0, w, h);

    // Kern, pulsiert langsam
    const puls = .5 + .5 * Math.sin(t * 1.6);
    const glut = g.createRadialGradient(mx, my, 0, mx, my, R * .34);
    glut.addColorStop(0, farbe); glut.addColorStop(.25, farbe2); glut.addColorStop(1, 'transparent');
    g.globalAlpha = .22 + .16 * puls; g.fillStyle = glut; g.beginPath(); g.arc(mx, my, R * .34, 0, TAU); g.fill();

    g.save(); g.translate(mx, my);
    // Suchstrahl
    if (g.createConicGradient) {
      const strahl = g.createConicGradient(t * .7, 0, 0);
      strahl.addColorStop(0, 'transparent'); strahl.addColorStop(.82, 'transparent'); strahl.addColorStop(1, farbe);
      g.globalAlpha = .13; g.fillStyle = strahl; g.beginPath(); g.arc(0, 0, R * .84, 0, TAU); g.fill();
    }
    for (const r of ringe) { g.save(); g.rotate(t * r.tempo * TAU); g.globalAlpha = 1; g.drawImage(r.e, -r.s / 2, -r.s / 2, r.s, r.s); g.restore(); }
    // Schräge Umlaufbahnen mit Lichtpunkt
    for (const [neig, tempo, gross] of [[-.5, .55, 1.18], [.9, -.35, 1.06]]) {
      g.save(); g.rotate(neig);
      g.beginPath(); g.ellipse(0, 0, R * gross, R * gross * .34, 0, 0, TAU); g.globalAlpha = .28; g.strokeStyle = farbe2; g.lineWidth = 1; g.stroke();
      for (let i = 0; i < 8; i++) { const a = t * tempo - i * .045 * Math.sign(tempo); g.beginPath(); g.arc(Math.cos(a) * R * gross, Math.sin(a) * R * gross * .34, 3.5 - i * .35, 0, TAU); g.globalAlpha = .95 - i * .12; g.fillStyle = farbe; g.fill(); }
      g.restore();
    }
    g.restore();

    // Datenbalken unten rechts und oben links
    g.fillStyle = farbe;
    for (const [ox, oy] of [[w - 118, h - 118], [24, 120]]) for (let i = 0; i < 16; i++) {
      const hoehe = 4 + 26 * Math.abs(Math.sin(t * (.6 + (i % 5) * .23) + i * 1.7));
      g.globalAlpha = .3; g.fillRect(ox + i * 6, oy - hoehe, 3, hoehe);
    }
    // Aufsteigende Teilchen
    for (const p of punkte) { g.globalAlpha = .45; g.beginPath(); g.arc(p.x, ((p.y - t * p.v) % h + h) % h, p.r, 0, TAU); g.fill(); }
    // Abtastzeile
    g.globalAlpha = .12; g.fillRect(0, (t * 60) % (h + 200) - 100, w, 2);
  }

  function takt(ms) {
    lauf = requestAnimationFrame(takt);
    if (ms - zuletzt < 32) return; // 30 Bilder pro Sekunde reichen
    zuletzt = ms; malen(ms / 1000);
  }
  function start() { cancelAnimationFrame(lauf); bauen(); if (ruhe.matches) malen(8); else { malen(performance.now() / 1000); lauf = requestAnimationFrame(takt); } }

  let warte;
  addEventListener('resize', () => { clearTimeout(warte); warte = setTimeout(() => { if (innerWidth !== w || Math.abs(innerHeight - h) > 120) start(); }, 150); });
  hell.addEventListener('change', start); ruhe.addEventListener('change', start);
  start();
})();
