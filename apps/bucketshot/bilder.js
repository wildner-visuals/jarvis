/* Bildaufbau-Skizzen zu jedem Shot. Selbst gezeichnet, keine fremden Fotos. ShotBild(shot) → { svg, tipp } */
(() => {
  'use strict';
  // Licht in kühlen Tönen (Eisblau, Flieder), passend zum Nachtblau der App
  const N = '#141a44', B = '#26327a', T = '#2b7f86', M = '#5ef2c2', W = '#8f9bff', S = '#d6f4ff', D = '#0a0c1d', L = '#eef1ff';
  const r = (x, y, w, h, f, x2 = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${x2}/>`;
  const c = (x, y, k, f, x2 = '') => `<circle cx="${x}" cy="${y}" r="${k}" fill="${f}" ${x2}/>`;
  const p = (d, f, x2 = '') => `<path d="${d}" fill="${f}" ${x2}/>`;
  const l = (d, f, w = 2, x2 = '') => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x2}/>`;
  const himmel = (a = N, b = B) => r(0, 0, 160, 50, a) + r(0, 44, 160, 56, b);
  // Person: x = Mitte, y = Füße, k = Höhe
  const person = (x, y, k, f = D) => c(x, y - k * .88, k * .12, f) + p(`M${x - k * .17} ${y - k * .42}q0-${k * .3} ${k * .17}-${k * .3}t${k * .17} ${k * .3}z`, f) + l(`M${x - k * .07} ${y - k * .42}L${x - k * .1} ${y}M${x + k * .07} ${y - k * .42}L${x + k * .1} ${y}`, f, k * .11);
  const haeuser = (y, f) => p(`M0 ${y}V${y - 26}h16v-10l9-8 9 8v10h14v-18h20v22h12v-34l8-12 8 12v34h14v-16h22v20h12v-12h16V${y}z`, f);
  const SZENEN = {
    totale: [himmel() + c(122, 26, 9, S) + p('M0 66 38 34l22 20 26-30 44 42h30v34H0z', T) + p('M0 78q44-16 84-4t76-6v32H0z', D) + person(48, 82, 17, M), 'Weitwinkel. Horizont auf eine Drittel-Linie, eine kleine Figur zeigt die Größe.'],
    schwenk: [himmel() + haeuser(76, T) + r(0, 76, 160, 24, D) + l('M28 88h100m-9-6 9 6-9 6', M, 3) + r(22, 30, 46, 40, 'none', `stroke="${M}" stroke-width="2" stroke-dasharray="4 4"`) + r(92, 30, 46, 40, 'none', `stroke="${M}" stroke-width="2"`), 'Langsam und gleichmäßig. Am Anfang und am Ende 2 Sekunden still halten.'],
    ankunft: [r(0, 0, 160, 100, N) + p('M50 100V30q0-18 30-18t30 18v70z', S) + p('M58 100V34q0-14 22-14t22 14v66z', W) + p('M0 100h160L110 84H50z', D) + person(80, 92, 38), 'Aus dem Dunkeln durch die Tür filmen, der Rahmen führt den Blick.'],
    detail: [r(0, 0, 160, 100, N) + [[24, 26, 12], [132, 22, 15], [146, 66, 9], [18, 72, 15], [112, 84, 7]].map(([x, y, k]) => c(x, y, k, W, 'opacity=".35"')).join('') + r(52, 26, 56, 36, L, 'rx="4"') + l('M62 38h36M62 48h24', N, 4) + l('M80 62v38', L, 5), 'Nah ran, offene Blende. Der Hintergrund darf verschwimmen.'],
    bokeh: [r(0, 0, 160, 100, N) + [[26, 30, 14, W], [58, 22, 9, S], [92, 34, 17, W], [130, 24, 12, M], [40, 68, 18, S], [78, 76, 11, M], [116, 70, 20, W], [148, 80, 10, S]].map(([x, y, k, f]) => c(x, y, k, f, 'opacity=".55"')).join('') + l('M0 12q40 16 80 4t80 2', L, 1.5), 'Lichter bewusst unscharf stellen, dann langsam scharf ziehen.'],
    essen: [r(0, 0, 160, 100, '#3a2a3f') + r(0, 70, 160, 30, '#5b3b33') + c(62, 64, 30, L) + c(62, 64, 22, '#e9cfae') + c(55, 60, 6, '#b3482f') + c(68, 68, 7, '#4f8a4a') + p('M160 40q-34-4-52 12l-8 10q-2 8 8 6l14-8q18 12 38 4z', '#e2a987') + l('M50 30q-6-8 0-16M66 28q-6-8 0-16', L, 2, 'opacity=".6"'), 'Licht von der Seite oder hinten, damit man den Dampf sieht. Hand ins Bild.'],
    vonoben: [r(0, 0, 160, 100, '#5b3b33') + c(70, 52, 30, L) + c(70, 52, 21, '#4a2b1c') + c(70, 52, 13, '#c99a6b') + l('M122 22v56', L, 4) + l('M134 22v56', L, 4) + c(134, 24, 5, L) + r(14, 14, 26, 18, M, 'rx="2" transform="rotate(-12 27 23)"'), 'Kamera genau senkrecht. Wenige Dinge, klare Formen, freie Fläche.'],
    ruecken: [himmel(B, W) + c(80, 44, 20, S) + p('M0 70h160v30H0z', D) + person(66, 98, 62) + person(96, 98, 56), 'Von hinten auf Schulterhöhe. Gesichter bleiben unerkannt.'],
    menschen: [r(0, 0, 160, 100, '#3b2c5c') + c(54, 46, 17, '#e2a987') + p('M22 100q0-34 32-34t32 34z', T) + c(106, 50, 16, '#c98e6c') + p('M76 100q0-32 30-32t30 32z', W) + l('M47 50q7 8 14 0M99 54q7 8 14 0', D, 2.4) + c(48, 43, 1.8, D) + c(60, 43, 1.8, D) + c(100, 47, 1.8, D) + c(112, 47, 1.8, D), 'Länger laufen lassen. Die echten Reaktionen kommen oft erst danach.'],
    portraet: [r(0, 0, 160, 100, W) + c(116, 34, 26, S) + c(62, 44, 22, D) + p('M18 100q0-36 44-36t44 36z', D) + l('M78 28q10 12 4 30', L, 2.5), 'Augen auf die obere Drittel-Linie, vor dem Gesicht Platz lassen.'],
    fuesse: [r(0, 0, 160, 58, T) + r(0, 58, 160, 42, '#5a5f86') + l('M0 72h160M0 86h160M40 58 20 100M90 58v42M130 58l18 42', N, 1.5) + p('M44 0h20v60h22q8 0 8 12H44z', D) + p('M104 0h18v44l22 6q6 4 2 10l-42-4z', D), 'Kamera knapp über dem Boden, Schritt auf die Kamera zu oder an ihr vorbei.'],
    gegenlicht: [r(0, 0, 160, 100, '#5546b8') + c(80, 50, 34, W) + c(80, 50, 20, S) + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => l('M80 12v-9', S, 3, `transform="rotate(${a} 80 50)"`)).join('') + p('M0 80q80-12 160 0v20H0z', D) + person(80, 86, 48), 'Sonne hinter die Person. Auf den Himmel belichten, dann wird sie zur Silhouette.'],
    zeitraffer: [himmel(N, '#6a57c9') + l('M20 62Q80-14 140 62', S, 2, 'stroke-dasharray="3 6"') + c(34, 44, 6, S, 'opacity=".4"') + c(80, 24, 8, S, 'opacity=".7"') + c(126, 44, 10, S) + haeuser(80, D) + r(0, 80, 160, 20, D), 'Stativ, alle 2 bis 5 Sekunden ein Bild, mindestens 15 Minuten. Belichtung fest einstellen.'],
    drohne: [r(0, 0, 160, 100, T) + p('M0 0h70q-14 30 6 52t-10 48H0z', '#3f8f62') + p('M70 0q-14 30 6 52t-10 48h12q22-24 10-50T84 0z', S) + [[18, 20], [36, 40], [14, 62], [40, 78], [56, 18]].map(([x, y]) => c(x, y, 7, '#256b48')).join('') + p('M116 44l10-10 10 10v18h-20z', L) + l('M104 78q8-6 16 0t16 0M112 18q8-6 16 0', L, 2, 'opacity=".7"'), 'Senkrecht nach unten oder langsam vorwärts. Erst Erlaubnis und Flugverbote prüfen.'],
    erhoeht: [himmel() + haeuser(70, T) + p('M0 70h160v30H0z', '#202a60') + r(0, 78, 160, 5, L) + [8, 28, 48, 68, 88, 108, 128, 148].map((x) => r(x, 83, 4, 17, L)).join('') + c(120, 18, 7, S), 'Geländer oder Fensterrahmen unten im Bild geben Tiefe.'],
    innen: [r(0, 0, 160, 100, '#3a3168') + r(0, 74, 160, 26, '#241d47') + r(20, 14, 44, 46, S) + l('M42 14v46M20 37h44', '#3a3168', 3) + p('M20 60 8 92h66L64 60z', S, 'opacity=".25"') + r(82, 56, 66, 24, L, 'rx="5"') + r(82, 46, 22, 16, M, 'rx="4"') + l('M86 80v8M144 80v8', D, 4) + l('M128 40V18', W, 2) + p('M118 28h20l-5-12h-10z', W), 'Aus der Ecke filmen, das Fenster als Licht nutzen, Deckenlampe aus.'],
    bewegung: [himmel(B, T) + p('M0 70h160v30H0z', D) + l('M4 34h34M0 48h26M8 62h30', L, 2.5, 'opacity=".6"') + r(50, 34, 92, 38, L, 'rx="10"') + [58, 80, 102].map((x) => r(x, 42, 16, 14, B, 'rx="2"')).join('') + r(124, 42, 18, 14, B, 'rx="2"') + r(50, 62, 92, 4, M) + c(70, 74, 6, '#5a5f86') + c(122, 74, 6, '#5a5f86'), 'Kamera still halten und die Bewegung durchs Bild laufen lassen.'],
    linien: [r(0, 0, 160, 100, N) + p('M0 0 66 40v20L0 100z', T) + p('M160 0 94 40v20l66 40z', T) + p('M0 100 66 60h28l66 40z', '#5a5f86') + r(66, 40, 28, 20, S) + l('M0 0l66 40M160 0 94 40M0 100l66-40M160 100 94 60', M, 1.5) + person(80, 64, 18), 'Genau in die Mitte stellen. Alle Linien sollen auf einen Punkt zulaufen.'],
    spiegel: [himmel(B, N) + `<g>${haeuser(50, W)}</g><g transform="matrix(1 0 0 -1 0 100)" opacity=".45">${haeuser(50, W)}</g>` + r(0, 49, 160, 2, L) + l('M20 66h26M92 74h34M50 86h24', L, 1.5, 'opacity=".5"'), 'Kamera ganz dicht über Wasser, Pfütze oder Glas halten.'],
    wasser: [himmel('#5546b8', T) + c(114, 40, 12, S) + r(0, 48, 160, 52, T) + l('M0 62q10-7 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0M0 78q10-7 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0', L, 2, 'opacity=".7"') + p('M36 54h38l-7 10H44z', D) + p('M54 18v32h22z', L), 'Horizont gerade. Wellen in Zeitlupe, mit 100 oder 120 Bildern.'],
    natur: [himmel('#3f8f62', '#256b48') + p('M96 0h30L70 100H10z', S, 'opacity=".28"') + [[18, 12], [58, 8], [104, 10], [138, 13]].map(([x, w]) => r(x, 0, w, 100, D)).join('') + p('M0 88q80-14 160 0v12H0z', D) + [30, 78, 92, 124].map((x) => l(`M${x} 92q2-12-4-18M${x} 92q0-12 6-16`, M, 2)).join(''), 'Früh oder spät drehen, wenn das Licht schräg durch Äste und Gras fällt.'],
    nacht: [r(0, 0, 160, 100, D) + [[20, 14], [50, 26], [88, 10], [130, 20], [148, 40]].map(([x, y]) => c(x, y, 1.4, L)).join('') + haeuser(84, B) + [[6, 64], [22, 54], [54, 48], [72, 60], [86, 44], [112, 62], [124, 58], [142, 70]].map(([x, y]) => r(x, y, 5, 6, S)).join('') + r(0, 84, 160, 16, N) + l('M0 92h160', W, 2), 'Blaue Stunde statt tiefer Nacht: 20 bis 40 Minuten nach Sonnenuntergang.'],
    tuer: [r(0, 0, 160, 100, D) + p('M56 12h48v88H56z', B) + p('M56 12l34 8v80l-34 0z', T) + c(84, 60, 3, S) + p('M90 100h14V12l-14 8z', S) + p('M90 100h70l-56-22z', S, 'opacity=".25"'), 'Ruhig einrahmen und am Ende 3 Sekunden Stille lassen.'],
  };
  // Erst nach Stichwort im Titel, dann nach Kategorie
  const REGELN = [
    [/drohne/i, 'drohne'], [/schwenk/i, 'schwenk'], [/zeitraffer|timelapse|montage|wetterwechsel/i, 'zeitraffer'], [/abschied.*tür|tür zu|outro|schließen|lichter aus/i, 'tuer'],
    [/von oben/i, 'vonoben'], [/spiegel|pfütze/i, 'spiegel'], [/von hinten/i, 'ruecken'], [/füße|schritt|schuhe|spuren|abdrücke/i, 'fuesse'], [/porträt/i, 'portraet'], [/gegenlicht|silhouette/i, 'gegenlicht'],
    [/bokeh|lichterkette|kerzen am/i, 'bokeh'], [/bei nacht|feuerwerk|lichtshow/i, 'nacht'], [/treppe|symmetr|leitlinien|gassen|\bgang\b/i, 'linien'], [/balkon|aussicht|erhöht/i, 'erhoeht'],
    [/zimmer|bad-|frühstücksraum|gemütlich|vorhang|aufwachen|museum|bar oder/i, 'innen'], [/tee|teller|essen|frühstück|kaffee|becher|dessert|lokal|glas|gläser|koch|snack|ei oder/i, 'essen'],
    [/wellen|wasser|boot|hafen|strand|schwimm|see oder|kajak/i, 'wasser'], [/wald|wiese|blume|gras|wander|natur/i, 'natur'], [/fährt|zug|bus|bahnhof|taxi|fahrrad|karussell|ski|schlitt/i, 'bewegung'],
    [/ankunft|eingang|tor|check-in|begrüß/i, 'ankunft'], [/totale|weite|überblick|panorama|gipfel/i, 'totale'], [/detail|schild|nahaufnahme|karte|hände/i, 'detail'],
  ];
  const JE_KAT = { Ankunft: 'ankunft', Unterkunft: 'innen', 'Essen & Trinken': 'essen', 'Aktivität': 'bewegung', Landschaft: 'totale', Menschen: 'menschen', 'Instagram-Spot': 'linien', Drohne: 'drohne', 'B-Roll': 'detail', 'Intro / Outro': 'tuer' };
  window.ShotBild = (shot) => {
    const treffer = REGELN.find(([re]) => re.test(shot.titel || ''));
    const k = treffer ? treffer[1] : JE_KAT[shot.kat] || 'totale';
    return { art: k, svg: `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SZENEN[k][0]}</svg>`, tipp: SZENEN[k][1] };
  };
  window.ShotBild.alle = SZENEN; // zum Prüfen
})();
