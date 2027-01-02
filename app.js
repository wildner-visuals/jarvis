(function () {
  'use strict';

  const C = window.JC_CONFIG;
  const SITZUNG = 'jarvis.sitzung.v1';
  const BEANTWORTET = 'jarvis.beantwortet';   // IDs schon geklickter Fragen, bis der Mac sie aus den Daten nimmt
  const $ = (id) => document.getElementById(id);
  const P = window.JPlus;
  let daten = {};        // key -> { wert, stand }
  let admin = false;     // Julius: nur er sieht die Mac-Bereiche (die Daten schützt die Datenbank)
  let timerDaten = null;
  const gross = matchMedia('(min-width: 1100px)');   // ab hier ist „Heute“ das große Fenster

  /* ---------- Hilfen ---------- */
  function el(tag, attrs, kinder) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kinder || []).forEach((k) => { if (k !== null && k !== undefined) e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return e;
  }
  function leer(text) { return el('p', { class: 'leise', text: text }); }
  function zeile(links, rechts) {
    return el('div', { class: 'zeile' }, [el('div', null, links), rechts ? el('div', { class: 'wert' }, [rechts]) : null]);
  }
  function feld(obj, namen) {
    for (const n of namen) if (obj && obj[n] !== undefined && obj[n] !== null && obj[n] !== '') return obj[n];
    return '';
  }
  function zahl(x) {
    return typeof x === 'number' ? x.toLocaleString('de-DE', { maximumFractionDigits: 2 }) : String(x ?? '');
  }
  function meldung(text) {
    const m = $('meldung');
    if (!text) { m.hidden = true; m.textContent = ''; return; }
    m.hidden = false; m.textContent = text;
  }
  /* Kurze Rückmeldung unten: art = ok | info | warn | fehler */
  let toastTimer = null;
  // aktion (optional): { text: 'Rückgängig', tun: function }
  const HAKEN = '<svg class="cs-haken" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="1"/><path d="M7.4 12.5l3.1 3.1 6.1-6.7" pathLength="1"/></svg>';
  function toast(text, art, aktion) {
    const t = $('toast');
    t.querySelectorAll('.cs-haken').forEach((h) => h.remove());
    if (art === 'ok') t.insertAdjacentHTML('afterbegin', HAKEN);
    const knopf = $('toast-aktion');
    $('toast-text').textContent = text;
    t.className = 'toast ' + (art || 'info');
    t.hidden = true; void t.offsetWidth; t.hidden = false;   // Animation neu starten
    knopf.hidden = !aktion;
    knopf.onclick = aktion ? () => { t.hidden = true; aktion.tun(); } : null;
    if (aktion) knopf.textContent = aktion.text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, aktion ? 6000 : ((art === 'warn' || art === 'fehler') ? 5000 : 3000));
  }

  /* Solange ein Blatt offen ist, scrollt der Hintergrund nicht mit */
  function hintergrundSperren() { document.body.classList.toggle('blatt-offen', [...document.querySelectorAll('.blatt-hg')].some((x) => !x.hidden)); }
  function fokusZurueck(e) { if (e && e.isConnected && e !== document.body) e.focus({ preventScroll: true }); }

  /* Blatt für Hilfe und Neuigkeiten */
  function blatt(titel, punkte, nachZu) {
    $('blatt-titel').textContent = titel;
    let inhalt = punkte;
    if (Array.isArray(punkte)) {
      inhalt = el('ul');
      punkte.forEach(([kopf, text]) => inhalt.append(el('li', null, [el('b', { text: kopf }), ' ' + text])));
    }
    $('blatt-inhalt').replaceChildren(inhalt);
    $('blatt-zu').textContent = Array.isArray(punkte) ? 'Verstanden' : 'Schließen';
    const hg = $('blatt-hg');
    const herkunft = document.activeElement;
    hg.hidden = false;
    hg.firstElementChild.scrollTop = 0;   // immer oben anfangen
    hintergrundSperren();
    const zu = () => { hg.hidden = true; hintergrundSperren(); fokusZurueck(herkunft); if (nachZu) nachZu(); };
    $('blatt-zu').onclick = zu;
    hg.onclick = (e) => { if (e.target === hg) zu(); };
    $('blatt-zu').focus({ preventScroll: true });   // sonst springt das Blatt ans Ende
  }
  window.JBlatt = blatt;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('blatt-hg').hidden) $('blatt-zu').click(); });
  const HILFE = [
    ['Das Fenster:', 'Lampe und Lichterkette brennen, solange der Mac antwortet. Der Bildschirm leuchtet, wenn dort etwas arbeitet. Hat die Katze die Augen offen, wartet etwas auf dich.'],
    ['Großer Bildschirm:', 'Lass Jarvis einfach offen, am besten mit „Vollbild“. Jede Minute holt der Mac frische Daten, alle 2 Stunden auch die Zahlen. Kostet kein Kontingent, und der Bildschirm bleibt an.'],
    ['Braucht dich:', 'Fragen beantwortest du mit Ja oder Nein, Sitzungen öffnest du mit einem Tipp. „Später“ blendet etwas bis morgen aus.'],
    ['Aktualisieren (Pfeil oben):', '„Kostenlos“ holt alles ohne Claude, „Mit Claude“ kostet Kontingent, „Arbeitsablauf“ zeigt, was der Mac gerade rechnet. Herunterziehen lädt nur neu, was schon da ist.'],
    ['Entscheidungen:', 'oben auf Heute. Eine Karte nach der anderen mit Vorschlag und Warum. Die Antwort wird am Mac nur notiert, gestartet wird nichts. „Zurück“ nimmt die letzte zurück.'],
    ['Zu sichten:', 'Fotos mit Ja oder Nein durchwischen. Erst „Urteil abschicken“ zählt, ohne Urteil ist nichts freigegeben. Liegt unter Mac.'],
    ['Idee:', 'einsprechen oder tippen. Sie wird gesammelt, umgesetzt wird nichts von allein. Lange auf eine Idee drücken kopiert sie.'],
    ['Habit-Tracker:', 'auf Heute antippen, dann aufklappen: abhaken, zählen, Gewohnheiten anlegen und ändern.'],
    ['Upload-Kalender:', 'auf Heute zwischen Programm und Zahlen wechseln, beim Programm auch die Plattform und mit den Pfeilen bis 5 Wochen voraus. „Kanal-Dashboard“ darunter zeigt alles.'],
    ['Meine Apps:', 'Karten unter Heute, am großen Bildschirm unter Apps.'],
    ['Seite anpassen:', 'unten auf Heute oder unter Mac: Farbe, Himmel, Fensterbild, Schrift, Knöpfe und Karten. Gilt nur für dieses Gerät.'],
    ['Kacheln verschieben:', 'unter Apps lange drücken und ziehen, auch in eine eigene Gruppe.'],
    ['Alles andere:', 'Termine, Zahlen, Projekte, Briefing, Festplatte und Einstellungen findest du oben unter Mac. Die Lupe durchsucht alles.']
  ];
  const NEWS_ID = '2027-01-02-programm';
  const NEWS = [
    ['Programm blättern:', 'Mit den Pfeilen siehst du bis zu 5 Wochen voraus, auf Heute und im Kanal-Dashboard.'],
    ['Entscheidungen:', 'Alles, was auf dich wartet, liegt als Kartenstapel oben auf Heute: Vorschlag lesen, Ja, Nein oder Später.'],
    ['Habit-Tracker auf Heute:', 'ein Fenster zum Ausklappen mit allem aus dem Habit-Tracker. Der Reiter 2027 ist dafür weg, deine Daten bleiben gleich.'],
    ['Auf- und zuklappen:', 'Am Handy stehen auf Heute nur noch die Namen mit Kurzwert. Antippen klappt auf, Jarvis merkt sich, was offen war.'],
    ['Upload-Kalender:', 'Auf Heute steht jetzt das Programm für YouTube, TikTok und Instagram, daneben die Kurven der letzten 7 Tage. Ausblenden unter „Seite anpassen“.'],
    ['Aktualisieren mit Bericht:', 'Nach „Kostenlos aktualisieren“ siehst du, was neu ist, ob die Kanal-Zahlen geprüft sind und was jeder Rechner gemeldet hat.'],
    ['Deine zwei Rechner:', 'Ganz oben auf Heute steht, ob Mac mini und MacBook arbeiten und ab wann sie frei sind. Antippen zeigt Schlange, Geplantes und Lücken.'],
    ['Zu sichten:', 'Fotos für „Foto erwacht“ wischst du jetzt hier durch, rechts Ja, links Nein. Unter Mac oder oben bei „Braucht dich“.'],
    ['Seite anpassen:', 'unten auf Heute oder unter Mac stellst du Farbe, Himmel, Fensterbild, Schrift, Knöpfe und Karten selbst ein.'],
    ['Neuer Look:', 'ein warmes Lo-Fi-Zimmer mit Fenster, Lampe und Katze. Was darin leuchtet, zeigt den echten Stand vom Mac.'],
    ['Ein Fenster für den großen Bildschirm:', 'alles Wichtige ohne Aufklappen, mit Vollbild und frischen Daten jede Minute.'],
    ['Vier Reiter am Handy:', 'Heute, Kanäle, Apps und Mac. Selteneres liegt oben unter Mac.'],
    ['Kanäle:', 'je Kanal das nächste Video und bis wann geplant ist.']
  ];
  function neuigkeitenZeigen() {
    try { if (localStorage.getItem('jarvis.news') === NEWS_ID) return; } catch (e) { return; }
    blatt('Neu in Jarvis', NEWS, () => localStorage.setItem('jarvis.news', NEWS_ID));
  }
  function verborgeneLesen() { try { return JSON.parse(localStorage.getItem('jarvis.verborgen') || '[]'); } catch (e) { return []; } }
  function verborgeneSpeichern(liste) { localStorage.setItem('jarvis.verborgen', JSON.stringify(liste)); zeichneJetzt(); }

  /* ---------- Anmeldung (Name und Passwort, wie bei den Familien-Apps) ---------- */
  const KONTEN = { pan: 'pan@haushalt.local' };
  function sitzungLesen() { try { return JSON.parse(localStorage.getItem(SITZUNG) || 'null'); } catch (e) { return null; } }
  function sitzungSpeichern(s) {
    if (!s) { localStorage.removeItem(SITZUNG); return; }
    localStorage.setItem(SITZUNG, JSON.stringify({
      access: s.access_token, refresh: s.refresh_token,
      ablauf: Date.now() + (s.expires_in || 3600) * 1000
    }));
  }
  // Eine hängende Verbindung (Mac gerade aufgewacht) darf den Dauerbetrieb nicht minutenlang aufhalten
  const zeitlimit = () => (window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined);
  async function authRuf(pfad, body) {
    const r = await fetch(C.url + '/auth/v1' + pfad, {
      method: 'POST', signal: zeitlimit(),
      headers: { apikey: C.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.msg || d.error_description || d.error || ('Fehler ' + r.status)), { status: r.status });
    return d;
  }
  // abgelehnt: dieses Token wollte die Datenbank nicht, also erneuern, auch wenn es laut Uhr noch gilt
  async function gueltigesToken(abgelehnt) {
    const s = sitzungLesen();
    if (!s) return null;
    if (s.ablauf - Date.now() > 60000 && s.access !== abgelehnt) return s.access;
    // Nur eine Erneuerung zur selben Zeit, der Erneuerungs-Schlüssel gilt nur einmal
    if (!erneuert) erneuert = authRuf('/token?grant_type=refresh_token', { refresh_token: s.refresh }).then((neu) => { sitzungSpeichern(neu); return neu; }).finally(() => { erneuert = null; });
    try {
      return (await erneuert).access_token;
    } catch (e) {
      const n = sitzungLesen();
      if (n && n.refresh !== s.refresh) return n.access;   // ein anderer Tab (z. B. das Kanal-Dashboard) war schneller
      if (e.status >= 400 && e.status < 500 && e.status !== 429) { abmelden(); return null; }
      throw new Error(KEIN_NETZ);   // ohne Netz angemeldet bleiben
    }
  }
  let erneuert = null;
  const KEIN_NETZ = 'Keine Verbindung. Du siehst den letzten Stand.';
  function abmelden() {
    if (timerDaten) { clearInterval(timerDaten); timerDaten = null; }   // sonst räumt der Minuten-Takt die Anmeldeseite leer
    sitzungSpeichern(null);
    symbolZahl(0);
    ['jarvis.daten', 'jarvis.besuch', 'jarvis.spaeter', 'jarvis.chat-entwurf', AUFTRAG, LAUF].forEach((k) => localStorage.removeItem(k));
    daten = {}; macAntwort = ''; angefragt = 0; letzterStand = ''; vollGeladen = false; gezeichnet = false; admin = false; besuchBasis = null;
    window.JHub.abmelden();
  }

  // Eigene Konto-Daten lesen (ohne body) oder ergänzen (mit body): gleicht Gruppen zwischen Geräten ab
  async function konto(body) {
    const t = await gueltigesToken();
    if (!t) { ansichtAnmelden(); throw new Error('Bitte neu anmelden.'); }
    const r = await fetch(C.url + '/auth/v1/user', {
      method: body ? 'PUT' : 'GET',
      headers: { apikey: C.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!r.ok) throw new Error('Konto ' + r.status);
    return r.json();
  }

  /* ---------- Daten ---------- */
  async function api(pfad, optionen) {
    const o = optionen || {};
    const t = await gueltigesToken(o.abgelehnt);
    if (!t) { ansichtAnmelden(); throw new Error('Bitte neu anmelden.'); }
    let r;
    try { r = await fetch(C.url + '/rest/v1/' + pfad, {
      method: o.methode || 'GET', signal: zeitlimit(),
      headers: Object.assign({ apikey: C.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, o.kopf || {}),
      body: o.body ? JSON.stringify(o.body) : undefined
    }); } catch (e) { throw Object.assign(new Error(KEIN_NETZ), { netz: true }); }
    if (r.status === 401 && !o.abgelehnt) return api(pfad, Object.assign({}, o, { abgelehnt: t }));   // einmal mit erneuerter Anmeldung
    if (r.status === 401) { abmelden(); ansichtAnmelden(); throw new Error('Sitzung abgelaufen.'); }
    if (!r.ok) throw Object.assign(new Error('Serverfehler ' + r.status), { status: r.status });
    if (r.status === 204) return null;
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  }

  let letzterStand = '', geholt = '';
  // Gibt { stand, alt, geaendert, leer } zurück, bei Fehler null
  async function datenLaden() {
    try {
      // Nach dem ersten Laden nur holen, was der Mac seitdem neu geschickt hat
      const zeilen = await api('jarvis_daten?select=key,wert,stand&key=not.like.sichten_bild_*' + (vollGeladen ? '&stand=gt.' + encodeURIComponent(letzterStand) : ''));
      if (!sitzungLesen()) return null;   // inzwischen abgemeldet: nichts mehr auf dem Gerät ablegen
      if (!vollGeladen) daten = {};
      vollGeladen = zeilen.length > 0 || vollGeladen;
      zeilen.forEach((z) => { daten[z.key] = z; });
      const neuster = neusterStand();
      if (zeilen.length) { try { localStorage.setItem('jarvis.daten', JSON.stringify(daten)); } catch (e) { /* Speicher voll: nur ohne Schnellstart */ } }
      const alt = !neuster || (Date.now() - new Date(neuster).getTime()) > 20 * 60 * 1000;
      const geaendert = !!neuster && neuster !== geholt;
      geholt = neuster;
      letzterStand = Object.values(daten).reduce((n, z) => (z.stand > n ? z.stand : n), '');   // Abholmarke: alle Zeilen
      const stand = standZeigen();
      meldung('');
      if (!neuerTag()) { if (zeilen.length || !gezeichnet) allesZeichnen(); else zeichneJetzt(); }
      besuchPruefen();
      ideenNachsenden();
      ideenPruefen();
      return { stand: stand, alt: alt, geaendert: geaendert, leer: !neuster };
    } catch (e) {
      if (e.message) meldung(e.message);
      return null;
    }
  }
  // Abgehakte Ideen bleiben verborgen, bis der Mac sie aus den Daten genommen hat
  const w = (key) => { const v = (daten[key] && daten[key].wert) || null; return v && key === 'ideen' ? ideenOhneErledigte(v) : v; };
  let vollGeladen = false, gezeichnet = false;
  function neusterStand() { return Object.values(daten).reduce((n, z) => (z.stand > n && !String(z.key).startsWith('rechner_') ? z.stand : n), ''); }
  const ALT_MS = 20 * 60 * 1000;
  const uhrText = (d) => d.toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });
  // „vor 5 Min.“, „vor 3 Std.“, „vor 2 Tagen“
  function vorText(n) {
    const min = Math.max(0, Math.floor((Date.now() - new Date(n).getTime()) / 60000));
    return min < 1 ? 'gerade eben' : min < 60 ? 'vor ' + min + ' Min.' : min < 48 * 60 ? 'vor ' + Math.floor(min / 60) + ' Std.' : 'vor ' + Math.floor(min / 1440) + ' Tagen';
  }
  /* Antwortet der Mac? Er sendet nur auf Auftrag, alte Daten allein heißen also noch nicht, dass er schläft.
     '' = noch nicht gefragt, fragt, da, stumm (90 Sekunden keine Antwort), fehler, netz */
  let macAntwort = '';
  function lage() {
    const n = neusterStand(), alt = !n || Date.now() - new Date(n).getTime() > ALT_MS;
    const b = w('bots') || {};
    const laufend = [
      ...(b.bots || []).filter((x) => x.status === 'arbeitet' && !botVeraltet(x, b)).map((x) => ({ titel: x.name || 'Bot', sub: x.zeile || '', bot: x })),
      ...sitzungenOffen().filter((x) => x.status === 'arbeitet').map((x) => ({ titel: x.titel || 'Sitzung', sub: 'Claude arbeitet daran', sitzung: x }))
    ];
    return { n, alt, laufend, wach: !!n && !alt };
  }
  function standSatz(l) {
    if (!l.n) return macAntwort === 'stumm' ? 'Der Mac antwortet nicht.' : macAntwort === 'netz' ? 'Keine Verbindung.' : 'Noch keine Daten vom Mac.';
    const d = new Date(l.n), heute = d.toDateString() === new Date().toDateString();
    const stand = 'Stand ' + (heute ? '' : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + ', ') + uhrText(d) + ' Uhr, ' + vorText(l.n);
    if (!l.alt) return stand;
    const satz = { fragt: 'Ich frage den Mac nach neuen Daten.', stumm: 'Der Mac antwortet nicht.', fehler: 'Der Mac konnte nichts Neues senden.', netz: 'Keine Verbindung.' }[macAntwort];
    return (satz ? satz + ' ' : '') + stand;
  }
  function standZeigen() {
    const l = lage();
    $('stand').textContent = standSatz(l);
    $('stand').classList.toggle('alt', l.alt);
    $('mac-lage').textContent = standSatz(l);
    $('mac-lage').classList.toggle('alt', l.alt);
    return l.n ? new Date(l.n).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '';
  }
  let gezeichnetTag = '';
  function allesZeichnen() {
    gezeichnet = true;
    gezeichnetTag = new Date().toDateString();
    zeichneHeute(); zeichneTermine(); zeichneZahlen(); zeichneProjekte(); zeichnePlatte(); zeichneBots(); zeichneSichten(); zeichneJetzt();
  }
  // Neuer Tag: auch ohne Netz und ohne neue Daten alles neu rechnen (heute, morgen, Woche)
  function neuerTag() {
    if (!gezeichnet || gezeichnetTag === new Date().toDateString()) return false;
    wocheTag = 0;
    allesZeichnen();
    window.JHub.heuteLaden(); window.JVorne.laden();   // sonst landet ein Haken auf den Karten noch beim Vortag
    return true;
  }
  // Letzten Stand sofort zeigen, das Netz liefert danach nach
  function schnellstart() {
    try { daten = JSON.parse(localStorage.getItem('jarvis.daten') || '{}') || {}; } catch (e) { daten = {}; }
    if (Object.keys(daten).length) { standZeigen(); allesZeichnen(); }
  }

  /* ---------- Fragen der Claude-Sitzungen (nur Julius): Ja oder Nein, die Antwort geht als Auftrag an den Mac ---------- */
  function fragenOffen() {
    const weg = lesen(BEANTWORTET, []), roh = w('fragen');
    return admin && Array.isArray(roh) ? roh.filter((f) => f && f.id && f.text && !weg.includes(f.id)) : [];
  }
  async function frageBeantworten(f, wort) {
    merken(BEANTWORTET, [...lesen(BEANTWORTET, []), f.id].slice(-100));
    zeichneJetzt();
    const zurueck = (text) => { merken(BEANTWORTET, lesen(BEANTWORTET, []).filter((x) => x !== f.id)); zeichneJetzt(); toast(text, 'fehler'); };
    let id;
    try { id = await auftragSenden('bots', { aktion: 'antwort', id: f.id, antwort: wort.toLowerCase() }); }
    catch (e) { zurueck('Nicht gesendet, die Frage steht noch da. ' + (e.message || '')); return; }
    toast('„' + wort + '“ gesendet.', 'ok');
    try {
      const z = await auftragAbwarten(id, 60);
      if (!z) toast('Gesendet. Der Mac holt die Antwort, sobald er wach ist.', 'info');
      else if (z.status === 'fehler') zurueck('Der Mac hat die Antwort nicht angenommen, die Frage steht wieder da.');
    } catch (e) { /* abgemeldet: die Antwort liegt schon beim Auftrag */ }
  }

  /* ---------- Ansichten ---------- */
  function zeichneSichten() {
    window.JSichten.setze(w('sichten'));
    const n = window.JSichten.offen();
    kurz('sichten', n ? n + ' Fotos warten' : 'Nichts zu sichten', n ? String(n) : '', n ? 'warn' : '');
  }
  /* Kurzstand einer Zeile unter „Mac“: eine Zeile Text und optional eine Zahl; art = gut | warn | schlecht */
  function kurz(name, text, zahlText, art) {
    $(name + '-kurz').textContent = text;
    const z = $(name + '-zahl');
    if (!z) return;
    z.hidden = !zahlText;
    z.textContent = zahlText || '';
    z.className = 'marke ' + (art || '');
  }

  /* Kontingent-Verlauf: die Messpunkte kommen vom Mac ([Zeit in s, Rest 5 Std., Rest Woche]).
     Schläft der Mac, bleibt eine Lücke. */
  function kvLinie(ko) {
    const von = Date.now() - 24 * 3600000;
    const p = (ko.verlauf || []).map((q) => [q[0] * 1000, q[1]]).filter((q) => q[0] >= von && q[1] !== null);
    if (p.length < 3) return el('p', { class: 'leise klein', text: 'Verlauf: erscheint, sobald der Mac ein paar Werte gemessen hat.' });
    const B = 300, H = 64, x = (t) => ((t - von) / (Date.now() - von)) * B, y = (v) => H - (v / 100) * (H - 4) - 2;
    // Beim Zurücksetzen des Fensters springt der Wert nach oben: dort die Linie unterbrechen
    let d = '';
    p.forEach((q, i) => { const v = p[i - 1]; d += (!v || q[1] > v[1] + 8 || q[0] - v[0] > 3600000 ? 'M' : 'L') + x(q[0]).toFixed(1) + ' ' + y(100 - q[1]).toFixed(1) + ' h0.1 '; });
    const svg = '<svg viewBox="0 0 ' + B + ' ' + H + '" class="kv-linie" role="img" aria-label="Verlauf des 5-Stunden-Limits, 24 Stunden"><line x1="0" y1="' + y(85) + '" x2="' + B + '" y2="' + y(85) + '" class="kv-knapp"/><path d="' + d + '"/></svg>';
    const box = el('div', { class: 'kv' });
    box.innerHTML = svg;
    box.append(el('div', { class: 'kv-fuss' }, [el('span', { text: '24 Std. zurück' }), el('span', { text: '5-Std.-Limit, verbraucht in %' }), el('span', { text: 'jetzt' })]));
    return box;
  }

  function zeichneHeute() {
    const b = w('briefing');
    $('briefing').textContent = typeof b === 'string' ? b : '–';
    kurz('briefing', typeof b === 'string' ? b : 'Noch kein Briefing');
    const bs = typeof b === 'string' && daten.briefing.stand;
    $('briefing-stand').textContent = bs ? 'Stand ' + gemessen(bs) : '';
    zeichneKontingentSeite();
    zeichneMeldungen();
  }
  /* Wochenplan: unsere eigenen Tagesgrenzen, Stand bis Tagesende, Woche Do bis Do.
     Quelle: Gedächtnis „Arbeitsweise Durcharbeiten nach Neustart“, Abschnitt Grenzen. Dort ändern, dann hier. */
  const TAGESGRENZEN = [14, 29, 43, 57, 71, 86, 95];
  function wochenplan(ko) {
    const f = ko && (ko.fenster || []).find((x) => /woche/i.test(x.label));
    if (!f) return null;
    const p = P.prognose(f, ko.stand, new Date());
    if (!p) return null;
    const TAG = 86400000, neu = p.art === 'neu';
    let start = p.reset - 7 * TAG;
    if (neu) start = p.reset + Math.floor((Date.now() - p.reset) / (7 * TAG)) * 7 * TAG;
    const heuteNr = Math.min(6, Math.max(0, Math.floor((Date.now() - start) / TAG)));
    const benutzt = neu ? 0 : Math.round(f.verbraucht);
    const tage = TAGESGRENZEN.map((grenze, i) => {
      const von = start + i * TAG, werte = (ko.verlauf || []).filter((q) => q[0] * 1000 >= von && q[0] * 1000 < von + TAG && q[2] !== null && q[2] !== undefined);
      return { von, grenze, anteil: grenze - (i ? TAGESGRENZEN[i - 1] : 0), stand: i === heuteNr ? benutzt : i < heuteNr && werte.length ? Math.round(100 - werte[werte.length - 1][2]) : null };
    });
    return { tage, heuteNr, benutzt, grenze: TAGESGRENZEN[heuteNr], ende: start + 7 * TAG };
  }
  const planSatz = (w_) => w_.benutzt <= w_.grenze ? 'Heute noch ' + (w_.grenze - w_.benutzt) + ' % frei' : (w_.benutzt - w_.grenze) + ' % über dem Plan';
  function wochenKnopf(ko) {
    const wp = wochenplan(ko);
    if (!wp) return null;
    return el('button', { type: 'button', class: 'wp-knopf' + (wp.benutzt > wp.grenze ? ' drueber' : ''), 'data-ziel': 'wochenplan' }, [el('b', { text: 'Wochenplan' }), el('span', { text: planSatz(wp) + ' ›' })]);
  }
  function zeichneWochenplan(ko) {
    const box = $('wochenplan-inhalt'), wp = wochenplan(ko);
    if (!wp) return box.replaceChildren(leer('Noch keine Werte vom Mac.'));
    const tag = (ms, o) => new Date(ms).toLocaleDateString('de-DE', o);
    const balken = (stand, grenze) => {
      const i = el('i', null), m = el('u', null);
      i.style.width = Math.min(100, stand || 0) + '%'; m.style.left = grenze + '%';
      return el('div', { class: 'wp-bar', 'aria-hidden': 'true' }, [i, m]);
    };
    const teile = [
      el('div', { class: 'limit-kopf' }, [el('span', { text: planSatz(wp) }), el('b', { text: wp.benutzt + ' von ' + wp.grenze + ' %' })]),
      balken(wp.benutzt, wp.grenze),
      el('div', { class: 'sub', text: 'Woche übrig: ' + (100 - wp.benutzt) + ' %. Neu am ' + tag(wp.ende, { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + new Date(wp.ende).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr.' }),
      el('h3', { text: 'Tag für Tag' }),
      ...wp.tage.map((t, i) => el('div', { class: 'wp-tag' + (i === wp.heuteNr ? ' heute' : '') + (t.stand !== null && t.stand > t.grenze ? ' drueber' : '') }, [
        el('div', { class: 'wp-kopf' }, [el('span', { text: tag(t.von, { weekday: 'short', day: '2-digit', month: '2-digit' }) + (i === wp.heuteNr ? ' · heute' : '') }), el('span', { class: 'leise', text: '+' + t.anteil + ' %' }), el('b', { text: (t.stand === null ? '' : t.stand + ' / ') + t.grenze + ' %' })]),
        balken(t.stand, t.grenze)
      ])),
      el('h3', { text: 'Aufteilung' }),
      el('p', { class: 'klein', text: 'Dauerläufe (Kanäle, Routinen): Ziel 20 %, höchstens 40 %, nie über 50 %. Der Rest ist für Chats. 5 % bleiben Reserve. Im 5-Stunden-Fenster ab 80 % nichts Neues.' })
    ];
    if (Date.now() < new Date(2027, 0, 4, 1).getTime()) teile.push(el('p', { class: 'leise klein', text: 'Bis 4. Januar, 01:00 Uhr, gilt das doppelte Kontingent.' }));
    box.replaceChildren(...teile);
  }
  // Eigene Funktion, weil sie jede Minute neu rechnet: Reset und Prognose hängen an der Uhr
  function zeichneKontingentSeite() {
    const ko = w('kontingent');
    const kk = $('kontingent-inhalt');
    kk.replaceChildren();
    const stände = [];
    let knapp = null;
    if (ko && ko.fenster) {
      ko.fenster.forEach((f) => {
        const p = P.prognose(f, ko.stand, new Date());
        const rest = p && p.art === 'neu' ? 100 : Math.max(0, 100 - f.verbraucht);
        const fuell = el('i', null);
        fuell.style.width = (100 - rest) + '%';
        const eng = !!p && (p.art === 'knapp' || p.art === 'leer');
        stände.push((/woche/i.test(f.label) ? 'Wo. ' : /stunden/i.test(f.label) ? '5 Std. ' : f.label + ' ') + (100 - rest) + ' %');
        if (eng && !knapp) knapp = p.art === 'leer' ? 'Aufgebraucht' : p.leer <= Date.now() ? 'Wohl leer' : 'Leer ' + wannText(p.leer).replace('heute ', '').replace(' Uhr', '');
        kk.append(el('div', { class: 'limit' + (p && (p.art === 'knapp' || p.art === 'leer') ? ' knapp' : '') }, [
          el('div', { class: 'limit-kopf' }, [el('span', { text: f.label }), el('b', { text: (100 - rest) + ' % verbraucht' })]),
          el('div', { class: 'limit-bar', 'aria-hidden': 'true' }, [fuell]),
          el('div', { class: 'sub', text: prognoseText(p) })
        ]));
      });
      const wk = wochenKnopf(ko);
      if (wk) kk.append(wk);
      kk.append(kvLinie(ko));
      if (ko.stand) kk.append(el('div', { class: 'leise klein', text: 'Stand ' + new Date(ko.stand * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }));
    } else {
      kk.append(leer('Noch keine Werte. Erscheinen, sobald eine Claude-Code-Sitzung auf dem Mac läuft und der Sync hochlädt.'));
    }
    zeichneWochenplan(ko);
    kurz('kontingent', stände.join(', ') || 'Noch keine Werte', knapp ? 'knapp' : '', knapp ? 'schlecht' : '');
  }
  /* Tagesbot, Wächter und Ideen */
  function zeichneMeldungen() {
    const tb = w('tagesbot');
    const tk = $('tagesbot-inhalt');
    const hinweiseOffen = !!(tk.querySelector('details') || {}).open;   // aufgeklappt bleibt aufgeklappt
    tk.replaceChildren();
    if (tb) {
      tk.append(el('p', { class: 'leise klein', text: 'Stand ' + (feld(tb, ['stand']) || '?') }));
      if (tb.zusammenfassung) tk.append(el('p', { text: tb.zusammenfassung }));
      (tb.zahlen || []).forEach((z) => tk.append(zeile([el('div', { text: z.name }), el('div', { class: 'sub', text: z.aenderung || '' })], zahl(z.wert))));
      if ((tb.entscheidungen || []).length) {
        tk.append(el('h3', { text: 'Entscheidungen' }));
        tb.entscheidungen.forEach((e) => tk.append(zeile([el('div', { text: feld(e, ['was']) }), el('div', { class: 'sub', text: feld(e, ['vorschlag']) })])));
      }
      if ((tb.hinweise || []).length) {
        const det = el('details', null, [el('summary', { class: 'leise', text: 'Hinweise (' + tb.hinweise.length + ')' }), ...tb.hinweise.map((h) => el('p', { class: 'leise klein', text: h }))]);
        det.open = hinweiseOffen;
        tk.append(det);
      }
    } else {
      tk.append(leer('Noch kein Lauf. Erscheint nach dem nächsten Mac-Lauf.'));
    }
    const fragen = ((tb || {}).entscheidungen || []).length;
    kurz('tagesbot', !tb ? 'Noch kein Lauf' : tb.zusammenfassung || 'Stand ' + (feld(tb, ['stand']) || '?'), fragen ? fragen + ' offen' : '', fragen ? 'warn' : '');

    const wa = w('waechter') || [];
    const wk = $('waechter-inhalt');
    const verborgen = verborgeneLesen();
    const sichtbar = wa.filter((x) => !verborgen.includes(x.text));
    wk.replaceChildren();
    const meldungen = sichtbar.filter((x) => x.stufe !== 'ok');
    const rot = meldungen.some((x) => x.stufe === 'bad' || x.stufe === 'fehler');
    kurz('waechter', meldungen.length ? meldungen[0].text || '' : 'Alles ruhig', meldungen.length ? String(meldungen.length) : '', meldungen.length ? (rot ? 'schlecht' : 'warn') : '');
    if (!sichtbar.length) wk.append(leer('Alles ruhig, keine Meldungen.'));
    sichtbar.forEach((x) => {
      if (x.stufe === 'ok') { wk.append(zeile([el('div', null, [el('span', { class: 'stufe ok' }), x.text || ''])])); return; }
      const aus = el('button', { class: 'knopf zweit klein-knopf', type: 'button', text: 'ausblenden' });
      let knoepfe = aus;
      if (/YouTube-Zahlen/.test(x.text || '')) {
        const neu = el('button', { class: 'knopf klein-knopf', type: 'button', text: 'Aktualisieren' });
        neu.addEventListener('click', () => { if (!$('neu-laden').disabled) aktualisieren('youtube'); else toast('Es wird schon aktualisiert.', 'info'); });
        knoepfe = el('div', { class: 'waechter-knoepfe' }, [neu, aus]);
      }
      const z = zeile([el('div', null, [el('span', { class: 'stufe ' + (x.stufe || '') }), x.text || ''])], knoepfe);
      aus.addEventListener('click', () => {
        verborgeneSpeichern([...verborgeneLesen(), x.text]);
        z.classList.add('weg');
        setTimeout(zeichneHeute, 200);
        toast('Ausgeblendet.', 'info', { text: 'Rückgängig', tun: () => { verborgeneSpeichern(verborgeneLesen().filter((v) => v !== x.text)); zeichneHeute(); } });
      });
      wk.append(z);
    });
    if (verborgen.length) {
      const alle = el('button', { class: 'knopf zweit klein-knopf', type: 'button', text: verborgen.length + ' ausgeblendet, alle zeigen' });
      alle.addEventListener('click', () => { verborgeneSpeichern([]); zeichneHeute(); toast('Alle Meldungen wieder sichtbar.', 'ok'); });
      wk.append(alle);
    }

    const id = w('ideen') || {};
    const il = $('ideen-liste');
    il.replaceChildren();
    const neueste = (allesOffen.ideen && id.alle) || (id.neueste || []).slice(0, 6);
    kurz('ideen', neueste.length ? neueste[0].titel || '' : 'Keine Ideen', id.anzahl ? String(id.anzahl) : '');
    if (!neueste.length) il.append(leer('Keine Ideen.'));
    neueste.forEach((x) => {
      const z = zeile([el('div', { text: x.titel || '' }), el('div', { class: 'sub', text: datumText((x.datum || '').split('-').reverse().join('.')) })]);
      ideeKopierbar(z, x);
      if (x.id) z.append(ideeHaken(x));
      il.append(z);
    });
    if ((id.alle || []).length > 6) il.append(alleKnopf('ideen', id.alle.length, zeichneHeute));
  }

  /* Haken „Erledigt“: die Idee verschwindet sofort, der Mac überträgt sie in seine Ablage (nichts wird gelöscht).
     Gemerkt wird je Idee-Nummer { auftrag, zeit, titel }, bis die Daten vom Mac sie nicht mehr enthalten. */
  const IDEEN_WEG = 'jarvis.ideen.weg';
  function ideenOhneErledigte(v) {
    const weg = lesen(IDEEN_WEG, {});
    if (!Object.keys(weg).length) return v;
    const bleibt = (x) => !weg[x.id], neueste = (v.neueste || []).filter(bleibt);
    if (!v.alle) return Object.assign({}, v, { neueste: neueste });
    const alle = v.alle.filter(bleibt);
    return Object.assign({}, v, { alle: alle, anzahl: (v.anzahl || v.alle.length) - (v.alle.length - alle.length), neueste: alle.slice(0, (v.neueste || []).length).map((x) => neueste.find((n) => n.id === x.id) || x) });
  }
  function ideeMerken(id, wert) {
    const weg = lesen(IDEEN_WEG, {});
    if (wert) weg[id] = wert; else delete weg[id];
    merken(IDEEN_WEG, weg);
    zeichneMeldungen(); zeichneJetzt();
  }
  function ideeWiederDa(id, titel) {
    ideeMerken(id, null);
    toast('Nicht abgehakt, „' + String(titel || 'die Idee').slice(0, 60) + '“ ist wieder da.', 'fehler');
  }
  function ideeHaken(x) {
    const b = el('button', { type: 'button', class: 'haken', 'aria-label': 'Erledigt: ' + (x.titel || 'Idee'), title: 'Erledigt' });
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    b.addEventListener('pointerdown', (e) => e.stopPropagation());   // kein Kopieren beim langen Druck auf den Haken
    b.addEventListener('click', () => ideeAbhaken(x));
    return b;
  }
  function ideeAbhaken(x) {
    const eintrag = { zeit: Date.now(), titel: x.titel || '' };
    ideeMerken(x.id, eintrag);
    const gesendet = auftragSenden('bots', { aktion: 'idee_erledigt', id: x.id, titel: String(x.titel || '').slice(0, 120) }).then((nr) => {
      const jetzt = lesen(IDEEN_WEG, {})[x.id];
      if (jetzt && jetzt.zeit === eintrag.zeit) { ideeMerken(x.id, Object.assign({ auftrag: nr }, eintrag)); ideeAbwarten(x.id, nr); }
      return nr;
    }, () => { if (lesen(IDEEN_WEG, {})[x.id]) ideeWiederDa(x.id, x.titel); return null; });
    toast('Idee abgehakt.', 'ok', { text: 'Rückgängig', tun: () => ideeZurueck(x, gesendet) });
  }
  async function ideeAbwarten(id, nr) {
    try {
      const z = await auftragAbwarten(nr, 60), e = lesen(IDEEN_WEG, {})[id];
      if (!z || !e || e.auftrag !== nr) return;   // Mac schläft, oder inzwischen rückgängig gemacht
      if (z.status === 'fehler') ideeWiederDa(id, e.titel); else await datenLaden();
    } catch (err) { /* abgemeldet oder kein Netz: beim nächsten Laden wird nachgesehen */ }
  }
  // Der Auftrag liegt in der Reihenfolge hinter dem Abhaken, ein schlafender Mac arbeitet also beide richtig ab
  async function ideeZurueck(x, gesendet) {
    ideeMerken(x.id, null);
    if (!await gesendet) return;
    try {
      const z = await auftragAbwarten(await auftragSenden('bots', { aktion: 'idee_zurueck', id: x.id }), 60);
      if (z && z.status === 'fehler') toast('Der Mac konnte die Idee nicht zurückholen. Sie liegt in „Erledigte Ideen“.', 'fehler');
      else if (z) await datenLaden();
    } catch (e) { toast('Rückgängig ist nicht angekommen. Die Idee liegt in „Erledigte Ideen“ auf dem Mac.', 'fehler'); }
  }
  let ideenPruefung = false;
  async function ideenPruefen() {
    if (ideenPruefung) return;
    ideenPruefung = true;
    try {
      for (const [id, e] of Object.entries(lesen(IDEEN_WEG, {}))) {
        if (!e.auftrag) { if (Date.now() - e.zeit > 60000) ideeWiederDa(id, e.titel); continue; }   // App ging beim Senden zu
        const z = (await api('jarvis_auftraege?id=eq.' + e.auftrag + '&select=status'))[0];
        if ((lesen(IDEEN_WEG, {})[id] || {}).auftrag !== e.auftrag) continue;
        const v = daten.ideen && daten.ideen.wert, noch = !!v && (v.alle || v.neueste || []).some((x) => x.id === id);
        if (z && z.status === 'fehler') ideeWiederDa(id, e.titel);
        else if (!noch && (!z || z.status === 'fertig')) ideeMerken(id, null);
        else if (!z && Date.now() - e.zeit > 7 * 864e5) ideeMerken(id, null);
      }
    } catch (err) { /* kein Netz: später */ }
    finally { ideenPruefung = false; }
  }

  /* Lang drücken (etwa 0,6 Sekunden) kopiert Titel und Text der Idee, zum Einfügen in Claude Code */
  function ideeKopierbar(z, x) { langDruck(z, () => ideeKopieren(x)); }
  function langDruck(z, tun) {
    let timer = null;
    const abbrechen = () => { clearTimeout(timer); timer = null; };
    z.classList.add('kopierbar');
    z.addEventListener('pointerdown', () => { abbrechen(); timer = setTimeout(() => { timer = null; tun(); }, 600); });
    ['pointerup', 'pointerleave', 'pointercancel', 'pointermove'].forEach((n) => z.addEventListener(n, abbrechen));
    z.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  async function ideeKopieren(x) {
    const datum = datumText((x.datum || '').split('-').reverse().join('.'));
    const text = 'Idee vom ' + datum + ': ' + (x.titel || '') + (x.text ? '\n\n' + x.text : '');
    try {
      await navigator.clipboard.writeText(text);
      toast(x.text ? 'Idee kopiert. In Claude Code einfügen.' : 'Nur Titel kopiert, den Text hat der Mac noch nicht gesendet.', x.text ? 'ok' : 'warn');
    } catch (e) { toast('Kopieren hat nicht geklappt.', 'warn'); }
  }

  /* Zahl am App-Symbol (iPhone ab iOS 16.4, nur installiert und mit erlaubten Mitteilungen) */
  let letzteSymbolZahl = 0;   // die echte Zahl, damit der Minuten-Takt die stille Zeit selbst umsetzen kann
  function symbolZahl(n) {
    letzteSymbolZahl = n;
    if (!navigator.setAppBadge) return;
    // Stille Zeit: zwischen 22 und 7 Uhr bleibt das Symbol ohne Zahl
    const h = new Date().getHours();
    if (h >= 22 || h < 7) n = 0;
    (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  }
  // Jede Minute prüfen, damit die Zahl um 22 Uhr verschwindet und um 7 Uhr wieder erscheint
  setInterval(() => symbolZahl(letzteSymbolZahl), 60 * 1000);
  /* Heute fällig und überfällig, selbst gerechnet, weil der Mac-Stand alt sein kann */
  function terminZahlen() {
    const t = w('termine') || {}, alle = [...(t.ueberfaellig || []), ...(t.naechste || [])].filter((x) => typeof x !== 'string').map((x) => P.terminZeit(x, new Date()).tage);
    return { heute: alle.filter((n) => n === 0).length, ueber: alle.filter((n) => n !== null && n < 0).length };
  }
  function terminZaehler(t) {
    const z = terminZahlen();
    symbolZahl(z.heute + z.ueber);
    $('termine-ueberfaellig').parentNode.hidden = !(t.ueberfaellig || []).length;
    kurz('termine', z.ueber ? z.ueber + ' überfällig' + (z.heute ? ', ' + z.heute + ' heute' : '') : z.heute ? z.heute + (z.heute === 1 ? ' Termin heute' : ' Termine heute') : 'Heute nichts', z.ueber ? String(z.ueber) : '', 'warn');
  }
  /* Wochenstreifen: sieben Tage ab heute, Punkte = Termine, Tippen zeigt die Termine des Tages */
  let wocheTag = 0;
  function zeichneWoche(t) {
    const box = $('termine-woche');
    const heute = new Date(); heute.setHours(12, 0, 0, 0);   // mittags, damit die Zeitumstellung keinen Tag verschiebt
    const alle = (t.naechste || []).filter((n) => typeof n !== 'string').map((n) => ({ n, z: P.terminZeit(n, new Date()) }));
    const streifen = el('div', { class: 'woche', role: 'group', 'aria-label': 'Sieben Tage ab heute' });
    for (let i = 0; i < 7; i++) {
      const d = new Date(heute.getTime() + i * 86400000);
      const hier = alle.filter((a) => a.z.tage === i);
      const b = el('button', { type: 'button', class: 'woche-tag' + (i === 0 ? ' heute' : '') + (i === wocheTag ? ' aktiv' : '') + (hier.length ? ' mit' : ''), 'aria-pressed': String(i === wocheTag), 'aria-label': d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + hier.length + (hier.length === 1 ? ' Termin' : ' Termine') }, [
        el('small', { text: d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') }),
        el('b', { text: String(d.getDate()) }),
        el('span', { class: 'woche-punkte', 'aria-hidden': 'true' }, hier.slice(0, 3).map(() => el('i')))
      ]);
      b.addEventListener('click', () => { wocheTag = i; zeichneWoche(t); });
      streifen.append(b);
    }
    const tag = alle.filter((a) => a.z.tage === wocheTag).sort((a, c) => (a.z.min ?? 1440) - (c.z.min ?? 1440));
    const d0 = new Date(heute.getTime() + wocheTag * 86400000);
    const kopf = wocheTag === 0 ? 'Heute' : wocheTag === 1 ? 'Morgen' : d0.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    box.replaceChildren(streifen, el('div', { class: 'woche-liste' }, tag.length
      ? tag.map(({ n }) => zeile([el('div', { text: feld(n, ['titel', 'text', 'name', 'was']) }), el('div', { class: 'sub', text: [n.uhrzeit, n.bereich].filter(Boolean).join(', ') })]))
      : [el('p', { class: 'leise klein', text: kopf + ': frei.' })]));
  }
  function zeichneTermine() {
    const t = w('termine') || {};
    terminZaehler(t);
    zeichneWoche(t);
    for (const [id, liste] of [['termine-naechste', t.naechste], ['termine-ueberfaellig', t.ueberfaellig]]) {
      const box = $(id);
      box.replaceChildren();
      if (!liste || !liste.length) { box.append(leer(id === 'termine-naechste' ? 'Keine offenen Termine.' : 'Nichts überfällig.')); continue; }
      const tageVon = (x) => (typeof x === 'string' ? null : P.terminZeit(x, new Date()).tage);
      let gruppe = '';
      const minVon = (x) => (typeof x === 'string' ? 0 : (P.terminZeit(x, new Date()).min ?? 1440));
      [...liste].sort((a, c) => (tageVon(a) ?? 9999) - (tageVon(c) ?? 9999) || minVon(a) - minVon(c)).forEach((x) => {
        const g = tageVon(x);
        const neu = id !== 'termine-naechste' || g === null ? '' : g < 0 ? 'Vorbei' : g === 0 ? 'Heute' : g <= 7 ? 'Nächste 7 Tage' : 'Später';
        if (neu && neu !== gruppe) box.append(el('div', { class: 'zwischen', text: neu }));
        gruppe = neu;
        const titel = typeof x === 'string' ? x : feld(x, ['titel', 'text', 'name', 'was']);
        const datum = typeof x === 'string' ? '' : feld(x, ['datum', 'zeit', 'frist', 'stand']);
        const tage = typeof x === 'string' ? null : P.terminZeit(x, new Date()).tage;
        box.append(zeile([el('div', { text: titel }), el('div', { class: 'sub', text: [datumText(datum), x.uhrzeit, x.bereich].filter(Boolean).join(', ') })],
          tage === null ? null : el('span', { class: 'wann' + (tage === 0 ? ' heute' : tage < 0 ? ' vorbei' : ''), text: (tage === 0 && P.inZeit(P.terminZeit(x, new Date()).min, new Date())) || P.tageText(tage) })));
      });
    }
  }

  /* Kanäle. Zwei Quellen, beide werden woanders gepflegt und hier nur gelesen:
     kanal_dashboard (jarvis_daten, nur Pan): Aufrufe, Monetarisierung, Kampagnen, Plan. Steht nicht im öffentlichen Repo.
     kanaele/data.json: Rückfall mit dem Plan, wenn der Schlüssel fehlt. */
  let kanaele = null;
  async function kanaeleLaden() {
    try { kanaele = await (await fetch('kanaele/data.json', { cache: 'no-cache' })).json(); } catch (e) { /* letzter Stand bleibt */ }
    zeichneKanaele();
  }
  const summeV = (r) => (r || []).reduce((s, x) => s + (x.v || 0), 0);
  const isoTag = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function kanalDaten() {
    const d = w('kanal_dashboard'), jetzt = new Date();
    if (d && Array.isArray(d.kanaele) && d.kanaele.length) {
      return { stand: d.stand, voll: d, liste: d.kanaele.map((k) => {
        const kommt = (k.naechste || []).map((v) => ({ titel: v.titel, wann: new Date(v.wann) })).filter((v) => v.wann > jetzt).sort((a, b) => a.wann - b.wann);
        const bis = k.geplantBis && new Date(k.geplantBis) > jetzt ? new Date(k.geplantBis) : kommt.length ? kommt[kommt.length - 1].wann : null;
        return { name: k.name, farbe: k.farbe, abos: k.abos, aufrufe: k.aufrufe, online: k.online, stunden28: k.stunden28, naechstes: kommt[0] || null, bis, allein: !!bis && kommt.length === 1 && +bis === +kommt[0].wann, geplant: k.geplant || 0, v48: summeV(k.std) };
      }) };
    }
    if (!kanaele || !Array.isArray(kanaele.kanaele)) return null;
    // Wie im Kanal-Dashboard: „geplant“ mit vergangener Uhrzeit ist noch nicht bestätigt und zählt nicht mit
    return { stand: kanaele.stand, voll: null, liste: kanaele.kanaele.map((k) => {
      const g = k.videos.filter((v) => v.status === 'geplant').map((v) => ({ titel: v.titel, wann: new Date(v.datum + 'T' + (v.zeit || '23:59') + ':00'), ohneZeit: !v.zeit })).filter((v) => v.wann > jetzt).sort((a, b) => a.wann - b.wann);
      return { name: k.name, farbe: k.farbe, abos: k.abos, aufrufe: k.videos.reduce((s, v) => s + (v.aufrufe || 0), 0), online: k.videos.filter((v) => v.status === 'oeffentlich').length, stunden28: k.stunden28, naechstes: g[0] || null, bis: g.length ? g[g.length - 1].wann : null, allein: g.length === 1, geplant: g.length, v48: null };
    }) };
  }
  const tageAb = (d) => Math.round((new Date(isoTag(d) + 'T12:00:00') - new Date(isoTag(new Date()) + 'T12:00:00')) / 86400000);
  function tagKurz(d) {
    const n = tageAb(d);
    return n === 0 ? 'heute' : n === 1 ? 'morgen' : n > 1 && n < 7 ? d.toLocaleDateString('de-DE', { weekday: 'long' }) : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  }
  function kanalZeile(k) {
    const v = k.naechstes, bis = !k.bis ? 'nichts geplant' : k.allein ? 'danach nichts mehr' : 'geplant bis ' + tagKurz(k.bis);
    const knapp = !k.bis || tageAb(k.bis) < 2;
    const z = el('a', { class: 'eintrag kanal' + (knapp ? ' knapp' : ''), href: 'kanaele/' }, [
      el('span', { class: 'kanal-name' }, [el('i', { 'aria-hidden': 'true' }), el('b', { text: k.name }), k.v48 ? el('span', { class: 'kanal-plus', text: '+' + zahl(k.v48), title: zahl(k.v48) + ' Aufrufe in 48 Stunden' }) : null]),
      el('span', { class: 'kanal-wann', text: v ? tagKurz(v.wann) + (v.ohneZeit ? '' : ', ' + uhrText(v.wann)) : '' }),
      el('span', { class: 'kanal-titel', text: v ? v.titel || 'Titel fehlt' : k.bis ? 'Nächstes Video steht im neuen Stand' : 'Kein kommendes Video' }),   // der Mac schickt nur die nächsten 8
      el('span', { class: 'kanal-bis' + (knapp ? ' knapp' : ''), text: bis })
    ]);
    z.style.setProperty('--c', k.farbe);
    return z;
  }
  const gemessen = (iso) => { const d = new Date(iso), n = tageAb(d); return (n === 0 ? 'heute' : n === -1 ? 'gestern' : 'am ' + d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })) + ' um ' + uhrText(d) + ' Uhr'; };
  // Kanäle ohne Plan stehen in einer gemeinsamen Zeile, damit im großen Fenster alle Platz haben
  function kanalPause(liste) {
    if (!liste.length) return null;
    return el('a', { class: 'eintrag kanal-pause', href: 'kanaele/' }, [el('b', { text: 'Nichts geplant' }), el('small', { text: liste.map((k) => k.name + (k.v48 ? ' (+' + zahl(k.v48) + ')' : '')).join(', ') })]);
  }
  /* Kopf mit den Aufrufen aller Kanäle */
  function kanalSumme(d) {
    const s = (f) => zahl(d.voll.kanaele.reduce((a, k) => a + f(k), 0)), t = (n) => (k) => summeV((k.tage || []).slice(-n));
    return el('div', { class: 'kanal-summe' }, [
      // Ab einem Tag Alter dazusagen, sonst sehen alte Zahlen im Dauerbetrieb frisch aus
      el('div', { class: 'haupt' }, [el('b', { text: s((k) => summeV(k.std)) }), el('span', { text: 'Aufrufe in 48 Stunden' + (Date.now() - new Date(d.stand).getTime() > 86400000 ? ', Stand ' + new Date(d.stand).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : '') })]),
      el('div', null, [el('b', { text: s(t(7)) }), el('span', { text: 'in 7 Tagen' })]),
      el('div', null, [el('b', { text: s(t(30)) }), el('span', { text: 'in 30 Tagen' })])
    ]);
  }
  /* Ziele: Kampagnen und YouTube-Partnerprogramm (1.000 Abos und 10 Mio. Shorts-Aufrufe in 90 Tagen). Nächstes Ziel zuerst. */
  function kanalZiele(d) {
    const aus = [];
    (d.voll.kampagnen || []).forEach((c) => {
      const beste = (c.clips || []).filter((v) => !v.geplant).sort((a, b) => b.v - a.v)[0], v = beste ? beste.v || 0 : 0;
      aus.push({ titel: 'Kampagne ' + c.name, kurz: v >= c.ziel ? 'Ziel erreicht' : zahl(v) + ' von ' + zahl(c.ziel), text: v >= c.ziel ? 'Ziel erreicht: ' + zahl(v) + ' Aufrufe' : beste ? 'Bester Clip ' + zahl(v) + ' von ' + zahl(c.ziel) + ' Aufrufen' : 'Noch kein Clip online', anteil: v / c.ziel });
    });
    d.voll.kanaele.filter((k) => !k.partner).map((k) => ({ k, a: Math.min(1, k.abos / 1000), s: Math.min(1, (k.shorts90 || 0) / 1e7) })).sort((x, y) => y.a + y.s - x.a - x.s)
      .forEach(({ k, a, s }) => aus.push({ titel: k.name, text: zahl(k.abos) + ' von 1.000 Abos, ' + zahl(k.shorts90 || 0) + ' von 10 Mio. Shorts-Aufrufen', anteil: Math.min(a, s) }));
    return aus;
  }
  function zielZeile(z) { return el('div', { class: 'eintrag ziel' + (z.anteil >= 1 ? ' da' : '') }, [el('span', { class: 'eintrag-titel', text: z.titel }), el('small', { text: z.text }), balken(z.anteil * 100)]); }
  function zeichneKanaele() {
    zeichneOnline();
    const d = kanalDaten();
    if (window.JProgramm) window.JProgramm($('programm-kachel'), d && d.voll);
    if (!d) {
      ['kanal-tafel', 'kanal-liste', 'kanal-zahlen'].forEach((id) => { gezeigt.delete(id); $(id).replaceChildren(leer('Kanäle gerade nicht erreichbar.')); });
      $('kanal-ziele').hidden = true; $('kanal-kopf').replaceChildren();
      return;
    }
    const plan = [...d.liste].sort((a, b) => (a.naechstes ? +a.naechstes.wann : 9e15) - (b.naechstes ? +b.naechstes.wann : 9e15));
    const kampagne = d.voll ? kanalZiele(d).find((z) => z.titel.startsWith('Kampagne')) : null;
    listeFuellen('kanal-tafel', [d.voll ? kanalSumme(d) : null, ...plan.filter((k) => k.bis).map(kanalZeile), kanalPause(plan.filter((k) => !k.bis))].filter(Boolean),
      el('a', { class: 'fuss', href: 'kanaele/' }, [el('span', { text: kampagne ? kampagne.titel + ': ' + kampagne.kurz : 'Großes Kanal-Dashboard' }), el('span', { class: 'pfeil', 'aria-hidden': 'true', text: '›' })]));
    $('kanal-kopf').replaceChildren(...(d.voll ? [kanalSumme(d)] : []));
    $('kanal-liste').replaceChildren(...plan.map(kanalZeile));
    $('kanal-ziele').hidden = !d.voll;
    if (d.voll) {
      const partner = d.voll.kanaele.filter((k) => k.partner).map((k) => k.name), ziele = kanalZiele(d);
      $('kanal-ziele').replaceChildren(el('h2', { text: 'Geld verdienen' }), ...(partner.length ? [el('p', { class: 'leise', text: 'Verdient schon: ' + partner.join(', ') })] : []), ...ziele.slice(0, 4).map(zielZeile));
    }
    $('kanal-stand').textContent = (d.voll ? 'Gemessen ' : 'Nur der Plan, ohne Aufrufe. Stand ') + gemessen(d.stand) + '.';
    // Eine Tabelle: die Spaltennamen stehen einmal oben statt bei jedem Kanal
    const SPALTEN = [['Abos', 'abos'], ['Aufrufe', 'aufrufe'], ['Online', 'online'], ['Geplant', 'geplant'], ['Stunden', 'stunden28']];
    $('kanal-zahlen').replaceChildren(el('table', { class: 'kanal-tabelle' }, [
      el('thead', null, [el('tr', null, [el('th', { scope: 'col', class: 'kt-name', text: 'Kanal' }), ...SPALTEN.map((x) => el('th', { scope: 'col', text: x[0] }))])]),
      el('tbody', null, d.liste.map((k) => {
        const z = el('tr', null, [el('th', { scope: 'row', class: 'kt-name' }, [el('i', { 'aria-hidden': 'true' }), k.name]), ...SPALTEN.map((x) => el('td', { text: zahl(k[x[1]] || 0) }))]);
        z.style.setProperty('--c', k.farbe);
        return z;
      }))
    ]), el('p', { class: 'leise klein', text: 'Stunden: Wiedergabezeit in 28 Tagen. Gemessen ' + gemessen(d.stand) + '.' }));
    einpassen();
  }

  function zeichneZahlen() {
    if (kanaele || w('kanal_dashboard')) zeichneKanaele();
    const c = w('content') || {};
    // Älteste links: der Mac schickt die Videos nicht immer in dieser Reihenfolge
    const tagZahl = (x) => { const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(x.datum || ''); return m ? +(m[3] + m[2] + m[1]) : 0; };
    const v = [...(c.verlauf || [])].sort((a, b) => tagZahl(a) - tagZahl(b));
    const summe = v.reduce((s, x) => s + (x.aufrufe || 0), 0);
    kurz('zahlen', v.length ? zahl(summe) + ' Aufrufe bei ' + v.length + ' Videos' : 'YouTube, Kanäle, Testdepot');
    const yz = $('youtube-zahlen');
    yz.replaceChildren();
    yz.append(el('div', { class: 'raster' }, [
      el('div', null, [el('div', { class: 'leise klein', text: 'Videos' }), el('div', { class: 'kennzahl', text: String(v.length) })]),
      el('div', null, [el('div', { class: 'leise klein', text: 'Aufrufe gesamt' }), el('div', { class: 'kennzahl', text: zahl(summe) })])
    ]));
    const max = Math.max(1, ...v.slice(-14).map((x) => x.aufrufe || 0));
    const bx = $('youtube-balken');
    bx.replaceChildren();
    if (v.length) {
      const balken = el('div', { class: 'balken', role: 'img', 'aria-label': 'Aufrufe der letzten Videos' });
      v.slice(-14).forEach((x) => {
        const h = Math.max(2, Math.round(((x.aufrufe || 0) / max) * 100));
        const best = (x.aufrufe || 0) === max && max > 1;
        balken.append(el('div', { class: best ? 'best' : '', style: 'height:' + h + '%', 'data-wert': (x.aufrufe || 0) + ', ' + (x.datum || '') }));
      });
      const teil = v.slice(-14);
      const schnitt = teil.reduce((s, x) => s + (x.aufrufe || 0), 0) / teil.length;
      const linie = el('span', { class: 'schnitt', 'aria-hidden': 'true' });
      linie.style.bottom = Math.round((schnitt / max) * 100) + '%';
      balken.append(linie);
      bx.append(balken);
      bx.append(el('div', { class: 'balken-beschriftung' }, [el('span', { text: teil[0].datum || '' }), el('span', { text: teil[teil.length - 1].datum || '' })]));
      const bester = teil.reduce((a, x) => ((x.aufrufe || 0) > (a.aufrufe || 0) ? x : a));
      bx.append(el('p', { class: 'leise klein balken-satz', text: 'Gestrichelt: Schnitt ' + zahl(Math.round(schnitt)) + ' Aufrufe.' + (bester.aufrufe ? ' Stärkstes Video: ' + zahl(bester.aufrufe) + (bester.datum ? ' am ' + bester.datum : '') + '.' : '') }));
    } else {
      bx.append(leer('Noch keine YouTube-Zahlen.'));
    }

    const k = (w('paper') || {}).krypto;
    const kb = $('krypto');
    kb.replaceChildren();
    if (!k) { kb.append(leer('Noch keine Krypto-Daten.')); return; }
    kb.append(el('div', { class: 'raster' }, [
      el('div', null, [el('div', { class: 'leise klein', text: 'Depotwert (Testgeld)' }), el('div', { class: 'kennzahl', text: (typeof k.wert_eur === 'number' ? k.wert_eur.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '?') + ' €' })]),
      el('div', null, [el('div', { class: 'leise klein', text: 'Rendite' }), el('div', { class: 'kennzahl ' + (Number(k.rendite_prozent) > 0 ? 'plus' : Number(k.rendite_prozent) < 0 ? 'minus' : ''), text: (Number(k.rendite_prozent) > 0 ? '+' : '') + zahl(k.rendite_prozent) + ' %' })])
    ]));
    kb.append(zeile([el('div', { text: 'Offene Positionen' })], zahl(k.offene_positionen)));
    kb.append(zeile([el('div', { text: 'Letzter Lauf' })], k.letzter_lauf || '–'));
    if (k.fazit) kb.append(el('p', { class: 'leise klein', text: k.fazit }));
    kb.append(el('p', { class: 'leise klein', text: 'Nur Testgeld (Paper-Trading), kein echtes Geld.' }));
  }

  function zeichneProjekte() {
    const p = w('projekte') || {};
    $('projekte-titel').textContent = 'Projekte (' + (p.anzahl ?? 0) + ')';
    kurz('projekte', (p.zuletzt || []).length ? 'Zuletzt: ' + p.zuletzt[0].name : 'Keine Projekte', p.anzahl ? String(p.anzahl) : '');
    const pl = $('projekte-liste');
    pl.replaceChildren();
    ((allesOffen.projekte && p.alle) || p.zuletzt || []).forEach((x) => pl.append(zeile([el('div', { text: x.name || '' })], el('span', { class: 'sub', text: x.stand || '' }))));
    if (!(p.zuletzt || []).length) pl.append(leer('Keine Projekte.'));
    if ((p.alle || []).length > (p.zuletzt || []).length) pl.append(alleKnopf('projekte', p.alle.length, zeichneProjekte));

    const f = w('fortschritt') || {};
    const fb = $('fortschritt');
    fb.replaceChildren();
    const filter = sessionStorage.getItem('jarvis.filter') || 'alle';
    const chips = el('div', { class: 'chips' });
    [['alle', 'Alle'], ['laeuft', 'Läuft'], ['wartet', 'Wartet'], ['fertig', 'Fertig']].forEach(([k, t]) => {
      const b = el('button', { class: 'chip' + (filter === k ? ' aktiv' : ''), type: 'button', text: t });
      b.addEventListener('click', () => { sessionStorage.setItem('jarvis.filter', k); zeichneProjekte(); });
      chips.append(b);
    });
    const alleSchritte = f.schritte || [];
    const fertig = alleSchritte.filter((x) => x.status === 'fertig').length;
    fb.append(el('p', { class: 'leise klein', text: (f.titel || '') + (f.stand ? ', ' + f.stand : '') }));
    if (alleSchritte.length) {
      const bar = el('i', null); bar.style.width = Math.round((fertig / alleSchritte.length) * 100) + '%';
      fb.append(el('div', { class: 'fortschritt-kopf' }, [el('b', { text: fertig + ' von ' + alleSchritte.length + ' fertig' }), el('div', { class: 'fortschritt-bar', 'aria-hidden': 'true' }, [bar])]));
    }
    fb.append(chips);
    const schritte = (f.schritte || []).filter((s) => filter === 'alle' || s.status === filter);
    if (!schritte.length) fb.append(leer('Nichts in dieser Ansicht.'));
    schritte.forEach((s) => {
      const st = s.status === 'fertig' ? 'ok' : (s.status === 'laeuft' ? 'warnung' : '');
      fb.append(zeile([el('div', null, [el('span', { class: 'stufe ' + st }), s.text || ''])], el('span', { class: 'status-kapsel ' + (s.status || ''), text: ({ laeuft: 'läuft', wartet: 'wartet', fertig: 'fertig' })[s.status] || s.status || '' })));
    });
  }

  /* ---------- Ablauf ---------- */
  /* Uhr: tickt genau zur vollen Minute und rechnet dabei alles Zeitabhängige neu */
  function uhrZeigen() {
    const d = new Date();
    $('uhr').textContent = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    $('uhr-datum').textContent = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  /* Nachsehen, ob es eine neue Jarvis-Version gibt, höchstens alle 30 Minuten. Der Browser tut das nur beim Öffnen,
     ein dauernd offenes Fenster oder die App im Hintergrund des Handys bekäme sie sonst nie. */
  let versionUm = Date.now();
  function versionPruefen() {
    if (!('serviceWorker' in navigator) || !navigator.onLine || Date.now() - versionUm < 30 * 60000) return;
    versionUm = Date.now();
    navigator.serviceWorker.getRegistration().then((reg) => reg && reg.update()).catch(() => {});
  }
  // Seite neu rechnen, die gerade offen ist, aber keinen Knopf unter der Tastatur wegziehen
  function seiteAuffrischen(name, zeichnen) {
    const s = document.querySelector('.ansicht[data-ansicht="' + name + '"]');
    if (!s.hidden && !s.contains(document.activeElement)) zeichnen();
  }
  function minuteZeichnen() {
    uhrZeigen();
    if (document.hidden) return;
    versionPruefen();
    if (!gezeichnet || $('app').hidden) return;
    if (!neuerTag()) {
      zeichneJetzt(); zeichneKontingentSeite();
      if (kanaele || w('kanal_dashboard')) zeichneKanaele();
      seiteAuffrischen('termine', zeichneTermine); seiteAuffrischen('mac', zeichneBots);
    }
    wachPruefen();   // falls das System die Sperre von sich aus gelöst hat
  }
  (function ticken() {
    minuteZeichnen();
    setTimeout(ticken, 60000 - (Date.now() % 60000) + 40);
  })();
  // Gescrollter Text soll am iPhone nicht unter Uhrzeit und Akku stehen: dann deckt ein Streifen sie ab (style.css, body::before)
  addEventListener('scroll', () => document.body.classList.toggle('gerollt', window.scrollY > 12), { passive: true });
  const HAUPT = ['heute', 'kanaele', 'start', 'mac'];
  let oben = 'mac';   // von welchem Reiter eine Unterseite geöffnet wurde
  const reiterStelle = {};   // wo man in jedem Reiter war
  function tab(name) {
    const ansicht = document.querySelector('.ansicht[data-ansicht="' + name + '"]');
    if (!ansicht) return tab('heute');   // alte Reiternamen, z. B. „chat“
    const vorher = document.body.dataset.ansicht;
    if (vorher === name) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }   // zweiter Tipp: nach oben
    if (vorher) reiterStelle[vorher] = window.scrollY;
    wahlZeigen(false);
    const haupt = HAUPT.includes(name);
    if (haupt) oben = name; else if (HAUPT.includes(vorher)) oben = vorher;
    document.body.dataset.ansicht = name;
    document.querySelectorAll('.ansicht').forEach((s) => { s.hidden = s !== ansicht; });
    document.querySelectorAll('.tabs button').forEach((b) => {
      const an = b.dataset.tab === oben;
      b.classList.toggle('aktiv', an);
      if (an) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('kopf-titel').textContent = ansicht.dataset.titel || '';
    $('zurueck').hidden = haupt;
    $('zurueck-text').textContent = { heute: 'Heute', kanaele: 'Kanäle', start: 'Apps', mac: 'Mac' }[oben];
    sessionStorage.setItem('jarvis.tab', name);
    window.scrollTo(0, haupt ? reiterStelle[name] || 0 : 0);
    if (name === 'einstellungen') window.JHub.einstellungen();
    if (name === 'sichten') window.JSichten.zeichne();
    if (name === 'stapel') window.JStapel.zeichne();
    if (name === 'start' && gross.matches && vorher) window.JVorne.laden();   // hier liegen die Karten der eigenen Apps, sonst stünde ein Stand vom Öffnen da
    if (name === 'heute' && admin && vorher) minutenTaktHeute();
    einpassen(); wachPruefen();
  }
  $('zurueck').addEventListener('click', () => tab(oben));
  document.addEventListener('click', (e) => { const z = e.target.closest('[data-ziel]'); if (z) tab(z.dataset.ziel); });
  function timerDatenStart() { if (timerDaten) clearInterval(timerDaten); timerDaten = setInterval(minutenTakt, 60000); }
  /* Dauerbetrieb: Im großen Fenster jede Minute den Mac fragen (nur Kostenloses), aber nur solange es sichtbar ist.
     Dazu alle 15 Minuten die Kanäle und, wenn sie zu sehen sind, die Karten der eigenen Apps. */
  let takte = 0;
  function minutenTaktHeute() { if (gross.matches && document.body.dataset.ansicht === 'heute') frischAnfordern(); }
  function minutenTakt() {
    if (document.hidden) return;
    takte++;
    datenLaden();
    minutenTaktHeute();
    if (takte % 15 === 0) { kanaeleLaden(); if ($('vorne').offsetParent) window.JVorne.laden(); }
  }

  function ansichtAnmelden() {
    // Offene Blätter dürfen nicht über der Anmeldung liegen bleiben
    plusZu();   // beendet auch eine laufende Aufnahme
    ['blatt-hg', 'detail-hg', 'karten-hg', 'aktual-wahl'].forEach((id) => { $(id).hidden = true; });
    document.body.classList.remove('blatt-offen', 'karten-offen');
    sprechenStop();
    $('app').hidden = true;
    $('login').hidden = false;
    delete document.body.dataset.ansicht;
    wachPruefen();
    $('login-fehler').textContent = '';
  }
  async function ansichtApp() {
    $('login').hidden = true;
    $('app').hidden = false;
    vollGeladen = false; gezeichnet = false;
    let ich;
    try { ich = window.JHub.anmelden(sitzungLesen().access); }
    catch (e) { abmelden(); ansichtAnmelden(); return; }   // unlesbare Sitzung: neu anmelden
    if (!ich.admin) { aussperren(); return; }
    rolle(ich.admin);
    if (!navigator.onLine) meldung(KEIN_NETZ);
    tab(sessionStorage.getItem('jarvis.tab') || 'heute');
    ich = await window.JHub.abgleichen();
    if (!ich) return;    // inzwischen abgemeldet
    if (!ich.admin) { aussperren(); return; }
    if (admin) setTimeout(neuigkeitenZeigen, 600);
  }
  // Mac-Bereiche, Suche und Aktualisieren nur für Julius
  function rolle(istAdmin) {
    admin = istAdmin;
    if (admin) window.JVorne.laden();
    if (!admin) return;
    schnellstart(); zeichneJetzt(); datenLaden(); kanaeleLaden(); timerDatenStart(); frischAnfordern();
  }

  const NUR_PAN = 'Jarvis ist nur für Pan.';
  function aussperren() { abmelden(); ansichtAnmelden(); $('login-fehler').textContent = NUR_PAN; }
  // Vor dem Speichern der Anmeldung: nur das Pan-Konto kommt rein
  async function istPan(token) {
    const r = await fetch(C.url + '/rest/v1/rpc/ist_pan', { method: 'POST', headers: { apikey: C.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) throw new Error('Konto konnte nicht geprüft werden. Bitte noch einmal.');
    return (await r.json()) === true;
  }
  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('login-fehler').textContent = '';
    const absenden = $('login-knopf');
    if (absenden.disabled) return;
    const eingabe = $('name').value.trim().toLowerCase();
    const konto = eingabe.includes('@') ? eingabe : KONTEN[eingabe];
    if (!konto) { $('login-fehler').textContent = 'Unbekannter Name.'; return; }
    absenden.disabled = true;
    const ring = window.Feinschliff ? Feinschliff.ring(absenden) : null;   // Ladering, wird bei Erfolg zum Haken
    try {
      const passwort = $('passwort').value;
      const d = await authRuf('/token?grant_type=password', { email: konto, password: passwort });
      $('passwort').value = '';
      if (!d.access_token) throw new Error('Keine Sitzung erhalten.');
      if (!(await istPan(d.access_token))) throw new Error(NUR_PAN);
      sitzungSpeichern(d);
      if (ring) await ring.haken(150);
      ansichtApp();
      toast('Angemeldet.', 'ok');
    } catch (err) {
      $('login-fehler').textContent = /invalid login/i.test(err.message) ? 'E-Mail oder Passwort stimmt nicht.'
        : err instanceof TypeError || err.name === 'TimeoutError' ? 'Keine Verbindung. Bitte noch einmal versuchen.' : err.message;
      if (ring) await ring.fehler();
    } finally { absenden.disabled = false; }
  });

  function abmeldenFragen() { if (!confirm('Von Jarvis abmelden?')) return; abmelden(); ansichtAnmelden(); toast('Abgemeldet.', 'info'); }
  $('hub-abmelden').addEventListener('click', abmeldenFragen);
  ['einstellungen-knopf', 'mac-einstellungen'].forEach((id) => $(id).addEventListener('click', () => tab('einstellungen')));
  $('konten-knopf').addEventListener('click', () => { tab('einstellungen'); $('konten-karte').open = true; $('konten-karte').scrollIntoView(); });
  window.JHub.init({ api, konto, el, toast, blatt });
  window.JSichten.init({ api, el, toast, senden: auftragSenden, neu: () => { zeichneSichten(); zeichneJetzt(); } });
  window.JStapel.init({ api, el, toast, senden: auftragSenden, admin: () => admin, wert: w, fragen: fragenOffen, frageAntworten: frageBeantworten, zeigen: tab, neu: () => zeichneJetzt(),
    sichten: () => ({ n: window.JSichten.offen(), stapel: (w('sichten') || {}).stapel, name: (w('sichten') || {}).name || 'Fotos' }) });

  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab)));
  /* Aufträge an den Mac: Stand wird abgefragt, bis der Mac fertig meldet */
  async function auftragSenden(art, payload) {
    const z = await api('jarvis_auftraege', { methode: 'POST', kopf: { Prefer: 'return=representation' }, body: { art: art, payload: payload || {} } });
    if (!z || !z[0]) throw new Error('Auftrag nicht angekommen.');
    return z[0].id;
  }
  let auftragStatus = '';   // zuletzt gesehener Stand, auch wenn das Warten ohne Ergebnis endet
  // laenger: arbeitet der Mac schon daran, so viele Sekunden insgesamt warten („Alles“ dauert mit der Festplatte bis zu einer Viertelstunde)
  async function auftragAbwarten(id, maxSek, beiStand, laenger) {
    let status = auftragStatus = '';   // eigener Stand je Auftrag: Arbeitsablauf und großer Lauf warten manchmal gleichzeitig
    const start = Date.now();
    while (Date.now() < start + (status === 'laeuft' && laenger ? laenger : maxSek) * 1000) {
      await new Promise((r) => setTimeout(r, 3000));
      let z;
      try { z = await api('jarvis_auftraege?id=eq.' + id + '&select=status,ergebnis'); }
      catch (e) { if (e.netz) continue; throw e; }   // kurzer Netzausfall (z. B. Handy gesperrt): weiter warten
      if (!z[0]) continue;
      status = auftragStatus = z[0].status;
      if (beiStand && z[0].ergebnis && z[0].ergebnis.schritte) beiStand(z[0].ergebnis);
      if (z[0].status === 'fertig' || z[0].status === 'fehler') return z[0];
    }
    auftragStatus = status;
    return null;
  }

  /* Der Mac schickt Daten nur auf Anfrage: beim Öffnen höchstens alle 5 Minuten, im großen Fenster jede Minute darum bitten.
     Liegt der letzte Auftrag noch, wird auf ihn gewartet statt ein neuer gestellt. Warum: Schläft der Mac über Nacht,
     lägen sonst morgens über hundert Aufträge bereit, die er alle nacheinander abarbeitet. */
  const AUFTRAG = 'jarvis.auftrag', LAUF = 'jarvis.lauf', STUNDE = 'jarvis.stundenlauf';
  function dauerbild() { return gross.matches && document.body.dataset.ansicht === 'heute'; }
  let angefragt = 0, fragtGerade = false;
  async function frischAnfordern() {
    if (fragtGerade || Date.now() - angefragt < (dauerbild() ? 55 * 1000 : 5 * 60 * 1000 - 5000) || $('neu-laden').disabled) return;
    fragtGerade = true; angefragt = Date.now();
    if (macAntwort !== 'stumm' && macAntwort !== 'da') macAntwort = 'fragt';   // bleibt „antwortet nicht“, bis er wirklich antwortet
    standZeigen();
    try {
      let a = lesen(AUFTRAG, null);
      if (a) {
        const z = (await api('jarvis_auftraege?id=eq.' + a.id + '&select=status'))[0];
        const haengt = z && z.status === 'laeuft' && Date.now() - a.zeit > 15 * 60 * 1000;
        if (!z || z.status === 'fertig' || z.status === 'fehler' || haengt) a = null;
      }
      if (!a) {
        // Im Dauerbild zusätzlich alle 2 Stunden der volle kostenlose Lauf (YouTube, Festplatte …). Nie mit Claude.
        const voll = dauerbild() && Date.now() - lesen(STUNDE, 0) >= 2 * 60 * 60 * 1000;
        a = { id: await auftragSenden('aktualisieren', voll ? { umfang: 'bots', modus: 'kostenlos' } : { umfang: 'bots' }), zeit: Date.now() };
        merken(AUFTRAG, a); if (voll) merken(STUNDE, a.zeit);
      }
      const e = await auftragAbwarten(a.id, 90);
      if (e) {
        localStorage.removeItem(AUFTRAG);
        macAntwort = e.status === 'fertig' ? 'da' : 'fehler';
        await datenLaden();
      } else macAntwort = auftragStatus === 'laeuft' ? 'fragt' : 'stumm';
    } catch (err) { angefragt = 0; macAntwort = err.netz || err.message === KEIN_NETZ ? 'netz' : ''; }   // beim nächsten Öffnen oder Takt neu versuchen
    finally { fragtGerade = false; if (!$('app').hidden) zeichneJetzt(); }
  }

  /* Zeigt, welcher Schritt des Mac-Aktualisierens gerade läuft (○ wartet, ● läuft, ✓ fertig, ✗ Fehler) */
  const SCHRITT_ZEICHEN = { wartet: '○', laeuft: '●', fertig: '✓', fehler: '✗' };
  const SCHRITT_WORT = { wartet: 'wartet', laeuft: 'läuft', fertig: 'fertig', fehler: 'Fehler' };
  function zeigeAktualisieren(erg) {
    const box = $('aktual-stand');
    const schritte = erg && erg.schritte;
    if (!box || !Array.isArray(schritte)) return;
    box.hidden = klein;
    $('aktual-mini').hidden = !klein;
    const p = typeof erg.prozent === 'number' ? Math.max(0, Math.min(100, erg.prozent)) : null;
    const fuellung = el('i', null);
    if (p !== null) fuellung.style.width = p + '%';
    const sek = typeof erg.verstrichen_s === 'number' ? erg.verstrichen_s : null;
    // Restzeit: der Mac meldet sie, die Anzeige zählt selbst herunter (sek. Schritt, nicht bei jeder Meldung neu)
    restAnker = typeof erg.restzeit_s === 'number' ? { rest: erg.restzeit_s, zeit: Date.now() } : null;
    const kleinKnopf = el('button', { type: 'button', class: 'knopf zweit klein-knopf', text: 'Minimieren' });
    kleinKnopf.addEventListener('click', () => klappen(true));
    miniKopf = 'Aktualisiert' + (p !== null ? ' ' + p + ' %' : '');
    miniZeigen();
    box.replaceChildren(
      el('div', { class: 'aktual-kopf' }, [
        el('h3', { text: 'Aktualisieren' + (p !== null ? ', ca. ' + p + ' %' : '') }),
        kleinKnopf]),
      el('div', { class: 'bot-bar', 'aria-label': 'Fortschritt ' + (p ?? 0) + ' Prozent' }, [fuellung]),
      el('p', { class: 'leise klein', id: 'aktual-zeit', text: zeitText(sek) }),
      ...schritte.map((s) => el('div', { class: 'schritt ' + s.status }, [
        el('span', { class: 'zeichen', text: SCHRITT_ZEICHEN[s.status] || '○', 'aria-hidden': 'true' }),
        el('span', { text: s.text + ', ' + (SCHRITT_WORT[s.status] || s.status) }),
      ])));
    if (!restTimer) restTimer = setInterval(() => {
      const z = $('aktual-zeit');
      if (!z || (box.hidden && $('aktual-mini').hidden)) { clearInterval(restTimer); restTimer = null; return; }
      z.textContent = zeitText(bisherSek);
      miniZeigen();
    }, 1000);
  }
  let restAnker = null, restTimer = null, bisherSek = null;
  /* Minimiert läuft das Aktualisieren oben in der Kopfzeile weiter */
  let klein = false, miniKopf = 'Aktualisiert';
  function miniZeigen() {
    const rest = restAnker ? restAnker.rest - Math.round((Date.now() - restAnker.zeit) / 1000) : 0;
    $('aktual-mini').textContent = miniKopf + (rest > 0 ? ', noch ' + (rest >= 60 ? Math.ceil(rest / 60) + ' Min' : rest + ' s') : ' …');
  }
  function klappen(zu) {
    klein = zu;
    if (window.Feinschliff) Feinschliff.leuchten(!zu && $('neu-laden').disabled);   // minimiert: Rand bleibt ruhig
    $('aktual-stand').hidden = zu;
    $('aktual-mini').hidden = !zu;
  }
  $('aktual-mini').addEventListener('click', () => klappen(false));
  /* „Bisher 1 Min 05 s, noch ca. 3 Min 10 s“, die Restzeit zählt jede Sekunde herunter */
  function zeitText(sek) {
    bisherSek = sek;
    const fmt = (s) => (s >= 60 ? Math.floor(s / 60) + ' Min ' + String(s % 60).padStart(2, '0') + ' s' : s + ' s');
    const teile = [];
    if (sek !== null) teile.push('Bisher ' + fmt(sek));
    if (restAnker) {
      const rest = restAnker.rest - Math.round((Date.now() - restAnker.zeit) / 1000);
      teile.push(rest > 0 ? 'noch ca. ' + fmt(rest) : 'dauert etwas länger als sonst');
    }
    return teile.join(', ');
  }
  function verbergeAktualisieren() {
    const box = $('aktual-stand');
    if (box) box.hidden = true;
    $('aktual-mini').hidden = true;
    klein = false;
    restAnker = null;
    if (restTimer) { clearInterval(restTimer); restTimer = null; }
  }

  /* Drei Wege, am Pfeil und unter „Mac“: kostenlos, mit Claude (kostet Kontingent), Arbeitsablauf.
     „kostenlos“ und „ablauf“ gehen als umfang „bots“ mit zusätzlichem modus raus. Warum: Ein Mac-Dienst von vor dem 30.12.2026
     startet bei unbekanntem Umfang den bezahlten Lauf; so liest er nur die Bots, und am fehlenden modus erkennt man ihn. */
  function wahlZeigen(an) { $('aktual-wahl').hidden = !an; if (an) $('aktual-wahl').querySelector('[data-holen]').focus({ preventScroll: true }); }
  $('neu-laden').addEventListener('click', () => wahlZeigen($('aktual-wahl').hidden));
  document.querySelectorAll('[data-holen]').forEach((b) => b.addEventListener('click', () => {
    wahlZeigen(false);
    if (b.dataset.holen === 'ablauf') ablaufZeigen();
    else if ($('neu-laden').disabled) toast('Es wird schon aktualisiert.', 'info');
    else aktualisieren(b.dataset.holen);
  }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') wahlZeigen(false); });
  $('aktual-abbruch').addEventListener('click', () => wahlZeigen(false));

  /* Arbeitsablauf: Momentaufnahme vom Mac in einem Blatt. Bleibt nur auf diesem Gerät im Speicher, sie ist schnell veraltet. */
  let ablauf = null, ablaufOffen = false, ablaufFragt = false;
  const dauerText = (s) => (s < 60 ? 'weniger als 1 Min' : minText(s));
  function ablaufBlatt(hinweis) {
    const kinder = [], a = ablauf && ablauf.ablauf, titel = (t) => el('h3', { class: 'zwischen', text: t });
    const eintrag = (kopf, unter, rechts, klasse) => el('div', { class: 'eintrag ablauf-zeile' + (klasse ? ' ' + klasse : '') }, [
      el('div', null, [el('span', { class: 'eintrag-titel', text: kopf }), unter ? el('small', { text: unter }) : null]), rechts ? el('span', { class: 'ablauf-wert', text: rechts }) : null]);
    if (hinweis) kinder.push(el('p', { class: 'leise', text: hinweis }));
    if (a) {
      kinder.push(el('p', { class: 'leise klein', text: 'Stand ' + ablauf.stand + ' Uhr' }));
      const s = a.system || {}, werte = [['Prozessor', s.cpu], ['Grafik', s.gpu], ['Speicher', s.speicher]].filter((x) => typeof x[1] === 'number');
      kinder.push(el('div', { class: 'ablauf-werte' }, werte.map(([n, p]) => el('div', null, [el('small', { text: n }), el('b', { text: p + ' %' }), balken(p)]))));
      kinder.push(titel('Große Jobs, der Reihe nach'));
      const jobs = a.schlange || []; let nr = 0;
      if (!jobs.length) kinder.push(el('p', { class: 'ruhig-satz', text: 'Die Warteschlange ist leer.' }));
      jobs.forEach((j) => {
        const seit = dauerText(j.seit_s || 0), teile = [j.projekt];
        if (j.status === 'laeuft') teile.push('seit ' + seit, j.dauer_min ? 'geschätzt ' + j.dauer_min + ' Min' : '');
        else if (j.status === 'angehalten') teile.push('vom Wächter angehalten, läuft später weiter');
        else teile.push('wartet seit ' + seit, j.dauer_min ? 'dauert etwa ' + j.dauer_min + ' Min' : '');
        if (j.vorrang) teile.push('Vorrang');
        if (j.frist) teile.push('fertig bis ' + (j.frist.slice(0, 10) === ablauf.stand.slice(0, 10) ? '' : j.frist.slice(0, 6) + ', ') + j.frist.slice(11) + ' Uhr');
        kinder.push(eintrag(j.name, teile.filter(Boolean).join(', '), j.status === 'laeuft' ? 'läuft' : j.status === 'angehalten' ? 'Pause' : ++nr + '.', j.status));
      });
      kinder.push(titel('Läuft gerade'));
      const pr = a.programme || [];
      if (!pr.length) kinder.push(el('p', { class: 'ruhig-satz', text: 'Nichts Größeres.' }));
      pr.forEach((x) => kinder.push(eintrag(x.name + (x.art === 'job' && x.anzahl > 1 ? ' (' + x.anzahl + ')' : ''),
        [x.angehalten ? 'angehalten' : '', x.art === 'job' ? 'seit ' + dauerText(x.seit_s || 0) : '', x.gb >= 0.1 ? zahl(x.gb) + ' GB Speicher' : ''].filter(Boolean).join(', '), x.cpu ? x.cpu + ' %' : '')));
    }
    const neu = el('button', { type: 'button', class: 'knopf zweit', text: ablaufFragt ? 'Der Mac sieht nach …' : 'Noch einmal nachsehen' });
    neu.disabled = ablaufFragt;
    neu.addEventListener('click', ablaufZeigen);
    kinder.push(neu);
    const rolle = $('plus-hg').firstElementChild, stelle = ablaufOffen ? rolle.scrollTop : 0, fokus = !ablaufOffen || document.activeElement === document.body || $('plus-inhalt').contains(document.activeElement);
    plusZeigen('Arbeitsablauf', kinder, () => { ablaufOffen = false; });
    ablaufOffen = true; rolle.scrollTop = stelle;
    if (fokus) $('plus-zu').focus({ preventScroll: true });
  }
  async function ablaufZeigen() {
    if (ablaufFragt) return ablaufBlatt();
    ablaufFragt = true;
    ablaufBlatt(ablauf ? '' : 'Der Mac sieht nach, was gerade läuft.');
    let hinweis = '';
    try {
      const e = await auftragAbwarten(await auftragSenden('aktualisieren', { umfang: 'bots', modus: 'ablauf' }), 60), erg = (e && e.ergebnis) || {};
      if (e && e.status === 'fertig' && erg.modus === 'ablauf') ablauf = erg;
      else if (e && e.status === 'fertig') hinweis = DIENST_ALT;
      else hinweis = e ? 'Der Mac konnte nicht nachsehen.' : 'Der Mac antwortet noch nicht.';
    } catch (err) { hinweis = err.message || 'Das hat nicht geklappt.'; }
    ablaufFragt = false;
    if (ablaufOffen) ablaufBlatt(hinweis);   // inzwischen zugemacht: nicht wieder aufgehen
  }
  const DIENST_ALT = 'Der Dienst auf dem Mac kennt das noch nicht. Er muss einmal neu starten.';

  /* Liegt derselbe Lauf noch beim Mac (er schlief, oder die Seite lud neu), auf ihn warten statt einen zweiten zu schicken.
     Warum: Der Mac arbeitet später alle ab, und „Mit Claude“ würde dann mehrmals Kontingent kosten. */
  async function laufSenden(umfang) {
    const a = lesen(LAUF, null);
    if (a && a.umfang === umfang) {
      const z = (await api('jarvis_auftraege?id=eq.' + a.id + '&select=status'))[0];
      if (z && (z.status === 'offen' || (z.status === 'laeuft' && Date.now() - a.zeit < 30 * 60000))) return { id: a.id, schonDa: true };
    }
    const id = await auftragSenden('aktualisieren', umfang === 'kostenlos' ? { umfang: 'bots', modus: 'kostenlos' } : { umfang: umfang });
    merken(LAUF, { id, umfang, zeit: Date.now() });
    return { id, schonDa: false };
  }
  /* Nach „Kostenlos aktualisieren“: was geklappt hat, wie frisch die Kanal-Zahlen sind und was jeder Rechner zuletzt gemeldet hat.
     Warum: Julius will nach einem Tipp wissen, ob wirklich alles neu ist. Geräte, die schweigen, stehen als solche da. */
  function berichtZeigen(erg) {
    const zeile = (ok, titel, unter) => el('div', { class: 'eintrag' }, [el('div', null, [
      el('span', { class: 'eintrag-titel', text: (ok ? '✓ ' : '✗ ') + titel }), unter ? el('small', { text: unter }) : null])]);
    const wann = (ms) => new Date(ms).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
    const kinder = [el('h3', { class: 'zwischen', text: 'Schritte' }),
      ...(erg.schritte || []).map((s) => zeile(s.status === 'fertig', s.text))];
    const k = w('kanal_dashboard');
    if (k) {
      const offen = (k.pruefung || []).filter((p) => !p.ok);
      kinder.push(el('h3', { class: 'zwischen', text: 'Kanal-Zahlen' }),
        zeile(!offen.length, offen.length ? offen.length + ' Prüfungen offen' : 'Alle Prüfungen bestanden', 'Gemessen ' + wann(Date.parse(k.stand))),
        ...offen.map((p) => zeile(false, p.was, p.text)));
    }
    kinder.push(el('h3', { class: 'zwischen', text: 'Rechner' }), ...[['rechner_mini', 'Mac mini'], ['rechner_macbook', 'MacBook']].map(([key, name]) => {
      const r = w(key);
      if (!r || !r.stand) return zeile(false, name, 'Noch nie gemeldet');
      const frisch = Date.now() / 1000 - r.stand < 12 * 60;
      return zeile(frisch, name, (frisch ? 'Gemeldet ' : 'Schweigt seit ') + wann(r.stand * 1000));
    }));
    plusZeigen('Aktualisiert', kinder);
  }
  async function aktualisieren(umfang) {
    const k = $('neu-laden');
    k.classList.add('busy'); k.disabled = true;
    klein = false;
    if (window.Feinschliff) Feinschliff.leuchten(true);   // Rand glüht, solange der Mac arbeitet
    let r = null, ergebnis = null, grund = '', arbeitet = false;
    try {
      // Erst den Mac bitten, frisch zu holen. Klappt das nicht, nur neu laden.
      try {
        const { id, schonDa } = await laufSenden(umfang);
        toast(schonDa ? 'Der Auftrag liegt schon beim Mac. Ich warte darauf.' : umfang === 'youtube' ? 'Der Mac holt die YouTube-Zahlen …' : (umfang === 'kostenlos' ? 'Der Mac holt alles ohne Claude.' : 'Der Mac holt alles, auch mit Claude.') + ' Das dauert meist ein paar Minuten …', 'info');
        ergebnis = await auftragAbwarten(id, 300, zeigeAktualisieren, 1800);
        arbeitet = auftragStatus === 'laeuft';   // gleich festhalten, ein Arbeitsablauf nebenher überschreibt den Stand
        if (ergebnis) localStorage.removeItem(LAUF);
      } catch (e) { grund = e.message; }
      r = await datenLaden();
    } finally { if (window.Feinschliff) Feinschliff.leuchten(false); k.classList.remove('busy'); k.disabled = false; if (klein) verbergeAktualisieren(); }
    if (ergebnis) setTimeout(verbergeAktualisieren, 6000);   // auch bei „fehler“, sonst zählt die Anzeige weiter
    if (!ergebnis) verbergeAktualisieren();   // keine Antwort: keine Anzeige, die endlos weiterzählt
    if (ergebnis) macAntwort = ergebnis.status === 'fertig' ? 'da' : 'fehler'; else if (!grund) macAntwort = arbeitet ? 'fragt' : 'stumm';
    zeichneJetzt();
    if (r && ergebnis && umfang === 'kostenlos' && (ergebnis.ergebnis || {}).modus === 'kostenlos' && $('plus-hg').hidden) berichtZeigen(ergebnis.ergebnis);
    if (!r) return toast('Aktualisieren hat nicht geklappt.', 'fehler');
    if (ergebnis && ergebnis.status === 'fertig' && umfang === 'kostenlos' && (ergebnis.ergebnis || {}).modus !== 'kostenlos') return toast('Nur Bots und Sitzungen sind neu. ' + DIENST_ALT, 'warn');
    // Der Mac meldet auch „fertig“, wenn ein einzelner Schritt scheitert (z. B. der Tagesbot)
    const kaputt = ergebnis ? ((ergebnis.ergebnis || {}).schritte || []).filter((s) => s.status === 'fehler').map((s) => s.text).join(', ') : '';
    if (ergebnis && ergebnis.status === 'fertig' && kaputt) return toast('Fertig, aber nicht geklappt hat: ' + kaputt + '.', 'warn');
    if (ergebnis && ergebnis.status === 'fertig') return toast('Fertig, Mac-Stand ' + ((ergebnis.ergebnis || {}).stand || r.stand), 'ok');
    if (ergebnis && ergebnis.status === 'fehler') return toast('Der Mac konnte nicht alles aktualisieren' + (kaputt ? ': ' + kaputt : '') + '. Stand ' + r.stand + '.', 'fehler');
    if (!ergebnis && !grund && arbeitet) return toast('Der Mac arbeitet noch daran. Neue Daten erscheinen dann von allein.', 'info');
    if (!ergebnis && !grund) return toast('Der Mac antwortet noch nicht. Der Auftrag bleibt liegen, bis er wach ist.', 'warn');
    if (grund) return toast(grund + ' Daten wurden nur neu geladen.', 'warn');
    if (r.leer) return toast('Der Mac hat noch keine Daten gesendet.', 'warn');
    if (r.alt) return toast('Keine frischen Daten. Letzter Stand: ' + r.stand + '. Mac schläft oder Sync läuft nicht.', 'warn');
    toast((r.geaendert ? 'Neue Daten geladen' : 'Schon aktuell') + ', Stand ' + r.stand, 'ok');
  }

  const ordnerGewaehlt = new Set();   // Häkchen überleben das Nachladen
  /* Festplatte: leere Ordner mit Häkchen auswählen, Mac verschiebt sie in den Prüfordner */
  function zeichnePlatte() {
    const p = w('platte');
    const k = $('platte-karte');
    k.replaceChildren();
    kurz('platte', p ? zahl(Math.round(p.frei_gb)) + ' GB frei' : 'Noch keine Daten');
    if (!p) { k.append(leer('Noch keine Platten-Daten vom Mac.')); return; }
    k.append(el('p', { class: 'leise klein', text: 'Stand ' + (p.stand || '?') + ', ' + zahl(p.frei_gb) + ' GB frei von ' + zahl(p.gesamt_gb) + ' GB' }));
    (p.groesste || []).slice(0, 4).forEach((g) => k.append(zeile([el('div', { text: g.name })], zahl(g.gb) + ' GB')));
    const leere = (p.leere_ordner || {}).beispiele || [];
    const anzahl = (p.leere_ordner || {}).anzahl || 0;
    k.append(el('h2', { text: 'Leere Ordner (' + anzahl + ')' }));
    if (!leere.length) { k.append(leer('Keine leeren Ordner gefunden.')); return; }
    const boxen = [];
    leere.forEach((pfad) => {
      const box = el('input', { class: 'haken', type: 'checkbox' });
      box.checked = ordnerGewaehlt.has(pfad);
      box.addEventListener('change', () => { if (box.checked) ordnerGewaehlt.add(pfad); else ordnerGewaehlt.delete(pfad); });
      boxen.push({ box: box, pfad: pfad });
      k.append(el('div', { class: 'zeile' }, [el('label', null, [box, pfad])]));
    });
    const los = el('button', { class: 'knopf zweit klein-knopf', type: 'button', text: 'Ausgewählte in den Prüfordner verschieben' });
    los.addEventListener('click', async () => {
      const ausgewaehlt = boxen.filter((b) => b.box.checked).map((b) => b.pfad);
      if (!ausgewaehlt.length) return toast('Keine Ordner ausgewählt.', 'warn');
      if (!confirm(ausgewaehlt.length + ' leere Ordner in „_Jarvis-Prüfen“ verschieben? Es wird nichts gelöscht.')) return;
      los.classList.add('busy'); los.disabled = true;
      try {
        const id = await auftragSenden('platte_verschieben', { pfade: ausgewaehlt });
        const e = await auftragAbwarten(id, 120);
        if (!e) return toast('Der Mac antwortet noch nicht. Bitte später nachsehen.', 'warn');
        if (e.status === 'fehler') return toast('Verschieben hat nicht geklappt.', 'fehler');
        const v = ((e.ergebnis || {}).verschoben || []).length;
        const u = ((e.ergebnis || {}).uebersprungen || []).length;
        ordnerGewaehlt.clear();
        toast(v + ' verschoben' + (u ? ', ' + u + ' übersprungen' : ''), u ? 'warn' : 'ok');
        datenLaden();
      } catch (err) { toast(err.message || 'Verschieben hat nicht geklappt.', 'fehler'); }
      finally { los.classList.remove('busy'); los.disabled = false; }
    });
    k.append(los);
  }

  const BOT_TAG = { arbeitet: 'arbeitet', wartet: 'wartet', bereit: 'bereit', ruht: 'ruht', fehler: 'Fehler' };
  /* Laufzeit und grobe Restzeit: Stand vom Mac plus die Zeit seit dem Laden, alle 30 s neu gerechnet */
  let botsGeladenUm = Date.now();
  function minText(s) {
    s = Math.max(0, Math.round(s));
    if (s >= 3600) return Math.floor(s / 3600) + ' Std ' + Math.floor((s % 3600) / 60) + ' Min';
    if (s >= 60) return Math.floor(s / 60) + ' Min';
    return s + ' s';
  }
  function zeitBot(laeuft, rest) {
    const v = (Date.now() - botsGeladenUm) / 1000;
    return 'Läuft seit ' + minText(laeuft + v) + (rest == null ? '' : ', noch etwa ' + minText(rest - v));
  }
  setInterval(() => document.querySelectorAll('.bot-zeit').forEach((z) => {
    z.textContent = zeitBot(Number(z.dataset.laeuft), z.dataset.rest === '' ? null : Number(z.dataset.rest));
  }), 30000);

  function balken(p) {
    const i = el('i', null); i.style.width = Math.max(0, Math.min(100, p)) + '%';
    return el('div', { class: 'bot-bar', role: 'img', 'aria-label': Math.round(p) + ' Prozent' }, [i]);
  }
  function botZusatz(x) {
    const aus = [];
    if (typeof x.fortschritt === 'number') aus.push(balken(x.fortschritt));
    if (typeof x.laeuft_s === 'number' && x.status === 'arbeitet') {
      const rest = typeof x.rest_s === 'number' ? x.rest_s : null;
      const zeit = el('small', { class: 'bot-zeit', text: zeitBot(x.laeuft_s, rest) });
      zeit.dataset.laeuft = x.laeuft_s; zeit.dataset.rest = rest == null ? '' : rest;
      aus.push(zeit);
    }
    return aus;
  }
  // Drei Bots trägt eine Sitzung von Hand ein, ihr Stand kann Wochen alt sein. Dann das Datum dazu, und „arbeitet“ gilt nicht mehr.
  function botVeraltet(x, b) {
    const zeit = (t) => { const m = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})/.exec(t || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime() : 0; };
    return !!zeit(x.stand) && zeit(b.stand) - zeit(x.stand) > 6 * 3600000;
  }
  function botKarte(x, b, alt) {
    const v = botVeraltet(x, b), st = v && x.status === 'arbeitet' ? 'ruht' : BOT_TAG[x.status] ? x.status : 'ruht';
    return el('div', { class: 'bot' }, [el('div', { class: 'bot-kopf' }, [el('b', { text: x.name || 'Bot' }), el('span', { class: 'badge ' + st, text: BOT_TAG[st] })]), x.zeile ? el('small', { text: x.zeile }) : null, v ? el('small', { text: 'Stand ' + x.stand + ' Uhr' }) : null, ...(v || alt ? [] : botZusatz(x))]);
  }
  function zeichneBots() {
    botsGeladenUm = Date.parse((daten.bots || {}).stand) || Date.now();   // Laufzeiten gelten für den Moment, in dem der Mac gemessen hat
    const b = w('bots');
    const liste = b && Array.isArray(b.bots) ? b.bots : null;
    const hatSitzungen = !!(b && Array.isArray(b.sitzungen));
    const offen = sitzungenOffen();
    const wartend = hatSitzungen ? 0 : (b && typeof b.warten === 'number' ? b.warten : 0);
    kurz('sitzungen', hatSitzungen ? '' : 'Liste kommt mit dem nächsten Mac-Lauf', wartend ? wartend + ' warten' : '', 'warn');
    zeichneSitzungen(b, hatSitzungen, offen);
    zeichneErledigt(b);
    const voll = $('bots-liste');
    voll.replaceChildren();
    if (!liste) { voll.append(leer('Noch kein Bots-Stand vom Mac.')); return; }
    voll.append(el('p', { class: 'leise klein', text: 'Stand ' + (b.stand || '?') + ' Uhr' }));
    // Warnung, wenn die Sitzungsliste älter als 60 Minuten ist (der Mac schreibt sie nur beim Aktualisieren)
    const sst = b.sitzungen_stand;
    if (sst) {
      const m = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})/.exec(sst);
      if (m && Date.now() - new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime() > 60 * 60 * 1000) {
        voll.append(el('p', { class: 'warnung klein', text: 'Sitzungen von ' + sst + ' Uhr. Aktualisieren drücken, wenn der Mac läuft.' }));
      }
    }
    const alt = lage().alt;   // alte Daten: keine mitlaufende Laufzeit
    liste.forEach((x) => voll.append(botKarte(x, b, alt)));
  }

  /* ---------- Sitzungen: Liste, Detail, Karteikarten, Erledigt ---------- */
  const ERL = 'jarvis.erledigt';
  const NACHSICHT_MS = 120000;     // Aktivität bis 2 Min. nach „erledigt“ zählt nicht als neu (wie am Mac)
  function erlLesen() {
    try {
      const o = JSON.parse(localStorage.getItem(ERL) || '{}');
      const grenze = Date.now() - 7 * 86400000;
      for (const k in o) if (!o[k] || o[k].zeit < grenze) delete o[k];
      return o;
    } catch (e) { return {}; }
  }
  function erlSpeichern(o) { try { localStorage.setItem(ERL, JSON.stringify(o)); } catch (e) { /* voll: nur Anzeige betroffen */ } }
  function lokalErledigt(s) {
    const e = erlLesen()[s.id];
    return !!e && !e.weg && (s.aktiv_ts || 0) * 1000 <= e.zeit + NACHSICHT_MS;
  }
  function sitzungenOffen() {
    const b = w('bots');
    const alle = b && Array.isArray(b.sitzungen) ? b.sitzungen : [];
    return alle.filter((s) => !lokalErledigt(s));
  }
  const RANG = { arbeitet: 0, wartet: 1 };
  function sitzungenListe() { return sitzungenOffen().sort((a, c) => Number(c.status === 'wartet') - Number(a.status === 'wartet') || (RANG[a.status] ?? 2) - (RANG[c.status] ?? 2) || (a.alter_min || 0) - (c.alter_min || 0)); }   // Wartende zuerst
  function sitzungenDeck() { return sitzungenOffen().sort((a, c) => (RANG[c.status] ?? 2) - (RANG[a.status] ?? 2) || (a.alter_min || 0) - (c.alter_min || 0)); } // Wartende zuerst
  const BADGE = { arbeitet: 'arbeitet', wartet: 'wartet', fertig: 'fertig' };
  function badge(status) { return el('span', { class: 'badge ' + (BADGE[status] ? status : 'fertig'), text: BADGE[status] || status }); }

  function zeichneSitzungen(b, hatSitzungen, offen) {
    const k = $('sitzungen-inhalt');
    k.replaceChildren();
    if (!b) { k.append(leer('Noch kein Stand vom Mac.')); return; }
    if (!hatSitzungen) { k.append(leer('Die Sitzungsliste kommt mit dem nächsten Mac-Lauf (Sync neu starten, dann aktualisieren).')); return; }
    const liste = sitzungenListe();
    if (!liste.length) { kurz('sitzungen', 'Keine offenen Sitzungen'); k.append(leer('Keine offenen Sitzungen.')); return; }
    const warten = liste.filter((x) => x.status === 'wartet').length;
    const arbeiten = liste.filter((x) => x.status === 'arbeitet').length;
    kurz('sitzungen', liste.length + ' offen' + (arbeiten ? ', ' + arbeiten + ' arbeiten' : ''), warten ? warten + (warten === 1 ? ' wartet' : ' warten') : '', 'warn');
    const alle = el('button', { class: 'knopf breit', type: 'button', id: 'alle-lesen', text: 'Alle ' + liste.length + ' durchlesen' });
    alle.addEventListener('click', kartenStart);
    k.append(alle);
    const ul = el('div', { class: 'sitzungen' });
    liste.slice(0, allesOffen.sitzungen ? liste.length : 5).forEach((s) => {
      const z = el('button', { class: 'sitzung', type: 'button' }, [el('span', { class: 'sitzung-titel', text: s.titel }), badge(s.status)]);
      z.addEventListener('click', () => detailZeigen(s));
      ul.append(z);
    });
    k.append(ul);
    if (liste.length > 5) k.append(alleKnopf('sitzungen', liste.length, zeichneBots));
  }

  /* Heute erledigt: heute abgehakte Sitzungen (Mac plus dieses Handy) und fertige der letzten 24 Stunden */
  function heuteErledigtListe(b) {
    const heute = new Date().toDateString();
    const lokal = erlLesen();
    const karte = new Map();
    // Der Mac-Stand kann von gestern sein, dann ist sein „heute“ gestern
    ((b && b.heute_erledigt && b.heute_erledigt.liste) || []).forEach((x) => { if (new Date(x.zeit).toDateString() === heute && !(lokal[x.id] && lokal[x.id].weg)) karte.set(x.id, { id: x.id, titel: x.titel, zeit: x.zeit }); });
    for (const id in lokal) if (!lokal[id].weg && new Date(lokal[id].zeit).toDateString() === heute) karte.set(id, { id: id, titel: lokal[id].titel, zeit: new Date(lokal[id].zeit).toISOString() });
    return [...karte.values()].sort((a, c) => String(c.zeit).localeCompare(String(a.zeit)));
  }
  /* Meine Woche: wie viele Sitzungen pro Tag abgehakt wurden. Zählt nur auf diesem Handy, ab dem ersten Öffnen. */
  const BILANZ = 'jarvis.bilanz';
  const tagKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function bilanzLesen() { try { return JSON.parse(localStorage.getItem(BILANZ) || '{}') || {}; } catch (e) { return {}; } }
  function bilanzMerken(n) {
    const o = bilanzLesen(), k = tagKey(new Date());
    if (o[k] === undefined || n > o[k]) o[k] = n;
    Object.keys(o).sort().slice(0, -45).forEach((x) => delete o[x]);
    try { localStorage.setItem(BILANZ, JSON.stringify(o)); } catch (e) { /* voll: nur keine Bilanz */ }
  }
  function zeichneWocheBilanz() {
    const o = bilanzLesen(), heute = new Date(); heute.setHours(12, 0, 0, 0);
    const tage = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(heute.getTime() - i * 86400000); tage.push({ d, n: o[tagKey(d)] || 0, da: o[tagKey(d)] !== undefined }); }
    const summe = tage.reduce((s, t) => s + t.n, 0), max = Math.max(1, ...tage.map((t) => t.n));
    let serie = 0;
    for (let i = 0; i < 45; i++) { const n = o[tagKey(new Date(heute.getTime() - i * 86400000))] || 0; if (n > 0) serie++; else if (i > 0) break; }
    const aufrufe = (((w('content') || {}).verlauf) || []).slice(-7).reduce((s, x) => s + (x.aufrufe || 0), 0);
    kurz('woche', summe ? summe + (summe === 1 ? ' Sitzung abgehakt' : ' Sitzungen abgehakt') : 'Noch nichts gezählt', serie > 1 ? serie + ' Tage' : '', serie > 1 ? 'gut' : '');
    const box = $('woche-inhalt');
    const balken = el('div', { class: 'wb', role: 'img', 'aria-label': 'Abgehakte Sitzungen der letzten sieben Tage' }, tage.map((t, i) => {
      const s = el('i'); s.style.height = Math.max(4, Math.round((t.n / max) * 100)) + '%';
      return el('div', { class: 'wb-spalte' + (i === 6 ? ' heute' : '') + (t.n ? ' mit' : '') }, [el('b', { text: t.n ? String(t.n) : '' }), el('div', { class: 'wb-balken' }, [s]), el('small', { text: t.d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') })]);
    }));
    let runden = 0;
    try { const fr = JSON.parse(localStorage.getItem('jarvis.fokusRunden') || '{}'); tage.forEach((t) => { runden += fr[tagKey(t.d)] || 0; }); } catch (e) { runden = 0; }
    const teile = el('button', { class: 'knopf zweit klein-knopf', type: 'button', text: 'Wochenrückblick teilen' });
    teile.addEventListener('click', () => {
      const ko = w('kontingent'), f = ko && (ko.fenster || []).find((x) => /woche/i.test(x.label));
      const termine = termineHeute().length;
      teilen('Meine Woche', ['Meine Woche', summe + ' Sitzungen abgehakt' + (runden ? ', ' + runden + ' Fokus-Runden' : '') + (serie > 1 ? ' (' + serie + ' Tage in Folge)' : ''), aufrufe ? 'YouTube: ' + zahl(aufrufe) + ' Aufrufe (letzte 7 Videos)' : '', f ? 'Claude-Wochenlimit: ' + Math.round(f.verbraucht) + ' % verbraucht' : '', ((w('ideen') || {}).anzahl) ? ((w('ideen') || {}).anzahl) + ' Ideen gesammelt' : '', termine ? termine + ' Termine heute' : ''].filter(Boolean).join('\n'));
    });
    box.replaceChildren(balken, el('p', { class: 'leise klein', text: (Object.keys(o).length < 2 ? 'Gezählt wird ab heute auf diesem Handy. ' : '') + (runden ? runden + (runden === 1 ? ' Fokus-Runde' : ' Fokus-Runden') + ' (je 25 Min). ' : '') + (serie > 1 ? 'Serie: ' + serie + ' Tage in Folge mit mindestens einer abgehakten Sitzung.' : 'Jeder Tag mit mindestens einer abgehakten Sitzung zählt für die Serie.') }), teile);
  }

  function zeichneErledigt(b) {
    const k = $('erledigt-karte');
    const erl = heuteErledigtListe(b);
    if (b) bilanzMerken(erl.length);
    zeichneWocheBilanz();
    const fertig = ((b && b.zuletzt_fertig) || []);
    k.hidden = !b || !(erl.length || fertig.length);
    if (k.hidden) return;
    kurz('erledigt', erl.length === 1 ? '1 Sitzung abgehakt' : erl.length + ' Sitzungen abgehakt');
    const inhalt = $('erledigt-inhalt');
    inhalt.replaceChildren();
    erl.slice(0, 8).forEach((x) => {
      const zurueck = el('button', { class: 'knopf zweit klein-knopf', type: 'button', text: 'Rückgängig' });
      zurueck.addEventListener('click', () => { zurueckSetzen(x); toast('Wieder offen.', 'info'); });
      inhalt.append(zeile([el('div', { text: x.titel || x.id })], zurueck));
    });
    if (fertig.length) {
      inhalt.append(el('h3', { text: 'Fertig in den letzten 24 Std.' }));
      fertig.forEach((x) => {
        const z = el('button', { class: 'sitzung', type: 'button' }, [el('span', { class: 'sitzung-titel', text: x.titel || '' }), el('span', { class: 'sub', text: x.stand || '' })]);
        z.addEventListener('click', () => detailZeigen({ id: x.id, titel: x.titel, status: 'fertig', stand: x.stand, antwort: x.antwort || '', antwort_laenge: x.antwort_laenge || 0 }));
        inhalt.append(z);
      });
    }
  }

  /* Erledigt: sofort ausblenden (nur ausblenden, nichts löschen), Auftrag an den Mac, Rückgängig */
  async function sendeErledigt(aktion, s) {
    const nutz = { id: s.id, titel: String(s.titel || '').slice(0, 120) };
    try { await auftragSenden(aktion, nutz); return; }
    catch (e1) {
      try { await auftragSenden('bots', Object.assign({ aktion: aktion }, nutz)); return; }   // Rückfall, falls die SQL-Erweiterung fehlt
      catch (e2) { toast('Nur auf diesem Handy ausgeblendet, der Mac hat es nicht erhalten.', 'warn'); }
    }
  }
  function erledigen(s, nachUndo) {
    const e = erlLesen();
    e[s.id] = { zeit: Date.now(), titel: s.titel || '' };
    erlSpeichern(e);
    zeichneBots(); zeichneJetzt();
    toast('Erledigt', 'ok', { text: 'Rückgängig', tun: () => { zurueckSetzen(s); if (nachUndo) nachUndo(); } });
    sendeErledigt('erledigt', s);
  }
  function zurueckSetzen(s) {
    const e = erlLesen();
    e[s.id] = Object.assign({}, e[s.id] || { zeit: Date.now(), titel: s.titel || '' }, { weg: true, zeit: Date.now() });
    erlSpeichern(e);
    const o = bilanzLesen(), k = tagKey(new Date());   // zählt auch in „Meine Woche“ nicht mehr
    if (o[k]) { o[k]--; try { localStorage.setItem(BILANZ, JSON.stringify(o)); } catch (err) { /* voll: nur keine Bilanz */ } }
    zeichneBots(); zeichneJetzt();
    sendeErledigt('rueckgaengig', s);
  }

  /* Teilen über das iPhone-Menü, sonst in die Zwischenablage */
  async function teilen(titel, text) {
    if (!text) return toast('Nichts zum Teilen.', 'warn');
    try {
      if (navigator.share) await navigator.share({ title: titel, text: text });
      else { await navigator.clipboard.writeText(text); toast('Kopiert.', 'ok'); }
    } catch (err) { if (err.name !== 'AbortError') toast('Teilen hat nicht geklappt.', 'warn'); }
  }
  /* Bildschirm bleibt an, solange gelesen oder vorgelesen wird (iPhone ab iOS 18.4) */
  let wachSperre = null, liest = false;
  const wachWunsch = () => !$('app').hidden && (liest || (gross.matches && document.body.dataset.ansicht === 'heute'));   // großes Fenster: Bildschirm bleibt an
  function wachBleiben(an) { liest = an; return wachPruefen(); }
  async function wachPruefen() {
    try {
      if (wachWunsch() && !wachSperre && navigator.wakeLock && !document.hidden) {
        const s = await navigator.wakeLock.request('screen');
        if (!wachWunsch() || wachSperre) return void s.release();
        wachSperre = s;
        s.addEventListener('release', () => { if (wachSperre === s) wachSperre = null; });
      } else if (!wachWunsch() && wachSperre) { const s = wachSperre; wachSperre = null; await s.release(); }
    } catch (e) { /* nicht möglich: Bildschirm geht wie gewohnt aus */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wachPruefen(); });
  /* Vorlesen mit der Sprachausgabe des Handys (wie beim Briefing); erneutes Tippen stoppt */
  function sprich(text) {
    if (!text) return toast('Nichts zum Vorlesen.', 'warn');
    if (!('speechSynthesis' in window)) return toast('Vorlesen wird auf diesem Gerät nicht unterstützt.', 'fehler');
    if (speechSynthesis.speaking) { sprechenStop(); return toast('Vorlesen gestoppt.', 'info'); }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    u.onend = () => { toast('Vorlesen beendet.', 'info'); if ($('karten-hg').hidden) wachBleiben(false); };
    wachBleiben(true);
    speechSynthesis.speak(u);
    toast('Liest vor …', 'info');
  }
  function sprechenStop() { if ('speechSynthesis' in window) speechSynthesis.cancel(); if ($('karten-hg').hidden) wachBleiben(false); }

  function standText(s) { return s.stand ? 'Stand ' + s.stand.replace(' ', ', ') + ' Uhr' : ''; }
  function sitzungInhalt(s) {
    const gekuerzt = s.antwort_laenge && s.antwort && s.antwort_laenge > s.antwort.length;
    return [
      el('div', { class: 'detail-kopf' }, [badge(s.status), el('span', { class: 'leise klein', text: standText(s) })]),
      el('h2', { class: 'detail-titel', id: 'detail-titel', text: s.titel || 'Sitzung' }),
      // Nur Adressen der eigenen Claude-Sitzungen; am iPhone öffnet sich damit die Claude-App
      String(s.url || '').startsWith('https://claude.ai/code/') ? el('a', { class: 'knopf in-claude', href: s.url, target: '_blank', rel: 'noopener', text: 'In Claude öffnen' }) : null,
      el('div', { class: 'antwort' }, antwortTeile(s.antwort || 'Noch keine Antwort von Claude.')),
      gekuerzt ? el('p', { class: 'leise klein', text: 'Gekürzt: die ersten ' + s.antwort.length + ' von ' + s.antwort_laenge + ' Zeichen. Den Rest findest du in der Desktop-App.' }) : null
    ];
  }
  /* Claudes Antworten kommen als Markdown: Fettes, Code, Punkte und Überschriften zeigen statt der Zeichen. Nur Textknoten, kein HTML. */
  function antwortTeile(text) {
    const fein = (t) => t.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/).filter(Boolean).map((x) => x.length > 4 && x.startsWith('**') && x.endsWith('**') ? el('b', { text: x.slice(2, -2) }) : x.length > 2 && x.startsWith('`') && x.endsWith('`') ? el('code', { text: x.slice(1, -1) }) : x);
    return text.split('\n').flatMap((z, i) => {
      const kopf = /^#{1,6}\s+(.*)$/.exec(z), punkt = /^(\s*)[-*]\s+(.*)$/.exec(z);
      return [i ? '\n' : '', ...(kopf ? [el('b', { text: kopf[1].replace(/\*\*/g, '') })] : punkt ? [punkt[1] + '•  ', ...fein(punkt[2])] : fein(z))].filter((x) => x !== '');
    });
  }
  let detailSitzung = null, detailHerkunft = null;
  function detailZeigen(s) {
    s = sitzungenOffen().find((x) => x.id === s.id) || s;   // die Zeile kann älter sein als die Daten, dann stünde hier die vorige Antwort
    detailSitzung = s;
    $('detail-inhalt').replaceChildren(...sitzungInhalt(s).filter(Boolean));
    $('detail-erledigt').hidden = s.status === 'fertig';
    const hg = $('detail-hg');
    if (hg.hidden) detailHerkunft = document.activeElement;
    hg.hidden = false;
    hintergrundSperren();
    $('detail-inhalt').parentNode.scrollTop = 0;
    $('detail-zu').focus({ preventScroll: true });
  }
  function detailZu() { $('detail-hg').hidden = true; hintergrundSperren(); sprechenStop(); detailSitzung = null; fokusZurueck(detailHerkunft); }
  $('detail-zu').addEventListener('click', detailZu);
  $('detail-hg').addEventListener('click', (e) => { if (e.target === $('detail-hg')) detailZu(); });
  $('detail-vorlesen').addEventListener('click', () => detailSitzung && sprich((detailSitzung.titel || '') + '. ' + (detailSitzung.antwort || '')));
  $('detail-erledigt').addEventListener('click', () => { const s = detailSitzung; if (s) { detailZu(); erledigen(s); } });

  /* Karteikarten */
  let deck = [], pos = 0;
  function kartenStart() {
    deck = sitzungenDeck();
    if (!deck.length) return toast('Keine offenen Sitzungen.', 'info');
    pos = 0;
    $('karten-hg').hidden = false;
    wachBleiben(true);
    document.body.classList.add('karten-offen');
    kartenZeichnen();
    $('karten-erledigt').focus();
  }
  function kartenZu() { $('karten-hg').hidden = true; document.body.classList.remove('karten-offen'); sprechenStop(); }
  function kartenZeichnen(richtung) {
    const bu = $('karten-buehne');
    const leerDeck = !deck.length;
    $('karten-zaehler').textContent = leerDeck ? 'Alles durchgelesen' : (pos + 1) + ' von ' + deck.length;
    $('karten-balken').style.width = (leerDeck ? 100 : ((pos + 1) / deck.length) * 100) + '%';
    $('karten-zurueck').disabled = leerDeck || pos === 0;
    $('karten-weiter').disabled = leerDeck || pos >= deck.length - 1;
    $('karten-erledigt').disabled = leerDeck;
    $('karten-vorlesen').hidden = leerDeck;
    if (leerDeck) {
      bu.replaceChildren(el('div', { class: 'karte-karte leer-karte' }, [(() => { const h = el('div', { class: 'gross-haken', 'aria-hidden': 'true' }); h.innerHTML = HAKEN; return h; })(), el('h2', { text: 'Alles durchgelesen' }), el('p', { class: 'leise', text: 'Keine offenen Sitzungen mehr. Schließen oder oben links zurück.' })]));
      return;
    }
    const k = el('div', { class: 'karte-karte' + (richtung ? ' ' + richtung : '') }, sitzungInhalt(deck[pos]));
    k.querySelector('[id]') && k.querySelector('[id]').removeAttribute('id');
    bu.replaceChildren(k);
  }
  function kartenWeiter() { if (pos < deck.length - 1) { sprechenStop(); pos++; kartenZeichnen('von-rechts'); } }
  function kartenZurueck() { if (pos > 0) { sprechenStop(); pos--; kartenZeichnen('von-links'); } }
  function kartenErledigt() {
    if (!deck.length) return;
    sprechenStop();
    const s = deck[pos], stelle = pos;
    deck.splice(pos, 1);
    if (pos >= deck.length) pos = Math.max(0, deck.length - 1);
    erledigen(s, () => { if ($('karten-hg').hidden) return; deck.splice(stelle, 0, s); pos = stelle; kartenZeichnen('von-links'); });
    kartenZeichnen('von-rechts');
  }
  $('karten-zu').addEventListener('click', kartenZu);
  $('karten-weiter').addEventListener('click', kartenWeiter);
  $('karten-zurueck').addEventListener('click', kartenZurueck);
  $('karten-erledigt').addEventListener('click', kartenErledigt);
  $('karten-vorlesen').addEventListener('click', () => deck[pos] && sprich(deck[pos].titel + '. ' + (deck[pos].antwort || '')));
  (function wischen() {
    const bu = $('karten-buehne');
    let x0 = 0, y0 = 0;
    bu.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    bu.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? kartenWeiter : kartenZurueck)();
    }, { passive: true });
  })();
  document.addEventListener('keydown', (e) => {
    if (!$('karten-hg').hidden) {
      if (e.key === 'Escape') kartenZu();
      else if (e.key === 'ArrowRight') kartenWeiter();
      else if (e.key === 'ArrowLeft') kartenZurueck();
    } else if (!$('detail-hg').hidden && e.key === 'Escape') detailZu();
  });
  /* Push-Nachrichten: Erlaubnis holen, Abo beim Server speichern */
  function base64urlZuBytes(s) {
    const pad = '='.repeat((4 - (s.length % 4)) % 4);
    const b = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
  }
  async function pushAnmelden() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      return toast('Auf diesem Gerät nicht möglich. iPhone: Jarvis zum Home-Bildschirm hinzufügen und dort öffnen.', 'warn');
    }
    const erlaubnis = await Notification.requestPermission();
    if (erlaubnis !== 'granted') return toast('Benachrichtigungen nicht erlaubt.', 'warn');
    try {
      const reg = await navigator.serviceWorker.ready;
      const abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64urlZuBytes(C.pushSchluessel) });
      await api('jarvis_push_abos', { methode: 'POST', kopf: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: { endpoint: abo.endpoint, abo: abo.toJSON() } });
      toast('Benachrichtigungen sind aktiv.', 'ok');
    } catch (e) { toast('Aktivieren hat nicht geklappt: ' + (e.message || 'unbekannter Fehler'), 'fehler'); }
  }
  $('push-an').addEventListener('click', pushAnmelden);
  $('hilfe-knopf').addEventListener('click', () => blatt('So funktioniert Jarvis', HILFE));
  $('teilen').addEventListener('click', () => { const t = $('briefing').textContent; teilen('Briefing', t === '–' ? '' : t); });
  $('detail-teilen').addEventListener('click', () => detailSitzung && teilen(detailSitzung.titel || 'Sitzung', (detailSitzung.titel || '') + '\n\n' + (detailSitzung.antwort || '')));
  $('vorlesen').addEventListener('click', () => {
    const t = $('briefing').textContent;
    if (!t || t === '–') return toast('Noch kein Briefing zum Vorlesen.', 'warn');
    sprich(t);
  });

  function zurueckImBild() { minuteZeichnen(); window.JHub.heuteLaden(); if (admin) { window.JVorne.laden(); datenLaden(); kanaeleLaden(); frischAnfordern(); } }
  document.addEventListener('visibilitychange', () => { if (!$('app').hidden) { if (document.hidden) { if (admin) besuchMerken(); } else zurueckImBild(); } });
  window.addEventListener('online', () => { if (!$('app').hidden) { meldung(''); zurueckImBild(); } });
  // Netz weg: sofort sagen, nicht erst beim nächsten Abgleich
  window.addEventListener('offline', () => { if (!$('app').hidden) meldung(KEIN_NETZ); });
  // Zurück aus einer App (Seite kommt aus dem Browser-Speicher): Heute neu holen
  window.addEventListener('pageshow', (e) => { if (e.persisted && !$('app').hidden) zurueckImBild(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  /* ---------- Jarvis Plus (17. Dezember 2026): Jetzt zählt, Ringe, Zeitfenster, Besuch, Idee, Suche ---------- */
  function lesen(k, ersatz) { try { return JSON.parse(localStorage.getItem(k)) ?? ersatz; } catch (e) { return ersatz; } }
  function merken(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* Speicher voll */ } }
  function datumText(d) {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(d || '');
    return m ? new Date(+m[3], +m[2] - 1, +m[1]).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }) : d;
  }
  function wannText(ms) {
    const d = new Date(ms), uhr = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const n = tageAb(d);   // in genau einer Woche heißt der Tag wie heute
    return (n === 0 ? 'heute' : n === 1 ? 'morgen' : (n === 7 ? 'nächsten ' : '') + d.toLocaleDateString('de-DE', { weekday: 'long' })) + ' um ' + uhr + ' Uhr';
  }
  function prognoseText(p) {
    if (!p) return '';
    if (p.art === 'neu') return 'Wurde inzwischen zurückgesetzt';
    const reset = 'neu ' + wannText(p.reset);
    if (p.art === 'leer') return 'Aufgebraucht, ' + reset;
    if (p.art === 'knapp') return (p.leer <= Date.now() ? 'Bei diesem Tempo inzwischen leer' : 'Bei diesem Tempo leer ' + wannText(p.leer)) + ', ' + reset;
    return p.art === 'reicht' ? 'Reicht bei diesem Tempo, ' + reset : reset.replace(/^n/, 'N');
  }

  // Blatt mit freiem Inhalt; der Fokus kehrt beim Schließen zum auslösenden Knopf zurück
  let plusHerkunft = null, plusAuf = null;
  function plusZeigen(titel, kinder, nachZu) {
    if ($('plus-hg').hidden) plusHerkunft = document.activeElement;
    plusAuf = nachZu || null;
    brauchtOffen = false;
    $('plus-titel').textContent = titel;
    $('plus-inhalt').replaceChildren(...kinder);
    $('plus-hg').hidden = false;
    document.body.classList.add('blatt-offen');
  }
  function plusZu() {
    if ($('plus-hg').hidden) return;
    $('plus-hg').hidden = true;
    hintergrundSperren();
    const f = plusAuf; plusAuf = null; if (f) f();
    if (plusHerkunft && plusHerkunft.isConnected) plusHerkunft.focus({ preventScroll: true });
  }
  $('plus-zu').addEventListener('click', plusZu);
  $('plus-hg').addEventListener('click', (e) => { if (e.target === $('plus-hg')) plusZu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') plusZu(); });

  // Zum Ziel springen: Reiter oder Karte auf „Heute“
  // Lange Listen kurz halten, auf Wunsch ganz zeigen
  const allesOffen = { ideen: false, projekte: false, sitzungen: false };
  function alleKnopf(was, anzahl, zeichnen) {
    const b = el('button', { class: 'link', type: 'button', text: allesOffen[was] ? 'Weniger zeigen' : 'Alle ' + anzahl + ' zeigen' });
    b.addEventListener('click', () => { allesOffen[was] = !allesOffen[was]; zeichnen(); });
    return b;
  }
  function springen(x) {
    plusZu();
    if (x.sitzung) return detailZeigen(x.sitzung);
    const ziel = x.ziel === 'sitzungen-karte' ? 'mac' : String(x.ziel || '').replace(/-karte$/, '');   // plus.js nennt noch die alten Karten
    const reiter = document.querySelector('.ansicht[data-ansicht="' + ziel + '"]');
    if (x.art === 'Projekte') { allesOffen.projekte = true; zeichneProjekte(); }
    if (x.art === 'Ideen') { allesOffen.ideen = true; zeichneHeute(); }
    if (document.body.dataset.ansicht !== ziel) tab(reiter ? ziel : 'heute');
    const eintrag = x.titel && reiter && [...reiter.querySelectorAll('.zeile > div:first-child > div:first-child')].find((z) => z.textContent === x.titel);
    const k = eintrag ? eintrag.closest('.zeile') : null;
    if (!k) return;
    k.scrollIntoView({ block: 'center' });
    k.classList.remove('gezeigt'); void k.offsetWidth; k.classList.add('gezeigt');
  }

  /* Jetzt zählt */
  function spaeterLesen() {
    const heute = P.datum(new Date()), s = lesen('jarvis.spaeter', null);
    return s && s.tag === heute ? s.ids : [];
  }
  function punkteOffen() {
    const weg = [...spaeterLesen(), ...verborgeneLesen().map((t) => 'waechter:' + t)];   // ausgeblendete Meldungen auch hier nicht zeigen
    return P.offenePunkte(w, sitzungenOffen(), new Date()).filter((x) => !weg.includes(x.id));
  }
  /* Der Wächter meldet auch Termine. Die stehen schon als Zahl da, doppelt soll nichts sein. */
  const TERMIN_MELDUNG = /^(Datum vorbei|Heute:|Morgen:|In \d+ Tagen:)/;
  function brauchtDich() {
    const weg = spaeterLesen(), verborgen = verborgeneLesen();
    const handy = !gross.matches;   // am Handy nur Rotes und Wartendes, die Vorschläge haben dort eine eigene Zeile
    const meld = (w('waechter') || []).filter((x) => x.stufe !== 'ok' && x.text && !TERMIN_MELDUNG.test(x.text) && !verborgen.includes(x.text) && (!handy || x.stufe === 'bad' || x.stufe === 'fehler'))
      .map((x) => ({ id: 'waechter:' + x.text, titel: x.text, sub: 'Meldung vom Wächter', rot: x.stufe === 'bad' || x.stufe === 'fehler', ziel: 'waechter' }));
    const sitz = sitzungenListe().filter((s) => s.status === 'wartet').map((s) => ({ id: 'sitzung:' + s.id, titel: s.titel || 'Sitzung', sub: s.braucht || 'Claude wartet auf dich', sitzung: s }));
    const ents = (handy ? [] : (w('tagesbot') || {}).entscheidungen || []).filter((e) => e.was).map((e) => ({ id: 'entscheidung:' + e.was, titel: e.was, sub: e.vorschlag || 'Deine Entscheidung', ziel: 'tagesbot' }));
    const n = window.JSichten.offen(), sicht = n ? [{ id: 'sichten:' + (w('sichten') || {}).stapel, titel: n + ' Fotos zu sichten', sub: 'Foto erwacht, wischen: Ja oder Nein', ziel: 'sichten' }] : [];
    const z = window.JStapel.zahlen(), stapel = z.n && !handy ? [{ id: z.id, titel: z.titel, sub: z.sub, ziel: 'stapel' }] : [];
    return [...meld.filter((x) => x.rot), ...stapel, ...sicht, ...sitz, ...ents, ...meld.filter((x) => !x.rot)].filter((x) => !weg.includes(x.id));
  }
  function spaeter(x) {
    merken('jarvis.spaeter', { tag: P.datum(new Date()), ids: [...spaeterLesen(), x.id] });
    zeichneJetzt();
    toast('Bis morgen ausgeblendet.', 'info', { text: 'Rückgängig', tun: () => { merken('jarvis.spaeter', { tag: P.datum(new Date()), ids: spaeterLesen().filter((i) => i !== x.id) }); zeichneJetzt(); } });
  }
  // „30.12.2026 17:00“ → „seit 17:00 Uhr“, an anderen Tagen „seit 30. Dezember“
  function seitText(t) {
    const m = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}:\d{2})/.exec(t || '');
    if (!m) return '';
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return 'seit ' + (tageAb(d) === 0 ? m[4] + ' Uhr' : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }));
  }
  function frageKarte(f) {
    const knopf = (wort, klasse) => {
      const b = el('button', { type: 'button', class: 'knopf' + klasse, text: wort, 'aria-label': wort + ': ' + f.text });
      b.addEventListener('click', () => frageBeantworten(f, wort));
      return b;
    };
    // data-id: gleiche Frage mit neuer Nummer muss neu gezeichnet werden, sonst geht die Antwort an die alte
    return el('div', { class: 'eintrag frage', 'data-id': f.id }, [el('p', { text: f.text }), f.von || f.zeit ? el('small', { text: [f.von ? 'Fragt: ' + f.von : '', seitText(f.zeit)].filter(Boolean).join(', ') }) : null, el('div', { class: 'frage-knoepfe' }, [knopf('Ja', ''), knopf('Nein', ' zweit')])]);
  }
  /* Eine Zeile zum Antippen. tun: Funktion oder nichts (dann nur Text) */
  function eintrag(titel, sub, tun, extra) {
    const innen = [el('span', { class: 'eintrag-titel', text: titel }), sub ? el('small', { text: sub }) : null, ...(extra || [])];
    if (!tun) return el('div', { class: 'eintrag' }, innen);
    const b = el('button', { type: 'button', class: 'eintrag' }, innen);
    b.addEventListener('click', tun);
    return b;
  }
  function brauchtZeile(x) {
    const s = el('button', { type: 'button', class: 'link ruhig spaeter', text: 'Später', 'aria-label': 'Später: ' + x.titel });
    s.addEventListener('click', () => spaeter(x));
    const b = eintrag(x.titel, x.sub, () => { plusZu(); if (x.sitzung) detailZeigen(x.sitzung); else tab(x.ziel); });
    b.className = 'eintrag-innen';
    return el('div', { class: 'eintrag mit-spaeter' + (x.rot ? ' rot' : ''), 'data-id': x.id }, [b, s]);
  }
  /* Alles, was dich braucht, als Blatt: im großen Fenster passen oft nicht alle Zeilen, und keine andere Seite zeigt sie zusammen */
  let brauchtOffen = false;
  function brauchtBlatt() {
    const zeilen = [...fragenOffen().map(frageKarte), ...brauchtDich().map(brauchtZeile)], stelle = $('plus-hg').firstElementChild.scrollTop, offen = brauchtOffen;
    if (!zeilen.length) return plusZu();
    plusZeigen('Braucht dich (' + zeilen.length + ')', zeilen, () => { brauchtOffen = false; });
    brauchtOffen = true;
    $('plus-hg').firstElementChild.scrollTop = offen ? stelle : 0;
    if (!offen || document.activeElement === document.body) $('plus-zu').focus({ preventScroll: true });
  }
  // Eigene Zeichnung: die Katze vom Schreibtisch, eingerollt
  function ruheBild() {
    const box = el('div', { class: 'ruhe-bild' });
    box.innerHTML = '<svg viewBox="0 0 120 74" aria-hidden="true"><ellipse cx="60" cy="67" rx="52" ry="5" fill="#161e26" opacity=".45"/><path d="M12 48C10 22 36 8 64 9c28 1 46 17 45 36-1 15-19 21-50 21S13 62 12 48Z" fill="#545f68"/><path d="M64 9c28 1 46 17 45 36" fill="none" stroke="#e9a878" stroke-width="2.4" stroke-linecap="round"/><path d="M62 15q-4 9 1 17M77 17q-3 9 2 17M91 24q-3 7 1 13" fill="none" stroke="#3d454c" stroke-width="4" stroke-linecap="round"/><path d="M108 48c-4 14-24 17-52 15-8-1-8-9 0-9 22 1 38 0 44-10z" fill="#646f79"/><path d="M58 54q-9 1-6 9l9 1q-5-5-3-10z" fill="#d9b7a4"/><path d="M17 45l-3-17 12 7q9-3 17 0l12-8-1 18q0 14-18 14T17 45Z" fill="#485057"/><path d="M18 33l2 7 5-4zM51 33l-2 7-5-4z" fill="#a28876"/><path d="M36 58q-10 0-13-6 13-6 26 0-3 6-13 6Z" fill="#c9b6aa"/><path d="M34 48h4l-2 2.400z" fill="#deb69b"/><path d="M22 45q4 3 8 0M42 45q4 3 8 0" fill="none" stroke="#1d262d" stroke-width="1.900" stroke-linecap="round"/></svg>';
    box.append(el('div', null, [el('b', { text: 'Alles ruhig' }), el('span', { text: 'Nichts wartet auf dich.' })]));
    return box;
  }
  function zeichneBraucht() {
    const fragen = fragenOffen(), rest = brauchtDich(), n = fragen.length + rest.length, z = terminZahlen();
    const m = $('braucht-zahl'); m.hidden = !n; m.textContent = String(n);
    const reiter = document.querySelector('.tabs [data-tab="heute"]');
    let r = reiter.querySelector('.reiter-zahl');
    if (!r) { r = el('em', { class: 'reiter-zahl' }); reiter.append(r); }
    r.hidden = !n; r.textContent = n > 9 ? '9+' : String(n);
    reiter.setAttribute('aria-label', n ? 'Heute, ' + n + (n === 1 ? ' Sache braucht dich' : ' Sachen brauchen dich') : 'Heute');
    const zeilen = [...fragen.map(frageKarte), ...rest.map(brauchtZeile)];
    if (!n) zeilen.push(!Object.keys(daten).length ? el('p', { class: 'ruhig-satz', text: 'Der Mac hat noch nichts gesendet.' }) : ruheBild());
    $('t-braucht').classList.toggle('ruht', !n);
    const teile = [z.ueber ? z.ueber + ' überfällig' : '', z.heute ? z.heute + ' heute fällig' : ''].filter(Boolean);
    handyFuellen('h-braucht', n ? [] : [tippZeile('Braucht dich', Object.keys(daten).length ? 'nichts Dringendes' : 'noch nichts vom Mac')]);
    $('t-braucht').classList.toggle('nichts', !n);
    const fuss = teile.length && gross.matches ? el('button', { type: 'button', class: 'fuss', 'data-ziel': 'termine' }, [el('span', { text: teile.join(', ') }), el('span', { class: 'pfeil', 'aria-hidden': 'true', text: '›' })]) : null;
    const neu = listeFuellen('braucht', zeilen, fuss, window.JAnpassen.zeilen());
    if (neu && brauchtOffen) brauchtBlatt();
    return n;
  }
  function zeichneTag() {
    const j = new Date(), jetztMin = j.getHours() * 60 + j.getMinutes();
    const alle = (((w('termine') || {}).naechste) || []).filter((x) => typeof x !== 'string').map((x) => ({ x, z: P.terminZeit(x, j) })).filter((t) => t.z.tage !== null && t.z.tage >= 0)
      .sort((a, b) => a.z.tage - b.z.tage || (a.z.min ?? 1440) - (b.z.min ?? 1440));
    const name = (x) => feld(x, ['text', 'titel', 'name', 'was']);
    const zeile = (wann, x, sub, klasse) => el('div', { class: 'eintrag termin ' + (klasse || '') }, [el('time', { text: wann }), el('div', null, [el('span', { class: 'eintrag-titel', text: name(x) }), sub ? el('small', { text: sub }) : null])]);
    // Was länger als zwei Stunden vorbei ist, steht nur noch unter Termine
    const heuteAlle = alle.filter((t) => t.z.tage === 0), heute = heuteAlle.filter((t) => t.z.min === null || t.z.min > jetztMin - 120), danach = alle.filter((t) => t.z.tage > 0);
    const zeilen = heute.map(({ x, z }) => {
      const vorbei = z.min !== null && z.min < jetztMin;
      return zeile(z.min === null ? 'Heute' : x.uhrzeit.replace(' Uhr', ''), x, [x.bereich, vorbei ? 'vorbei' : z.min === null ? '' : P.inZeit(z.min, j)].filter(Boolean).join(', '), vorbei ? 'vorbei' : 'jetzt');
    });
    if (!heute.length) zeilen.push(el('p', { class: 'ruhig-satz', text: w('termine') ? (heuteAlle.length ? 'Für heute ist alles vorbei.' : 'Heute steht nichts an.') : 'Noch keine Termine vom Mac.' }));
    danach.slice(0, gross.matches ? 6 : 2).forEach(({ x, z }) => {
      const d = new Date(j.getFullYear(), j.getMonth(), j.getDate() + z.tage);
      zeilen.push(zeile(z.tage === 1 ? 'Morgen' : d.toLocaleDateString('de-DE', z.tage < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'short' }), x, [x.uhrzeit, x.bereich].filter(Boolean).join(', ')));
    });
    listeFuellen('tag', zeilen);
  }
  function zeichneMac(l) {
    const zeilen = [], k = l.laufend.length;
    const satz = !l.n ? (macAntwort === 'stumm' ? 'Der Mac antwortet nicht.' : 'Noch keine Daten vom Mac.') : l.alt && macAntwort === 'stumm' ? 'Der Mac antwortet nicht.' : !k ? (l.alt ? 'Zuletzt lief nichts.' : 'Gerade läuft nichts.')
      : l.alt ? 'Zuletzt ' + (k === 1 ? 'lief 1 Sache.' : 'liefen ' + k + ' Sachen.') : k === 1 ? '1 Sache läuft.' : k + ' Sachen laufen.';
    zeilen.push(el('p', { class: 'mac-satz' + (l.alt ? ' alt' : k ? ' laeuft' : ''), text: satz }));
    if (l.alt && l.n) zeilen.push(el('small', { class: 'mac-alter', text: 'Letzte Daten ' + vorText(l.n) }));
    if (l.alt && macAntwort === 'stumm') zeilen.push(el('small', { class: 'mac-alter', text: 'Schau, ob er an ist und Netz hat.' }));
    l.laufend.forEach((x) => { const z = eintrag(x.titel, x.sub, x.sitzung ? () => detailZeigen(x.sitzung) : () => tab('mac'), x.bot && !l.alt ? botZusatz(x.bot) : []); if (l.alt) z.classList.add('vorbei'); zeilen.push(z); });
    const p = w('platte');
    let fuss = null;
    if (p && p.gesamt_gb) {
      const belegt = 100 - (p.frei_gb / p.gesamt_gb) * 100;
      fuss = el('button', { type: 'button', class: 'fuss platte' + (belegt > 90 ? ' knapp' : ''), 'data-ziel': 'platte' }, [el('span', { text: 'Festplatte' }), el('b', { text: zahl(Math.round(p.frei_gb)) + ' GB frei' }), balken(belegt)]);
    }
    listeFuellen('mac-jetzt', zeilen, fuss, 5);
  }
  function zeichneKontingent() {
    const ko = w('kontingent'), box = $('kontingent-jetzt');
    if (!ko || !(ko.fenster || []).length) { box.replaceChildren(leer('Noch keine Werte vom Mac.')); return; }
    box.replaceChildren(...ko.fenster.map((f) => {
      const p = P.prognose(f, ko.stand, new Date()), rest = p && p.art === 'neu' ? 100 : Math.max(0, Math.round(100 - f.verbraucht)), eng = (!!p && (p.art === 'knapp' || p.art === 'leer')) || rest < 15;
      const sub = !p ? '' : p.art === 'neu' ? 'Inzwischen zurückgesetzt' : p.art === 'knapp' ? ((p.leer <= Date.now() ? 'Wohl schon leer' : 'Leer ' + wannText(p.leer)) + ', neu ' + wannText(p.reset)).replace(/heute | Uhr/g, '') : (p.art === 'leer' ? 'Aufgebraucht, neu ' : 'Neu ') + wannText(p.reset);
      const i = el('i', null); i.style.width = (100 - rest) + '%';
      return el('div', { class: 'meter' + (eng ? ' knapp' : '') }, [el('div', { class: 'meter-kopf' }, [el('span', { text: /woche/i.test(f.label) ? 'Woche' : /stunden/i.test(f.label) ? '5 Stunden' : f.label }), el('b', { text: (100 - rest) + ' %' }), el('span', { class: 'leise', text: 'verbraucht' })]), el('div', { class: 'limit-bar', 'aria-hidden': 'true' }, [i]), el('small', { text: sub })]);
    }));
    const wk = wochenKnopf(ko);
    if (wk) box.append(wk);
    // Tagesbudget für Chats: der Mac mini schätzt es aus Wochenverbrauch und Protokollen
    const c = (w('rechner_mini') || {}).chat;
    if (c && c.bis > Date.now() / 1000) {
      const i = el('i', null); i.style.width = (100 - c.rest) + '%';
      box.append(el('div', { class: 'meter' + (c.rest <= 20 ? ' knapp' : '') }, [el('div', { class: 'meter-kopf' }, [el('span', { text: 'Chats heute' }), el('b', { text: c.rest + ' %' }), el('span', { class: 'leise', text: 'übrig' })]), el('div', { class: 'limit-bar', 'aria-hidden': 'true' }, [i]), el('small', { text: 'Geschätzt, neu ' + wannText(c.bis * 1000) })]));
    }
    if (ko.stand && Date.now() / 1000 - ko.stand > 3600) box.append(el('small', { class: 'leise', text: 'Gemessen ' + vorText(ko.stand * 1000) }));
  }
  function zeichneIdeenKurz() {
    const id = w('ideen') || {};
    const zeilen = (id.neueste || []).slice(0, 4).map((x) => {
      const b = eintrag(x.titel || '', '', () => springen({ art: 'Ideen', titel: x.titel, ziel: 'ideen' }));
      if (!x.id) return b;
      b.className = 'eintrag-innen';
      return el('div', { class: 'eintrag mit-haken', 'data-id': x.id }, [b, ideeHaken(x)]);
    });
    listeFuellen('ideen-kurzliste', zeilen.length ? zeilen : [el('p', { class: 'ruhig-satz', text: w('ideen') ? 'Noch keine Ideen. Oben auf „Idee“ tippen.' : 'Noch keine Ideen vom Mac.' })]);
  }
  /* Am Handy (unter 1100 px): Zeitleiste, freies Kontingent und je eine Zeile zum Antippen. Im großen Fenster unsichtbar. */
  function handyFuellen(id, teile) {
    const neu = teile.map((z) => z.outerHTML).join('');
    if (gezeigt.get(id) === neu) return;   // stehen lassen, sonst verliert eine Zeile alle Minute den Fokus
    gezeigt.set(id, neu);
    $(id).replaceChildren(...teile);
  }
  function tippZeile(titel, wert, ziel) {
    const innen = [el('span', { text: titel }), el('span', { class: 'wert', text: wert + (ziel ? ' ›' : '') })];
    return ziel ? el('button', { type: 'button', class: 'tipp', 'data-ziel': ziel }, innen) : el('div', { class: 'tipp' }, innen);
  }
  const handyKopf = (titel, ziel, rechts) => el('h2', null, [el('button', { type: 'button', 'data-ziel': ziel, text: titel }), rechts ? el('span', { class: 'rechts', text: rechts }) : null]);
  function zeichneOnline() {
    const liste = kanaele && kanaele.kanaele;
    if (!Array.isArray(liste)) return handyFuellen('h-online', [handyKopf('Heute online', 'kanaele'), leer('Plan noch nicht geladen.')]);
    const jetzt = new Date(), heute = isoTag(jetzt);
    const plan = (k) => k.videos.filter((v) => v.status === 'geplant' || v.status === 'oeffentlich');
    const videos = liste.flatMap((k) => plan(k).filter((v) => v.datum === heute));
    const stunden = videos.filter((v) => v.zeit).map((v) => Number(v.zeit.slice(0, 2)));
    const teile = [handyKopf('Heute online', 'kanaele', videos.length === 1 ? '1 Video' : videos.length + ' Videos')];
    if (stunden.length) {
      const von = Math.min(...stunden), n = Math.max(...stunden) - von + 1;
      teile.push(el('div', { class: 'leiste' + (n > 12 ? ' eng' : ''), role: 'img', 'aria-label': videos.length + ' Videos zwischen ' + von + ' und ' + (von + n - 1) + ' Uhr' }, Array.from({ length: n }, (_, i) => {
        const h = von + i, hier = videos.filter((v) => v.zeit && Number(v.zeit.slice(0, 2)) === h);
        return el('div', null, [el('span', null, hier.map((v) => el('i', { class: new Date(heute + 'T' + v.zeit) <= jetzt ? 'war' : '' }))), el('small', { text: String(h) })]);
      })));
    }
    if (videos.length > stunden.length) teile.push(el('p', { class: 'leise klein', text: (videos.length - stunden.length) + ' davon ohne Uhrzeit.' }));
    const knapp = { heute: [], morgen: [] };
    liste.forEach((k) => {
      const bis = plan(k).map((v) => v.datum).sort().pop(), n = bis ? tageAb(new Date(bis + 'T12:00:00')) : -1;
      if (n === 0) knapp.heute.push(k.name); else if (n === 1) knapp.morgen.push(k.name);
    });
    const saetze = Object.entries(knapp).filter((x) => x[1].length).map(([tag, namen]) => namen.join(', ') + (namen.length === 1 ? ' ist' : ' sind') + ' nur bis ' + tag + ' geplant.');
    if (saetze.length) teile.push(el('p', { class: 'knapp-satz', text: saetze.join(' ') }));
    handyFuellen('h-online', teile);
  }
  function zeichneHandy(l) {
    const ko = w('kontingent');
    const frei = ((ko && ko.fenster) || []).map((f) => {
      const p = P.prognose(f, ko.stand, new Date()), rest = p && p.art === 'neu' ? 100 : Math.max(0, Math.round(100 - f.verbraucht));
      const i = el('i', null); i.style.width = (100 - rest) + '%';
      return el('div', { class: 'meter' + ((p && (p.art === 'knapp' || p.art === 'leer')) || rest < 15 ? ' knapp' : '') }, [el('p', null, [el('b', { text: (100 - rest) + ' %' }), el('span', { text: /woche/i.test(f.label) ? 'diese Woche' : /stunden/i.test(f.label) ? '5 Stunden' : f.label })]), el('div', { class: 'limit-bar', 'aria-hidden': 'true' }, [i])]);
    });
    handyFuellen('h-kontingent', [handyKopf('Verbraucht bei Claude', 'kontingent'), frei.length ? el('div', { class: 'frei' }, frei) : leer('Noch keine Werte vom Mac.'), ...[wochenKnopf(ko)].filter(Boolean),
      ...(frei.length && ko.stand && Date.now() / 1000 - ko.stand > 3600 ? [el('small', { class: 'leise', text: 'Gemessen ' + vorText(ko.stand * 1000) })] : [])]);
    const j = new Date(), min = j.getHours() * 60 + j.getMinutes(), z = terminZahlen();
    const heute = (((w('termine') || {}).naechste) || []).filter((x) => typeof x !== 'string').map((x) => ({ x, z: P.terminZeit(x, j) })).filter((t) => t.z.tage === 0 && (t.z.min === null || t.z.min >= min))
      .sort((a, b) => (a.z.min ?? 1440) - (b.z.min ?? 1440));
    const termine = !w('termine') ? 'noch kein Stand' : [heute.length ? heute.length + ' heute' + (heute[0].z.min === null ? '' : ', ab ' + heute[0].x.uhrzeit.replace(' Uhr', '')) : 'heute keine', z.ueber ? z.ueber + ' überfällig' : ''].filter(Boolean).join(', ');
    handyFuellen('h-heute', [tippZeile('Termine', termine, 'termine')]);
    const v = (((w('tagesbot') || {}).entscheidungen) || []).filter((e) => e.was).length;
    const vorschlaege = (((w('tagesbot') || {}).entscheidungen) || []).filter((e) => e.was).slice(0, 4);
    handyFuellen('h-vorschlaege', [tippZeile('Vorschläge vom Tagesbot', v ? v + ' ansehen' : 'keine', 'tagesbot'), ...(vorschlaege.length ? vorschlaege.map((e) => el('p', { class: 'klapp-zeile', text: e.was })) : [el('p', { class: 'klapp-zeile', text: 'Gerade keine Vorschläge.' })])]);
    const s = sitzungenListe(), a = s.filter((x) => x.status === 'arbeitet').length, warten = s.filter((x) => x.status === 'wartet').length;
    const sitz = [a ? a + (a === 1 ? ' arbeitet' : ' arbeiten') : '', warten ? warten + (warten === 1 ? ' wartet' : ' warten') : ''].filter(Boolean).join(' / ');
    handyFuellen('h-sitzungen', [tippZeile('Sitzungen', sitz || (w('bots') ? 'keine arbeitet' : 'noch kein Stand'), 'mac'), ...(s.length ? s.slice(0, 5).map((x) => el('p', { class: 'klapp-zeile' }, [el('span', { text: feld(x, ['titel', 'name', 'text']) }), badge(x.status)])) : [el('p', { class: 'klapp-zeile', text: 'Keine offenen Sitzungen.' })])]);
    let mac = 'noch keine Daten';
    if (l.n) {
      const d = new Date(l.n), stand = 'Stand ' + (d.toDateString() === j.toDateString() ? uhrText(d) : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }));
      mac = (!l.alt ? 'an, ' : macAntwort === 'stumm' ? 'antwortet nicht, ' : '') + stand;
    } else if (macAntwort === 'stumm') mac = 'antwortet nicht';
    handyFuellen('h-mac', [tippZeile('Mac', mac, 'mac')]);
    zeichneOnline();
  }
  /* Alles, was auf „Heute“ steht, samt Szene */
  function zeichneJetzt() {
    const l = lage(), n = zeichneBraucht();
    window.JStapel.zeichne();
    zeichneTag(); window.JRechner.zeichnen(w('rechner_mini'), w('rechner_macbook')); zeichneMac(l); zeichneKontingent(); zeichneIdeenKurz(); zeichneHandy(l); standZeigen();
    window.JSzene.setzen({ wach: l.wach, arbeitet: l.wach && !l.alt && l.laufend.length > 0, ruft: n > 0 });
    einpassen();
  }

  /* Listen im Fenster: am Handy höchstens max Zeilen mit „Alle zeigen“, im großen Fenster so viele, wie in die Spalte passen */
  const ganz = new Set(), gezeigt = new Map();
  function listeFuellen(id, zeilen, fuss, max) {
    const box = $(id), mehr = el('button', { type: 'button', class: 'link mehr-zeile', hidden: '' });
    if (max && !gross.matches && zeilen.length > max) {
      if (!ganz.has(id)) zeilen.slice(max).forEach((z) => { z.hidden = true; });
      mehr.hidden = false; mehr.textContent = ganz.has(id) ? 'Weniger zeigen' : 'Alle zeigen';
      mehr.addEventListener('click', () => { if (ganz.has(id)) ganz.delete(id); else ganz.add(id); zeichneJetzt(); });
    }
    // Unverändert: stehen lassen, sonst verliert eine Zeile alle Minute Fokus und Zeiger
    const neu = [...zeilen, mehr, ...(fuss ? [fuss] : [])], kennung = gross.matches + '|' + neu.map((z) => z.outerHTML).join('');
    if (gezeigt.get(id) === kennung) return false;
    gezeigt.set(id, kennung);
    box.classList.add('passt');
    box.replaceChildren(...neu);
    if (id === 'braucht' && gross.matches) mehr.addEventListener('click', brauchtBlatt);
    return true;
  }
  const MEHR_ZIEL = { tag: 'termine', 'ideen-kurzliste': 'ideen', 'mac-jetzt': 'mac', 'kanal-tafel': 'kanaele' };
  let passtGeplant = false;
  function einpassen() {
    if (passtGeplant) return;
    passtGeplant = true;
    requestAnimationFrame(() => {
      passtGeplant = false;
      if (!gross.matches || document.body.dataset.ansicht !== 'heute') return;
      document.querySelectorAll('.spalte').forEach((s) => {
        const boxen = [...s.querySelectorAll('.passt')];
        const zeilen = (b) => [...b.children].filter((z) => z.matches('.eintrag:not(.kanal-pause)'));
        // Wird es eng, verlieren laufende Sachen erst Balken und Laufzeit, dann die zweite Zeile, zuletzt das Kontingent seine Reset-Zeit, damit wenigstens zwei Namen stehen bleiben
        const mac = boxen.find((b) => b.id === 'mac-jetzt');
        for (const stufe of mac ? ['', 'eng', 'eng enger', 'eng enger engst'] : ['']) {
          if (mac) { mac.classList.remove('eng', 'enger', 'engst'); if (stufe) mac.classList.add(...stufe.split(' ')); }
          boxen.forEach((b) => { zeilen(b).forEach((z) => { z.hidden = false; }); b.querySelector('.mehr-zeile').hidden = true; });
          for (let i = 0; i < 80 && s.scrollHeight > s.clientHeight + 1; i++) {
            const offen = boxen.map((x) => [x, zeilen(x).filter((z) => !z.hidden)]), idee = offen.find((x) => x[0].id === 'ideen-kurzliste' && x[1].length > 1);   // Ideen geben zuerst nach
            const b = idee ? idee : (offen.some((x) => x[1].length > 1) ? offen.filter((x) => x[1].length > 1) : offen.filter((x) => x[1].length && x[0].id !== 'braucht')).sort((a, c) => c[1].length - a[1].length)[0];
            if (!b) break;
            b[1][b[1].length - 1].hidden = true;
            const m = b[0].querySelector('.mehr-zeile'), n = zeilen(b[0]).filter((z) => z.hidden).length;
            m.hidden = false; m.textContent = n === 1 ? 'und 1 weiterer Eintrag' : 'und ' + n + ' weitere'; if (MEHR_ZIEL[b[0].id]) m.dataset.ziel = MEHR_ZIEL[b[0].id];
          }
          if (!mac || zeilen(mac).filter((z) => !z.hidden).length >= Math.min(2, zeilen(mac).length)) break;
        }
      });
    });
  }
  window.addEventListener('resize', einpassen);

  /* „Meine Apps“ liegt am Handy unter Heute, am großen Bildschirm unter Apps */
  function platzieren() {
    const hin = $(gross.matches ? 'platz-gross' : 'platz-handy');
    if ($('vorne').parentNode !== hin) hin.append($('vorne'), $('anpassen-knopf'));
    if (gezeichnet) zeichneJetzt();
    if (kanaele || w('kanal_dashboard')) zeichneKanaele();
    wachPruefen();
  }
  gross.addEventListener('change', platzieren);

  /* Vollbild; in Ruhe verschwinden Zeiger und Leiste */
  const voll = () => !!document.fullscreenElement;
  const vollKnopf = () => { $('vollbild').hidden = !document.fullscreenEnabled || !gross.matches; };
  vollKnopf(); gross.addEventListener('change', vollKnopf);
  $('vollbild').addEventListener('click', () => (voll() ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('Vollbild ist hier nicht möglich.', 'warn')));
  document.addEventListener('fullscreenchange', () => {
    $('vollbild').setAttribute('aria-pressed', String(voll()));
    $('vollbild').setAttribute('aria-label', voll() ? 'Vollbild beenden' : 'Vollbild');
    document.body.classList.toggle('voll', voll());
    einpassen();
  });
  let ruheUhr = null;
  ['pointermove', 'pointerdown', 'keydown'].forEach((n) => document.addEventListener(n, () => {
    document.body.classList.remove('ruhe'); clearTimeout(ruheUhr);
    ruheUhr = setTimeout(() => document.body.classList.add('ruhe'), 4000);
  }, { passive: true }));

  function termineHeute() {
    const j = new Date();
    return (((w('termine') || {}).naechste) || []).map((x) => ({ x, z: P.terminZeit(x, j) })).filter((t) => t.z.tage === 0);
  }
  /* Ich habe Zeit: genau zwei Vorschläge */
  let zeitRunde = 0;
  function zeitZeigen(minuten) {
    const wahl = el('div', { class: 'zeit-wahl', role: 'group', 'aria-label': 'Wie viel Zeit hast du?' }, [5, 15, 30, 60].map((m) => {
      const b = el('button', { class: 'chip' + (m === minuten ? ' aktiv' : ''), type: 'button', 'aria-pressed': String(m === minuten), text: m + ' Min.' });
      b.addEventListener('click', () => { zeitRunde = 0; merken('jarvis.zeit', m); zeitZeigen(m); });
      return b;
    }));
    const punkte = punkteOffen();
    const zwei = P.zeitfenster(punkte, minuten, zeitRunde);
    const karten = zwei.map((x) => {
      const b = el('button', { class: 'vorschlag', type: 'button' }, [el('span', { class: 'zwischen', text: x.art + ', etwa ' + x.min + ' Min.' }), el('b', { text: x.titel }), el('span', { class: 'sub', text: x.sub })]);
      b.addEventListener('click', () => springen(x));
      return b;
    });
    const andere = el('button', { class: 'knopf zweit', type: 'button', text: 'Andere zwei' });
    andere.addEventListener('click', () => { zeitRunde++; zeitZeigen(minuten); });
    plusZeigen('Ich habe Zeit', [wahl, ...(karten.length ? karten : [leer('Dafür ist gerade nichts offen. Genieß die Pause.')]), punkte.filter((x) => x.min <= minuten).length > 2 ? andere : el('span')]);
  }
  $('zeit-knopf').addEventListener('click', () => { zeitRunde = 0; zeitZeigen(lesen('jarvis.zeit', 15)); $('plus-zu').focus(); });

  /* Seit deinem letzten Besuch: nach 30 Minuten Pause zählt ein neuer Besuch */
  const PAUSE_MS = 30 * 60000;
  let besuchBasis = null;
  function besuchMerken() { if (vollGeladen) merken('jarvis.besuch', { zeit: Date.now(), basisZeit: besuchBasis ? besuchBasis.zeit : null, stand: P.abdruck(w) }); }
  function besuchPruefen() {
    if (!vollGeladen) return;
    const alt = lesen('jarvis.besuch', null);
    if (alt && alt.stand && Date.now() - alt.zeit > PAUSE_MS) besuchBasis = { zeit: alt.zeit, stand: alt.stand };
    besuchMerken();
    const k = $('besuch-karte');
    const neu = besuchBasis ? P.unterschied(besuchBasis.stand, P.abdruck(w)) : [];
    k.hidden = !neu.length;
    if (!neu.length) return;
    const zu = el('button', { class: 'link ruhig', type: 'button', text: 'Gesehen' });
    zu.addEventListener('click', () => { besuchBasis = null; k.hidden = true; einpassen(); });
    const zeilen = neu.map((x) => {
      const b = el('button', { class: 'besuch-zeile', type: 'button' }, [el('span', { text: x.text }), el('span', { class: 'pfeil', 'aria-hidden': 'true', text: '›' })]);
      b.addEventListener('click', () => springen(x));
      return b;
    });
    // Nur die ersten drei zeigen, damit die Überblick-Zeilen nicht aus dem Bild rutschen
    const rest = zeilen.splice(3);
    if (rest.length) {
      const mehr = el('button', { class: 'besuch-zeile besuch-mehr', type: 'button', text: rest.length === 1 ? '1 weitere Änderung' : rest.length + ' weitere Änderungen' });
      mehr.addEventListener('click', () => { mehr.replaceWith(...rest); einpassen(); });
      zeilen.push(mehr);
    }
    k.replaceChildren(el('div', { class: 'besuch-kopf' }, [el('h2', { text: 'Seit deinem letzten Besuch' }), zu]), ...zeilen);
  }

  /* Idee einsprechen: geht als Chat-Nachricht mit festem Anfang an den Mac, der sie im Ideen-Eingang ablegt */
  const IDEE_KOPF = '💡 Idee: ';
  async function ideeSenden(text) { await api('jarvis_chat', { methode: 'POST', kopf: { Prefer: 'return=minimal' }, body: { rolle: 'user', text: IDEE_KOPF + text } }); }
  let sendetNach = false;
  async function ideenNachsenden() {
    if (sendetNach) return;
    sendetNach = true;
    try {
      let liste = lesen('jarvis.ideen', []);
      const n = liste.length;
      while (liste.length) { await ideeSenden(liste[0]); liste = lesen('jarvis.ideen', []).slice(1); merken('jarvis.ideen', liste); }
      if (n) toast(n === 1 ? 'Deine wartende Idee ist gesendet.' : n + ' wartende Ideen sind gesendet.', 'ok');
    } catch (e) { /* weiter ohne Netz: beim nächsten Laden */ }
    finally { sendetNach = false; }
  }
  function ideeZeigen(sofort) {
    const feldText = el('textarea', { id: 'idee-text', rows: '5', 'aria-label': 'Deine Idee', placeholder: 'Sprich los oder tippe …' });
    feldText.value = lesen('jarvis.entwurf', '');
    feldText.addEventListener('input', () => merken('jarvis.entwurf', feldText.value));
    const hinweis = el('p', { class: 'leise klein', role: 'status', text: 'Wird nur gesammelt, nichts wird von allein umgesetzt.' });
    const mikro = el('button', { class: 'mikro', type: 'button', 'aria-label': 'Aufnahme starten' });
    mikro.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
    let vorher = '', gestoert = false;
    const d = new window.Diktat({
      text: (t) => { feldText.value = (vorher ? vorher + ' ' : '') + t; merken('jarvis.entwurf', feldText.value); },
      ende: () => { mikro.classList.remove('an'); mikro.setAttribute('aria-label', 'Aufnahme starten'); if (!gestoert) hinweis.textContent = 'Wird nur gesammelt, nichts wird von allein umgesetzt.'; },
      hinweis: (t) => { gestoert = true; hinweis.textContent = t; feldText.focus(); }
    });
    const halt = () => d.stopp();
    const start = () => { gestoert = false; vorher = feldText.value.trim(); if (d.start()) { mikro.classList.add('an'); mikro.setAttribute('aria-label', 'Aufnahme beenden'); hinweis.textContent = 'Ich höre zu. Zum Beenden noch einmal tippen.'; } };
    mikro.addEventListener('click', () => (d.laeuft ? d.stopp() : start()));
    const senden = el('button', { class: 'knopf', type: 'button', text: 'Idee ablegen' });
    senden.addEventListener('click', async () => {
      d.stopp();
      const t = feldText.value.trim();
      if (!t) { hinweis.textContent = 'Noch keine Idee eingetragen.'; feldText.focus(); return; }
      senden.disabled = true;
      let wartet = false;
      try { await ideeSenden(t); }
      catch (e) {
        if ($('app').hidden) return;   // abgemeldet: der Entwurf bleibt stehen
        merken('jarvis.ideen', [...lesen('jarvis.ideen', []), t]); wartet = true;
      }
      localStorage.removeItem('jarvis.entwurf');
      plusZu();
      toast(wartet ? 'Gemerkt. Wird gesendet, sobald du Netz hast.' : 'Idee abgelegt. Der Mac holt sie beim nächsten Abgleich ab.', wartet ? 'warn' : 'ok');
    });
    plusZeigen('Neue Idee', [el('div', { class: 'idee-feld' }, [feldText, mikro]), hinweis, senden], () => { d.stopp(); document.removeEventListener('diktat-stopp', halt); });
    document.addEventListener('diktat-stopp', halt);
    if (sofort) start();
  }
  $('idee-knopf').addEventListener('click', () => ideeZeigen(true));
  $('idee-neu').addEventListener('click', () => ideeZeigen(false));

  /* Fokus-Timer: 25 Minuten, überlebt ein Neuladen, Zeit steht auch im Tab-Titel */
  const FOKUS_ENDE = 'jarvis.fokusEnde', TITEL0 = document.title;
  let fokusTakt = 0;
  function fokusTick() {
    const ende = Number(localStorage.getItem(FOKUS_ENDE) || 0), rest = ende - Date.now();
    const t = $('fokus-text'), k = $('fokus-knopf');
    if (!ende) { clearInterval(fokusTakt); fokusTakt = 0; t.textContent = 'Fokus'; k.classList.remove('laeuft'); document.title = TITEL0; return; }
    if (rest <= 0) {
      localStorage.removeItem(FOKUS_ENDE); fokusTick();
      try { const o = JSON.parse(localStorage.getItem('jarvis.fokusRunden') || '{}'), k = tagKey(new Date(ende)); o[k] = (o[k] || 0) + 1; Object.keys(o).sort().slice(0, -45).forEach((x) => delete o[x]); localStorage.setItem('jarvis.fokusRunden', JSON.stringify(o)); zeichneWocheBilanz(); } catch (e) { /* ohne Zähler */ }
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      toast('Fokus-Runde geschafft. Kurz aufstehen und trinken.', 'ok');
      return;
    }
    const m = Math.floor(rest / 60000), s = Math.floor((rest % 60000) / 1000);
    t.textContent = m + ':' + String(s).padStart(2, '0') + ' Stopp';
    k.classList.add('laeuft'); document.title = m + ':' + String(s).padStart(2, '0') + ' Fokus';
    if (!fokusTakt) fokusTakt = setInterval(fokusTick, 1000);
  }
  $('fokus-knopf').addEventListener('click', () => {
    if (localStorage.getItem(FOKUS_ENDE)) { localStorage.removeItem(FOKUS_ENDE); toast('Fokus gestoppt.'); } else { localStorage.setItem(FOKUS_ENDE, String(Date.now() + 25 * 60000)); toast('25 Minuten Fokus laufen.', 'info'); }
    fokusTick();
  });
  fokusTick();

  /* Suche über Termine, Projekte, Ideen und Sitzungen. Ohne Chat, weil der Reiter ausgeschaltet ist */
  /* Befehle: Schnellzugriff, solange das Suchfeld leer ist */
  function befehle() {
    const sym = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
    const liste = [
      ['Idee einsprechen', 'Sprechen oder tippen', sym('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'), () => ideeZeigen(true)],
      ['Ich habe Zeit', 'Zwei Vorschläge für jetzt', sym('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'), () => zeitZeigen(Number(lesen('jarvis.zeit', 15)) || 15)],
      ['Alle Sitzungen durchlesen', sitzungenOffen().length + ' offen', sym('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'), () => { if (sitzungenOffen().length) kartenStart(); else toast('Keine offenen Sitzungen.', 'info'); }],
      ['Aktualisieren', 'Mac-Stand neu holen', sym('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>'), () => wahlZeigen(true)],
    ];
    return [el('div', { class: 'zwischen', text: 'Befehle' }), ...liste.map(([t, s, svg, tun]) => {
      const sy = el('span', { class: 'befehl-sym' }); sy.innerHTML = svg;
      const b = el('button', { class: 'treffer-zeile befehl', type: 'button' }, [sy, el('span', null, [el('span', { text: t }), el('span', { class: 'sub', text: s })])]);
      b.addEventListener('click', () => { plusZu(); tun(); });
      return b;
    })];
  }
  function sucheZeigen() {
    const feldSuche = el('input', { type: 'search', id: 'suche-feld', placeholder: 'App, Termin, Projekt, Idee …', 'aria-label': 'Suchen', autocomplete: 'off', enterkeyhint: 'search' });
    const treffer = el('div', { class: 'treffer', 'aria-live': 'polite' });
    const zeigen = () => {
      const liste = P.suchen(P.verzeichnis(w, sitzungenOffen(), []), feldSuche.value);
      if (!feldSuche.value.trim()) return treffer.replaceChildren(...befehle(), leer('Oder tippen: durchsucht Apps, Termine, Projekte, Ideen und Sitzungen.'));
      // Apps und Webseiten direkt öffnen: die Kacheln im Dashboard sind die Liste (nur was sichtbar geschaltet ist)
      const apps = P.suchen([...document.querySelectorAll('#dash-gruppen .kachel')].map((k) => ({ titel: k.querySelector('span').textContent, k })), feldSuche.value).slice(0, 6).map((x) => {
        const b = el('button', { class: 'treffer-zeile', type: 'button' }, [el('span', { text: x.titel }), el('span', { class: 'sub', text: 'Öffnen ›' })]);
        b.addEventListener('click', () => { plusZu(); x.k.click(); });
        return b;
      });
      if (!liste.length && !apps.length) return treffer.replaceChildren(leer('Nichts gefunden. Versuch ein kürzeres Wort.'));
      treffer.replaceChildren(...(apps.length ? [el('div', { class: 'zwischen', text: 'Apps' }), ...apps] : []), ...['Termine', 'Projekte', 'Ideen', 'Sitzungen'].flatMap((art) => {
        const t = liste.filter((x) => x.art === art);
        return t.length ? [el('div', { class: 'zwischen', text: art + ' (' + t.length + ')' }), ...t.slice(0, 8).map((x) => {
          const b = el('button', { class: 'treffer-zeile', type: 'button' }, [el('span', { text: x.titel }), el('span', { class: 'sub', text: x.sub })]);
          b.addEventListener('click', () => springen(x));
          return b;
        })] : [];
      }));
    };
    feldSuche.addEventListener('input', zeigen);
    plusZeigen('Suchen', [feldSuche, treffer]);
    zeigen();
    feldSuche.focus();
  }
  $('suche-knopf').addEventListener('click', sucheZeigen);

  /* Von ganz oben herunterziehen lädt neu (installierte Apps auf dem iPhone können das nicht von selbst) */
  (function ziehen() {
    let y0 = null, x0 = 0, laeuft = false;
    document.addEventListener('touchstart', (ev) => {
      const gesperrt = $('app').hidden || window.scrollY > 0 || ev.touches.length > 1 || ev.target.closest('.blatt-hg, .karten-hg, textarea, .antwort, .sicht-stapel');
      y0 = gesperrt ? null : ev.touches[0].clientY; x0 = gesperrt ? 0 : ev.touches[0].clientX;
    }, { passive: true });
    document.addEventListener('touchend', async (ev) => {
      if (y0 === null || laeuft) return;
      const dy = ev.changedTouches[0].clientY - y0, dx = Math.abs(ev.changedTouches[0].clientX - x0);
      y0 = null;
      if (dy < 110 || dx > dy / 2 || window.scrollY > 0) return;
      laeuft = true;
      toast('Lade neu …', 'info');
      try {
        window.JHub.heuteLaden();
        if (admin) window.JVorne.laden();
        if (!admin) toast('Neu geladen.', 'ok');
        else if (await datenLaden()) toast('Neu geladen.', 'ok');
        else toast('Neu laden hat nicht geklappt.', 'warn');
      } finally { laeuft = false; }
    }, { passive: true });
  })();

  window.JSzene.init($('szene'));
  window.JVorne.init({ el, toast, blatt: plusZeigen });
  window.JAnpassen.init({ el, toast, blatt: plusZeigen, neu: zeichneJetzt, apps: () => window.JVorne.einstellen() });
  platzieren();

  // Start
  (async () => {
    let drin = !!sitzungLesen();
    try { drin = !!(await gueltigesToken()); } catch (e) { /* ohne Netz: letzten Stand zeigen */ }
    if (drin) ansichtApp(); else ansichtAnmelden();
  })();
})();
