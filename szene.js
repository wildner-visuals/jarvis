/* Die Fensterszene auf „Heute“: eigene Zeichnung, keine fremde Figur und keine Bilddatei.
   Sie zeigt echte Zustände:
     Himmel      Sonnenstand (Mitte Deutschlands, damit der Abend im Winter früher kommt)
     Lampe       und Lichterkette an, solange der Mac antwortet
     Bildschirm  leuchtet, wenn am Mac etwas arbeitet
     Katze       schläft, solange nichts auf dich wartet; sonst sind die Augen offen
   Farben je Tageszeit stehen in style.css (.szene[data-himmel=…]). Bewegt wird nur die obere, leichte Ebene. */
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
  // Waldrand: spitze und runde Kronen dicht an dicht auf einer Hügellinie
  function wald(von, bis, linie, gross, klasse) {
    let d = '';
    for (let x = von; x < bis; x += zufall(gross * .28, gross * .75)) {
      const y = linie(x) + 3, h = zufall(gross * .7, gross * 1.7), b = h * zufall(.2, .32);
      d += zufall(0, 1) > .45
        ? 'M' + n(x - b) + ' ' + n(y) + 'L' + n(x - b * .4) + ' ' + n(y - h * .5) + 'L' + n(x - b * .55) + ' ' + n(y - h * .5) + 'L' + n(x) + ' ' + n(y - h) + 'L' + n(x + b * .55) + ' ' + n(y - h * .5) + 'L' + n(x + b * .4) + ' ' + n(y - h * .5) + 'L' + n(x + b) + ' ' + n(y) + 'Z'
        : 'M' + n(x - b * 1.5) + ' ' + n(y) + 'C' + n(x - b * 2) + ' ' + n(y - h * .75) + ' ' + n(x + b * 2) + ' ' + n(y - h * .75) + ' ' + n(x + b * 1.5) + ' ' + n(y) + 'Z';
    }
    return '<path class="' + klasse + '" d="' + d + '"/>';
  }
  const huegel0 = (x) => 158 - 30 * Math.sin(x / 300 + 2.2) - 13 * Math.sin(x / 119 + .4) - 5 * Math.sin(x / 41);
  const huegel1 = (x) => 196 - 34 * Math.sin(x / 210 + .6) - 16 * Math.sin(x / 83);
  const huegel2 = (x) => 226 - 17 * Math.sin(x / 260 + 2.4) - 9 * Math.sin(x / 97 + 1);
  const huegel3 = (x) => 262 - 9 * Math.sin(x / 190 + 4);
  function huegel(f, klasse) {
    let d = 'M0 330';
    for (let x = 0; x <= 1600; x += 20) d += 'L' + x + ' ' + n(f(x));
    return '<path class="' + klasse + '" d="' + d + 'L1600 330Z"/>';
  }
  // Dorf unten am Hang: Häuser mit Dach, Dachkante im Licht und erleuchteten Fenstern
  function dorf() {
    let s = '', lichter = '';
    for (let x = -10; x < 1610; x += zufall(34, 74)) {
      const b = zufall(34, 62), h = zufall(20, 40), y = 304 - zufall(0, 10), dach = zufall(12, 22), oben = y - h;
      s += '<path class="haus" d="M' + n(x) + ' ' + n(y + 20) + 'V' + n(oben) + 'H' + n(x + b) + 'V' + n(y + 20) + 'Z"/>' +
        '<path class="dach" d="M' + n(x - 5) + ' ' + n(oben + 1) + 'L' + n(x + b * .28) + ' ' + n(oben - dach) + 'H' + n(x + b * .74) + 'L' + n(x + b + 5) + ' ' + n(oben + 1) + 'Z"/>' +
        '<path class="dachkante" d="M' + n(x + b * .28) + ' ' + n(oben - dach) + 'H' + n(x + b * .74) + '"/>';
      if (zufall(0, 1) > .5) s += '<path class="dach" d="M' + n(x + b * .6) + ' ' + n(oben - dach - 7) + 'h6v12h-6z"/>';
      for (let i = 0; i < 3; i++) if (zufall(0, 1) > .42) lichter += '<rect x="' + n(x + 6 + i * (b - 12) / 3) + '" y="' + n(oben + 6 + zufall(0, 4)) + '" width="' + n(zufall(4, 7)) + '" height="6.5" rx=".8" opacity="' + n(zufall(.55, 1)) + '"/>';
    }
    // Kirche mit beleuchteter Uhr und Rauch aus drei Schornsteinen
    s += '<path class="haus" d="M1150 312V262h22v50zM1172 312v-26h44v26z"/><path class="dach" d="M1147 263l14-40 14 40zM1168 287l8-15h36l8 15z"/><path class="dachkante" d="M1161 223l14 40M1176 272h36"/>';
    lichter += '<circle cx="1161" cy="273" r="4.6"/><path d="M1180 306v-9q3-4 6 0v9zM1192 306v-9q3-4 6 0v9zM1204 306v-9q3-4 6 0v9z"/>';
    return s + '<g class="lichter">' + lichter + '</g>';
  }
  const RAUCH = '<g class="rauch" filter="url(#sz-dunstig)"><path d="M696 262q-9-16 2-30t-3-34M322 262q8-14-2-28t4-30M1236 258q-8-16 3-30t-2-36" fill="none" stroke-width="7" stroke-linecap="round"/></g>';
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
    '<linearGradient id="sz-himmel" x1="0" y1="-160" x2="0" y2="262" gradientUnits="userSpaceOnUse"><stop class="h1" offset="0"/><stop class="h1" offset=".3"/><stop class="h2" offset=".7"/><stop class="h3" offset="1"/></linearGradient>' +
    '<linearGradient id="sz-dunst" x1="0" y1="150" x2="0" y2="300" gradientUnits="userSpaceOnUse"><stop class="h3" offset="0" stop-opacity="0"/><stop class="h3" offset="1" stop-opacity=".5"/></linearGradient>' +
    '<linearGradient id="sz-dunst0" x1="0" y1="120" x2="0" y2="240" gradientUnits="userSpaceOnUse"><stop class="h3" offset="0" stop-opacity="0"/><stop class="h3" offset="1" stop-opacity=".7"/></linearGradient>' +
    '<linearGradient id="sz-tisch" x1="0" y1="296" x2="0" y2="362" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6a4a30"/><stop offset=".3" stop-color="#46311f"/><stop offset="1" stop-color="#12181f"/></linearGradient>' +
    '<radialGradient id="sz-schein"><stop offset="0" stop-color="#ffd08a" stop-opacity=".95"/><stop offset=".25" stop-color="#e8a24a" stop-opacity=".5"/><stop offset=".6" stop-color="#d9803a" stop-opacity=".16"/><stop offset="1" stop-color="#d9803a" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="sz-mond"><stop offset="0" stop-color="#fff2d8" stop-opacity=".5"/><stop offset="1" stop-color="#fff2d8" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="sz-blau"><stop offset="0" stop-color="#c7d5e1" stop-opacity=".6"/><stop offset="1" stop-color="#a2b9cd" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="sz-bild" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c3e4b"/><stop offset="1" stop-color="#16212a"/></linearGradient>' +
    '<linearGradient id="sz-schirm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4f7d78"/><stop offset=".5" stop-color="#325a58"/><stop offset="1" stop-color="#1d3738"/></linearGradient>' +
    '<linearGradient id="sz-fell" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#343a3f"/><stop offset=".65" stop-color="#4f4b45"/><stop offset="1" stop-color="#866747"/></linearGradient>' +
    '<linearGradient id="sz-stoff" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c3036"/><stop offset=".22" stop-color="#2f4b50"/><stop offset=".4" stop-color="#1b2e35"/><stop offset=".62" stop-color="#2c474c"/><stop offset=".82" stop-color="#17272d"/><stop offset="1" stop-color="#253d43"/></linearGradient>' +
    '<filter id="sz-malen" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="9"/></filter>' +
    '<filter id="sz-rand" x="-2%" y="-5%" width="104%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="9" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="3"/></filter>' +
    '<filter id="sz-korn" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".5 .22" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 .95  0 0 0 0 .87  0 0 0 0 .8  .9 0 0 0 -.38"/></filter>' +
    '<filter id="sz-dunstig" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="3.2"/></filter>' +
    '<filter id="sz-weich" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs>';

  function still() {
    let maserung = '';
    for (let i = 0; i < 26; i++) { const x = zufall(-40, 1500), y = zufall(303, 346), l = zufall(60, 260); maserung += 'M' + n(x) + ' ' + n(y) + 'q' + n(l / 2) + ' ' + n(zufall(-1.6, 1.6)) + ' ' + n(l) + ' 0'; }
    return DEFS +
      '<rect x="0" y="-300" width="1600" height="640" fill="url(#sz-himmel)"/>' +
      '<g class="sterne" fill="#fff4e2">' + sterne() + '</g>' +
      '<g class="mond"><circle cx="0" cy="0" r="74" fill="url(#sz-mond)"/><circle cx="0" cy="0" r="20" fill="#fdeed2"/><circle cx="-6" cy="-4" r="4.5" fill="#e6cfb4" opacity=".6"/><circle cx="6" cy="6" r="3" fill="#e6cfb4" opacity=".55"/><circle cx="5" cy="-8" r="2" fill="#e6cfb4" opacity=".5"/></g>' +
      '<g class="sonne"><circle r="120" fill="url(#sz-schein)"/><circle r="22" fill="#fff0cf"/></g>' +
      '<g class="wolken">' + wolke(520, 150, 330, 62) + wolke(1010, 96, 420, 84) + wolke(60, 186, 300, 40) + wolke(860, 178, 190, 26) + wolke(1290, 176, 300, 44) + wolke(760, -20, 260, 46) + '</g>' +
      '<g filter="url(#sz-rand)">' + huegel(huegel0, 'berg0') + '<rect x="0" y="110" width="1600" height="150" fill="url(#sz-dunst0)"/>' + huegel(huegel1, 'berg1') + wald(0, 1600, huegel1, 9, 'berg1') + '<rect x="0" y="150" width="1600" height="160" fill="url(#sz-dunst)"/>' +
      huegel(huegel2, 'berg2') + wald(0, 1600, huegel2, 17, 'berg2') + huegel(huegel3, 'berg3') + wald(0, 1600, huegel3, 24, 'berg3') + dorf() + '</g>' + RAUCH +
      // Strommast mit durchhängenden Leitungen
      '<g class="mast"><path d="M588 318V126M566 142h44M571 156h34"/><path class="draht" d="M-10 176Q300 214 566 140Q900 226 1290 156T1620 176M-10 190Q300 230 571 155Q900 240 1290 170T1620 190"/><path d="M1290 318V146M1272 158h36"/></g>' +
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
    let funkeln = '';
    [[92, 44], [418, 26], [700, 40], [905, 18], [1190, 30], [1465, 62], [800, -96], [1010, -120], [1150, -76]].forEach(([x, y], i) => { funkeln += '<path style="animation-delay:-' + (i * 1.7).toFixed(1) + 's" d="M' + x + ' ' + (y - 5) + 'q.8 4.200 5 5q-4.200.8-5 5q-.8-4.200-5-5q4.200-.8 5-5z"/>'; });
    return '<g class="funkeln" fill="#fff4e2">' + funkeln + '</g>' +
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
    const s = sonne(d);
    return s.hoehe < -9 ? 'nacht' : s.hoehe < -2 ? 'daemmerung' : s.hoehe < 7 ? (s.vormittag ? 'morgen' : 'abend') : 'tag';
  }

  let box = null;
  const breit = matchMedia('(min-width: 1100px)');
  function ausschnitt() { box.querySelectorAll('svg').forEach((s) => s.setAttribute('viewBox', breit.matches ? '0 0 1600 360' : '690 -200 640 562')); }
  // Derselbe Himmel als schmaler Streifen hinter dem Kopf der anderen Seiten. Steht still.
  function horizont() {
    return '<defs><linearGradient id="hz-himmel" x1="0" y1="0" x2="0" y2="1"><stop class="h1" offset="0"/><stop class="h2" offset=".55"/><stop class="h3" offset="1"/></linearGradient></defs><rect x="0" y="40" width="1600" height="290" fill="url(#hz-himmel)"/><g class="sterne" fill="#fff4e2" transform="translate(0 60)">' + sterne() + '</g>' +
      huegel(huegel0, 'berg0') + huegel(huegel1, 'berg1') + wald(0, 1600, huegel1, 9, 'berg1') + huegel(huegel2, 'berg2') + wald(0, 1600, huegel2, 17, 'berg2');
  }
  let streifen = null;
  window.JSzene = {
    init(el) {
      box = el;
      const svg = (klasse, inhalt) => '<svg class="' + klasse + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">' + inhalt + '</svg>';
      box.insertAdjacentHTML('afterbegin', svg('szene-bild', still()) + svg('szene-leben', bewegt()));
      streifen = document.getElementById('horizont');
      if (streifen) streifen.innerHTML = '<svg viewBox="0 60 1600 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">' + horizont() + '</svg>';
      ausschnitt();
      breit.addEventListener('change', ausschnitt);
      this.setzen({});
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
})();
