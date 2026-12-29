(() => {
  'use strict';
  const L = globalThis.Logic;
  const KEY = 'tagebuch.v1';
  // Angefangener, noch nicht gespeicherter Eintrag: je Account getrennt, sonst sähe ihn der nächste Account auf diesem Gerät
  const KONTO = localStorage.getItem('gruppe.tagebuch.aktiv');
  const DRAFT = 'tagebuch.entwurf' + (KONTO ? '.' + KONTO : '');
  if (KONTO) try {
    const alt = localStorage.getItem('tagebuch.entwurf');   // von vor dem Account
    if (alt) { if (!localStorage.getItem(DRAFT)) localStorage.setItem(DRAFT, alt); localStorage.removeItem('tagebuch.entwurf'); }
  } catch (e) { /* Entwurf bleibt, wo er ist */ }
  const app = document.getElementById('app');
  const SIZES = [['klein', 'Klein'], ['normal', 'Normal'], ['gross', 'Groß']];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const datumLang = (d) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const datumKurz = (d) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

  // Liste: Tag groß im Kästchen, daneben Wochentag (Jahr nur, wenn es nicht das laufende ist)
  const tagBlock = (d) => { const x = new Date(d + 'T12:00:00'); return `<b>${x.getDate()}</b>${esc(x.toLocaleDateString('de-DE', { month: 'short' }))}`; };
  const datumKopf = (d) => { const x = new Date(d + 'T12:00:00'); return x.toLocaleDateString('de-DE', { weekday: 'long' }) + (x.getFullYear() === new Date().getFullYear() ? '' : ` · ${x.getFullYear()}`); };

  /* ---------- Speicher ---------- */
  const load = () => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.entries)) {
        // alte oder kaputte Einträge dürfen die App nicht stoppen
        const entries = d.entries.filter((e) => e && typeof e === 'object').map((e) => Object.assign({}, e, { id: String(e.id), date: String(e.date || ''), title: String(e.title || ''), text: String(e.text || ''), mood: String(e.mood || '') }));
        return { entries, settings: Object.assign({ name: '', size: 'normal' }, d.settings) };
      }
    } catch (e) { /* leerer Start */ }
    return { entries: [], settings: { name: '', size: 'normal' } };
  };
  let data = load();
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { toast('Speichern ging nicht. Bitte eine Sicherung speichern.'); return false; }
  };
  const F = globalThis.Fotos;
  // Fotos erst nach dem Zeichnen einsetzen; sie liegen außerhalb der Textdaten
  const fotosZeigen = () => app.querySelectorAll('img[data-foto]').forEach(async (img) => {
    try { const b = await F.hole(img.dataset.foto); if (b) { img.src = b; img.hidden = false; } } catch (e) { /* ohne Foto weiter */ }
  });
  const draftLoad = () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch (e) { return null; } };
  const draftSave = () => { try { localStorage.setItem(DRAFT, JSON.stringify(Object.assign({}, form, { bild: undefined }))); } catch (e) { /* ohne Entwurf weiter */ } };
  let geparkt = null;   // angefangener neuer Eintrag samt Foto, solange ein anderer bearbeitet wird
  const draftClear = () => { geparkt = null; try { localStorage.removeItem(DRAFT); } catch (e) { /* egal */ } };

  /* ---------- Zustand ---------- */
  let view = { page: 'list' };   // list | detail | write | settings | print
  let search = '';
  let stimmungFilter = ''; // Filter nach Stimmung (Emoji), leer = alle
  let form = null;               // Formular beim Schreiben oder Bearbeiten
  window.gruppeBeschaeftigt = () => !!form || !!geparkt;   // Angefangenes (auch Fotos) nicht durch einen Abgleich verwerfen (gruppe.js)
  const blank = () => ({ id: null, date: L.today(), title: '', text: '', mood: '', frage: 0 });

  // beim Bearbeiten: wurde etwas geändert, das beim Verlassen verloren ginge?
  const ungesichert = () => {
    if (!form || !form.id) return false;
    const e = data.entries.find((x) => x.id === form.id);
    return !!e && (form.date !== e.date || form.title !== e.title || form.text !== e.text || form.mood !== e.mood || form.bild !== undefined);
  };
  const darfWeg = () => !ungesichert() || confirm('Deine Änderungen sind noch nicht gespeichert. Trotzdem verlassen?');
  const hatInhalt = (f) => !!(f && (String(f.title || '').trim() || String(f.text || '').trim() || f.mood || f.bild));
  const entwurfOffen = () => { const d = (form && !form.id) ? form : geparkt || draftLoad(); return d && !d.id && hatInhalt(d) ? d : null; };

  let toastTimer;
  // Meldung unten, optional mit Knopf (z. B. „Rückgängig“)
  const toast = (text, knopf, aktion) => {
    const t = document.getElementById('toast');
    t.textContent = text;
    if (knopf) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'toast-knopf'; b.textContent = knopf;
      b.addEventListener('click', () => { clearTimeout(toastTimer); t.classList.remove('an'); t.hidden = true; aktion(); });
      t.append(b);
    }
    t.hidden = false;
    t.classList.remove('an'); void t.offsetWidth; t.classList.add('an');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('an'); toastTimer = setTimeout(() => { t.hidden = true; }, 200); }, knopf ? 5000 : 3000);
  };
  const woerter = (text) => (String(text || '').trim().match(/\S+/g) || []).length;
  const woerterText = (n) => `${n} ${n === 1 ? 'Wort' : 'Wörter'}`;
  let letzteStimmung = null;

  const applySize = () => { document.documentElement.dataset.size = data.settings.size; };

  /* ---------- Seiten ---------- */
  const anzahlText = (n) => n === 0 ? '' : `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}`;

  const listeHtml = () => {
    if (!data.entries.length) {
      return '<div class="card leer"><div class="leer-bild" aria-hidden="true">✍️</div><strong>Noch keine Einträge</strong><span>Tippe unten auf „Schreiben“, dann geht’s los.</span><button type="button" class="btn fit" data-act="tab" data-to="write">Ersten Eintrag schreiben</button></div>';
    }
    const items = L.filterEntries(data.entries, { q: search, mood: stimmungFilter });
    if (!items.length) return `<p class="leer">Keine Treffer${search ? ` für „${esc(search)}“` : ''}.</p>`;
    return items.map((e, n) => `
      <button type="button" class="card eintrag" style="--i:${Math.min(n, 10)}" data-act="zeige" data-id="${esc(e.id)}">
        <span class="tagblock" aria-hidden="true">${tagBlock(e.date)}</span>
        <span class="inhalt">
          <span class="kopf"><span>${esc(datumKopf(e.date))}</span><span>${esc(e.mood)}</span></span>
          ${e.title ? `<b>${esc(e.title)}</b>` : ''}
          <span class="auszug${e.title ? '' : ' allein'}">${esc(e.text)}</span>
        ${e.foto ? `<img class="mini" data-foto="${esc(e.id)}" alt="" hidden>` : ''}
        </span>
      </button>`).join('');
  };

  // Schreib-Serie: Tage hintereinander mit mindestens einem Eintrag (heute oder gestern als Start)
  const tagIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const schreibSerie = () => {
    const tage = new Set(data.entries.map((e) => e.date));
    const d = new Date();
    if (!tage.has(tagIso(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (tage.has(tagIso(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };
  // „An diesem Tag“: Einträge vom gleichen Datum in früheren Jahren
  const anDiesemTag = () => {
    const heute = L.today();
    return data.entries.filter((e) => e.date.slice(5) === heute.slice(5) && e.date < heute)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  };
  const rueckblickHtml = () => {
    const alt = anDiesemTag();
    if (!alt.length || search) return '';
    return `<div class="card rueckblick"><small>An diesem Tag</small>
      ${alt.slice(0, 2).map((e) => `<button type="button" class="rueck-zeile" data-act="zeige" data-id="${esc(e.id)}">
        <span>${esc(new Date(e.date + 'T12:00:00').getFullYear())}</span> <b>${e.title ? esc(e.title) : '<span class="muted">(ohne Titel)</span>'}</b></button>`).join('')}</div>`;
  };

  // Jahr in Farben: eine Zeile je Monat, ein Kästchen je Tag, eingefärbt nach Stimmung
  const FARBE_STIMMUNG = { '😊': '#6fd6a0', '😌': '#7fb2ff', '😐': '#b9b3c9', '😔': '#5560b8', '😤': '#c470cf', '😴': '#8a7fb8' };
  const jahrHtml = () => {
    const jahr = L.today().slice(0, 4);
    const tage = new Map(data.entries.filter((e) => e.mood && e.date.startsWith(jahr)).map((e) => [e.date, e.mood]));
    if (!tage.size || search) return '';
    const zeilen = Array.from({ length: 12 }, (_, m) => {
      const anzahl = new Date(Number(jahr), m + 1, 0).getDate();
      const kaestchen = Array.from({ length: anzahl }, (_, t) => {
        const farbe = FARBE_STIMMUNG[tage.get(`${jahr}-${String(m + 1).padStart(2, '0')}-${String(t + 1).padStart(2, '0')}`)];
        return `<i${farbe ? ` style="background:${farbe}"` : ''}></i>`;
      }).join('');
      return `<div class="monat"><span>${new Date(Number(jahr), m, 1).toLocaleDateString('de-DE', { month: 'narrow' })}</span>${kaestchen}</div>`;
    }).join('');
    const legende = L.MOODS.map(([em, lab]) => `<span><i style="background:${FARBE_STIMMUNG[em]}"></i>${lab}</span>`).join('');
    return `<details class="card jahr"><summary>Dein ${jahr} in Farben</summary><div aria-hidden="true">${zeilen}</div><p class="legende">${legende}</p></details>`;
  };

  // ab 5 Einträgen erinnern, wenn die letzte Sicherung über 30 Tage her ist
  const sicherungFaellig = () => data.entries.length >= 5 && !(Date.now() - (Number(data.settings.gesichert) || 0) < 30 * 864e5);
  const pageList = () => `
    <h1>Tagebuch</h1>
    <p class="sub">${[anzahlText(data.entries.length) || 'Dein Tagebuch ist noch leer', schreibSerie() > 1 ? `${schreibSerie()} Tage in Folge geschrieben` : ''].filter(Boolean).join(' · ')}</p>
    ${!search && entwurfOffen() ? `<button type="button" class="card hinweis" data-act="tab" data-to="write"><b>Angefangener Eintrag</b><span>Weiterschreiben →</span></button>` : ''}
    ${!search && sicherungFaellig() ? '<button type="button" class="card hinweis" data-act="tab" data-to="settings"><b>Zeit für eine Sicherung</b><span>Deine Fotos liegen nur auf diesem Gerät →</span></button>' : ''}
    ${wocheStimmungHtml()}
    ${rueckblickHtml()}
    ${jahrHtml()}
    ${search || data.entries.some((e) => e.date === L.today()) ? '' : `<button type="button" class="card frage" data-act="frageStart"><small>Frage des Tages</small><b>${esc(L.frageFuer(L.today()))}</b><span>Antworten</span></button>`}
    ${data.entries.length ? `<div class="stimm-filter" role="group" aria-label="Nach Stimmung filtern">${L.MOODS.map(([em, lab]) => `<button type="button" class="chip${stimmungFilter === em ? ' an' : ''}" data-act="stimm" data-mood="${em}" aria-pressed="${stimmungFilter === em}" aria-label="${esc(lab)}">${em}</button>`).join('')}</div>` : ''}
    ${data.entries.length ? `<div class="suche"><input type="search" id="suche" placeholder="Einträge durchsuchen" value="${esc(search)}" aria-label="Einträge durchsuchen"><button type="button" class="btn ghost" data-act="tab" data-to="print" aria-label="Zusammenfassung drucken">Drucken</button></div>` : ''}
    <div class="liste" id="liste">${listeHtml()}</div>`;

  const blaettern = (id) => {
    const l = L.sortEntries(data.entries), i = l.findIndex((x) => x.id === id);
    const knopf = (x, text) => x ? `<button type="button" class="btn ghost fit" data-act="zeige" data-id="${esc(x.id)}">${text}</button>` : '<span></span>';
    return l.length > 1 ? `<nav class="blaettern" aria-label="Blättern">${knopf(l[i + 1], '← Älter')}${knopf(l[i - 1], 'Neuer →')}</nav>` : '';
  };

  // Kurzer schöner Abschluss nach dem Schreiben
  const frischHtml = () => {
    const n = schreibSerie();
    return `<div class="frisch"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M15 24.5l6.5 6.5L33.5 18" pathLength="1"/></svg><p><b>Festgehalten</b><span>${n > 1 ? `${n} Tage in Folge geschrieben` : 'Schön, dass du dir die Zeit genommen hast'}</span></p></div>`;
  };
  const pageDetail = () => {
    const e = data.entries.find((x) => x.id === view.id);
    if (!e) { view = { page: 'list' }; return pageList(); }
    return `
      <button type="button" class="zurueck" data-act="tab" data-to="list">← Alle Einträge</button>
      ${view.frisch ? frischHtml() : ''}
      <article class="card blatt">
        <div class="datum">${esc(datumLang(e.date))}${e.mood ? ' ' + esc(e.mood) : ''}</div>
        ${e.title ? `<h1 class="titel">${esc(e.title)}</h1>` : ''}
        ${e.foto ? `<img class="foto" data-foto="${esc(e.id)}" alt="Foto zum Eintrag" hidden>` : ''}
        <div class="text">${esc(e.text)}</div>
      </article>
      <div class="row">
        <button type="button" class="btn fit" data-act="bearbeiten" data-id="${esc(e.id)}">Bearbeiten</button>
        <button type="button" class="btn danger fit" data-act="loeschen" data-id="${esc(e.id)}">Löschen</button>
      </div>
      ${blaettern(e.id)}`;
  };

  const pageWrite = () => {
    const f = form;
    const neu = !f.id;
    return `
      <h1>${neu ? 'Neuer Eintrag' : 'Eintrag bearbeiten'}</h1>
      <label for="datum">Datum</label>
      <input type="date" id="datum" data-feld="date" value="${esc(f.date)}">
      ${neu && hatInhalt(f) && f.date < L.today() ? `<p class="hinweis-datum">Angefangen für ${esc(datumKurz(f.date))}. <button type="button" class="zurueck" data-act="heuteDatum">Auf heute setzen</button></p>` : ''}
      <label for="titel">Titel (optional)</label>
      <input id="titel" data-feld="title" value="${esc(f.title)}" maxlength="120" placeholder="Zum Beispiel: Ein guter Tag">
      <h2>Stimmung</h2>
      <div class="chips">${L.MOODS.map(([em, lab]) =>
        `<button type="button" class="chip stimmung${letzteStimmung === em && f.mood === em ? ' pop' : ''}" data-act="stimmung" data-wert="${em}" aria-pressed="${f.mood === em}" aria-label="${lab}" title="${lab}">${em}</button>`).join('')}</div>
      <label for="text">Text</label>
      ${neu && !f.text.includes(L.frageFuer(L.today(), f.frage || 0)) ? `<div class="frage-zeile"><button type="button" class="frage-text" data-act="frageNehmen" id="frage">${esc(L.frageFuer(L.today(), f.frage || 0))}</button><button type="button" class="chip" data-act="frageAndere" aria-label="Andere Frage">↻</button></div>` : ''}
      <textarea id="text" data-feld="text" rows="9" placeholder="Was war heute?">${esc(f.text)}</textarea>
      <p class="woerter" id="woerter" aria-live="off"><span>${woerterText(woerter(f.text))}</span><span class="tastatur"> · Strg/⌘ + Enter speichert</span></p>
      <h2>Foto</h2>
      <div class="foto-feld">${f.bild || f.fotoDa
        ? `<img class="foto"${f.bild ? ` src="${f.bild}"` : ` data-foto="${esc(f.id)}" hidden`} alt="Foto zum Eintrag"><div class="row"><button type="button" class="btn ghost fit" data-act="fotoWahl">Anderes Foto</button><button type="button" class="btn danger fit" data-act="fotoWeg">Foto entfernen</button></div>`
        : '<button type="button" class="btn ghost" data-act="fotoWahl">Foto hinzufügen</button><p class="muted small">Bleibt nur auf diesem Gerät.</p>'}</div>
      <p class="fehler" id="fehler" role="alert"></p>
      <button type="button" class="btn" data-act="speichern">Speichern</button>
      ${neu
        ? '<button type="button" class="btn ghost" data-act="verwerfen">Verwerfen</button>'
        : '<button type="button" class="btn ghost" data-act="abbrechen">Abbrechen</button>'}`;
  };

  const pageSettings = () => `
    <h1>Einstellungen</h1>
    <label for="name">Dein Name (steht oben in der Zusammenfassung)</label>
    <input id="name" data-set="name" value="${esc(data.settings.name)}" maxlength="60" placeholder="Zum Beispiel: Luisa">
    <h2>Schriftgröße</h2>
    <div class="chips">${SIZES.map(([k, l]) =>
      `<button type="button" class="chip" data-act="groesse" data-wert="${k}" aria-pressed="${data.settings.size === k}">${l}</button>`).join('')}</div>
    <h2>Sicherung</h2>
    <div class="card karte">
      <p class="muted small">Der Text liegt in deinem Account in der Cloud. Fotos bleiben nur auf diesem Gerät. Eine Sicherung enthält beides.</p>
      <button type="button" class="btn" data-act="exportieren">Sicherung speichern (${data.entries.length} ${data.entries.length === 1 ? 'Eintrag' : 'Einträge'})</button>
      <button type="button" class="btn ghost" data-act="importieren">Sicherung laden</button>
    </div>
    <h2>Alles löschen</h2>
    <button type="button" class="btn danger" data-act="alleLoeschen">Alle Einträge löschen</button>`;

  const druckHtml = () => {
    // Älteste zuerst, wie ein Buch
    const liste = L.filterEntries(data.entries, { from: view.from, to: view.to }).reverse();
    const name = data.settings.name.trim();
    const zeitraum = liste.length
      ? `${datumKurz(liste[0].date)} bis ${datumKurz(liste[liste.length - 1].date)}`
      : '';
    const kopf = `<div class="kopf-druck">
        <h1>Mein Tagebuch${name ? ' von ' + esc(name) : ''}</h1>
        <div class="meta">${anzahlText(liste.length) || 'Keine Einträge'}${zeitraum ? ' · ' + zeitraum : ''}</div>
      </div>`;
    if (!liste.length) return `<div id="druck" class="druck">${kopf}<p>Keine Einträge in diesem Zeitraum.</p></div>`;
    return `<div id="druck" class="druck">${kopf}${liste.map((e) => `
      <article>
        <div class="meta">${esc(datumLang(e.date))}${e.mood ? ' ' + esc(e.mood) : ''}</div>
        ${e.title ? `<h3>${esc(e.title)}</h3>` : ''}
        ${e.foto ? `<img class="foto" data-foto="${esc(e.id)}" alt="" hidden>` : ''}
        <div class="text">${esc(e.text)}</div>
      </article>`).join('')}</div>`;
  };

  const pagePrint = () => `
    <button type="button" class="zurueck nur-bildschirm" data-act="tab" data-to="list">← Zurück</button>
    <h1 class="nur-bildschirm">Zusammenfassung</h1>
    <div class="nur-bildschirm">
      <p class="sub">Zeitraum wählen (leer lassen für alles), dann drucken oder als PDF sichern.</p>
      <div class="row">
        <div class="grow"><label for="von">Von</label><input type="date" id="von" data-druck="from" value="${esc(view.from || '')}"></div>
        <div class="grow"><label for="bis">Bis</label><input type="date" id="bis" data-druck="to" value="${esc(view.to || '')}"></div>
      </div>
      <button type="button" class="btn" data-act="drucken">Drucken / als PDF sichern</button>
    </div>
    <div id="druckBereich">${druckHtml()}</div>`;

  // Die letzten 7 Tage als Stimmungsleiste: Emoji je Tag, · wenn nichts geschrieben wurde
  function wocheStimmungHtml() {
    if (!data.entries.length) return '';
    const heute = L.today();
    const tage = []; let voll = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(heute + 'T12:00:00'); d.setDate(d.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const e = data.entries.filter((x) => x.date === k && x.mood).pop();   // zweiter Eintrag am Tag: die Stimmung zählt trotzdem
      const da = data.entries.some((x) => x.date === k); if (da) voll++;
      tage.push(`<span class="wt${i ? '' : ' heute'}${da ? ' da' : ''}" title="${esc(datumKopf(k))}"><small>${i ? d.toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2) : 'heute'}</small><i>${e ? esc(e.mood) : da ? '✓' : ''}</i></span>`);
    }
    return `<div class="card woche"><p><b>Deine Woche</b><span>${voll} von 7 Tagen</span></p><div class="wochen-stimmung" aria-hidden="true">${tage.join('')}</div></div>`;
  }
  const pages = { list: pageList, detail: pageDetail, write: pageWrite, settings: pageSettings, print: pagePrint };

  // Die untere Leiste bleibt stehen und wird nur in ihren Markierungen aktualisiert
  const tabs = document.getElementById('tabs');
  const nav = () => {
    const tab = view.page === 'write' ? 'write' : view.page === 'settings' ? 'settings' : 'list';
    tabs.querySelectorAll('[data-to]').forEach((b) => {
      if (b.dataset.to === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  };

  const render = () => { app.classList.remove('rein'); app.innerHTML = pages[view.page](); nav(); letzteStimmung = null; fotosZeigen(); };
  // Seitenwechsel: Inhalt blendet weich ein
  const go = (page, extra) => { app.inert = false; view = Object.assign({ page }, extra); render(); void app.offsetWidth; app.classList.add('rein'); window.scrollTo(0, 0); };

  /* ---------- Aktionen ---------- */
  const startNeu = () => {
    // halbfertiger Eintrag samt Foto aus dieser Sitzung, sonst der gemerkte Entwurf
    form = entwurfOffen() || blank();
    go('write');
  };

  let speichert = false;
  const speichern = async () => {
    if (speichert || !form) return; // Doppeltipp legt sonst zwei Einträge an
    const eintrag = {
      date: form.date,
      title: String(form.title || '').trim().slice(0, 120),
      text: form.text,
      mood: form.mood,
    };
    const fehler = L.validate(eintrag);
    if (fehler) { document.getElementById('fehler').textContent = fehler; return; }

    const vorher = JSON.stringify(data.entries);
    let e = form.id ? data.entries.find((x) => x.id === form.id) : null;
    const neu = !e;
    const id = e ? e.id : L.uid();
    const f = form;
    speichert = true;
    try {
      if (f.bild) await F.setze(id, f.bild);
      else if (!f.fotoDa && e && e.foto) await F.weg(id);
    } catch (err) {
      document.getElementById('fehler').textContent = 'Das Foto ließ sich nicht speichern. Vielleicht ist der Speicher voll. Ohne Foto geht es.';
      return;
    } finally { speichert = false; }
    eintrag.foto = !!(f.bild || f.fotoDa);
    if (e) Object.assign(e, eintrag, { updated: Date.now() });
    else { e = Object.assign({ id, created: Date.now() }, eintrag); data.entries.push(e); }

    if (!save()) { data.entries = JSON.parse(vorher); return; }
    if (neu) draftClear();
    form = null;
    // Gespeichert ist schon. Der Haken im Knopf läuft kurz, so lange ist die Seite gesperrt.
    const knopf = app.querySelector('[data-act="speichern"]');
    const weiter = () => { app.inert = false; if (view.page === 'write' && !form) go('detail', { id: e.id, frisch: neu }); if (!neu) toast('Gespeichert'); };
    if (!window.Feinschliff || !knopf) return weiter();
    app.inert = true;
    Feinschliff.ring(knopf).haken(200);
    setTimeout(weiter, 620);
  };

  const gesichert = () => { data.settings.gesichert = Date.now(); save(); };

  const exportieren = async () => {
    const name = `tagebuch-sicherung-${L.today()}.json`;
    // Fotos kommen mit in die Datei, sonst wären sie bei einem neuen Handy weg
    const mitBild = await Promise.all(data.entries.map(async (e) => {
      if (!e.foto) return e;
      const bild = await F.hole(e.id).catch(() => null);
      return bild ? Object.assign({}, e, { bild }) : e;
    }));
    const text = JSON.stringify(L.backupObject(mitBild, data.settings.name), null, 2);
    const file = new File([text], name, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        gesichert();
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    gesichert();
    toast('Sicherung gespeichert');
  };

  /* ---------- Ereignisse ---------- */
  const klick = (ev) => {
    const t = ev.target.closest('[data-act]');
    if (!t) return;
    const id = t.dataset.id;
    switch (t.dataset.act) {
      case 'tab': {
        const to = t.dataset.to;
        if (to === 'write' && view.page === 'write') return;
        if (!darfWeg()) return;
        if (form && form.id) form = null;
        if (to === 'write') return startNeu();
        if (to === 'print') return go('print', { from: '', to: '' });
        return go(to);
      }
      case 'stimm': stimmungFilter = stimmungFilter === t.dataset.mood ? '' : t.dataset.mood; render(); break;
      case 'zeige':
        return go('detail', { id });
      case 'heuteDatum': form.date = L.today(); draftSave(); return render();
      case 'bearbeiten': {
        const e = data.entries.find((x) => x.id === id);
        if (!e) return;
        if (form && !form.id) geparkt = form;
        form = { id: e.id, date: e.date, title: e.title, text: e.text, mood: e.mood, fotoDa: !!e.foto };
        return go('write');
      }
      case 'fotoWahl': return document.getElementById('fotoDatei').click();
      case 'fotoWeg': form.bild = ''; form.fotoDa = false; return render();
      case 'frageAndere':
        form.frage = (form.frage || 0) + 1;
        document.getElementById('frage').textContent = L.frageFuer(L.today(), form.frage);
        return draftSave();
      case 'frageStart': startNeu(); /* falls through */
      case 'frageNehmen': {
        const q = L.frageFuer(L.today(), form.frage || 0);
        if (!form.text.includes(q)) form.text = (form.text.trim() ? form.text.trimEnd() + '\n\n' : '') + q + '\n';
        draftSave(); render();
        const feld = document.getElementById('text');
        feld.focus(); feld.setSelectionRange(feld.value.length, feld.value.length);
        return;
      }
      case 'loeschen': {
        if (!confirm('Diesen Eintrag wirklich löschen?')) return;
        const weg = data.entries.find((x) => x.id === id);
        data.entries = data.entries.filter((x) => x.id !== id);
        save();
        go('list');
        // Foto erst entfernen, wenn „Rückgängig“ nicht mehr möglich ist
        if (weg && weg.foto) setTimeout(() => { if (!data.entries.some((x) => x.id === weg.id)) F.weg(weg.id).catch(() => {}); }, 6000);
        return toast('Eintrag gelöscht', 'Rückgängig', () => {
          if (weg && !data.entries.some((x) => x.id === weg.id)) { data.entries.push(weg); save(); }
          go('detail', { id });
        });
      }
      case 'stimmung':
        form.mood = form.mood === t.dataset.wert ? '' : t.dataset.wert;
        if (!form.id) draftSave();
        render();
        letzteStimmung = form.mood;
        { const b = app.querySelector(`.stimmung[data-wert="${form.mood}"]`); if (b) b.classList.add('pop'); }
        return;
      case 'speichern':
        return speichern();
      case 'abbrechen': {
        if (!darfWeg()) return;
        const zurueck = form.id;
        form = null;
        return go('detail', { id: zurueck });
      }
      case 'verwerfen':
        if (form.text.trim() && !confirm('Den angefangenen Text verwerfen?')) return;
        draftClear();
        form = null;
        return go('list');
      case 'groesse':
        data.settings.size = t.dataset.wert;
        applySize();
        save();
        return render();
      case 'exportieren':
        return exportieren();
      case 'importieren':
        return document.getElementById('datei').click();
      case 'alleLoeschen': {
        if (!data.entries.length) return toast('Es gibt nichts zu löschen.');
        if (!confirm(`Wirklich alle ${data.entries.length} Einträge löschen, auch im Account?`)) return;
        if (!confirm('Das lässt sich nicht rückgängig machen. Ganz sicher?')) return;
        const weg = data.entries;
        data.entries = [];
        save();
        draftClear(); form = null;
        // nur die Fotos dieses Accounts, andere Accounts auf dem Gerät behalten ihre
        weg.forEach((e) => { if (e.foto) F.weg(e.id).catch(() => {}); });
        toast('Alle Einträge gelöscht');
        return go('settings');
      }
      case 'drucken':
        return window.print();
    }
  };
  app.addEventListener("click", klick);
  document.getElementById("tabs").addEventListener("click", klick);

  // Eingaben ohne komplettes Neuzeichnen, damit die Tastatur offen bleibt
  app.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.id === 'suche') {
      search = t.value;
      document.getElementById('liste').innerHTML = listeHtml(); fotosZeigen();
      return;
    }
    if (t.dataset.feld && form) {
      form[t.dataset.feld] = t.value;
      if (!form.id) draftSave();
      if (t.dataset.feld === 'text') { const w = document.getElementById('woerter'); if (w) w.firstChild.textContent = woerterText(woerter(t.value)); }
      return;
    }
    if (t.dataset.set === 'name') {
      data.settings.name = t.value;
      save();
      return;
    }
    if (t.dataset.druck && view.page === 'print') {
      view[t.dataset.druck] = t.value;
      document.getElementById('druckBereich').innerHTML = druckHtml(); fotosZeigen();
    }
  });

  // Tastatur beim Schreiben: Strg/⌘ + Enter speichert, Enter im Titel springt zum Text
  app.addEventListener('keydown', (ev) => {
    if (!form || view.page !== 'write') return;
    if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); speichern(); return; }
    if (ev.key === 'Enter' && ev.target.id === 'titel') { ev.preventDefault(); document.getElementById('text').focus(); }
  });

  document.getElementById('fotoDatei').addEventListener('change', async (ev) => {
    const datei = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!datei || !form) return;
    try { const bild = await F.verkleinern(datei); if (form) { form.bild = bild; render(); } }
    catch (e) { toast(e.message || 'Das Bild konnte nicht gelesen werden.'); }
  });

  // Sicherung laden
  document.getElementById('datei').addEventListener('change', async (ev) => {
    const input = ev.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    try {
      const back = L.parseBackup(await file.text());
      const zusammen = L.mergeEntries(data.entries, back.entries);
      const neu = zusammen.length - data.entries.length;
      if (!neu) { toast('Keine neuen Einträge in dieser Sicherung.'); return; }
      if (!confirm(`${neu === 1 ? '1 neuen Eintrag' : `${neu} neue Einträge`} übernehmen? Deine vorhandenen Einträge bleiben unverändert.`)) return;
      const da = new Set(data.entries.map((e) => e.id));
      for (const e of zusammen) {
        if (da.has(e.id)) continue;
        const bild = e.bild;
        delete e.bild;
        if (bild) { try { await F.setze(e.id, bild); e.foto = true; } catch (err) { /* Eintrag auch ohne Foto behalten */ } }
      }
      const vorher = data.entries, nameVorher = data.settings.name;
      data.entries = zusammen;
      if (!data.settings.name && back.name) data.settings.name = back.name;
      if (!save()) { data.entries = vorher; data.settings.name = nameVorher; return; }   // passt nicht in den Speicher: nicht als übernommen melden
      toast(`${neu} ${neu === 1 ? 'Eintrag' : 'Einträge'} übernommen`);
      render();
    } catch (e) {
      toast(e.message || 'Die Datei konnte nicht gelesen werden.');
    }
  });

  applySize();
  render();
  // neuer Tag: Frage des Tages, Serie und Rückblick neu zeichnen
  let gezeigtAm = L.today();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || gezeigtAm === L.today()) return;
    const alt = gezeigtAm;
    gezeigtAm = L.today();
    // Über Nacht offenes leeres Formular: Datum mitnehmen, sonst landet der Eintrag beim Vortag
    if (view.page === 'write' && form && !form.id && form.date === alt && !hatInhalt(form)) { form.date = gezeigtAm; render(); }
    else if (view.page === 'list') render();
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
