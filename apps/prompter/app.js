'use strict';
const $ = (id) => document.getElementById(id);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const bau = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };
let aktiv = null;   // Text aus der Liste; null = eigenes Skript

for (const id of ['text', 'wpm', 'groesse']) {
  const el = $(id);
  el.value = localStorage.getItem(id) ?? el.value;
  el.addEventListener('input', () => { localStorage.setItem(id, el.value); anzeige(); if (id === 'text' || id === 'wpm') schaetzen(); });
}
for (const [id, schritt] of [['langsamer', -5], ['schneller', 5]]) $(id).onclick = () => { $('wpm').value = +$('wpm').value + schritt; $('wpm').dispatchEvent(new Event('input')); };
$('folgt').checked = localStorage.getItem('prompter.folgt') !== 'nein';
$('folgt').onchange = () => localStorage.setItem('prompter.folgt', $('folgt').checked ? 'ja' : 'nein');
function anzeige() {
  $('wpmwert').textContent = $('wpm').value;
  // important: die Zoomsperre setzt Eingabefelder sonst auf 16px
  for (const el of [$('text'), $('lauf')]) el.style.setProperty('font-size', $('groesse').value + 'px', 'important');
}
anzeige();

const skript = () => aktiv ? aktiv.szenen.map((s) => s.text).join('\n\n') : $('text').value;
// Sprechzeit aus dem eingestellten Tempo (Wörter je Minute), [Bildwünsche] zählen nicht
const woerter = (t) => t.replace(/\[[^\]]*\]/g, ' ').split(/\s+/).filter(Boolean).length;
// Lange Folgen liegen als mehrere Texte in der Datenbank: Kennung „wwew_001_t3“, Titel „Folge · Teil 3 von 8: Kapitel“
const folgeVon = (t) => /^(.+)_t\d+$/.exec(t?.id)?.[1];
const istTeil = (t) => !!folgeVon(t), teilNr = (t) => +t.id.split('_t').pop();
const kurz = (t) => istTeil(t) ? t.titel.split(' · ').pop() : t.titel;
const sekunden = (n) => Math.round(n * 60 / $('wpm').value);
const dauer = (l) => mmss(sekunden(woerter(l.flatMap((t) => t.szenen.map((s) => s.text)).join(' '))));
function schaetzen() {
  if (document.body.dataset.z === 'liste') { $('info').textContent = ''; return; }
  const n = woerter(skript()), s = sekunden(n);
  $('info').innerHTML = n ? `<span${s > 60 && !istTeil(aktiv) ? ' class="lang"' : ''}>${n} Wörter · ca. ${mmss(s)}${s > 60 && !istTeil(aktiv) ? ' · länger als ein Short' : ''}</span>` : 'Tipp: [Kaffee] vor einem Satz wünscht dieses Bild.';
}

/* ---------- Liste ---------- */
const STATUS = { offen: 'Nicht eingesprochen', eingesprochen: 'Eingesprochen', erledigt: 'Erledigt' };
const ZEICHEN = { offen: '', eingesprochen: '🎙', erledigt: '✓' };
const WEITER = { offen: 'eingesprochen', eingesprochen: 'erledigt', erledigt: 'offen' };
const DRINGEND = /heute|morgen|fällig/i;
const STAND = { gesendet: 'Unterwegs zum Mac', laeuft: 'Dein Mac baut das Video', fertig: 'Video mit deiner Stimme ist fertig', fehler: 'Hat nicht geklappt' };
let texte = [], lage = null, erledigtOffen = false;
const folgenOffen = new Set();
try { texte = JSON.parse(localStorage.getItem('prompter.texte') || '[]'); } catch { /* unlesbar: neu laden */ }

// „geplant 31.12., 08:30 Uhr“: Jahr so wählen, dass das Datum am nächsten an heute liegt
function termin(t) {
  const m = /(\d{1,2})\.(\d{1,2})\.(?:\D{0,3}(\d{1,2}):(\d\d))?/.exec(t.hinweis || '');
  if (!m) return null;
  const jetzt = new Date(), d = new Date(jetzt.getFullYear(), m[2] - 1, +m[1], +(m[3] ?? 23), +(m[4] ?? 59));
  if (d - jetzt > 183 * 864e5) d.setFullYear(d.getFullYear() - 1);
  else if (jetzt - d > 183 * 864e5) d.setFullYear(d.getFullYear() + 1);
  return d;
}
const vorbei = (t) => !istTeil(t) && termin(t) < Date.now() && termin(t) !== null;
const nachTermin = (a, b) => (termin(a) ?? 8.64e15) - (termin(b) ?? 8.64e15);
// Offene Shorts, die noch nicht online sind, in der Reihenfolge ihrer Termine
const dranListe = () => texte.filter((t) => !istTeil(t) && t.status === 'offen' && !vorbei(t)).sort(nachTermin);
let vorbeiOffen = false;
function zeile(t) {
  const li = bau('li', 'eintrag ' + t.status), haken = bau('button', 'haken', ZEICHEN[t.status]), auf = bau('button', 'oeffnen');
  haken.setAttribute('aria-label', `${STATUS[t.status]}. Antippen für: ${STATUS[WEITER[t.status]]}`);
  haken.onclick = () => abhaken(t, haken);
  auf.append(bau('b', '', kurz(t)), bau('small', '', [!istTeil(t) && t.kanal, 'ca. ' + dauer([t]), !DRINGEND.test(t.hinweis || '') && t.hinweis].filter(Boolean).join(' · ')));
  if (DRINGEND.test(t.hinweis || '') && t.status === 'offen') auf.append(bau('small', 'dringend', t.hinweis));
  auf.append(bau('small', 'status', STATUS[t.status]));
  if (t.verarbeitung) auf.append(bau('small', 'stand ' + t.verarbeitung, istTeil(t) && t.verarbeitung === 'laeuft' && t.meldung || STAND[t.verarbeitung] + (t.meldung ? ': ' + t.meldung : '')));
  auf.onclick = () => oeffnen(t);
  li.append(haken, auf);
  return li;
}
// Einzelne Texte bleiben, Teile einer langen Folge werden ein Eintrag zum Aufklappen
function buendeln(liste) {
  const folgen = new Map(), aus = [];
  for (const t of [...liste].sort(nachTermin)) {
    const f = folgeVon(t);
    if (!f) { aus.push({ status: t.status === 'offen' && vorbei(t) ? 'vorbei' : t.status, li: () => zeile(t) }); continue; }
    if (!folgen.has(f)) { folgen.set(f, []); aus.push({ folge: f, teile: folgen.get(f) }); }
    folgen.get(f).push(t);
  }
  for (const e of aus) {
    if (!e.folge) continue;
    e.teile.sort((a, b) => teilNr(a) - teilNr(b));
    e.status = e.teile.some((t) => t.status === 'offen' || t.verarbeitung === 'fehler') ? 'offen' : e.teile.every((t) => t.status === 'erledigt') ? 'erledigt' : 'eingesprochen';
    e.li = () => langeFolge(e);
  }
  // Shorts haben einen Termin und stehen oben, lange Folgen darunter der Reihe nach
  return aus.sort((a, b) => (a.folge || '').localeCompare(b.folge || ''));
}
function langeFolge({ folge, teile, status }) {
  const li = bau('li', 'folge ' + status), d = bau('details'), kopf = bau('summary'), ul = bau('ul');
  const rest = teile.filter((t) => t.status === 'offen' || t.verarbeitung === 'fehler');
  kopf.append(bau('b', '', teile[0].titel.split(' · Teil ')[0]),
    bau('small', '', [teile[0].kanal, 'ca. ' + dauer(teile), teile[0].hinweis].filter(Boolean).join(' · ')),
    bau('small', 'status', `${teile.length - rest.length} von ${teile.length} Teilen eingesprochen` + (rest.length && rest.length < teile.length ? `, noch ca. ${dauer(rest)}` : '')));
  // Ein Strich je Teil: man sieht, wie viel noch fehlt
  const striche = bau('span', 'striche'); striche.setAttribute('aria-hidden', 'true');
  striche.append(...teile.map((t) => bau('i', rest.includes(t) ? '' : 'da')));
  kopf.append(striche);
  d.open = folgenOffen.has(folge);
  d.ontoggle = () => { folgenOffen[d.open ? 'add' : 'delete'](folge); };
  ul.append(...teile.map(zeile)); d.append(kopf, ul); li.append(d);
  return li;
}
function karte(titel, text, ...mehr) {
  const k = bau('div', 'karte');
  k.append(bau('h2', '', titel), bau('p', '', text), ...mehr);
  return k;
}
function anmeldung() {
  const f = bau('form', 'karte'), name = bau('input'), pw = bau('input'), los = bau('button', 'gold', 'Anmelden'), m = bau('p', 'rot');
  Object.assign(name, { placeholder: 'Name', autocomplete: 'username', autocapitalize: 'none', required: true });
  Object.assign(pw, { placeholder: 'Passwort', type: 'password', autocomplete: 'current-password', required: true });
  name.setAttribute('aria-label', 'Name'); pw.setAttribute('aria-label', 'Passwort');
  f.append(bau('h2', '', 'Anmelden'), bau('p', '', 'Mit demselben Namen und Passwort wie in Jarvis. Danach siehst du deine Texte.'), name, pw, m, los);
  f.onsubmit = async (e) => {
    e.preventDefault(); los.disabled = true; m.textContent = '';
    try { await Daten.anmelden(name.value, pw.value); lage = null; await laden(); }
    catch (x) { m.textContent = x.art === 'anmelden' ? 'Name oder Passwort stimmt nicht.' : x.message; }
    los.disabled = false;
  };
  return f;
}
function zeichnen() {
  const box = $('liste'), teile = [];
  if (lage?.art === 'anmelden') { if (!box.querySelector('form')) box.replaceChildren(anmeldung()); return; }
  if (lage?.art === 'einrichten') teile.push(karte('Datenbank noch nicht eingerichtet', 'Es fehlt noch ein Schritt am Mac: Die Datei supabase-prompter.sql einmal in Supabase einfügen und ausführen. Danach erscheinen hier die Texte. Dein eigenes Skript kannst du unten schon aufnehmen.'));
  else if (lage) teile.push(bau('p', 'hinweis', lage.message + (texte.length ? ' Du siehst den letzten Stand.' : '')));
  const eintraege = buendeln(texte), gruppe = (s) => eintraege.filter((e) => e.status === s);
  const offen = gruppe('offen'), da = gruppe('eingesprochen').length;
  if (offen.length || da) {
    const f = bau('div', 'fort'), balken = bau('div', 'balken'), fuell = bau('i');
    fuell.style.width = Math.round(da / (offen.length + da) * 100) + '%';
    balken.append(fuell); f.append(bau('p', 'fort-text', `${da} von ${offen.length + da} eingesprochen`), balken); teile.push(f);
  }
  for (const [s, titel] of [['offen', 'Zum Einsprechen'], ['eingesprochen', 'Eingesprochen']]) {
    const g = gruppe(s);
    if (!g.length) continue;
    const ul = bau('ul'); ul.append(...g.map((e) => e.li()));
    // Der nächste Text ist die Hauptaufgabe: größer, mit eigenem Knopf
    const erster = ul.querySelector('.eintrag');
    if (s === 'offen' && !g[0].folge && erster) {
      const los = bau('button', 'gold los', 'Jetzt einsprechen');
      los.onclick = () => erster.querySelector('.oeffnen').click();
      erster.classList.add('dran'); erster.append(los);
    }
    teile.push(bau('h2', '', `${titel} (${g.length})`), ul);
  }
  const alt = gruppe('vorbei');
  if (alt.length) {
    const d = bau('details'), ul = bau('ul');
    d.open = vorbeiOffen; d.ontoggle = () => { vorbeiOffen = d.open; };
    ul.append(...alt.map((e) => e.li())); d.append(bau('summary', '', `Termin vorbei (${alt.length})`), ul);
    teile.push(d);
  }
  const fertig = gruppe('erledigt');
  if (fertig.length) {
    const d = bau('details'), ul = bau('ul');
    d.open = erledigtOffen; d.ontoggle = () => { erledigtOffen = d.open; };
    ul.append(...fertig.map((e) => e.li())); d.append(bau('summary', '', `Erledigt (${fertig.length})`), ul);
    teile.push(d);
  }
  if (!lage && !gruppe('offen').length) teile.unshift(karte('Nichts offen', 'Gerade gibt es keinen Text zum Einsprechen. Neue Texte erscheinen hier von selbst.'));
  box.replaceChildren(...teile);
}
async function laden() {
  try {
    texte = await Daten.texte(); lage = null;
    localStorage.setItem('prompter.texte', JSON.stringify(texte));
  } catch (e) { lage = e; }
  if (document.body.dataset.z === 'liste') zeichnen();
}
async function abhaken(t, knopf) {
  const alt = t.status, platz = knopf?.getBoundingClientRect();
  t.status = WEITER[alt]; zeichnen();
  const ziel = document.querySelector('.fort-text');
  if (alt === 'offen' && platz && ziel && ziel.getBoundingClientRect().top >= 0) window.Feinschliff?.bogen({ getBoundingClientRect: () => platz }, ziel);
  try { await Daten.status(t.id, t.status); lage = null; } catch (e) { t.status = alt; lage = e; zeichnen(); }
}
function oeffnen(t) {
  if (istTeil(t)) folgenOffen.add(folgeVon(t));
  aktiv = t; laufText(skript()); $('lauf').scrollTop = 0;
  zustand('bereit'); schaetzen();
}
$('frei').onclick = () => { aktiv = null; zustand('bereit'); schaetzen(); };
$('zurliste').onclick = () => {
  if (document.body.dataset.z === 'pruefen' && !gesichert && !confirm('Die Aufnahme ist noch nicht gesendet. Trotzdem verwerfen?')) return;
  if (document.body.dataset.z === 'pruefen') vergessen();
  testEnde(); $('hoeren').pause(); gesichert = true; aktiv = null; zustand('liste'); zeichnen(); laden();
};
// Stand der Verarbeitung nachladen, solange die Liste offen ist
const auffrischen = () => { if (!document.hidden && document.body.dataset.z === 'liste' && lage?.art !== 'anmelden') laden(); };
setInterval(auffrischen, 30000);
document.addEventListener('visibilitychange', auffrischen);
// iPhone gibt die Bildschirmsperre beim Wegwischen frei
document.addEventListener('visibilitychange', async () => { if (!document.hidden && rec?.state === 'recording') sperre = await navigator.wakeLock?.request('screen').catch(() => null); });

/* ---------- Wellenform ---------- */
// Zeigt die letzten Sekunden als Balken. Rot = übersteuert, blass = Stille.
let audio, pegelTakt, spitze = 0, laut = 0, zuletztLaut = 0, jeLaut = false;
function pegelStart(mik) {
  audio = new (window.AudioContext || window.webkitAudioContext)();
  audio.resume?.();
  const an = audio.createAnalyser(); an.fftSize = 2048;
  const werte = new Uint8Array(an.fftSize), balken = [], c = $('welle'), g = c.getContext('2d');
  audio.createMediaStreamSource(mik).connect(an);
  spitze = laut = 0; jeLaut = false; zuletztLaut = performance.now();
  let boden = 0.02, naechster = 0;
  $('ton').hidden = false;
  const farbe = (n) => getComputedStyle(document.documentElement).getPropertyValue(n);
  const gold = farbe('--gold'), rot = farbe('--rot'), leise = farbe('--leise');
  const f = (t) => {
    pegelTakt = requestAnimationFrame(f);
    an.getByteTimeDomainData(werte);
    laut = Math.max(laut, werte.reduce((m, v) => Math.max(m, Math.abs(v - 128)), 0) / 128);
    if (t < naechster) return;
    naechster = t + 40;
    // Grundrauschen lernt langsam nach oben und schnell nach unten, Sprache liegt deutlich darüber
    boden = laut < boden ? laut * 0.3 + boden * 0.7 : Math.min(boden * 1.004 + 0.00002, 0.1);
    const spricht = laut > Math.max(0.03, boden * 3);
    if (spricht) { zuletztLaut = t; jeLaut = true; }
    if (document.body.dataset.z === 'laeuft') spitze = Math.max(spitze, laut);
    const b = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 3);
    if (c.width !== Math.round(b * dpr)) { c.width = Math.round(b * dpr); c.height = Math.round(h * dpr); }
    balken.push([laut, spricht]); while (balken.length > b / 5) balken.shift();
    laut = 0;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, b, h);
    balken.forEach(([l, s], i) => {
      const hoch = Math.max(2, Math.min(1, Math.sqrt(l) * 1.1) * h);
      g.fillStyle = l > 0.97 ? rot : s ? gold : leise;
      g.fillRect(b - (balken.length - i) * 5, (h - hoch) / 2, 3, hoch);
    });
  };
  pegelTakt = requestAnimationFrame(f);
}
function pegelEnde() {
  cancelAnimationFrame(pegelTakt);
  audio?.close(); audio = null;
  $('ton').hidden = true;
}

/* ---------- Mikrofontest: zeigt Name und Ausschlag, nimmt nichts auf ---------- */
let test = null, testet = false;
function testEnde() {
  if (!test) return;
  test.getTracks().forEach((t) => t.stop()); test = null;
  pegelEnde(); tonweg('playback'); $('mik').setAttribute('aria-pressed', 'false');
}
$('mik').onclick = async () => {
  if (test) { testEnde(); return; }
  if (testet || startet) return;
  testet = true;
  try { test = await mikrofon(); } catch { keinMikrofon(); }
  testet = false;
  if (!test) return;
  $('tonname').textContent = `Test: ${mikName(test)}. Sprich etwas, es wird nichts aufgenommen.`;
  $('mik').setAttribute('aria-pressed', 'true');
  pegelStart(test);
};

// Bildwünsche im laufenden Text golden und klein
function laufText(text) {
  const t = bau('div', 'worte');
  t.append(...text.split(/(\[[^\]]*\])/).map((s) => s.startsWith('[') ? bau('span', 'wunsch', '▣ ' + s.slice(1, -1) + ' ') : document.createTextNode(s)));
  $('lauf').replaceChildren(bau('div', 'rand oben'), t, bau('div', 'rand unten'));
}

// Angeschlossenes Mikrofon (Funk, USB) vor dem eingebauten nehmen. Ohne Echo- und Rauschfilter:
// die schalten am iPhone gern auf das eingebaute zurück und klingen schlechter.
const ROH = { echoCancellation: false, noiseSuppression: false };
const EINGEBAUT = /iphone|ipad|macbook|built-?in|internal|integriert|eingebaut/i;
const KEIN_MIK = /virtual|blackhole|aggregate|teams|zoom/i;
const mikName = (m) => m.getAudioTracks()[0].label || 'Mikrofon';
// iPhone: Ohne diese Umschaltung bleibt der Ton nach einer Aufnahme leise auf der Hörmuschel
const tonweg = (art) => { try { if (navigator.audioSession) navigator.audioSession.type = art; } catch { /* älteres Gerät */ } };
async function mikrofon() {
  tonweg('play-and-record');
  const erst = await navigator.mediaDevices.getUserMedia({ audio: ROH });
  const name = erst.getAudioTracks()[0].label;
  if (name && !EINGEBAUT.test(name)) return erst;
  const alle = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  const extern = alle.find((g) => g.kind === 'audioinput' && g.deviceId !== 'default' && g.label && !EINGEBAUT.test(g.label) && !KEIN_MIK.test(g.label));
  if (!extern) return erst;
  erst.getTracks().forEach((t) => t.stop());
  return navigator.mediaDevices.getUserMedia({ audio: { ...ROH, deviceId: { exact: extern.deviceId } } })
    .catch(() => navigator.mediaDevices.getUserMedia({ audio: ROH }));
}

const HAKEN = '<svg class="fertig-haken" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" pathLength="100"/><path d="M20 33l8 8 16-18" pathLength="100"/></svg>';
const zeig = (html) => { $('di').innerHTML = html; $('d').showModal(); $('d').scrollTop = 0; };
const keinMikrofon = () => zeig('<h2>Kein Mikrofon</h2><p>Bitte den Zugriff in den Einstellungen erlauben.</p>');
$('hilfe').onclick = () => zeig('<h2>So gehts</h2><ol><li>In der Liste stehen die Texte, die du einsprechen sollst. Der Kreis links hakt ab: nicht eingesprochen, eingesprochen, erledigt.</li><li>Externes Mikrofon anschließen und auf 🎙 tippen. Du siehst seinen Namen und deinen Ausschlag, aufgenommen wird dabei nichts.</li><li>Text antippen, dann Aufnehmen. Der Text läuft weiter, solange du sprichst. Ein Tipp auf den Text hält ihn an.</li><li>Versprochen? Den ganzen Satz einfach noch einmal sagen, die letzte Fassung zählt.</li><li>Stopp, anhören, „Aufnahme senden“. Dein Mac baut das Video mit deiner Stimme. Schickst du nichts, bleibt die Fassung mit Thorsten.</li></ol><h2>Lange Folgen</h2><p>„Wie war es wirklich?“ wird nur mit deiner Stimme veröffentlicht. Antippen klappt die Teile auf. Jeden Teil einzeln aufnehmen und senden, danach kommt gleich der nächste. Du kannst jederzeit aufhören und später weitermachen. Passt ein Teil nicht, sprichst du nur diesen neu.</p><h2>Eigenes Skript</h2><p>Unten in der Liste. Mit [Kaffee] vor einem Satz wünschst du dir dieses Bild. Teilen, „In Dateien sichern“, dann iCloud Drive → Daily Vlog → Voiceover.</p>');
$('neu').onclick = () => zeig('<h2>Neu (29.12.2026)</h2><p>Tempo steht jetzt als Zahl da, mit − und +.</p><p>Du kannst beim Aufnehmen im Text wischen, er läuft danach von dort weiter.</p><p>Die Aufnahmezeit steht groß oben.</p><p>Eine noch nicht gesendete Aufnahme bleibt auch nach dem Schließen da.</p><p>Der nächste Termin steht oben, Vergangenes ist eingeklappt. Nach dem Senden kommt gleich der nächste Text.</p><p>Der nächste Text steht jetzt groß oben, mit eigenem Knopf „Jetzt einsprechen“.</p><p>Ein Balken zeigt, wie viele Texte schon eingesprochen sind, bei langen Folgen ein Strich je Teil.</p><p>Beim Senden dreht sich ein Ring und wird zum Haken, sobald deine Aufnahme angekommen ist.</p><h2>24.12.2026</h2><p>Lange Folgen stehen jetzt in Teilen in der Liste. Du sprichst und sendest jeden Teil einzeln.</p><p>Die App öffnet jetzt mit einer Liste deiner Texte zum Abhaken.</p><p>Mit 🎙 testest du das Mikrofon. Beim Test und beim Sprechen siehst du deine Stimme als Wellenform.</p><p>Der Text wartet, wenn du eine Pause machst (abschaltbar).</p><p>„Aufnahme senden“ schickt deine Stimme an den Mac, der sie in das Video einbaut.</p><p>Ein angeschlossenes Mikrofon (Funk oder USB) wird automatisch genommen.</p>');

/* ---------- Ungesendete Aufnahme merken (nur auf diesem Gerät) ---------- */
const lager = (modus, tu) => new Promise((ok, nein) => {
  const o = indexedDB.open('prompter', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('a');
  o.onerror = () => nein(o.error);
  o.onsuccess = () => {
    const tx = o.result.transaction('a', modus), r = tu(tx.objectStore('a'));
    tx.oncomplete = () => { o.result.close(); ok(r.result); };
    tx.onerror = tx.onabort = () => { o.result.close(); nein(tx.error); };
  };
});
const merken = () => lager('readwrite', (s) => s.put({ datei, aktiv, mikro }, 'letzte')).catch(() => {});
const vergessen = () => lager('readwrite', (s) => s.delete('letzte')).catch(() => {});
async function zurueckholen() {
  const m = await lager('readonly', (s) => s.get('letzte')).catch(() => null);
  if (!m || document.body.dataset.z !== 'liste' || rec) return;
  ({ datei, aktiv, mikro } = m); gesichert = false;
  laufText(aktiv ? skript() : await datei[1].text()); $('lauf').scrollTop = 0;
  $('hoeren').src = URL.createObjectURL(datei[0]);
  zustand('pruefen');
  $('info').textContent = 'Diese Aufnahme war noch nicht gesendet.';
}

/* ---------- Aufnahme ---------- */
let gestartet = 0, rec, datei, takt, sperre, uhr, abbruch, pause = false, startet = false, gesichert = true, mikro = '';
// Tipp auf den Text hält den Lauf an und setzt ihn fort. Wischen geht immer, danach läuft er von dort weiter.
let finger = false, handBis = 0, zustandText = '';
const hand = () => { handBis = performance.now() + 700; };
$('lauf').onclick = () => { if (document.body.dataset.z === 'laeuft') { pause = !pause; handBis = 0; } };
$('lauf').addEventListener('touchstart', () => { finger = true; }, { passive: true });
for (const e of ['touchend', 'touchcancel']) $('lauf').addEventListener(e, () => { finger = false; hand(); }, { passive: true });
$('lauf').addEventListener('touchmove', hand, { passive: true });
$('lauf').addEventListener('wheel', hand, { passive: true });
$('lauf').addEventListener('scroll', () => { if (performance.now() < handBis) hand(); }, { passive: true });   // Schwung abwarten
function rollen() {
  const box = $('lauf'), text = box.querySelector('.worte'), n = Math.max(1, woerter(skript())), start = performance.now();
  let alt = start, pos = 0;
  box.scrollTop = 0;
  pause = false; finger = false; handBis = 0;
  const f = (t) => {
    // Wartet bei Sprechpausen. Hört die App nach 5 Sekunden noch gar nichts, läuft der Text trotzdem.
    const wartet = $('folgt').checked && (jeLaut ? t - zuletztLaut > 1500 : t - start < 5000);
    const vonHand = finger || t < handBis;
    if (vonHand) pos = box.scrollTop;
    else if (!pause && !wartet) {
      // Höhe des Textes geteilt durch seine Sprechzeit, gilt so bei jeder Schriftgröße
      pos = Math.min(pos + text.offsetHeight * $('wpm').value / (n * 60) * Math.min(100, Math.max(0, t - alt)) / 1000, box.scrollHeight - box.clientHeight);
      box.scrollTop = pos;
    }
    alt = t;
    const neu = pause ? 'Text angehalten' : vonHand ? '' : wartet ? 'wartet auf dich' : '';
    if (neu !== zustandText) $('zeitstand').textContent = zustandText = neu;
    takt = requestAnimationFrame(f);
  };
  takt = requestAnimationFrame(f);
}

function fertig(teile, mik) {
  mik.getTracks().forEach((t) => t.stop());
  cancelAnimationFrame(takt);
  clearInterval(uhr);
  pegelEnde();
  tonweg('playback');
  sperre?.release();
  const typ = rec.mimeType.split(';')[0], d = new Date(), z = (n) => String(n).padStart(2, '0');
  const name = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
  datei = [
    new File(teile, name + (typ.includes('mp4') ? '.m4a' : '.webm'), { type: typ }),
    new File([skript()], name + '.txt', { type: 'text/plain' }),
  ];
  gesichert = false;
  URL.revokeObjectURL($('hoeren').src);
  $('hoeren').src = URL.createObjectURL(datei[0]);
  $('info').textContent = spitze < 0.08 ? '⚠️ Sehr leise. Näher ans Mikrofon und neu aufnehmen.' : spitze > 0.98 ? '⚠️ Übersteuert. Etwas weiter weg und neu aufnehmen.' : 'Pegel gut. Anhören, dann senden.';
  const lang = (Date.now() - gestartet) / 1000, soll = sekunden(woerter(skript()));
  if (lang < soll * 0.6) $('info').textContent = `⚠️ Nur ${mmss(lang)} von ca. ${mmss(soll)}. Fehlt etwas?`;
  $('info').append(` · 🎙 ${mikro}`);
  zustand('pruefen');
  $('tonhilfe').hidden = EINGEBAUT.test(mikro);
  merken();
}

async function countdown() {
  abbruch = false;
  zustand('countdown');
  for (const n of [3, 2, 1]) {
    $('zahl').textContent = n;
    await new Promise((r) => setTimeout(r, 800));
    if (abbruch) return false;
  }
  return true;
}

// liste | bereit | countdown | laeuft | pruefen
function zustand(z) {
  document.body.dataset.z = z;
  const vorn = z === 'laeuft' || z === 'countdown', liste = z === 'liste';
  $('liste').hidden = $('frei').hidden = !liste;
  $('text').hidden = vorn || liste || !!aktiv;
  $('lauf').hidden = liste || !(vorn || aktiv);
  $('marke').hidden = !vorn;
  $('zeit').hidden = !vorn;
  if (vorn && z === 'countdown') { $('zeituhr').textContent = '0:00'; $('zeitsoll').textContent = 'gleich geht es los'; $('zeitstand').textContent = zustandText = ''; }
  $('zahl').hidden = z !== 'countdown';
  $('regler').hidden = $('auf').hidden = liste;
  $('folgen').hidden = z !== 'bereit';
  $('zurliste').hidden = liste || vorn;
  $('hoeren').hidden = $('teilen').hidden = z !== 'pruefen';
  $('senden').hidden = z !== 'pruefen' || !aktiv;
  $('tonhilfe').hidden = true;
  $('auf').querySelector('span').textContent = { bereit: 'Aufnehmen', countdown: 'Abbrechen', laeuft: 'Stopp', pruefen: 'Neu' }[z] || '';
}

$('auf').onclick = async () => {
  if (rec?.state === 'recording') { rec.stop(); return; }
  if (document.body.dataset.z === 'countdown') { abbruch = true; return; }
  if (startet || testet) return;
  startet = true;
  const vorher = document.body.dataset.z;
  $('hoeren').pause();   // sonst läuft die alte Aufnahme in die neue hinein
  testEnde();
  let mik;
  try { mik = await mikrofon(); } catch { startet = false; keinMikrofon(); return; }
  const teile = [];
  // 96 kbit/s: für eine Stimme reichlich, und 10 Minuten (7 MB) passen durch den Versand (höchstens 10 MB)
  rec = new MediaRecorder(mik, { audioBitsPerSecond: 96000 });
  mikro = mikName(mik);
  $('tonname').textContent = 'Aufnahme mit: ' + mikro;
  rec.ondataavailable = (e) => teile.push(e.data);
  rec.onstop = () => fertig(teile, mik);
  startet = false;
  laufText(skript());
  $('lauf').scrollTop = 0;
  pegelStart(mik);
  // Anruf oder gezogenes Mikrofon: sofort sichern statt stumm weiterlaufen
  mik.getAudioTracks()[0].onended = () => { abbruch = true; if (rec.state === 'recording') rec.stop(); };
  if (!await countdown()) { mik.getTracks().forEach((t) => t.stop()); pegelEnde(); tonweg('playback'); zustand(vorher); schaetzen(); $('tonhilfe').hidden = true; return; }   // „Neu“ abgebrochen: die alte Aufnahme bleibt
  zustand('laeuft');
  rec.start();
  const start = gestartet = Date.now();
  const soll = mmss(sekunden(woerter(skript())));
  const tick = () => { $('zeituhr').textContent = mmss((Date.now() - start) / 1000); $('zeitsoll').textContent = 'von ca. ' + soll; };
  tick(); uhr = setInterval(tick, 250);
  rollen();
  sperre = await navigator.wakeLock?.request('screen').catch(() => null);
};

$('senden').onclick = async () => {
  const knopf = $('senden'), t = aktiv;
  knopf.disabled = $('auf').disabled = $('zurliste').disabled = true;
  const ring = window.Feinschliff?.ring(knopf);
  if (!ring) knopf.textContent = 'Wird gesendet …';
  $('info').textContent = 'Wird gesendet …';
  try {
    await Daten.senden(t.id, datei[0], mikro);
    gesichert = true; vergessen();
    await ring?.haken(250);
    // Die Liste kann inzwischen neu geladen sein, dann steht der Text dort als eigener Eintrag
    for (const x of [t, ...texte.filter((x) => x.id === t.id)]) Object.assign(x, { status: 'eingesprochen', verarbeitung: 'gesendet', meldung: '' });
    $('hoeren').pause();
    // Lange Folge: gleich weiter mit dem nächsten Teil, der noch fehlt
    const rest = istTeil(t) ? texte.filter((x) => folgeVon(x) === folgeVon(t) && (x.status === 'offen' || x.verarbeitung === 'fehler')).sort((a, b) => teilNr(a) - teilNr(b)) : [];
    const weiter = istTeil(t) ? rest.find((x) => teilNr(x) > teilNr(t)) || rest[0] : dranListe().find((x) => x.id !== t.id);
    if (weiter) { oeffnen(weiter); $('info').textContent = istTeil(t) ? `✓ Teil ${teilNr(t)} gesendet. Weiter mit ${kurz(weiter)}` : `✓ Gesendet. Nächster Text, noch ${dranListe().length} offen.`; }
    else { aktiv = null; zustand('liste'); zeichnen(); laden(); }
    if (!weiter) zeig(istTeil(t) ? HAKEN + '<h2>Alle Teile gesendet</h2><p>Dein Mac prüft sie und baut dann die lange Folge. Passt ein Teil nicht, steht es in der Liste.</p>' : HAKEN + '<h2>Gesendet</h2><p>Dein Mac holt die Aufnahme und baut sie in das Video ein. Den Stand siehst du in der Liste.</p>');
  } catch (e) {
    await ring?.fehler();
    $('info').textContent = `⚠️ Nicht gesendet: ${e.message} Die Aufnahme ist noch da. Nochmal senden oder teilen.`;
  }
  knopf.disabled = $('auf').disabled = $('zurliste').disabled = false;
  knopf.textContent = 'Aufnahme senden';
};
$('teilen').onclick = async () => {
  if (navigator.canShare?.({ files: datei })) { await navigator.share({ files: datei }).then(() => { gesichert = true; vergessen(); }, () => {}); return; }
  for (const f of datei) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); }
  gesichert = true;
};
zustand('liste');
zeichnen();
laden();
zurueckholen();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
