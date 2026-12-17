'use strict';
/* Mengen: Zutatenzeilen lesen, umrechnen und zusammenzählen. Reine Rechenfunktionen ohne Oberfläche. */
const BRUCH = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const ZAHL = '(?:\\d+\\s*[¼½¾⅓⅔⅛]|[¼½¾⅓⅔⅛]|\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d{1,3}(?:\\.\\d{3})+|\\d+(?:[.,]\\d+)?)';
const MENGE_RE = new RegExp('^(\\s*(?:[-•*–]\\s+)?(?:(?:ca\\.|etwa|circa|je|rund)\\s*)?)(' + ZAHL + ')(?:(\\s*(?:-|–|bis)\\s*)(' + ZAHL + '))?(\\s*)(?!\\s*[\\d/%.,:]|\\.\\s|er\\b)(.*)$', 'i');
const EINHEITEN = { g: 'g', gramm: 'g', kg: 'kg', ml: 'ml', cl: 'cl', l: 'l', liter: 'l', el: 'EL', 'esslöffel': 'EL', tl: 'TL', 'teelöffel': 'TL', prise: 'Prise', prisen: 'Prise', 'päckchen': 'Päckchen', pck: 'Päckchen', 'pck.': 'Päckchen', pkg: 'Packung', 'packung': 'Packung', 'packungen': 'Packung', dose: 'Dose', dosen: 'Dose', bund: 'Bund', handvoll: 'Handvoll', becher: 'Becher', glas: 'Glas', 'gläser': 'Glas', tasse: 'Tasse', tassen: 'Tasse', stange: 'Stange', stangen: 'Stange', scheibe: 'Scheibe', scheiben: 'Scheibe', 'stück': 'Stück', rolle: 'Rolle', rollen: 'Rolle', kugel: 'Kugel', kugeln: 'Kugel', beutel: 'Beutel', tropfen: 'Tropfen', spritzer: 'Spritzer', zweig: 'Zweig', zweige: 'Zweig', stiel: 'Stiel', stiele: 'Stiel', 'würfel': 'Würfel', blatt: 'Blatt', 'blätter': 'Blatt', tafel: 'Tafel', tafeln: 'Tafel', zehe: 'Zehe', zehen: 'Zehe', msp: 'Msp.', 'msp.': 'Msp.', 'flasche': 'Flasche', 'flaschen': 'Flasche' };
const EINZAHL = { Prisen: 'Prise', Dosen: 'Dose', Packungen: 'Packung', 'Gläser': 'Glas', Tassen: 'Tasse', Stangen: 'Stange', Scheiben: 'Scheibe', Rollen: 'Rolle', Kugeln: 'Kugel', Zweige: 'Zweig', Stiele: 'Stiel', 'Blätter': 'Blatt', Tafeln: 'Tafel', Zehen: 'Zehe', Flaschen: 'Flasche',
  Eier: 'Ei', Eigelbe: 'Eigelb', Zwiebeln: 'Zwiebel', 'Frühlingszwiebeln': 'Frühlingszwiebel', Knoblauchzehen: 'Knoblauchzehe', Karotten: 'Karotte', 'Möhren': 'Möhre', Zitronen: 'Zitrone', Limetten: 'Limette', Orangen: 'Orange', Bananen: 'Banane', 'Äpfel': 'Apfel', Birnen: 'Birne', Tomaten: 'Tomate', Kartoffeln: 'Kartoffel', 'Süßkartoffeln': 'Süßkartoffel', Auberginen: 'Aubergine', Gurken: 'Gurke', Salatgurken: 'Salatgurke', Schalotten: 'Schalotte', Zimtstangen: 'Zimtstange', 'Lorbeerblätter': 'Lorbeerblatt', Vanilleschoten: 'Vanilleschote', Nelken: 'Nelke', Avocados: 'Avocado', Kiwis: 'Kiwi', Mangos: 'Mango', Chilischoten: 'Chilischote', Pfefferkörner: 'Pfefferkorn', 'Hähnchenbrustfilets': 'Hähnchenbrustfilet', Lachsfilets: 'Lachsfilet', Fischfilets: 'Fischfilet' };
const MEHRZAHL = Object.fromEntries(Object.entries(EINZAHL).map(([m, e]) => [e, m]));

function zahlLesen(s) {
  s = s.trim();
  let m = s.match(/^(\d+)?\s*([¼½¾⅓⅔⅛])$/); if (m) return Number(m[1] || 0) + BRUCH[m[2]];
  m = s.match(/^(\d+)\s+(\d)\/(\d)$/); if (m) return Number(m[1]) + m[2] / m[3];
  m = s.match(/^(\d+)\/(\d+)$/); if (m) return Number(m[2]) ? m[1] / m[2] : NaN;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  return Number(s.replace(',', '.'));
}
/* „2 EL Öl, zum Braten“ → { vor, von, bis, trenn, einheit, wort, rest } oder null ohne Menge */
function mengeLesen(zeile) {
  const m = String(zeile).match(MENGE_RE); if (!m) return null;
  const von = zahlLesen(m[2]), bis = m[4] ? zahlLesen(m[4]) : null;
  if (!isFinite(von) || (bis !== null && !isFinite(bis))) return null;
  const w = m[6].match(/^(\S+)(.*)$/) || ['', '', ''], einheit = EINHEITEN[w[1].toLowerCase()] || '';
  return { vor: m[1].replace(/^\s*[-•*–]\s+/, ''), von, bis, trenn: m[3] || '', einheit, wort: einheit ? w[1] : '', rest: einheit ? w[2].trim() : m[6].trim(), luecke: m[5] };
}
/* So runden, wie man in der Küche misst: Gramm glatt, Löffel und Stück in Vierteln */
function rundeMenge(x, einheit) {
  if (einheit === 'g' || einheit === 'ml') return x >= 100 ? Math.round(x / 5) * 5 : x >= 10 ? Math.round(x) : Math.max(0.5, Math.round(x * 2) / 2);
  if (einheit === 'kg' || einheit === 'l' || einheit === 'cl') return Math.max(0.01, Math.round(x * 100) / 100);
  if (['Prise', 'Tropfen', 'Spritzer', 'Msp.', 'Handvoll'].includes(einheit)) return Math.max(1, Math.round(x));
  return x >= 10 ? Math.round(x) : Math.max(0.25, Math.round(x * 4) / 4);
}
function zahlText(x, einheit) {
  if (!['g', 'ml', 'kg', 'l', 'cl'].includes(einheit)) {
    const ganz = Math.floor(x + 1e-9), b = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[Math.round((x - ganz) * 100) / 100];
    if (b) return (ganz || '') + b;
  }
  return x.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}
const formWort = (w, n) => n > 1 ? (has(MEHRZAHL, w) ? MEHRZAHL[w] : w) : (has(EINZAHL, w) ? EINZAHL[w] : w);
function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
/* „Zwiebel“ passt sich der Zahl an, auch als erstes Wort vor einem Komma */
function formRest(rest, n) {
  let fertig = false;   // bei „große Zwiebeln“ zählt das Hauptwort, nicht das erste Wort
  return rest.replace(/^[^,(]+/, t => t.replace(/[^\s]+/g, w => { if (fertig || !(has(EINZAHL, w) || has(MEHRZAHL, w))) return w; fertig = true; return formWort(w, n); }));
}

/* Eine Zeile mal f. Ergebnis: { menge, text }, menge leer, wenn die Zeile keine Menge hat */
function zeileRechnen(zeile, f) {
  const m = mengeLesen(zeile);
  if (!m) return { menge: '', text: String(zeile) };
  if (f === 1) { const i = String(zeile).length - (m.rest.length); return m.rest ? { menge: String(zeile).slice(0, i).trim().replace(/^[-•*–]\s+/, '').replace(/(^|\d\s)(1\/2|1\/4|3\/4)(?!\d)/, (x, v, b) => v.trim() + { '1/2': '½', '1/4': '¼', '3/4': '¾' }[b]), text: m.rest } : { menge: '', text: String(zeile) }; }
  const a = rundeMenge(m.von * f, m.einheit), b = m.bis === null ? null : rundeMenge(m.bis * f, m.einheit), n = b || a;
  const zahl = zahlText(a, m.einheit) + (b !== null && b !== a ? (m.trenn.trim() === 'bis' ? ' bis ' : '–') + zahlText(b, m.einheit) : '');
  return { menge: m.vor + zahl + (m.wort ? ' ' + formWort(m.wort, n) : ''), text: m.einheit ? m.rest : formRest(m.rest, n) };
}
/* „4 Portionen“ → 4; ohne Zahl 0 */
const portionenZahl = t => { const m = String(t || '').match(new RegExp(ZAHL)); const n = m ? zahlLesen(m[0]) : 0; return n > 0 && n < 1000 ? n : 0; };
const portionenWort = t => String(t || '').replace(new RegExp('^\\s*(ca\\.|für)?\\s*' + ZAHL + '(\\s*(-|–|bis)\\s*' + ZAHL + ')?', 'i'), '').trim();

/* Reiner Name einer Zutat: „2 reife Tomaten, gewürfelt (ca. 200 g)“ → „Tomate“ */
const BEIWORT = /^(?:reife[rsn]?|große[rsn]?|kleine[rsn]?|mittelgroße[rsn]?|frische[rsn]?|frisch|gehackte[rsn]?|gehobelte[rsn]?|geriebene[rsn]?|gemahlene[rsn]?|getrocknete[rsn]?|weiche[rsn]?|kalte[rsn]?|warme[rsn]?|heiße[rsn]?|dünne[rsn]?|dicke[rsn]?|etwas|einige|wenig|bio-)\s+/i;
function zutatName(zeile, form) {
  const m = mengeLesen(zeile);
  let s = (m ? m.rest : String(zeile).replace(/^\s*[-•*–]\s+/, '')).replace(/\([^)]*\)/g, ' ').split(/,(?!\d)| zum | für | nach Geschmack| in Scheiben| in Würfeln/)[0].trim();
  while (BEIWORT.test(s)) s = s.replace(BEIWORT, '');
  s = s.replace(/\s+/g, ' ').replace(/[.;:]+$/, '');
  return form ? s : s.split(' ').map(w => has(EINZAHL, w) ? EINZAHL[w] : w).join(' ');
}
/* Passt eine Vorratszutat zu einer Rezeptzutat? Kurze Wörter nur ganz („Ei“ ist nicht „Reis“) */
function passtZu(vorrat, zutat) {
  const v = zutatName(vorrat).toLowerCase(), z = zutatName(zutat).toLowerCase();
  if (!v || !z) return false;
  if (v.length >= 5) return z.includes(v);
  return z.split(/[^a-zäöüß]+/).some(w => w === v || (v === 'öl' && w.endsWith('öl')));
}
/* Mehrere Zeilen zusammenzählen: [{ zeile, faktor, fuer }] → [{ name, text, fuer: [...] }], alphabetisch */
function zutatenSumme(eintraege) {
  const alle = new Map(), basis = { kg: ['g', 1000], l: ['ml', 1000], cl: ['ml', 10] };
  for (const { zeile, faktor, fuer } of eintraege) {
    const roh = String(zeile).trim();
    if (!roh || /:\s*$/.test(roh)) continue;   // Überschriften wie „Für den Teig:“
    const name = zutatName(roh); if (!name) continue;
    const k = name.toLowerCase(), e = alle.get(k) || { name, form: zutatName(roh, true), mengen: {}, fuer: [] };
    const m = mengeLesen(roh);
    if (m) { const [u, x] = basis[m.einheit] || [m.einheit, 1]; e.mengen[u] = (e.mengen[u] || 0) + (m.bis || m.von) * x * faktor; }
    if (fuer && !e.fuer.includes(fuer)) e.fuer.push(fuer);
    alle.set(k, e);
  }
  return [...alle.values()].map(e => {
    const teile = Object.entries(e.mengen).map(([u, x]) => {
      if ((u === 'g' || u === 'ml') && x >= 1000) { const g = u === 'g' ? 'kg' : 'l'; return [zahlText(Math.round(x / 10) / 100, g) + ' ' + g, 2]; }
      const r = u && !['g', 'ml', 'EL', 'TL'].includes(u) || !u ? Math.ceil(x - 0.01) : rundeMenge(x, u);   // ganze Stücke kauft man ganz
      return [zahlText(r, u) + (u ? ' ' + formWort(u, r) : ''), r, !u];
    });
    const stueck = teile.length === 1 && teile[0][2];
    return { name: e.name, fuer: e.fuer, text: (teile.map(t => t[0]).join(' + ') + ' ' + (stueck ? formRest(e.name, teile[0][1]) : e.form)).trim() };
  }).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
