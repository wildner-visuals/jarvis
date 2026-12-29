'use strict';
/* Lougenuss-Cockpit: Angebote & Rechnungen, Kalkulation, Stunden, Planer, Rezepte, Lager, Anfragen, Galerie, Auswertung.
   Alle Daten liegen lokal im Browser (localStorage) und lassen sich als JSON sichern. */

const KEY = 'lougenuss-cockpit-v1';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const isoTag = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const heute = () => isoTag(new Date());   // Ortszeit, sonst gilt nach Mitternacht noch der Vortag
const jahrVon = s => (s || '').slice(0, 4);
const eur = n => (Number(n) || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const fmtN = n => (Number(n) || 0).toLocaleString('de-DE', { maximumFractionDigits: 2 });
/* Liest „1.250,50“, „1250,5“, „12.5“ und „1.250“ */
const zahl = v => {
  if (typeof v === 'number') return v || 0;
  let s = String(v == null ? '' : v).replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return parseFloat(s) || 0;
};
const zahlFeld = v => typeof v === 'number' ? String(v).replace('.', ',') : v == null ? '' : v;
/* Linien-Symbole statt Emojis, damit alles aus einem Guss ist */
const SYM = {
  rezepte: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
  lager: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  anfragen: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
  galerie: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 3.5 2.5L16 12l4.5 4"/>',
  stunden: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  auswertung: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
  einstellungen: '<path d="M4 8h9M18 8h2M4 16h2M11 16h9"/><circle cx="15.5" cy="8" r="2.3"/><circle cx="8.5" cy="16" r="2.3"/>'
};
const sym = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYM[n]}</svg>`;
const datumDE = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const addTage = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoTag(d); };

/* ---------- Daten ---------- */
function leer() {
  return {
    einstellungen: { firma: 'Lougenuss', inhaber: '', adresse: '', kontakt: '', steuernummer: '', stundensatz: 35, aufschlag: 30, zahlungsziel: 14, mahnfrist: 7, kleinunternehmer: true, mwst: 19, zahlungshinweis: '',
      heuteTermine: true, heuteFrueher: true, heuteUeberfaellig: true, heuteAnfragen: true },
    projekte: [], dokumente: [], stunden: [], rezepte: [], planer: [], lager: [], anfragen: [], galerie: []
  };
}
function laden() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.einstellungen) {
      const b = leer();
      return ordnen(Object.assign(b, d, { einstellungen: Object.assign(b.einstellungen, d.einstellungen) }));
    }
  } catch (e) { /* neu anlegen */ }
  return leer();
}
/* Kaputte Listen (z. B. aus einem alten Backup) dürfen die App nicht anhalten */
function ordnen(d) {
  Object.entries(leer()).forEach(([k, v]) => { if (Array.isArray(v)) d[k] = Array.isArray(d[k]) ? d[k].filter(x => x && typeof x === 'object') : []; });
  return d;
}
let S = laden();
function speichern() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Speicher voll. Bitte Fotos aus der Galerie entfernen.'); return false; }
  if (window.Cloud) Cloud.queuePush();
  return true;
}

const E = () => S.einstellungen;
const finde = (liste, id) => liste.find(x => x.id === id);
const P = id => finde(S.projekte, id), D = id => finde(S.dokumente, id), R = id => finde(S.rezepte, id);
const L = id => finde(S.lager, id), A = id => finde(S.anfragen, id), G = id => finde(S.galerie, id);
/* Jede Zeile auf Cent runden, damit die Beträge auf der Rechnung genau die Summe ergeben */
const betrag = p => Math.round(zahl(p.menge) * zahl(p.preis) * 100) / 100;
const sumPos = pos => Math.round((pos || []).reduce((s, p) => s + betrag(p), 0) * 100) / 100;
const dokSumme = d => sumPos(d.positionen);
// Jedes Dokument merkt sich seinen Satz; ältere ohne Angabe wurden mit 19 % erstellt
const dokMwst = d => Number.isFinite(d.mwst) ? d.mwst : 19;
const dokUst = d => Math.round(dokSumme(d) * dokMwst(d)) / 100;
const dokBrutto = d => Math.round((dokSumme(d) + dokUst(d)) * 100) / 100;
const faelligAm = d => addTage(d.datum, d.zahlungsziel != null ? d.zahlungsziel : E().zahlungsziel);
// Mahnfrist: so viele Tage nach Fälligkeit schlägt das Cockpit eine Erinnerung vor. Es verschickt nichts selbst.
const mahnfrist = () => Math.max(0, Math.round(E().mahnfrist == null ? 7 : zahl(E().mahnfrist)));
const erinnernAb = d => addTage(faelligAm(d), Math.max(1, mahnfrist()));
const ueberfaellig = d => d.art === 'rechnung' && d.status === 'offen' && tageUeber(d) > 0;
const mahnReif = d => ueberfaellig(d) && heute() >= erinnernAb(d);
const tageText = n => n === 1 ? 'seit 1 Tag' : `seit ${n} Tagen`;
const tageUeber = d => Math.round((new Date(heute() + 'T12:00:00') - new Date(faelligAm(d) + 'T12:00:00')) / 86400000);
const projektStunden = pid => S.stunden.filter(s => s.projektId === pid).reduce((s, x) => s + zahl(x.stunden), 0);
function kalk(p) {
  const mat = sumPos(p.positionen);
  const std = projektStunden(p.id);
  const arbeit = std * E().stundensatz;
  const kosten = mat + arbeit;
  const aufschlag = p.aufschlag != null ? zahl(p.aufschlag) : E().aufschlag;
  return { mat, std, arbeit, kosten, aufschlag, verkauf: kosten * (1 + aufschlag / 100) };
}
function naechsteNr(art) {
  const pre = art === 'angebot' ? 'AN' : 'RE';
  const jahr = new Date().getFullYear();
  const nums = S.dokumente.filter(d => d.art === art && (d.nr || '').startsWith(pre + '-' + jahr + '-'))
    .map(d => parseInt(d.nr.split('-').pop(), 10) || 0);
  return pre + '-' + jahr + '-' + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0');
}
const statusName = { Anfrage: 'Anfrage', Planung: 'Planung', 'In Arbeit': 'In Arbeit', Fertig: 'Fertig', Geliefert: 'Geliefert' };
const STATUS_P = ['Anfrage', 'Planung', 'In Arbeit', 'Fertig', 'Geliefert'];

/* ---------- Hilfen ---------- */
let toastT;
const HAKEN = '<svg class="cs-haken" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="1"/><path d="M7.4 12.5l3.1 3.1 6.1-6.7" pathLength="1"/></svg>';
// Gelungenes bekommt den gezeichneten Haken, Hinweise bleiben reiner Text
const GUT = /^(Gespeichert|Einstellungen gespeichert|Als bezahlt|Erledigt|Angebot angelegt|Rechnung angelegt|Projekt angelegt|Kopie angelegt|Status ge|Text kopiert|Backup eingespielt)/;
function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; if (GUT.test(text)) t.insertAdjacentHTML('afterbegin', HAKEN); t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
async function kopieren(text) {
  try { await navigator.clipboard.writeText(text); toast('Text kopiert.'); }
  catch (e) { prompt('Text zum Kopieren:', text); }
}
function komprimieren(file, maxSeite, q) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      const f = Math.min(1, maxSeite / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild nicht lesbar')); };
    img.src = url;
  });
}
const optProjekte = (leerLabel = '– keines –') => [['', leerLabel], ...S.projekte.map(p => [p.id, p.name])];
const chip = (txt, klasse = '') => `<span class="chip ${klasse}">${esc(txt)}</span>`;

/* ---------- Navigation ---------- */
let tab = 'start', view = null, stapel = [], dokFilter = 'alle', rsuche = '';
let ungespeichert = false, navZeit = 0, sendet = false;
const verwerfen = () => !ungespeichert || confirm('Deine Eingaben sind noch nicht gespeichert. Verwerfen?');
const gehe = v => { navZeit = Date.now(); if (view) stapel.push(view); view = v; window.scrollTo(0, 0); render(); };
const zurueck = () => { ungespeichert = false; view = stapel.pop() || null; window.scrollTo(0, 0); render(); };
const gotoTab = t => { ungespeichert = false; tab = t; view = null; stapel = []; window.scrollTo(0, 0); render(); };
/* Beim Öffnen und Zurückkehren in die App immer auf „Heute“; ein offenes Formular bleibt, damit nichts verloren geht */
document.addEventListener('visibilitychange', () => { if (!document.hidden && !view) gotoTab('start'); });

function render(still) {
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const r = view ? ansicht(view) : tabAnsicht();
  document.getElementById('title').textContent = r.titel;
  document.getElementById('subtitle').textContent = r.sub || '';
  const v = document.getElementById('view');
  v.innerHTML = r.html;
  /* Sanfter Seitenwechsel: Blöcke kommen gestaffelt (nicht bei kleinen Umschaltungen) */
  if (!still) {
    [...v.children].forEach((k, i) => k.style.setProperty('--i', Math.min(i, 8)));
    v.classList.remove('rein'); void v.offsetWidth; v.classList.add('rein');
  }
}
function tabAnsicht() {
  switch (tab) {
    case 'start': return { titel: 'Heute', sub: new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }), html: heuteSeite() };
    case 'projekte': return { titel: 'Projekte', sub: 'Aufträge und Kalkulation', html: projekteSeite() };
    case 'dokumente': return { titel: 'Angebote & Rechnungen', html: dokSeite() };
    case 'planer': return { titel: 'Planer', sub: 'Wann was passieren muss', html: planerSeite() };
    default: return { titel: 'Mehr', html: mehrSeite() };
  }
}
function ansicht(v) {
  const map = {
    projekt: projektAnsicht, dok: dokAnsicht, rezept: rezeptAnsicht, anfrage: anfrageAnsicht,
    dashboard: () => ({ titel: 'Dashboard', sub: E().firma, html: startSeite() }),
    rezepte: () => ({ titel: 'Rezepte', html: rezepteSeite() }),
    lager: () => ({ titel: 'Material', sub: 'Bestand und Mindestmengen', html: lagerSeite() }),
    anfragen: () => ({ titel: 'Anfragen', html: anfragenSeite() }),
    galerie: () => ({ titel: 'Galerie', html: galerieSeite() }),
    stunden: () => ({ titel: 'Stunden', html: stundenSeite() }),
    auswertung: auswertungSeite, einstellungen: einstellungenSeite,
    dokumente: v => ({ titel: 'Angebote & Rechnungen', html: dokSeite() })
  };
  const f = map[v.n];
  if (f) return f(v);
  return formAnsicht(v);
}

/* ---------- Formular-Bausteine ---------- */
function feld(f, v) {
  const req = f.req ? ' required' : '';
  const ph = f.p ? ` placeholder="${esc(f.p)}"` : '';
  if (f.t === 'check') return `<label class="check"><input type="checkbox" name="${f.k}"${v ? ' checked' : ''}> ${esc(f.l)}</label>`;
  if (f.t === 'area') return `<label>${esc(f.l)}<textarea name="${f.k}" rows="${f.rows || 3}"${ph}>${esc(v)}</textarea></label>`;
  if (f.t === 'sel') {
    const opts = f.o.map(([val, lab]) => `<option value="${esc(val)}"${String(val) === String(v == null ? '' : v) ? ' selected' : ''}>${esc(lab)}</option>`).join('');
    return `<label>${esc(f.l)}<select name="${f.k}">${opts}</select></label>`;
  }
  if (f.t === 'num') return `<label>${esc(f.l)}<input name="${f.k}" data-t="num" inputmode="decimal" value="${esc(zahlFeld(v))}"${ph}${req}></label>`;
  return `<label>${esc(f.l)}<input name="${f.k}" type="${f.t || 'text'}" value="${esc(v == null ? '' : v)}"${ph}${req}></label>`;
}
function posRow(p = {}) {
  return `<div class="posrow">
    <input data-f="name" placeholder="Bezeichnung" value="${esc(p.name)}" aria-label="Bezeichnung">
    <input data-f="menge" inputmode="decimal" placeholder="Menge" value="${esc(zahlFeld(p.menge))}" aria-label="Menge">
    <input data-f="einheit" placeholder="Einheit" value="${esc(p.einheit)}" aria-label="Einheit">
    <input data-f="preis" inputmode="decimal" placeholder="€ je Einh." value="${esc(zahlFeld(p.preis))}" aria-label="Preis je Einheit">
    <button type="button" class="x" data-act="posweg" aria-label="Position entfernen">×</button></div>`;
}
function posBlock(liste, titel = 'Positionen') {
  return `<p class="label">${titel}</p><div id="pos-liste">${(liste || []).map(posRow).join('')}</div>
    <button type="button" class="ghost" data-act="poszu">+ Position</button>`;
}
function formHtml(o) {
  const hidden = Object.entries(o.hidden || {}).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('');
  const felder = o.felder.map(f => feld(f, o.werte[f.k])).join('');
  const pos = o.pos ? posBlock(o.pos, o.posTitel) : '';
  const extra = o.extra || '';
  return `<form id="eingabe" data-kind="${o.kind}" data-id="${o.id || ''}" novalidate>${hidden}${felder}${pos}${extra}
    <div class="knopfreihe"><button class="primary" type="submit">Speichern</button>
    <button class="ghost" type="button" data-act="zurueck">Abbrechen</button></div></form>`;
}
function kopf(titel, zur = true) {
  return `<div class="topbar">${zur ? '<button class="zur" data-act="zurueck">‹ Zurück</button>' : '<span></span>'}</div>`;
}

/* ---------- Formulare ---------- */
function formAnsicht(v) {
  const n = v.n;
  if (n === 'projektForm') {
    const p = v.id ? P(v.id) : null;
    const w = p || { status: 'Planung', aufschlag: null, positionen: [], termin: '' };
    return { titel: p ? 'Projekt bearbeiten' : 'Neues Projekt', html: kopf('') + formHtml({
      kind: 'projekte', id: v.id, werte: w, posTitel: 'Zutaten & Material (Preis je Einheit)', pos: (w.positionen && w.positionen.length) ? w.positionen : [{}],
      felder: [
        { k: 'name', l: 'Projektname (z. B. Hochzeitstorte Müller)', req: true },
        { k: 'kunde', l: 'Kunde' }, { k: 'kundeKontakt', l: 'Kontakt (Mail/Telefon)' },
        { k: 'termin', l: 'Liefertermin', t: 'date' }, { k: 'zeit', l: 'Uhrzeit (leer = ganztägig)', t: 'time' },
        { k: 'status', l: 'Status', t: 'sel', o: STATUS_P.map(s => [s, s]) },
        { k: 'aufschlag', l: 'Aufschlag in % (leer = Standard)', t: 'num' },
        { k: 'rezeptId', l: 'Rezept', t: 'sel', o: [['', '– keines –'], ...S.rezepte.map(r => [r.id, r.name])] },
        { k: 'notiz', l: 'Notiz', t: 'area' }
      ] }) };
  }
  if (n === 'dokForm') {
    const d = v.id ? D(v.id) : null;
    const art = d ? d.art : v.art;
    const w = d || { art, datum: heute(), status: art === 'angebot' ? 'entwurf' : 'offen', zahlungsziel: E().zahlungsziel, positionen: [], projektId: v.projektId || '' };
    const titel = (art === 'angebot' ? 'Angebot' : 'Rechnung') + (d ? ' bearbeiten' : ' schreiben');
    return { titel, html: kopf('') + formHtml({
      kind: 'dokumente', id: v.id, werte: w, pos: (w.positionen && w.positionen.length) ? w.positionen : [{}], hidden: { art },
      felder: [
        { k: 'nr', l: 'Nummer (leer = automatisch)', p: naechsteNr(art) },
        { k: 'datum', l: 'Datum', t: 'date', req: true },
        { k: 'kunde', l: 'Kunde (Name)', req: true },
        { k: 'kundeAdresse', l: 'Adresse des Kunden', t: 'area', rows: 2 },
        { k: 'projektId', l: 'Zu Projekt', t: 'sel', o: optProjekte() },
        { k: 'status', l: 'Status', t: 'sel', o: art === 'angebot' ? [['entwurf', 'Entwurf'], ['gesendet', 'Gesendet'], ['angenommen', 'Angenommen']] : [['offen', 'Offen'], ['bezahlt', 'Bezahlt']] },
        ...(art === 'rechnung' ? [{ k: 'zahlungsziel', l: 'Zahlungsziel in Tagen', t: 'num' }, { k: 'bezahltAm', l: 'Bezahlt am', t: 'date' }] : [])
      ] }) };
  }
  if (n === 'stundeForm') {
    const w = v.id ? finde(S.stunden, v.id) : { datum: heute(), stunden: '', projektId: v.projektId || '', text: '' };
    return { titel: 'Stunden eintragen', html: kopf('') + formHtml({
      kind: 'stunden', id: v.id, werte: w,
      felder: [
        { k: 'datum', l: 'Datum', t: 'date', req: true },
        { k: 'stunden', l: 'Stunden (z. B. 2,5)', t: 'num', req: true },
        { k: 'projektId', l: 'Projekt', t: 'sel', o: optProjekte('– ohne Projekt –') },
        { k: 'text', l: 'Was wurde gemacht?' }
      ] }) };
  }
  if (n === 'planerForm') {
    const w = v.id ? finde(S.planer, v.id) : { datum: heute(), aufgabe: '', projektId: v.projektId || '', erledigt: false };
    if (!w) { view = null; return tabAnsicht(); }
    return { titel: 'Planer-Eintrag', html: kopf('') + formHtml({
      kind: 'planer', id: v.id, werte: w, extra: v.id ? `<div class="knopfreihe"><button type="button" class="ghost" data-act="kal-plan" data-id="${v.id}">In den Kalender</button><button type="button" class="ghost gefahr" data-act="plan-loeschen" data-id="${v.id}">Löschen</button></div>` : '',
      felder: [
        { k: 'datum', l: 'Am Tag', t: 'date', req: true }, { k: 'zeit', l: 'Uhrzeit (leer = ganztägig)', t: 'time' },
        { k: 'aufgabe', l: 'Was passiert (z. B. 3 Zwischenböden backen)', req: true },
        { k: 'projektId', l: 'Zu Projekt', t: 'sel', o: optProjekte('– ohne Projekt –') },
        { k: 'erledigt', l: 'Erledigt', t: 'check' }
      ] }) };
  }
  if (n === 'rezeptForm') {
    const w = v.id ? R(v.id) : { name: '', zeit: '', zutaten: '', schritte: '', notiz: '' };
    return { titel: v.id ? 'Rezept bearbeiten' : 'Neues Rezept', html: kopf('') + formHtml({
      kind: 'rezepte', id: v.id, werte: w,
      felder: [
        { k: 'name', l: 'Name des Rezepts', req: true },
        { k: 'groesse', l: 'Reicht für (26 cm, 30 x 40 cm oder 12 Stück)', p: 'z. B. 26 cm' },
        { k: 'zeit', l: 'Zeit (z. B. 3 Std. inkl. Kühlen)' },
        { k: 'zutaten', l: 'Zutaten (eine pro Zeile)', t: 'area', rows: 6 },
        { k: 'schritte', l: 'Zubereitung', t: 'area', rows: 8 },
        { k: 'notiz', l: 'Notiz', t: 'area' }
      ] }) };
  }
  if (n === 'lagerForm') {
    const w = v.id ? L(v.id) : { name: '', bestand: 0, einheit: '', min: 0, preis: 0 };
    return { titel: 'Material', html: kopf('') + formHtml({
      kind: 'lager', id: v.id, werte: w,
      felder: [
        { k: 'name', l: 'Material (z. B. Fondant weiß)', req: true },
        { k: 'bestand', l: 'Bestand', t: 'num' }, { k: 'einheit', l: 'Einheit (g, Stück, Rolle)' },
        { k: 'min', l: 'Mindestbestand (Warnung darunter)', t: 'num' },
        { k: 'preis', l: 'Preis je Einheit in €', t: 'num' }
      ] }) };
  }
  if (n === 'anfrageForm') {
    const w = v.id ? A(v.id) : { datum: heute(), name: '', kontakt: '', termin: '', groesse: '', motiv: '', budget: '', status: 'neu', notiz: '' };
    return { titel: 'Anfrage', html: kopf('') + formHtml({
      kind: 'anfragen', id: v.id, werte: w,
      felder: [
        { k: 'datum', l: 'Eingegangen am', t: 'date' }, { k: 'name', l: 'Name', req: true },
        { k: 'kontakt', l: 'Kontakt (Mail/Telefon)' }, { k: 'termin', l: 'Wunschtermin', t: 'date' },
        { k: 'groesse', l: 'Größe (Personen/cm)' }, { k: 'motiv', l: 'Motiv / Wunsch', t: 'area' },
        { k: 'budget', l: 'Budget in €', t: 'num' },
        { k: 'status', l: 'Status', t: 'sel', o: [['neu', 'Neu'], ['angenommen', 'Angenommen'], ['abgelehnt', 'Abgelehnt']] },
        { k: 'notiz', l: 'Notiz', t: 'area' }
      ] }) };
  }
  if (n === 'galerieForm') {
    const w = { projektId: v.projektId || '', titel: '', inGalerie: true };
    return { titel: 'Foto hinzufügen', html: kopf('') + formHtml({
      kind: 'galerie', id: null, werte: w,
      felder: [
        { k: 'titel', l: 'Titel (optional)' },
        { k: 'projektId', l: 'Zu Projekt', t: 'sel', o: optProjekte('– ohne Projekt –') },
        { k: 'inGalerie', l: 'Darf in die Galerie', t: 'check' }
      ],
      extra: '<label>Foto<input type="file" name="datei" accept="image/*" required></label>' }) };
  }
  if (n === 'einstellungen') return einstellungenSeite(v);
  return { titel: 'Übersicht', html: startSeite() };
}

/* ---------- Heute (Startseite beim Öffnen) ---------- */
function ueberfaelligKarte(ueber) {
  return `<section class="card warnung"><h3>Überfällige Zahlungen</h3>
    ${ueber.map(d => `<div class="zahlung"><button class="zname" data-act="dok" data-id="${d.id}"><strong>${esc(d.kunde || d.nr)}</strong><small>${esc(d.nr)} · ${tageText(tageUeber(d))}</small></button><b>${eur(dokSumme(d))}</b>
    ${mahnReif(d) ? `<button class="primary klein" data-act="erinnern" data-id="${d.id}">Erinnerungstext kopieren</button>` : `<small class="spaeter">Erinnern ab ${datumDE(erinnernAb(d))}</small>`}</div>`).join('')}</section>`;
}
function heuteSeite() {
  const h = heute();
  const offenPlan = S.planer.filter(t => !t.erledigt);
  const heuteListe = offenPlan.filter(t => t.datum === h).concat(lieferungen().filter(t => t.datum === h)).sort(nachTermin);
  const frueher = offenPlan.filter(t => t.datum < h).concat(verpasst()).sort(nachTermin);
  const ueber = S.dokumente.filter(d => d.art === 'rechnung' && d.status === 'offen' && ueberfaellig(d)).sort((a, b) => tageUeber(b) - tageUeber(a));
  const neueAnfragen = S.anfragen.filter(a => a.status === 'neu');
  const z = E();
  return `
  <div class="schnell">
    <button class="primary" data-act="form" data-n="planerForm">+ Planer-Eintrag</button>
    <button class="ghost" data-act="form" data-n="stundeForm">+ Stunden</button>
    <button class="ghost" data-act="seite" data-n="dashboard">Dashboard</button>
    <button class="ghost" data-act="seite" data-n="einstellungen">Heute einstellen</button>
  </div>
  ${z.heuteUeberfaellig && ueber.length ? ueberfaelligKarte(ueber) : ''}
  ${z.heuteFrueher && frueher.length ? `<section class="card warnung"><h3>Noch offen von früher</h3>
    ${frueher.map(t => planerZeile(t)).join('')}</section>` : ''}
  ${z.heuteTermine ? `<section class="card"><h3>Heute</h3>
    ${heuteListe.length ? heuteListe.map(t => planerZeile(t)).join('') : '<p class="hinweis">Heute ist nichts eingeplant.</p>'}
  </section>` : ''}
  ${!(z.heuteTermine && heuteListe.length) && !frueher.length && !ueber.length ? `<div class="geschafft">${HAKEN.replace('cs-haken', 'cs-haken gross')}<p>Heute ist alles erledigt. Zeit für Angebote, Rezepte oder den Lager-Check.</p></div>` : ''}
  ${z.heuteAnfragen && neueAnfragen.length ? `<section class="card"><h3>Neue Anfragen</h3>
    <button class="ghost klein" data-act="seite" data-n="anfragen">${neueAnfragen.length} ansehen</button></section>` : ''}`;
}

/* ---------- Übersicht / Dashboard ---------- */
function startSeite() {
  const offen = S.dokumente.filter(d => d.art === 'rechnung' && d.status === 'offen');
  const summeOffen = offen.reduce((s, d) => s + dokSumme(d), 0);
  const ueber = offen.filter(ueberfaellig).sort((a, b) => tageUeber(b) - tageUeber(a));
  const jahr = String(new Date().getFullYear());
  const umsatz = S.dokumente.filter(d => d.art === 'rechnung' && d.status === 'bezahlt' && jahrVon(d.bezahltAm) === jahr).reduce((s, d) => s + dokSumme(d), 0);
  const umsatzVor = S.dokumente.filter(d => d.art === 'rechnung' && d.status === 'bezahlt' && jahrVon(d.bezahltAm) === String(Number(jahr) - 1)).reduce((s, d) => s + dokSumme(d), 0);
  const warnLager = S.lager.filter(l => zahl(l.bestand) < zahl(l.min));
  const neueAnfragen = S.anfragen.filter(a => a.status === 'neu');
  const in14 = addTage(heute(), 14);
  const termine = S.planer.filter(t => !t.erledigt && t.datum <= in14).concat(lieferungen().filter(t => t.datum <= in14)).sort(nachTermin);
  return `
  <div class="kacheln">
    <button class="kachel" data-act="seite" data-n="dokumente" data-filter="offen"><span class="k-zahl">${eur(summeOffen)}</span><span class="k-label">Offen (${offen.length})</span></button>
    <button class="kachel" data-act="seite" data-n="dokumente" data-filter="offen"><span class="k-zahl${ueber.length ? ' warn' : ''}">${ueber.length}</span><span class="k-label">Überfällig</span></button>
    <button class="kachel" data-act="seite" data-n="auswertung"><span class="k-zahl">${eur(umsatz)}</span><span class="k-label">Umsatz ${jahr} · Vorjahr ${eur(umsatzVor)}</span></button>
    <button class="kachel" data-act="seite" data-n="anfragen"><span class="k-zahl${neueAnfragen.length ? ' warn' : ''}">${neueAnfragen.length}</span><span class="k-label">Neue Anfragen</span></button>
  </div>
  <div class="schnell">
    <button class="primary" data-act="form" data-n="dokForm" data-art="angebot">+ Angebot</button>
    <button class="ghost" data-act="form" data-n="projektForm">+ Projekt</button>
    <button class="ghost" data-act="form" data-n="stundeForm">+ Stunden</button>
  </div>
  ${ueber.length ? `<section class="card warnung"><h3>Überfällige Zahlungen</h3>
    ${ueber.map(d => `<div class="zahlung"><button class="zname" data-act="dok" data-id="${d.id}"><strong>${esc(d.kunde || d.nr)}</strong><small>${esc(d.nr)} · ${tageText(tageUeber(d))}</small></button><b>${eur(dokSumme(d))}</b>
    ${mahnReif(d) ? `<button class="primary klein" data-act="erinnern" data-id="${d.id}">Erinnerungstext kopieren</button>` : `<small class="spaeter">Erinnern ab ${datumDE(erinnernAb(d))}</small>`}</div>`).join('')}</section>` : ''}
  <section class="card"><h3>Nächste Termine (14 Tage)</h3>
    ${termine.length ? termine.map(t => planerZeile(t)).join('') : '<p class="hinweis">Nichts geplant in den nächsten 14 Tagen.</p>'}
  </section>
  ${warnLager.length ? `<section class="card warnung"><h3>Material fast leer</h3>
    ${warnLager.map(l => `<div class="zeile-l"><span>${esc(l.name)}</span><span class="rot">${fmtN(l.bestand)} ${esc(l.einheit || '')} (min. ${fmtN(l.min)})</span></div>`).join('')}</section>` : ''}`;
}

/* ---------- Projekte ---------- */
let projFilter = 'alle';
function projekteSeite() {
  const liste = S.projekte.filter(p => projFilter === 'alle' || p.status === projFilter)
    .sort((a, b) => (a.termin || '9999').localeCompare(b.termin || '9999'));
  const filter = ['alle', ...STATUS_P].map(s => `<button class="fchip${projFilter === s ? ' on' : ''}" data-act="projfilter" data-wert="${s}">${s === 'alle' ? 'Alle' : s}</button>`).join('');
  return `<div class="filter">${filter}</div>
    ${liste.length ? `<ul class="liste">${liste.map(p => {
      const k = kalk(p);
      return `<li><button data-act="projekt" data-id="${p.id}"><span class="rtitel">${esc(p.name)}</span>
        <span class="rsub">${esc(p.kunde || 'ohne Kunde')}${p.termin ? ' · Lieferung ' + datumDE(p.termin) : ''} · ${eur(k.verkauf)}</span>
        ${chip(p.status || 'Planung', 'st-' + (p.status || 'Planung').replace(' ', ''))}</button></li>`;
    }).join('')}</ul>` : '<p class="hinweis">Noch keine Projekte. Eine Torte anlegen, Zutaten und Preise eintragen, die Summe kommt automatisch.</p>'}
    <button class="primary" data-act="form" data-n="projektForm">+ Neues Projekt</button>`;
}
function projektAnsicht(v) {
  const p = P(v.id);
  if (!p) { view = null; return tabAnsicht(); }
  const k = kalk(p);
  const stunden = S.stunden.filter(s => s.projektId === p.id).sort((a, b) => b.datum.localeCompare(a.datum));
  const plan = S.planer.filter(t => t.projektId === p.id).sort((a, b) => a.datum.localeCompare(b.datum));
  const fotos = S.galerie.filter(g => g.projektId === p.id);
  const rezept = R(p.rezeptId);
  return { titel: p.name, sub: p.kunde || '', html: `
    <div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button>
      <div class="knopfreihe"><button class="ghost klein" data-act="form" data-n="projektForm" data-id="${p.id}">Bearbeiten</button></div></div>
    <div class="chips">${chip(p.status || 'Planung', 'st-' + (p.status || 'Planung').replace(' ', ''))}${p.termin ? chip('Lieferung ' + datumDE(p.termin) + (p.zeit ? ', ' + p.zeit + ' Uhr' : '')) : ''}</div>
    ${p.termin && p.termin >= heute() ? `<button class="ghost kalknopf" data-act="kal-projekt" data-id="${p.id}">Liefertermin in den Kalender</button>` : ''}
    <section class="card kalk"><h3>Kalkulation</h3>
      <div class="zeile-l"><span>Material</span><span>${eur(k.mat)}</span></div>
      <div class="zeile-l"><span>Arbeit (${fmtN(k.std)} Std. à ${eur(E().stundensatz)})</span><span>${eur(k.arbeit)}</span></div>
      <div class="zeile-l sum"><span>Eigene Kosten</span><span>${eur(k.kosten)}</span></div>
      <div class="zeile-l"><span>Aufschlag ${fmtN(k.aufschlag)} %</span><span>${eur(k.verkauf - k.kosten)}</span></div>
      <div class="zeile-l gross"><span>Verkaufspreis</span><span>${eur(k.verkauf)}</span></div>
      <div class="knopfreihe">
        <button class="primary" data-act="angebot-aus-projekt" data-id="${p.id}">Als Angebot übernehmen</button>
        <button class="ghost" data-act="form" data-n="stundeForm" data-pid="${p.id}">+ Stunden</button>
        <button class="ghost" data-act="form" data-n="planerForm" data-pid="${p.id}">+ Planer</button>
        <button class="ghost" data-act="form" data-n="galerieForm" data-pid="${p.id}">+ Foto</button>
      </div></section>
    <section class="card"><h3>Material & Zutaten</h3>
      ${p.positionen && p.positionen.length ? p.positionen.map(pos => `<div class="zeile-l"><span>${esc(pos.name)} <small>${fmtN(pos.menge)} ${esc(pos.einheit || '')} à ${eur(pos.preis)}</small></span><span>${eur(betrag(pos))}</span></div>`).join('') : '<p class="hinweis">Noch keine Zutaten eingetragen.</p>'}
      <button class="ghost" data-act="form" data-n="projektForm" data-id="${p.id}">Zutaten bearbeiten</button></section>
    <section class="card"><h3>Stunden</h3>
      ${stunden.length ? stunden.map(s => `<div class="zeile-l"><span>${datumDE(s.datum)} · ${esc(s.text || '')}</span><span class="std">${fmtN(s.stunden)} Std.
        <button class="x" data-act="stunde-loeschen" data-id="${s.id}" aria-label="Löschen">×</button></span></div>`).join('') : '<p class="hinweis">Noch keine Stunden.</p>'}</section>
    <section class="card"><h3>Planer</h3>
      ${plan.length ? plan.map(t => planerZeile(t, false)).join('') : '<p class="hinweis">Noch keine Termine. Zum Beispiel: Zwischenböden, Deko, Aufbau, Lieferung.</p>'}</section>
    ${rezept ? `<section class="card"><h3>Rezept</h3><button class="liste-btn" data-act="rezept" data-id="${rezept.id}">${esc(rezept.name)} ›</button></section>` : ''}
    <section class="card"><h3>Fotos</h3>${fotos.length ? `<div class="fotos">${fotos.map(f => `<img src="${esc(f.data)}" alt="${esc(f.titel || 'Foto')}">`).join('')}</div>` : '<p class="hinweis">Noch keine Fotos.</p>'}</section>
    <div class="knopfreihe"><button class="ghost gefahr" data-act="projekt-loeschen" data-id="${p.id}">Projekt löschen</button></div>` };
}

/* ---------- Angebote & Rechnungen ---------- */
function dokSeite() {
  const f = dokFilter;
  let liste = S.dokumente.filter(d => f === 'alle' || (f === 'angebote' && d.art === 'angebot') || (f === 'rechnungen' && d.art === 'rechnung') || (f === 'offen' && d.art === 'rechnung' && d.status === 'offen'));
  liste = liste.sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
  const filter = [['alle', 'Alle'], ['angebote', 'Angebote'], ['rechnungen', 'Rechnungen'], ['offen', 'Offen']]
    .map(([k, l]) => `<button class="fchip${f === k ? ' on' : ''}" data-act="dokfilter" data-wert="${k}">${l}</button>`).join('');
  return `<div class="filter">${filter}</div>
    ${liste.length ? `<ul class="liste">${liste.map(d => `<li><button data-act="dok" data-id="${d.id}">
      <span class="rtitel">${esc(d.nr || '–')} · ${esc(d.kunde || 'ohne Name')}</span>
      <span class="rsub">${d.art === 'angebot' ? 'Angebot' : 'Rechnung'} · ${datumDE(d.datum)} · ${eur(dokSumme(d))}</span>
      ${dokChip(d)}</button></li>`).join('')}</ul>` : '<p class="hinweis">Noch nichts da.</p>'}
    <div class="knopfreihe"><button class="primary" data-act="form" data-n="dokForm" data-art="angebot">+ Angebot</button>
    <button class="ghost" data-act="form" data-n="dokForm" data-art="rechnung">+ Rechnung</button></div>`;
}
const dokChip = d => ueberfaellig(d) ? chip('Überfällig', 'st-ueber') : chip(statusText(d), 'st-' + (d.status || ''));
function statusText(d) {
  const m = { entwurf: 'Entwurf', gesendet: 'Gesendet', angenommen: 'Angenommen', offen: 'Offen', bezahlt: 'Bezahlt' };
  return m[d.status] || d.status || '';
}
function blatt(d) {
  const e = E(); const pos = d.positionen || []; const summe = sumPos(pos);
  const titel = d.art === 'angebot' ? 'Angebot' : 'Rechnung';
  const fuss = e.kleinunternehmer
    ? '<p class="fuss">Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.</p>'
    : `<p class="fuss">zzgl. ${fmtN(dokMwst(d))} % USt ${eur(dokUst(d))} · Gesamt ${eur(dokBrutto(d))}</p>`;
  const zahlbar = d.art === 'rechnung' && d.status !== 'bezahlt' ? `<br>Zahlbar bis ${datumDE(faelligAm(d))}` : '';
  return `<article class="blatt">
    <header class="bkopf"><div class="bfirma"><strong>${esc(e.firma)}</strong><br>${esc(e.inhaber)}<br>${esc(e.adresse).replace(/\n/g, '<br>')}<br>${esc(e.kontakt)}${e.steuernummer ? '<br>Steuer-Nr. ' + esc(e.steuernummer) : ''}</div>
      <div class="bmeta"><h3>${titel}</h3>Nr. ${esc(d.nr)}<br>${datumDE(d.datum)}${zahlbar}</div></header>
    <div class="bkunde">${esc(d.kunde)}<br>${esc(d.kundeAdresse || '').replace(/\n/g, '<br>')}</div>
    <table class="btab"><thead><tr><th>Bezeichnung</th><th>Menge</th><th>Einzel</th><th>Betrag</th></tr></thead>
      <tbody>${pos.map(p => `<tr><td>${esc(p.name)}</td><td>${fmtN(p.menge)} ${esc(p.einheit || '')}</td><td>${eur(p.preis)}</td><td>${eur(betrag(p))}</td></tr>`).join('') || '<tr><td colspan="4">–</td></tr>'}</tbody>
      <tfoot><tr><th colspan="3">Summe</th><th>${eur(summe)}</th></tr></tfoot></table>
    ${fuss}
    ${d.art === 'rechnung' && e.zahlungshinweis ? `<p class="fuss">${esc(e.zahlungshinweis).replace(/\n/g, '<br>')}</p>` : ''}
  </article>`;
}
function dokAnsicht(v) {
  const d = D(v.id);
  if (!d) { view = null; return tabAnsicht(); }
  const istAngebot = d.art === 'angebot';
  const aktionen = [
    !istAngebot && d.status !== 'bezahlt' ? `<button class="primary" data-act="dok-bezahlt" data-id="${d.id}">Als bezahlt markieren</button>` : '',
    mahnReif(d) ? `<button class="ghost" data-act="erinnern" data-id="${d.id}">Erinnerungstext kopieren</button>` : '',
    istAngebot ? `<button class="primary" data-act="in-rechnung" data-id="${d.id}">In Rechnung umwandeln</button>` : '',
    `<button class="ghost" data-act="kopie" data-id="${d.id}">Als Kopie anlegen</button>`
  ].join('');
  return { titel: d.nr || (istAngebot ? 'Angebot' : 'Rechnung'), sub: d.kunde || '', html: `
    <div class="topbar noprint"><button class="zur" data-act="zurueck">‹ Zurück</button>
      <div class="knopfreihe"><button class="ghost klein" data-act="form" data-n="dokForm" data-id="${d.id}">Bearbeiten</button></div></div>
    <div class="chips noprint">${dokChip(d)}${ueberfaellig(d) ? chip(`${tageText(tageUeber(d))} fällig`) : ''}${ueberfaellig(d) && !mahnReif(d) ? chip('Erinnern ab ' + datumDE(erinnernAb(d))) : ''}</div>
    <div class="knopfreihe noprint">${aktionen}<button class="ghost" data-act="drucken">Drucken / als PDF sichern</button></div>
    ${blatt(d)}
    <div class="knopfreihe noprint"><button class="ghost gefahr" data-act="dok-loeschen" data-id="${d.id}">Löschen</button></div>` };
}

/* ---------- Planer ---------- */
const terminText = (datum, zeit) => datumDE(datum) + (zeit ? ', ' + zeit + ' Uhr' : '');
const nachTermin = (a, b) => (a.datum + (a.zeit || '')).localeCompare(b.datum + (b.zeit || ''));
/* Offene Liefertermine aus den Projekten stehen mit im Planer */
const lieferungen = () => S.projekte.filter(p => p.termin && p.status !== 'Geliefert' && p.termin >= heute()).map(p => ({ lieferung: p.id, datum: p.termin, zeit: p.zeit || '', aufgabe: 'Lieferung: ' + p.name, kunde: p.kunde }));
/* Liefertag vorbei, aber noch nicht „Geliefert“: zwei Wochen lang auf „Heute“ zeigen */
const verpasst = () => S.projekte.filter(p => p.termin && p.status !== 'Geliefert' && p.termin < heute() && p.termin >= addTage(heute(), -14)).map(p => ({ lieferung: p.id, datum: p.termin, zeit: p.zeit || '', aufgabe: 'Lieferung noch nicht abgehakt: ' + p.name, kunde: p.kunde }));
/* Ohne Uhrzeit erinnert der Kalender am Vorabend um 18:00 Uhr, mit Uhrzeit einen Tag und zwei Stunden vorher */
function alsKalender(t, uid) {
  const [j, m, d] = t.datum.split('-').map(Number), [h, min] = (t.zeit || '0:0').split(':').map(Number), p = P(t.lieferung || t.projektId);
  return { uid, titel: t.aufgabe, start: new Date(j, m - 1, d, h, min), ganztags: !t.zeit, minuten: 60, alarme: t.zeit ? [1440, 120] : [360], notiz: p ? [p.name, p.kunde].filter(Boolean).join(', ') : '' };
}
const kalenderListe = () => S.planer.filter(t => !t.erledigt && t.datum >= heute()).map(t => alsKalender(t, 'lougenuss-plan-' + t.id))
  .concat(lieferungen().map(t => alsKalender(t, 'lougenuss-lieferung-' + t.lieferung)));
async function inKalender(liste, name) { if (await kalenderTermine(liste, name)) toast(liste.length === 1 ? 'Termin bereit. Im Kalender auf „Hinzufügen“ tippen.' : liste.length + ' Termine bereit. Im Kalender auf „Alle hinzufügen“ tippen.'); }
function planerZeile(t, mitProjekt = true) {
  if (t.lieferung) return `<div class="plan liefer"><span class="pkt" aria-hidden="true"></span><button class="plan-txt" data-act="projekt" data-id="${t.lieferung}"><strong>${esc(t.aufgabe)}</strong><small>${terminText(t.datum, t.zeit)}${t.kunde ? ' · ' + esc(t.kunde) : ''}</small></button></div>`;
  const spaet = !t.erledigt && t.datum < heute();
  const p = P(t.projektId);
  return `<div class="plan${t.erledigt ? ' fertig' : ''}">
    <button class="haken" data-act="plan-toggle" data-id="${t.id}" aria-label="Erledigt umschalten">${t.erledigt ? '✓' : ''}</button>
    <button class="plan-txt" data-act="form" data-n="planerForm" data-id="${t.id}"><strong>${esc(t.aufgabe)}</strong><small${spaet ? ' class="rot"' : ''}>${spaet ? 'Noch offen vom ' : ''}${terminText(t.datum, t.zeit)}${mitProjekt && p ? ' · ' + esc(p.name) : ''}</small></button></div>`;
}
function planerSeite() {
  const alt = S.planer.filter(t => t.erledigt && t.datum < heute()).sort((a, b) => nachTermin(b, a)), kal = kalenderListe().length;
  const liste = S.planer.filter(t => !alt.includes(t)).concat(lieferungen()).sort(nachTermin);
  const gruppen = {};
  liste.forEach(t => { (gruppen[t.datum] = gruppen[t.datum] || []).push(t); });
  const tage = Object.keys(gruppen);
  return `${tage.length ? tage.map(tag => `<section class="tag"><h3>${new Date(tag + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}${tag === heute() ? ' · heute' : ''}</h3>
    ${gruppen[tag].map(t => planerZeile(t)).join('')}</section>`).join('') : '<p class="hinweis">Noch nichts eingeplant. Ein Tag, eine Aufgabe, fertig.</p>'}
    <div class="knopfreihe"><button class="primary" data-act="form" data-n="planerForm">+ Planer-Eintrag</button>
    ${kal ? `<button class="ghost" data-act="kal-alle">${kal === 1 ? 'Termin' : 'Alle ' + kal + ' Termine'} in den Handy-Kalender</button>` : ''}</div>
    ${alt.length ? `<details class="alt"><summary>Erledigt (${alt.length})</summary>${alt.slice(0, 60).map(t => planerZeile(t)).join('')}</details>` : ''}`;
}

/* ---------- Mehr & Unterseiten ---------- */
function mehrSeite() {
  const user = (window.Cloud && Cloud.user()) || '';
  const konto = user ? 'Angemeldet als ' + esc(user.split('@')[0].replace(/^./, c => c.toUpperCase())) + ' · Sync in der Cloud' : 'Nur auf diesem Gerät gespeichert';
  const gruppe = (titel, items) => `<h3 class="gruppe">${titel}</h3><ul class="liste">${items.map(([n, t, s]) =>
    `<li><button data-act="seite" data-n="${n}"><span class="ic">${sym(n)}</span><span class="txt"><span class="rtitel">${t}</span><span class="rsub">${s}</span></span></button></li>`).join('')}</ul>`;
  return `
    <section class="card konto"><div><h3>Konto</h3><p class="hinweis">${konto}</p></div>
      ${user ? '<button class="ghost klein" data-act="abmelden">Abmelden</button>' : ''}</section>
    ${gruppe('Verwaltung', [['rezepte', 'Rezepte', 'Auf jede Form umrechnen'], ['lager', 'Material', 'Bestand und Mindestmengen'],
      ['anfragen', 'Anfragen', 'Neue Wünsche von Kunden'], ['galerie', 'Galerie', 'Fotos der fertigen Arbeiten']])}
    ${gruppe('Auswertung', [['stunden', 'Stunden', 'Alle Arbeitszeiten'], ['auswertung', 'Auswertung', 'Umsatz, Kosten und CSV-Export']])}
    ${gruppe('Einrichtung', [['einstellungen', 'Einstellungen', 'Firmendaten, Stundensatz, Aufschlag']])}
    <section class="card"><h3>Sichern</h3><p class="hinweis">Zusätzlich zur Cloud kannst du eine Datei als Sicherung speichern.</p>
      <div class="knopfreihe"><button class="ghost" data-act="export">Backup speichern</button><button class="ghost" data-act="import-json">Backup laden</button></div>
      <button class="ghost gefahr" data-act="alles-loeschen">Alle Daten löschen</button></section>
    <input type="file" id="json-datei" accept="application/json,.json" hidden>`;
}

function rezeptListe() {
  const q = rsuche.trim().toLowerCase();
  const l = S.rezepte.filter(r => !q || r.name.toLowerCase().includes(q) || (r.zutaten || '').toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  if (!l.length) return `<p class="hinweis">${S.rezepte.length ? 'Nichts gefunden.' : 'Noch keine Rezepte. Tippe unten auf „+ Rezept“.'}</p>`;
  return `<ul class="liste">${l.map(r => `<li><button data-act="rezept" data-id="${r.id}"><span class="rtitel">${esc(r.name)}</span><span class="rsub">${esc([r.groesse && 'Für ' + r.groesse, r.zeit].filter(Boolean).join(' · ') || 'ohne Größe und Zeit')}</span></button></li>`).join('')}</ul>`;
}
function rezepteSeite() {
  return `<input class="suche" type="search" placeholder="Rezept oder Zutat suchen" value="${esc(rsuche)}" data-input="rsuche">
    <div id="rlist">${rezeptListe()}</div>
    <button class="primary" data-act="form" data-n="rezeptForm">+ Rezept</button>`;
}
function rezeptAnsicht(v) {
  const r = R(v.id); if (!r) { view = null; return tabAnsicht(); }
  return { titel: r.name, sub: r.zeit || '', html: `
    <div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button>
      <div class="knopfreihe"><button class="ghost klein" data-act="form" data-n="rezeptForm" data-id="${r.id}">Bearbeiten</button></div></div>
    ${groesseKarte(r)}
    <section class="card"><h3>Zubereitung</h3><div class="text hand">${esc(r.schritte).replace(/\n/g, '<br>') || '–'}</div></section>
    ${r.notiz ? `<section class="card"><h3>Notiz</h3><p>${esc(r.notiz).replace(/\n/g, '<br>')}</p></section>` : ''}
    <div class="knopfreihe"><button class="ghost gefahr" data-act="rezept-loeschen" data-id="${r.id}">Rezept löschen</button></div>` };
}
function lagerSeite() {
  const liste = [...S.lager].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return `${liste.length ? `<ul class="liste">${liste.map(l => {
    const knapp = zahl(l.bestand) < zahl(l.min);
    return `<li class="lager${knapp ? ' knapp' : ''}"><div class="lrow">
      <button class="lname" data-act="form" data-n="lagerForm" data-id="${l.id}"><span class="rtitel">${esc(l.name)}</span>
      <span class="rsub">${fmtN(l.bestand)} ${esc(l.einheit || '')} · Min. ${fmtN(l.min)} · ${eur(l.preis)} je Einh.</span></button>
      <div class="menge"><button class="ghost klein" data-act="lager-add" data-id="${l.id}" data-d="-1">−</button>
      <button class="ghost klein" data-act="lager-add" data-id="${l.id}" data-d="1">+</button></div></div></li>`;
  }).join('')}</ul>` : '<p class="hinweis">Noch kein Material erfasst.</p>'}
    <button class="primary" data-act="form" data-n="lagerForm">+ Material</button>`;
}
function anfragenSeite() {
  const liste = [...S.anfragen].sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
  return `${liste.length ? `<ul class="liste">${liste.map(a => `<li><button data-act="anfrage" data-id="${a.id}">
    <span class="rtitel">${esc(a.name)}${a.motiv ? ' · ' + esc(a.motiv) : ''}</span>
    <span class="rsub">${a.termin ? 'Wunsch ' + datumDE(a.termin) : ''}${a.budget ? ' · Budget ' + eur(a.budget) : ''}</span>
    ${chip(a.status || 'neu', 'st-' + (a.status || 'neu'))}</button></li>`).join('')}</ul>` : '<p class="hinweis">Noch keine Anfragen.</p>'}
    <button class="primary" data-act="form" data-n="anfrageForm">+ Anfrage eintragen</button>`;
}
function anfrageAnsicht(v) {
  const a = A(v.id); if (!a) { view = null; return tabAnsicht(); }
  return { titel: a.name, sub: a.motiv || '', html: `
    <div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button>
      <div class="knopfreihe"><button class="ghost klein" data-act="form" data-n="anfrageForm" data-id="${a.id}">Bearbeiten</button></div></div>
    <section class="card"><div class="zeile-l"><span>Kontakt</span><span>${esc(a.kontakt) || '–'}</span></div>
      <div class="zeile-l"><span>Wunschtermin</span><span>${datumDE(a.termin) || '–'}</span></div>
      <div class="zeile-l"><span>Größe</span><span>${esc(a.groesse) || '–'}</span></div>
      <div class="zeile-l"><span>Budget</span><span>${a.budget ? eur(a.budget) : '–'}</span></div>
      <p>${esc(a.notiz || '')}</p></section>
    ${a.projektId ? '' : `<button class="primary" data-act="anfrage-projekt" data-id="${a.id}">In Projekt umwandeln</button>`}
    <div class="knopfreihe">
      <button class="ghost" data-act="anfrage-status" data-id="${a.id}" data-s="angenommen">Angenommen</button>
      <button class="ghost" data-act="anfrage-status" data-id="${a.id}" data-s="abgelehnt">Abgelehnt</button></div>` };
}
function galerieSeite() {
  const liste = [...S.galerie].sort((a, b) => (b.angelegt || '').localeCompare(a.angelegt || ''));
  const sichtbar = liste.filter(g => g.inGalerie).length;
  return `<p class="hinweis">${sichtbar} von ${liste.length} Fotos sind für die Galerie freigegeben.</p>
    ${liste.length ? `<div class="fotos grid">${liste.map(g => `<figure><img src="${esc(g.data)}" alt="${esc(g.titel || 'Foto')}">
      <figcaption><button class="ghost klein${g.inGalerie ? ' on' : ''}" data-act="foto-toggle" data-id="${g.id}">${g.inGalerie ? 'In Galerie' : 'Nicht freigegeben'}</button>
      <button class="x" data-act="foto-loeschen" data-id="${g.id}" aria-label="Löschen">×</button></figcaption></figure>`).join('')}</div>` : '<p class="hinweis">Noch keine Fotos.</p>'}
    <button class="primary" data-act="form" data-n="galerieForm">+ Foto</button>`;
}
function stundenSeite() {
  const liste = [...S.stunden].sort((a, b) => b.datum.localeCompare(a.datum));
  const summe = liste.reduce((s, x) => s + zahl(x.stunden), 0);
  return `<p class="hinweis">Gesamt ${fmtN(summe)} Std. · ${eur(summe * E().stundensatz)} bei ${eur(E().stundensatz)} je Stunde</p>
    ${liste.length ? `<ul class="liste">${liste.map(s => `<li><div class="lrow"><span class="lname"><span class="rtitel">${fmtN(s.stunden)} Std. · ${datumDE(s.datum)}</span>
      <span class="rsub">${esc(P(s.projektId) ? P(s.projektId).name : 'ohne Projekt')}${s.text ? ' · ' + esc(s.text) : ''}</span></span>
      <button class="x" data-act="stunde-loeschen" data-id="${s.id}" aria-label="Löschen">×</button></div></li>`).join('')}</ul>` : '<p class="hinweis">Noch keine Stunden.</p>'}
    <button class="primary" data-act="form" data-n="stundeForm">+ Stunden eintragen</button>`;
}
function auswertungSeite(v) {
  const jahre = [...new Set([new Date().getFullYear(), ...S.dokumente.map(d => +jahrVon(d.datum)), ...S.stunden.map(s => +jahrVon(s.datum))].filter(Boolean))].sort();
  const jahr = String(v.jahr || new Date().getFullYear());
  const rechnungen = S.dokumente.filter(d => d.art === 'rechnung');
  const bezahlt = rechnungen.filter(d => d.status === 'bezahlt' && jahrVon(d.bezahltAm) === jahr);
  const umsatz = bezahlt.reduce((s, d) => s + dokSumme(d), 0);
  const offen = rechnungen.filter(d => d.status === 'offen' && jahrVon(d.datum) === jahr).reduce((s, d) => s + dokSumme(d), 0);
  const material = S.projekte.filter(p => ['Fertig', 'Geliefert'].includes(p.status) && jahrVon(p.termin) === jahr).reduce((s, p) => s + sumPos(p.positionen), 0);
  const std = S.stunden.filter(s => jahrVon(s.datum) === jahr).reduce((s, x) => s + zahl(x.stunden), 0);
  const gewinn = umsatz - material;
  const monate = Array.from({ length: 12 }, (_, m) => bezahlt.filter(d => +String(d.bezahltAm).slice(5, 7) === m + 1).reduce((s, d) => s + dokSumme(d), 0));
  const spitze = Math.max(...monate);
  const diagramm = spitze > 0 ? `<section class="card"><h3>Umsatz je Monat</h3><div class="monate">${monate.map((x, m) => {
    const name = new Date(2026, m, 1).toLocaleDateString('de-DE', { month: 'short' });
    return `<div title="${name}: ${eur(x)}"><i style="height:${Math.round(x / spitze * 100)}%"></i><span>${name.slice(0, 1)}</span></div>`;
  }).join('')}</div><p class="hinweis">Stärkster Monat: ${new Date(2026, monate.indexOf(spitze), 1).toLocaleDateString('de-DE', { month: 'long' })} mit ${eur(spitze)}.</p></section>` : '';
  return { titel: 'Auswertung', sub: 'Jahr ' + jahr, html: `
    <div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button>
      <select class="jahr" data-act="jahr">${jahre.map(j => `<option${String(j) === jahr ? ' selected' : ''}>${j}</option>`).join('')}</select></div>
    <div class="kacheln">
      <div class="kachel"><span class="k-zahl">${eur(umsatz)}</span><span class="k-label">Bezahlt (Umsatz)</span></div>
      <div class="kachel"><span class="k-zahl">${eur(offen)}</span><span class="k-label">Noch offen</span></div>
      <div class="kachel"><span class="k-zahl">${eur(material)}</span><span class="k-label">Material</span></div>
      <div class="kachel"><span class="k-zahl">${fmtN(std)} Std.</span><span class="k-label">Arbeitszeit</span></div>
    </div>
    ${diagramm}
    <section class="card"><div class="zeile-l gross"><span>Grob: Umsatz minus Material</span><span>${eur(gewinn)}</span></div>
      <p class="hinweis">Ohne Steuer, Versicherungen und Lohn für deine Stunden. Für die Steuer bitte mit deiner Steuerberatung abstimmen.</p></section>
    <div class="knopfreihe"><button class="ghost" data-act="csv-rechnungen" data-jahr="${jahr}">Rechnungen (CSV)</button>
      <button class="ghost" data-act="csv-stunden" data-jahr="${jahr}">Stunden (CSV)</button></div>` };
}
function einstellungenSeite() {
  const e = E();
  return { titel: 'Einstellungen', html: kopf('') + formHtml({
    kind: 'einstellungen', id: null, werte: e,
    felder: [
      { k: 'firma', l: 'Firmenname', req: true }, { k: 'inhaber', l: 'Inhaberin' },
      { k: 'adresse', l: 'Adresse (für Rechnungen)', t: 'area', rows: 2 },
      { k: 'kontakt', l: 'Kontakt (Mail, Telefon)' }, { k: 'steuernummer', l: 'Steuernummer (falls vorhanden)' },
      { k: 'stundensatz', l: 'Stundensatz in €', t: 'num' }, { k: 'aufschlag', l: 'Standard-Aufschlag in %', t: 'num' },
      { k: 'zahlungsziel', l: 'Zahlungsziel in Tagen', t: 'num' }, { k: 'mahnfrist', l: 'Mahnfrist: Erinnerung vorschlagen nach Tagen Verzug', t: 'num' },
      { k: 'kleinunternehmer', l: 'Kleinunternehmer (keine USt auf der Rechnung)', t: 'check' },
      { k: 'mwst', l: 'Mehrwertsteuer in % (nur ohne Kleinunternehmer, gilt für neue Angebote und Rechnungen)', t: 'num' },
      { k: 'zahlungshinweis', l: 'Zahlungshinweis auf der Rechnung (Bankverbindung)', t: 'area', rows: 3 },
      { k: 'heuteTermine', l: 'Heute zeigen: Termine und Lieferungen von heute', t: 'check' },
      { k: 'heuteFrueher', l: 'Heute zeigen: Noch offen von früher', t: 'check' },
      { k: 'heuteUeberfaellig', l: 'Heute zeigen: Überfällige Zahlungen', t: 'check' },
      { k: 'heuteAnfragen', l: 'Heute zeigen: Neue Anfragen', t: 'check' }
    ] }) };
}

/* ---------- Formular speichern ---------- */
const LISTEN = { projekte: 'projekte', dokumente: 'dokumente', stunden: 'stunden', planer: 'planer', rezepte: 'rezepte', lager: 'lager', anfragen: 'anfragen', galerie: 'galerie' };
async function formSenden(f) {
  const kind = f.dataset.kind, id = f.dataset.id || null;
  const werte = {};
  f.querySelectorAll('[name]').forEach(el => {
    if (el.type === 'file') return;
    if (el.type === 'checkbox') werte[el.name] = el.checked;
    else if (el.dataset.t === 'num') werte[el.name] = el.value.trim() === '' ? null : zahl(el.value);
    else werte[el.name] = el.value.trim();
  });
  Object.keys(werte).forEach(k => { if (/Id$/.test(k) && werte[k] === '') werte[k] = null; });
  if (kind === 'einstellungen') {
    ['stundensatz', 'aufschlag', 'zahlungsziel', 'mwst'].forEach(k => { if (werte[k] == null) delete werte[k]; });   // leer = alter Wert
    if (werte.mwst < 0 || werte.mwst > 100) delete werte.mwst;
    Object.assign(E(), werte); speichern(); toast('Einstellungen gespeichert.'); return zurueck();
  }
  const pos = f.querySelector('#pos-liste');
  if (pos) werte.positionen = [...pos.querySelectorAll('.posrow')].map(r => ({
    name: r.querySelector('[data-f=name]').value.trim(),
    menge: zahl(r.querySelector('[data-f=menge]').value) || 1,
    einheit: r.querySelector('[data-f=einheit]').value.trim(),
    preis: zahl(r.querySelector('[data-f=preis]').value)
  })).filter(p => p.name || p.preis);   // Zeile mit Preis, aber ohne Namen nicht still verwerfen
  if (kind === 'galerie') {
    const file = f.querySelector('input[type=file]').files[0];
    if (file) {
      try { werte.data = await komprimieren(file, 900, 0.6); }
      catch (err) { return toast('Das Foto konnte nicht gelesen werden.'); }
    } else if (!id) return toast('Bitte ein Foto wählen.');
  }
  if (kind === 'dokumente') {
    if (werte.nr && S.dokumente.some(d => d.id !== id && d.nr === werte.nr) && !confirm(`Die Nummer ${werte.nr} gibt es schon. Trotzdem speichern?`)) return;
    if (!werte.nr) werte.nr = naechsteNr(werte.art);
    if (werte.status === 'bezahlt' && !werte.bezahltAm) werte.bezahltAm = heute();
    // Von „Bezahlt“ zurück auf „Offen“: altes Zahlungsdatum entfernen, sonst steht es weiter in der CSV-Datei
    if (werte.status === 'offen' && id && D(id) && D(id).status === 'bezahlt') werte.bezahltAm = '';
    if (werte.art === 'angebot') delete werte.zahlungsziel;
  }
  if (kind === 'anfragen' && !id && !werte.status) werte.status = 'neu';
  const liste = S[kind];
  const obj = id ? finde(liste, id) : null;
  if (kind === 'dokumente' && !obj) werte.mwst = E().mwst;
  if (obj) Object.assign(obj, werte);
  else liste.push({ id: uid(), angelegt: new Date().toISOString(), ...werte });
  if (!speichern()) { if (!obj) liste.pop(); return; }
  toast('Gespeichert.');
  zurueck();
}

/* ---------- Ereignisse ---------- */
function anfrageZuProjekt(a) {
  const p = { id: uid(), name: a.motiv || 'Auftrag ' + a.name, kunde: a.name, kundeKontakt: a.kontakt, termin: a.termin || '', status: 'Planung', positionen: [], notiz: a.notiz || '', angelegt: heute() };
  S.projekte.push(p); a.projektId = p.id; a.status = 'angenommen';
  speichern(); return p;
}
function angebotAusProjekt(p) {
  const k = kalk(p);
  const pos = (p.positionen || []).map(x => ({ ...x }));
  if (k.std > 0) pos.push({ name: 'Arbeitszeit', menge: k.std, einheit: 'Std.', preis: E().stundensatz });
  const basis = k.mat + k.arbeit;
  const aufschl = k.verkauf - basis;
  if (aufschl > 0.005) pos.push({ name: 'Gestaltung & Aufschlag', menge: 1, einheit: '', preis: Math.round(aufschl * 100) / 100 });
  const d = { id: uid(), art: 'angebot', nr: naechsteNr('angebot'), datum: heute(), kunde: p.kunde || '', kundeAdresse: '', projektId: p.id, status: 'entwurf', mwst: E().mwst, positionen: pos, angelegt: heute() };
  S.dokumente.push(d); speichern(); return d;
}
// Kopie eines Dokuments mit neuer Nummer: Angebote als Entwurf, Rechnungen offen
function kopieDokument(d) {
  const k = { id: uid(), art: d.art, nr: naechsteNr(d.art), datum: heute(), kunde: d.kunde || '', kundeAdresse: d.kundeAdresse || '', projektId: d.projektId || null,
    status: d.art === 'angebot' ? 'entwurf' : 'offen', mwst: E().mwst, positionen: (d.positionen || []).map(x => ({ ...x })), angelegt: heute() };
  if (d.art === 'rechnung') k.zahlungsziel = E().zahlungsziel;
  S.dokumente.push(k); speichern(); return k;
}
function kopieAlsRechnung(d) {
  const r = { id: uid(), art: 'rechnung', nr: naechsteNr('rechnung'), datum: heute(), kunde: d.kunde, kundeAdresse: d.kundeAdresse, projektId: d.projektId || null, status: 'offen', zahlungsziel: E().zahlungsziel, mwst: dokMwst(d), positionen: (d.positionen || []).map(x => ({ ...x })), angelegt: heute() };
  S.dokumente.push(r); speichern(); return r;
}
function erinnerungsText(d) {
  const e = E();
  return `Liebe/r ${d.kunde},\n\nzu unserer Rechnung ${d.nr} vom ${datumDE(d.datum)} über ${eur(E().kleinunternehmer ? dokSumme(d) : dokBrutto(d))} ist laut unseren Unterlagen noch kein Zahlungseingang verzeichnet. Die Zahlung war bis zum ${datumDE(faelligAm(d))} fällig.\n\nFalls sich das überschnitten hat, betrachte diese Nachricht bitte als gegenstandslos. Andernfalls bitten wir um Überweisung.\n\nHerzliche Grüße\n${e.inhaber || e.firma}`;
}
function jsonExport() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'lougenuss-cockpit-' + heute() + '.json'; a.click();
}
function csv(name, zeilen) {
  const text = '﻿' + zeilen.map(z => z.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name + '.csv'; a.click();
}

document.addEventListener('click', e => {
  const tb = e.target.closest('.tabbar button');
  if (tb) { if (verwerfen()) gotoTab(tb.dataset.tab); return; }
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act, id = t.dataset.id;
  // Ein zweiter Tipp direkt nach dem Seitenwechsel trifft sonst den Knopf darunter
  if (['dok-bezahlt', 'in-rechnung', 'kopie', 'angebot-aus-projekt'].includes(a) && Date.now() - navZeit < 500) return;
  switch (a) {
    case 'zurueck': return verwerfen() ? zurueck() : undefined;
    case 'seite': if (t.dataset.filter) dokFilter = t.dataset.filter; return gehe({ n: t.dataset.n });
    case 'form': {
      const v = { n: t.dataset.n, id: id || null, art: t.dataset.art, projektId: t.dataset.pid || null };
      return gehe(v);
    }
    case 'projekt': return gehe({ n: 'projekt', id });
    case 'dok': return gehe({ n: 'dok', id });
    case 'rezept': return gehe({ n: 'rezept', id });
    case 'anfrage': return gehe({ n: 'anfrage', id });
    case 'projfilter': projFilter = t.dataset.wert; return render();
    case 'dokfilter': dokFilter = t.dataset.wert; return render();
    case 'poszu': ungespeichert = true; document.getElementById('pos-liste').insertAdjacentHTML('beforeend', posRow()); return;
    case 'posweg': ungespeichert = true; t.closest('.posrow').remove(); return;
    case 'drucken': return window.print();
    case 'erinnern': { const d = D(id); if (d) kopieren(erinnerungsText(d)); return; }
    case 'angebot-aus-projekt': {
      const p = P(id); if (!p) return;
      const d = angebotAusProjekt(p); toast('Angebot angelegt.'); return gehe({ n: 'dok', id: d.id });
    }
    case 'kopie': { const d = D(id); if (!d) return; const k = kopieDokument(d); toast('Kopie angelegt.'); return gehe({ n: 'dok', id: k.id }); }
    case 'in-rechnung': { const d = D(id); if (!d) return; const r = kopieAlsRechnung(d); toast('Rechnung angelegt.'); return gehe({ n: 'dok', id: r.id }); }
    case 'dok-bezahlt': { const d = D(id); if (!d) return; d.status = 'bezahlt'; d.bezahltAm = heute(); const ok = speichern();
      const weiter = () => { if (ok) toast('Als bezahlt markiert.'); if (view && view.n === 'dok' && view.id === id) render(); };
      // Abschluss-Moment: Ring schließt sich zum Haken, dann erst die neue Ansicht
      if (!ok || !window.Feinschliff) return weiter();
      t.disabled = true; Feinschliff.ring(t).haken(350).then(weiter); return; }
    case 'dok-loeschen': { const d = D(id); if (!d || !confirm(`${d.nr} wirklich löschen?`)) return; S.dokumente = S.dokumente.filter(x => x.id !== id); speichern(); view = null; stapel = []; return render(); }
    case 'projekt-loeschen': { const p = P(id); if (!p || !confirm(`Projekt „${p.name}“ löschen? Stunden und Planer-Einträge bleiben, verlieren aber die Zuordnung.`)) return; S.projekte = S.projekte.filter(x => x.id !== id); S.planer.forEach(x => { if (x.projektId === id) x.projektId = null; }); S.stunden.forEach(x => { if (x.projektId === id) x.projektId = null; }); speichern(); view = null; stapel = []; return render(); }
    case 'stunde-loeschen': { if (!confirm('Eintrag löschen?')) return; S.stunden = S.stunden.filter(x => x.id !== id); speichern(); return render(); }
    case 'plan-toggle': { const x = finde(S.planer, id); if (x) { x.erledigt = !x.erledigt; speichern(); render(true); if (x.erledigt) { const b = document.querySelector(`[data-act="plan-toggle"][data-id="${id}"]`); if (b) b.classList.add('pop'); toast('Erledigt'); } } return; }
    case 'plan-loeschen': { if (!confirm('Eintrag löschen?')) return; S.planer = S.planer.filter(x => x.id !== id); speichern(); return view && view.n === 'planerForm' ? zurueck() : render(); }
    case 'kal-plan': { const x = finde(S.planer, id); if (x) inKalender([alsKalender(x, 'lougenuss-plan-' + id)], 'Termin'); return; }
    case 'kal-projekt': { const x = lieferungen().find(y => y.lieferung === id); if (x) inKalender([alsKalender(x, 'lougenuss-lieferung-' + id)], 'Lieferung'); return; }
    case 'kal-alle': inKalender(kalenderListe(), 'Lougenuss Termine'); return;
    case 'lager-add': { const l = L(id); if (!l) return; l.bestand = Math.max(0, zahl(l.bestand) + zahl(t.dataset.d)); speichern(); return render(true); }
    case 'rezept-loeschen': { if (!confirm('Rezept wirklich löschen?')) return; S.rezepte = S.rezepte.filter(x => x.id !== id); speichern(); view = null; stapel = []; return render(); }
    case 'anfrage-projekt': { const aa = A(id); if (!aa) return; const p = anfrageZuProjekt(aa); toast('Projekt angelegt.'); return gehe({ n: 'projekt', id: p.id }); }
    case 'anfrage-status': { const aa = A(id); if (!aa) return; aa.status = t.dataset.s; speichern(); toast('Status geändert.'); return render(); }
    case 'foto-toggle': { const g = G(id); if (g) { g.inGalerie = !g.inGalerie; speichern(); render(); } return; }
    case 'foto-loeschen': { if (!confirm('Foto löschen?')) return; S.galerie = S.galerie.filter(x => x.id !== id); speichern(); return render(); }
    case 'export': return jsonExport();
    case 'import-json': return document.getElementById('json-datei').click();
    case 'csv-rechnungen': {
      const jahr = t.dataset.jahr;
      const zeilen = [['Nummer', 'Datum', 'Kunde', 'Status', 'Betrag netto', 'Bezahlt am']];
      S.dokumente.filter(d => d.art === 'rechnung' && jahrVon(d.datum) === jahr).forEach(d => zeilen.push([d.nr, d.datum, d.kunde, statusText(d), fmtN(dokSumme(d)), d.bezahltAm || '']));
      return csv('rechnungen-' + jahr, zeilen);
    }
    case 'csv-stunden': {
      const jahr = t.dataset.jahr;
      const zeilen = [['Datum', 'Stunden', 'Projekt', 'Tätigkeit']];
      S.stunden.filter(s => jahrVon(s.datum) === jahr).forEach(s => zeilen.push([s.datum, fmtN(s.stunden), P(s.projektId) ? P(s.projektId).name : '', s.text || '']));
      return csv('stunden-' + jahr, zeilen);
    }
    case 'abmelden': if (window.Cloud) Cloud.logout(); return;
    case 'alles-loeschen': {
      if (!confirm('Wirklich ALLE Daten löschen? Das gilt auch für die Cloud und damit für alle Geräte. Vorher lieber ein Backup speichern.')) return;
      if (!confirm('Bist du sicher? Das lässt sich nicht rückgängig machen.')) return;
      S = leer(); speichern(); view = null; stapel = []; toast('Alles gelöscht.'); return render();
    }
  }
});

document.addEventListener('change', e => {
  if (e.target.dataset.act === 'jahr') return render2(e.target.value);
  if (e.target.id === 'json-datei') {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    f.text().then(txt => {
      const d = JSON.parse(txt);
      if (!d || !d.einstellungen || !Array.isArray(d.dokumente)) throw new Error('falsch');
      if (!confirm('Die aktuellen Daten durch das Backup ersetzen? Das gilt auch für die Cloud.')) return;
      const b = leer(); S = ordnen(Object.assign(b, d, { einstellungen: Object.assign(b.einstellungen, d.einstellungen) }));
      speichern(); view = null; stapel = []; render(); toast('Backup eingespielt.');
    }).catch(() => toast('Diese Datei ist kein Cockpit-Backup.'));
  }
});
function render2(jahr) {
  const r = auswertungSeite({ jahr });
  document.getElementById('title').textContent = r.titel;
  document.getElementById('subtitle').textContent = r.sub || '';
  document.getElementById('view').innerHTML = r.html;
}

document.addEventListener('input', e => {
  if (e.target.closest && e.target.closest('#eingabe')) ungespeichert = true;
  if (e.target.dataset && e.target.dataset.input === 'rsuche') {
    rsuche = e.target.value;
    document.getElementById('rlist').innerHTML = rezeptListe();
  }
});

document.addEventListener('submit', e => {
  if (e.target.id !== 'eingabe') return;
  e.preventDefault();
  if (sendet) return;
  // novalidate: Pflichtfelder selbst prüfen, sonst entstehen Einträge ohne Name oder Datum
  const leerFeld = [...e.target.querySelectorAll('[required]:not([type=file])')].find(el => !el.value.trim());
  if (leerFeld) { leerFeld.focus(); return toast('Bitte ausfüllen: ' + leerFeld.closest('label').firstChild.textContent.trim()); }
  sendet = true; formSenden(e.target).finally(() => { sendet = false; });
});

render();
