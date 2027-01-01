/* Rauchfrei: Zigaretten zählen, Höchstgrenze einhalten, Suchtdruck aushalten.
   Alle Daten bleiben lokal auf dem Gerät (localStorage). */
(() => {
  'use strict';

  const KEY = 'rauchfrei.v1';
  const NEWS_ID = '2027-01-01-fluessig';
  const NEWS_KEY = 'rauchfrei.news';
  const NEWS = [
    'Flüssiger: Der Hintergrund läuft beim Scrollen und Tippen weiter, ohne zu stocken.',
    'Unter Fortschritt steht jetzt groß, wie viel du gespart hast.',
    'Bei der Erholung siehst du sofort, welcher Schritt als Nächstes kommt.',
    'Hast du den Suchtdruck ausgehalten, zeichnet sich ein Haken. Das Aussehen ist ruhiger, mit einer Leuchtfarbe.',
  ];
  const AUSLOESER = ['Stress', 'Kaffee', 'Pause', 'Langeweile', 'Alkohol', 'Nach dem Essen', 'Gesellschaft', 'Gewohnheit'];
  const TIPPS = [
    'Trink ein großes Glas Wasser, langsam.',
    'Geh 5 Minuten raus, frische Luft, zügig.',
    '10 Liegestütze oder 20 Kniebeugen. Dein Körper dankt es dir.',
    'Zähne putzen. Danach schmeckt Rauch scheußlich.',
    'Kau Kaugummi oder iss etwas Knackiges, Apfel oder Möhre.',
    'Schreib auf, warum du aufhören willst. Dann lies deine Gründe.',
    'Ruf jemanden an oder schreib eine Nachricht.',
    'Wasch dir Hände und Gesicht mit kaltem Wasser.',
    'Der Drang dauert meist 3 bis 5 Minuten. Du bist schon mittendrin.',
  ];
  const MEILEN = [
    [20 / 60, '20 Minuten', 'Puls und Blutdruck beruhigen sich.'],
    [8, '8 Stunden', 'Kohlenmonoxid im Blut sinkt, mehr Sauerstoff kommt an.'],
    [24, '1 Tag', 'Das Risiko für einen Herzinfarkt beginnt zu sinken.'],
    [48, '2 Tage', 'Geruch und Geschmack werden besser.'],
    [72, '3 Tage', 'Atmen fällt leichter, die Bronchien entspannen sich.'],
    [24 * 14, '2 Wochen', 'Kreislauf und Lungenfunktion verbessern sich spürbar.'],
    [24 * 30, '1 Monat', 'Weniger Husten, mehr Ausdauer.'],
    [24 * 365, '1 Jahr', 'Das Risiko für Herzkrankheiten ist etwa halbiert.'],
  ];
  const MIN_PRO_ZIG = 11; // grobe Schätzung gewonnener Lebenszeit je nicht gerauchter Zigarette
  const RING_U = 2 * Math.PI * 52;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addTage = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const eur = (n) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const uhr = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const tageZwischen = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);

  /* ---------- Daten ---------- */
  function neu() {
    return { v: 1, eingerichtet: false, start: dkey(), startZeit: Date.now(), vorher: 20, limit: 10, auto: false, schritt: 1, tage: 7,
      preis: 9, packung: 20, log: [], lust: 0, gruende: [], wuensche: [], planStart: '' };
  }
  // Kaputte Einträge (z. B. aus einer fremden Sicherungsdatei) dürfen die App nicht lahmlegen
  function saeubern(d) {
    d.log = d.log.filter((e) => e && Number.isFinite(e.t));
    d.gruende = Array.isArray(d.gruende) ? d.gruende.filter((g) => typeof g === 'string') : [];
    d.wuensche = Array.isArray(d.wuensche) ? d.wuensche.filter((w) => w && typeof w.name === 'string' && w.preis > 0) : [];
    return d;
  }
  function laden() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.log)) return saeubern({ ...neu(), ...d });
    } catch (e) { /* kaputte Daten: neu anfangen */ }
    return neu();
  }
  let db = laden();
  const speichern = () => localStorage.setItem(KEY, JSON.stringify(db));

  const anzahl = (k) => db.log.filter((e) => dkey(new Date(e.t)) === k).length;
  // Beginn der Automatik; getrennt vom Start der App, damit der Fortschritt beim Ändern des Plans bleibt
  const planStart = () => db.planStart || db.start;
  // Höchstgrenze eines Tages (mit Automatik sinkt sie ab dem Starttag)
  function grenze(k) {
    if (!db.auto) return db.limit;
    const stufen = Math.floor(Math.max(0, tageZwischen(planStart(), k)) / Math.max(1, db.tage));
    return Math.max(0, db.limit - stufen * db.schritt);
  }
  // Wie viel vom Tag ist rum (Wachzeit 7 bis 23 Uhr), damit „gespart“ morgens nicht übertreibt
  const wach = (d) => Math.min(1, Math.max(0, (d.getHours() + d.getMinutes() / 60 - 7) / 16));
  function tagesanteil(k) {
    const bis = k === dkey() ? wach(new Date()) : 1;
    // Am ersten Tag zählt nur die Zeit ab dem Start, sonst „spart“ man Zigaretten von vor der App
    const start = new Date(db.startZeit);
    return k === db.start && dkey(start) === k ? Math.max(0, bis - wach(start)) : bis;
  }
  const stueck = () => db.preis / Math.max(1, db.packung);
  function weniger() {
    let s = 0;
    const tage = Math.max(0, tageZwischen(db.start, dkey()));
    for (let i = 0; i <= tage; i++) {
      const k = dkey(addTage(new Date(db.start + 'T12:00'), i));
      s += db.vorher * tagesanteil(k) - anzahl(k);
    }
    return Math.max(0, Math.round(s));
  }
  // Tage in Folge, an denen die Grenze eingehalten wurde (heute zählt, solange die Grenze hält)
  function serie() {
    let n = 0;
    for (let i = 0; i < 3650; i++) {
      const k = dkey(addTage(new Date(), -i));
      if (k < db.start) break;
      const c = anzahl(k);
      if (c > grenze(k)) break;
      n++;
    }
    return n;
  }
  function seitLetzter() {
    const last = db.log.length ? Math.max(...db.log.map((e) => e.t)) : db.startZeit;
    return Date.now() - last;
  }
  // Längste Pause zwischen zwei Zigaretten (die laufende zählt mit)
  function rekord() {
    const t = db.log.map((e) => e.t).sort((a, b) => a - b);
    let max = seitLetzter();
    for (let i = 1; i < t.length; i++) max = Math.max(max, t[i] - t[i - 1]);
    return max;
  }
  function dauer(ms) {
    const min = Math.floor(ms / 60000);
    const h = Math.floor(min / 60);
    const tage = Math.floor(h / 24);
    if (tage >= 1) return `${tage} ${tage === 1 ? 'Tag' : 'Tage'}${h % 24 ? ` ${h % 24} Std` : ''}`;
    if (h >= 1) return `${h} Std${min % 60 ? ` ${min % 60} Min` : ''}`;
    return `${min} Min`;
  }

  /* ---------- Riskante Uhrzeiten ---------- */
  // Aus den letzten 60 Tagen: Stunden, in denen du am häufigsten rauchst. Erst ab 10 Einträgen an 3 Tagen, sonst ist es Zufall.
  function stunden() {
    const ab = Date.now() - 60 * 864e5;
    const eintraege = db.log.filter((e) => e.t >= ab);
    const proStunde = Array(24).fill(0);
    eintraege.forEach((e) => { proStunde[new Date(e.t).getHours()]++; });
    return { eintraege, proStunde, genug: eintraege.length >= 10 && new Set(eintraege.map((e) => dkey(new Date(e.t)))).size >= 3 };
  }
  function riskant() {
    const { eintraege, proStunde, genug } = stunden();
    if (!genug) return [];
    const schnitt = eintraege.length / Math.max(1, proStunde.filter(Boolean).length);
    return proStunde.map((n, h) => ({ h, n })).filter((x) => x.n >= 3 && x.n >= schnitt).sort((a, b) => b.n - a.n).slice(0, 3)
      .map((x) => {
        const gruende = {};
        eintraege.forEach((e) => { if (e.g && new Date(e.t).getHours() === x.h) gruende[e.g] = (gruende[e.g] || 0) + 1; });
        const grund = Object.entries(gruende).sort((a, b) => b[1] - a[1])[0];
        return { ...x, grund: grund ? grund[0] : '' };
      }).sort((a, b) => a.h - b.h);
  }
  const fenster = (h) => `${h} bis ${h === 23 ? 0 : h + 1} Uhr`;
  function renderRisiko() {
    const n = new Date();
    const min = n.getHours() * 60 + n.getMinutes();
    const r = riskant();
    // Warnung ab 20 Minuten vorher bis zum Ende der Stunde
    const jetzt = r.find((x) => min >= x.h * 60 - 20 && min < (x.h + 1) * 60);
    $('risiko').hidden = !jetzt;
    if (jetzt) $('risiko-text').textContent = `${min < jetzt.h * 60 ? 'Gleich kommt' : 'Das ist'} eine schwierige Zeit für dich: ${fenster(jetzt.h)}${jetzt.grund ? `, oft wegen „${jetzt.grund}“` : ''}. Nimm dir jetzt schon etwas anderes vor.`;
    const { proStunde, genug } = stunden();
    const max = Math.max(1, ...proStunde);
    $('uhr-chart').hidden = !genug;
    $('uhr-chart').innerHTML = proStunde.map((z, h) => `<div title="${fenster(h)}: ${z}"><i class="${r.some((x) => x.h === h) ? 'heiss' : ''}" style="height:${Math.max(3, (z / max) * 100)}%"></i><span>${h % 6 === 0 ? h : ''}</span></div>`).join('');
    $('uhr-text').innerHTML = genug
      ? (r.length ? r.map((x) => `<div class="uhr-zeile"><b>${fenster(x.h)}</b><span>${x.n}×${x.grund ? ` · ${esc(x.grund)}` : ''}</span></div>`).join('') : 'Keine Uhrzeit sticht heraus.')
      : '<span style="color:var(--muted)">Nach etwa 10 Einträgen an 3 verschiedenen Tagen siehst du hier deine schwierigen Uhrzeiten.</span>';
    $('btn-uhr-kal').hidden = !r.length;
  }
  $('risiko-lust').addEventListener('click', () => lustStart());
  $('btn-uhr-kal').addEventListener('click', () => {
    window.kalenderTermine(riskant().map((x) => {
      const start = new Date(); start.setHours(x.h, 0, 0, 0);
      if (start < new Date()) start.setDate(start.getDate() + 1);
      return { titel: 'Durchhalten', start, minuten: 15, alarme: [10], regel: 'FREQ=DAILY;COUNT=30', notiz: 'Erinnerung aus Rauchfrei, 30 Tage lang. Trink ein Glas Wasser oder geh kurz raus.' };
    }), 'Rauchfrei Erinnerungen');
  });

  /* ---------- Belohnungen ---------- */
  // Wünsche: { id, name, preis, da? } – „da“ = eingelöst am. Guthaben = gespart minus eingelöste Wünsche.
  const guthaben = () => weniger() * stueck() - db.wuensche.filter((w) => w.da).reduce((s, w) => s + w.preis, 0);
  function renderBelohnungen() {
    const g = Math.max(0, guthaben());
    $('b-guthaben').textContent = eur(g);
    const offen = db.wuensche.filter((w) => !w.da).sort((a, b) => a.preis - b.preis);
    const da = db.wuensche.filter((w) => w.da).sort((a, b) => b.da.localeCompare(a.da));
    const proTag = Math.max(0, db.vorher - grenze(dkey())) * stueck();
    $('wuensche').innerHTML = (offen.map((w) => {
      const reicht = g >= w.preis;
      const rest = proTag > 0 ? Math.ceil((w.preis - g) / proTag) : 0;
      return `<div class="wunsch${reicht ? ' reicht' : ''}" data-w="${esc(w.id)}"><div class="w-kopf"><b>${esc(w.name)}</b><span>${eur(w.preis)}</span><button data-act="weg" aria-label="${esc(w.name)} entfernen">✕</button></div>
        <div class="balken"><i style="width:${Math.min(100, (g / w.preis) * 100)}%"></i></div>
        ${reicht ? '<button class="cta klein-cta" data-act="ja">🎁 Gönn ich mir</button>' : `<small>Noch ${eur(w.preis - g)}${rest ? `, bei deinem Plan etwa ${rest} ${rest === 1 ? 'Tag' : 'Tage'}` : ''}</small>`}</div>`;
    }).join('') || '<p class="hint" style="margin-top:0">Was willst du dir vom gesparten Geld gönnen? Trag einen Wunsch mit Preis ein.</p>')
      + da.map((w) => `<div class="wunsch erfuellt" data-w="${esc(w.id)}"><div class="w-kopf"><b>✓ ${esc(w.name)}</b><span>${eur(w.preis)}</span><button data-act="zurueck" aria-label="${esc(w.name)} zurücknehmen">↺</button></div></div>`).join('');
  }
  $('form-wunsch').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('w-name').value.trim().slice(0, 60);
    let eingabe = $('w-preis').value.trim().replace(/\s|€/g, '');
    if (eingabe.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(eingabe)) eingabe = eingabe.replace(/\./g, ''); // „1.200“ sind zwölfhundert
    const preis = parseFloat(eingabe.replace(',', '.'));
    if (!name) { $('w-name').focus(); return; }
    if (!(preis > 0)) { toast('Bitte einen Preis eintragen'); $('w-preis').focus(); return; }
    db.wuensche.push({ id: Date.now().toString(36), name, preis: Math.round(preis * 100) / 100 });
    $('w-name').value = ''; $('w-preis').value = '';
    speichern(); render(); toast('Wunsch eingetragen 🎁');
  });
  $('wuensche').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const w = db.wuensche.find((x) => x.id === b.closest('[data-w]').dataset.w);
    const act = b.dataset.act;
    if (act === 'ja') { w.da = dkey(); toast(`Verdient! Viel Freude mit: ${w.name}`, () => { delete w.da; speichern(); render(); }); }
    else if (act === 'zurueck') delete w.da;
    else {
      const i = db.wuensche.indexOf(w);
      db.wuensche.splice(i, 1);
      toast('Wunsch entfernt', () => { db.wuensche.splice(i, 0, w); speichern(); render(); });
    }
    speichern(); render();
  });

  /* ---------- Heute ---------- */
  function renderHeute() {
    const k = dkey();
    const c = anzahl(k);
    const g = grenze(k);
    $('datum').textContent = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    $('heute-zahl').textContent = c;
    $('heute-von').textContent = `von ${g} erlaubt`;
    const anteil = g === 0 ? (c === 0 ? 0 : 1) : Math.min(1, c / g);
    $('ring-fg').style.strokeDashoffset = String(RING_U * (1 - anteil));
    const hero = $('hero');
    hero.classList.toggle('over', c > g);
    hero.classList.toggle('warn', c <= g && g > 0 && c >= g * 0.7);
    const n = Math.max(g, c);
    $('zigs').innerHTML = Array.from({ length: Math.min(n, 60) }, (_, i) =>
      `<span class="zig ${i < c ? (i >= g ? 'ueber' : 'an') : ''}"></span>`).join('');
    const rest = g - c;
    $('hero-satz').textContent = c > g
      ? `${c - g} über der Grenze. Morgen neu, ein schlechter Tag ist kein Rückfall.`
      : c === 0 ? (g === 0 ? 'Heute rauchfrei. Genau so.' : `Noch keine heute. Bis zu ${g} wären erlaubt, weniger ist besser.`)
      : rest === 0 ? 'Grenze erreicht. Ab jetzt keine mehr.'
      : `Noch ${rest} erlaubt. Jede, die du auslässt, zählt.`;
    $('k-seit').textContent = dauer(seitLetzter());
    $('k-rekord').textContent = db.log.length < 2 ? '' : seitLetzter() >= rekord() ? 'Das ist dein Rekord' : `Rekord: ${dauer(rekord())}`;
    const std = seitLetzter() / 3600000;
    const i = MEILEN.findIndex(([s]) => std < s);
    $('naechster').hidden = i < 0;
    if (i >= 0) {
      const [ziel, name, text] = MEILEN[i];
      const von = i ? MEILEN[i - 1][0] : 0;
      $('n-name').textContent = `Nächster Meilenstein: ${name}`;
      $('n-text').textContent = text;
      $('n-rest').textContent = `noch ${dauer((ziel - std) * 3600000)}`;
      $('n-bar').style.width = `${Math.max(0, Math.round(((std - von) / (ziel - von)) * 100))}%`;
    }
    const gespartHeute = Math.max(0, db.vorher * tagesanteil(k) - c) * stueck();
    $('k-heute-geld').textContent = eur(gespartHeute);
    $('k-serie').textContent = serie();
    const heute = db.log.filter((e) => dkey(new Date(e.t)) === k).sort((a, b) => b.t - a.t);
    $('heute-log').innerHTML = heute.length
      ? heute.map((e) => `<div class="log-zeile"><span class="log-zeit">${uhr(e.t)} Uhr</span><span class="log-grund${e.g ? '' : ' leer'}">${esc(e.g || 'ohne Auslöser')}</span><button class="log-weg" data-t="${e.t}" aria-label="Diesen Eintrag entfernen">✕</button></div>`).join('')
      : '<p class="hint" style="margin-top:0">Noch nichts eingetragen.</p>';
    $('btn-minus').disabled = c === 0;
  }

  let wartetAufAusloeser = false;
  function eintragen(grund) {
    const eintrag = { t: Date.now(), g: grund || '' };
    db.log.push(eintrag);
    speichern();
    const c = anzahl(dkey());
    const g = grenze(dkey());
    if (navigator.vibrate) navigator.vibrate(12);
    toast(c === g ? 'Grenze erreicht. Ab jetzt keine mehr.' : c > g ? 'Über der Grenze. Morgen neu.' : `Nr. ${c} eingetragen`,
      () => { db.log = db.log.filter((x) => x !== eintrag); speichern(); render(); toast('Zurückgenommen'); });
    render();
    const neu = $('zigs').children[c - 1];
    if (neu) neu.classList.add('neu');
  }
  $('btn-zig').addEventListener('click', () => {
    $('chips').innerHTML = AUSLOESER.map((a) => `<button type="button" class="chip" data-a="${esc(a)}">${esc(a)}</button>`).join('');
    auf($('sheet-ausloeser'));
  });
  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || $('sheet-ausloeser').classList.contains('zu')) return; // Doppeltippen zählt nur einmal
    zu($('sheet-ausloeser'));
    eintragen(b.dataset.a);
  });
  $('ausl-ohne').addEventListener('click', () => { if ($('sheet-ausloeser').classList.contains('zu')) return; zu($('sheet-ausloeser')); eintragen(''); });
  $('sheet-ausloeser').addEventListener('click', (e) => { if (e.target === $('sheet-ausloeser')) zu($('sheet-ausloeser')); });
  // Einzelnen Eintrag von heute entfernen (falls falsch angetippt)
  $('heute-log').addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    const t = Number(b.dataset.t);
    const i = db.log.findIndex((x) => x.t === t);
    if (i < 0) return;
    const [weg] = db.log.splice(i, 1);
    speichern();
    toast('Eintrag entfernt', () => { db.log.push(weg); speichern(); render(); toast('Wiederhergestellt'); });
    render();
  });
  $('btn-minus').addEventListener('click', () => {
    const k = dkey();
    const heute = db.log.filter((e) => dkey(new Date(e.t)) === k);
    if (!heute.length) return;
    const letzte = heute.reduce((a, b) => (a.t > b.t ? a : b));
    db.log = db.log.filter((e) => e !== letzte);
    speichern();
    toast('Letzte entfernt', () => { db.log.push(letzte); speichern(); render(); toast('Wiederhergestellt'); });
    render();
  });

  /* ---------- Suchtdruck ---------- */
  let lustTimer = null;
  let lustEnde = 0;
  function lustStart() {
    lustEnde = Date.now() + 10 * 60 * 1000;
    auf($('sheet-lust'));
    let ein = false;
    const tick = () => {
      const rest = Math.max(0, lustEnde - Date.now());
      const s = Math.ceil(rest / 1000);
      $('lust-zeit').textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`;
      if (rest === 0) { clearInterval(lustTimer); $('tipp').textContent = 'Zeit um. Das Schlimmste ist geschafft.'; }
    };
    const atmen = () => {
      ein = !ein;
      $('atem').classList.toggle('gross', ein);
      $('atem-text').textContent = ein ? 'Ein' : 'Aus';
    };
    const tipp = () => { $('tipp').textContent = TIPPS[Math.floor(Math.random() * TIPPS.length)]; };
    tipp(); tick();
    // Im Lust-Moment: ein offener Wunsch, für den du dir das Geld aufhebst
    const offen = db.wuensche.filter((w) => !w.da);
    const zeile = $('lust-wunsch');
    if (offen.length) { const w = offen[Math.floor(Math.random() * offen.length)]; zeile.textContent = `Denk an deinen Wunsch: ${w.name}, ${eur(w.preis)}.`; zeile.hidden = false; }
    else zeile.hidden = true;
    clearInterval(lustTimer);
    let n = 0;
    lustTimer = setInterval(() => { n++; tick(); if (n % 4 === 0) atmen(); if (n % 25 === 0) tipp(); }, 1000);
    setTimeout(atmen, 100);
  }
  function lustZu() { clearInterval(lustTimer); zu($('sheet-lust')); $('atem').classList.remove('gross'); }
  $('btn-lust').addEventListener('click', lustStart);
  $('lust-zu').addEventListener('click', lustZu);
  $('lust-ok').addEventListener('click', async () => {
    const knopf = $('lust-ok');
    if ($('sheet-lust').classList.contains('zu') || knopf.querySelector('.fs-ring')) return;
    db.lust++; speichern();
    await window.Feinschliff?.ring(knopf).haken(250);
    lustZu(); toast('Stark! Das war es wert. 💪'); render();
    // Erfolg sichtbar machen: Ring leuchtet kurz grün auf
    const h = $('hero'); h.classList.remove('stark'); void h.offsetWidth; h.classList.add('stark');
    if (navigator.vibrate) navigator.vibrate([12, 40, 18]);
  });
  $('lust-doch').addEventListener('click', () => { lustZu(); $('btn-zig').click(); });

  /* ---------- Fortschritt ---------- */
  function renderFortschritt() {
    const tage = Math.max(0, tageZwischen(db.start, dkey())) + 1;
    const w = weniger();
    $('f-tage').textContent = tage;
    $('f-weniger').textContent = w.toLocaleString('de-DE');
    $('f-geld').textContent = eur(w * stueck());
    const min = w * MIN_PRO_ZIG;
    $('f-zeit').textContent = min >= 1440 ? `${(min / 1440).toFixed(1).replace('.', ',')} Tage` : (min < 60 ? `${min} Min` : `${Math.floor(min / 60)} Std${min % 60 ? ` ${min % 60} Min` : ''}`);
    $('f-lust').textContent = db.lust;

    const n = new Date();
    const tageListe = Array.from({ length: 14 }, (_, i) => addTage(n, i - 13));
    const daten = tageListe.map((d) => ({ d, k: dkey(d), c: anzahl(dkey(d)), g: grenze(dkey(d)) }));
    const max = Math.max(4, db.limit, ...daten.map((x) => x.c));
    $('chart').innerHTML = daten.map((x) => {
      const aktiv = x.k >= db.start;
      const h = aktiv ? Math.max(3, (x.c / max) * 100) : 3;
      const cls = !aktiv ? 'leer' : x.c > x.g ? 'o' : '';
      return `<div class="s"><span>${aktiv ? x.c : ''}</span><i class="${cls}" style="height:calc((100% - 44px) * ${h / 100})"></i><span>${x.d.toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}</span></div>`;
    }).join('');

    // Letzte 7 Tage gegen die 7 davor, erst sinnvoll ab zwei vollen Wochen
    const summe = (von) => Array.from({ length: 7 }, (_, i) => anzahl(dkey(addTage(n, -von - i)))).reduce((a, b) => a + b, 0);
    const jetzt = summe(1);
    const davor = summe(8);
    const zeigen = dkey(addTage(n, -14)) >= db.start;
    $('woche-vergleich').hidden = !zeigen;
    if (zeigen) $('woche-vergleich').textContent = `Letzte 7 volle Tage: ${jetzt} Zigaretten, die 7 davor: ${davor}. ${jetzt < davor ? `${davor - jetzt} weniger, stark.` : jetzt > davor ? 'Diesmal mehr. Nächste Woche neu.' : 'Gleich geblieben.'}`;

    const h = seitLetzter() / 3600000;
    $('meilen').innerHTML = MEILEN.map(([std, name, text]) => `
      <div class="ms ${h >= std ? 'da' : ''}"><div class="pkt">${h >= std ? '✓' : ''}</div><div><b>${name}</b><span>${text}</span></div></div>`).join('');

    const gez = {};
    db.log.forEach((e) => { const a = e.g || 'ohne Angabe'; gez[a] = (gez[a] || 0) + 1; });
    const liste = Object.entries(gez).sort((a, b) => b[1] - a[1]);
    const gesamt = db.log.length || 1;
    $('ausloeser').innerHTML = liste.length
      ? liste.map(([a, z]) => `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between"><b>${esc(a)}</b><span>${z}×</span></div><div class="balken"><i style="width:${(z / gesamt) * 100}%"></i></div></div>`).join('')
      : '<span style="color:var(--muted)">Noch keine Einträge. Hier siehst du später, wann du am meisten rauchst.</span>';
  }

  /* ---------- Mein Weg ---------- */
  function renderWeg() {
    $('gruende').innerHTML = db.gruende.length
      ? db.gruende.map((g, i) => `<div class="grund"><span>${esc(g)}</span><button data-del="${i}" aria-label="Löschen">✕</button></div>`).join('')
      : '<p class="hint" style="margin-top:0">Schreib auf, warum du aufhören willst. Dieser Text hilft dir, wenn es schwer wird.</p>';
    const g = grenze(dkey());
    let t = `Früher: ${db.vorher} am Tag. Heute erlaubt: höchstens ${g}.`;
    let p = 0;
    if (db.auto) {
      const stufen = Math.ceil(db.limit / Math.max(1, db.schritt));
      const tageGesamt = stufen * db.tage;
      const tage = Math.max(0, tageZwischen(planStart(), dkey()));
      p = Math.min(100, (tage / tageGesamt) * 100);
      const ziel = addTage(new Date(planStart() + 'T12:00'), tageGesamt);
      t += ` Alle ${db.tage} Tage ${db.schritt} weniger. Rauchfrei ab ${ziel.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}.`;
    } else {
      p = db.vorher ? Math.max(0, Math.min(100, (1 - g / db.vorher) * 100)) : 0;
      t += ' Automatik aus.';
    }
    $('plan-text').textContent = t;
    $('plan-balken').style.width = p + '%';
  }
  $('gruende').addEventListener('click', (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    const i = Number(b.dataset.del);
    const [weg] = db.gruende.splice(i, 1);
    speichern(); render();
    toast('Grund entfernt', () => { db.gruende.splice(Math.min(i, db.gruende.length), 0, weg); speichern(); render(); toast('Wiederhergestellt'); });
  });
  $('form-grund').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = $('grund-text').value.trim();
    if (!t) { $('grund-text').focus(); return; }
    db.gruende.push(t.slice(0, 140)); speichern(); render();
    $('grund-text').value = '';
    toast('Grund gespeichert');
  });

  function planOeffnen() {
    $('p-vorher').value = db.vorher;
    $('p-limit').value = db.limit;
    $('p-preis').value = String(db.preis).replace('.', ',');
    $('p-packung').value = db.packung;
    $('p-auto').checked = db.auto;
    $('p-schritt').value = db.schritt;
    $('p-tage').value = db.tage;
    auf($('sheet-plan'));
  }
  $('btn-plan').addEventListener('click', planOeffnen);
  $('p-abbruch').addEventListener('click', () => zu($('sheet-plan')));
  $('form-plan').addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = $('form-plan').querySelector('[type=submit]');
    if (knopf.querySelector('.fs-ring')) return;
    // 0 ist eine gültige Eingabe (Höchstgrenze 0), nur Leeres bekommt den Standard
    const zahl = (id, min, max, std) => { const n = parseInt($(id).value, 10); return Math.max(min, Math.min(max, Number.isFinite(n) ? n : std)); };
    const neuLimit = zahl('p-limit', 0, 200, 10);
    const neuAuto = $('p-auto').checked;
    // Start der Automatik: ab heute von der gewählten Grenze aus
    if (neuAuto && (!db.auto || neuLimit !== db.limit)) db.planStart = dkey();
    db.vorher = zahl('p-vorher', 1, 200, 20);
    db.limit = neuLimit;
    db.auto = neuAuto;
    db.schritt = zahl('p-schritt', 1, 20, 1);
    db.tage = zahl('p-tage', 1, 60, 7);
    db.packung = zahl('p-packung', 1, 100, 20);
    db.preis = Math.max(0.1, parseFloat(String($('p-preis').value).replace(',', '.')) || 9);
    if (!db.eingerichtet) { db.eingerichtet = true; db.start = dkey(); db.startZeit = Date.now(); }
    speichern();
    render();
    await window.Feinschliff?.ring(knopf).haken(150);
    zu($('sheet-plan'));
    toast('Gespeichert');
  });

  /* ---------- Sichern / Laden ---------- */
  $('btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rauchfrei-${dkey()}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });
  $('btn-import').addEventListener('click', () => $('datei-import').click());
  $('datei-import').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if (!d || !Array.isArray(d.log)) throw new Error('falsch');
        if (!confirm('Die Daten auf diesem Gerät werden durch die Datei ersetzt. Weiter?')) return;
        db = saeubern({ ...neu(), ...d, eingerichtet: true });
        speichern();
        toast('Geladen');
        render();
      } catch (err) { toast('Die Datei passt nicht'); }
    };
    reader.readAsText(f);
  });

  /* ---------- Zurücksetzen ---------- */
  $('btn-reset').addEventListener('click', () => {
    if (!confirm('Alle Daten löschen (Gründe, Plan, Zähler, Verlauf)? Dein Account bleibt, du startest wieder bei 0. Das lässt sich nicht rückgängig machen.')) return;
    // Leerer Stand statt nur Löschen: sonst holt der Start den alten Stand aus der Cloud zurück.
    localStorage.setItem(KEY, JSON.stringify(neu()));
    if (window.gruppeHochladenSofort) { try { window.gruppeHochladenSofort(); } catch (e) { /* offline: der leere Stand wird beim nächsten Start hochgeladen */ } }
    localStorage.removeItem(NEWS_KEY);
    location.reload();
  });

  /* ---------- Navigation ---------- */
  const TITEL = { heute: 'Heute', fortschritt: 'Fortschritt', weg: 'Mein Weg' };
  function zeige(view) {
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + view));
    document.querySelectorAll('.nav').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    $('titel').textContent = TITEL[view];
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('.nav').forEach((b) => b.addEventListener('click', () => zeige(b.dataset.view)));

  let toastTimer;
  function toast(text, rueckgaengig) {
    const t = $('toast');
    t.textContent = text;
    if (rueckgaengig) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Rückgängig';
      b.addEventListener('click', () => { t.hidden = true; rueckgaengig(); });
      t.append(b);
    }
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, rueckgaengig ? 5000 : 2200);
  }
  // Fenster weich schließen (bei reduzierter Bewegung sofort)
  function zu(el) {
    if (el.hidden) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.hidden = true; return; }
    el.classList.add('zu');
    clearTimeout(el._zu);
    el._zu = setTimeout(() => { el.hidden = true; el.classList.remove('zu'); }, 180);
  }
  function auf(el) { clearTimeout(el._zu); el.classList.remove('zu'); el.hidden = false; }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('sheet-lust').hidden) lustZu();
    else if (!$('sheet-ausloeser').hidden) zu($('sheet-ausloeser'));
    else if (!$('sheet-plan').hidden && db.eingerichtet) zu($('sheet-plan'));
    else if (!$('news').hidden) $('btn-news').click();
  });

  function render() { renderHeute(); renderRisiko(); renderFortschritt(); renderBelohnungen(); renderWeg(); }

  /* ---------- Neuigkeiten ---------- */
  function zeigeNeuigkeiten() {
    if (!db.eingerichtet || localStorage.getItem(NEWS_KEY) === NEWS_ID) return;
    $('news-liste').innerHTML = NEWS.map((t) => `<li>${esc(t)}</li>`).join('');
    $('news').hidden = false;
  }
  $('btn-news').addEventListener('click', () => { localStorage.setItem(NEWS_KEY, NEWS_ID); zu($('news')); });

  /* ---------- Start ---------- */
  render();
  if (!db.eingerichtet) { planOeffnen(); localStorage.setItem(NEWS_KEY, NEWS_ID); }
  else zeigeNeuigkeiten();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  let letzterTag = dkey();
  const nachsehen = () => {
    if (dkey() !== letzterTag) { letzterTag = dkey(); render(); return; }
    renderHeute();
    renderRisiko();
  };
  setInterval(nachsehen, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) nachsehen(); });
})();
