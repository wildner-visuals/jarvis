'use strict';
/* Essen-Tagebuch (0 bis 3 Jahre): Mahlzeiten mit Menge eintragen, Nährstoffe grob schätzen, Hinweise geben.
   Wird nach wachsen.js und vor app.js geladen und nutzt deren Hilfen.
   Nur Schätzungen. Keine Diagnose, kein Ersatz für die Kinderärztin.
   Nährwerte: gerundete Richtwerte pro 100 g (kcal, Eiweiß g, Eisen mg, Calcium mg, Vitamin C mg, Zink mg).
   Zielwerte: D-A-CH-Richtwerte, noch nicht gegen die Originalquelle geprüft (Quellen kommen später dazu).
   Unbekannte Lebensmittel zählen mit 0 und werden ausgewiesen. */
const ESSEN_HINWEIS = 'Schätzung mit Richtwerten, keine genaue Messung und kein Ersatz für die Kinderärztin. Bei Sorge: mit der Kinderärztin sprechen.';
const MAHLZEITEN = ['Frühstück', 'Mittag', 'Zwischendurch', 'Abend'];
const NAEHR = ['kcal', 'Eiweiß', 'Eisen', 'Calcium', 'Vitamin C', 'Zink'];
const BEREICHE = ['0 bis 4 Monate', '4 bis 12 Monate', '1 bis 3 Jahre'];
// Zielwerte pro Tag je Bereich: [Eisen, Calcium, Vitamin C, Zink] (mg bzw. mg). Richtwerte, Quelle noch offen.
const ZIEL = [[0.5, 220, 40, 1.5], [7, 400, 50, 4], [7, 600, 60, 4]];   // je Bereich: [Eisen, Calcium, Vitamin C, Zink]
const ZIEL_KEYS = ['eisen', 'calcium', 'vitc', 'zink'];
const ZIEL_NAMEN = ['Eisen', 'Calcium', 'Vitamin C', 'Zink'];
// Name: [kcal, Eiweiß, Eisen, Calcium, Vitamin C, Zink] je 100 g. Richtwerte.
const LEBENSMITTEL = {
  'Muttermilch (Stillen)': [70, 0, 0, 0, 0, 0],   // Menge unbekannt, wird nicht mit Nährstoffen gerechnet
  'Pre-Milch (Milchnahrung, zubereitet)': [67, 1.4, 0.7, 60, 5, 0.4],
  'Vollmilch (Kuhmilch)': [64, 3.3, 0.04, 120, 1, 0.4],
  'Joghurt natur 3,5 %': [65, 3.5, 0.1, 120, 1, 0.5],
  'Quark 20 %': [100, 11, 0.1, 80, 0, 0.6],
  'Gouda (Käse)': [360, 25, 0.3, 700, 0, 3.5],
  'Haferdrink (angereichert)': [45, 1, 0.3, 120, 0, 0.5],
  'Sojadrink (angereichert)': [40, 3.3, 0.3, 120, 0, 0.2],
  'Tofu (mit Calcium)': [120, 13, 2.7, 350, 0, 1.2],
  'Ei, gekocht': [155, 13, 1.8, 56, 0, 1.3],
  'Haferflocken': [370, 13, 4.7, 52, 0, 3.6],
  'Hirse, gegart': [120, 3.5, 0.9, 5, 0, 0.6],
  'Reis, gegart': [130, 2.5, 0.3, 5, 0, 0.5],
  'Nudeln, gegart': [150, 5, 0.9, 8, 0, 0.6],
  'Vollkornnudeln, gegart': [140, 5, 1.5, 10, 0, 1.0],
  'Kartoffeln, gegart': [70, 2, 0.5, 8, 10, 0.3],
  'Süßkartoffel, gegart': [90, 1.5, 0.6, 30, 2, 0.3],
  'Weizenbrot': [240, 8, 2.5, 40, 0, 1.0],
  'Vollkornbrot': [220, 8, 2.8, 50, 0, 1.4],
  'Haferbrei mit Milch': [90, 3.5, 0.8, 110, 0.5, 0.6],
  'Milchreis': [120, 3, 0.2, 90, 0.5, 0.4],
  'Griesbrei mit Milch': [90, 3, 0.3, 90, 0.5, 0.4],
  'Pfannkuchen': [170, 6, 1.0, 80, 0, 0.8],
  'Linsen, gegart': [116, 9, 3.3, 19, 1.5, 1.3],
  'Erbsen, gegart': [80, 5, 1.4, 25, 11, 1.1],
  'Kidneybohnen, gegart': [110, 8, 2.0, 50, 1, 1.0],
  'Hähnchenbrust, gegart': [165, 31, 0.7, 12, 0, 0.8],
  'Putenbrust, gegart': [140, 29, 0.9, 12, 0, 1.4],
  'Rinderhack, gebraten': [250, 26, 2.5, 10, 0, 4.0],
  'Lachs, gegart': [200, 25, 0.4, 12, 0, 0.5],
  'Brokkoli, gegart': [35, 2.4, 0.7, 40, 40, 0.5],
  'Blumenkohl, gegart': [25, 2, 0.4, 20, 40, 0.3],
  'Spinat, gegart': [25, 3, 2.7, 130, 10, 0.8],
  'Karotte, gegart': [35, 0.8, 0.4, 30, 3, 0.2],
  'Kürbis, gegart': [25, 1, 0.5, 20, 9, 0.3],
  'Zucchini, gegart': [20, 1, 0.4, 20, 10, 0.3],
  'Paprika, rot, roh': [30, 1, 0.4, 7, 150, 0.3],
  'Tomate, roh': [20, 1, 0.3, 10, 15, 0.2],
  'Gurke': [15, 0.7, 0.3, 16, 3, 0.2],
  'Apfel': [52, 0.3, 0.1, 6, 5, 0.04],
  'Apfelmus, ungesüßt': [60, 0.3, 0.2, 5, 3, 0.1],
  'Birne': [57, 0.4, 0.2, 9, 4, 0.1],
  'Banane': [90, 1, 0.3, 5, 9, 0.2],
  'Erdbeere': [32, 0.7, 0.4, 16, 60, 0.1],
  'Kiwi': [60, 1, 0.3, 34, 90, 0.1],
  'Mango': [60, 0.8, 0.2, 11, 36, 0.1],
  'Avocado': [160, 2, 0.6, 12, 10, 0.6],
  'Pfirsich': [40, 0.9, 0.3, 6, 6, 0.2],
  'Butter': [740, 0.6, 0, 20, 0, 0.1],
  'Rapsöl': [884, 0, 0, 0, 0, 0],
  'Honig': [300, 0.3, 0.4, 6, 0, 0.2],
  'Gemüsesuppe': [40, 1.5, 0.5, 15, 8, 0.2],
  'Nudeln mit Tomatensauce': [120, 4, 1.0, 30, 6, 0.5],
  'Nudeln mit Hack-Tomatensauce': [140, 7, 1.5, 25, 6, 1.5],
  'Kartoffelbrei mit Milch und Butter': [100, 2, 0.4, 40, 6, 0.3],
  'Hähnchen mit Gemüse und Reis': [120, 9, 0.6, 15, 8, 0.6],
  'Linsen-Gemüse-Eintopf': [90, 5, 1.8, 25, 8, 0.8],
  'Kürbis-Kartoffel-Brei': [60, 1.5, 0.4, 25, 8, 0.2],
  'Reisbrei mit Apfel': [100, 2, 0.2, 60, 1, 0.3]
};
const LM_NAMEN = Object.keys(LEBENSMITTEL).sort((a, b) => a.localeCompare(b, 'de'));
const LM_KLEIN = new Map(Object.entries(LEBENSMITTEL).map(([n, v]) => [n.toLowerCase(), v]));   // „banane“ zählt wie „Banane“

/* Alter in Monaten und passender Zielbereich (0, 1, 2). 3 = älter als 3 Jahre. Ohne Geburtstag: null. */
function essenBereich() {
  if (!GEBURT) return null;
  const m = lebensMonate(heute());
  if (m < 4) return 0;
  if (m < 12) return 1;
  if (m < 48) return 2;
  return 3;
}

/* Nährwerte eines Eintrags (Summe der Posten). Unbekannte Namen werden gesammelt. */
function essenWerte(posten) {
  const s = { werte: [0, 0, 0, 0, 0, 0], unbekannt: [] };
  posten.forEach(p => {
    const v = LM_KLEIN.get(String(p.name).toLowerCase());
    if (!v) { s.unbekannt.push(p.name); return; }
    const f = p.g / 100;
    v.forEach((x, i) => { s.werte[i] += x * f; });
  });
  return s;
}
const essenTage = (n) => { const out = []; for (let i = 0; i < n; i++) { const d = heute(); d.setDate(d.getDate() - i); out.push(iso(d)); } return out; };
const essenTag = datum => (state.essen || []).filter(e => e.datum === datum).sort((a, b) => (a.zeit || '').localeCompare(b.zeit || ''));

/* Durchschnitt pro Tag über die letzten drei Tage mit Einträgen. Liefert auch die Tage. */
function essenDurchschnitt() {
  const tage = essenTage(3).filter(d => essenTag(d).length);
  if (!tage.length) return null;
  const summe = [0, 0, 0, 0, 0, 0];
  tage.forEach(d => essenTag(d).forEach(e => { const w = essenWerte(e.posten).werte; w.forEach((x, i) => { summe[i] += x; }); }));
  return { tage: tage.length, werte: summe.map(x => x / tage.length) };
}

function essenHinweise(schnitt, bereich) {
  const out = [];
  const warnungen = [];
  const letzte = essenTage(3).flatMap(d => essenTag(d));
  if (letzte.some(e => e.posten.some(p => p.name.toLowerCase() === 'honig')) && bereich !== null && bereich <= 1) warnungen.push('Honig ist erst ab einem Jahr geeignet. Bitte nicht geben.');
  if (letzte.some(e => e.posten.some(p => p.name.toLowerCase() === 'vollmilch (kuhmilch)')) && bereich !== null && bereich <= 1) warnungen.push('Kuhmilch als Getränk ist erst ab einem Jahr gedacht. Als Zutat im Brei ist sie in Ordnung.');
  if (bereich === 0) out.push('Unter vier Monaten ist meist nur Milch Thema. Die Zielwerte sind dann nur eingeschränkt aussagekräftig.');
  if (bereich === 1 || bereich === 0) out.push('Muttermilch wird nicht gerechnet, weil die Menge unbekannt ist. Eisen und Calcium aus Muttermilch fehlen in der Schätzung.');
  if (schnitt && ZIEL[bereich] && bereich !== 0) {   // ab 4 Jahren gibt es keine Richtwerte
    // [Index in werte, Index in ZIEL]: Eisen, Calcium, Vitamin C, Zink
    const nutz = [[2, 0], [3, 1], [4, 2], [5, 3]];
    nutz.forEach(([w, z]) => {
      const ziel = ZIEL[bereich][z];
      const pct = schnitt.werte[w] / ziel;
      const name = ZIEL_NAMEN[z];
      if (pct < 0.5) out.push(name + ' liegt im Schnitt bei ca. ' + Math.round(pct * 100) + ' % des Richtwerts. ' + ESSEN_TIPP[z]);
      else if (pct < 0.8) out.push(name + ' liegt bei ca. ' + Math.round(pct * 100) + ' %. ' + ESSEN_TIPP[z]);
    });
    if (schnitt.werte[2] / ZIEL[bereich][0] >= 0.5 && schnitt.werte[4] / ZIEL[bereich][2] < 0.8) out.push('Tipp: Vitamin-C-Lebensmittel (Paprika, Brokkoli, Kiwi) zum eisenreichen Essen dazugeben, das hilft der Aufnahme.');
  }
  out.push('Vitamin D lässt sich über Essen kaum abdecken. Vitamin-D-Tropfen nach Empfehlung der Kinderärztin.');
  return { warnungen, hinweise: out };
}
const ESSEN_TIPP = [
  'Eisenreich: Haferflocken, Hirse, Linsen, Hähnchen, Rind, Ei, Spinat.',
  'Calcium: Milchprodukte, Tofu mit Calcium, Brokkoli.',
  'Vitamin C: Paprika, Brokkoli, Kiwi, Erdbeere, Kartoffeln.',
  'Zink: Fleisch, Ei, Haferflocken, Hülsenfrüchte.'
];

const essenZahl = x => String(Math.round(x * 10) / 10).replace('.', ',');
function essenSumme(werte) {
  return NAEHR.map((n, i) => '<span class="sub">' + (i === 0 ? 'Energie' : n) + ' ' + (i === 0 ? Math.round(werte[i]) : essenZahl(werte[i])) + (i === 0 ? ' kcal' : ' ' + (i === 1 ? 'g' : 'mg')) + '</span>').join(' ');
}
const eintragZeile = e => {
  const w = essenWerte(e.posten).werte;
  return '<div class="card" data-essen="' + esc(e.id) + '"><div class="cbody"><div class="ct">' + esc(e.zeit || '') + ' · ' + esc(e.mahlzeit) + '</div>' +
    '<div class="cm">' + e.posten.map(p => esc(p.name) + ' ' + essenZahl(Number(p.g)) + ' g').join(', ') + '</div>' +
    '<div class="cm">' + Math.round(w[0]) + ' kcal' + (w[2] ? ' · Eisen ca. ' + essenZahl(w[2]) + ' mg' : '') + '</div></div></div>';
};

function renderEssen() {
  if (!GEBURT) { $('#view').innerHTML = ohneGeburt('den Essens-Bereich mit den passenden Richtwerten nutzen'); $('#fab').hidden = true; $('#zuMehr').onclick = () => go('mehr'); return; }
  const bereich = essenBereich();
  let h = '<div class="panel"><h2>Essen erfassen</h2><p>Was dein Baby gegessen hat, mit ungefähr. Die App schätzt Nährstoffe und gibt Hinweise. ' + esc(ESSEN_HINWEIS) + '</p>' +
    '<button class="btn primary" id="esNeu">Mahlzeit eintragen</button></div>';
  if (bereich === 3) h += '<div class="panel"><p>Die Richtwerte hier sind für 0 bis 3 Jahre. Ab 3 Jahren passt der Bereich nicht mehr.</p></div>';
  else h += '<p class="hint">Richtwerte für ' + esc(BEREICHE[bereich]) + ' (Alter laut Geburtstag unter Mehr).</p>';

  const tage = essenTage(3);
  h += '<h3 class="sek">Letzte drei Tage</h3>';
  tage.forEach(d => {
    const liste = essenTag(d);
    const titel = d === iso(heute()) ? 'Heute' : deDate(d);
    h += '<div class="tagkopf"><b>' + titel + '</b></div>';
    h += liste.length ? liste.map(eintragZeile).join('') : '<p class="hint">Nichts eingetragen.</p>';
  });

  const schnitt = essenDurchschnitt();
  h += '<h3 class="sek">Schätzung im Schnitt</h3>';
  if (!schnitt) h += '<p class="hint">Sobald etwas eingetragen ist, erscheint hier die Schätzung.</p>';
  else {
    h += '<div class="panel"><p>Schnitt aus ' + schnitt.tage + ' ' + (schnitt.tage === 1 ? 'Tag' : 'Tagen') + ' mit Einträgen:</p>';
    h += '<p>' + essenSumme(schnitt.werte) + '</p>';
    if (bereich !== null && bereich !== 3 && bereich !== 0) {
      [[2, 0], [3, 1], [4, 2], [5, 3]].forEach(([w, z]) => {
        const pct = Math.min(100, Math.round(schnitt.werte[w] / ZIEL[bereich][z] * 100));
        h += '<div class="balken"><span>' + ZIEL_NAMEN[z] + '</span><div class="bar"><i style="width:' + pct + '%"></i></div><span>' + pct + ' %</span></div>';
      });
    }
    h += '</div>';
    const { warnungen, hinweise } = essenHinweise(schnitt, bereich);
    if (warnungen.length) h += warnungen.map(t => '<div class="panel warnung"><p>' + esc(t) + '</p></div>').join('');
    h += '<div class="panel"><h2>Hinweise</h2>' + hinweise.map(t => '<p>' + esc(t) + '</p>').join('') + '</div>';
  }
  h += '<p class="hint">' + esc(ESSEN_HINWEIS) + ' Die Nährwerte sind Richtwerte, Quellen werden später nachgetragen.</p>';
  $('#view').innerHTML = h;
  $('#fab').hidden = false;
  $('#esNeu').onclick = () => essenSheet(null);
  document.querySelectorAll('[data-essen]').forEach(c => c.addEventListener('click', () => essenSheet(c.dataset.essen)));
}

function postenZeile(p) {
  return '<div class="zeile posten"><input list="lmListe" class="pn" placeholder="Lebensmittel" value="' + esc(p ? p.name : '') + '">' +
    '<input class="pg" type="text" inputmode="decimal" placeholder="g" style="flex:0 0 80px" value="' + esc(p ? String(p.g).replace('.', ',') : '') + '">' +
    '<button type="button" class="btn small pw" aria-label="Zeile entfernen" style="flex:0 0 44px">×</button></div>';
}
function essenVorschau() {
  const posten = [...document.querySelectorAll('#sheetBody .posten')].map(z => ({ name: z.querySelector('.pn').value.trim(), g: parseFloat(z.querySelector('.pg').value.replace(',', '.')) || 0 })).filter(p => p.name && p.g > 0);
  const w = essenWerte(posten);
  const unbekannt = w.unbekannt.length ? ' Nicht erfasst, zählt mit 0: ' + w.unbekannt.join(', ') + '.' : '';
  $('#esVorschau').textContent = posten.length ? 'Schätzung: ' + Math.round(w.werte[0]) + ' kcal, Eisen ca. ' + essenZahl(w.werte[2]) + ' mg, Calcium ca. ' + Math.round(w.werte[3]) + ' mg.' + unbekannt : 'Noch keine Mengen eingetragen.';
}

function essenSheet(id) {
  const e = id ? (state.essen || []).find(x => x.id === id) : null;
  const jetzt = new Date();
  const zeit = pad(jetzt.getHours()) + ':' + pad(jetzt.getMinutes());
  const h = jetzt.getHours(), passend = h < 10 ? 'Frühstück' : h >= 11 && h < 14 ? 'Mittag' : h >= 17 && h < 21 ? 'Abend' : 'Zwischendurch';
  const mOpt = MAHLZEITEN.map(m => '<option' + ((e ? e.mahlzeit : passend) === m ? ' selected' : '') + '>' + esc(m) + '</option>').join('');
  const startPosten = e ? e.posten : [null, null, null];
  openSheet(
    '<h2>' + (e ? 'Mahlzeit bearbeiten' : 'Mahlzeit eintragen') + '</h2>' +
    '<div class="zeile"><div style="flex:1"><label class="f" for="esDatum">Datum</label><input id="esDatum" type="date" value="' + esc(e ? e.datum : iso(heute())) + '"></div>' +
    '<div style="flex:1"><label class="f" for="esZeit">Uhrzeit</label><input id="esZeit" type="time" value="' + esc(e ? e.zeit : zeit) + '"></div></div>' +
    '<label class="f" for="esMahl">Mahlzeit</label><select id="esMahl">' + mOpt + '</select>' +
    '<label class="f">Was gegessen (Lebensmittel und Menge in Gramm, ungefähr reicht)</label>' +
    '<datalist id="lmListe">' + LM_NAMEN.map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>' +
    '<div id="esPosten">' + startPosten.map(postenZeile).join('') + '</div>' +
    '<button type="button" class="btn" id="esPlus">+ Lebensmittel</button>' +
    '<p class="hint" id="esVorschau"></p>' +
    '<button class="btn primary" id="esOk">Speichern</button>' +
    (e ? '<button class="btn" id="esNochmal">Heute nochmal so gegessen</button><button class="btn danger" id="esWeg">Löschen</button>' : '') +
    '<button class="btn" id="esZu">Abbrechen</button>',
    () => {
      const sb = $('#esPosten');   // nicht an #sheetBody hängen: das bleibt für alle Fenster bestehen
      sb.addEventListener('input', essenVorschau);
      sb.addEventListener('click', ev => {
        const w = ev.target.closest('.pw');
        if (w) { const zeilen = sb.querySelectorAll('.posten'); if (zeilen.length > 1) { w.closest('.posten').remove(); essenVorschau(); } }
      });
      $('#esPlus').onclick = () => { $('#esPosten').insertAdjacentHTML('beforeend', postenZeile(null)); essenVorschau(); };
      essenVorschau();
      $('#esOk').onclick = async () => {
        const ohne = [...document.querySelectorAll('#sheetBody .posten')].find(z => z.querySelector('.pn').value.trim() && !(parseFloat(z.querySelector('.pg').value.replace(',', '.')) > 0));
        if (ohne) { toast('Bei „' + ohne.querySelector('.pn').value.trim() + '“ fehlt die Menge in Gramm.'); ohne.querySelector('.pg').focus(); return; }   // sonst fiele die Zeile still weg
        const posten = [...document.querySelectorAll('#sheetBody .posten')].map(z => ({ name: z.querySelector('.pn').value.trim(), g: parseFloat(z.querySelector('.pg').value.replace(',', '.')) || 0 })).filter(p => p.name && p.g > 0);
        const datum = $('#esDatum').value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) { toast('Bitte ein Datum eingeben.'); return; }
        if (!posten.length) { toast('Bitte mindestens ein Lebensmittel mit Menge eingeben.'); return; }
        const daten = { datum, zeit: $('#esZeit').value || zeit, mahlzeit: $('#esMahl').value, posten };
        if (!state.essen) state.essen = [];
        if (e) Object.assign(e, daten);
        else state.essen.push({ id: uid(), von: nameVon(window.Cloud && Cloud.user()), ...daten });
        save(); await gespeichert('#esOk'); closeSheet(); renderEssen(); toast('Mahlzeit gespeichert');
      };
      if ($('#esNochmal')) $('#esNochmal').onclick = () => {
        const neu = { id: uid(), von: nameVon(window.Cloud && Cloud.user()), datum: iso(heute()), zeit, mahlzeit: passend, posten: e.posten.map(p => ({ ...p })) };
        state.essen.push(neu); save(); closeSheet(); renderEssen();
        toast('Für heute eingetragen', 'Rückgängig', () => { state.essen = state.essen.filter(x => x.id !== neu.id); save(); renderEssen(); });
      };
      if ($('#esWeg')) $('#esWeg').onclick = () => {
        if (!confirm('Diese Mahlzeit löschen?')) return;
        state.essen = state.essen.filter(x => x.id !== id); save(); closeSheet(); renderEssen();
        toast('Mahlzeit gelöscht', 'Rückgängig', () => { state.essen.push(e); save(); renderEssen(); });
      };
      $('#esZu').onclick = closeSheet;
    }
  );
}
