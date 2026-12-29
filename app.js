(function () {
  'use strict';

  const C = window.JC_CONFIG;
  const SITZUNG = 'jarvis.sitzung.v1';
  const BEANTWORTET = 'jarvis.beantwortet';   // IDs schon geklickter Fragen, bis der Mac sie aus den Daten nimmt
  const $ = (id) => document.getElementById(id);
  const P = window.JPlus;
  let daten = {};        // key -> { wert, stand }
  let chatLetzteId = 0;
  let chatZeilen = [];
  let admin = false;     // Julius: nur er sieht die Mac-Bereiche (die Daten schützt die Datenbank)
  let timerDaten = null;
  let timerChat = null;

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
    const ul = el('ul');
    punkte.forEach(([kopf, text]) => ul.append(el('li', null, [el('b', { text: kopf }), ' ' + text])));
    $('blatt-inhalt').replaceChildren(ul);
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
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('blatt-hg').hidden) $('blatt-zu').click(); });
  const HILFE = [
    ['Meine Apps:', 'Karten aus deinen Apps. „⋯“ an der Karte oder „Heute anpassen“ ganz unten stellt ein, was du siehst. Antippen des Namens klappt zu.'],
    ['Heute:', 'jede Zeile ist ein Bereich. Antippen klappt ihn auf oder zu.'],
    ['Herunterziehen:', 'ganz oben nach unten ziehen lädt den neuesten Stand. Ein zweiter Tipp auf den aktiven Reiter springt nach oben.'],
    ['Kopieren:', 'lange auf eine Idee oder Chat-Nachricht drücken.'],
    ['Zahl am App-Symbol:', 'heute und überfällig. Braucht erlaubte Benachrichtigungen.'],
    ['Fragen an dich:', 'Ja/Nein-Fragen deiner Claude-Sitzungen. Die Antwort geht über den Mac an die Sitzung.'],
    ['Jetzt zählt:', 'zeigt den wichtigsten offenen Punkt. „Später“ blendet ihn bis morgen aus.'],
    ['Ringe:', 'außen der Tag mit deinen Terminen, in der Mitte das 5-Stunden-Limit, innen das Wochenlimit. Antippen erklärt sie.'],
    ['Ideen:', 'einsprechen oder tippen. Der Mac legt sie im Ideen-Eingang ab, umgesetzt wird nichts von allein.'],
    ['Suche (Lupe oben):', 'findet Termine, Projekte, Ideen und Sitzungen.'],
    ['Aktualisieren (Pfeil oben):', 'bittet den Mac, frische Daten zu holen. Das dauert ein paar Minuten, solange der Mac wach ist.'],
    ['Wächter:', '„ausblenden“ versteckt eine Meldung auf diesem Gerät. Direkt danach kannst du es rückgängig machen.'],
    ['Chat:', 'Enter sendet, Umschalt + Enter macht eine neue Zeile. Die Antwort kommt vom Mac, die drei Punkte zeigen, dass Jarvis noch arbeitet.'],
    ['Festplatte:', 'leere Ordner ankreuzen und in den Prüfordner schieben. Es wird nichts gelöscht.']
  ];
  const NEWS_ID = '2026-12-29-design';
  const NEWS = [
    ['Schöner in Bewegung:', 'Beim Anmelden und Speichern schließt sich ein Ring zum Haken, Karten kommen nacheinander, Zahlen rollen. Beim Aktualisieren leuchtet der Bildschirmrand. Ein Haken bei deinen Apps fliegt ins App-Symbol.'],
    ['Feinschliff:', 'Hilfe öffnet oben, lange Namen passen, Kanäle und LDS haben einen Rückweg, und beim Anmelden siehst du, dass etwas passiert.'],
    ['Fragen an dich:', 'Wenn eine Claude-Sitzung etwas wissen will, steht es oben auf Heute. Aufklappen, Ja oder Nein tippen, fertig.'],
    ['Mac nur auf Anfrage:', 'Frische Daten kommen beim Öffnen und über ↻. Der Chat ist ausgeschaltet, Ideen kommen weiter an.'],
    ['Lebendige Hintergründe:', 'Jede App hat jetzt ihr eigenes bewegtes Motiv, von Polarlicht bis Papierflieger. Bei „Bewegung reduzieren“ steht es still.'],
    ['Daily Prompter:', 'Neue Kachel im Dashboard: Skript ablesen, Voiceover aufnehmen und an den Schnitt-Automaten senden.'],
    ['Live-Hintergrund:', 'Hinter Jarvis dreht sich jetzt ein HUD mit Ringen, Kern und Datenbalken, am Handy und am Rechner.'],
    ['Am Rechner bildschirmfüllend:', 'Reiter links, Karten in Spalten. Am Handy bleibt alles gleich.'],
    ['Alle Kanäle unter Zahlen:', 'Neben deinem YouTube-Konto stehen dort jetzt Abos, Aufrufe und Videos der anderen Kanäle.'],
    ['Nur noch Pan:', 'Andere Konten kommen nicht mehr in Jarvis, neue Konten lassen sich hier nicht anlegen.'],
    ['Apps sortieren:', 'Im Dashboard neben dem Raster-Knopf: Manuell, Meist genutzt, A–Z oder Z–A. Deine eigene Reihenfolge bleibt gespeichert, bis du in einer anderen Sortierung selbst eine Kachel verschiebst.'],
    ['Suche öffnet Apps:', 'Lupe antippen, „lag“ tippen, Lager öffnen. Bei Terminen von heute steht jetzt, in wie vielen Stunden.'],
    ['Aufgeräumter:', '„Noch offen“ steht unter dem Datum, „Seit deinem letzten Besuch“ zeigt erst drei Punkte, in den Einstellungen sind Kästchen jetzt Schalter.'],
    ['Neuer Look:', 'Begrüßung zweizeilig, drei gleiche Aktions-Kacheln, schlanker „Nächster Termin“, Termine nach Uhrzeit, Fortschrittsbalken bei Projekten und ein Chat mit Vorschlägen.'],
    ['Kontoverwaltung:', 'Jedes User-Konto hat einen eigenen Reiter. Darunter schaltest du die Apps einzeln frei, oder mit „Alle an“ auf einmal.'],
    ['Einstellungen aufgeräumt:', 'Alle Karten sind eingeklappt, Details erst beim Antippen. Die Sichtbarkeit der Apps hat drei Reiter (Jarvis, Lu, User) mit „Alle an / Alle aus“.'],
    ['Fokus-Runden:', 'Fertige 25-Minuten-Runden zählt Jarvis jetzt in „Meine Woche“ mit.'],
    ['Fokus-Timer:', 'Auf Heute startet ein Knopf eine 25-Minuten-Runde. Die Zeit läuft im Tab-Titel mit und überlebt ein Neuladen.'],
    ['Meine Woche:', 'Neues Fach im Dashboard: sieben Balken mit deinen abgehakten Sitzungen, Serie und ein Knopf zum Teilen des Wochenrückblicks (zählt ab jetzt auf diesem Handy).'],
    ['Tageszeit:', 'Der Schein oben im dunklen Look wechselt leise zwischen Morgen, Abend und Nacht.'],
    ['Zuletzt genutzt:', 'Im Dashboard stehen deine vier letzten Apps ganz oben. Mit dem Raster-Knopf wechselst du zu kleinen Kacheln, vier pro Zeile.'],
    ['Diese Woche:', 'Bei Termine zeigt ein Streifen die nächsten sieben Tage mit Punkten, Antippen zeigt die Termine des Tages.'],
    ['Kontingent-Verlauf:', 'Unter Claude-Kontingent zeichnet Jarvis eine Linie der letzten 24 Stunden (gemessen vom Mac).'],
    ['Befehle in der Suche:', 'Die Lupe zeigt bei leerem Feld Schnellbefehle: Idee einsprechen, Ich habe Zeit, Sitzungen durchlesen, Aktualisieren.'],
    ['Meine Apps auf Heute:', 'Habits abhaken, To-Dos (Heute, Woche, Monat, Paar) und Einkaufsliste direkt auf der Heute-Seite. Alles landet sofort in der App.'],
    ['Du bestimmst:', 'ganz unten „Heute anpassen“. Apps ein- und ausschalten, Teile und Listen wählen, Reihenfolge ändern.'],
    ['Heute ist kompakter:', 'Jeder Bereich ist eine Zeile mit Kurzstand. Antippen klappt ihn auf, und er bleibt so.'],
    ['Eigene Gruppen:', 'Im Dashboard unten „+ Neue Gruppe“, dann Kacheln lange drücken und hineinziehen.'],
    ['Wächter:', 'Sind die YouTube-Zahlen veraltet, steht daneben „Aktualisieren“.'],
    ['Webseiten dabei:', 'eigene Gruppe im Dashboard.'],
    ['Teilen mit QR-Code:', 'in den Einstellungen bei jeder App „Teilen“, dann Link senden oder QR-Code zeigen.'],
    ['Neu im Dashboard:', 'Suche über den Apps und der nächste Termin im Dashboard.'],
    ['Apps verschieben:', 'Im Dashboard eine Kachel lange drücken und an ihren Platz ziehen.'],
    ['Finanzrechner und Tagebuch:', 'liegen jetzt auch im Dashboard.'],
    ['Aktualisieren im Hintergrund:', 'Tippe im Fenster auf „Minimieren“. Der Fortschritt läuft oben weiter, ein Tipp darauf öffnet es wieder.'],
    ['Alle Apps im Dashboard:', 'Acht weitere sind dabei. Unter „Einstellungen“ steht bei jeder App ihre Adresse mit „Teilen“.'],
    ['Stille Zeit:', 'Zwischen 22 und 7 Uhr bleibt die Zahl am Symbol aus. Ab 20 Uhr zeigt der Gruß, was noch offen ist.'],
    ['Zehn neue Kleinigkeiten:', 'Herunterziehen lädt neu. Termine sind nach Heute, Woche und Später geordnet. Briefing und Sitzungen lassen sich teilen, Chat-Nachrichten durch langes Drücken kopieren. Am App-Symbol steht, wie viel ansteht, und beim Lesen bleibt der Bildschirm an.'],
    ['Sieben Verbesserungen:', 'Eine nicht gesendete Chat-Nachricht bleibt stehen. Häkchen verschwinden beim Nachladen nicht mehr. Am Termine-Reiter steht, wie viel heute oder überfällig ist. Ohne Netz siehst du sofort einen Hinweis, und die App passt auch auf schmale Handys.'],
    ['Neu:', 'Jarvis öffnet mit „Heute“, das Dashboard liegt daneben. Kacheln, Diagramme und Karten sehen frischer aus und bei schwachem Netz lädt die App schneller.'],
    ['Start:', 'Jarvis ist jetzt dein Startbildschirm. Kachel antippen öffnet die App, „‹ Jarvis“ führt zurück.'],
    ['Apps wählen und Gruppen:', 'unten auf der Startseite bei „Einstellungen“.'],
    ['Jetzt zählt:', 'Oben steht immer der eine Punkt, der gerade am wichtigsten ist. „Später“ schiebt ihn auf morgen.'],
    ['Ich habe Zeit:', 'Sag, ob du 5, 15, 30 oder 60 Minuten hast. Jarvis sucht dir genau zwei passende Sachen heraus.'],
    ['Lebendige Ringe:', 'Die Jarvis-Ringe zeigen jetzt deinen Tag mit Terminen und dein Claude-Kontingent.'],
    ['Seit deinem letzten Besuch:', 'Jarvis sagt dir, was in der Zwischenzeit passiert ist.'],
    ['Reicht mein Kontingent?', 'Jarvis rechnet hoch, ob es bis zum Reset reicht oder wann es leer wäre.'],
    ['Idee einsprechen und Suche:', 'Ideen gehen auch ohne Netz, sie werden später gesendet. Die Lupe oben durchsucht alles.'],
    ['Behoben:', 'Termine zeigen Uhrzeit und Bereich. Ohne Internet bleibst du angemeldet und siehst den letzten Stand.']
  ];
  function neuigkeitenZeigen() {
    try { if (localStorage.getItem('jarvis.news') === NEWS_ID) return; } catch (e) { return; }
    blatt('Neu in Jarvis', NEWS.slice(0, 6), () => localStorage.setItem('jarvis.news', NEWS_ID));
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
  async function authRuf(pfad, body) {
    const r = await fetch(C.url + '/auth/v1' + pfad, {
      method: 'POST',
      headers: { apikey: C.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.msg || d.error_description || d.error || ('Fehler ' + r.status)), { status: r.status });
    return d;
  }
  async function gueltigesToken() {
    const s = sitzungLesen();
    if (!s) return null;
    if (s.ablauf - Date.now() > 60000) return s.access;
    // Nur eine Erneuerung zur selben Zeit, der Erneuerungs-Schlüssel gilt nur einmal
    if (!erneuert) erneuert = authRuf('/token?grant_type=refresh_token', { refresh_token: s.refresh }).then((neu) => { sitzungSpeichern(neu); return neu; }).finally(() => { erneuert = null; });
    try {
      return (await erneuert).access_token;
    } catch (e) {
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
    ['jarvis.daten', 'jarvis.besuch', 'jarvis.spaeter', 'jarvis.chat-entwurf'].forEach((k) => localStorage.removeItem(k));
    daten = {}; chatZeilen = []; letzterStand = ''; vollGeladen = false; gezeichnet = false; admin = false;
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
    const t = await gueltigesToken();
    if (!t) { ansichtAnmelden(); throw new Error('Bitte neu anmelden.'); }
    let r;
    try { r = await fetch(C.url + '/rest/v1/' + pfad, {
      method: o.methode || 'GET',
      headers: Object.assign({ apikey: C.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, o.kopf || {}),
      body: o.body ? JSON.stringify(o.body) : undefined
    }); } catch (e) { throw Object.assign(new Error(KEIN_NETZ), { netz: true }); }
    if (r.status === 401) { abmelden(); ansichtAnmelden(); throw new Error('Sitzung abgelaufen.'); }
    if (!r.ok) throw Object.assign(new Error('Serverfehler ' + r.status), { status: r.status });
    if (r.status === 204) return null;
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  }

  let letzterStand = '';
  // Gibt { stand, alt, geaendert, leer } zurück, bei Fehler null
  async function datenLaden() {
    try {
      // Nach dem ersten Laden nur holen, was der Mac seitdem neu geschickt hat
      const zeilen = await api('jarvis_daten?select=key,wert,stand' + (vollGeladen ? '&stand=gt.' + encodeURIComponent(letzterStand) : ''));
      if (!sitzungLesen()) return null;   // inzwischen abgemeldet: nichts mehr auf dem Gerät ablegen
      if (!vollGeladen) daten = {};
      vollGeladen = zeilen.length > 0 || vollGeladen;
      zeilen.forEach((z) => { daten[z.key] = z; });
      const neuster = neusterStand();
      if (zeilen.length) { try { localStorage.setItem('jarvis.daten', JSON.stringify(daten)); } catch (e) { /* Speicher voll: nur ohne Schnellstart */ } }
      const alt = !neuster || (Date.now() - new Date(neuster).getTime()) > 20 * 60 * 1000;
      const geaendert = !!neuster && neuster !== letzterStand;
      letzterStand = neuster;
      const stand = standZeigen();
      meldung('');
      // Neuer Tag: auch ohne neue Daten alles neu rechnen (heute, morgen, Gruß)
      const neuerTag = gezeichnet && gezeichnetTag !== new Date().toDateString();
      if (zeilen.length || !gezeichnet || neuerTag) allesZeichnen(); else zeichneJetzt();
      if (neuerTag) { window.JHub.heuteLaden(); window.JVorne.laden(); }   // sonst landet ein Haken auf den Karten noch beim Vortag
      besuchPruefen();
      ideenNachsenden();
      return { stand: stand, alt: alt, geaendert: geaendert, leer: !neuster };
    } catch (e) {
      if (e.message) meldung(e.message);
      return null;
    }
  }
  const w = (key) => (daten[key] && daten[key].wert) || null;
  let vollGeladen = false, gezeichnet = false;
  function neusterStand() { return Object.values(daten).reduce((n, z) => (z.stand > n ? z.stand : n), ''); }
  // „· vor 5 Min.“, solange der Stand jünger als eine Stunde ist
  function vorText(n) {
    const min = Math.floor((Date.now() - new Date(n).getTime()) / 60000);
    return min >= 1 && min < 60 ? ' · vor ' + min + ' Min.' : '';
  }
  function standZeigen() {
    const n = neusterStand();
    const alt = !n || Date.now() - new Date(n).getTime() > 20 * 60 * 1000;
    const stand = n ? new Date(n).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '';
    const heute = n && new Date(n).toDateString() === new Date().toDateString();
    $('stand').textContent = !n ? 'Noch keine Mac-Daten' : 'Stand ' + (heute ? stand.split(', ')[1] : stand) + vorText(n);
    $('stand').classList.toggle('warnung', !n);
    return stand;
  }
  let gezeichnetTag = '';
  function allesZeichnen() {
    gezeichnet = true;
    gezeichnetTag = new Date().toDateString();
    gruss();
    zeichneFragen(); zeichneHeute(); zeichneTermine(); zeichneZahlen(); zeichneProjekte(); zeichnePlatte(); zeichneBots(); zeichneJetzt();
  }
  // Letzten Stand sofort zeigen, das Netz liefert danach nach
  function schnellstart() {
    try { daten = JSON.parse(localStorage.getItem('jarvis.daten') || '{}') || {}; } catch (e) { daten = {}; }
    if (Object.keys(daten).length) { standZeigen(); allesZeichnen(); }
  }

  /* ---------- Fragen der Claude-Sitzungen (nur Julius): Ja oder Nein, die Antwort geht als Auftrag an den Mac ---------- */
  function zeichneFragen() {
    const weg = lesen(BEANTWORTET, []);
    const roh = w('fragen');
    const offen = admin && Array.isArray(roh) ? roh.filter((f) => f && f.id && f.text && !weg.includes(f.id)) : [];
    $('fragen-box').hidden = !offen.length;
    $('fragen-titel').textContent = 'Fragen an dich (' + offen.length + ')';
    $('fragen-kurz').textContent = offen.length ? offen[0].text : '';
    $('fragen-inhalt').replaceChildren(...offen.map((f) => {
      const knopf = (wort, klasse) => {
        const b = el('button', { type: 'button', class: 'knopf' + klasse, text: wort, 'aria-label': wort + ': ' + f.text });
        b.addEventListener('click', () => frageBeantworten(f, wort));
        return b;
      };
      return el('div', { class: 'frage' }, [
        el('p', { text: f.text }),
        el('div', { class: 'leise klein', text: [f.von, f.zeit].filter(Boolean).join(' · ') }),
        el('div', { class: 'frage-knoepfe' }, [knopf('Ja', ''), knopf('Nein', ' zweit')])
      ]);
    }));
  }
  async function frageBeantworten(f, wort) {
    merken(BEANTWORTET, [...lesen(BEANTWORTET, []), f.id].slice(-100));
    zeichneFragen();
    const zurueck = (text) => { merken(BEANTWORTET, lesen(BEANTWORTET, []).filter((x) => x !== f.id)); zeichneFragen(); toast(text, 'fehler'); };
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
  /* Kopfzeile eines Fachs auf „Heute“: eine Zeile Kurzstand und optional eine Zahl; art = gut | warn | schlecht */
  function kurz(name, text, zahlText, art) {
    $(name + '-kurz').textContent = text;
    $(name + '-kurz').className = art === 'schlecht' || art === 'warn' ? art : '';
    const z = $(name + '-zahl');
    z.hidden = !zahlText;
    z.textContent = zahlText || '';
    z.className = 'fach-zahl ' + (art || '');
  }
  /* Aufgeklappte Fächer bleiben aufgeklappt, auch nach dem Schließen der App */
  document.querySelectorAll('.fach').forEach((d) => {
    let offen = [];
    try { offen = JSON.parse(localStorage.getItem('jarvis.offen') || '[]'); } catch (e) { offen = []; }
    d.open = offen.includes(d.dataset.fach);
    d.addEventListener('toggle', () => {
      try { localStorage.setItem('jarvis.offen', JSON.stringify([...document.querySelectorAll('.fach[open]')].map((x) => x.dataset.fach))); } catch (e) { /* voll: nur nicht gemerkt */ }
    });
  });

  /* Kontingent-Verlauf: die Messpunkte kommen vom Mac ([Zeit in s, Rest 5 Std., Rest Woche]).
     Schläft der Mac, bleibt eine Lücke. */
  function kvLinie(ko) {
    const von = Date.now() - 24 * 3600000;
    const p = (ko.verlauf || []).map((q) => [q[0] * 1000, q[1]]).filter((q) => q[0] >= von && q[1] !== null);
    if (p.length < 3) return el('p', { class: 'leise klein', text: 'Verlauf: erscheint, sobald der Mac ein paar Werte gemessen hat.' });
    const B = 300, H = 64, x = (t) => ((t - von) / (Date.now() - von)) * B, y = (v) => H - (v / 100) * (H - 4) - 2;
    // Beim Zurücksetzen des Fensters springt der Wert nach oben: dort die Linie unterbrechen
    let d = '';
    p.forEach((q, i) => { const v = p[i - 1]; d += (!v || q[1] > v[1] + 8 || q[0] - v[0] > 3600000 ? 'M' : 'L') + x(q[0]).toFixed(1) + ' ' + y(q[1]).toFixed(1) + ' h0.1 '; });
    const svg = '<svg viewBox="0 0 ' + B + ' ' + H + '" class="kv-linie" role="img" aria-label="Verlauf des 5-Stunden-Limits, 24 Stunden"><line x1="0" y1="' + y(15) + '" x2="' + B + '" y2="' + y(15) + '" class="kv-knapp"/><path d="' + d + '"/></svg>';
    const box = el('div', { class: 'kv' });
    box.innerHTML = svg;
    box.append(el('div', { class: 'kv-fuss' }, [el('span', { text: '24 Std. zurück' }), el('span', { text: '5-Std.-Limit, Rest in %' }), el('span', { text: 'jetzt' })]));
    return box;
  }

  function zeichneHeute() {
    const b = w('briefing');
    $('briefing').textContent = typeof b === 'string' ? b : '–';
    kurz('briefing', typeof b === 'string' ? b : 'Noch kein Briefing');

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
        fuell.style.width = rest + '%';
        const eng = !!p && (p.art === 'knapp' || p.art === 'leer');
        stände.push((/woche/i.test(f.label) ? 'Wo. ' : /stunden/i.test(f.label) ? '5 Std. ' : f.label + ' ') + rest + ' %');
        if (eng && !knapp) knapp = p.art === 'leer' ? 'Aufgebraucht' : 'Leer ' + wannText(p.leer).replace('heute ', '').replace(' Uhr', '');
        kk.append(el('div', { class: 'limit' + (p && (p.art === 'knapp' || p.art === 'leer') ? ' knapp' : '') }, [
          el('div', { class: 'limit-kopf' }, [el('span', { text: f.label }), el('b', { text: rest + ' % übrig' })]),
          el('div', { class: 'limit-bar', 'aria-hidden': 'true' }, [fuell]),
          el('div', { class: 'sub', text: prognoseText(p) })
        ]));
      });
      kk.append(kvLinie(ko));
      if (ko.stand) kk.append(el('div', { class: 'leise klein', text: 'Stand ' + new Date(ko.stand * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }));
    } else {
      kk.append(leer('Noch keine Werte. Erscheinen, sobald eine Claude-Code-Sitzung auf dem Mac läuft und der Sync hochlädt.'));
    }
    kurz('kontingent', stände.join(' · ') || 'Noch keine Werte', knapp ? 'knapp' : '', knapp ? 'schlecht' : '');

    const tb = w('tagesbot');
    const tk = $('tagesbot-inhalt');
    const hinweiseOffen = !!(tk.querySelector('details') || {}).open;   // aufgeklappt bleibt aufgeklappt
    tk.replaceChildren();
    if (tb) {
      tk.append(el('p', { class: 'leise klein', text: 'Stand ' + (feld(tb, ['stand']) || '?') }));
      if (tb.zusammenfassung) tk.append(el('p', { text: tb.zusammenfassung }));
      (tb.zahlen || []).forEach((z) => tk.append(zeile([el('div', { text: z.name }), el('div', { class: 'sub', text: z.aenderung || '' })], zahl(z.wert))));
      if ((tb.entscheidungen || []).length) {
        tk.append(el('h2', { text: 'Entscheidungen' }));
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
      const alle = el('button', { class: 'knopf zweit klein-knopf', type: 'button', text: verborgen.length + ' ausgeblendet · alle zeigen' });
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
      il.append(z);
    });
    if ((id.alle || []).length > 6) il.append(alleKnopf('ideen', id.alle.length, zeichneHeute));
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
  /* Zahl am Termine-Reiter: heute plus überfällig; Überfälliges steht dann zuerst */
  function terminZaehler(t) {
    const heute = (t.naechste || []).filter((x) => typeof x !== 'string' && P.terminZeit(x, new Date()).tage === 0).length;
    const n = heute + (t.ueberfaellig || []).length;
    const knopf = document.querySelector('.tabs [data-tab="termine"]');
    let z = knopf.querySelector('.reiter-zahl');
    if (!z) { z = el('span', { class: 'reiter-zahl' }); knopf.append(z); }
    z.hidden = !n;
    symbolZahl(n);
    z.textContent = n > 9 ? '9+' : String(n);
    knopf.setAttribute('aria-label', n ? 'Termine, ' + n + ' heute oder überfällig' : 'Termine');
    const karte = $('termine-ueberfaellig').parentNode;
    karte.hidden = !(t.ueberfaellig || []).length;
    if (!karte.hidden && karte.parentNode.firstElementChild !== karte) karte.parentNode.prepend(karte);
  }
  function naechsterTermin(t) {
    const box = $('naechster-termin');
    const jetzt = new Date(), min = jetzt.getHours() * 60 + jetzt.getMinutes();
    // Heute schon vorbei zählt nicht; Termine ohne Uhrzeit kommen am Tag zuletzt
    const x = (t.naechste || []).filter((n) => typeof n !== 'string').map((n) => { const z = P.terminZeit(n, jetzt); return [n, z.tage, z.min]; })
      .filter(([, tage, um]) => tage !== null && (tage > 0 || (tage === 0 && (um === null || um >= min))))
      .sort((a, b) => a[1] - b[1] || (a[2] ?? 1440) - (b[2] ?? 1440))[0];
    box.hidden = !x;
    if (x) box.replaceChildren(el('span', { class: 'leise klein', text: 'Nächster Termin' }), el('span', { text: feld(x[0], ['titel', 'text', 'name', 'was']) + ' · ' + P.tageText(x[1]) }));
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
      ? tag.map(({ n }) => zeile([el('div', { text: feld(n, ['titel', 'text', 'name', 'was']) }), el('div', { class: 'sub', text: [n.uhrzeit, n.bereich].filter(Boolean).join(' · ') })]))
      : [el('p', { class: 'leise klein', text: kopf + ': frei.' })]));
  }
  function zeichneTermine() {
    const t = w('termine') || {};
    terminZaehler(t);
    naechsterTermin(t);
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
        if (neu && neu !== gruppe) box.append(el('div', { class: 'kleinbuchstaben gruppe', text: neu }));
        gruppe = neu;
        const titel = typeof x === 'string' ? x : feld(x, ['titel', 'text', 'name', 'was']);
        const datum = typeof x === 'string' ? '' : feld(x, ['datum', 'zeit', 'frist', 'stand']);
        const tage = typeof x === 'string' ? null : P.terminZeit(x, new Date()).tage;
        box.append(zeile([el('div', { text: titel }), el('div', { class: 'sub', text: [datumText(datum), x.uhrzeit, x.bereich].filter(Boolean).join(' · ') })],
          tage === null ? null : el('span', { class: 'wann' + (tage === 0 ? ' heute' : tage < 0 ? ' vorbei' : ''), text: (tage === 0 && P.inZeit(P.terminZeit(x, new Date()).min, new Date())) || P.tageText(tage) })));
      });
    }
  }

  // Die anderen YouTube-Kanäle aus dem Kanal-Dashboard (kanaele/data.json)
  async function zeichneKanaele() {
    const box = $('kanal-zahlen');
    let d;
    try { d = await (await fetch('kanaele/data.json', { cache: 'no-cache' })).json(); }
    catch (e) { if (!box.firstChild) box.append(leer('Kanal-Zahlen gerade nicht erreichbar.')); return; }
    box.replaceChildren(...d.kanaele.map((k) => {
      // Wie im Kanal-Dashboard: „geplant“ mit vergangener Uhrzeit ist noch nicht bestätigt und zählt nirgends mit
      const online = k.videos.filter((v) => v.status === 'oeffentlich');
      const geplant = k.videos.filter((v) => v.status === 'geplant' && new Date(v.datum + 'T' + (v.zeit || '23:59') + ':00') > new Date()).length;
      const wert = (titel, x) => el('div', null, [el('div', { class: 'leise klein', text: titel }), el('b', { text: x })]);
      const block = el('div', { class: 'kanal-block' }, [
        el('h3', { text: k.name }),
        el('div', { class: 'kanal-werte' }, [
          wert('Abos', zahl(k.abos || 0)),
          wert('Aufrufe', zahl(k.videos.reduce((s, v) => s + (v.aufrufe || 0), 0))),
          wert('Online', zahl(online.length)),
          wert('Geplant', zahl(geplant)),
          wert('Std. 28 T.', zahl(k.stunden28 || 0))
        ])
      ]);
      block.style.borderLeftColor = k.farbe;
      return block;
    }), el('p', { class: 'leise klein', text: 'Stand ' + new Date(d.stand).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) }),
      el('a', { class: 'knopf zweit klein-knopf kanal-link', href: 'kanaele/', text: 'Kanal-Dashboard öffnen' }),
      el('a', { class: 'knopf zweit klein-knopf kanal-link', href: 'roblox/', text: 'Roblox-Maps öffnen' }));
  }

  function zeichneZahlen() {
    zeichneKanaele();
    const c = w('content') || {};
    const v = c.verlauf || [];
    const summe = v.reduce((s, x) => s + (x.aufrufe || 0), 0);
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
        balken.append(el('div', { class: best ? 'best' : '', style: 'height:' + h + '%', 'data-wert': (x.aufrufe || 0) + ' · ' + (x.datum || '') }));
      });
      const teil = v.slice(-14);
      const schnitt = teil.reduce((s, x) => s + (x.aufrufe || 0), 0) / teil.length;
      const linie = el('span', { class: 'schnitt', 'aria-hidden': 'true' });
      linie.style.bottom = Math.round((schnitt / max) * 100) + '%';
      balken.append(linie);
      bx.append(balken);
      bx.append(el('p', { class: 'leise klein', text: 'Gestrichelt: Schnitt ' + zahl(Math.round(schnitt)) + ' Aufrufe' }));
      const bester = v.slice(-14).reduce((a, x) => ((x.aufrufe || 0) > (a.aufrufe || 0) ? x : a));
      if (bester.aufrufe) bx.append(el('p', { class: 'leise klein', text: 'Stärkstes Video: ' + zahl(bester.aufrufe) + ' Aufrufe' + (bester.datum ? ' (' + bester.datum + ')' : '') }));
      const letztes = v.slice(-14);
      bx.append(el('div', { class: 'balken-beschriftung' }, [el('span', { text: letztes[0].datum || '' }), el('span', { text: letztes[letztes.length - 1].datum || '' })]));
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
    const pl = $('projekte-liste');
    pl.replaceChildren();
    ((allesOffen.projekte && p.alle) || p.zuletzt || []).forEach((x) => pl.append(zeile([el('div', { text: x.name || '' })], el('span', { class: 'sub', text: x.stand || '' }))));
    if (!(p.zuletzt || []).length) pl.append(leer('Keine Projekte.'));
    if ((p.alle || []).length > (p.zuletzt || []).length) pl.append(alleKnopf('projekte', p.alle.length, zeichneProjekte));

    const f = w('fortschritt') || {};
    const fb = $('fortschritt');
    fb.replaceChildren();
    const filter = sessionStorage.getItem('jarvis.filter') || 'alle';
    const chips = el('div', null);
    [['alle', 'Alle'], ['laeuft', 'Läuft'], ['wartet', 'Wartet'], ['fertig', 'Fertig']].forEach(([k, t]) => {
      const b = el('button', { class: 'chip' + (filter === k ? ' aktiv' : ''), type: 'button', text: t });
      b.addEventListener('click', () => { sessionStorage.setItem('jarvis.filter', k); zeichneProjekte(); });
      chips.append(b);
    });
    const alleSchritte = f.schritte || [];
    const fertig = alleSchritte.filter((x) => x.status === 'fertig').length;
    fb.append(el('p', { class: 'leise klein', text: (f.titel || '') + (f.stand ? ' · ' + f.stand : '') }));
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

  /* ---------- Chat ---------- */
  let chatGezeigt = -1, chatKennung = '';
  function chatZeichnen() {
    const v = $('chat-verlauf');
    const nahe = v.scrollHeight - v.scrollTop - v.clientHeight < 80;
    v.replaceChildren();
    if (!chatZeilen.length) {
      const vorschlaege = ['Was ist heute offen?', 'Fasse meine Woche zusammen', 'Was wartet auf mich?'].map((t) => {
        const b = el('button', { type: 'button', class: 'chip', text: t });
        b.addEventListener('click', () => { const f = $('chat-text'); f.value = t; f.focus(); });
        return b;
      });
      v.append(el('div', { class: 'chat-leer' }, [
        el('div', { class: 'ringe', 'aria-hidden': 'true' }, [el('span'), el('span'), el('span')]),
        el('h2', { text: 'Frag Jarvis etwas' }),
        el('p', { class: 'leise', text: 'Die Antwort kommt, sobald dein Mac wach ist und der Sync läuft.' }),
        el('div', { class: 'chat-vorschlaege' }, vorschlaege)
      ]));
    }
    chatZeilen.forEach((z) => {
      let klasse = 'blase ' + z.rolle;
      if (z.rolle === 'user' && !z.erledigt) klasse += ' wartet';
      if (z.rolle === 'assistant' && z.fehler) klasse += ' fehler';
      if (chatGezeigt >= 0 && z.id > chatGezeigt) klasse += ' neu';
      const blase = el('div', { class: klasse, text: z.text });
      langDruck(blase, async () => {
        try { await navigator.clipboard.writeText(z.text); toast('Nachricht kopiert.', 'ok'); }
        catch (err) { toast('Kopieren hat nicht geklappt.', 'warn'); }
      });
      v.append(blase);
    });
    const letzte = chatZeilen[chatZeilen.length - 1];
    if (letzte && letzte.rolle === 'user' && !letzte.erledigt) v.append(el('div', { class: 'tippt', 'aria-label': 'Jarvis antwortet gleich' }, [el('i'), el('i'), el('i')]));
    chatGezeigt = letzte ? letzte.id : 0;
    if (nahe) v.scrollTop = v.scrollHeight;
  }
  async function chatLaden() {
    try {
      const zeilen = await api('jarvis_chat?select=id,rolle,text,erledigt,fehler&order=id.desc&limit=60');
      const kennung = JSON.stringify(zeilen);
      if (kennung === chatKennung && chatZeilen.length) return;
      chatKennung = kennung;
      chatZeilen = zeilen.reverse();
      chatLetzteId = chatZeilen.length ? chatZeilen[chatZeilen.length - 1].id : 0;
      chatZeichnen();
    } catch (e) { if (e.message) meldung(e.message); }
  }
  let sendet = false;
  async function chatSenden(text) {
    if (sendet) return;
    sendet = true;
    $('chat-form').querySelector('button').disabled = true;
    try {
      await api('jarvis_chat', { methode: 'POST', kopf: { Prefer: 'return=minimal' }, body: { rolle: 'user', text: text } });
      await chatLaden();
      toast('Gesendet. Die Antwort kommt, sobald der Mac wach ist.', 'ok');
    } finally {
      sendet = false;
      $('chat-form').querySelector('button').disabled = false;
    }
  }

  /* ---------- Ablauf ---------- */
  function gruss() {
    const h = new Date().getHours();
    document.body.dataset.zeit = h < 5 ? 'nacht' : h < 11 ? 'morgen' : h < 17 ? 'tag' : h < 22 ? 'abend' : 'nacht';
    const wort = h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Guten Tag' : h < 22 ? 'Guten Abend' : 'Gute Nacht';
    let offen = 0;
    // Ab 20 Uhr: wie viel vom Tag noch offen ist, ohne Druck
    if (h >= 20) { try { offen = punkteOffen().length; } catch (e) { offen = 0; } }
    const g = $('gruss');
    g.replaceChildren(el('span', { class: 'gruss-wort', text: wort }), el('span', { class: 'gruss-datum', text: new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) }), ...(offen ? [el('span', { class: 'gruss-offen', text: offen === 1 ? 'Noch 1 offen' : `Noch ${offen} offen` })] : []));
  }
  const reiterStelle = {};   // wo man in jedem Reiter war
  function tab(name) {
    if (name === 'chat') name = 'heute';   // Chat ist ausgeschaltet
    const vorher = sessionStorage.getItem('jarvis.tab');
    const sichtbar = document.querySelector('[data-ansicht="' + name + '"]');
    const derselbe = vorher === name && sichtbar && !sichtbar.hidden && !!document.querySelector('.tabs button.aktiv[data-tab="' + name + '"]');
    if (derselbe) { window.scrollTo(0, 0); return; }   // zweiter Tipp: nach oben
    if (vorher) reiterStelle[vorher] = window.scrollY;
    if (name === 'heute') gruss();
    document.querySelectorAll('[data-ansicht]').forEach((s) => {
      s.hidden = s.dataset.ansicht !== name;
      if (!s.hidden) {
        s.classList.remove('auftritt');
        [...s.children].forEach((k, i) => k.style.setProperty('--i', i));
        void s.offsetWidth; s.classList.add('auftritt');
      }
    });
    document.querySelectorAll('.tabs button').forEach((b) => {
      b.classList.toggle('aktiv', b.dataset.tab === name);
      if (b.dataset.tab === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    sessionStorage.setItem('jarvis.tab', name);
    if (name === 'chat') { chatLaden(); timerChatStart(); } else { timerChatStop(); }
    window.scrollTo(0, reiterStelle[name] || 0);
  }
  function timerChatStart() { timerChatStop(); timerChat = setInterval(() => { if (!document.hidden) chatLaden(); }, 5000); }
  function timerChatStop() { if (timerChat) clearInterval(timerChat); timerChat = null; }
  function timerDatenStart() { if (timerDaten) clearInterval(timerDaten); timerDaten = setInterval(() => { if (!document.hidden) datenLaden(); }, 60000); }

  function ansichtAnmelden() {
    timerChatStop();
    // Offene Blätter dürfen nicht über der Anmeldung liegen bleiben
    ['blatt-hg', 'plus-hg', 'detail-hg', 'karten-hg', 'aktual-wahl'].forEach((id) => { $(id).hidden = true; });
    document.body.classList.remove('blatt-offen', 'karten-offen');
    sprechenStop();
    $('app').hidden = true;
    $('login').hidden = false;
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
    tab(ich.admin ? sessionStorage.getItem('jarvis.tab') || 'heute' : 'start');
    ich = await window.JHub.abgleichen();
    if (!ich) return;    // inzwischen abgemeldet
    if (!ich.admin) { aussperren(); return; }
    // Nach einem Neuladen auf den Einstellungen: Listen auch wirklich füllen
    if (sessionStorage.getItem('jarvis.tab') === 'einstellungen') window.JHub.einstellungen();
    if (admin) setTimeout(neuigkeitenZeigen, 600);
  }
  // Mac-Bereiche, Suche und Aktualisieren nur für Julius
  function rolle(istAdmin) {
    admin = istAdmin;
    if (admin) window.JVorne.laden();
    document.querySelector('.tabs').hidden = !admin;
    document.querySelector('.kopf-knoepfe').hidden = !admin;
    if (admin) { schnellstart(); datenLaden(); timerDatenStart(); frischAnfordern(); return; }
    if (timerDaten) clearInterval(timerDaten);
    timerChatStop();
    meldung('');
    $('stand').textContent = 'Deine Apps';
    $('stand').classList.remove('warnung');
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
        : err instanceof TypeError ? 'Keine Verbindung. Bitte noch einmal versuchen.' : err.message;
      if (ring) await ring.fehler();
    } finally { absenden.disabled = false; }
  });

  function abmeldenFragen() { if (!confirm('Von Jarvis abmelden?')) return; abmelden(); ansichtAnmelden(); toast('Abgemeldet.', 'info'); }
  $('hub-abmelden').addEventListener('click', abmeldenFragen);
  $('einstellungen-knopf').addEventListener('click', () => { tab('einstellungen'); window.JHub.einstellungen(); });
  $('konten-knopf').addEventListener('click', () => { tab('einstellungen'); window.JHub.einstellungen(); $('konten-karte').open = true; $('konten-karte').scrollIntoView(); });
  $('einstellungen-zu').addEventListener('click', () => tab('start'));
  window.JHub.init({ api, konto, el, toast, blatt });

  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab)));
  /* Aufträge an den Mac: Stand wird abgefragt, bis der Mac fertig meldet */
  async function auftragSenden(art, payload) {
    const z = await api('jarvis_auftraege', { methode: 'POST', kopf: { Prefer: 'return=representation' }, body: { art: art, payload: payload || {} } });
    if (!z || !z[0]) throw new Error('Auftrag nicht angekommen.');
    return z[0].id;
  }
  async function auftragAbwarten(id, maxSek, beiStand) {
    const ende = Date.now() + maxSek * 1000;
    while (Date.now() < ende) {
      await new Promise((r) => setTimeout(r, 3000));
      let z;
      try { z = await api('jarvis_auftraege?id=eq.' + id + '&select=status,ergebnis'); }
      catch (e) { if (e.netz) continue; throw e; }   // kurzer Netzausfall (z. B. Handy gesperrt): weiter warten
      if (!z[0]) continue;
      if (beiStand && z[0].ergebnis && z[0].ergebnis.schritte) beiStand(z[0].ergebnis);
      if (z[0].status === 'fertig' || z[0].status === 'fehler') return z[0];
    }
    return null;
  }

  // Der Mac schickt Daten nur auf Anfrage: beim Öffnen der App höchstens alle 5 Minuten darum bitten
  let angefragt = 0;
  async function frischAnfordern() {
    if (Date.now() - angefragt < 5 * 60 * 1000 || $('neu-laden').disabled) return;
    angefragt = Date.now();
    try {
      const id = await auftragSenden('aktualisieren', { umfang: 'bots' });
      const e = await auftragAbwarten(id, 90);
      if (e && e.status === 'fertig') await datenLaden();
    } catch (err) { angefragt = 0; }   // kein Netz: beim nächsten Öffnen neu versuchen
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
        el('h3', { text: 'Aktualisieren' + (p !== null ? ' · ca. ' + p + ' %' : '') }),
        kleinKnopf]),
      el('div', { class: 'bot-bar', 'aria-label': 'Fortschritt ' + (p ?? 0) + ' Prozent' }, [fuellung]),
      el('p', { class: 'leise klein', id: 'aktual-zeit', text: zeitText(sek) }),
      ...schritte.map((s) => el('div', { class: 'schritt ' + s.status }, [
        el('span', { class: 'zeichen', text: SCHRITT_ZEICHEN[s.status] || '○', 'aria-hidden': 'true' }),
        el('span', { text: s.text + ' · ' + (SCHRITT_WORT[s.status] || s.status) }),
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
    $('aktual-mini').textContent = miniKopf + (rest > 0 ? ' · noch ' + (rest >= 60 ? Math.ceil(rest / 60) + ' Min' : rest + ' s') : ' …');
  }
  function klappen(zu) {
    klein = zu;
    if (window.Feinschliff) Feinschliff.leuchten(!zu && $('neu-laden').disabled);   // minimiert: Rand bleibt ruhig
    $('aktual-stand').hidden = zu;
    $('aktual-mini').hidden = !zu;
  }
  $('aktual-mini').addEventListener('click', () => klappen(false));
  /* „Bisher 1 Min 05 s · noch ca. 3 Min 10 s“, die Restzeit zählt jede Sekunde herunter */
  function zeitText(sek) {
    bisherSek = sek;
    const fmt = (s) => (s >= 60 ? Math.floor(s / 60) + ' Min ' + String(s % 60).padStart(2, '0') + ' s' : s + ' s');
    const teile = [];
    if (sek !== null) teile.push('Bisher ' + fmt(sek));
    if (restAnker) {
      const rest = restAnker.rest - Math.round((Date.now() - restAnker.zeit) / 1000);
      teile.push(rest > 0 ? 'noch ca. ' + fmt(rest) : 'dauert etwas länger als sonst');
    }
    return teile.join(' · ');
  }
  function verbergeAktualisieren() {
    const box = $('aktual-stand');
    if (box) box.hidden = true;
    $('aktual-mini').hidden = true;
    klein = false;
    restAnker = null;
    if (restTimer) { clearInterval(restTimer); restTimer = null; }
  }

  /* Aktualisieren fragt zuerst: nur die Bots (was gerade läuft) oder alles */
  function wahlZeigen(an) { $('aktual-wahl').hidden = !an; }
  $('neu-laden').addEventListener('click', () => wahlZeigen(true));
  $('aktual-abbruch').addEventListener('click', () => wahlZeigen(false));
  $('aktual-nur-bots').addEventListener('click', () => { wahlZeigen(false); aktualisieren('bots'); });
  $('aktual-alles').addEventListener('click', () => { wahlZeigen(false); aktualisieren('alles'); });

  async function aktualisieren(umfang) {
    const k = $('neu-laden');
    k.classList.add('busy'); k.disabled = true;
    klein = false;
    if (window.Feinschliff) Feinschliff.leuchten(true);   // Rand glüht, solange der Mac arbeitet
    let r = null, ergebnis = null, grund = '';
    try {
      // Erst den Mac bitten, frisch zu holen. Klappt das nicht, nur neu laden.
      try {
        const id = await auftragSenden('aktualisieren', { umfang: umfang });
        toast(umfang === 'youtube' ? 'Der Mac holt die YouTube-Zahlen …' : umfang === 'bots' ? 'Der Mac liest nur die Bots ein …' : 'Der Mac holt alle Daten. Das dauert ein paar Minuten …', 'info');
        ergebnis = await auftragAbwarten(id, 300, zeigeAktualisieren);
      } catch (e) { grund = e.message; }
      r = await datenLaden();
      if (!$('app').hidden && sessionStorage.getItem('jarvis.tab') === 'chat') await chatLaden();
    } finally { if (window.Feinschliff) Feinschliff.leuchten(false); k.classList.remove('busy'); k.disabled = false; if (klein) verbergeAktualisieren(); }
    if (ergebnis) setTimeout(verbergeAktualisieren, 6000);   // auch bei „fehler“, sonst zählt die Anzeige weiter
    if (!ergebnis) verbergeAktualisieren();   // keine Antwort: keine Anzeige, die endlos weiterzählt
    if (!r) return toast('Aktualisieren hat nicht geklappt.', 'fehler');
    if (ergebnis && ergebnis.status === 'fertig') return toast('Fertig · Mac-Stand ' + ((ergebnis.ergebnis || {}).stand || r.stand), 'ok');
    if (ergebnis && ergebnis.status === 'fehler') return toast('Der Mac konnte nicht aktualisieren. Daten sind vom letzten Stand.', 'fehler');
    if (!ergebnis && !grund) return toast('Der Mac antwortet noch nicht. Daten vom letzten Stand (' + r.stand + ').', 'warn');
    if (grund) return toast(grund + ' Daten wurden nur neu geladen.', 'warn');
    if (r.leer) return toast('Der Mac hat noch keine Daten gesendet.', 'warn');
    if (r.alt) return toast('Keine frischen Daten. Letzter Stand: ' + r.stand + '. Mac schläft oder Sync läuft nicht.', 'warn');
    toast((r.geaendert ? 'Neue Daten geladen' : 'Schon aktuell') + ' · Stand ' + r.stand, 'ok');
  }

  const ordnerGewaehlt = new Set();   // Häkchen überleben das Nachladen
  /* Festplatte: leere Ordner mit Häkchen auswählen, Mac verschiebt sie in den Prüfordner */
  function zeichnePlatte() {
    const p = w('platte');
    const k = $('platte-karte');
    k.replaceChildren(el('h2', { text: 'Festplatte' }));
    if (!p) { k.append(leer('Noch keine Platten-Daten vom Mac.')); return; }
    k.append(el('p', { class: 'leise klein', text: 'Stand ' + (p.stand || '?') + ' · ' + zahl(p.frei_gb) + ' GB frei von ' + zahl(p.gesamt_gb) + ' GB' }));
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
        toast(v + ' verschoben' + (u ? ' · ' + u + ' übersprungen' : ''), u ? 'warn' : 'ok');
        datenLaden();
      } catch (err) { toast(err.message || 'Verschieben hat nicht geklappt.', 'fehler'); }
      finally { los.classList.remove('busy'); los.disabled = false; }
    });
    k.append(los);
  }

  /* Bots: letzter Stand vom Mac, Knopf schickt Auftrag „bots“ (Mac schreibt auch die Telegram-Nachricht) */
  /* Bots: oben ein Live-Bereich (nur wenn etwas arbeitet), darunter die komplette Liste */
  const BOT_TAG = { arbeitet: 'arbeitet', wartet: 'wartet', bereit: 'bereit', ruht: 'ruht', fehler: 'Fehler' };
  const BOT_KOPF = {
    arbeitet: '<line class="bot-antenne" x1="40" y1="12" x2="40" y2="4" stroke="#7af0a8" stroke-width="3"/><circle cx="40" cy="3" r="3" fill="#7af0a8"/><rect x="14" y="14" width="52" height="44" rx="12" fill="#2a3557" stroke="#7af0a8" stroke-width="2"/><circle class="bot-auge" cx="30" cy="34" r="5" fill="#7af0a8"/><circle class="bot-auge" cx="50" cy="34" r="5" fill="#7af0a8"/><rect x="30" y="46" width="20" height="4" rx="2" fill="#4cd4ff"/><rect x="22" y="62" width="36" height="12" rx="6" fill="#2a3557"/>',
    wartet: '<rect x="14" y="14" width="52" height="44" rx="12" fill="#2a3557" stroke="#ffcf6b" stroke-width="2"/><circle cx="40" cy="36" r="14" fill="#1b2540" stroke="#ffcf6b" stroke-width="2"/><line x1="40" y1="36" x2="40" y2="28" stroke="#ffcf6b" stroke-width="2"/><line x1="40" y1="36" x2="46" y2="36" stroke="#ffcf6b" stroke-width="2"/><rect x="22" y="62" width="36" height="12" rx="6" fill="#2a3557"/>',
    bereit: '<rect x="14" y="14" width="52" height="44" rx="12" fill="#2a3557" stroke="#6f7aa8" stroke-width="2"/><circle cx="30" cy="34" r="4" fill="#6f7aa8"/><circle cx="50" cy="34" r="4" fill="#6f7aa8"/><rect x="22" y="62" width="36" height="12" rx="6" fill="#2a3557"/>',
    ruht: '<rect x="14" y="14" width="52" height="44" rx="12" fill="#2a3557" stroke="#6f7aa8" stroke-width="2"/><path d="M28 34 q5 4 10 0 M42 34 q5 4 10 0" stroke="#6f7aa8" stroke-width="2.5" fill="none"/><rect x="22" y="62" width="36" height="12" rx="6" fill="#2a3557"/><text class="bot-schlaf" x="58" y="16" fill="#b8c1e6" font-size="12">z</text>',
    fehler: '<rect x="14" y="14" width="52" height="44" rx="12" fill="#2a3557" stroke="#ff7a7a" stroke-width="2"/><path d="M26 30 l8 8 M34 30 l-8 8 M46 30 l8 8 M54 30 l-8 8" stroke="#ff7a7a" stroke-width="2.5"/><rect x="22" y="62" width="36" height="12" rx="6" fill="#2a3557"/>',
  };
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
    return 'Läuft seit ' + minText(laeuft + v) + (rest == null ? ' · Schätzung folgt, sobald ein Clip fertig ist' : ' · noch ca. ' + minText(rest - v));
  }
  setInterval(() => document.querySelectorAll('.bot-zeit').forEach((z) => {
    z.textContent = zeitBot(Number(z.dataset.laeuft), z.dataset.rest === '' ? null : Number(z.dataset.rest));
  }), 30000);

  function botKarte(x) {
    const st = BOT_KOPF[x.status] ? x.status : 'ruht';
    const kopf = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    kopf.setAttribute('viewBox', '0 0 80 80');
    kopf.setAttribute('class', 'bot-kopf');
    kopf.setAttribute('aria-hidden', 'true');
    kopf.innerHTML = BOT_KOPF[st];
    const k = el('div', { class: 'bot ' + st }, [el('span', { class: 'bot-tag', text: BOT_TAG[st] }), kopf, el('h3', { text: x.name || 'Bot' }), el('div', { class: 'bot-text', text: x.zeile || '' })]);
    if (typeof x.fortschritt === 'number') {
      const fuellung = el('i', null);
      fuellung.style.width = Math.max(0, Math.min(100, x.fortschritt)) + '%';
      k.append(el('div', { class: 'bot-bar', 'aria-label': 'Fortschritt ' + x.fortschritt + ' Prozent' }, [fuellung]));
    } else if (st === 'arbeitet') {
      k.append(el('div', { class: 'bot-dots', 'aria-hidden': 'true' }, [el('span', null), el('span', null), el('span', null)]));
    }
    if (typeof x.laeuft_s === 'number' && st === 'arbeitet') {
      const rest = typeof x.rest_s === 'number' ? x.rest_s : null;
      const zeit = el('div', { class: 'bot-text bot-zeit', text: zeitBot(x.laeuft_s, rest) });
      zeit.dataset.laeuft = x.laeuft_s;
      zeit.dataset.rest = rest == null ? '' : rest;
      k.append(zeit);
    }
    k.append(el('div', { class: 'bot-stand', text: 'Stand ' + (x.stand || '?') }));
    return k;
  }
  function zeichneBots() {
    botsGeladenUm = Date.parse((daten.bots || {}).stand) || Date.now();   // Laufzeiten gelten für den Moment, in dem der Mac gemessen hat
    const b = w('bots');
    const liste = b && Array.isArray(b.bots) ? b.bots : null;
    const hatSitzungen = !!(b && Array.isArray(b.sitzungen));
    const offen = sitzungenOffen();
    const laufend = (liste || []).filter((x) => x.status === 'arbeitet');
    $('bots-karte').closest('.faecher').querySelector('[data-fach="bots"]').hidden = !laufend.length;
    $('bots-live').replaceChildren(...laufend.map(botKarte));
    kurz('bots', laufend.map((x) => x.name || 'Bot').join(', '), laufend.length ? String(laufend.length) : '', 'gut');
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
    liste.forEach((x) => voll.append(botKarte(x)));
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
    if (!hatSitzungen) { k.append(leer('Die Sitzungsliste kommt mit dem nächsten Mac-Lauf (Sync neu starten, dann „Bots-Stand aktualisieren“).')); return; }
    const liste = sitzungenListe();
    if (!liste.length) { kurz('sitzungen', 'Keine offenen Sitzungen'); k.append(leer('Keine offenen Sitzungen.')); return; }
    const warten = liste.filter((x) => x.status === 'wartet').length;
    const arbeiten = liste.filter((x) => x.status === 'arbeitet').length;
    kurz('sitzungen', liste.length + ' offen' + (arbeiten ? ' · ' + arbeiten + ' arbeiten' : ''), warten ? warten + (warten === 1 ? ' wartet' : ' warten') : '', 'warn');
    const alle = el('button', { class: 'knopf', type: 'button', id: 'alle-lesen', text: 'Alle durchlesen (' + liste.length + ')' });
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
      teilen('Meine Woche', ['Meine Woche', summe + ' Sitzungen abgehakt' + (runden ? ', ' + runden + ' Fokus-Runden' : '') + (serie > 1 ? ' (' + serie + ' Tage in Folge)' : ''), aufrufe ? 'YouTube: ' + zahl(aufrufe) + ' Aufrufe (letzte 7 Videos)' : '', f ? 'Claude-Wochenlimit: ' + Math.max(0, 100 - f.verbraucht) + ' % übrig' : '', ((w('ideen') || {}).anzahl) ? ((w('ideen') || {}).anzahl) + ' Ideen gesammelt' : '', termine ? termine + ' Termine heute' : ''].filter(Boolean).join('\n'));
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
      inhalt.append(el('h2', { text: 'Fertig in den letzten 24 Std.' }));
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
  let wachSperre = null, wachWunsch = false;
  async function wachBleiben(an) {
    wachWunsch = an;
    try {
      if (an && !wachSperre && navigator.wakeLock) {
        const s = await navigator.wakeLock.request('screen');
        if (!wachWunsch || wachSperre) return void s.release();
        wachSperre = s;
        s.addEventListener('release', () => { if (wachSperre === s) wachSperre = null; });
      } else if (!an && wachSperre) { const s = wachSperre; wachSperre = null; await s.release(); }
    } catch (e) { /* nicht möglich: Bildschirm geht wie gewohnt aus */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wachWunsch) wachBleiben(true); });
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
      el('div', { class: 'antwort', text: s.antwort || 'Noch keine Antwort von Claude.' }),
      gekuerzt ? el('p', { class: 'leise klein', text: 'Gekürzt: die ersten ' + s.antwort.length + ' von ' + s.antwort_laenge + ' Zeichen. Den Rest findest du in der Desktop-App.' }) : null
    ];
  }
  let detailSitzung = null, detailHerkunft = null;
  function detailZeigen(s) {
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
  $('bots-pruefen').addEventListener('click', async () => {
    const k = $('bots-pruefen');
    k.classList.add('busy'); k.disabled = true;
    try {
      const id = await auftragSenden('bots');
      toast('Der Mac prüft die Bots. Die Telegram-Nachricht kommt danach.', 'info');
      const e = await auftragAbwarten(id, 120);
      if (!e) return toast('Der Mac antwortet noch nicht. Bitte später nachsehen.', 'warn');
      if (e.status === 'fehler') return toast('Bots-Stand hat nicht geklappt.', 'fehler');
      const erg = e.ergebnis || {};
      await datenLaden();
      toast('Bots-Stand ' + (erg.stand || '') + ' · Telegram ' + (erg.telegram || '?'), erg.telegram === 'gesendet' ? 'ok' : 'warn');
    } catch (err) { toast(err.message || 'Bots-Stand hat nicht geklappt.', 'fehler'); }
    finally { k.classList.remove('busy'); k.disabled = false; }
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
  $('abmelden').addEventListener('click', abmeldenFragen);
  $('teilen').addEventListener('click', () => { const t = $('briefing').textContent; teilen('Briefing', t === '–' ? '' : t); });
  $('detail-teilen').addEventListener('click', () => detailSitzung && teilen(detailSitzung.titel || 'Sitzung', (detailSitzung.titel || '') + '\n\n' + (detailSitzung.antwort || '')));
  $('vorlesen').addEventListener('click', () => {
    const t = $('briefing').textContent;
    if (!t || t === '–') return toast('Noch kein Briefing zum Vorlesen.', 'warn');
    sprich(t);
  });

  const text = $('chat-text');
  // Angefangene Nachricht bleibt erhalten, auch wenn die App neu lädt (Update) oder das Senden scheitert
  function chatHoehe() { text.style.height = 'auto'; text.style.height = Math.min(text.scrollHeight, 140) + 'px'; }
  text.value = lesen('jarvis.chat-entwurf', '');
  text.addEventListener('input', () => { chatHoehe(); merken('jarvis.chat-entwurf', text.value); });
  text.addEventListener('focus', chatHoehe);
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $('chat-form').requestSubmit();
    }
  });
  $('chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = text.value.trim();
    if (!t || sendet) return;
    text.value = ''; text.style.height = 'auto';
    try { await chatSenden(t); merken('jarvis.chat-entwurf', text.value); }
    catch (err) {
      text.value = text.value ? t + '\n' + text.value : t;
      chatHoehe(); merken('jarvis.chat-entwurf', text.value);
      toast('Nicht gesendet, dein Text steht noch da. ' + (err.message || ''), 'fehler');
    }
  });

  function zurueckImBild() { window.JHub.heuteLaden(); if (admin) { window.JVorne.laden(); datenLaden(); frischAnfordern(); } }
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
    return (d.toDateString() === new Date().toDateString() ? 'heute' : d.toLocaleDateString('de-DE', { weekday: 'long' })) + ' um ' + uhr + ' Uhr';
  }
  function prognoseText(p) {
    if (!p) return '';
    if (p.art === 'neu') return 'Wurde inzwischen zurückgesetzt';
    const reset = 'Reset ' + wannText(p.reset);
    if (p.art === 'leer') return 'Aufgebraucht · ' + reset;
    if (p.art === 'knapp') return 'Bei diesem Tempo leer ' + wannText(p.leer) + ' · ' + reset;
    return (p.art === 'reicht' ? 'Reicht bei diesem Tempo · ' : '') + reset;
  }

  // Blatt mit freiem Inhalt; der Fokus kehrt beim Schließen zum auslösenden Knopf zurück
  let plusHerkunft = null, plusAuf = null;
  function plusZeigen(titel, kinder, nachZu) {
    if ($('plus-hg').hidden) plusHerkunft = document.activeElement;
    plusAuf = nachZu || null;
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
    const reiter = document.querySelector('[data-ansicht="' + x.ziel + '"]');
    if (x.art === 'Projekte') { allesOffen.projekte = true; zeichneProjekte(); }
    if (x.art === 'Ideen') { allesOffen.ideen = true; zeichneHeute(); }
    tab(reiter ? x.ziel : 'heute');
    const eintrag = x.titel && [...(reiter || $(x.ziel) || document).querySelectorAll('.zeile > div:first-child > div:first-child')].find((z) => z.textContent === x.titel);
    const k = eintrag ? eintrag.closest('.zeile') : reiter ? null : $(x.ziel);
    if (!k) return;
    const fachDazu = k.closest('.fach');
    if (fachDazu) fachDazu.open = true;
    k.scrollIntoView({ block: eintrag ? 'center' : 'start' });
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
  function zeichneJetzt() {
    zeichneRinge();
    const alle = punkteOffen();
    const x = alle.find((p) => p.rang >= 45);
    const box = $('jetzt-inhalt');
    if (!x) {
      box.replaceChildren(el('div', { class: 'kleinbuchstaben', text: 'Jetzt zählt' }), el('h2', { class: 'jetzt-titel', text: Object.keys(daten).length ? 'Nichts Dringendes' : 'Noch keine Daten' }),
        el('p', { class: 'sub', text: Object.keys(daten).length ? 'Alles Wichtige ist erledigt oder verschoben.' : 'Der Mac hat noch nichts gesendet.' }));
      return;
    }
    const los = el('button', { class: 'link', type: 'button', text: x.sitzung ? 'Lesen' : 'Ansehen' });
    los.addEventListener('click', () => springen(x));
    const sp = el('button', { class: 'link ruhig', type: 'button', text: 'Später' });
    sp.addEventListener('click', () => {
      const ids = [...spaeterLesen(), x.id];
      merken('jarvis.spaeter', { tag: P.datum(new Date()), ids });
      zeichneJetzt();
      toast('Bis morgen ausgeblendet.', 'info', { text: 'Rückgängig', tun: () => { merken('jarvis.spaeter', { tag: P.datum(new Date()), ids: spaeterLesen().filter((i) => i !== x.id) }); zeichneJetzt(); } });
    });
    box.replaceChildren(el('div', { class: 'kleinbuchstaben', text: 'Jetzt zählt · ' + x.art }), el('h2', { class: 'jetzt-titel', text: x.titel }), el('p', { class: 'sub', text: x.sub + (P.inZeit(x.uhr, new Date()) ? ' · ' + P.inZeit(x.uhr, new Date()) : '') }), el('div', { class: 'link-reihe' }, [los, sp]));
  }

  /* Ringe: außen der Tag (Punkte = Termine heute), Mitte 5-Stunden-Limit, innen Wochenlimit */
  function limitRest(teil) {
    const ko = w('kontingent');
    const f = ko && (ko.fenster || []).find((x) => teil.test(x.label));
    if (!f) return null;
    const p = P.prognose(f, ko.stand, new Date());
    return p && p.art === 'neu' ? 100 : Math.max(0, 100 - f.verbraucht);
  }
  function termineHeute() {
    const j = new Date();
    return (((w('termine') || {}).naechste) || []).map((x) => ({ x, z: P.terminZeit(x, j) })).filter((t) => t.z.tage === 0);
  }
  function zeichneRinge() {
    const j = new Date(), tag = (j.getHours() * 60 + j.getMinutes()) / 1440;
    const bogen = (r, anteil, klasse) => {
      const u = 2 * Math.PI * r;
      return '<circle class="spur" cx="50" cy="50" r="' + r + '"/>' + (anteil > 0 ? '<circle class="' + klasse + '" cx="50" cy="50" r="' + r + '" stroke-dasharray="' + (u * anteil).toFixed(1) + ' ' + u.toFixed(1) + '"/>' : '');
    };
    const punkte = termineHeute().filter((t) => t.z.min !== null).map((t) => {
      const a = (t.z.min / 1440) * 2 * Math.PI;
      return '<circle class="termin" cx="' + (50 + 44 * Math.cos(a)).toFixed(1) + '" cy="' + (50 + 44 * Math.sin(a)).toFixed(1) + '" r="4.5"/>';
    }).join('');
    const f = limitRest(/stunden/i), wo = limitRest(/woche/i);
    $('reaktor').innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-90 50 50)">' + bogen(44, tag, 'r-tag') + bogen(33, (f ?? 0) / 100, 'r-fuenf' + (f !== null && f < 15 ? ' knapp' : '')) + bogen(22, (wo ?? 0) / 100, 'r-woche' + (wo !== null && wo < 15 ? ' knapp' : '')) + punkte + '</g><circle class="kern" cx="50" cy="50" r="7"/></svg>';
  }
  $('reaktor').addEventListener('click', () => {
    const f = limitRest(/stunden/i), wo = limitRest(/woche/i), t = termineHeute();
    const reihe = (klasse, kopf, sub) => el('div', { class: 'ring-zeile' }, [el('span', { class: 'ring-probe ' + klasse }), el('div', null, [el('b', { text: kopf }), el('div', { class: 'sub', text: sub })])]);
    plusZeigen('Deine Ringe', [
      reihe('r-tag', 'Außen: dein Tag', t.length ? t.map(({ x }) => (x.uhrzeit ? x.uhrzeit + ' ' : '') + x.text).join(' · ') : 'Mitternacht ist oben. Heute keine Termine.'),
      reihe('r-fuenf', 'Mitte: 5-Stunden-Limit', f === null ? 'Noch keine Werte' : f + ' % übrig'),
      reihe('r-woche', 'Innen: Wochenlimit', wo === null ? 'Noch keine Werte' : wo + ' % übrig')
    ]);
    $('plus-zu').focus();
  });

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
      const b = el('button', { class: 'vorschlag', type: 'button' }, [el('span', { class: 'kleinbuchstaben', text: x.art + ' · ca. ' + x.min + ' Min.' }), el('b', { text: x.titel }), el('span', { class: 'sub', text: x.sub })]);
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
    zu.addEventListener('click', () => { besuchBasis = null; k.hidden = true; });
    const zeilen = neu.map((x) => {
      const b = el('button', { class: 'besuch-zeile', type: 'button' }, [el('span', { text: x.text }), el('span', { class: 'pfeil', 'aria-hidden': 'true', text: '›' })]);
      b.addEventListener('click', () => springen(x));
      return b;
    });
    // Nur die ersten drei zeigen, damit die Überblick-Zeilen nicht aus dem Bild rutschen
    const rest = zeilen.splice(3);
    if (rest.length) {
      const mehr = el('button', { class: 'besuch-zeile besuch-mehr', type: 'button', text: rest.length === 1 ? '1 weitere Änderung' : rest.length + ' weitere Änderungen' });
      mehr.addEventListener('click', () => mehr.replaceWith(...rest));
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

  /* Fokus-Timer: 25 Minuten, überlebt ein Neuladen, Zeit steht auch im Tab-Titel */
  const FOKUS_ENDE = 'jarvis.fokusEnde', TITEL0 = document.title;
  let fokusTakt = 0;
  function fokusTick() {
    const ende = Number(localStorage.getItem(FOKUS_ENDE) || 0), rest = ende - Date.now();
    const t = $('fokus-text'), k = $('fokus-knopf');
    if (!ende) { clearInterval(fokusTakt); fokusTakt = 0; t.textContent = 'Fokus 25 Min'; k.classList.remove('laeuft'); document.title = TITEL0; return; }
    if (rest <= 0) {
      localStorage.removeItem(FOKUS_ENDE); fokusTick();
      try { const o = JSON.parse(localStorage.getItem('jarvis.fokusRunden') || '{}'), k = tagKey(new Date(ende)); o[k] = (o[k] || 0) + 1; Object.keys(o).sort().slice(0, -45).forEach((x) => delete o[x]); localStorage.setItem('jarvis.fokusRunden', JSON.stringify(o)); zeichneWocheBilanz(); } catch (e) { /* ohne Zähler */ }
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      toast('Fokus-Runde geschafft. Kurz aufstehen und trinken.', 'ok');
      return;
    }
    const m = Math.floor(rest / 60000), s = Math.floor((rest % 60000) / 1000);
    t.textContent = 'Fokus ' + m + ':' + String(s).padStart(2, '0') + ' · Stopp';
    k.classList.add('laeuft'); document.title = m + ':' + String(s).padStart(2, '0') + ' Fokus';
    if (!fokusTakt) fokusTakt = setInterval(fokusTick, 1000);
  }
  $('fokus-knopf').addEventListener('click', () => {
    if (localStorage.getItem(FOKUS_ENDE)) { localStorage.removeItem(FOKUS_ENDE); toast('Fokus gestoppt'); } else localStorage.setItem(FOKUS_ENDE, String(Date.now() + 25 * 60000));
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
      ['Aktualisieren', 'Mac-Stand neu holen', sym('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>'), () => $('neu-laden').click()],
    ];
    return [el('div', { class: 'kleinbuchstaben', text: 'Befehle' }), ...liste.map(([t, s, svg, tun]) => {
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
      treffer.replaceChildren(...(apps.length ? [el('div', { class: 'kleinbuchstaben', text: 'Apps' }), ...apps] : []), ...['Termine', 'Projekte', 'Ideen', 'Sitzungen'].flatMap((art) => {
        const t = liste.filter((x) => x.art === art);
        return t.length ? [el('div', { class: 'kleinbuchstaben', text: art + ' (' + t.length + ')' }), ...t.slice(0, 8).map((x) => {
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
      const gesperrt = $('app').hidden || window.scrollY > 0 || ev.touches.length > 1 || ev.target.closest('.blatt-hg, .karten-hg, .chat, textarea, .antwort');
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

  window.JVorne.init({ el, toast, blatt: plusZeigen });

  // Start
  (async () => {
    let drin = !!sitzungLesen();
    try { drin = !!(await gueltigesToken()); } catch (e) { /* ohne Netz: letzten Stand zeigen */ }
    if (drin) ansichtApp(); else ansichtAnmelden();
  })();
})();
