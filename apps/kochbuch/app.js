'use strict';
/* Kochbuch: Rezepte nach Gerät, Screenshot-Import, Notizen, Fotos. Daten lokal (localStorage) und per gruppe.js in der Gruppe. */

const KEY = 'kochbuch-v1';
const STANDARD_GERAETE = [['airfryer', 'Airfryer'], ['pfanne', 'Pfanne'], ['topf', 'Topf'], ['backofen', 'Backofen'],
  ['milch', 'Milchmaschine'], ['duerr', 'Dörrautomat'], ['mixer', 'Mixer']];

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const jetzt = () => new Date().toISOString();
const vonText = v => v && v !== 'Unbekannt' ? esc(v) + ', ' : '';
const datum = iso => iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : '';
const multi = (n, ein, mehr) => n + ' ' + (n === 1 ? ein : mehr);
function autorName() {
  const n = localStorage.getItem('kochbuch.name') || '';
  return n || 'Unbekannt';
}

function leer() {
  return ekErgaenzen({
    geraete: STANDARD_GERAETE.map(([id, name]) => ({ id: 'g-' + id, name })),
    rezepte: [], importe: [], einstellungen: { schrift: 'hand' }
  });
}
function laden() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.rezepte) && Array.isArray(d.geraete)) {
      d.importe = d.importe || [];
      d.einstellungen = d.einstellungen || { schrift: 'hand' };
      return ekErgaenzen(heil(d));
    }
  } catch (e) { /* kaputt oder leer: neu anlegen */ }
  return leer();
}
let S = laden();
/* Rezepte aus alten Ständen oder Backups können Listen vermissen; ohne sie bliebe die Seite leer */
/* Nummern und Tage landen ungeschützt im HTML: Zeichen, die daraus ausbrechen könnten, fliegen raus (echte Werte haben keine) */
function idsHeil(o) {
  const rein = v => typeof v === 'string' ? v.replace(/["'<>&`]/g, '') : v;
  if (!o || typeof o !== 'object') return;
  for (const k in o) {
    if (k === 'id' || k === 'rid') o[k] = rein(o[k]);
    else if (k === 'geraete' && Array.isArray(o[k])) o[k] = o[k].map(v => (idsHeil(v), rein(v)));
    else idsHeil(o[k]);
  }
}
function heil(d) {
  idsHeil(d);
  if (d.woche && typeof d.woche === 'object') Object.keys(d.woche).forEach(tag => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tag)) { delete d.woche[tag]; return; }
    (Array.isArray(d.woche[tag]) ? d.woche[tag] : []).forEach(x => { if (x && typeof x.portionen === 'string') x.portionen = x.portionen.replace(/["'<>&`]/g, ''); });
  });
  d.rezepte = d.rezepte.filter(r => r && typeof r === 'object');
  d.rezepte.forEach(r => { r.titel = String(r.titel || 'Ohne Namen'); ['geraete', 'notizen', 'fotos'].forEach(k => { if (!Array.isArray(r[k])) r[k] = []; }); });
  return d;
}

function speichern() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { setTimeout(() => toast('Nicht gespeichert: Der Speicher ist voll. Bitte Fotos oder Screenshots entfernen.'), 0); }   // nach der Erfolgsmeldung, sonst überdeckt sie die Warnung
}

let toastT;
function toast(text, actLabel, actFn) {
  const t = document.getElementById('toast');
  t.textContent = text;
  t.classList.toggle('has-action', !!actFn);
  if (actFn) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 't-act'; b.textContent = actLabel;
    b.onclick = () => { t.classList.remove('show', 'has-action'); clearTimeout(toastT); actFn(); };
    t.append(b);
  }
  t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show', 'has-action'), actFn ? 5000 : 2800);
}
/* Kleine Linien-Symbole für die Standardgeräte; eigene Geräte bekommen einen Löffel. */
const GSYM = {
  'g-airfryer': '<rect x="5" y="3" width="14" height="18" rx="4"/><path d="M5 13h14M10 17h4"/><circle cx="12" cy="8" r="2"/>',
  'g-pfanne': '<circle cx="10" cy="13" r="6"/><path d="M15.5 10.5L21 6"/>',
  'g-topf': '<path d="M5 10h14v5a5 5 0 01-5 5h-4a5 5 0 01-5-5z"/><path d="M3 11h2M19 11h2M9 7h6"/>',
  'g-backofen': '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="6" y="10" width="12" height="7" rx="1"/><path d="M7 7h1M11 7h1"/>',
  'g-milch': '<path d="M8 3h8l-1 4v12a2 2 0 01-2 2h-2a2 2 0 01-2-2V7z"/><path d="M9 12h6"/>',
  'g-duerr': '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M7 8h10M7 12h10M7 16h10"/>',
  'g-mixer': '<path d="M7 3h10l-2 10H9z"/><path d="M8 17h8l1 4H7z"/><path d="M12 13v4"/>',
};
const gSymbol = id => `<svg class="gsym" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GSYM[id] || '<path d="M12 21v-9"/><ellipse cx="12" cy="7" rx="4" ry="5"/>'}</svg>`;
let richtung = '';   /* 'vor', 'zurueck' oder 'tab' für die Übergangs-Animation */

/* Bild verkleinern und als JPEG-Text speichern (spart Platz im Gratis-Speicher). */
function komprimieren(file, maxSeite, qualitaet) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const f = Math.min(1, maxSeite / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', qualitaet));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild nicht lesbar')); };
    img.src = url;
  });
}

/* ---------- Navigation ---------- */
let tab = 'geraete';
window.gruppeBeschaeftigt = () => !!view;   // offenes Rezept nicht durch einen Abgleich schließen (gruppe.js)
let view = null;          /* null = Reiter-Ansicht, sonst {name, id, geraet, importId} */
let stapel = [];          /* Verlauf für Zurück */
let suche = '';
let schnell = false; /* Filter: nur Rezepte bis 30 Minuten */
/* Minuten aus Angaben wie „25 Min“ oder „1 Std 10 Min“; unbekannt = null */
function zeitMinuten(z) {
  const s = String(z || '');
  const nums = [...s.matchAll(/\d+/g)].map(m => Number(m[0]));
  if (!nums.length) return null;
  const std = s.match(/(\d+(?:[.,]\d+)?)\s*(?:Std|h\b|Stunde)/i);
  if (std) return Math.round(Number(std[1].replace(',', '.')) * 60) + Number((s.slice(std.index + std[0].length).match(/\d+/) || [0])[0]);
  return nums[0];
}
const portion = {};       /* gewählte Portionen je Rezept, nur für die Ansicht, nichts wird am Rezept geändert */

/* Beim Kochen: erledigte Schritte durchstreichen und das Display wach halten (nur für diese Sitzung) */
const fertig = new Set();
let wach = null;
async function wachSchalten(an = !wach) {
  if (!an) { const w = wach; wach = null; if (w && w.release) w.release().catch(() => {}); }
  else {
    try { wach = await navigator.wakeLock.request('screen'); }
    catch (e) { toast('Das geht gerade nicht (Stromsparmodus?).'); return; }
  }
  const b = document.querySelector('[data-act="wach"]');
  if (b) { b.classList.toggle('an', !!wach); b.setAttribute('aria-pressed', String(!!wach)); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wach) wachSchalten(true); });
document.addEventListener('click', e => {
  const li = e.target.closest('[data-schritt]'); if (!li) return;
  const k = li.dataset.schritt;
  if (fertig.has(k)) fertig.delete(k); else fertig.add(k);
  li.classList.toggle('fertig', fertig.has(k));
  kochstandZeigen(li.closest('ol'));
});
/* Wie weit ist das Essen? Balken über den Schritten, am Ende ein kleiner Abschluss */
const HAKEN = '<svg class="haken" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7 12.4l3.4 3.4L17 9" pathLength="1"/></svg>';
const standText = (n, von) => n === von ? `${HAKEN}<b>Fertig. Guten Appetit!</b>` : `<b>${n} von ${von}</b> Schritten geschafft`;
function kochstandZeigen(ol) {
  const el = ol?.previousElementSibling; if (!el?.classList.contains('kochstand')) return;
  const alle = ol.children.length, n = ol.querySelectorAll('.fertig').length;
  el.classList.toggle('voll', n === alle);
  el.querySelector('i').style.width = n / alle * 100 + '%';
  el.querySelector('p').innerHTML = standText(n, alle);
}

const geraet = id => S.geraete.find(g => g.id === id);
const rezept = id => S.rezepte.find(r => r.id === id);
const nachTitel = (a, b) => a.titel.localeCompare(b.titel, 'de');

function gehe(v) { if (view) stapel.push(view); view = v; richtung = 'vor'; window.scrollTo(0, 0); render(); }
function zurueck() { view = stapel.pop() || null; richtung = 'zurueck'; window.scrollTo(0, 0); render(); }

/* Angefangener Text bleibt stehen, wenn dieselbe Ansicht neu gezeichnet wird (z. B. Portionen, Mahlzeit, Abhaken) */
const TIPPFELDER = '#neue-notiz, #plan-frei, #heute-vorrat-in, [id^="ek-in-"], [id^="ek-menge-"]';
let gezeichnet = null;
function render() {
  const hier = view || tab, getippt = gezeichnet === hier ? [...document.querySelectorAll(TIPPFELDER)].filter(x => x.value).map(x => [x.id, x.value]) : [];
  if (wach && !(view && view.name === 'rezept')) wachSchalten(false);
  /* Urlaubsgruppe: nur Einkauf (ihre Liste) und Mehr (Gruppen zum Wechseln) */
  const urlaubModus = S.modus === 'urlaub';
  document.body.classList.toggle('modus-urlaub', urlaubModus);
  if (urlaubModus && tab !== 'einkauf' && tab !== 'mehr') tab = 'einkauf';
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const { titel, html } = view ? ansicht(view) : tabAnsicht();
  document.getElementById('title').textContent = titel;
  document.getElementById('subtitle').textContent = '';
  /* Im Rezept steht der Titel groß in Handschrift, der Kopf bleibt dann leer */
  document.querySelector('.top').classList.toggle('leise', !!(view && view.name === 'rezept'));
  const el = document.getElementById('view');
  el.innerHTML = html;
  gezeichnet = view || tab;
  getippt.forEach(([id, wert]) => { const x = document.getElementById(id); if (x) x.value = wert; });
  el.classList.remove('enter', 'vor', 'zurueck', 'tab');
  if (richtung) {
    [...el.children].forEach((c, i) => c.style.setProperty('--i', i));
    el.querySelectorAll('.liste > li, .raster > *').forEach((c, i) => c.style.setProperty('--i', i + 1));
    void el.offsetWidth; el.classList.add('enter', richtung);
  }
  richtung = '';
}

function tabAnsicht() {
  if (tab === 'heute') return heuteTab();
  if (tab === 'einkauf') return einkaufTab();
  if (tab === 'geraete') return { titel: 'Geräte', html: geraeteListe() };
  if (tab === 'rezepte') return { titel: 'Rezepte', html: rezepteListe() };
  if (tab === 'ideen') return { titel: 'Ideen', html: ideenListe() };
  if (tab === 'einfuegen') return { titel: 'Einfügen', html: importListe() };
  return { titel: 'Mehr', html: mehrSeite() };
}
function ansicht(v) {
  if (v.name === 'geraet') return geraetAnsicht(v.id);
  if (v.name === 'rezept') return rezeptAnsicht(v.id);
  if (v.name === 'ideen-geraet') return ideenGeraetAnsicht(v.id);
  if (v.name === 'idee') return ideeAnsicht(v);
  if (v.name === 'plan-neu') return planNeuAnsicht(v);
  if (v.name === 'plan-einkauf') return planEinkaufAnsicht(v);
  if (v.name === 'plan-zutaten') return planZutatenAnsicht(v);
  if (v.name === 'rezept-einkauf') return rezeptEinkaufAnsicht(v);
  return editAnsicht(v);
}

/* ---------- Bausteine ---------- */
function rezeptZeilen(liste) {
  return `<ul class="liste">${liste.map(r => `<li><button data-act="rezept" data-id="${r.id}">
    <span class="rtitel">${esc(r.titel)}</span>
    <span class="rsub">${r.geraete.map(id => geraet(id)).filter(Boolean).map(g => esc(g.name)).join(' · ')}</span>
  </button></li>`).join('')}</ul>`;
}

/* ---------- Geräte ---------- */
function geraeteListe() {
  const karten = S.geraete.map(g => {
    const n = S.rezepte.filter(r => r.geraete.includes(g.id)).length;
    return `<button class="gkarte" data-act="geraet" data-id="${g.id}">
      ${gSymbol(g.id)}<span class="gname">${esc(g.name)}</span><span class="gzahl">${multi(n, 'Rezept', 'Rezepte')}</span></button>`;
  }).join('');
  return `<div class="kopfbild" role="img" aria-label="Unser Kochbuch"></div><div class="raster">${karten}<button class="gkarte neu" data-act="geraet-neu">+ Gerät</button></div>
    <p class="hinweis">Tippe ein Gerät an, um seine Rezepte zu sehen. Ein Rezept kann auch mehreren Geräten gehören (z. B. Mixer und Topf).</p>`;
}

function geraetAnsicht(id) {
  const g = geraet(id);
  if (!g) { view = null; return tabAnsicht(); }
  const liste = S.rezepte.filter(r => r.geraete.includes(id)).sort(nachTitel);
  return { titel: g.name, html: `
    <div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button>
      <div class="knopfreihe"><button class="ghost klein" data-act="geraet-umbenennen" data-id="${id}">Umbenennen</button>
      <button class="ghost klein gefahr" data-act="geraet-loeschen" data-id="${id}">Löschen</button></div></div>
    ${liste.length ? rezeptZeilen(liste) : `<div class="leer">${gSymbol(id)}<b>Noch keine Rezepte für ${esc(g.name)}</b><br>Leg unten eins an oder hol dir eins aus den Ideen.</div>`}
    <button class="primary" data-act="rezept-neu" data-geraet="${id}">+ Rezept für ${esc(g.name)}</button>` };
}

/* ---------- Alle Rezepte ---------- */
function gefiltert() {
  const q = suche.trim().toLowerCase();
  return S.rezepte.filter(r => (!q || r.titel.toLowerCase().includes(q) || (r.zutaten || '').toLowerCase().includes(q)) && (!schnell || (zeitMinuten(r.zeit) ?? Infinity) <= 30)).sort(nachTitel);
}
function rezeptInhalt() {
  const liste = gefiltert();
  return liste.length ? rezeptZeilen(liste) : (S.rezepte.length ? `<p class="hinweis">${suche.trim() ? `Nichts gefunden für „${esc(suche.trim())}“.` : 'Kein Rezept mit höchstens 30 Minuten. Trag bei deinen Rezepten eine Zeit ein.'}</p>`
    : `<div class="leer">${gSymbol('g-topf')}<b>Noch keine Rezepte</b><br>Leg eins an, übertrag einen Screenshot oder stöber in den Ideen.</div>`);
}
function rezepteListe() {
  return `<input class="suche" type="search" placeholder="Rezept oder Zutat suchen" value="${esc(suche)}" data-input="suche">
    <div class="knopfreihe"><button class="chip wahl ${schnell ? 'an' : ''}" data-act="schnell" aria-pressed="${schnell}">⏱ Bis 30 Min</button>${S.rezepte.length ? '<button class="chip wahl" data-act="zufall">🎲 Was koche ich heute?</button>' : ''}</div>
    <div id="rlist">${rezeptInhalt()}</div>
    <button class="primary" data-act="rezept-neu">+ Neues Rezept</button>
    <button class="ghost" data-act="zu-einfuegen">Screenshots übertragen</button>`;
}

/* ---------- Ideen (100 pro Gerät) ---------- */
function ideenListe() {
  const karten = S.geraete.map(g => {
    const n = (IDEEN[g.id] || []).length;
    return `<button class="gkarte" data-act="ideen-geraet" data-id="${g.id}">
      ${gSymbol(g.id)}<span class="gname">${esc(g.name)}</span><span class="gzahl">${n ? multi(n, 'Idee', 'Ideen') : 'Noch keine Ideen'}</span></button>`;
  }).join('');
  const offen = S.geraete.filter(g => !IDEEN[g.id]).map(g => g.name);
  const hinweis = offen.length ? `<p class="hinweis"><strong>Offen:</strong> Für ${esc(offen.join(', '))} fehlen noch Ideen. Bei der nächsten Support-Abfrage mit Claude nachreichen.</p>` : '';
  return `${hinweis}<div class="raster">${karten}</div>
    <p class="hinweis">Gerät wählen, dann gibt es Rezeptideen dafür. Ein Tipp auf eine Idee zeigt das ganze Rezept. Mit einem Knopf übernimmst du es in deine Rezepte.</p>`;
}

function ideenGeraetAnsicht(id) {
  const g = geraet(id);
  if (!g) { view = null; return tabAnsicht(); }
  const liste = IDEEN[id] || [];
  const zeilen = liste.map(t => `<li><button data-act="idee-rezept" data-id="${id}" data-titel="${esc(t)}">
    <span class="rtitel">${esc(t)}</span></button></li>`).join('');
  return { titel: 'Ideen: ' + g.name, html: `
    <div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button></div>
    ${liste.length ? `<ul class="liste">${zeilen}</ul>` : `<p class="hinweis">Für ${esc(g.name)} gibt es noch keine Ideen.</p>`}` };
}

/* Vollständiges Rezept zu einer Idee (aus ideen-rezepte-*.js). Liefert null, wenn es keins gibt. */
function ideeRezept(gid, titel) {
  const e = ((window.IDEEN_REZEPTE || {})[gid] || {})[titel];
  if (!e) return null;
  return {
    zutaten: e[0].split(';').map(s => s.trim()).filter(Boolean).join('\n'),
    schritte: e[1].split('|').flatMap(t => t.split(/(?<=[a-zäöüß0-9)]{2}\.)\s+(?=[A-ZÄÖÜ])/)).map(s => s.trim()).filter(Boolean).join('\n'),
    zeit: e[2], portionen: e[3],
  };
}

function ideeAnsicht(v) {
  const g = geraet(v.geraet);
  const e = ideeRezept(v.geraet, v.titel);
  if (!g) { view = null; return tabAnsicht(); }
  const schritte = e ? e.schritte.split('\n').map(s => `<li>${esc(s)}</li>`).join('') : '';
  return { titel: v.titel, html: `
    <div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button></div>
    <div class="chips"><span class="chip">${esc(g.name)}</span></div>
    ${e ? `<p class="meta">⏱ ${esc(e.zeit)} · Für ${esc(e.portionen)}</p>
    ${zutatenKarte('i:' + v.geraet + ':' + v.titel, e.zutaten, e.portionen, '')}
    <section class="card"><h3>Zubereitung</h3><ol class="schritte">${schritte}</ol></section>
    <button class="primary" data-act="idee-uebernehmen" data-id="${esc(v.geraet)}" data-titel="${esc(v.titel)}">Als eigenes Rezept übernehmen</button>
    <p class="hinweis">Danach kannst du es anpassen, z. B. Mengen ändern.</p>`
      : `<p class="hinweis">Zu dieser Idee gibt es noch kein Rezept. Du kannst sie trotzdem als eigenes Rezept anlegen.</p>
    <button class="primary" data-act="idee-uebernehmen" data-id="${esc(v.geraet)}" data-titel="${esc(v.titel)}">Als eigenes Rezept anlegen</button>`}` };
}

/* ---------- Zutaten mit Portionen-Rechner ---------- */
function portionWahl(key, basis) { return portion[key] || basis || 1; }
function zutatenKarte(key, zutaten, portionen, hand) {
  const zeilen = String(zutaten || '').split('\n').map(z => z.trim()).filter(Boolean);
  if (!zeilen.length) return `<section class="card"><h3>Zutaten</h3><p class="hinweis">Noch keine Zutaten eingetragen.</p></section>`;
  const basis = portionenZahl(portionen), wahl = portionWahl(key, basis), f = wahl / (basis || 1);
  const rechenbar = zeilen.some(z => mengeLesen(z));
  const wort = basis ? portionenWort(portionen) || (wahl === 1 ? 'Portion' : 'Portionen') : 'fache Menge';
  const einzahl = { Portionen: 'Portion', 'Gläser': 'Glas', Tassen: 'Tasse', Brote: 'Brot' }, mehrzahl = { Portion: 'Portionen', Glas: 'Gläser', Tasse: 'Tassen', Brot: 'Brote', Person: 'Personen' };
  const w = wahl === 1 ? einzahl[wort] || wort : mehrzahl[wort] || wort;
  return `<section class="card zutaten"><h3>Zutaten</h3>
    ${rechenbar ? `<div class="portion" data-key="${esc(key)}" data-basis="${basis}"><button data-act="portion" data-um="-1" aria-label="Weniger"${wahl <= (basis ? 1 : 0.5) ? ' disabled' : ''}>−</button>
      <output aria-live="polite"><b>${zahlText(wahl, '')}</b> ${esc(w)}</output><button data-act="portion" data-um="1" aria-label="Mehr">+</button></div>` : ''}
    <ul class="zliste${hand}">${zeilen.map(z => { const t = zeileRechnen(z, f); return /:\s*$/.test(z) ? `<li class="zkopf">${esc(z)}</li>` : `<li><b>${esc(t.menge)}</b><span>${esc(t.text)}</span></li>`; }).join('')}</ul>
    ${f !== 1 ? `<p class="hinweis">Umgerechnet von ${esc(basis ? portionen : 'einfacher Menge')}. Garzeiten und Mengen im Text unten bleiben gleich. <button class="link" data-act="portion" data-um="0">Zurücksetzen</button></p>` : ''}</section>`;
}
/* Mehrere Zeilen ohne eigene Nummern werden zu nummerierten Schritten */
function schritteHtml(text, hand, key) {
  const z = String(text || '').split('\n').map(s => s.trim()).filter(Boolean);
  if (!z.length) return '<p class="hinweis">Noch nichts eingetragen.</p>';
  if (z.length < 2) return `<div class="text${hand}">${esc(z[0])}</div>`;
  const n = key ? z.filter((s, i) => fertig.has(key + ':' + i)).length : 0;
  const stand = key ? `<div class="kochstand${n === z.length ? ' voll' : ''}"><div class="fbalken"><i style="width:${n / z.length * 100}%"></i></div><p aria-live="polite">${standText(n, z.length)}</p></div>` : '';
  return `${stand}<ol class="schritte${hand}">${z.map((s, i) => `<li${key ? ` data-schritt="${esc(key)}:${i}"${fertig.has(key + ':' + i) ? ' class="fertig"' : ''}` : ''}>${esc(s.replace(/^(?:\d+[.)]|[-•*–])\s+/, ''))}</li>`).join('')}</ol>`;
}

/* ---------- Rezept ansehen ---------- */
function rezeptAnsicht(id) {
  const r = rezept(id);
  if (!r) { view = null; return tabAnsicht(); }
  const hand = S.einstellungen.schrift === 'hand' ? ' hand' : '';
  const chips = r.geraete.map(geraet).filter(Boolean).map(g => `<span class="chip">${esc(g.name)}</span>`).join('') || '<span class="hinweis">Kein Gerät</span>';
  const meta = [r.zeit ? '⏱ ' + esc(r.zeit) : '', r.portionen ? 'Für ' + esc(r.portionen) : '', (r.mahl || []).map(k => (EK_MAHLZEITEN.find(m => m[0] === k) || [])[1]).filter(Boolean).join(', ')].filter(Boolean).join(' · ');
  const fotos = r.fotos.map(f => `<figure><img src="${esc(f.data)}" alt="Foto vom Gericht">
    <figcaption>${vonText(f.von)}${datum(f.at)} <button class="x" data-act="foto-loeschen" data-id="${r.id}" data-fid="${f.id}" aria-label="Foto löschen">×</button></figcaption></figure>`).join('');
  const notizen = r.notizen.map(n => `<div class="notiz${hand}">
    <p>${esc(n.text).replace(/\n/g, '<br>')}</p>
    <small>${vonText(n.von)}${datum(n.at)} <button class="x" data-act="notiz-loeschen" data-id="${r.id}" data-nid="${n.id}" aria-label="Notiz löschen">×</button></small></div>`).join('');
  return { titel: r.titel, html: `
    <div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button>
      <div class="knopfreihe"><button class="ghost klein" data-act="rezept-bearbeiten" data-id="${r.id}">Bearbeiten</button></div></div>
    <h2 class="rkopf${hand}">${esc(r.titel)}</h2>
    <div class="chips">${chips}</div>
    ${meta ? `<p class="meta">${meta}</p>` : ''}
    ${zutatenKarte(r.id, r.zutaten, r.portionen, hand)}
    <section class="card"><h3>Zubereitung</h3>${schritteHtml(r.schritte, hand, r.id)}
      ${String(r.schritte || '').trim().includes('\n') ? '<p class="hinweis">Tipp einen Schritt an, wenn er erledigt ist.</p>' : ''}
      ${'wakeLock' in navigator ? `<button class="chip wahl${wach ? ' an' : ''}" data-act="wach" aria-pressed="${!!wach}">☀️ Bildschirm anlassen</button>` : ''}</section>
    <div class="knopfreihe"><button class="ghost voll" data-act="plan-aus-rezept" data-id="${r.id}">In den Wochenplan</button>
      <button class="ghost voll" data-act="rezept-einkauf" data-id="${r.id}">Zutaten auf die Einkaufsliste</button></div>
    <section class="card"><h3>Fotos vom Gericht</h3>${fotos ? `<div class="fotos">${fotos}</div>` : ''}
      <button class="ghost" data-act="foto-hinzu" data-id="${r.id}">+ Foto hinzufügen</button></section>
    <section class="card"><h3>Notizen</h3>${notizen}
      <textarea id="neue-notiz" class="${hand.trim()}" rows="2" placeholder="Eigene Notiz zum Rezept …"></textarea>
      <button class="primary" data-act="notiz-speichern" data-id="${r.id}">Notiz hinzufügen</button></section>
    <div class="knopfreihe"><button class="ghost gefahr" data-act="rezept-loeschen" data-id="${r.id}">Rezept löschen</button></div>
    <input type="file" id="foto-datei" accept="image/*" hidden>` };
}

/* ---------- Rezept anlegen / bearbeiten / Screenshot übertragen ---------- */
function editAnsicht(v) {
  const r = v.id ? rezept(v.id) : null;
  const im = v.importId ? S.importe.find(i => i.id === v.importId) : null;
  const vo = v.vorlage || {};
  const werte = r || { titel: v.titel || '', zeit: vo.zeit || '', portionen: vo.portionen || '', zutaten: vo.zutaten || '', schritte: vo.schritte || '', geraete: v.geraet ? [v.geraet] : [] };
  const hand = S.einstellungen.schrift === 'hand' ? ' hand' : '';
  const chips = S.geraete.map(g => {
    const an = werte.geraete.includes(g.id);
    return `<button type="button" class="chip wahl${an ? ' an' : ''}" data-act="chip" data-gid="${g.id}" aria-pressed="${an}">${esc(g.name)}</button>`;
  }).join('');
  const mahlChips = EK_MAHLZEITEN.map(([k, l]) => {
    const an = (werte.mahl || []).includes(k);
    return `<button type="button" class="chip${an ? ' an' : ''}" data-act="chip" data-mahl="${k}" aria-pressed="${an}">${l}</button>`;
  }).join('');
  const bilder = im ? `<div class="scrollbilder">${im.bilder.map(b => `<img src="${esc(b)}" alt="Screenshot">`).join('')}</div>` : '';
  const titel = r ? 'Bearbeiten' : im ? 'Übertragen' : 'Neues Rezept';
  return { titel, html: `
    ${bilder}
    <form id="rform" class="card" data-rid="${v.id || ''}" data-import="${v.importId || ''}">
      <label>Titel<input name="titel" required value="${esc(werte.titel)}"></label>
      <p class="label">Geräte</p>
      <div class="chips" id="chipwahl">${chips}</div>
      <p class="label">Mahlzeit (optional, für „Heute“)</p>
      <div class="chips" id="mahlwahl">${mahlChips}</div>
      <div class="zeile">
        <label>Zeit<input name="zeit" placeholder="z. B. 25 Min." value="${esc(werte.zeit)}"></label>
        <label>Portionen<input name="portionen" value="${esc(werte.portionen)}"></label>
      </div>
      <label>Zutaten<textarea name="zutaten" rows="6" class="${hand.trim()}">${esc(werte.zutaten)}</textarea></label>
      <label>Zubereitung<textarea name="schritte" rows="8" class="${hand.trim()}">${esc(werte.schritte)}</textarea></label>
      <div class="knopfreihe">
        <button class="primary" type="submit">${im ? 'Stimmt – Rezept speichern' : 'Speichern'}</button>
        <button class="ghost" type="button" data-act="zurueck">Abbrechen</button>
      </div>
      ${im ? '<p class="hinweis">Nach dem Speichern werden die Screenshots aus der App gelöscht.</p>' : ''}
    </form>` };
}

function formSenden(f) {
  if (f.dataset.fertig) return;   // Häkchen läuft noch, sonst entstünde das Rezept doppelt
  const d = new FormData(f);
  const titel = String(d.get('titel') || '').trim();
  if (!titel) { toast('Bitte einen Titel eingeben.'); return; }
  const felder = {
    titel,
    zeit: String(d.get('zeit') || '').trim(),
    portionen: String(d.get('portionen') || '').trim(),
    zutaten: String(d.get('zutaten') || ''),
    schritte: String(d.get('schritte') || ''),
    geraete: [...f.querySelectorAll('#chipwahl .chip.wahl.an')].map(c => c.dataset.gid),
    mahl: [...f.querySelectorAll('#mahlwahl .chip.an')].map(c => c.dataset.mahl)
  };
  let id = f.dataset.rid;
  if (id && rezept(id)) {
    Object.assign(rezept(id), felder, { geaendert: jetzt() });
  } else {
    id = uid();
    S.rezepte.push({ id, ...felder, notizen: [], fotos: [], angelegt: jetzt(), von: autorName() });
  }
  const iid = f.dataset.import;
  if (iid) S.importe = S.importe.filter(i => i.id !== iid);
  speichern();
  const weiter = () => {
    toast(iid ? '✓ Gespeichert. Screenshots gelöscht.' : '✓ Gespeichert.');
    if (!f.isConnected) return;   // inzwischen woanders hingetippt
    stapel = [];
    view = { name: 'rezept', id };
    richtung = 'vor';
    window.scrollTo(0, 0);
    render();
    document.querySelector('.rkopf')?.classList.add('frisch');
  };
  const knopf = f.querySelector('[type=submit]') || f.querySelector('.primary');
  if (!window.Feinschliff || !knopf) return weiter();
  f.dataset.fertig = '1';
  Feinschliff.ring(knopf).haken(200);
  setTimeout(weiter, 620);
}

/* ---------- Einfügen (Screenshots) ---------- */
function importListe() {
  const karten = S.importe.map(im => `<div class="card import">
    <div class="thumbs">${im.bilder.map(b => `<img src="${esc(b)}" alt="Screenshot">`).join('')}</div>
    <p class="hinweis">${multi(im.bilder.length, 'Bild', 'Bilder')} · ${datum(im.at)}</p>
    <div class="knopfreihe">
      <button class="primary" data-act="import-uebertragen" data-id="${im.id}">Übertragen</button>
      <button class="ghost gefahr" data-act="import-verwerfen" data-id="${im.id}">Verwerfen</button>
    </div></div>`).join('');
  return `<button class="primary" data-act="import-neu">Screenshots einfügen</button>
    <p class="hinweis">Screenshots vom Handy einfügen und in Ruhe übertragen. Nach dem Speichern des Rezepts werden die Screenshots aus der App gelöscht.</p>
    ${karten || `<div class="leer">${gSymbol('g-duerr')}<b>Gerade nichts zum Übertragen</b><br>Eingefügte Screenshots warten hier, bis du Zeit hast.</div>`}
    <input type="file" id="import-datei" accept="image/*" multiple hidden>`;
}

/* ---------- Mehr ---------- */
function mehrSeite() {
  const kb = Math.round(new Blob([localStorage.getItem(KEY) || '']).size / 1024);
  const schrift = S.einstellungen.schrift;
  return `
    <div class="card"><h3>Du</h3><label>Dein Name<input id="mein-name" type="text" maxlength="30" autocomplete="off" placeholder="z. B. Alex" value="${esc(localStorage.getItem('kochbuch.name') || '')}"></label>
      <p class="hinweis">Steht dann bei deinen neuen Notizen, Fotos und im Wochenplan.</p></div>
    ${gruppenKarte()}
    <div class="card"><h3>Schrift</h3><p class="hinweis">Rezepte und Notizen in Handschrift oder normal anzeigen.</p>
      <div class="knopfreihe">
        <button class="${schrift === 'hand' ? 'primary' : 'ghost'}" data-act="schrift" data-wert="hand">Handschrift</button>
        <button class="${schrift === 'normal' ? 'primary' : 'ghost'}" data-act="schrift" data-wert="normal">Normal</button>
      </div></div>
    ${S.modus === 'urlaub' ? '' : `<div class="card"><h3>Geräte</h3><p class="hinweis">Neue Geräte legst du an, bestehende änderst du im Gerät selbst (Umbenennen, Löschen).</p>
      <button class="ghost" data-act="geraet-neu">+ Gerät anlegen</button></div>`}
    <div class="card"><h3>Backup</h3><p class="hinweis">Speicher belegt ca. ${kb} KB von rund 5000 KB.</p>
      <div class="knopfreihe">
        <button class="ghost" data-act="export">Exportieren</button>
        <button class="ghost" data-act="import-json">Importieren</button>
      </div></div>
    <input type="file" id="json-datei" accept="application/json,.json" hidden>`;
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', e => {
  const tabBtn = e.target.closest('.tabbar button');
  if (tabBtn) { tab = tabBtn.dataset.tab; view = null; stapel = []; richtung = 'tab'; window.scrollTo(0, 0); render(); return; }
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act, id = t.dataset.id;
  switch (a) {
    case 'geraet': gehe({ name: 'geraet', id }); break;
    case 'rezept': gehe({ name: 'rezept', id }); break;
    case 'zufall': {
      const l = gefiltert();
      if (!l.length) { toast('Kein Rezept passt zum Filter.'); break; }
      gehe({ name: 'rezept', id: l[Math.floor(Math.random() * l.length)].id }); break;
    }
    case 'wach': wachSchalten(); break;
    case 'schnell': schnell = !schnell; render(); break;
    case 'zurueck': zurueck(); break;
    case 'rezept-neu': gehe({ name: 'edit', geraet: t.dataset.geraet || null }); break;
    case 'rezept-bearbeiten': gehe({ name: 'edit', id }); break;
    case 'ideen-geraet': gehe({ name: 'ideen-geraet', id }); break;
    case 'idee-rezept': gehe({ name: 'idee', geraet: id, titel: t.dataset.titel }); break;
    case 'idee-uebernehmen': gehe({ name: 'edit', geraet: id, titel: t.dataset.titel, vorlage: ideeRezept(id, t.dataset.titel) }); break;
    case 'portion': {
      const b = t.closest('.zutaten').querySelector('.portion'), key = b.dataset.key, basis = Number(b.dataset.basis), um = Number(t.dataset.um);
      const alt = portionWahl(key, basis), schritt = basis ? 1 : 0.5;
      if (!um) delete portion[key]; else portion[key] = Math.min(99, Math.max(schritt, um > 0 ? Math.floor(alt / schritt + 1e-9) * schritt + schritt : Math.ceil(alt / schritt - 1e-9) * schritt - schritt));
      render(); document.querySelector('.zliste')?.classList.add('neu'); break;
    }
    case 'chip': {
      t.classList.toggle('an');
      t.setAttribute('aria-pressed', t.classList.contains('an'));
      break;
    }
    case 'geraet-neu': {
      const name = (prompt('Name des Geräts (z. B. Reiskocher)') || '').trim();
      if (!name) break;
      S.geraete.push({ id: uid(), name }); speichern(); render(); break;
    }
    case 'geraet-umbenennen': {
      const g = geraet(id); if (!g) break;
      const name = (prompt('Neuer Name', g.name) || '').trim();
      if (!name) break;
      g.name = name; speichern(); render(); break;
    }
    case 'geraet-loeschen': {
      const g = geraet(id); if (!g) break;
      if (!confirm(`Gerät „${g.name}“ löschen? Die Rezepte bleiben erhalten, nur die Zuordnung fällt weg.`)) break;
      S.geraete = S.geraete.filter(x => x.id !== id);
      S.rezepte.forEach(r => { r.geraete = r.geraete.filter(x => x !== id); });
      speichern(); view = null; stapel = []; render(); break;
    }
    case 'rezept-loeschen': {
      const r = rezept(id); if (!r) break;
      if (!confirm(`„${r.titel}“ wirklich löschen?`)) break;
      const pos = S.rezepte.indexOf(r);
      S.rezepte = S.rezepte.filter(x => x.id !== id);
      speichern(); view = null; stapel = []; richtung = 'zurueck'; render();
      toast('Rezept gelöscht', 'Rückgängig', () => { S.rezepte.splice(Math.min(pos, S.rezepte.length), 0, r); speichern(); gehe({ name: 'rezept', id: r.id }); });
      break;
    }
    case 'foto-hinzu': {
      const inp = document.getElementById('foto-datei');
      if (inp) { inp.dataset.rid = id; inp.click(); }
      break;
    }
    case 'foto-loeschen': {
      const r = rezept(id); if (!r) break;
      if (!confirm('Foto löschen?')) break;
      const foto = r.fotos.find(f => f.id === t.dataset.fid);
      r.fotos = r.fotos.filter(f => f.id !== t.dataset.fid);
      speichern(); render();
      if (foto) toast('Foto gelöscht', 'Rückgängig', () => { r.fotos.push(foto); speichern(); render(); });
      break;
    }
    case 'notiz-speichern': {
      const r = rezept(id); const txt = (document.getElementById('neue-notiz').value || '').trim();
      if (!r || !txt) break;
      r.notizen.push({ id: uid(), text: txt, von: autorName(), at: jetzt() });
      document.getElementById('neue-notiz').value = '';
      speichern(); render();
      const neu = [...document.querySelectorAll('.notiz')].pop(); if (neu) neu.classList.add('frisch');
      toast('✓ Notiz gespeichert'); break;
    }
    case 'notiz-loeschen': {
      const r = rezept(id); if (!r) break;
      if (!confirm('Notiz löschen?')) break;
      const notiz = r.notizen.find(n => n.id === t.dataset.nid);
      r.notizen = r.notizen.filter(n => n.id !== t.dataset.nid);
      speichern(); render();
      if (notiz) toast('Notiz gelöscht', 'Rückgängig', () => { r.notizen.push(notiz); r.notizen.sort((a, b) => a.at.localeCompare(b.at)); speichern(); render(); });
      break;
    }
    case 'zu-einfuegen': tab = 'einfuegen'; view = null; stapel = []; richtung = 'tab'; window.scrollTo(0, 0); render(); break;
    case 'import-neu': document.getElementById('import-datei').click(); break;
    case 'import-uebertragen': gehe({ name: 'edit', importId: id }); break;
    case 'import-verwerfen': {
      if (!confirm('Die Screenshots wirklich verwerfen?')) break;
      S.importe = S.importe.filter(i => i.id !== id);
      speichern(); render(); break;
    }
    case 'schrift': S.einstellungen.schrift = t.dataset.wert; speichern(); render(); break;
    case 'export': exportieren(); break;
    case 'import-json': document.getElementById('json-datei').click(); break;
  }
});

document.addEventListener('input', e => {
  if (e.target.dataset && e.target.dataset.input === 'suche') {
    suche = e.target.value;
    document.getElementById('rlist').innerHTML = rezeptInhalt();
  }
});

document.addEventListener('keydown', e => {
  /* Strg/⌘ + Enter: Notiz oder Rezept speichern */
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    if (e.target.id === 'neue-notiz') { e.preventDefault(); document.querySelector('[data-act="notiz-speichern"]')?.click(); }
    else if (e.target.closest && e.target.closest('#rform')) { e.preventDefault(); e.target.closest('#rform').requestSubmit(); }
  }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'rform') { e.preventDefault(); formSenden(e.target); }
});

document.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'mein-name') { localStorage.setItem('kochbuch.name', el.value.trim()); toast(el.value.trim() ? '✓ Name gespeichert' : 'Name entfernt'); }
  if (el.id === 'import-datei') {
    const files = [...el.files]; el.value = '';
    if (!files.length) return;
    try {
      const bilder = [];
      for (const f of files) bilder.push(await komprimieren(f, 1000, 0.6));
      S.importe.unshift({ id: uid(), at: jetzt(), bilder });
      speichern(); render(); toast('Screenshots eingefügt.');
    } catch (err) { toast('Ein Bild konnte nicht gelesen werden.'); }
  }
  if (el.id === 'foto-datei') {
    const rid = el.dataset.rid; const f = el.files[0]; el.value = '';
    const r = rezept(rid);
    if (!f || !r) return;
    try {
      const data = await komprimieren(f, 720, 0.6);
      r.fotos.push({ id: uid(), data, at: jetzt(), von: autorName() });
      speichern(); render(); toast('Foto gespeichert.');
    } catch (err) { toast('Das Foto konnte nicht gelesen werden.'); }
  }
  if (el.id === 'json-datei') {
    const f = el.files[0]; el.value = '';
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || !Array.isArray(d.rezepte) || !Array.isArray(d.geraete)) throw new Error('falsch');
      if (!confirm('Die aktuellen Daten durch das Backup ersetzen?')) return;
      S = ekErgaenzen(heil(d)); S.importe = S.importe || []; S.einstellungen = S.einstellungen || { schrift: 'hand' };
      speichern(); view = null; stapel = []; render(); toast('Backup eingespielt.');
    } catch (err) { toast('Diese Datei ist kein Kochbuch-Backup.'); }
  }
});

function exportieren() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kochbuch-' + heuteYmd() + '.json';
  a.click();
}

richtung = 'tab';
render();
