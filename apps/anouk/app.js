'use strict';
/* Anouk-Kalender: Monatsvideo (bis zum 19.), Gesichts-Foto (bis Sonntag), Erinnerungen und Ideen.
   Alles in localStorage, abgeglichen per cloud.js. Fotos macht ihr separat, die App erinnert nur und hakt ab. */

const KEY = 'anouk-v1';
const POPUP_KEY = 'anouk-popup';          // pro Gerät: wann die Vorwarnung zuletzt gezeigt wurde
let GEBURT = null;                        // aus state.geburt (wird in Mehr eingetragen), siehe geburtSetzen()
const MONATSTAG = 19;
const THEMEN_STD = ['Allgemein', 'Geburtstag', 'Weihnachten', 'Fotoideen', 'Videoideen'];
const WOCHENTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/* ---------- Daten ---------- */
/* nur echte Einträge: kaputte Stellen in alten Daten oder Backups dürfen die App nicht stoppen */
function objekte(a) { return Array.isArray(a) ? a.filter(x => x && typeof x === 'object') : []; }
function norm(s) {
  s = s && typeof s === 'object' ? s : {};
  return {
    monate: s.monate && !Array.isArray(s.monate) ? s.monate : {},      // 'JJJJ-MM' -> { datum }   (vorhanden = gemacht)
    wochen: s.wochen && !Array.isArray(s.wochen) ? s.wochen : {},      // 'JJJJ-KWnn' -> { datum } (vorhanden = Foto gemacht)
    erinnerungen: objekte(s.erinnerungen).map(e => ({ ...e, datum: String(e.datum || ''), text: String(e.text || '') })), // { id, datum, text }
    ideen: objekte(s.ideen).map(i => ({ ...i, titel: String(i.titel || ''), datum: String(i.datum || ''), bis: /^\d{4}-\d{2}-\d{2}$/.test(i.bis || '') ? i.bis : '' })),   // { id, titel, url, thema, notiz, erledigt, von, datum, bis }
    themen: Array.isArray(s.themen) && s.themen.length ? s.themen : THEMEN_STD.slice(),
    vorwarnTage: [3, 5, 7].includes(s.vorwarnTage) ? s.vorwarnTage : 5,
    vorsorge: s.vorsorge && typeof s.vorsorge === 'object' && !Array.isArray(s.vorsorge) ? s.vorsorge : {},   // 'u6' -> { datum, termin, zeit, notiz, dosen }, siehe wachsen.js
    essen: objekte(s.essen).filter(e => /^\d{4}-\d{2}-\d{2}$/.test(e.datum || '') && Array.isArray(e.posten)).map(e => ({ ...e, posten: objekte(e.posten).map(p => ({ ...p, name: String(p.name || ''), g: Number(p.g) || 0 })) })),   // { id, datum, zeit, mahlzeit, posten: [{ name, g }] }, siehe essen.js
    meilensteine: (Array.isArray(s.meilensteine) ? s.meilensteine : []).filter(m => m && m.titel && /^\d{4}-\d{2}-\d{2}$/.test(m.datum || '')),   // { id, titel, datum, notiz }
    geburt: /^\d{4}-\d{2}-\d{2}$/.test(s.geburt || '') ? s.geburt : ''   // 'JJJJ-MM-TT', bleibt leer bis eingetragen
  };
}
function load() { try { return norm(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return norm({}); } }
let state = load();
function geburtSetzen() { GEBURT = state.geburt ? new Date(state.geburt + 'T00:00') : null; }
geburtSetzen();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { setTimeout(() => toast('Nicht gespeichert: Der Speicher ist voll.'), 0); }   // nach der Erfolgsmeldung, sonst überdeckt sie die Warnung
  if (window.Cloud) Cloud.queuePush();
}
function popupLesen() { try { return JSON.parse(localStorage.getItem(POPUP_KEY)) || {}; } catch (e) { return {}; } }

/* ---------- Hilfen ---------- */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const deDate = s => { const [y, m, d] = String(s || '').split('-'); return d ? d + '.' + m + '.' + y : ''; };
const kurzDatum = d => pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.';
const heute = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const tageBis = d => Math.round((d - heute()) / 86400000);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const monatKey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);
const nameVon = email => (email || '').startsWith('tinkerbell') ? 'Tinkerbell' : (email || '').startsWith('pan@') ? 'Pan' : '';
const sicherUrl = u => { try { const x = new URL(String(u).trim()); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : ''; } catch (e) { return ''; } };
const hostVon = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

/* Monat n: Monatstag (19.) n Monate nach der Geburt. Ohne Geburtstag gibt es keine Monate. */
function monatsListe(anzahl = 216) {
  const out = [];
  if (!GEBURT) return out;
  for (let i = 1; i <= anzahl; i++) out.push({ n: i, d: new Date(GEBURT.getFullYear(), GEBURT.getMonth() + i, MONATSTAG) });
  return out;
}
function lebensMonate(d) {
  if (!GEBURT) return 0;
  let n = (d.getFullYear() - GEBURT.getFullYear()) * 12 + (d.getMonth() - GEBURT.getMonth());
  if (plusMonate(n) > d) n--;   // Monatstag 31. fällt in kurzen Monaten auf den letzten Tag
  return Math.max(0, n);
}
function altersText(n) {
  const j = Math.floor(n / 12), m = n % 12, t = [];
  if (j) t.push(j + (j === 1 ? ' Jahr' : ' Jahre'));
  t.push(m + (m === 1 ? ' Monat' : ' Monate'));
  return t.join(', ');
}
/* ISO-Woche als Schlüssel; Sonntag als Frist */
function kwKey(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dn = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dn);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t - y0) / 86400000 + 1) / 7);
  return t.getUTCFullYear() + '-KW' + pad(w);
}
function sonntagVon(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + ((7 - (x.getDay() || 7)) % 7));
  return x;
}
/* Monatsvideo: erledigt, wenn ein Eintrag für diesen Monat existiert */
const monatErledigt = m => !!state.monate[monatKey(m.d)];
const wocheErledigt = so => !!state.wochen[kwKey(so)];
/* Aktueller Monat = frühester offener Monat, der höchstens einen Monat überfällig ist */
function aktuellesMonat() {
  const t = heute(), grenze = new Date(t.getFullYear(), t.getMonth() - 1, t.getDate());
  return monatsListe().find(m => m.d >= grenze && !monatErledigt(m)) || null;
}
/* Nächste Frist, die noch kommt. Ein verpasster Vormonat darf die Warnung für den neuen Monat nicht verdecken. */
const naechsteFrist = () => monatsListe().find(m => m.d >= heute() && !monatErledigt(m)) || null;

/* ---------- Toast & Sheet ---------- */
/* Haken auf dem Speichern-Knopf zeigen, bevor das Fenster zugeht (feinschliff.js). Der Knopf ist so lange gesperrt. */
async function gespeichert(sel) {
  const b = $(sel); if (!b) return;
  b.disabled = true;
  await window.Feinschliff?.ring(b).haken(150);
}
let toastTimer = null;
function toast(msg, actLabel, actFn) {
  const t = $('#toast'); t.textContent = msg;
  t.classList.toggle('has-action', !!actFn);
  if (actFn) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 't-act'; b.textContent = actLabel;
    b.onclick = () => { t.classList.remove('show', 'has-action'); clearTimeout(toastTimer); actFn(); };
    t.append(b);
  }
  t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show', 'has-action'), actFn ? 5000 : 2600);
}
const ruhig = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let sheetZu = null, sheetFokus = null;
function openSheet(html, onOpen) {
  clearTimeout(sheetZu);
  if (!$('#sheet').classList.contains('open')) sheetFokus = document.activeElement;
  $('#sheetBody').innerHTML = html;
  $('#sheet').classList.remove('closing');
  $('#sheet').classList.add('open');
  document.body.classList.add('noscroll');
  if (onOpen) onOpen($('#sheetBody'));
}
function closeSheet() {
  const sh = $('#sheet'); if (!sh.classList.contains('open')) return;
  document.body.classList.remove('noscroll');
  const fertig = () => { sh.classList.remove('open', 'closing'); };
  if (ruhig()) fertig(); else { sh.classList.add('closing'); sheetZu = setTimeout(fertig, 180); }
  if (sheetFokus && document.contains(sheetFokus)) sheetFokus.focus({ preventScroll: true });
  sheetFokus = null;
}
$('#sheet .backdrop').addEventListener('click', closeSheet);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  // Strg/⌘ + Enter speichert im offenen Fenster
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && $('#sheet').classList.contains('open')) { const ok = $('#sheetBody .btn.primary'); if (ok) { e.preventDefault(); ok.click(); } }
});
/* Inhalte einer neuen Ansicht gestaffelt einblenden */
function einblenden() {
  const v = $('#view');
  v.classList.remove('enter');
  [...v.children].forEach((c, i) => c.style.setProperty('--i', i));
  void v.offsetWidth; v.classList.add('enter');
}

/* ---------- Abhaken (Monatsvideo, Foto) ---------- */
function monatUmschalten(m, datum) {
  const k = monatKey(m.d);
  if (state.monate[k]) delete state.monate[k];
  else state.monate[k] = { datum: iso(datum || heute()) };
  save();
}
function wocheUmschalten(so, datum) {
  const k = kwKey(so);
  if (state.wochen[k]) delete state.wochen[k];
  else state.wochen[k] = { datum: iso(datum || heute()) };
  save();
}
/* Tag für Abhaken: nie in der Zukunft */
const bisHeute = d => (d > heute() ? heute() : d);

/* ---------- Ideen mit Datum (gelten wie Termine: Startseite, Kalender, Vorwarnung) ---------- */
function ideenMitDatum() {
  return state.ideen.filter(i => i.bis && !i.erledigt).sort((a, b) => a.bis.localeCompare(b.bis));
}
function ideeDatumKarte(i) {
  const left = tageBis(new Date(i.bis + 'T00:00'));
  const klasse = left < 0 ? 's-over' : (left <= state.vorwarnTage ? 's-soon' : '');
  const pill = left < 0 ? 'überfällig' : (left === 0 ? 'heute' : 'noch ' + left + (left === 1 ? ' Tag' : ' Tage'));
  return '<div class="card ' + klasse + '" data-idee-abh="' + esc(i.id) + '"><button class="rund" aria-label="' + esc(i.titel) + ' abhaken"></button>' +
    '<div class="cbody"><div class="ct">' + esc(i.titel) + '</div><div class="cm">Gewünscht bis ' + esc(fmtBis(i.bis)) + '</div></div>' +
    '<span class="pill ' + (left < 0 ? 'warn' : '') + '">' + pill + '</span></div>';
}

/* ---------- Vorwarnung (Pop-up) ---------- */
function vorwarnungen() {
  const t = heute(), tage = state.vorwarnTage, out = [];
  ideenMitDatum().forEach(i => { const l = tageBis(new Date(i.bis + 'T00:00')); if (l >= 0 && l <= tage) out.push({ typ: 'idee', idee: i, left: l }); });
  const m = naechsteFrist();
  if (m) {
    const left = tageBis(m.d);
    if (left >= 0 && left <= tage) out.push({ typ: 'monat', m, left });
  }
  const so = sonntagVon(t);
  const left2 = tageBis(so);
  if (!wocheErledigt(so) && left2 >= 0 && left2 <= tage) out.push({ typ: 'woche', so, left: left2 });
  return out;
}
/* Einmal pro Tag und Typ, und nur, solange noch offen */
function vorwarnungZeigen() {
  if ($('#sheet').classList.contains('open') && !$('#sheet').classList.contains('closing')) return;   // Eingaben nicht überschreiben
  const offen = vorwarnungen();
  const gesehen = popupLesen(), heuteIso = iso(heute());
  const v = offen.find(x => gesehen[x.typ] !== heuteIso);
  if (!v) return;
  const gesehenNeu = { ...gesehen, [v.typ]: heuteIso };
  try { localStorage.setItem(POPUP_KEY, JSON.stringify(gesehenNeu)); } catch (e) { /* egal */ }
  const tage = v.left === 0 ? 'Heute ist der letzte Tag.' : 'Nur noch ' + v.left + (v.left === 1 ? ' Tag' : ' Tage') + '.';
  if (v.typ === 'idee') {
    openSheet(
      '<h2>Idee mit Datum</h2>' +
      '<p class="hint" style="font-size:16px;color:var(--text)">' + tage + ' „' + esc(v.idee.titel) + '“ gewünscht bis ' + esc(fmtBis(v.idee.bis)) + '.</p>' +
      '<button class="btn primary" id="pOk">Erledigt</button>' +
      '<button class="btn" id="pZu">Später</button>',
      () => {
        $('#pOk').onclick = () => { v.idee.erledigt = true; save(); closeSheet(); go(tab); toast('Idee abgehakt'); };
        $('#pZu').onclick = closeSheet;
      });
    return;
  }
  if (v.typ === 'monat') {
    openSheet(
      '<h2>Monatsvideo</h2>' +
      '<p class="hint" style="font-size:16px;color:var(--text)">' + tage + ' Bis zum nächsten Video (Monat ' + v.m.n + ', bis ' + kurzDatum(v.m.d) + '). Grob reicht, es muss nicht genau am Tag sein.</p>' +
      '<button class="btn primary" id="pOk">Erledigt, Video ist im Kasten</button>' +
      '<button class="btn" id="pZu">Später</button>',
      () => {
        $('#pOk').onclick = () => { monatUmschalten(v.m); closeSheet(); go(tab); toast('Monatsvideo abgehakt'); };
        $('#pZu').onclick = closeSheet;
      });
  } else {
    openSheet(
      '<h2>Gesicht der Woche</h2>' +
      '<p class="hint" style="font-size:16px;color:var(--text)">' + tage + ' Bis ihr das Foto machen müsst (bis Sonntag, ' + kurzDatum(v.so) + '). Grob reicht.</p>' +
      '<button class="btn primary" id="pOk">Erledigt, Foto ist gemacht</button>' +
      '<button class="btn" id="pZu">Später</button>',
      () => {
        $('#pOk').onclick = () => { wocheUmschalten(v.so); closeSheet(); go(tab); toast('Foto abgehakt'); };
        $('#pZu').onclick = closeSheet;
      });
  }
}

/* ---------- Seiten ---------- */
let tab = 'home', calM = null, ideenFilter = 'Alle', ideenErledigtAus = false, alleErinnerungen = false;
const TITEL = {
  home: ['Anouk', 'Was diese Woche und diesen Monat ansteht'],
  kalender: ['Kalender', 'Alles rund um Anouk'],
  wachsen: ['Wachsen', 'Vorsorge, Impfungen und erste Male'],
  essen: ['Essen', 'Was gegessen wurde, mit Schätzungen'],
  ideen: ['Ideen', 'Für Feste, Fotos und Videos'],
  mehr: ['Mehr', 'Themen, Backup, Konto']
};
const VIEWS = { home: renderHome, kalender: renderKalender, wachsen: renderWachsen, essen: renderEssen, ideen: renderIdeen, mehr: renderMehr };

function go(t, bleib) {
  tab = t;
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $('#title').textContent = TITEL[t][0];
  $('#subtitle').textContent = TITEL[t][1];
  $('#fab').hidden = !['ideen', 'kalender', 'essen'].includes(t);
  VIEWS[t]();
  if (bleib) return;   // nach dem Speichern an derselben Stelle bleiben
  window.scrollTo(0, 0);
  einblenden();
}
document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
$('#fab').addEventListener('click', () => {
  if (tab === 'ideen') ideeSheet(null);
  if (tab === 'kalender') erinnerungSheet(iso(heute()));
  if (tab === 'wachsen') meilenSheet(null);
  if (tab === 'essen') essenSheet(null);
});

/* Startseite: die zwei Abhak-Karten, Erinnerungen */
function karteAbhaken(opt) {
  return '<div class="card ' + opt.klasse + '" data-abhaken="' + opt.typ + '">' +
    '<button class="rund' + (opt.ok ? ' ok' : '') + '" aria-label="' + esc(opt.label) + ' abhaken">' + (opt.ok ? '✓' : '') + '</button>' +
    '<div class="cbody"><div class="ct">' + esc(opt.titel) + '</div><div class="cm">' + esc(opt.untertitel) + '</div></div>' +
    '<span class="pill ' + opt.pillKlasse + '">' + esc(opt.pill) + '</span></div>';
}
function renderHome() {
  const t = heute();
  const alter = lebensMonate(t);
  const heroText = GEBURT ? altersText(alter) : 'Noch kein Geburtstag';
  const heroSub = GEBURT ? 'seit dem ' + deDate(state.geburt) : 'Trag ihn unter Mehr ein';
  /* Lebenstag und Abstand zum nächsten Monatstag */
  let tagInfo = '';
  if (GEBURT && t >= GEBURT) {
    const lebenstag = Math.round((t - GEBURT) / 86400000) + 1;   // der Tag der Geburt ist der 1. Lebenstag
    const n = tageBis(plusMonate(alter && plusMonate(alter) >= t ? alter : alter + 1));
    tagInfo = 'Lebenstag ' + lebenstag + ' · ' + (n === 0 ? 'heute ist Monatstag 🎉' : n === 1 ? 'morgen ist Monatstag' : 'noch ' + n + ' Tage bis zum Monatstag');
  }
  let h = '<div class="hero"><div class="big">' + esc(heroText) + '</div><div class="small">' + esc(heroSub) + '</div>' + (tagInfo ? '<div class="small">' + esc(tagInfo) + '</div>' : '') + '</div>';

  /* Was ist gerade offen? Zahl und Worte, sonst ein ruhiger Abschluss */
  const mOffen = aktuellesMonat(), dran = [];
  if (mOffen && tageBis(mOffen.d) <= state.vorwarnTage) dran.push('Monatsvideo' + (tageBis(mOffen.d) < 0 ? ' (überfällig)' : ''));
  if (!wocheErledigt(sonntagVon(t))) dran.push('Foto der Woche');
  h += dran.length
    ? '<div class="dran"><b>' + dran.length + '</b><span><strong>' + (dran.length === 1 ? 'Sache offen' : 'Sachen offen') + '</strong>' + esc(dran.join(' und ')) + '</span></div>'
    : '<div class="dran fertig"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="100" d="M5 12.5l4.5 4.5L19 7.5"/></svg><span><strong>Alles festgehalten</strong>Diese Woche ist nichts mehr offen.</span></div>';

  /* Hinweis: Frist morgen oder heute, unabhängig von der Vorwarnung */
  const hinweise = [];
  const mFrist = naechsteFrist();
  if (mFrist && !monatErledigt(mFrist) && tageBis(mFrist.d) >= 0 && tageBis(mFrist.d) <= 1)
    hinweise.push('Monatsvideo ' + (tageBis(mFrist.d) === 0 ? 'heute' : 'morgen') + ' fällig (bis ' + kurzDatum(mFrist.d) + ').');
  const soFrist = sonntagVon(t);
  if (!wocheErledigt(soFrist) && tageBis(soFrist) >= 0 && tageBis(soFrist) <= 1)
    hinweise.push('Foto der Woche ' + (tageBis(soFrist) === 0 ? 'heute' : 'morgen') + ' fällig (bis Sonntag, ' + kurzDatum(soFrist) + ').');
  if (hinweise.length) h += '<div class="banner">' + hinweise.map(esc).join('<br>') + '</div>';

  /* Monatsvideo */
  h += '<div class="sec">Monatsvideo</div>';
  const m = aktuellesMonat();
  if (m) {
    const ok = monatErledigt(m), left = tageBis(m.d), v = state.monate[monatKey(m.d)];
    let pill, klasse = '', unter = 'Monat ' + m.n + ' · bis ' + kurzDatum(m.d);
    if (ok) { pill = 'erledigt ' + kurzDatum(new Date(v.datum + 'T00:00')); unter = 'Monat ' + m.n + ' · bis ' + kurzDatum(m.d); }
    else if (left < 0) { pill = 'überfällig'; klasse = 's-over'; unter = 'Monat ' + m.n + ' · war bis ' + kurzDatum(m.d) + ' · einfach abhaken, wenn es doch geklappt hat'; }
    else if (left === 0) { pill = 'heute'; klasse = 's-soon'; }
    else { pill = 'noch ' + left + (left === 1 ? ' Tag' : ' Tage'); klasse = left <= state.vorwarnTage ? 's-soon' : ''; }
    h += karteAbhaken({ typ: 'monat', klasse: klasse, ok, label: 'Monatsvideo', titel: 'Monatsvideo aufnehmen', untertitel: unter, pill, pillKlasse: ok ? 'ok' : (klasse === 's-over' ? 'warn' : '') });
  } else {
    h += '<p class="hint">' + (GEBURT ? 'Alle Monatsvideos bis hierher sind abgehakt.' : 'Mit dem Geburtstag unter Mehr erscheint hier das Monatsvideo.') + '</p>';
  }

  /* Gesichts-Foto */
  h += '<div class="sec">Gesicht der Woche</div>';
  const so = sonntagVon(t), okW = wocheErledigt(so), leftW = tageBis(so);
  const wKlasse = !okW && leftW <= state.vorwarnTage ? 's-soon' : '';
  const wPill = okW ? 'gemacht' : (leftW === 0 ? 'heute' : 'noch ' + leftW + (leftW === 1 ? ' Tag' : ' Tage'));
  h += karteAbhaken({ typ: 'woche', klasse: wKlasse, ok: okW, label: 'Foto', titel: 'Foto dieser Woche', untertitel: 'bis Sonntag, ' + kurzDatum(so), pill: wPill, pillKlasse: okW ? 'ok' : '' });

  /* Ideen mit Datum */
  const ideenDatum = ideenMitDatum();
  if (ideenDatum.length) h += '<div class="sec">Ideen mit Datum <em>' + ideenDatum.length + '</em></div>' + ideenDatum.map(ideeDatumKarte).join('');

  /* Vorsorge: der nächste Termin */
  const vs = naechsteVorsorge();
  if (vs) h += '<div class="sec">Nächste Vorsorge</div>' + vorsorgeKarte(vs);

  /* Jahres-Zähler der Wochenfotos */
  const jahr = String(t.getFullYear());
  const fotosJahr = Object.keys(state.wochen).filter(k => k.startsWith(jahr + '-KW')).length;
  h += '<p class="hint" style="margin:4px 0 12px">Wochenfotos in ' + jahr + ': <b>' + fotosJahr + '</b></p>';

  /* Vor einem Jahr: Erinnerungen am selben Tag in früheren Jahren */
  const mmtt = iso(t).slice(5);
  const vorJahr = state.erinnerungen.filter(e => e.datum.slice(5) === mmtt && e.datum.slice(0, 4) < jahr).sort((a, b) => b.datum.localeCompare(a.datum));
  if (vorJahr.length) {
    h += '<div class="sec">Vor ' + (Number(jahr) - Number(vorJahr[0].datum.slice(0, 4))) + ' Jahr' + (jahr - vorJahr[0].datum.slice(0, 4) === 1 ? '' : 'en') + '</div>';
    h += '<div class="card" data-tag="' + esc(vorJahr[0].datum) + '"><div class="cbody"><div class="ct">' + esc(vorJahr[0].text) + '</div><div class="cm">' + esc(deDate(vorJahr[0].datum)) + '</div></div></div>';
  }

  /* Erinnerungen */
  h += '<div class="sec">Erinnerungen <em>' + state.erinnerungen.length + '</em></div>';
  const sortiert = [...state.erinnerungen].sort((a, b) => b.datum.localeCompare(a.datum));
  const letzte = alleErinnerungen ? sortiert : sortiert.slice(0, 3);
  h += letzte.length ? letzte.map(e => '<div class="card" data-tag="' + esc(e.datum) + '"><div class="cbody"><div class="ct">' + esc(e.text) + '</div><div class="cm">' + esc(deDate(e.datum)) + '</div></div></div>').join('')
    : '<p class="hint">Noch keine Erinnerungen. Was ihr schön fandet, kommt hier rein.</p>';
  if (sortiert.length > 3) h += '<button class="btn" id="alleErin">' + (alleErinnerungen ? 'Nur die letzten drei zeigen' : 'Alle ' + sortiert.length + ' Erinnerungen zeigen') + '</button>';
  h += '<button class="btn" id="neueErinnerung">Erinnerung schreiben</button>';

  $('#view').innerHTML = h;
  document.querySelectorAll('[data-abhaken]').forEach(c => c.querySelector('.rund').addEventListener('click', () => {
    const typ = c.dataset.abhaken;
    const umschalten = typ === 'monat'
      ? (() => { const mm = aktuellesMonat(); if (!mm) return null; const war = monatErledigt(mm); monatUmschalten(mm); return { war, zurueck: () => monatUmschalten(mm) }; })()
      : (() => { const so = sonntagVon(heute()); const war = wocheErledigt(so); wocheUmschalten(so); return { war, zurueck: () => wocheUmschalten(so) }; })();
    const ab = c.querySelector('.rund').getBoundingClientRect();
    renderHome();
    if (!umschalten) return;
    const name = typ === 'monat' ? 'Monatsvideo' : 'Foto der Woche';
    if (!umschalten.war) {
      const neu = document.querySelector('[data-abhaken="' + typ + '"]');
      if (neu) { neu.classList.add('flash'); neu.querySelector('.rund').classList.add('pop'); }
      if (navigator.vibrate) navigator.vibrate(12);
      const ziel = $('.dran'); ziel.classList.add('neu');
      if (ziel.getBoundingClientRect().top > 0) window.Feinschliff?.bogen({ getBoundingClientRect: () => ab }, ziel.firstElementChild);
      toast(name + ' abgehakt', 'Rückgängig', () => { umschalten.zurueck(); renderHome(); });
    } else toast(name + ' wieder offen', 'Rückgängig', () => { umschalten.zurueck(); renderHome(); });
  }));
  document.querySelectorAll('[data-idee-abh]').forEach(c => c.querySelector('.rund').addEventListener('click', () => {
    const x = state.ideen.find(y => y.id === c.dataset.ideeAbh);
    if (!x) return;
    x.erledigt = true; save(); renderHome();
    toast('Idee abgehakt', 'Rückgängig', () => { x.erledigt = false; save(); renderHome(); });
  }));
  bindVorsorge();
  document.querySelectorAll('[data-tag]').forEach(c => c.addEventListener('click', () => tagSheet(c.dataset.tag)));
  $('#neueErinnerung').addEventListener('click', () => erinnerungSheet(iso(heute())));
  if ($('#alleErin')) $('#alleErin').onclick = () => { alleErinnerungen = !alleErinnerungen; renderHome(); };
}

/* Kalender */
function renderKalender() {
  const t = heute();
  if (!calM) calM = new Date(t.getFullYear(), t.getMonth(), 1);
  const jahr = calM.getFullYear(), mon = calM.getMonth();
  const erstTag = new Date(jahr, mon, 1), tage = new Date(jahr, mon + 1, 0).getDate();
  const offset = (erstTag.getDay() + 6) % 7;
  const monatNr = monatsListe().find(x => x.d.getFullYear() === jahr && x.d.getMonth() === mon);
  const erinnerungTage = new Set([...state.erinnerungen, ...state.meilensteine].map(e => e.datum));
  const terminTage = new Set(Object.values(state.vorsorge).map(e => e.termin).filter(Boolean));
  const ideenTage = new Set(ideenMitDatum().map(i => i.bis));
  const namen = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  let h = '<div class="kopf"><button class="btn small" id="calZurueck" aria-label="Vormonat">‹</button>' +
    '<div><b>' + namen[mon] + ' ' + jahr + '</b>' + (monatNr ? '<span class="sub">Monat ' + monatNr.n + ' · Video bis 19.</span>' : '') + '</div>' +
    '<button class="btn small" id="calVor" aria-label="Nächster Monat">›</button></div>';
  if (jahr !== t.getFullYear() || mon !== t.getMonth()) h += '<button class="btn small zurheute" id="calHeute">Zurück zu heute</button>';
  h += '<div class="raster">' + ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(w => '<div class="wt">' + w + '</div>').join('');
  for (let i = 0; i < offset; i++) h += '<div></div>';
  for (let day = 1; day <= tage; day++) {
    const d = new Date(jahr, mon, day), k = iso(d);
    const istHeute = d.getTime() === t.getTime();
    let marks = '';
    if (day === MONATSTAG && GEBURT && d >= GEBURT) {
      const mm = monatsListe().find(x => x.d.getTime() === d.getTime());
      if (mm) {
        if (monatErledigt(mm)) marks += '<i class="mk mv ok" title="Monatsvideo gemacht"></i>';
        else if (d < t) marks += '<i class="mk mv over" title="Monatsvideo offen"></i>';
        else marks += '<i class="mk mv" title="Monatsvideo"></i>';
      }
    }
    if (d.getDay() === 0 && GEBURT && d >= GEBURT) {
      if (wocheErledigt(d)) marks += '<i class="mk wo ok" title="Foto gemacht"></i>';
      else if (d < t) marks += '<i class="mk wo over" title="Foto fehlt"></i>';
      else marks += '<i class="mk wo" title="Foto"></i>';
    }
    if (terminTage.has(k)) marks += '<i class="mk arzt" title="Vorsorgetermin"></i>';
    if (erinnerungTage.has(k)) marks += '<i class="mk erin" title="Erinnerung"></i>';
    if (ideenTage.has(k)) marks += '<i class="mk idee" title="Idee mit Datum"></i>';
    h += '<button class="tag-zelle' + (istHeute ? ' heute' : '') + '" data-tag="' + k + '"><span>' + day + '</span><span class="marks">' + marks + '</span></button>';
  }
  h += '</div>';
  h += '<p class="legende"><span><i class="mk mv ok"></i> Monatsvideo gemacht</span> <span><i class="mk mv"></i> offen</span> <span><i class="mk wo ok"></i> Foto gemacht</span> <span><i class="mk wo over"></i> fehlt</span> <span><i class="mk erin"></i> Erinnerung</span> <span><i class="mk arzt"></i> Vorsorge</span> <span><i class="mk idee"></i> Idee</span></p>';

  /* Rückblick: die letzten 12 Monate mit Stand des Monatsvideos (nur Haken, keine Medien) */
  h += '<div class="sec">Rückblick</div>';
  const rueck = monatsListe().filter(x => x.d <= t).reverse().slice(0, 12);
  h += rueck.length ? rueck.map(x => {
    const ok = monatErledigt(x), v = state.monate[monatKey(x.d)];
    return '<div class="card' + (ok ? ' done' : '') + '" data-tag="' + iso(x.d) + '"><div class="cbody"><div class="ct">Monat ' + x.n + ' · ' + kurzDatum(x.d) + x.d.getFullYear() + '</div>' +
      '<div class="cm">' + (ok ? 'Video gemacht' + (v && v.datum ? ' am ' + esc(deDate(v.datum)) : '') : 'Video fehlt') + '</div></div>' +
      '<span class="pill ' + (ok ? 'ok' : '') + '">' + (ok ? 'gemacht' : 'offen') + '</span></div>';
  }).join('') : '<p class="hint">Mit dem Geburtstag unter Mehr erscheint hier der Rückblick.</p>';
  $('#view').innerHTML = h;
  $('#calZurueck').onclick = () => { calM = new Date(jahr, mon - 1, 1); renderKalender(); };
  $('#calVor').onclick = () => { calM = new Date(jahr, mon + 1, 1); renderKalender(); };
  if ($('#calHeute')) $('#calHeute').onclick = () => { calM = null; renderKalender(); };
  document.querySelectorAll('[data-tag]').forEach(b => b.addEventListener('click', () => tagSheet(b.dataset.tag)));
}

/* Tag antippen: Monatsvideo/Foto abhaken, Erinnerungen dieses Tages */
function tagSheet(k) {
  const d = new Date(k + 'T00:00'), t = heute();
  const zeilen = [];
  if (d.getDate() === MONATSTAG && GEBURT && d >= GEBURT) {
    const mm = monatsListe().find(x => x.d.getTime() === d.getTime());
    if (mm) zeilen.push(abhakZeile('monat', mm.n, monatErledigt(mm), 'Monatsvideo (Monat ' + mm.n + ')'));
  }
  if (d.getDay() === 0 && GEBURT && d >= GEBURT) zeilen.push(abhakZeile('woche', 0, wocheErledigt(d), 'Foto dieser Woche'));
  const termine = vorsorgeListe().filter(v => eintrag(v.id).termin === k).map(vorsorgeKarte).join('');
  const erste = state.meilensteine.filter(m => m.datum === k).map(m => '<div class="card"><div class="cbody"><div class="ct">' + esc(m.titel) + '</div><div class="cm">Meilenstein</div></div></div>').join('');
  const ideenHeute = state.ideen.filter(i => i.bis === k && !i.erledigt).map(i => '<div class="card"><div class="cbody"><div class="ct">Idee: ' + esc(i.titel) + '</div><div class="cm">Gewünscht bis ' + esc(fmtBis(i.bis)) + '</div></div><button class="btn small primary" data-ideeabh="' + esc(i.id) + '">abhaken</button></div>').join('');
  const eintraege = state.erinnerungen.filter(e => e.datum === k);
  const erin = eintraege.map(e => '<div class="card"><div class="cbody"><div class="ct">' + esc(e.text) + '</div></div><button class="x" data-del="' + esc(e.id) + '" aria-label="Löschen">×</button></div>').join('');
  openSheet(
    '<h2>' + WOCHENTAGE[d.getDay()] + ', ' + deDate(k) + '</h2>' +
    zeilen.join('') + ideenHeute + termine + erste +
    '<div class="sec">Erinnerungen</div>' + (erin || '<p class="hint">Keine an diesem Tag.</p>') +
    '<button class="btn primary" id="tagErin">Erinnerung an diesen Tag</button>' +
    '<button class="btn" id="tagZu">Schließen</button>',
    () => {
      document.querySelectorAll('[data-abh]').forEach(b => b.addEventListener('click', () => {
        if (b.dataset.abh === 'monat') monatUmschalten(monatsListe().find(x => x.n === Number(b.dataset.n)), bisHeute(d));
        else wocheUmschalten(d, bisHeute(d));
        closeSheet(); go(tab);
      }));
      document.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
        const weg = state.erinnerungen.find(e => e.id === b.dataset.del);
        if (!weg || !confirm('Diese Erinnerung löschen?')) return;
        state.erinnerungen = state.erinnerungen.filter(e => e.id !== weg.id);
        save(); closeSheet(); go(tab);
        toast('Erinnerung gelöscht', 'Rückgängig', () => { state.erinnerungen.push(weg); save(); go(tab); });
      }));
      document.querySelectorAll('[data-ideeabh]').forEach(b => b.addEventListener('click', () => {
        const x = state.ideen.find(y => y.id === b.dataset.ideeabh);
        if (x) { x.erledigt = true; save(); }
        closeSheet(); go(tab); toast('Idee abgehakt');
      }));
      bindVorsorge();
      $('#tagErin').onclick = () => erinnerungSheet(k);
      $('#tagZu').onclick = closeSheet;
    });
  void t;
}
function abhakZeile(typ, n, ok, titel) {
  return '<div class="card' + (ok ? ' done' : '') + '"><div class="cbody"><div class="ct">' + esc(titel) + '</div><div class="cm">' + (ok ? 'gemacht' : 'noch offen') + '</div></div>' +
    '<button class="btn small' + (ok ? '' : ' primary') + '" data-abh="' + typ + '" data-n="' + n + '">' + (ok ? 'zurücksetzen' : 'abhaken') + '</button></div>';
}

function erinnerungSheet(k) {
  openSheet(
    '<h2>Erinnerung</h2>' +
    '<label class="f" for="eDatum">Datum</label><input id="eDatum" type="date" value="' + k + '">' +
    '<label class="f" for="eText">Was war schön, was passierte?</label><textarea id="eText" placeholder="z. B. Erster Schnee im Garten"></textarea>' +
    '<button class="btn primary" id="eOk">Speichern</button>' +
    '<button class="btn" id="eZu">Abbrechen</button>',
    () => {
      $('#eOk').onclick = async () => {
        const text = $('#eText').value.trim();
        if (!text) { toast('Bitte etwas schreiben.'); return; }
        state.erinnerungen.push({ id: uid(), datum: $('#eDatum').value || k, text });
        save(); await gespeichert('#eOk'); closeSheet(); go(tab); toast('Erinnerung gespeichert');
      };
      $('#eZu').onclick = closeSheet;
      $('#eText').focus();
    });
}

/* Ideen (Links, Themen) */
function ideeKarte(i) {
  const link = sicherUrl(i.url);
  return '<div class="card' + (i.erledigt ? ' done' : '') + '" data-idee="' + esc(i.id) + '"><div class="cbody">' +
    '<div class="ct">' + esc(i.titel) + '</div>' +
    '<div class="cm"><span class="tag">' + esc(i.thema) + '</span>' + (i.von ? esc(i.von) : '') + (i.erledigt ? ' · umgesetzt' : '') + '</div>' +
    (link ? '<div class="cm"><a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer" data-link>' + esc(hostVon(link) || 'Link öffnen') + ' ↗</a></div>' : '') +
    (i.bis ? '<div class="cm">Gewünscht bis ' + esc(fmtBis(i.bis)) + '</div>' : '') +
    (i.notiz ? '<div class="cm">' + esc(i.notiz) + '</div>' : '') +
    '</div></div>';
}
function fmtBis(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
}
function bindIdeen() {
  document.querySelectorAll('[data-idee]').forEach(c => c.addEventListener('click', ev => {
    if (ev.target.closest('[data-link]')) return;
    ideeSheet(c.dataset.idee);
  }));
}
function renderIdeen() {
  const themen = ['Alle', ...state.themen];
  let h = '<div class="chips fs-randblende">' + themen.map(t => '<button class="fchip' + (t === ideenFilter ? ' on' : '') + '" data-f="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>';
  const liste = state.ideen.filter(i => (ideenFilter === 'Alle' || i.thema === ideenFilter) && !(ideenErledigtAus && i.erledigt))
    .sort((a, b) => Number(a.erledigt) - Number(b.erledigt) || b.datum.localeCompare(a.datum));
  if (state.ideen.some(i => i.erledigt)) h += '<label class="ausblend"><input type="checkbox" id="erledigt-aus"' + (ideenErledigtAus ? ' checked' : '') + '> Erledigte ausblenden</label>';
  if (liste.length) h += '<button class="btn small" id="vorlagenBtn">Vorlagen für diese Jahreszeit</button>';
  h += liste.length ? liste.map(ideeKarte).join('') : '<div class="empty"><div class="big" aria-hidden="true">💡</div><b>Noch keine Ideen</b><p>Such dir etwas aus den Vorlagen aus oder leg mit + eine eigene an, auch mit einem Instagram-Link.</p><button class="btn primary" id="vorlagenBtn">Vorlagen ansehen</button></div>';
  $('#view').innerHTML = h;
  document.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { ideenFilter = b.dataset.f; renderIdeen(); }));
  if ($('#erledigt-aus')) $('#erledigt-aus').onchange = e => { ideenErledigtAus = e.target.checked; renderIdeen(); };
  $('#vorlagenBtn').onclick = vorlagenSheet;
  bindIdeen();
}
function ideeSheet(id) {
  const i = id ? state.ideen.find(x => x.id === id) : null;
  const themaOpt = (i && i.thema && !state.themen.includes(i.thema) ? [...state.themen, i.thema] : state.themen).map(t => '<option' + (i && i.thema === t ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
  openSheet(
    '<h2>' + (i ? 'Idee bearbeiten' : 'Neue Idee') + '</h2>' +
    '<label class="f" for="iTitel">Titel</label><input id="iTitel" placeholder="z. B. Weihnachtsfoto am Ofen" value="' + esc(i ? i.titel : '') + '">' +
    '<label class="f" for="iUrl">Link (Instagram, TikTok, Pinterest …)</label><input id="iUrl" type="url" inputmode="url" placeholder="https://…" value="' + esc(i ? i.url : '') + '">' +
    '<label class="f" for="iThema">Thema</label><select id="iThema">' + themaOpt + '</select>' +
    '<label class="f" for="iBis">Gewünscht bis (Foto machen oder haben)</label><input id="iBis" type="date" value="' + esc(i && i.bis ? i.bis : '') + '">' +
    '<label class="f" for="iNotiz">Notiz</label><textarea id="iNotiz">' + esc(i ? i.notiz : '') + '</textarea>' +
    (i ? '<label class="f"><input type="checkbox" id="iErledigt" style="width:auto;min-height:0;margin-right:8px"' + (i.erledigt ? ' checked' : '') + '>umgesetzt</label>' : '') +
    '<button class="btn primary" id="iOk">Speichern</button>' +
    (i ? '<button class="btn danger" id="iWeg">Löschen</button>' : '') +
    '<button class="btn" id="iZu">Abbrechen</button>',
    () => {
      $('#iOk').onclick = async () => {
        let url = $('#iUrl').value.trim();
        if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url)) url = 'https://' + url;   // „instagram.com/…“ reicht
        if (url && !sicherUrl(url)) { toast('Bitte einen Link mit https:// eingeben.'); return; }
        const titel = $('#iTitel').value.trim() || (url ? 'Idee von ' + hostVon(sicherUrl(url)) : '');
        if (!titel) { toast('Bitte einen Titel eingeben.'); return; }
        const daten = { titel, url: sicherUrl(url), thema: $('#iThema').value, notiz: $('#iNotiz').value.trim(), bis: $('#iBis').value || '', erledigt: i ? $('#iErledigt').checked : false };
        if (i) Object.assign(i, daten);
        else state.ideen.push({ id: uid(), datum: iso(heute()), von: nameVon(window.Cloud && Cloud.user()), ...daten });
        save(); await gespeichert('#iOk'); closeSheet(); renderIdeen(); toast('Idee gespeichert');
      };
      if ($('#iWeg')) $('#iWeg').onclick = () => {
        if (!confirm('Diese Idee löschen?')) return;
        state.ideen = state.ideen.filter(x => x.id !== id); save(); closeSheet(); renderIdeen();
        toast('Idee gelöscht', 'Rückgängig', () => { state.ideen.push(i); save(); renderIdeen(); });
      };
      $('#iZu').onclick = closeSheet;
      $('#iTitel').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#iOk').click(); } });
      if (!i) $('#iTitel').focus();
    });
}

/* Ideen-Vorlagen: nur Text, ohne Links, je Jahreszeit. Nichts davon ist ein Foto oder Video. */
const VORLAGEN = {
  winter:   [['Foto am Ofen oder Kamin', 'Fotoideen'], ['Schneespaziergang als Video', 'Videoideen'], ['Kuscheldecke-Foto', 'Fotoideen'], ['Erste Mütze, erster Handschuh', 'Fotoideen']],
  fruehling:[['Erste Blüte im Garten', 'Fotoideen'], ['Gang über den Spielplatz', 'Videoideen'], ['Barfuß im Gras', 'Fotoideen'], ['Regenstiefel-Video', 'Videoideen']],
  sommer:   [['Planschen im Garten', 'Videoideen'], ['Eis-Foto', 'Fotoideen'], ['Sonnenhut-Porträt', 'Fotoideen'], ['Abend am Wasser', 'Videoideen']],
  herbst:   [['Laub-Haufen-Video', 'Videoideen'], ['Kastanien sammeln', 'Fotoideen'], ['Drachen steigen lassen', 'Videoideen'], ['Gummistiefel in Pfützen', 'Fotoideen']]
};
const JAHRESZEIT = { winter: 'Winter', fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst' };
function jahreszeit() { const m = heute().getMonth(); return (m === 11 || m <= 1) ? 'winter' : m <= 4 ? 'fruehling' : m <= 7 ? 'sommer' : 'herbst'; }
function vorlagenSheet() {
  const j = jahreszeit(), liste = VORLAGEN[j];
  openSheet(
    '<h2>Vorlagen · ' + JAHRESZEIT[j] + '</h2>' +
    '<p class="hint" style="font-size:15px">Nur Ideen zum Abhaken, ohne Link. Mit „übernehmen“ landen sie in deiner Liste.</p>' +
    liste.map((v, n) => '<div class="card"><div class="cbody"><div class="ct">' + esc(v[0]) + '</div><div class="cm">' + esc(v[1]) + '</div></div>' +
      '<button class="btn small primary" data-vt="' + n + '">übernehmen</button></div>').join('') +
    '<button class="btn" id="vtZu">Schließen</button>',
    () => {
      document.querySelectorAll('[data-vt]').forEach(b => b.addEventListener('click', () => {
        const v = liste[Number(b.dataset.vt)];
        const thema = state.themen.includes(v[1]) ? v[1] : state.themen[0];
        state.ideen.push({ id: uid(), datum: iso(heute()), von: nameVon(window.Cloud && Cloud.user()), titel: v[0], url: '', thema, notiz: '', erledigt: false });
        save(); b.textContent = 'übernommen'; b.disabled = true; toast('Idee übernommen');
      }));
      $('#vtZu').onclick = () => { closeSheet(); renderIdeen(); };
    });
}

/* Mehr */
function renderMehr() {
  const konto = window.Cloud && Cloud.user() ? nameVon(Cloud.user()) + ' (' + Cloud.user() + ')' : 'nicht angemeldet';
  $('#view').innerHTML =
    '<div class="panel"><h2>Geburtstag</h2><p>Grundlage für Monatsvideo, Vorsorge und Impftermine. Wird mit dem Abgleich für beide übernommen.</p>' +
    '<label class="f" for="geburtInput">Geburtstag</label><div class="zeile"><input id="geburtInput" type="date" value="' + esc(state.geburt) + '"><button class="btn primary small" id="geburtOk">Speichern</button></div></div>' +
    '<div class="panel"><h2>Vorwarnung</h2><p>Wie viele Tage vorher das Pop-up kommt, wenn etwas noch offen ist.</p>' +
    '<div class="seg">' + [3, 5, 7].map(n => '<button data-vor="' + n + '" class="' + (state.vorwarnTage === n ? 'on' : '') + '">' + n + ' Tage</button>').join('') + '</div></div>' +
    '<div class="panel"><h2>Themen für Ideen</h2>' +
    '<div class="themen">' + state.themen.map(t => '<span>' + esc(t) + (state.themen.length > 1 ? '<button data-thema="' + esc(t) + '" aria-label="' + esc(t) + ' entfernen">×</button>' : '') + '</span>').join('') + '</div>' +
    '<label class="f" for="neuesThema">Neues Thema</label><div class="zeile"><input id="neuesThema" placeholder="z. B. Ostern"><button class="btn primary small" id="themaOk">Hinzufügen</button></div></div>' +
    '<div class="panel"><h2>Backup</h2><p>Datei mit allen Haken, Vorsorgeterminen, Meilensteinen, Erinnerungen und Ideen.</p>' +
    '<button class="btn" id="exportBtn">Backup speichern</button><label class="btn" style="cursor:pointer">Backup einlesen<input type="file" id="importFile" accept="application/json" hidden></label></div>' +
    '<div class="panel"><h2>Konto</h2><p>' + esc(konto) + '</p><button class="btn danger" id="logoutBtn">Abmelden</button></div>';

  document.querySelectorAll('[data-vor]').forEach(b => b.addEventListener('click', () => { state.vorwarnTage = Number(b.dataset.vor); save(); renderMehr(); }));
  $('#geburtInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('#geburtOk').click(); });
  $('#geburtOk').onclick = () => {
    const v = $('#geburtInput').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { toast('Bitte ein Datum wählen.'); return; }
    state.geburt = v; geburtSetzen(); save(); renderMehr(); toast('Geburtstag gespeichert');
  };
  const themaOk = () => {
    const v = $('#neuesThema').value.trim();
    if (!v) return;
    if (state.themen.some(t => t.toLowerCase() === v.toLowerCase())) { toast('Dieses Thema gibt es schon.'); return; }
    state.themen.push(v); save(); renderMehr(); toast('Thema hinzugefügt');
  };
  $('#themaOk').onclick = themaOk;
  $('#neuesThema').addEventListener('keydown', e => { if (e.key === 'Enter') themaOk(); });
  document.querySelectorAll('[data-thema]').forEach(b => b.addEventListener('click', () => {
    const t = b.dataset.thema;
    if (state.ideen.some(i => i.thema === t) && !confirm('Ideen behalten ihr Thema „' + t + '“. Thema trotzdem entfernen?')) return;
    state.themen = state.themen.filter(x => x !== t);
    if (ideenFilter === t) ideenFilter = 'Alle';
    save(); renderMehr();
  }));
  $('#exportBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'anouk-backup-' + iso(heute()) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $('#importFile').addEventListener('change', async ev => {
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    try {
      const daten = JSON.parse(await f.text());
      ev.target.value = '';   // dieselbe Datei darf erneut gewählt werden
      if (!daten || !['monate', 'wochen', 'erinnerungen', 'ideen'].some(k => daten[k])) { toast('Das ist kein Backup dieser App.'); return; }
      if (!confirm('Aktuelle Daten durch das Backup ersetzen?')) return;
      state = norm(daten); geburtSetzen(); save(); renderMehr(); toast('Backup eingelesen');
    } catch (e) { toast('Diese Datei passt nicht.'); }
  });
  $('#logoutBtn').onclick = () => { if (window.Cloud) Cloud.logout(); };
}

/* Start (nach dem Login) */
go('home');
vorwarnungZeigen();
let gezeigtAm = iso(heute());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (gezeigtAm !== iso(heute()) && !$('#sheet').classList.contains('open')) { gezeigtAm = iso(heute()); go(tab, true); }
  vorwarnungZeigen();
});
