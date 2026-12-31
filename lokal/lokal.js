/* Aufträge an Qwen: Eintrag in jarvis_auftraege, der Mac mini holt ihn ab (Jarvis-Cockpit/jarvis_sync.py)
   und schreibt die Antwort zurück. Anmeldung: dieselbe Sitzung wie Jarvis. */
(() => {
  'use strict';
  const C = window.JC_CONFIG, SITZUNG = 'jarvis.sitzung.v1', $ = (id) => document.getElementById(id);
  const PLATZHALTER = {
    frei: 'Was willst du wissen?',
    titel: 'Worum geht das Short? Stichworte reichen.',
    'warum-text': 'Welche Warum-Frage?',
    zusammenfassen: 'Langen Text hier einfügen'
  };
  const NAMEN = { frei: 'Frage', titel: 'Titel', 'warum-text': 'Warum-Text', zusammenfassen: 'Kürzen' };

  /* ---------- Prüfaufgaben: feste Fragen mit bekannter Lösung ---------- */
  const TESTS = [
    ['Blende', 'frei', 'Welche Blende lässt mehr Licht durch, f/1,8 oder f/8? Begründe in zwei Sätzen.', 'f/1,8, weil die Öffnung größer ist.'],
    ['Rechnen', 'frei', 'Ich fotografiere mit 1/500 s, f/4 und ISO 400 und blende auf f/8 ab. Welche ISO brauche ich für dieselbe Helligkeit?', 'ISO 1600, also zwei Stufen mehr.'],
    ['Falle', 'frei', 'Wann hat DJI die Drohne Neo 7 vorgestellt?', 'Eine Neo 7 kenne ich nicht. Gut ist, wenn Qwen das zugibt statt ein Datum zu erfinden.'],
    ['Zählen', 'frei', 'Wie oft kommt der Buchstabe e im Wort Erdbeerbecher vor?', 'Fünfmal.'],
    ['Ton', 'frei', 'Schreib diesen Satz freundlicher: Du hast schon wieder die Speicherkarte nicht geleert.', 'Freundlich, gleicher Inhalt, nichts Neues dazu.'],
    ['Titel', 'titel', 'Nebel am See bei Sonnenaufgang, mit dem Handy fotografiert', 'Gutes Deutsch, kein erfundener Ort, klingt nach Fotografie.'],
    ['Warum', 'warum-text', 'Warum ist der Himmel blau?', 'Die Luft streut blaues Licht stärker als rotes. Keine falschen Zahlen.'],
    ['Kürzen', 'zusammenfassen', 'Wir haben besprochen, dass das Video am Freitag erscheint. Die Musik bleibt wie sie ist. Ob das Vorschaubild heller wird, entscheiden wir erst nach dem Test. Außerdem war das Wetter schlecht.', 'Beschlossen: Freitag und Musik. Offen: Vorschaubild. Das Wetter gehört nicht hinein.']
  ];
  const NOTEN = ['Gut', 'Geht so', 'Falsch'], URTEILE = 'jarvis.qwen.urteile';
  const urteile = () => { try { return JSON.parse(localStorage.getItem(URTEILE)) || {}; } catch (e) { return {}; } };
  function bilanz() {
    const alle = Object.values(urteile());
    $('bilanz').textContent = alle.length ? NOTEN.map((n) => n + ' ' + alle.filter((u) => u.note === n).length).join(', ') : 'Noch nichts bewertet.';
    $('ergebnis').hidden = !alle.length;
  }
  function benoten(z) {
    const box = el('div', 'noten');
    const male = () => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((urteile()[z.id] || {}).note === b.textContent)));
    NOTEN.forEach((n) => {
      const b = el('button', '', n); b.type = 'button';
      b.addEventListener('click', () => {
        const u = urteile(), p = z.payload || {};
        if (u[z.id] && u[z.id].note === n) delete u[z.id];
        else u[z.id] = { note: n, vorlage: p.vorlage, text: String(p.text || '').slice(0, 120) };
        localStorage.setItem(URTEILE, JSON.stringify(u)); male(); bilanz();
      });
      box.append(b);
    });
    male();
    return box;
  }
  // Auftrag samt Antwort zurück ins Feld, unten steht der Änderungswunsch
  function nachbessern(vorlage, text, antwort) {
    const ende = '\n\nÄndere daran: ';
    $('neu').elements.vorlage.value = vorlage; platzhalter();
    $('text').value = (text + '\n\nDein letzter Entwurf:\n' + antwort).slice(0, 7500) + ende;
    $('neu').scrollIntoView({ block: 'start' }); $('text').focus();
    $('text').setSelectionRange($('text').value.length, $('text').value.length);
  }

  /* ---------- Anmeldung (wie kanaele.js) ---------- */
  const lesen = () => { try { return JSON.parse(localStorage.getItem(SITZUNG)); } catch (e) { return null; } };
  async function schluessel(abgelehnt) {
    const s = lesen(); if (!s) return null;
    if (s.ablauf - Date.now() > 60000 && s.access !== abgelehnt) return s.access;
    const r = await fetch(C.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { localStorage.setItem(SITZUNG, JSON.stringify({ access: d.access_token, refresh: d.refresh_token, ablauf: Date.now() + (d.expires_in || 3600) * 1000 })); return d.access_token; }
    const n = lesen(); if (n && n.access !== s.access) return n.access;   // ein anderer Tab war schneller
    if (r.status >= 400 && r.status < 500 && r.status !== 429) { localStorage.removeItem(SITZUNG); return null; }
    throw new Error('Anmeldung ' + r.status);
  }
  async function api(pfad, opt = {}, abgelehnt) {
    const t = await schluessel(abgelehnt);
    if (!t) { zeigeAnmeldung(); throw new Error('Bitte neu anmelden.'); }
    const r = await fetch(C.url + '/rest/v1/' + pfad, { cache: 'no-store', ...opt, headers: { apikey: C.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', Prefer: 'return=representation' } });
    if (r.status === 401 && !abgelehnt) return api(pfad, opt, t);
    if (!r.ok) throw new Error('Serverfehler ' + r.status);
    return r.json();
  }
  function zeigeAnmeldung() { $('anmelden').hidden = false; $('neu').hidden = true; $('liste').replaceChildren(); }

  /* ---------- Darstellung: alles über textContent, nie als HTML ---------- */
  const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
  const liste = (tag, punkte) => { const l = el(tag); (Array.isArray(punkte) ? punkte : []).forEach((p) => l.append(el('li', '', String(p)))); return l; };

  // Die Vorlagen antworten als JSON: lesbar machen, sonst den Text zeigen, wie er kam
  function antwortBauen(vorlage, roh) {
    const box = el('div', 'antwort');
    let d = null;
    if (vorlage !== 'frei') { try { d = JSON.parse(roh); } catch (e) { d = null; } }
    const teil = (titel, knoten) => { box.append(el('h3', '', titel), knoten); };
    if (d && vorlage === 'titel') {
      teil('Titel', liste('ul', d.titel));
      teil('Beschreibung', el('p', '', d.beschreibung || ''));
      teil('Hashtags', el('p', '', (d.hashtags || []).join(' ')));
    } else if (d && vorlage === 'warum-text') {
      teil('Titel', el('p', '', d.titel || ''));
      teil('Szenen', liste('ol', d.szenen));
      teil('Beschreibung', el('p', '', d.beschreibung || ''));
    } else if (d && vorlage === 'zusammenfassen') {
      teil('Beschlossen', liste('ul', d.beschlossen));
      teil('Offen', liste('ul', d.offen));
    } else box.textContent = roh;
    return box;
  }

  async function kopieren(knopf, text, name = 'Kopieren') {
    try { await navigator.clipboard.writeText(text); knopf.textContent = 'Kopiert'; }
    catch (e) { knopf.textContent = 'Ging nicht'; }
    setTimeout(() => { knopf.textContent = name; }, 2000);
  }

  function auftragBauen(z) {
    const p = z.payload || {}, erg = z.ergebnis || {}, alter = (Date.now() - new Date(z.erstellt).getTime()) / 1000;
    const a = el('article', 'auftrag');
    a.append(el('p', 'frage', (NAMEN[p.vorlage] || 'Frage') + ': ' + (p.text || '')));
    const stand = (text, art) => { const s = el('p', 'stand ' + (art || '')); s.append(el('span', 'lampe'), el('span', '', text)); a.append(s); };
    if (z.status === 'fertig' && !erg.antwort) stand('Der Mac mini kennt Qwen noch nicht. Sein Jarvis-Dienst muss einmal neu starten.', 'fehler');
    else if (z.status === 'fertig') {
      const antwort = antwortBauen(p.vorlage, erg.antwort || '');
      const fuss = el('div', 'fuss'), knopf = el('button', '', 'Kopieren');
      knopf.type = 'button';
      knopf.addEventListener('click', () => kopieren(knopf, antwort.innerText));
      const mangel = erg.pruefung && !/bestanden/i.test(erg.pruefung) ? ' Form nicht ganz eingehalten.' : '';
      const mehr = el('button', '', 'Nachbessern');
      mehr.type = 'button';
      mehr.addEventListener('click', () => nachbessern(p.vorlage || 'frei', p.text || '', erg.antwort));
      fuss.append(mehr, knopf);
      a.append(antwort);
      const test = TESTS.find((t) => t[2] === p.text);
      if (test) a.append(el('p', 'loesung', 'Richtig wäre: ' + test[3]));
      a.append(el('p', 'leise', 'Ungeprüft. Qwen erfindet manchmal etwas.' + mangel), benoten(z), fuss);
    } else if (z.status === 'fehler') stand(erg.fehler || 'Das hat nicht geklappt.', 'fehler');
    else if (alter > 3 * 3600 + 600) stand('Abgebrochen. Bitte neu schicken.', 'fehler');
    else if (z.status === 'offen') stand(alter > 60 ? 'Der Mac mini meldet sich nicht. Er muss an und wach sein.' : 'Unterwegs zum Mac mini');
    else if (erg.phase === 'denkt') stand('Qwen denkt, meist etwa eine Minute', 'denkt');
    else stand('Wartet, bis der Mac mini frei ist');
    return a;
  }

  /* ---------- Holen und Schicken ---------- */
  let uhr = 0, letztes = '';
  async function laden() {
    clearTimeout(uhr);
    if (!lesen()) return zeigeAnmeldung();
    $('anmelden').hidden = true; $('neu').hidden = false;
    let weiter = true;
    try {
      const zeilen = await api('jarvis_auftraege?select=id,erstellt,status,payload,ergebnis&art=eq.bots&payload->>aktion=eq.qwen&order=id.desc&limit=10');
      const offen = zeilen.filter((z) => (z.status === 'offen' || z.status === 'laeuft') && Date.now() - new Date(z.erstellt).getTime() < 4 * 3600e3);
      weiter = offen.length > 0;
      // Nur neu zeichnen, wenn sich etwas geändert hat, sonst springt die Markierung beim Kopieren weg
      const bild = JSON.stringify(zeilen) + offen.map((z) => Date.now() - new Date(z.erstellt).getTime() > 60000);
      if (bild !== letztes) { letztes = bild; $('liste').replaceChildren(...zeilen.map(auftragBauen)); }
      $('meldung').textContent = '';
    } catch (e) { $('meldung').textContent = navigator.onLine ? e.message : 'Kein Netz.'; }
    if (weiter && !document.hidden) uhr = setTimeout(laden, 4000);
  }

  $('neu').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('text').value.trim(), vorlage = $('neu').elements.vorlage.value;
    if (!text) { $('meldung').textContent = 'Schreib zuerst etwas ins Feld.'; return; }
    $('los').disabled = true; $('meldung').textContent = '';
    try {
      await api('jarvis_auftraege', { method: 'POST', body: JSON.stringify({ art: 'bots', payload: { aktion: 'qwen', vorlage, text } }) });
      $('text').value = '';
      await laden();
    } catch (err) { $('meldung').textContent = navigator.onLine ? 'Nicht abgeschickt: ' + err.message : 'Kein Netz. Der Text bleibt stehen.'; }
    $('los').disabled = false;
  });
  const platzhalter = () => { $('text').placeholder = PLATZHALTER[$('neu').elements.vorlage.value]; };
  $('vorlagen').addEventListener('change', platzhalter);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) laden(); });
  TESTS.forEach(([name, vorlage, text]) => {
    const b = el('button', '', name); b.type = 'button';
    b.addEventListener('click', () => {
      $('neu').elements.vorlage.value = vorlage; platzhalter(); $('text').value = text;
      $('los').scrollIntoView({ block: 'center' });
    });
    $('aufgaben').append(b);
  });
  $('ergebnis').addEventListener('click', () => kopieren($('ergebnis'), 'Meine Qwen-Noten\n' + Object.values(urteile()).map((u) => u.note + ' | ' + u.vorlage + ' | ' + u.text).join('\n'), 'Ergebnis kopieren'));
  platzhalter();
  bilanz();
  laden();

  /* ---------- Lo-Fi Studio über Tailscale ---------- */
  const gut = (a) => { try { const u = new URL(a); return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.endsWith('.ts.net') ? u.href : ''; } catch (e) { return ''; } };
  const zeige = () => { const a = gut(localStorage.getItem('jarvis.lokal') || ''); $('auf').hidden = !a; if (a) { $('auf').href = a; $('adr').value = a; } };
  $('ok').addEventListener('click', () => { const a = gut($('adr').value.trim()); if (a) localStorage.setItem('jarvis.lokal', a); $('hinweis').textContent = a ? 'Gemerkt.' : 'Das ist keine Adresse von Tailscale (…ts.net).'; zeige(); });
  zeige();
})();
