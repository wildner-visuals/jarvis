/* Alle Gesten als Drehbuch. Ansicht: du von hinten, die Drohne vor dir.
   Haende: [x, y, Form]  Form: rest | palm | fist | flat
   Drohne: D = [x, y, Groesse]   led: aus | blau | blink | gruen
   Stand der Angaben: 31.12.2026 (DJI-Handbuch S. 31-34, DJI-FAQ). */
(() => {
  'use strict';
  const RL = [137, 390, 'rest'], RR = [223, 390, 'rest'];
  const HOCH = [266, 250, 'palm'];          // eine Hand oben, bereit
  const BL = [128, 256, 'palm'], BR = [232, 256, 'palm'];  // beide Haende
  const D0 = [180, 122, 1];
  const k = (t, o) => Object.assign({ t, L: RL, R: RR, D: D0, led: 'aus' }, o);

  window.GESTEN = [
    {
      id: 'start', mini: [[318, 292, 318, 234]], name: 'Start von der Hand', kurz: 'Start', taste: true,
      steps: [
        [0, 'Modus an der Drohne wählen. Halte sie von unten, die Kamera zu dir.'],
        [2.2, 'Streck den Arm aus und halt die Start-Taste gedrückt.'],
        [4.4, 'Nach Ansage und Countdown hebt sie ab. Nochmal drücken bricht ab.']
      ],
      dur: 7.6,
      keys: [
        k(0, { R: [252, 342, 'flat'], D: [254, 318, .8], front: 1 }),
        k(2.2, { R: [282, 280, 'flat'], D: [285, 254, .85], front: 1 }),
        k(3.2, { R: [282, 280, 'flat'], D: [285, 254, .85], front: 1, led: 'gruen', taste: 1 }),
        k(4.6, { R: [282, 280, 'flat'], D: [285, 254, .85], front: 1, led: 'gruen' }),
        k(6.4, { R: [282, 280, 'flat'], D: [190, 130, 1], led: 'gruen' }),
        k(7.6, { D: [180, 122, 1], led: 'gruen' })
      ]
    },
    {
      id: 'hoch', mini: [[298, 300, 298, 224]], name: 'Hoch und runter', kurz: 'Hoch / runter',
      steps: [
        [0, 'Heb eine offene Hand zur Kamera, bis die Leuchte blau ist.'],
        [2, 'Hand nach oben: Die Drohne steigt.'],
        [4.4, 'Hand nach unten: Die Drohne sinkt.']
      ],
      dur: 7.6,
      arrows: [[2, 4, 304, 268, 304, 196], [4.4, 6.6, 304, 208, 304, 298]],
      keys: [
        k(0, {}),
        k(1.1, { R: HOCH }),
        k(1.5, { R: HOCH, led: 'blau' }),
        k(2.2, { R: HOCH, led: 'blau' }),
        k(3.4, { R: [262, 208, 'palm'], led: 'blau', D: [180, 90, .95] }),
        k(4.6, { R: [262, 208, 'palm'], led: 'blau', D: [180, 90, .95] }),
        k(6, { R: [268, 312, 'palm'], led: 'blau', D: [180, 180, 1.05] }),
        k(7, { R: [268, 312, 'palm'], led: 'blau', D: [180, 180, 1.05] }),
        k(7.6, { R: HOCH, led: 'blau' })
      ]
    },
    {
      id: 'seite', mini: [[210, 204, 312, 204]], name: 'Links und rechts', kurz: 'Links / rechts',
      steps: [
        [0, 'Heb eine offene Hand zur Kamera, bis die Leuchte blau ist.'],
        [2, 'Hand nach links: Die Drohne fliegt nach links.'],
        [4.4, 'Hand nach rechts: Die Drohne fliegt nach rechts.']
      ],
      dur: 7.6,
      arrows: [[2, 4, 282, 196, 222, 196], [4.4, 6.6, 250, 196, 326, 196]],
      keys: [
        k(0, {}),
        k(1.1, { R: HOCH }),
        k(1.5, { R: HOCH, led: 'blau' }),
        k(2.2, { R: HOCH, led: 'blau' }),
        k(3.4, { R: [230, 224, 'palm'], led: 'blau', D: [92, 122, 1] }),
        k(4.6, { R: [230, 224, 'palm'], led: 'blau', D: [92, 122, 1] }),
        k(6, { R: [304, 256, 'palm'], led: 'blau', D: [268, 122, 1] }),
        k(7, { R: [304, 256, 'palm'], led: 'blau', D: [268, 122, 1] }),
        k(7.6, { R: HOCH, led: 'blau' })
      ]
    },
    {
      id: 'naeher', mini: [[78, 214, 140, 214], [282, 214, 220, 214]], name: 'Näher zu dir', kurz: 'Näher',
      steps: [
        [0, 'Zeig der Drohne beide offenen Hände, weit auseinander.'],
        [1.8, 'Die Leuchte blinkt zweimal blau.'],
        [3.2, 'Führ die Hände zusammen und halt still: Sie kommt näher.']
      ],
      dur: 6.8,
      arrows: [[3.2, 5.2, 70, 204, 126, 204], [3.2, 5.2, 290, 204, 234, 204]],
      keys: [
        k(0, { D: [180, 130, .7] }),
        k(1.2, { L: [92, 258, 'palm'], R: [268, 258, 'palm'], D: [180, 130, .7] }),
        k(1.8, { L: [92, 258, 'palm'], R: [268, 258, 'palm'], D: [180, 130, .7], led: 'blink' }),
        k(3.2, { L: [92, 258, 'palm'], R: [268, 258, 'palm'], D: [180, 130, .7], led: 'blau' }),
        k(4.6, { L: [155, 214, 'palm'], R: [205, 214, 'palm'], D: [180, 122, 1.4], led: 'blau' }),
        k(6.2, { L: [155, 214, 'palm'], R: [205, 214, 'palm'], D: [180, 122, 1.4], led: 'blau' }),
        k(6.8, { D: [180, 130, .7] })
      ]
    },
    {
      id: 'weg', mini: [[140, 214, 78, 214], [220, 214, 282, 214]], name: 'Weiter weg', kurz: 'Weiter weg',
      steps: [
        [0, 'Zeig der Drohne beide offenen Hände, dicht zusammen.'],
        [1.8, 'Die Leuchte blinkt zweimal blau.'],
        [3.2, 'Zieh die Hände auseinander und halt still: Sie fliegt zurück.']
      ],
      dur: 6.8,
      arrows: [[3.2, 5.2, 126, 204, 68, 204], [3.2, 5.2, 234, 204, 292, 204]],
      keys: [
        k(0, { D: [180, 122, 1.3] }),
        k(1.2, { L: [155, 214, 'palm'], R: [205, 214, 'palm'], D: [180, 122, 1.3] }),
        k(1.8, { L: [155, 214, 'palm'], R: [205, 214, 'palm'], D: [180, 122, 1.3], led: 'blink' }),
        k(3.2, { L: [155, 214, 'palm'], R: [205, 214, 'palm'], D: [180, 122, 1.3], led: 'blau' }),
        k(4.6, { L: [88, 260, 'palm'], R: [272, 260, 'palm'], D: [180, 136, .6], led: 'blau' }),
        k(6.2, { L: [88, 260, 'palm'], R: [272, 260, 'palm'], D: [180, 136, .6], led: 'blau' }),
        k(6.8, { D: [180, 122, 1.3] })
      ]
    },
    {
      id: 'stopp', name: 'Steuerung beenden', kurz: 'Aufhören',
      steps: [
        [0, 'Du steuerst gerade, die Leuchte ist blau.'],
        [1.6, 'Mach eine Faust oder nimm den Arm runter.'],
        [3.6, 'Leuchte aus: Sie schwebt und folgt dir dann wieder.']
      ],
      dur: 6,
      arrows: [[2.6, 3.8, 298, 262, 282, 344]],
      keys: [
        k(0, { R: HOCH, led: 'blau' }),
        k(1.6, { R: HOCH, led: 'blau' }),
        k(2.3, { R: [266, 250, 'fist'], led: 'blau' }),
        k(2.7, { R: [266, 250, 'fist'] }),
        k(3.8, {}),
        k(5.2, {}),
        k(6, { R: HOCH, led: 'blau' })
      ]
    },
    {
      id: 'zurueck', name: 'Zurückrufen', kurz: 'Zurückrufen',
      steps: [
        [0, 'Sie ist weit weg (höchstens 10 m). Schau zu ihr.'],
        [1.8, 'Streck EINEN Arm ganz zur Seite, nie beide.'],
        [3.4, 'Sie fliegt näher zu dir.']
      ],
      dur: 6.8,
      arrows: [[1.6, 3, 262, 346, 312, 292]],
      keys: [
        k(0, { D: [180, 176, .38] }),
        k(1.8, { D: [180, 176, .38] }),
        k(2.8, { R: [303, 290, 'palm'], D: [180, 176, .38] }),
        k(3.4, { R: [303, 290, 'palm'], D: [180, 176, .38] }),
        k(5.4, { R: [303, 290, 'palm'], D: [180, 126, 1.1] }),
        k(6.2, { R: [303, 290, 'palm'], D: [180, 126, 1.1] }),
        k(6.8, { D: [180, 176, .38] })
      ]
    },
    {
      id: 'landen', mini: [[318, 234, 318, 292]], name: 'Auf der Hand landen', kurz: 'Landen',
      steps: [
        [0, 'Die Drohne schwebt 2 bis 5 m vor dir.'],
        [1.6, 'Halt eine flache Hand ruhig hin, etwas tiefer als sie fliegt.'],
        [3.4, 'Sie kommt und landet. Nicht danach greifen.']
      ],
      dur: 7.6,
      arrows: [],
      keys: [
        k(0, { D: [180, 130, .8], led: 'gruen' }),
        k(1.6, { D: [180, 130, .8], led: 'gruen' }),
        k(2.8, { R: [282, 294, 'flat'], D: [180, 130, .8], led: 'gruen' }),
        k(3.6, { R: [282, 294, 'flat'], D: [180, 130, .8], led: 'gruen' }),
        k(5.6, { R: [282, 294, 'flat'], D: [285, 272, .85], led: 'gruen', front: 1 }),
        k(6.2, { R: [282, 294, 'flat'], D: [285, 274, .85], front: 1 }),
        k(7, { R: [282, 294, 'flat'], D: [285, 274, .85], front: 1 }),
        k(7.6, { D: [180, 130, .8], led: 'gruen' })
      ]
    },
    {
      id: 'wechsel', name: 'Andere Person folgen', kurz: 'Person wechseln', zwei: true,
      steps: [
        [0, 'Du steuerst gerade. Die neue Person steht dicht neben dir.'],
        [1.8, 'Du beendest die Steuerung (Faust) und stehst still.'],
        [3.6, 'Die neue Person zeigt eine offene Hand, länger als 2 Sekunden.'],
        [6.2, 'Leuchte dauerhaft blau: Sie folgt jetzt der neuen Person.']
      ],
      dur: 9,
      keys: [
        k(0, { R: HOCH, led: 'blau', D: [120, 120, .9], R2: RR }),
        k(1.8, { R: HOCH, led: 'blau', D: [120, 120, .9], R2: RR }),
        k(2.4, { R: [266, 250, 'fist'], led: 'blau', D: [120, 120, .9], R2: RR }),
        k(2.8, { R: [266, 250, 'fist'], D: [120, 120, .9], R2: RR }),
        k(3.6, { D: [120, 120, .9], R2: RR }),
        k(4.4, { D: [120, 120, .9], R2: HOCH }),
        k(6.4, { D: [120, 120, .9], R2: HOCH, led: 'blau' }),
        k(7.8, { D: [240, 120, .9], R2: HOCH, led: 'blau' }),
        k(9, { D: [240, 120, .9], R2: HOCH, led: 'blau' })
      ]
    }
  ];
})();
