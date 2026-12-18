/* Super-App Hub: Kacheln, Heute-Karte, App-Auswahl und Gruppen.
   Wird vor app.js geladen; app.js übergibt beim Start die Hilfen (api, el, toast, blatt). */
(function () {
  'use strict';
  // Reihenfolge und Farben wie in der freigegebenen Vorschau. ordner = Unterseite unter apps/.
  const APPS = [
    { id: 'todo', name: 'To-Do', farbe: '#5fd4ff', ordner: 'todo' },
    { id: 'habit', name: 'Habit-Tracker', farbe: '#6ee7a8', ordner: 'habit' },
    { id: 'anouk', name: 'Anouk-App', farbe: '#ffc857', ordner: 'anouk' },
    { id: 'kochbuch', name: 'Kochbuch', farbe: '#ff9f6e', ordner: 'kochbuch' },
    { id: 'vergissmeinnicht', name: 'Vergissmeinnicht', farbe: '#c792ea', ordner: 'vergissmeinnicht' },
    { id: 'haus', name: 'Haus-Cockpit', farbe: '#ff7a7a', ordner: 'haus' },
    { id: 'bugoutbag', name: 'Bug-Out-Bag', farbe: '#8fa6c4', ordner: 'bugoutbag' },
    // nur: sieht nur Julius
    { id: 'fuerdich', name: 'Für dich', farbe: '#ff8fb1', ordner: 'fuerdich', nur: true },
    { id: 'unterstuetzung', name: 'Unterstützung', farbe: '#7fd8c8', ordner: 'unterstuetzung', nur: true },
    { id: 'bucketshot', name: 'Bucket-Shot', farbe: '#ffb454', ordner: 'bucketshot', nur: true },
    { id: 'wochenbild', name: 'Wochenbild', farbe: '#9db4ff', ordner: 'wochenbild', nur: true },
    { id: 'levelirl', name: 'Level-IRL', farbe: '#b4f06a', ordner: 'levelirl', nur: true },
    { id: 'rauchfrei', name: 'Rauchfrei', farbe: '#6fd0ff', ordner: 'rauchfrei', nur: true },
    { id: 'lager', name: 'Lager', farbe: '#d9b98a', ordner: 'lager', nur: true },
    { id: 'lougenuss', name: 'Lougenuss-Cockpit', farbe: '#f2a65a', ordner: 'lougenuss', nur: true },
    { id: 'finanzrechner', name: 'Finanzrechner', farbe: '#4fd1b8', ordner: 'finanzrechner', nur: true },
    { id: 'tagebuch', name: 'Tagebuch', farbe: '#d6b4fc', ordner: 'tagebuch', nur: true },
    { id: 'w-arbeitsbuch', name: 'Arbeitsbuch', farbe: '#d8b26e', repo: 'arbeitsbuch', nur: true }
  ];
  // Webseiten werden nicht kopiert, die Kachel führt direkt zur Seite
  const SEITEN = [
    { id: 'w-lougenuss', name: 'Lougenuss', farbe: '#e98a9c', repo: 'lougenuss', bild: true },
    { id: 'w-wildner', name: 'Wildner Visuals', farbe: '#9fb4c8', repo: 'wildner-visuals', bild: true },
    { id: 'w-fabrik', name: 'Agenten-Fabrik', farbe: '#7fd0a8', repo: 'agenten-fabrik' },
    { id: 'w-eisberg', name: 'Eisbergmodell', farbe: '#8cc6f0', repo: 'eisbergmodell' }
  ];
  // Adresse der Einzel-App zum Weitergeben
  const WEB = { 'todo': 'to-do-app', 'habit': 'habit-tracker', 'anouk': 'anouk-app', 'kochbuch': 'kochbuch-app', 'vergissmeinnicht': 'vergissmeinnicht', 'haus': 'haus-cockpit', 'bugoutbag': 'bug-out-bag', 'fuerdich': 'fuer-dich', 'unterstuetzung': 'unterstuetzung', 'bucketshot': 'bucket-shot', 'wochenbild': 'wochenbild', 'levelirl': 'level-irl', 'rauchfrei': 'rauchfrei', 'lager': 'lager', 'lougenuss': 'lougenuss-cockpit', 'finanzrechner': 'finanzrechner', 'tagebuch': 'tagebuch' };
  const adresse = (a) => 'https://wildner-visuals.github.io/' + (a.repo || WEB[a.id]) + '/';
  const meine = () => APPS.filter((a) => !a.nur || ich.admin);
  const meineSeiten = () => (ich.admin ? SEITEN : []);
  const HERKUNFT = Object.assign({ jarvis: 'Jarvis' }, ...APPS.map((a) => ({ [a.id]: a.name })));

  const $ = (id) => document.getElementById(id);
  let H = null;            // Hilfen aus app.js
  let ich = null;          // { id, email, meta, admin }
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
  function kachel(a) {
    const bild = a.repo
      ? (a.bild ? H.el('img', { src: '/' + a.repo + '/icons/icon-192.png', alt: '', width: '52', height: '52' }) : H.el('b', { class: 'buchstabe', 'aria-hidden': 'true', text: a.name[0] }))
      : H.el('img', { src: 'apps/' + a.ordner + '/icons/icon-192.png', alt: '', width: '52', height: '52', decoding: 'async' });
    const k = H.el('a', { class: 'kachel', href: a.repo ? adresse(a) : 'apps/' + a.ordner + '/' }, [bild, H.el('span', { text: a.name })]);
    k.style.setProperty('--c', a.farbe);
    k.dataset.id = a.id; k.dataset.name = a.name.toLowerCase(); k.draggable = false;
    k.addEventListener('click', (e) => { if (!e.defaultPrevented) merkeBenutzt(a.id); });
    return k;
  }
  const merkeBenutzt = (id) => merken(schluessel('zuletzt'), [id, ...lesen(schluessel('zuletzt'), []).filter((x) => x !== id)].slice(0, 4));
  function kacheln() {
    const versteckt = aus().liste;
    const zeigbar = (liste) => liste.filter((a) => !versteckt.includes(a.id)).sort((a, b) => platz(a.id) - platz(b.id));
    const sichtbar = zeigbar(meine()), seiten = zeigbar(meineSeiten());
    $('kacheln').replaceChildren(...sichtbar.map(kachel));
    $('webseiten').replaceChildren(...seiten.map(kachel));
    $('webseiten-kopf').hidden = !seiten.length;
    $('apps-zahl').textContent = sichtbar.length + ' · lange drücken zum Verschieben';
    if (!sichtbar.length) $('kacheln').append(H.el('p', { class: 'leise', text: 'Alle Apps ausgeblendet. Unten in den Einstellungen wieder einschalten.' }));
    // Zuletzt benutzt: höchstens vier, als kleine Reihe
    const alle = [...sichtbar, ...seiten];
    const zuletzt = lesen(schluessel('zuletzt'), []).map((id) => alle.find((a) => a.id === id)).filter(Boolean);
    $('zuletzt').replaceChildren(...zuletzt.map((a) => {
      const k = kachel(a); k.className = 'mini'; return k;
    }));
    $('zuletzt').hidden = !zuletzt.length;
    filtern();
  }
  function filtern() {
    const q = $('app-suche').value.trim().toLowerCase();
    document.querySelectorAll('#kacheln .kachel, #webseiten .kachel').forEach((k) => { k.hidden = !!q && !k.dataset.name.includes(q); });
    $('zuletzt').hidden = !!q || !$('zuletzt').children.length;
  }

  /* ---------- Teilen: Link senden oder QR-Code zeigen ---------- */
  function teilenBlatt(a) {
    const url = adresse(a);
    const zu = () => hg.remove();
    const knopf = (text, tun, zweit) => { const k = H.el('button', { type: 'button', class: 'knopf' + (zweit ? ' zweit' : ''), text }); k.addEventListener('click', tun); return k; };
    const qr = H.el('img', { class: 'qr', src: 'qr/' + a.id + '.png', alt: 'QR-Code für ' + a.name, hidden: '' });
    const karte = H.el('div', { class: 'teilen-karte', role: 'dialog', 'aria-label': a.name + ' teilen' }, [
      H.el('h2', { text: a.name + ' teilen' }), qr,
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
  function sortierbar(box) {
    let druck = null, zieht = null, x = 0, y = 0, rollen = null, fertigUm = 0;
    // Die übrigen Kacheln wandern, die gezogene bleibt im Dokument (sonst verliert iOS die Berührung)
    function einordnen() {
      const unten = document.elementFromPoint(x, y);
      const ziel = unten && unten.closest('.kachel');
      if (!ziel || ziel === zieht || ziel.parentNode !== box) return;
      const alle = [...box.children], von = alle.indexOf(zieht), nach = alle.indexOf(ziel);
      if (nach > von) alle.slice(von + 1, nach + 1).forEach((k) => box.insertBefore(k, zieht));
      else { const davor = zieht.nextSibling; alle.slice(nach, von).forEach((k) => box.insertBefore(k, davor)); }
    }
    function ende() {
      clearTimeout(druck); clearInterval(rollen); druck = null;
      if (!zieht) return;
      zieht.classList.remove('zieht'); box.classList.remove('sortiert'); zieht = null; fertigUm = Date.now();
      // ausgeblendete behalten ihren Platz hinten
      const da = [...box.children].map((k) => k.dataset.id).filter(Boolean);
      merken(schluessel('reihe'), da.concat(lesen(schluessel('reihe'), []).filter((id) => !da.includes(id))));
    }
    box.addEventListener('pointerdown', (e) => {
      const k = e.target.closest('.kachel');
      if (!k || e.button > 0) return;
      x = e.clientX; y = e.clientY;
      clearTimeout(druck);
      druck = setTimeout(() => {
        zieht = k; k.classList.add('zieht'); box.classList.add('sortiert');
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
    box.addEventListener('touchmove', (e) => { if (zieht) { e.preventDefault(); e.stopPropagation(); } }, { passive: false });
    box.addEventListener('contextmenu', (e) => e.preventDefault());
    // Loslassen nach dem Ziehen soll die App nicht öffnen
    box.addEventListener('click', (e) => { if (Date.now() - fertigUm < 400) e.preventDefault(); }, true);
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
      ...[...meine(), ...meineSeiten()].map((a) => {
        const [z, box] = zeile(a.name, !versteckt.includes(a.id), false);
        box.addEventListener('change', () => {
          const liste = aus().liste.filter((x) => x !== a.id);
          if (!box.checked) liste.push(a.id);
          merken(schluessel('aus'), { liste, offen: true });
          kacheln();
          auswahlSpeichern();
        });
        const teilen = H.el('button', { type: 'button', class: 'knopf zweit klein-knopf', text: 'Teilen' });
        teilen.addEventListener('click', () => teilenBlatt(a));
        return H.el('div', { class: 'app-zeile' }, [z, H.el('div', { class: 'adresse' }, [H.el('a', { href: adresse(a), target: '_blank', rel: 'noopener', text: adresse(a).slice(8) }), teilen])]);
      })
    );
  }

  /* ---------- Heute ---------- */
  function heuteZeichnen(liste) {
    const box = $('heute-eintraege');
    box.replaceChildren();
    if (dbFehlt) return box.append(H.el('p', { class: 'leise', text: 'Die gemeinsame Tabelle ist noch nicht eingerichtet.' }));
    if (!liste) return box.append(H.el('p', { class: 'leise', text: 'Gerade nicht erreichbar.' }));
    if (!liste.length) return box.append(H.el('p', { class: 'leise', text: 'Heute steht nichts an.' }));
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
    $('heute-datum').textContent = new Date().toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' });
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
    init(hilfen) {
      H = hilfen;
      sortierbar($('kacheln'));
      sortierbar($('webseiten'));
      $('app-suche').addEventListener('input', filtern);
      $('zuletzt').addEventListener('contextmenu', (e) => e.preventDefault());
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
        ich.admin = !!(await rpc('sa_ist_admin'));
        merken(schluessel('admin'), ich.admin);
        kacheln();
      } catch (e) { dbFehlt = /404/.test(e.message); }
      await heuteLaden();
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
    heuteLaden() { if (ich) heuteLaden(); },
    einstellungen() { if (!ich) return; $('konto-mail').textContent = ich.email; auswahlZeichnen(); gruppenLaden(); },
    abmelden() { ich = null; $('kacheln').replaceChildren(); $('heute-eintraege').replaceChildren(); $('gruppen-liste').replaceChildren(); $('auswahl').replaceChildren(); }
  };
})();
