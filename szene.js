/* Die Fensterszene auf „Heute“: eigene Zeichnung, keine fremde Figur und keine Bilddatei.
   Sie zeigt echte Zustände:
     Himmel      Sonnenstand (Mitte Deutschlands, damit der Abend im Winter früher kommt)
     Lampe       und Lichterkette an, solange der Mac antwortet
     Bildschirm  leuchtet, wenn am Mac etwas arbeitet
     Katze       schläft, solange nichts auf dich wartet; sonst sind die Augen offen
   Draußen liegt ein Bergsee: ferne Kette, Gipfel mit Schnee, Nadelwald, Hütte, Steg. Die Landschaft bringt ihre Farben
   je Tageszeit selbst mit (LAND_CSS), das Zimmer steht in style.css. Warum: So kann auch kanaele/ sie zeigen.
   Bewegt wird nur die obere, leichte Ebene. */
(function () {
  'use strict';
  // Fester Zufall: die Landschaft sieht jeden Tag gleich aus
  let saat = 7;
  const zufall = (a, b) => { saat = (saat * 16807) % 2147483647; return a + (saat / 2147483647) * (b - a); };
  const n = (x) => x.toFixed(1);

  function sterne() {
    let s = '';
    for (let i = 0; i < 90; i++) { const y = zufall(-280, 170); s += '<circle cx="' + n(zufall(0, 1600)) + '" cy="' + n(y) + '" r="' + n(zufall(.5, 1.5)) + '" opacity="' + n(zufall(.3, .95) * (1 - Math.max(0, y) / 230)) + '"/>'; }
    return s;
  }
  // Wolke: viele Ballen auf einer flachen Unterkante, oben angestrahlt, unten im Schatten
  function wolke(x, y, b, h) {
    let schatten = '', licht = '', kante = '';
    for (let i = 0; i < 15; i++) {
      const t = i / 14, hoch = Math.sin(Math.PI * t) * h * zufall(.55, 1), r = h * zufall(.24, .46) * (.45 + Math.sin(Math.PI * t));
      const cx = x + b * t, cy = y - hoch * .6;
      schatten += '<ellipse cx="' + n(cx) + '" cy="' + n(cy) + '" rx="' + n(r * 1.75) + '" ry="' + n(r) + '"/>';
      licht += '<ellipse cx="' + n(cx - r * .1) + '" cy="' + n(cy - r * .3) + '" rx="' + n(r * 1.35) + '" ry="' + n(r * .68) + '"/>';
      kante += '<ellipse cx="' + n(cx - r * .25) + '" cy="' + n(cy - r * .56) + '" rx="' + n(r * .85) + '" ry="' + n(r * .3) + '"/>';
    }
    return '<g filter="url(#sz-malen)"><g class="wolke-schatten">' + schatten + '<ellipse cx="' + (x + b / 2) + '" cy="' + (y + 3) + '" rx="' + b * .6 + '" ry="' + h * .15 + '"/></g><g class="wolke-licht">' + licht + '</g><g class="wolke-kante">' + kante + '</g></g>';
  }
  /* ---------- Blick aus dem Fenster: ein Bergsee ----------
     Wasserlinie bei y 212, Taleinschnitt mit Sonne, Mond und Lichtbahn bei x 532 (dort steht nichts vom Schreibtisch davor). */
  const UFER = 212, TAL = 532;
  const linie = (p) => p.map((q) => n(q[0]) + ' ' + n(q[1])).join('L');
  // Zerklüftete Linie: Zwischenpunkte immer feiner versetzen
  function grat(p, rauh, stufen) {
    for (let k = 0; k < stufen; k++) {
      const q = [p[0]];
      for (let i = 1; i < p.length; i++) {
        const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = zufall(.38, .62);
        q.push([a[0] + (b[0] - a[0]) * t + zufall(-1, 1) * l * rauh * .4, a[1] + (b[1] - a[1]) * t + zufall(-1, 1) * l * rauh], b);
      }
      p = q;
    }
    return p;
  }
  // Ein Gipfel: Schattenseite, Lichtseite (zum Tal hin), Felsrippen, Schnee mit Rinnen
  function gipfel(id, x, y, l, r, schneeTiefe) {
    const s = x < TAL ? 1 : -1, h = 222 - y;
    const links = grat([[x - l, 222], [x - l * .62, y + h * .66], [x - l * .24, y + h * .27], [x, y]], .13, 3);
    const rechts = grat([[x, y], [x + r * .2, y + h * .23], [x + r * .58, y + h * .6], [x + r, 222]], .13, 3);
    const mitte = grat([[x, y], [x - s * 7, y + h * .3], [x + s * 10, y + h * .62], [x - s * 14, 222]], .16, 3);
    const flanke = s > 0 ? rechts : links.slice().reverse();
    const koerper = 'M' + linie(links.concat(rechts.slice(1))) + 'Z', hell = 'M' + linie(flanke.concat(mitte.slice().reverse())) + 'Z';
    let rippen = '', glanz = '';
    for (let i = 0; i < 13; i++) {
      const m = mitte[Math.floor(zufall(0, mitte.length * .8))], w = zufall(12, 58), t = zufall(24, 74), seite = i % 3 ? s : -s;
      const start = [m[0] + seite * zufall(0, 34), m[1] + zufall(4, 26)];
      const d = 'M' + linie(grat([start, [start[0] + seite * w, start[1] + t]], .12, 2).concat(grat([[start[0] + seite * w * .42, start[1] + t * 1.1], start], .14, 2))) + 'Z';
      if (seite === s) rippen += d; else glanz += d;
    }
    // Schneegrenze: lange Zungen in den Rinnen
    const grenze = []; let tief = false;
    for (let gx = x + r; gx > x - l; gx -= tief ? zufall(2, 5) : zufall(4, 15)) { tief = !tief; grenze.push([gx + zufall(-3, 3), y + h * (schneeTiefe + (tief ? .02 + .2 * Math.pow(zufall(0, 1), 1.8) : -zufall(.03, .15))) + Math.abs(gx - x) * .1]); }
    const schnee = 'M' + linie([[x - l, y - 20], [x + r, y - 20]].concat(grenze)) + 'Z';
    return '<clipPath id="' + id + 'k"><path d="' + koerper + '"/></clipPath><clipPath id="' + id + 'h"><path d="' + hell + '"/></clipPath>' +
      '<path class="l-fels" d="' + koerper + '"/><path class="l-felshell" d="' + hell + '"/>' +
      '<path class="l-schnee" clip-path="url(#' + id + 'k)" d="' + schnee + '"/><path class="l-schneehell" clip-path="url(#' + id + 'h)" d="' + schnee + '"/>' +
      '<g clip-path="url(#' + id + 'k)"><path class="l-fels" opacity=".55" d="' + rippen + '"/><path class="l-felshell" opacity=".45" d="' + glanz + '"/></g>';
  }
  // Tanne: Astkränze mit hängenden Spitzen, nach unten breiter
  function tanne(x, y, h, kraenze) {
    const b = h * zufall(.17, .23), li = [], re = [];
    for (let i = 1; i <= kraenze; i++) {
      const t = i / kraenze, w = b * Math.pow(t, .85) * zufall(.86, 1.14), yy = y - h + h * .95 * t;
      li.push([x - w, yy + h * .02], [x - w * .42, yy - h * .025]); re.push([x + w * zufall(.9, 1.1), yy + h * .02], [x + w * .42, yy - h * .025]);
    }
    return 'M' + linie([[x, y - h]].concat(re, [[x + h * .02, y], [x - h * .02, y]], li.reverse())) + 'Z';
  }
  function wald(von, bis, f, klein, gross, dicht) {
    let d = '';
    for (let x = von; x < bis; x += zufall(klein * .22, gross * .34) * (dicht || 1)) { const h = zufall(klein, gross); d += tanne(x, f(x) + 2, h, h > 20 ? 6 : 4); }
    return d;
  }
  const welle = (x, a, b, c) => a * Math.sin(x / b + c);
  const sanft = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // Hänge steigen vom Tal nach beiden Seiten an
  const hang1 = (x) => UFER + 2 - (x < TAL ? 52 * sanft((505 - x) / 330) : 40 * sanft((x - 575) / 330)) + welle(x, 3, 37, 1) - (Math.abs(x - TAL) > 120 ? 5 + welle(x, 6, 71, 0) : 0);
  const hang2 = (x) => UFER + 3 - (x < TAL ? 36 * sanft((440 - x) / 330) : 33 * sanft((x - 700) / 420)) + (Math.abs(x - TAL) > 180 ? welle(x, 4, 53, 2) : 0);
  function flaeche(f, von, bis) { let d = 'M' + von + ' 224'; for (let x = von; x <= bis; x += 12) d += 'L' + x + ' ' + n(Math.min(f(x), 224)); return d + 'L' + bis + ' 224Z'; }
  function huette(x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')"><path class="l-huette" d="M-17 0V-13L-1-24L17-13V0Z"/><path class="l-huettehell" d="M-17 0V-13L-8.500-19L0-13V0Z"/><path class="l-dach" d="M-21-11.500L-9-24H8L21-11.500L18-10.500L-1-10.500L-9-20.500L-18.500-10Z"/><path class="l-dach" d="M8-29h4.500v10H8z"/><path class="l-saum" d="M-9-24H8" fill="none" stroke-width="1.300"/>' +
      '<g class="l-licht"><path d="M-12-9h5.500v5h-5.500zM4-8h4.500v4.500H4zM10.500-8h4v4.500h-4z"/><circle cx="-6" cy="-5" r="22" fill="url(#ID-schein)" opacity=".75"/></g></g>';
  }
  function steg() {
    // Fluchtet ins Wasser: hinten schmal und hell, vorn breit
    let bretter = '', pfosten = '';
    const kante = (t) => [396 + 96 * t, 446 + 57 * t, 300 - 58 * t];
    for (let i = 0; i < 17; i++) { const [a, b, y] = kante(1 - Math.pow(1 - i / 17, 1.5)); bretter += 'M' + n(a) + ' ' + n(y) + 'H' + n(b); }
    [[.98, 9], [.66, 12], [.3, 17]].forEach(([t, h]) => { const [a, b, y] = kante(t), w = 3.6 - 1.7 * t; [a, b].forEach((x) => { pfosten += 'M' + n(x - w / 2) + ' ' + n(y - h * .75) + 'h' + n(w) + 'v' + n(h * 1.5) + 'h' + n(-w) + 'z'; }); });
    return '<path class="l-tief" d="M400 306L494 247h11L452 306Z" opacity=".55"/><path class="l-steg" d="M396 300L492 242H503L446 300Z"/><path class="l-fuge" d="' + bretter + '"/><path class="l-saum" fill="none" stroke-width="1.200" d="M446 300L503 242"/><path class="l-holz" d="' + pfosten + '"/>';
  }
  function boot() { return '<g transform="translate(612 236) scale(.72)"><ellipse class="l-tief" cx="0" cy="3.500" rx="27" ry="2.600" opacity=".55"/><path class="l-holz" d="M-26-5Q0 1 27-6Q21 4 12 4H-13Q-22 3-26-5Z"/><path class="l-saum" fill="none" stroke-width="1.200" d="M-26-5Q0 1 27-6"/></g>'; }
  function schilf(x, y, anzahl, h) { let d = ''; for (let i = 0; i < anzahl; i++) { const a = x + zufall(-22, 22), l = zufall(h * .5, h), b = zufall(-7, 7); d += 'M' + n(a) + ' ' + y + 'q' + n(b * .2) + ' ' + n(-l * .6) + ' ' + n(b) + ' ' + n(-l); } return '<path class="l-schilf" d="' + d + '"/>'; }

  function landschaft(id) {
    saat = 7;
    const weich = ' filter="url(#ID-rand)"';
    // Lichtbahn auf dem Wasser: unten breiter und lockerer
    let bahn = '', streifen = '';
    for (let i = 0; i < 46; i++) { const t = Math.pow(i / 46, 1.25), b = 5 + 30 * t; bahn += '<ellipse cx="' + n(TAL + zufall(-1, 1) * (3 + 20 * t)) + '" cy="' + n(UFER + 2 + 150 * t) + '" rx="' + n(b * zufall(.35, 1)) + '" ry="' + n(.5 + 1.5 * t) + '" opacity="' + n(zufall(.35, .95) * (1 - t * .6)) + '"/>'; }
    for (let i = 0; i < 90; i++) { const t = Math.pow(zufall(0, 1), 1.4), b = 14 + 90 * t; streifen += '<ellipse cx="' + n(zufall(-20, 1620)) + '" cy="' + n(UFER + 3 + 170 * t) + '" rx="' + n(b * zufall(.4, 1)) + '" ry="' + n(.4 + 1.1 * t) + '" opacity="' + n(zufall(.2, .8)) + '"/>'; }
    const ferne = grat([[-300, 190], [-60, 158], [60, 172], [190, 150], [330, 176], [440, 158], [500, 183], [548, 190], [610, 170], [700, 152], [840, 170], [980, 150], [1120, 168], [1300, 146], [1440, 168], [1600, 150], [1900, 190]], .1, 4);
    const berge = '<path class="l-fern" d="M' + linie([[-300, 224]].concat(ferne, [[1900, 224]])) + 'Z"/>' + '<rect x="-300" y="130" width="2200" height="90" fill="url(#ID-nebel)"/>' +
      gipfel(id + '1', 986, 122, 170, 180, .3) + gipfel(id + '2', 236, 108, 230, 200, .36) + gipfel(id + '3', 1236, 104, 210, 220, .36) + gipfel(id + '4', 1490, 126, 190, 210, .3) + gipfel(id + '5', 60, 134, 170, 160, .26) +
      gipfel(id + '6', 764, 86, 200, 210, .42) + gipfel(id + '7', 412, 136, 140, 96, .24) + gipfel(id + '8', 648, 146, 84, 100, .2) + '<rect x="-300" y="140" width="2200" height="80" fill="url(#ID-nebel)"/>';
    const waelder = '<path class="l-hang1" d="' + flaeche(hang1, -300, 508) + flaeche(hang1, 560, 1900) + wald(-300, 500, hang1, 6, 11) + wald(568, 1900, hang1, 6, 11) + '"/><rect x="-300" y="168" width="2200" height="50" fill="url(#ID-nebel)" opacity=".7"/>' +
      '<path class="l-hang2" d="' + flaeche(hang2, -300, 446) + flaeche(hang2, 690, 1900) + wald(-300, 440, hang2, 13, 24) + wald(702, 812, hang2, 11, 20) + wald(884, 1900, hang2, 14, 26) + '"/>';
    const ufer = '<path class="l-nah" d="' + wald(-300, 372, () => UFER + 1, 20, 40, 1.25) + wald(905, 1900, () => UFER + 1, 18, 38, 1.35) + wald(792, 822, () => UFER + 1, 16, 26) + 'M-300 214V209Q200 207 430 211L470 213ZM676 213Q790 208 900 208T1900 208V214Z"/>';
    const oben = '<g id="ID-land" clip-path="url(#ID-ueber)">' + '<g' + weich + '>' + berge + '</g>' + waelder + ufer + '</g>';
    const defs = '<linearGradient id="ID-himmel" x1="0" y1="-170" x2="0" y2="212" gradientUnits="userSpaceOnUse"><stop class="h1" offset="0"/><stop class="h1" offset=".3"/><stop class="h2" offset=".72"/><stop class="h3" offset="1"/></linearGradient>' +
      '<linearGradient id="ID-see" x1="0" y1="212" x2="0" y2="350" gradientUnits="userSpaceOnUse"><stop class="s1" offset="0"/><stop class="s2" offset=".5"/><stop class="s3" offset="1"/></linearGradient>' +
      '<linearGradient id="ID-nebel" x1="0" y1="0" x2="0" y2="1"><stop class="d0" offset="0" stop-opacity="0"/><stop class="d0" offset="1"/></linearGradient>' +
      '<linearGradient id="ID-tiefe" x1="0" y1="212" x2="0" y2="312" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="ID-maske" maskUnits="userSpaceOnUse" x="-300" y="212" width="2200" height="110"><rect x="-300" y="212" width="2200" height="110" fill="url(#ID-tiefe)"/></mask>' +
      '<radialGradient id="ID-schein"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".95"/><stop offset=".25" stop-color="#f0ab58" stop-opacity=".5"/><stop offset=".6" stop-color="#d9803a" stop-opacity=".16"/><stop offset="1" stop-color="#d9803a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="ID-mond"><stop offset="0" stop-color="#e9f0ee" stop-opacity=".5"/><stop offset="1" stop-color="#c7d9dd" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="ID-ueber"><rect x="-300" y="-20" width="2200" height="233"/></clipPath>' +
      '<filter id="sz-malen" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="9"/></filter>' +
      '<filter id="ID-rand" x="-2%" y="-5%" width="104%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="9" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="3.500"/></filter>' +
      '<filter id="ID-wasser" x="-1%" y="-5%" width="102%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".012 .24" numOctaves="2" seed="5" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="13" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1.100 .5"/></filter>' +
      '<filter id="ID-dunstig" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="2.200"/></filter>';
    return ('<g class="sz-land"><defs>' + defs + '</defs><g class="sz-weit">' +
      '<rect x="-300" y="-400" width="2200" height="620" fill="url(#ID-himmel)"/><g class="l-sterne">' + sterne() + '</g>' +
      '<g class="l-mond" transform="translate(' + TAL + ' 112)"><circle r="78" fill="url(#ID-mond)"/><circle r="17" fill="#f3efdf"/><circle cx="-5" cy="-3" r="4" fill="#cfcfc2" opacity=".6"/><circle cx="5" cy="5" r="2.700" fill="#cfcfc2" opacity=".55"/><circle cx="4" cy="-7" r="1.800" fill="#cfcfc2" opacity=".5"/></g>' +
      '<g class="wolken">' + wolke(560, 74, 330, 34) + wolke(1030, 72, 420, 48) + wolke(90, 92, 300, 30) + wolke(300, 34, 240, 26) + wolke(690, -14, 280, 40) + wolke(420, -70, 260, 44) + '</g>' +
      '<g class="l-sonne" transform="translate(' + TAL + ' 176)"><ellipse rx="250" ry="105" fill="url(#ID-schein)" opacity=".8"/><circle r="70" fill="url(#ID-schein)"/><circle r="15" fill="#ffe3a3"/></g>' +
      oben + '<g class="l-rauch" filter="url(#ID-dunstig)"><path d="M860 187q-7-11 2-21t-2-25" fill="none" stroke-width="4" stroke-linecap="round"/></g>' + huette(850, 213.5) +
      // Wasser: Himmelsfarbe, darin die gespiegelten Berge, dann Streifen, Lichtbahn und Uferdunst
      '<rect x="-300" y="212" width="2200" height="230" fill="url(#ID-see)"/><g mask="url(#ID-maske)"><use href="#ID-land" class="l-spiegel" filter="url(#ID-wasser)" transform="matrix(1 0 0 -.72 0 364.6)"/></g>' +
      '<g class="l-streifen">' + streifen + '</g><g class="l-bahn" filter="url(#ID-rand)">' + bahn + '</g><g class="l-licht"><ellipse cx="844" cy="229" rx="5" ry="15" fill="url(#ID-schein)"/></g>' +
      '<rect x="-300" y="203" width="2200" height="13" fill="url(#ID-nebel)" opacity=".8"/><path class="l-linie" d="M-300 212.800H1900"/></g>' +
      '<g class="sz-vorn">' + boot() + steg() + '<g class="l-nur-fenster">' + schilf(372, 302, 26, 40) + schilf(676, 302, 22, 34) + schilf(925, 302, 22, 40) +
      '<path class="l-vorn" d="' + tanne(-6, 306, 190, 11) + tanne(70, 306, 150, 10) + tanne(1290, 306, 168, 11) + tanne(1562, 306, 190, 11) + '"/></g></g></g>').replace(/ID-/g, id + '-').replace(/sz-malen/g, id + '-malen');
  }
  // Das Einzige, was sich draußen bewegt: ein paar Sterne und Glanzpunkte auf dem See
  function glitzern() {
    let sterne = '', wasser = '';
    [[92, 44], [418, 26], [640, 58], [905, 18], [1190, 30], [1465, 62], [560, -40], [760, -52], [480, 6]].forEach(([x, y], i) => { sterne += '<path style="animation-delay:-' + (i * 1.7).toFixed(1) + 's" d="M' + x + ' ' + (y - 5) + 'q.8 4.200 5 5q-4.200.8-5 5q-.8-4.200-5-5q4.200-.8 5-5z"/>'; });
    [[528, 221, 6], [541, 229, 8], [520, 238, 10], [546, 247, 9], [527, 258, 13], [552, 268, 12], [516, 277, 15], [610, 233, 9], [462, 227, 8], [690, 226, 9], [742, 222, 7], [905, 230, 10], [1222, 238, 12], [350, 240, 9]].forEach(([x, y, b], i) => { wasser += '<ellipse style="animation-delay:-' + (i * 2.3 % 9).toFixed(1) + 's" cx="' + x + '" cy="' + y + '" rx="' + b + '" ry="1"/>'; });
    return '<g class="sz-land"><g class="sz-weit"><g class="l-sterne l-funkeln">' + sterne + '</g><g class="l-glitzer">' + wasser + '</g></g></g>';
  }
  const LAND_CSS = '.sz-land{--h1:#0a1420;--h2:#12303f;--h3:#2f6069;--fern:#24485a;--fels:#142a37;--felshell:#28495a;--schnee:#3f6273;--schneehell:#8fb0ba;--hang1:#14313b;--hang2:#0e242d;--nah:#091a21;--vorn:#060f15;--saum:#4d7884;--dunst:#2f6069;--dunst-o:.42;--s1:#2b5963;--s2:#143341;--s3:#0b1b27;--glanz:#d5e6e4;--bahn:.62;--spiegel:.8;--holz:#0d1b23;--steg:#2a414b;--w1:#2b4957;--w2:#182f3d;--w3:#5d8a8c;--l-stern:1;--l-mond:1;--l-sonne:0;--l-licht:1}' +
    '[data-himmel=daemmerung] .sz-land{--h1:#0e2033;--h2:#1f505e;--h3:#c8743a;--fern:#6a5a50;--fels:#1c3441;--felshell:#5c5650;--schnee:#4d6b78;--schneehell:#d79b6c;--hang1:#24404a;--hang2:#152d37;--nah:#0d1f28;--vorn:#08131a;--saum:#b07848;--dunst:#b06f42;--dunst-o:.34;--s1:#b56b3a;--s2:#2a5560;--s3:#0f2532;--glanz:#ffd2a0;--bahn:.5;--holz:#11202a;--steg:#4b4540;--w1:#7d6a58;--w2:#2a4a57;--w3:#e09a5a;--l-stern:.55;--l-sonne:0}' +
    '[data-himmel=abend] .sz-land{--h1:#17344d;--h2:#3f7478;--h3:#f0a050;--fern:#a8754a;--fels:#2e4853;--felshell:#8f6d50;--schnee:#6f8c93;--schneehell:#ffc994;--hang1:#435a54;--hang2:#26413f;--nah:#152c31;--vorn:#0d1c23;--saum:#e09a55;--dunst:#eb9f58;--dunst-o:.4;--s1:#e0924c;--s2:#4c777a;--s3:#1a3a4a;--glanz:#ffcf86;--bahn:.9;--holz:#1d2c33;--steg:#7b6048;--w1:#c98a55;--w2:#4e6a6c;--w3:#ffc27c;--l-stern:.12;--l-mond:0;--l-sonne:1;--l-licht:.9}' +
    '[data-himmel=morgen] .sz-land{--h1:#29506d;--h2:#6d9ba0;--h3:#f2c78c;--fern:#a3aaa0;--fels:#54727d;--felshell:#a39c86;--schnee:#a9bfc4;--schneehell:#fff0d6;--hang1:#6a8a83;--hang2:#456662;--nah:#2a4a4a;--vorn:#1b3438;--saum:#f0c48a;--dunst:#f3d9b4;--dunst-o:.62;--s1:#ecc592;--s2:#7fa6a8;--s3:#3b6576;--glanz:#fff4da;--bahn:.7;--holz:#33464b;--steg:#94806a;--w1:#d6b58c;--w2:#7f999c;--w3:#ffe0b0;--l-stern:.08;--l-mond:0;--l-sonne:.85;--l-licht:.6}' +
    '[data-himmel=tag] .sz-land{--h1:#3a6a90;--h2:#74a5ba;--h3:#d3dcd2;--fern:#9db6c0;--fels:#5c7885;--felshell:#93a3a2;--schnee:#b4cbd6;--schneehell:#fbf8ee;--hang1:#66897c;--hang2:#406558;--nah:#264a43;--vorn:#193733;--saum:#9dbb8f;--dunst:#cfdcd8;--dunst-o:.45;--s1:#b9d0d0;--s2:#5f98a8;--s3:#2f657c;--glanz:#fff;--bahn:.22;--holz:#54483b;--steg:#a08a6b;--w1:#dfe5e4;--w2:#9db5c0;--w3:#fff;--l-stern:0;--l-mond:0;--l-sonne:0;--l-licht:.15}' +
    '.sz-land .h1{stop-color:var(--h1)}.sz-land .h2{stop-color:var(--h2)}.sz-land .h3{stop-color:var(--h3)}.sz-land .s1{stop-color:var(--s1)}.sz-land .s2{stop-color:var(--s2)}.sz-land .s3{stop-color:var(--s3)}.sz-land .d0{stop-color:var(--dunst)}.sz-land .d0[offset="1"]{stop-opacity:var(--dunst-o)}' +
    '.sz-still .l-nur-fenster,#horizont .sz-vorn{display:none}.l-fern{fill:var(--fern)}.l-fels{fill:var(--fels)}.l-felshell{fill:var(--felshell)}.l-schnee{fill:var(--schnee)}.l-schneehell{fill:var(--schneehell)}.l-hang1{fill:var(--hang1)}.l-hang2{fill:var(--hang2)}.l-nah{fill:var(--nah)}.l-vorn{fill:var(--vorn)}' +
    '.l-sterne{opacity:var(--l-stern);fill:#fff4e2}.l-mond{opacity:var(--l-mond)}.l-sonne{opacity:var(--l-sonne)}.l-licht{opacity:var(--l-licht);fill:#ffcf8a}.l-rauch{stroke:var(--w3);opacity:.4}.l-saum{stroke:var(--saum);opacity:.8}.l-spiegel{opacity:var(--spiegel)}' +
    '.l-streifen{fill:var(--s1);opacity:.3}.l-bahn,.l-glitzer{fill:var(--glanz)}.l-bahn{opacity:var(--bahn)}.l-linie{stroke:var(--glanz);stroke-width:.8;opacity:.3}.l-huette,.l-holz{fill:var(--holz)}.l-huettehell{fill:var(--steg)}.l-dach{fill:var(--vorn)}.l-steg{fill:var(--steg)}.l-fuge{stroke:var(--holz);stroke-width:1;opacity:.6}.l-tief{fill:var(--vorn)}.l-schilf{fill:none;stroke:var(--vorn);stroke-width:1.500;stroke-linecap:round}' +
    '.sz-land .wolke-schatten{fill:var(--w2)}.sz-land .wolke-licht{fill:var(--w1);opacity:.8}.sz-land .wolke-kante{fill:var(--w3);opacity:.55}' +
    '.l-funkeln path{animation:l-funkeln 7s steps(20) infinite}.l-glitzer ellipse{opacity:0;animation:l-glitzern 9s steps(24) infinite}@keyframes l-funkeln{0%,60%,100%{opacity:.15}80%{opacity:1}}@keyframes l-glitzern{0%,55%,100%{opacity:0}78%{opacity:.75}}' +
    '@media (prefers-reduced-motion:reduce){.l-funkeln path,.l-glitzer ellipse{animation:none;opacity:.4}}';
  // Lichterkette vom Fensterholm über den Bildschirm, brennt mit der Lampe. Bleibt links von der Reiterleiste.
  function kette() {
    let birnen = '', schein = '';
    const birne = (x, y) => {
      birnen += '<path class="kette-birne" d="M' + n(x - 2.6) + ' ' + n(y) + 'h5.2q2.6 7-2.6 10q-5.2-3-2.6-10z"/><path d="M' + n(x - 2) + ' ' + n(y - 4) + 'h4v4h-4z" fill="#28333c"/>';
      schein += '<circle cx="' + n(x) + '" cy="' + n(y + 5) + '" r="17" fill="url(#sz-schein)"/>';
    };
    // Bogen: quadratische Kurve von (657,92) über (800,196) nach (958,141), danach locker über die Oberkante des Bildschirms
    for (let i = 0; i < 9; i++) { const t = (i + .5) / 9, u = 1 - t; birne(u * u * 657 + 2 * u * t * 800 + t * t * 958, u * u * 92 + 2 * u * t * 196 + t * t * 141 + 5); }
    for (let i = 0; i < 6; i++) birne(980 + i * 37, 146 + (i % 2) * 2);
    return '<g class="kette"><path d="M657 92Q800 196 958 141Q985 146 1012 141T1066 141T1120 141T1190 141Q1200 160 1197 186" fill="none" stroke="#28333c" stroke-width="1.6"/><g class="kette-schein">' + schein + '</g>' + birnen + '</g>';
  }
  function blatt(x, y, dreh, l, klasse) {
    return '<path class="' + klasse + '" transform="translate(' + x + ' ' + y + ') rotate(' + dreh + ')" d="M0 0C' + n(l * .3) + ' ' + n(-l * .34) + ' ' + n(l * .8) + ' ' + n(-l * .28) + ' ' + l + ' 0C' + n(l * .8) + ' ' + n(l * .2) + ' ' + n(l * .3) + ' ' + n(l * .22) + ' 0 0Z"/>';
  }
  function schnitt() {   // Spuren eines Videoschnitts auf dem Bildschirm
    let s = '';
    [['#e8a24a', 0], ['#5fa8a0', 1], ['#6f8fb8', 2]].forEach(([f, z]) => { let x = 976; while (x < 1160) { const b = zufall(14, 42); s += '<rect x="' + n(x) + '" y="' + (228 + z * 11) + '" width="' + n(Math.min(b, 1172 - x)) + '" height="7.5" rx="2" fill="' + f + '" opacity="' + n(zufall(.55, .95)) + '"/>'; x += b + 3; } });
    return s;
  }

  const DEFS = '<defs>' +
    '<linearGradient id="sz-tisch" x1="0" y1="296" x2="0" y2="362" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6a4a30"/><stop offset=".3" stop-color="#46311f"/><stop offset="1" stop-color="#12181f"/></linearGradient>' +
    '<radialGradient id="sz-schein"><stop offset="0" stop-color="#ffd08a" stop-opacity=".95"/><stop offset=".25" stop-color="#e8a24a" stop-opacity=".5"/><stop offset=".6" stop-color="#d9803a" stop-opacity=".16"/><stop offset="1" stop-color="#d9803a" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="sz-blau"><stop offset="0" stop-color="#c7d5e1" stop-opacity=".6"/><stop offset="1" stop-color="#a2b9cd" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="sz-bild" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c3e4b"/><stop offset="1" stop-color="#16212a"/></linearGradient>' +
    '<linearGradient id="sz-schirm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4f7d78"/><stop offset=".5" stop-color="#325a58"/><stop offset="1" stop-color="#1d3738"/></linearGradient>' +
    '<linearGradient id="sz-fell" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#343a3f"/><stop offset=".65" stop-color="#4f4b45"/><stop offset="1" stop-color="#866747"/></linearGradient>' +
    '<linearGradient id="sz-stoff" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c3036"/><stop offset=".22" stop-color="#2f4b50"/><stop offset=".4" stop-color="#1b2e35"/><stop offset=".62" stop-color="#2c474c"/><stop offset=".82" stop-color="#17272d"/><stop offset="1" stop-color="#253d43"/></linearGradient>' +
    '<filter id="sz-korn" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".5 .22" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 .95  0 0 0 0 .87  0 0 0 0 .8  .9 0 0 0 -.38"/></filter>' +
    '<filter id="sz-weich" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs>';

  function still() {
    let maserung = '';
    for (let i = 0; i < 26; i++) { const x = zufall(-40, 1500), y = zufall(303, 346), l = zufall(60, 260); maserung += 'M' + n(x) + ' ' + n(y) + 'q' + n(l / 2) + ' ' + n(zufall(-1.6, 1.6)) + ' ' + n(l) + ' 0'; }
    return DEFS +
      landschaft('sz') +
      '<rect class="stimmung" x="0" y="-300" width="1600" height="640"/>' +
      // Fensterrahmen, Bank und Vorhänge
      '<g class="rahmen"><path d="M644 -300h13v600h-13zM1246 -300h13v600h-13z"/><path class="rahmen-licht" d="M657 -300h2v600h-2zM1259 -300h2v600h-2z"/><rect x="0" y="284" width="1600" height="16"/><path class="rahmen-licht" d="M0 284h1600v2H0z"/></g>' +
      '<g class="vorhang"><path d="M-10 -300H54C46 -120 62 60 40 180C34 220 48 262 38 306H-10Z" fill="url(#sz-stoff)"/><path d="M1610 -300H1548C1558 -110 1536 60 1560 176C1568 222 1552 262 1562 306H1610Z" fill="url(#sz-stoff)"/></g>' +
      // Tisch
      '<rect x="0" y="297" width="1600" height="70" fill="url(#sz-tisch)"/><path d="' + maserung + '" fill="none" stroke="#1b252d" stroke-width="1.1" opacity=".38"/><path d="M0 298h1600" stroke="#c08a76" stroke-width="1.6" opacity=".55"/>' +
      // Pflanze
      '<g class="pflanze"><ellipse cx="1500" cy="322" rx="40" ry="6" fill="#161e26" opacity=".5"/>' +
      [[-168, 46], [-140, 58], [-118, 66], [-98, 70], [-76, 66], [-58, 60], [-34, 52], [-12, 42]].map(([d, l], i) => blatt(1500, 276, d, l, i % 2 ? 'blatt hell' : 'blatt')).join('') + blatt(1498, 274, -108, 52, 'blatt') + blatt(1502, 274, -66, 50, 'blatt hell') +
      '<path d="M1472 274h56l-7 44q-21 7-42 0z" fill="#9a5532"/><path d="M1472 274h20l-3 46q-7 0-10-2z" fill="#cf8450" opacity=".75"/><path d="M1468 270h64v9h-64z" fill="#b0653b"/></g>' +
      // Bücherstapel, auf dem die Katze liegt
      '<g class="buecher"><ellipse cx="800" cy="323" rx="112" ry="6" fill="#161e26" opacity=".5"/><path d="M706 306h186v14H706z" fill="#4e6b72"/><path d="M706 306h12v14h-12zM872 306h20v14h-20z" fill="#3b525c"/><path d="M716 293h170v13H716z" fill="#8a4a2c"/><path d="M716 293h170v2.4H716z" fill="#c9804e" opacity=".7"/><path d="M728 296.500h40v5h-40z" fill="#e8c9a2" opacity=".55"/></g>' +
      // Kamera und Notizbuch mit Stift
      '<g class="kamera"><ellipse cx="604" cy="321" rx="48" ry="5.500" fill="#161e26" opacity=".5"/><path d="M640 292q22 6 18 22t-22 8" fill="none" stroke="#6a5a4f" stroke-width="4" stroke-linecap="round"/><path d="M580 270l6-9h28l6 9z" fill="#44515c"/><rect x="560" y="269" width="84" height="50" rx="7" fill="#35414c"/><path d="M560 281h84v24h-84z" fill="#68584d"/><path d="M567 269q-7 0-7 7v5h84v-5q0-7-7-7z" fill="#848d94"/><path d="M644 281h-10v24h10zM637 269q7 0 7 7v36q0 7-7 7h-4v-50z" fill="#e8b488" opacity=".35"/>' +
      '<rect x="568" y="264" width="11" height="5" rx="2" fill="#848d94"/><circle cx="634" cy="266" r="4" fill="#cf9e7e"/><circle cx="600" cy="294" r="22" fill="#28333c"/><circle cx="600" cy="294" r="17" fill="#44515c"/><circle cx="600" cy="294" r="12.500" fill="#1a242d"/><path d="M592 288a10 10 0 0 1 12-3" fill="none" stroke="#c7d5e1" stroke-width="2.400" stroke-linecap="round" opacity=".85"/><circle cx="605" cy="299" r="2.600" fill="#f0a878" opacity=".75"/><rect x="622" y="273" width="13" height="6" rx="1.500" fill="#fbe6cd" opacity=".75"/></g>' +
      '<g class="heft"><path d="M1160 336l58-6 14 14-62 7z" fill="#161e26" opacity=".4"/><path d="M1158 333l58-5 14 13-60 6z" fill="#e8cdb6"/><path d="M1186 330.500l13 14" stroke="#ac988a" stroke-width="1.400"/><path d="M1166 335.500l17-1.500M1170 339l17-1.500M1174 342.500l16-1.500M1194 333l16-1.500M1199 337l12-1" stroke="#867468" stroke-width="1.200" opacity=".7"/><path d="M1201 343l27-15" stroke="#deb69b" stroke-width="3" stroke-linecap="round"/></g>' +
      // Bildschirm, Mac mini, Tastatur
      '<g class="bildschirm"><ellipse cx="1074" cy="320" rx="86" ry="6" fill="#161e26" opacity=".55"/><path d="M1052 280h44l6 34h-56z" fill="#56626c"/><path d="M1030 312h88q4 0 4 4t-4 4h-88q-4 0-4-4t4-4z" fill="#707a83"/><rect x="956" y="140" width="236" height="146" rx="9" fill="#28333c"/><rect x="956" y="140" width="236" height="146" rx="9" fill="none" stroke="#7e878e" stroke-width="1.4" opacity=".7"/>' +
      '<rect x="965" y="149" width="218" height="128" rx="4" fill="#1a242d"/><path d="M965 277L1060 149h42L1008 277z" fill="#a2b9cd" opacity=".07"/>' +
      '<g class="bild-an"><rect x="965" y="149" width="218" height="128" rx="4" fill="url(#sz-bild)"/><rect x="976" y="158" width="122" height="62" rx="3" fill="#d9803a"/><path d="M976 204q30-22 58-8t64-10v31q0 3-3 3H979q-3 0-3-3z" fill="#1f4a50"/><circle cx="1066" cy="178" r="9" fill="#fff0cf"/><path d="M1108 162h62M1108 172h44M1108 182h54M1108 192h36M1108 202h58" stroke="#e8e2d4" stroke-width="3.4" stroke-linecap="round" opacity=".55"/>' + schnitt() + '</g></g>' +
      kette() + '<g class="mini"><rect x="1210" y="300" width="58" height="17" rx="5" fill="#848d94"/><rect x="1210" y="300" width="58" height="5" rx="2.500" fill="#b5bbc0" opacity=".7"/><circle class="mini-licht" cx="1260" cy="311" r="1.8"/></g>' +
      // Kopfhörer auf dem Ständer
      '<g class="hoerer"><ellipse cx="1297" cy="319" rx="26" ry="4.500" fill="#0b1015" opacity=".55"/><path d="M1282 315q15-5 30 0v3q-15 4-30 0z" fill="#3a4650"/><path d="M1297 314v-52" stroke="#4b5963" stroke-width="4"/><path d="M1274 284q-3-32 23-32t23 32" fill="none" stroke="#44525d" stroke-width="8" stroke-linecap="round"/><path d="M1280 262q6-9 17-9t18 10" fill="none" stroke="#b98a55" stroke-width="1.600" stroke-linecap="round" opacity=".8"/><rect x="1264" y="275" width="17" height="31" rx="8" fill="#33404a"/><rect x="1313" y="275" width="17" height="31" rx="8" fill="#33404a"/><path d="M1281 280v20M1313 280v20" stroke="#8a5a34" stroke-width="3.500" stroke-linecap="round"/><path d="M1327 282v17" stroke="#e8b27a" stroke-width="1.300" stroke-linecap="round" opacity=".7"/></g>' +
      '<path class="tastatur" d="M1000 330h142l8 12H992z" fill="#636d76"/><path class="tastatur" d="M1006 333h130M1003 337h138" stroke="#2b3640" stroke-width="2" stroke-dasharray="7 2.500"/>' +
      // Tasse
      '<g class="tasse"><ellipse cx="926" cy="331" rx="26" ry="4.500" fill="#161e26" opacity=".5"/><path d="M943 306q16-1 14 10t-17 9" fill="none" stroke="#d9b7a4" stroke-width="4.500"/><path d="M908 298h36l-3 29q-15 6-30 0z" fill="#e8cdb6"/><path d="M930 298h14l-3 29q-5 2-9 2.500z" fill="#fbe6cd" opacity=".75"/><ellipse cx="926" cy="298" rx="18" ry="4.200" fill="#654d3d"/><path d="M909 311h34" stroke="#deb69b" stroke-width="3" opacity=".85"/></g>' +
      // Lampe
      '<g class="lampe"><g transform="translate(196.6 44.8) scale(.86)"><ellipse cx="1404" cy="326" rx="44" ry="6" fill="#161e26" opacity=".5"/><path d="M1372 318q32-13 64 0v5q-32 8-64 0z" fill="#856b5a"/><path d="M1404 314L1424 214L1356 136" fill="none" stroke="#303b44" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M1402 313L1422 215L1355 138" fill="none" stroke="#c98d72" stroke-width="2" stroke-linejoin="round" opacity=".8"/><circle cx="1424" cy="214" r="6.500" fill="#ac8368"/>' +
      '<path class="birne" d="M1306 174q22 13 48-10z"/><path d="M1340 118q22-6 32 12q6 12-8 28L1300 180q-6-40 40-62z" fill="url(#sz-schirm)"/><path d="M1300 180l64-22" stroke="#ffdca8" stroke-width="2.500" class="birne-rand"/></g></g>' +
      // Katze
      '<g class="katze"><path d="M716 294C706 262 734 238 776 236C826 232 878 246 886 276Q888 290 880 294Z" fill="url(#sz-fell)"/><path d="M776 238C826 234 876 248 885 276" fill="none" stroke="#e9a878" stroke-width="2.200" opacity=".7" class="katze-licht"/><path d="M834 292q-10-30 16-36q26-4 34 20" fill="none" stroke="#2b3640" stroke-width="2" opacity=".5"/><path d="M790 236q-4 12 2 23M809 237q-4 13 3 25M829 241q-3 10 2 18M770 238q-3 9 0 17" fill="none" stroke="#28333c" stroke-width="4.500" stroke-linecap="round" opacity=".5"/>' +
      '<path d="M884 284C868 300 806 300 768 290C760 287 764 279 772 280C806 288 850 288 874 272Z" fill="#65584a"/><path d="M768 290q-7-3 4-10l8 2q-4 6-2 9z" fill="#d9b7a4"/>' +
      '<path d="M716 262L712 232L734 246Q746 242 758 246L778 231L777 262Q776 286 746 286Q718 286 716 262Z" fill="#454440"/><path d="M718 242l3 12 8-7zM772 241l-3 12-8-7z" fill="#a28876"/><path d="M746 286q-14 0-18-9q18-8 36 0q-4 9-18 9z" fill="#c9b6aa"/><path d="M743 270h6l-3 3.500z" fill="#deb69b"/><path d="M746 273.500v3M746 276.500q-4 4-8 1M746 276.500q4 4 8 1" fill="none" stroke="#303b44" stroke-width="1.400" stroke-linecap="round"/>' +
      '<path d="M740 246l1 7M746 245v8M752 246l-1 7" stroke="#2f3a44" stroke-width="2.400" stroke-linecap="round"/><path d="M728 274l-15-2M728 277l-14 3M764 274l15-2M764 277l14 3" stroke="#e8cdb6" stroke-width=".9" opacity=".6"/>' +
      '<g class="auge-zu" fill="none" stroke="#1d262d" stroke-width="2.200" stroke-linecap="round"><path d="M725 264q6 4 12 0M755 264q6 4 12 0"/></g>' +
      '<g class="auge-auf"><ellipse cx="731" cy="263" rx="6.500" ry="6" fill="#f5c777"/><ellipse cx="761" cy="263" rx="6.500" ry="6" fill="#f5c777"/><ellipse cx="731" cy="263" rx="2.400" ry="5" fill="#161e26"/><ellipse cx="761" cy="263" rx="2.400" ry="5" fill="#161e26"/><circle cx="733" cy="260.500" r="1.400" fill="#fff"/><circle cx="763" cy="260.500" r="1.400" fill="#fff"/></g></g>' +
      // Licht zuletzt: legt sich über alles
      '<g class="licht-blau"><ellipse cx="1074" cy="238" rx="230" ry="150" fill="url(#sz-blau)"/><ellipse cx="1074" cy="332" rx="150" ry="16" fill="url(#sz-blau)"/></g>' +
      '<g class="licht-warm"><g transform="translate(196.6 44.8) scale(.86)"><ellipse cx="1330" cy="190" rx="430" ry="270" fill="url(#sz-schein)" opacity=".62"/><path d="M1300 180L1364 158L1432 322H1190Z" fill="#ffd08a" opacity=".2" filter="url(#sz-weich)"/><ellipse cx="1316" cy="324" rx="190" ry="24" fill="url(#sz-schein)" opacity=".85"/><circle cx="1334" cy="170" r="42" fill="url(#sz-schein)"/></g></g>' +
      '<rect class="korn" x="0" y="-300" width="1600" height="667" filter="url(#sz-korn)"/>';
  }
  function bewegt() {
    return glitzern() +
      '<g class="dampf" fill="none" stroke="#fff0dc" stroke-width="4" stroke-linecap="round"><path d="M919 290q-7-10 0-19t-1-20"/><path d="M930 290q7-11 0-21t2-22"/></g>' +
      '<g class="abspiel"><path d="M976 224v36" stroke="#fff4e2" stroke-width="2"/><path d="M972 222h8l-4 5z" fill="#fff4e2"/></g>';
  }

  /* Sonnenhöhe in Grad, grob gerechnet (auf wenige Minuten genau, das reicht für einen Himmel) */
  function sonne(d) {
    const tag = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86400000, r = Math.PI / 180;
    const neigung = -23.44 * Math.cos(r * (360 / 365) * (tag + 10)), b = r * (360 / 365) * (tag - 81);
    const zeitgl = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
    const wahr = d.getUTCHours() * 60 + d.getUTCMinutes() + 10 * 4 + zeitgl;   // 10 Grad Ost
    const winkel = r * (wahr / 4 - 180);
    const hoehe = Math.asin(Math.sin(r * 51) * Math.sin(r * neigung) + Math.cos(r * 51) * Math.cos(r * neigung) * Math.cos(winkel)) / r;
    return { hoehe, vormittag: winkel < 0 };
  }
  function himmel(d) {
    const fest = window.JAnpassen && window.JAnpassen.himmel();
    if (fest) return fest;
    const s = sonne(d);
    return s.hoehe < -9 ? 'nacht' : s.hoehe < -2 ? 'daemmerung' : s.hoehe < 7 ? (s.vormittag ? 'morgen' : 'abend') : 'tag';
  }

  let box = null, streifen = null;
  const breit = matchMedia('(min-width: 1100px)'), mittel = matchMedia('(min-width: 600px)');
  // Hochkant rückt der See über den Bildschirm, sonst wäre er von Katze und Monitor verdeckt
  const ORT = { breit: ['translate(0 0)', 'translate(0 0)'], mittel: ['translate(80 -40)', 'translate(80 0)'], hoch: ['translate(275 -138) scale(1.1)', 'translate(275 -30) scale(1.1)'] };
  const SICHT = { breit: '0 0 1600 360', mittel: '600 0 730 362', hoch: '690 -200 640 562' };
  function ausschnitt() {
    const art = breit.matches ? 'breit' : mittel.matches ? 'mittel' : 'hoch';
    box.querySelectorAll('svg').forEach((s) => s.setAttribute('viewBox', SICHT[art]));
    ORT[art].forEach((t, i) => box.querySelectorAll(i ? '.sz-vorn' : '.sz-weit').forEach((g) => g.setAttribute('transform', t)));
    box.querySelector('.l-mond').setAttribute('transform', 'translate(' + TAL + ' ' + (art === 'hoch' ? 170 : 112) + ')');   // am Handy unter das Datum
  }
  const svg = (klasse, inhalt, sicht) => '<svg class="' + klasse + '"' + (sicht ? ' viewBox="' + sicht + '"' : '') + ' preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">' + inhalt + '</svg>';
  function farben() {
    if (document.getElementById('sz-farben')) return;
    const st = document.createElement('style'); st.id = 'sz-farben'; st.textContent = LAND_CSS; document.head.append(st);
  }
  window.JSzene = {
    init(el) {
      box = el; farben();
      box.insertAdjacentHTML('afterbegin', svg('szene-bild', still()) + svg('szene-leben', bewegt()));
      // Derselbe Blick als schmaler Streifen hinter dem Kopf der anderen Seiten. Steht still.
      streifen = document.getElementById('horizont');
      if (streifen) streifen.innerHTML = svg('sz-still', landschaft('hz'), '0 60 1600 220');
      ausschnitt();
      breit.addEventListener('change', ausschnitt); mittel.addEventListener('change', ausschnitt);
      this.setzen({});
      // Aus dem Bild gescrollt: die kleinen Bewegungen anhalten, das spart Rechenzeit beim Scrollen
      if (window.IntersectionObserver) new IntersectionObserver((es) => box.classList.toggle('sz-weg', !es[es.length - 1].isIntersecting)).observe(box);
    },
    // Nur der Blick nach draußen, ohne Zimmer (Kopf von kanaele/)
    ausblick(el) {
      farben(); const schmal = matchMedia('(max-width: 760px)');
      el.innerHTML = svg('sz-still', landschaft('ab')) + svg('sz-leben', glitzern());
      const passe = () => el.querySelectorAll('svg').forEach((s) => s.setAttribute('viewBox', schmal.matches ? '562 -5 331 340' : '-190 40 1600 280'));
      const zeit = () => { el.dataset.himmel = himmel(new Date()); };
      passe(); schmal.addEventListener('change', passe); zeit(); setInterval(zeit, 60000);
    },
    // z: { arbeitet, wach, ruft } – was fehlt, bleibt
    setzen(z) {
      if (!box) return;
      box.dataset.himmel = himmel(new Date());
      if (streifen) streifen.dataset.himmel = box.dataset.himmel;
      ['arbeitet', 'wach', 'ruft'].forEach((k) => { if (k in z) box.classList.toggle(k, !!z[k]); });
    },
    himmel
  };
  const ausblick = document.getElementById('ausblick');
  if (ausblick) window.JSzene.ausblick(ausblick);
})();
