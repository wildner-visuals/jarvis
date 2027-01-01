/* Super-App Hub: Kacheln, Heute-Karte, App-Auswahl und Gruppen.
   Wird vor app.js geladen; app.js übergibt beim Start die Hilfen (api, el, toast, blatt). */
(function () {
  'use strict';
  // Reihenfolge und Farben wie in der freigegebenen Vorschau. ordner = Unterseite unter apps/.
  const APPS = [
    { id: 'todo', name: 'To-Do', farbe: '#6fa9c4', ordner: 'todo' },
    { id: 'habit', name: 'Habit-Tracker', farbe: '#93ad7a', ordner: 'habit' },
    { id: 'anouk', name: 'Anouk-App', farbe: '#e0b45c', ordner: 'anouk' },
    { id: 'meinbaby', name: 'Mein Baby', farbe: '#d9bd8c', ordner: 'meinbaby' },
    { id: 'kochbuch', name: 'Kochbuch', farbe: '#d98a4e', ordner: 'kochbuch' },
    { id: 'vergissmeinnicht', name: 'Vergissmeinnicht', farbe: '#7f9fc6', ordner: 'vergissmeinnicht' },
    { id: 'haus', name: 'Haus-Cockpit', farbe: '#d26a4c', ordner: 'haus' },
    { id: 'bugoutbag', name: 'Bug-Out-Bag', farbe: '#8a9aa8', ordner: 'bugoutbag' },
    // nur: sieht nur Julius
    { id: 'fuerdich', name: 'Für dich', farbe: '#d9803a', ordner: 'fuerdich', nur: true },
    { id: 'unterstuetzung', name: 'Unterstützung', farbe: '#5fa8a0', ordner: 'unterstuetzung', nur: true },
    { id: 'bucketshot', name: 'Bucket-Shot', farbe: '#e8a24a', ordner: 'bucketshot', nur: true },
    { id: 'wochenbild', name: 'Wochenbild', farbe: '#6f8fb8', ordner: 'wochenbild', nur: true },
    { id: 'levelirl', name: 'Level-IRL', farbe: '#a9bd6a', ordner: 'levelirl', nur: true },
    { id: 'rauchfrei', name: 'Rauchfrei', farbe: '#62b0b8', ordner: 'rauchfrei', nur: true },
    { id: 'lager', name: 'Lager', farbe: '#c2a071', ordner: 'lager', nur: true },
    { id: 'kammer', name: 'Kammer', farbe: '#7fae9c', ordner: 'kammer', nur: true },
    { id: 'lougenuss', name: 'Lougenuss-Cockpit', farbe: '#dd9a55', ordner: 'lougenuss', nur: true },
    { id: 'finanzrechner', name: 'Finanzrechner', farbe: '#4f9f94', ordner: 'finanzrechner', nur: true },
    { id: 'tagebuch', name: 'Tagebuch', farbe: '#9aa9b5', ordner: 'tagebuch', nur: true },
    { id: 'arbeitsbuch', name: 'Arbeitsbuch', farbe: '#c9a35e', ordner: 'arbeitsbuch', nur: true },
    { id: 'prompter', name: 'Daily Prompter', farbe: '#cf7850', ordner: 'prompter', nur: true },
    { id: 'gesten', name: 'Gesten-Karte', farbe: '#7fb7d9', ordner: 'gesten', nur: true }
  ];
  // Webseiten werden nicht kopiert, die Kachel führt direkt zur Seite
  const SEITEN = [
    { id: 'w-lougenuss', name: 'Lougenuss', farbe: '#c98a5a', repo: 'lougenuss', bild: true },
    { id: 'w-wildner', name: 'Wildner Visuals', farbe: '#93a7b8', repo: 'wildner-visuals', bild: true },
    { id: 'w-fabrik', name: 'Agenten-Fabrik', farbe: '#7ba886', repo: 'agenten-fabrik' },
    { id: 'w-eisberg', name: 'Eisbergmodell', farbe: '#7fb0cc', repo: 'eisbergmodell' },
    { id: 'w-cockpit-tinkerbell', name: 'Lou\'s Cockpit', farbe: '#b9b08e', repo: 'cockpit-tinkerbell' },
    { id: 'w-cockpit-gast', name: 'User-Cockpit', farbe: '#82b8ae', repo: 'cockpit-gast' },
    { id: 'w-kanaele', name: 'Kanäle', farbe: '#d26a4c', repo: 'jarvis/kanaele' },
    { id: 'w-roblox', name: 'Roblox', farbe: '#6f9cc8', repo: 'jarvis/roblox' },
    // Kopie von Apps/LDS-Websites/docs/index.html: liegt in Jarvis, damit die Anmeldung mitgilt
    { id: 'w-lds', name: 'LDS neu gedacht', farbe: '#dba84a', repo: 'jarvis/lds' },
    { id: 'w-lokal', name: 'Qwen', farbe: '#7ba886', repo: 'jarvis/lokal', app: true },
    { id: 'w-social-lokal', name: 'Social lokal', farbe: '#e0924f', repo: 'social/lokal', app: true },
    { id: 'w-social-remote', name: 'Social remote', farbe: '#6d8fd0', repo: 'social/remote', app: true }
  ];
  // Adresse der Einzel-App zum Weitergeben
  const WEB = { 'arbeitsbuch': 'arbeitsbuch', 'todo': 'to-do-app', 'habit': 'habit-tracker', 'anouk': 'anouk-app', 'meinbaby': 'mein-baby', 'kochbuch': 'kochbuch-app', 'vergissmeinnicht': 'vergissmeinnicht', 'haus': 'haus-cockpit', 'bugoutbag': 'bug-out-bag', 'fuerdich': 'fuer-dich', 'unterstuetzung': 'unterstuetzung', 'bucketshot': 'bucket-shot', 'wochenbild': 'wochenbild', 'levelirl': 'level-irl', 'rauchfrei': 'rauchfrei', 'lager': 'lager', 'kammer': 'kammer', 'lougenuss': 'lougenuss-cockpit', 'finanzrechner': 'finanzrechner', 'tagebuch': 'tagebuch', 'prompter': 'daily-prompter', 'gesten': 'gesten-karte' };
  const adresse = (a) => 'https://wildner-visuals.github.io/' + (a.repo || WEB[a.id]) + '/';
  // Sichtbarkeit aus der Datenbank (Tabelle app_sichtbarkeit, nur Julius ändert sie). Ohne Eintrag gilt die alte Regel mit „nur“.
  let SICHT = {}, sichtDa = false;   // sichtDa: Stand aus der Datenbank ist da
  const meine = () => APPS.filter((a) => (SICHT[a.id] ? SICHT[a.id].jarvis : (!a.nur || ich.admin)));
  const meineSeiten = () => (ich.admin ? SEITEN : []);
  const HERKUNFT = Object.assign({ jarvis: 'Jarvis' }, ...APPS.map((a) => ({ [a.id]: a.name })));

  const $ = (id) => document.getElementById(id);
  let H = null;            // Hilfen aus app.js
  let ich = null;          // { id, email, meta, admin }
  const SUPER_APP_SQL = false;   // auf true setzen, sobald supabase-super-app.sql in Supabase läuft
  let dbFehlt = false;     // supabase-super-app.sql noch nicht ausgeführt

  const lesen = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch (e) { return sonst; } };
  const merken = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* Speicher voll */ } };
  const schluessel = (was) => 'jarvis.hub.' + was + '.' + ich.id;
  const rpc = (name, body) => H.api('rpc/' + name, { methode: 'POST', body: body || {} });

  // Wer bin ich? Steht im Anmelde-Token, dafür braucht es kein Netz.
  function ausToken(token) {
    const teil = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(teil), (c) => c.charCodeAt(0))));
    return { id: d.sub, email: d.email || '', meta: d.user_metadata || {} };
  }

  /* ---------- Kacheln ---------- */
  const aus = () => lesen(schluessel('aus'), { liste: [], offen: false });
  // Eigene Reihenfolge (pro Gerät); neue Apps hängen hinten an
  const platz = (id) => { const i = lesen(schluessel('reihe'), []).indexOf(id); return i < 0 ? 999 : i; };
  // Anzeige-Reihenfolge (pro Gerät): hand, oft, az, za. Die eigene Reihenfolge bleibt dabei gespeichert.
  const sortArt = () => lesen('jarvis.sortierung', 'hand');
  function sortieren(liste) {
    const s = sortArt(), n = nutzungLesen(), oft = (a) => (n[a.id] || {}).n || 0;
    liste.sort((a, b) => platz(a.id) - platz(b.id));
    if (s === 'az') liste.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    if (s === 'za') liste.sort((a, b) => b.name.localeCompare(a.name, 'de'));
    if (s === 'oft') liste.sort((a, b) => oft(b) - oft(a));   // Gleichstand: eigene Reihenfolge
    return liste;
  }
  function sortSetzen(s) { merken('jarvis.sortierung', s); $('sortierung').value = s; }
  // Fehlt ein Symbol (offline, Seite umgezogen), steht der Anfangsbuchstabe da statt eines kaputten Bildes
  function symbol(a, px) {
    const buchstabe = () => H.el('b', { class: 'buchstabe', 'aria-hidden': 'true', text: a.name[0] });
    if (a.repo && !a.bild) return buchstabe();
    const img = H.el('img', { src: (a.repo ? '/' + a.repo : 'apps/' + a.ordner) + '/icons/icon-192.png', alt: '', width: String(px), height: String(px), decoding: 'async' });
    img.addEventListener('error', () => img.replaceWith(buchstabe()));
    return img;
  }
  function kachel(a) {
    const bild = symbol(a, 52);
    const k = H.el('a', { class: 'kachel', href: a.repo ? adresse(a) : 'apps/' + a.ordner + '/' }, [bild, H.el('span', { text: a.name })]);
    k.style.setProperty('--c', a.farbe);
    k.dataset.id = a.id; k.dataset.name = a.name.toLowerCase(); k.draggable = false;
    k.addEventListener('click', () => nutzen(a.id));
    return k;
  }
  /* Zuletzt genutzt: zählt auf diesem Gerät, welche Kachel du öffnest */
  const nutzungLesen = () => lesen(schluessel('nutzung'), {});
  function nutzen(id) { const n = nutzungLesen(); n[id] = { n: ((n[id] || {}).n || 0) + 1, t: Date.now() }; merken(schluessel('nutzung'), n); }
  function zuletztZeigen(alle) {
    const n = nutzungLesen();
    const liste = alle.filter((a) => n[a.id]).sort((x, y) => n[y.id].t - n[x.id].t).slice(0, 4);
    $('zuletzt-box').hidden = !liste.length;
    $('zuletzt').replaceChildren(...liste.map((a) => {
      const bild = symbol(a, 30);
      const c = H.el('a', { class: 'chip-app', href: a.repo ? adresse(a) : 'apps/' + a.ordner + '/' }, [bild, H.el('span', { text: a.name })]);
      c.style.setProperty('--c', a.farbe);
      c.addEventListener('click', () => nutzen(a.id));
      return c;
    }));
  }
  // Kompakte Ansicht: vier schmale Kacheln pro Zeile (gilt auf allen Geräten gleich pro Gerät)
  function dichteSetzen(an) {
    document.body.classList.toggle('dicht', an);
    $('dichte').setAttribute('aria-pressed', String(an));
    $('dichte').setAttribute('aria-label', an ? 'Große Kacheln' : 'Kompakte Ansicht');
  }
  // Eigene Gruppen (auf allen Geräten gleich, liegen beim Konto): { eigene: [{ id, name }], zu: { kachelId: gruppenId } }
  const gruppen = () => lesen(schluessel('gruppen'), { eigene: [], zu: {} });
  const gruppenMerken = (g) => { merken(schluessel('gruppen'), g); kacheln(); dashSpeichern(); };
  const vorne = () => lesen(schluessel('vorne'), []);   // Karten auf „Heute“
  const dashLokal = () => ({ gruppen: gruppen(), reihe: lesen(schluessel('reihe'), []), vorne: vorne() });
  async function dashSpeichern() {
    merken(schluessel('dash-offen'), true);
    const stand = JSON.stringify(dashLokal());
    try {
      await H.konto({ data: { jarvis_dash: JSON.parse(stand) } });
      if (stand === JSON.stringify(dashLokal())) merken(schluessel('dash-offen'), false);
    } catch (e) { /* ohne Netz: beim nächsten Abgleich */ }
  }
  async function dashLaden() {
    if (lesen(schluessel('dash-offen'), false)) return dashSpeichern();   // hier geändert, noch nicht gesendet
    try {
      const u = await H.konto(), d = u.user_metadata && u.user_metadata.jarvis_dash;
      if (!ich || lesen(schluessel('dash-offen'), false)) return;
      if (d) {
        if (JSON.stringify(d) === JSON.stringify(dashLokal())) return;
        merken(schluessel('gruppen'), d.gruppen); merken(schluessel('reihe'), d.reihe);
        if (d.vorne) merken(schluessel('vorne'), d.vorne);   // ältere Version kennt das Feld nicht
        kacheln();
        window.JVorne.laden();
      } else if (gruppen().eigene.length || Object.keys(gruppen().zu).length || vorne().length) dashSpeichern();   // erstes Gerät mit Gruppen
    } catch (e) { /* ohne Netz: Stand vom Gerät */ }
  }
  function gruppeAnlegen(alt) {
    const name = (prompt(alt ? 'Neuer Name der Gruppe' : 'Wie soll die Gruppe heißen?', alt ? alt.name : '') || '').trim().slice(0, 30);
    if (!name || !ich) return;
    const g = gruppen();
    if (alt) g.eigene.find((x) => x.id === alt.id).name = name;
    else g.eigene.push({ id: 'g' + Date.now(), name });
    gruppenMerken(g);
  }
  function gruppeLoeschen(weg) {
    if (!confirm('Gruppe „' + weg.name + '“ löschen? Die Kacheln wandern zurück zu Apps und Webseiten.')) return;
    const g = gruppen();
    g.eigene = g.eigene.filter((x) => x.id !== weg.id);
    Object.keys(g.zu).forEach((id) => { if (g.zu[id] === weg.id) delete g.zu[id]; });
    gruppenMerken(g);
  }
  function eigeneGruppe(x) {
    const knopf = (text, tun) => { const k = H.el('button', { type: 'button', class: 'knopf zweit klein-knopf', text }); k.addEventListener('click', tun); return k; };
    return H.el('section', { class: 'gruppe', 'data-gruppe': x.id }, [
      H.el('div', { class: 'apps-kopf' }, [H.el('h2', { text: x.name }), H.el('span', { class: 'gruppe-knoepfe' }, [knopf('Umbenennen', () => gruppeAnlegen(x)), knopf('Löschen', () => gruppeLoeschen(x))])]),
      H.el('div', { class: 'kacheln' })
    ]);
  }
  function kacheln() {
    const versteckt = aus().liste, g = gruppen();
    const zeigbar = (liste) => liste.filter((a) => !versteckt.includes(a.id));
    const alle = sortieren(zeigbar(meine().concat(meineSeiten())));
    $('eigene-gruppen').replaceChildren(...g.eigene.map(eigeneGruppe));
    const boxen = {};
    document.querySelectorAll('#dash-gruppen .gruppe').forEach((s) => { boxen[s.dataset.gruppe] = s.querySelector('.kacheln'); });
    boxen.apps.replaceChildren(); boxen.web.replaceChildren();
    alle.forEach((a) => (boxen[g.zu[a.id]] || boxen[SEITEN.includes(a) && !a.app ? 'web' : 'apps']).append(kachel(a)));
    $('gruppe-web').hidden = !meineSeiten().length && !boxen.web.children.length;
    zuletztZeigen(alle);
    const anzahl = boxen.apps.children.length;
    $('apps-zahl').textContent = anzahl + (anzahl === 1 ? ' App' : ' Apps');
    if (!alle.length) boxen.apps.append(H.el('p', { class: 'leise', text: 'Alle Apps ausgeblendet. Unten in den Einstellungen wieder einschalten.' }));
    filtern();
  }
  function filtern() {
    const q = $('app-suche').value.trim().toLowerCase();
    document.querySelectorAll('#dash-gruppen .kachel').forEach((k) => { k.hidden = !!q && !k.dataset.name.includes(q); });
    document.querySelectorAll('#dash-gruppen .gruppe').forEach((s) => { s.classList.toggle('ohne-treffer', !!q && !s.querySelector('.kachel:not([hidden])')); });
    $('suche-leer').hidden = !q || !!document.querySelector('#dash-gruppen .kachel:not([hidden])');
  }

  /* ---------- Teilen: Link senden oder QR-Code zeigen ---------- */
  function teilenBlatt(a) {
    const url = adresse(a);
    const zu = () => hg.remove();
    const knopf = (text, tun, zweit) => { const k = H.el('button', { type: 'button', class: 'knopf' + (zweit ? ' zweit' : ''), text }); k.addEventListener('click', tun); return k; };
    const qr = H.el('img', { class: 'qr', src: 'qr/' + a.id + '.png', alt: 'QR-Code für ' + a.name, hidden: '' });
    const karte = H.el('div', { class: 'teilen-karte', role: 'dialog', 'aria-label': a.name + ' teilen' }, [
      H.el('h2', { text: a.name + ' teilen' }), H.el('a', { class: 'teilen-adresse', href: url, target: '_blank', rel: 'noopener', text: url.slice(8) }), qr,
      knopf('Link senden', async () => {
        try {
          if (navigator.share) await navigator.share({ title: a.name, url });
          else { await navigator.clipboard.writeText(url); H.toast('Adresse kopiert.', 'ok'); }
          zu();
        } catch (e) { /* abgebrochen */ }
      }),
      knopf('QR-Code anzeigen', (e) => { qr.hidden = false; e.currentTarget.hidden = true; }, true),
      knopf('Schließen', zu, true)
    ]);
    qr.hidden = true;
    const hg = H.el('div', { class: 'teilen-hg' }, [karte]);
    hg.addEventListener('click', (e) => { if (e.target === hg) zu(); });
    document.body.append(hg);
  }

  /* ---------- Kacheln verschieben: lange drücken, dann ziehen ---------- */
  function sortierbar(wurzel) {
    let box = null, hin = null, vor = null, druck = null, zieht = null, x = 0, y = 0, rollen = null, fertigUm = 0, vorher = '';
    const stand = () => [...wurzel.querySelectorAll('.kachel')].map((c) => c.dataset.id).join();
    // In der eigenen Gruppe rücken die Kacheln sofort; in eine andere wandert die Kachel erst beim
    // Loslassen (bleibt bis dahin an ihrem Platz, sonst verliert iOS die Berührung)
    function markieren(neu) {
      if (hin) hin.classList.remove('ziel');
      hin = neu;
      if (hin) hin.classList.add('ziel');
    }
    function einordnen() {
      const unten = document.elementFromPoint(x, y);
      const gruppe = unten && unten.closest('.gruppe');
      if (!gruppe || !wurzel.contains(gruppe)) return markieren(null);
      const dort = gruppe.querySelector('.kacheln'), ziel = unten.closest('.kachel');
      if (dort !== box) { markieren(dort); vor = ziel; return; }
      markieren(null);
      if (!ziel || ziel === zieht) return;
      const alle = [...box.children], von = alle.indexOf(zieht), nach = alle.indexOf(ziel);
      if (nach > von) alle.slice(von + 1, nach + 1).forEach((k) => box.insertBefore(k, zieht));
      else { const davor = zieht.nextSibling; alle.slice(nach, von).forEach((k) => box.insertBefore(k, davor)); }
    }
    function ende(e) {
      clearTimeout(druck); clearInterval(rollen); druck = null;
      if (!zieht) return;
      const k = zieht, neu = e && e.type === 'pointercancel' ? null : hin;
      k.classList.remove('zieht'); box.classList.remove('sortiert'); markieren(null); zieht = null; fertigUm = Date.now();
      if (neu) neu.insertBefore(k, vor && vor.parentNode === neu ? vor : null);
      else if (stand() === vorher) return;   // nur gedrückt: eigene Reihenfolge nicht überschreiben
      sortSetzen('hand');   // von Hand gezogen: ab jetzt gilt das Gezogene
      // ausgeblendete behalten ihren Platz hinten
      const da = [...wurzel.querySelectorAll('.kachel')].map((c) => c.dataset.id);
      merken(schluessel('reihe'), da.concat(lesen(schluessel('reihe'), []).filter((id) => !da.includes(id))));
      if (neu) { const g = gruppen(); g.zu[k.dataset.id] = neu.closest('.gruppe').dataset.gruppe; gruppenMerken(g); }
      else dashSpeichern();
    }
    wurzel.addEventListener('pointerdown', (e) => {
      const k = e.target.closest('.kachel');
      if (!k || e.button > 0) return;
      x = e.clientX; y = e.clientY;
      clearTimeout(druck);
      druck = setTimeout(() => {
        vorher = stand(); zieht = k; box = k.parentNode; k.classList.add('zieht'); box.classList.add('sortiert');
        if (navigator.vibrate) navigator.vibrate(15);
        rollen = setInterval(() => {
          const d = y > innerHeight - 130 ? 12 : y < 130 ? -12 : 0;
          if (d) { scrollBy(0, d); einordnen(); }
        }, 30);
      }, 350);
    });
    addEventListener('pointermove', (e) => {
      if (!zieht && Math.hypot(e.clientX - x, e.clientY - y) > 10) { clearTimeout(druck); return; }   // normales Scrollen
      if (!zieht) return;
      x = e.clientX; y = e.clientY;
      einordnen();
    });
    addEventListener('pointerup', ende);
    addEventListener('pointercancel', ende);
    // Während des Ziehens nicht scrollen und nicht "zum Aktualisieren ziehen"
    wurzel.addEventListener('touchmove', (e) => { if (zieht) { e.preventDefault(); e.stopPropagation(); } }, { passive: false });
    wurzel.addEventListener('contextmenu', (e) => e.preventDefault());
    // Kachel nach unten gezogen und losgelassen ist kein „zum Aktualisieren ziehen“
    wurzel.addEventListener('touchend', (e) => { if (zieht || Date.now() - fertigUm < 400) e.stopPropagation(); });
    // Loslassen nach dem Ziehen soll die App nicht öffnen
    wurzel.addEventListener('click', (e) => { if (Date.now() - fertigUm < 400) e.preventDefault(); }, true);
  }

  /* ---------- Sichtbarkeit der Apps (nur Julius) ---------- */
  // Pro App: bei mir in Jarvis, im Lu-Cockpit, im User-Cockpit
  async function sichtbarkeitLaden() {
    try {
      const zeilen = await H.api('app_sichtbarkeit?select=app_id,jarvis,lu_cockpit,user_cockpit');
      SICHT = Object.fromEntries(zeilen.map((z) => [z.app_id, z]));
      sichtDa = true;
      kacheln();
      sichtbarkeitZeichnen();
    } catch (e) { /* ohne Tabelle: alte Regel */ }
  }
  // Ohne Zeile in der Datenbank gilt für Jarvis dasselbe wie in meine(), sonst verschwindet die App beim Speichern
  const sichtStandard = (a) => ({ app_id: a.id, jarvis: !a.nur || ich.admin, lu_cockpit: true, user_cockpit: true });
  // Änderungen sammeln und erst mit „Speichern“ in die Datenbank schreiben (gilt dann für alle Cockpits)
  let ENTWURF = {};
  const entwurfZahl = () => Object.keys(ENTWURF).length;
  function sichtKnopf() {
    const k = $('sicht-speichern');
    k.disabled = !entwurfZahl();
    k.textContent = entwurfZahl() ? 'Speichern (' + entwurfZahl() + (entwurfZahl() === 1 ? ' Änderung)' : ' Änderungen)') : 'Gespeichert';
  }
  async function sichtbarkeitSpeichern() {
    const zeilen = Object.values(ENTWURF);
    if (!zeilen.length) return;
    const k = $('sicht-speichern'); k.disabled = true;
    const ring = window.Feinschliff ? Feinschliff.ring(k) : null;
    try {
      await H.api('app_sichtbarkeit?on_conflict=app_id', { methode: 'POST', kopf: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: zeilen });
      // Was während des Speicherns umgeschaltet wurde, bleibt als offene Änderung stehen
      zeilen.forEach((z) => { SICHT[z.app_id] = z; if (ENTWURF[z.app_id] === z) delete ENTWURF[z.app_id]; });
      kacheln(); kontenZeichnen();
      if (ring) await ring.haken(300);
      H.toast('Sichtbarkeit gespeichert. Gilt jetzt in allen Cockpits.', 'ok');
    } catch (e) { if (ring) await ring.fehler(); H.toast('Sichtbarkeit nicht gespeichert. Bitte erneut auf Speichern tippen.', 'warn'); }
    sichtKnopf();
  }
  // Drei Reiter (Jarvis, Lu, User), je eine ruhige Liste mit einem Schalter pro App und „Alle an / Alle aus“
  const SICHT_FELDER = [['jarvis', 'Jarvis', 'Bei mir in Jarvis'], ['lu_cockpit', 'Lu', 'Im Lu-Cockpit'], ['user_cockpit', 'User', 'Im User-Cockpit']];
  let sichtReiter = 'jarvis';
  const sichtWert = (a, feld) => !!(ENTWURF[a.id] || SICHT[a.id] || sichtStandard(a))[feld];
  function sichtSetzen(a, feld, an) {
    ENTWURF[a.id] = { ...(ENTWURF[a.id] || SICHT[a.id] || sichtStandard(a)), app_id: a.id, [feld]: an };
  }
  function sichtbarkeitZeichnen() {
    if (!ich || !ich.admin) { $('sicht-karte').hidden = true; return; }
    $('sicht-karte').hidden = false;
    // Ohne den echten Stand stünden hier Annahmen, und Speichern würde die anderen Schalter damit überschreiben
    if (!sichtDa) { $('sichtbarkeit').replaceChildren(H.el('p', { class: 'leise', text: 'Stand wird geladen. Ohne Netz geht das Ändern nicht.' })); return sichtKnopf(); }
    const feld = sichtReiter, info = SICHT_FELDER.find((f) => f[0] === feld);
    const reiter = H.el('div', { class: 'sicht-reiter', role: 'tablist' }, SICHT_FELDER.map(([f, kurz]) => {
      const n = APPS.filter((a) => sichtWert(a, f)).length;
      const k = H.el('button', { type: 'button', role: 'tab', class: f === feld ? 'aktiv' : '' }, [H.el('b', { text: kurz }), H.el('small', { text: n + ' von ' + APPS.length })]);
      k.setAttribute('aria-selected', f === feld ? 'true' : 'false');
      k.addEventListener('click', () => { sichtReiter = f; sichtbarkeitZeichnen(); });
      return k;
    }));
    const an = APPS.filter((a) => sichtWert(a, feld)).length;
    const alle = H.el('button', { type: 'button', class: 'knopf zweit klein-knopf', text: an === APPS.length ? 'Alle aus' : 'Alle an' });
    alle.addEventListener('click', () => { const neuWert = an !== APPS.length; APPS.forEach((a) => { if (sichtWert(a, feld) !== neuWert) sichtSetzen(a, feld, neuWert); }); sichtbarkeitZeichnen(); });
    const kopf = H.el('div', { class: 'sicht-kopf' }, [H.el('span', { class: 'leise', text: info[2] }), alle]);
    const liste = H.el('div', { class: 'sicht-liste' }, APPS.map((a) => {
      const box = H.el('input', { type: 'checkbox', role: 'switch' });
      box.checked = sichtWert(a, feld);
      box.addEventListener('change', () => { sichtSetzen(a, feld, box.checked); sichtKnopf(); sichtbarkeitZeichnen(); });
      return H.el('label', { class: 'schalter' }, [H.el('span', null, [a.name]), box]);
    }));
    $('sichtbarkeit').replaceChildren(reiter, kopf, liste);
    sichtKnopf();
  }

  /* ---------- Kontoverwaltung (nur Julius) ---------- */
  // Konten aus dem User-Cockpit (E-Mail, Benutzername). Pro Konto schaltest du Apps einzeln frei; die Person bekommt einen Hinweis.
  // Die Datenbank prüft selbst, dass nur Julius freischalten darf (konto_freischalten) und dass das Konto nur freigeschaltete Apps nutzen kann.
  let KONTEN = [], FREIGABEN = {}, kontenFehler = false;
  const KONTO_OFFEN = new Set();
  const datum = (iso) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
  async function kontenLaden() {
    const karte = $('konten-karte'), knopf = $('konten-knopf');
    if (!ich || !ich.admin) { karte.hidden = true; knopf.hidden = true; return; }
    karte.hidden = false; knopf.hidden = false;
    try {
      const [p, a] = await Promise.all([
        H.api('profile?select=id,benutzername,email,rolle,angelegt&order=angelegt.desc'),
        H.api('konto_apps?select=konto_id,app_id')
      ]);
      KONTEN = p; FREIGABEN = {};
      a.forEach((z) => { (FREIGABEN[z.konto_id] = FREIGABEN[z.konto_id] || new Set()).add(z.app_id); });
      kontenFehler = false;
    } catch (e) { kontenFehler = true; }
    kontenZeichnen();
  }
  async function freischalten(konto, app, an) {
    const set = FREIGABEN[konto.id] = FREIGABEN[konto.id] || new Set();
    an ? set.add(app.id) : set.delete(app.id);
    kontenZeichnen();
    try {
      await rpc('konto_freischalten', { p_konto: konto.id, p_app: app.id, p_an: an, p_text: 'Neue App freigeschaltet: ' + app.name });
      H.toast(an ? app.name + ' für ' + konto.benutzername + ' freigeschaltet. Hinweis ist raus.' : app.name + ' für ' + konto.benutzername + ' gesperrt.', 'ok');
    } catch (e) {
      an ? set.delete(app.id) : set.add(app.id);
      kontenZeichnen();
      H.toast('Freischaltung nicht gespeichert. Bitte später erneut.', 'warn');
    }
  }
  // Pro Konto ein Reiter (waagerecht scrollbar), darunter eine ruhige Liste mit einem Schalter pro App
  let kontoReiter = null;
  async function alleFreischalten(konto, apps, an) {
    const todo = apps.filter((a) => (FREIGABEN[konto.id] || new Set()).has(a.id) !== an);
    if (!todo.length) return;
    if (an && !confirm(todo.length + (todo.length === 1 ? ' App' : ' Apps') + ' für ' + konto.benutzername + ' freischalten? Die Person bekommt einen gemeinsamen Hinweis.')) return;
    const set = FREIGABEN[konto.id] = FREIGABEN[konto.id] || new Set();
    todo.forEach((a) => (an ? set.add(a.id) : set.delete(a.id)));
    kontenZeichnen();
    const namen = todo.map((a) => a.name), text = namen.length > 4 ? namen.length + ' neue Apps freigeschaltet: ' + namen.slice(0, 4).join(', ') + ' und mehr' : (namen.length === 1 ? 'Neue App freigeschaltet: ' : 'Neue Apps freigeschaltet: ') + namen.join(', ');
    try {
      await rpc('konto_freischalten_viele', { p_konto: konto.id, p_apps: todo.map((a) => a.id), p_an: an, p_text: text });
      H.toast(an ? todo.length + ' Apps für ' + konto.benutzername + ' freigeschaltet. Ein Hinweis ist raus.' : todo.length + ' Apps für ' + konto.benutzername + ' gesperrt.', 'ok');
    } catch (e) {
      todo.forEach((a) => (an ? set.delete(a.id) : set.add(a.id)));
      kontenZeichnen();
      H.toast('Freischaltung nicht gespeichert. Bitte später erneut.', 'warn');
    }
  }
  function kontenZeichnen() {
    const box = $('konten-liste');
    const neu = KONTEN.filter((k) => k.rolle === 'user');
    const fest = KONTEN.filter((k) => k.rolle !== 'user');
    $('konten-knopf').textContent = 'Kontoverwaltung' + (neu.length ? ' (' + neu.length + ')' : '');
    if (kontenFehler) return box.replaceChildren(H.el('p', { class: 'leise', text: 'Konten gerade nicht erreichbar.' }));
    const festText = fest.length ? [H.el('p', { class: 'leise klein', text: 'Feste Konten (volle Freigabe): ' + fest.map((k) => k.benutzername).join(', ') })] : [];
    if (!neu.length) return box.replaceChildren(H.el('p', { class: 'leise', text: 'Noch niemand hat sich im User-Cockpit angemeldet.' }), ...festText);
    // Nur Apps, die im User-Cockpit überhaupt erscheinen dürfen (Schalter oben in der Sichtbarkeit)
    const frei = APPS.filter((a) => !SICHT[a.id] || SICHT[a.id].user_cockpit);
    if (!kontoReiter || !neu.some((k) => k.id === kontoReiter)) kontoReiter = neu[0].id;
    const k = neu.find((x) => x.id === kontoReiter), set = FREIGABEN[k.id] || new Set();
    const reiter = H.el('div', { class: 'konto-reiter', role: 'tablist' }, neu.map((x) => {
      const n = (FREIGABEN[x.id] || new Set()).size;
      const t = H.el('button', { type: 'button', role: 'tab', class: x.id === kontoReiter ? 'aktiv' : '' }, [H.el('b', { text: x.benutzername }), H.el('small', { text: n ? n + (n === 1 ? ' App' : ' Apps') : 'keine App' })]);
      t.setAttribute('aria-selected', x.id === kontoReiter ? 'true' : 'false');
      t.addEventListener('click', () => { kontoReiter = x.id; kontenZeichnen(); });
      return t;
    }));
    const nAn = frei.filter((a) => set.has(a.id)).length;
    const alle = H.el('button', { type: 'button', class: 'knopf zweit klein-knopf', text: nAn === frei.length ? 'Alle aus' : 'Alle an' });
    alle.addEventListener('click', () => alleFreischalten(k, frei, nAn !== frei.length));
    const kopf = H.el('div', { class: 'sicht-kopf' }, [H.el('span', { class: 'leise klein', text: k.email + ' · seit ' + datum(k.angelegt) + ' · ' + nAn + ' von ' + frei.length }), alle]);
    const liste = H.el('div', { class: 'sicht-liste' }, frei.map((a) => {
      const sw = H.el('input', { type: 'checkbox', role: 'switch' });
      sw.checked = set.has(a.id);
      sw.addEventListener('change', () => freischalten(k, a, sw.checked));
      return H.el('label', { class: 'schalter' }, [H.el('span', { text: a.name }), sw]);
    }));
    box.replaceChildren(reiter, kopf, liste, ...festText);
  }

  /* ---------- App-Auswahl (pro Person) ---------- */
  async function auswahlSpeichern() {
    const s = aus();
    try {
      await H.api('sa_app_wahl?on_conflict=besitzer_id', { methode: 'POST', kopf: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { besitzer_id: ich.id, aus: s.liste } });
      merken(schluessel('aus'), { liste: aus().liste, offen: false });
    } catch (e) { if (!dbFehlt) H.toast('Nur auf diesem Gerät gemerkt, wird später gespeichert.', 'warn'); }
  }
  async function auswahlLaden() {
    if (aus().offen) return auswahlSpeichern();   // hier geändert, aber noch nicht gesendet
    try {
      const z = await H.api('sa_app_wahl?select=aus');
      merken(schluessel('aus'), { liste: (z[0] && z[0].aus) || [], offen: false });
      kacheln();
    } catch (e) { /* ohne Netz oder ohne Tabelle: Stand vom Gerät */ }
  }
  function auswahlZeichnen() {
    const versteckt = aus().liste;
    const zeile = (name, an, fest, hinweis) => {
      const box = H.el('input', { type: 'checkbox', role: 'switch' });
      box.checked = an; box.disabled = fest;
      return [H.el('label', { class: 'schalter' }, [H.el('span', null, [name, hinweis ? H.el('small', { text: ' (' + hinweis + ')' }) : null]), box]), box];
    };
    $('auswahl').replaceChildren(
      ...[...meine(), ...meineSeiten()].sort((a, b) => a.name.localeCompare(b.name, 'de')).map((a) => {
        const [z, box] = zeile(a.name, !versteckt.includes(a.id), false);
        box.addEventListener('change', () => {
          const liste = aus().liste.filter((x) => x !== a.id);
          if (!box.checked) liste.push(a.id);
          merken(schluessel('aus'), { liste, offen: true });
          kacheln();
          auswahlSpeichern();
        });
        const teilen = H.el('button', { type: 'button', class: 'knopf link', text: 'Teilen', 'aria-label': a.name + ' teilen' });
        teilen.addEventListener('click', () => teilenBlatt(a));
        return H.el('div', { class: 'app-zeile' }, [teilen, z]);
      })
    );
  }

  /* ---------- Heute ---------- */
  function heuteZeichnen(liste) {
    const box = $('heute-eintraege');
    box.replaceChildren();
    // Nichts zu zeigen: Karte bleibt leer und wird ausgeblendet (CSS), statt „noch nicht eingerichtet“ oder „nichts an“ zu melden
    if (dbFehlt || !liste || !liste.length) return;
    liste.forEach((x) => {
      const knopf = H.el('button', { type: 'button', class: 'knopf zweit klein-knopf', text: 'Übergeben' });
      knopf.addEventListener('click', () => H.blatt('Eintrag übergeben', [['Kommt noch:', '„' + x.titel + '“ an eine andere App übergeben ist in dieser Ausbaustufe nur vorbereitet.']]));
      box.append(H.el('div', { class: 'zeile' }, [
        H.el('div', null, [H.el('div', { text: x.titel }), H.el('div', { class: 'sub', text: [HERKUNFT[x.herkunft_app] || x.herkunft_app, x.inhalt].filter(Boolean).join(' · ') })]),
        knopf
      ]));
    });
  }
  async function heuteLaden() {
    // Die Tabelle "eintraege" gibt es nur mit supabase-super-app.sql, die nie ausgeführt wurde: nicht mehr bei jedem Start anfragen
    if (!SUPER_APP_SQL) { dbFehlt = true; return heuteZeichnen(null); }
    try {
      const liste = await H.api('eintraege?select=id,titel,inhalt,herkunft_app&datum=eq.' + window.JPlus.datum(new Date()) + '&order=erstellt_am');
      dbFehlt = false;
      heuteZeichnen(liste);
    } catch (e) {
      dbFehlt = /404/.test(e.message);
      heuteZeichnen(null);
    }
  }

  /* ---------- Gruppen ---------- */
  const fehlerText = (e) => ({ 400: 'Das hat nicht geklappt. Stimmt der Code?' })[e.status] || e.message;
  async function gruppenLaden() {
    const box = $('gruppen-liste');
    $('gruppe-neu').hidden = !ich.admin || dbFehlt;
    $('gruppe-beitreten').hidden = dbFehlt;
    if (dbFehlt) return box.replaceChildren(H.el('p', { class: 'leise', text: 'Gruppen gibt es, sobald supabase-super-app.sql ausgeführt ist.' }));
    let gruppen, codes;
    try {
      gruppen = await H.api('sa_gruppen?select=id,name&order=name');
      codes = ich.admin ? await H.api('sa_gruppen_codes?select=gruppe_id,code') : [];
    } catch (e) {
      dbFehlt = /404/.test(e.message);
      if (dbFehlt) return gruppenLaden();
      return box.replaceChildren(H.el('p', { class: 'leise', text: 'Gerade nicht erreichbar.' }));
    }
    box.replaceChildren(...gruppen.map((g) => {
      const c = codes.find((x) => x.gruppe_id === g.id);
      let neu = null;
      if (ich.admin) {
        neu = H.el('button', { type: 'button', class: 'knopf zweit klein-knopf', text: 'Neuer Code' });
        neu.addEventListener('click', async () => {
          if (!confirm('Neuen Code für „' + g.name + '“ erzeugen? Der alte gilt dann nicht mehr.')) return;
          try { await rpc('sa_code_erneuern', { p_gruppe: g.id }); gruppenLaden(); } catch (e) { H.toast(fehlerText(e), 'fehler'); }
        });
      }
      return H.el('div', { class: 'zeile' }, [H.el('div', null, [H.el('div', { text: g.name }), c ? H.el('div', { class: 'code', text: c.code }) : null]), neu]);
    }));
    if (!gruppen.length) box.append(H.el('p', { class: 'leise', text: 'Noch in keiner Gruppe.' }));
  }
  async function beitreten(code) {
    const name = await rpc('sa_beitreten', { p_code: code });
    if (!name) throw new Error('Der Code stimmt nicht.');
    H.toast('Du bist jetzt in „' + name + '“.', 'ok');
  }
  function formular(id, tun) {
    $(id).addEventListener('submit', async (e) => {
      e.preventDefault();
      const feld = e.target.querySelector('input'), knopf = e.target.querySelector('button');
      const wert = feld.value.trim();
      if (!wert || !ich) return;
      knopf.disabled = true;
      try { await tun(wert); feld.value = ''; await gruppenLaden(); }
      catch (err) { H.toast(fehlerText(err), 'fehler'); }
      finally { knopf.disabled = false; }
    });
  }

  /* ---------- Start ---------- */
  window.JHub = {
    apps: () => (ich ? meine() : []),
    ich: () => ich,
    adresse,
    vorne,
    vorneMerken(l) { if (!ich) return; merken(schluessel('vorne'), l); dashSpeichern(); },
    init(hilfen) {
      H = hilfen;
      sortierbar($('dash-gruppen'));
      $('gruppe-dazu').addEventListener('click', () => gruppeAnlegen());
      $('app-suche').addEventListener('input', filtern);
      dichteSetzen(lesen('jarvis.dichte', false));
      $('sortierung').value = sortArt();
      $('sortierung').addEventListener('change', (e) => { sortSetzen(e.target.value); kacheln(); });
      $('dichte').addEventListener('click', () => { const an = !document.body.classList.contains('dicht'); merken('jarvis.dichte', an); dichteSetzen(an); });
      $('sicht-speichern').addEventListener('click', sichtbarkeitSpeichern);
      formular('gruppe-beitreten', beitreten);
      formular('gruppe-neu', async (name) => { await rpc('sa_gruppe_anlegen', { p_name: name }); H.toast('Gruppe angelegt.', 'ok'); });
    },
    // Sofort aus Token und Gerätespeicher zeichnen; gibt { admin, email, meta } zurück
    anmelden(token) {
      ich = ausToken(token);
      ich.admin = lesen(schluessel('admin'), ich.email === 'pan@haushalt.local');
      dbFehlt = false;
      kacheln();
      return ich;
    },
    // Danach mit der Datenbank abgleichen
    async abgleichen() {
      if (!ich) return ich;
      try {
        const pan = !!(await rpc('ist_pan'));
        if (!ich) return ich;   // inzwischen abgemeldet
        ich.admin = pan;
        merken(schluessel('admin'), ich.admin);
        kacheln();
      } catch (e) { dbFehlt = /404/.test(e.message); }
      await heuteLaden();
      await dashLaden();
      if (!ich) return ich;
      // Sichtbarkeit und Konten haben eigene Tabellen und hängen nicht an supabase-super-app.sql
      await sichtbarkeitLaden();
      kontenLaden();
      if (!dbFehlt) {
        await auswahlLaden();
        // Code aus der Registrierung einlösen, sobald das Konto zum ersten Mal angemeldet ist
        const code = ich.meta.einladungscode;
        if (code && !lesen(schluessel('eingeloest'), false)) {
          try { await beitreten(code); merken(schluessel('eingeloest'), true); } catch (e) { /* Code erneuert: in den Einstellungen neu eingeben */ }
        }
      }
      return ich;
    },
    heuteLaden() { if (ich) { heuteLaden(); dashLaden(); } },
    einstellungen() { if (!ich) return; $('konto-mail').textContent = ich.email; auswahlZeichnen(); sichtbarkeitZeichnen(); if (!sichtDa) sichtbarkeitLaden(); kontenLaden(); gruppenLaden(); },
    abmelden() { ich = null; KONTEN = []; FREIGABEN = {}; $('konten-liste').replaceChildren(); $('konten-karte').hidden = true; $('konten-knopf').hidden = true; $('kacheln').replaceChildren(); $('webseiten').replaceChildren(); $('eigene-gruppen').replaceChildren(); $('vorne').replaceChildren(); $('heute-eintraege').replaceChildren(); $('gruppen-liste').replaceChildren(); $('auswahl').replaceChildren(); }
  };
})();
