/* „Meine Apps“ auf der Heute-Seite: Karten, die direkt mit den Daten der Apps arbeiten.
   Die Kopien unter apps/ liegen auf derselben Adresse, also ist ihr Gerätespeicher auch unser Speicher.
   Cloud-Apps werden wie in der App selbst abgeglichen (erst holen, dann ändern, dann senden).
   Regeln zum Rechnen und Speichern sind aus den Apps übernommen: ändert sich dort das Format, hier mitziehen. */
(function () {
  'use strict';
  const C = window.JC_CONFIG;
  const $ = (id) => document.getElementById(id);
  let H = null;                       // Hilfen aus app.js: el, toast, blatt (freies Blatt)

  const L = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const S = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { H.toast('Speichern nicht möglich (Speicher voll?).', 'fehler'); return false; } };
  const pad = (n) => String(n).padStart(2, '0');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const tagKey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const monatKey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1);
  function wochenKey(d = new Date()) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    const j = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-KW' + pad(Math.ceil(((t - j) / 86400000 + 1) / 7));
  }
  const vomKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const tageBis = (k) => Math.round((vomKey(k) - vomKey(tagKey())) / 86400000);
  const kurzTag = (k) => { const n = tageBis(k); return n === 0 ? 'heute' : n === 1 ? 'morgen' : n === -1 ? 'gestern' : vomKey(k).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }); };
  const euro = (n) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const mehrzahl = (n, ein, mehr) => n + ' ' + (n === 1 ? ein : mehr);

  /* ---------- Abgleich (wie in den cloud.js der Apps) ---------- */
  async function netz(url, key, opt = {}) {
    const r = await fetch(url, { method: opt.methode || 'GET', cache: 'no-store', body: opt.body ? JSON.stringify(opt.body) : undefined,
      headers: Object.assign({ apikey: key, 'Content-Type': 'application/json' }, opt.token ? { Authorization: 'Bearer ' + opt.token } : {}, opt.kopf || {}) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw Object.assign(new Error('http ' + r.status), { status: r.status });
    return j;
  }
  const rpc = (fn, body) => netz(C.url + '/rest/v1/rpc/' + fn, C.key, { methode: 'POST', body, token: C.key.startsWith('eyJ') ? C.key : null });
  const meta = (key) => L(key + '.sync') || { at: null, dirty: false };
  const leer = (d) => !d || typeof d !== 'object' || !Object.keys(d).length;

  async function zugang(app) {
    const sk = 'sb-session-' + app, s = L(sk);
    if (!s || !s.access) return null;
    if (s.exp - 60 > Date.now() / 1000) return s;
    try {
      const j = await netz(C.url + '/auth/v1/token?grant_type=refresh_token', C.key, { methode: 'POST', body: { refresh_token: s.refresh } });
      const neu = { access: j.access_token, refresh: j.refresh_token, exp: Math.floor(Date.now() / 1000) + (j.expires_in || 3600), email: (j.user && j.user.email) || s.email };
      S(sk, neu); return neu;
    } catch (e) { if (e.status === 400 || e.status === 401) { localStorage.removeItem(sk); return null; } throw e; }
  }

  // Konto-Apps (Tabelle app_state): Anouk, Unterstützung, Lougenuss
  function kontoApp(app, key) {
    const bereit = () => !!(L('sb-session-' + app) && L(key) && meta(key).at);
    async function senden(s) {
      const raw = localStorage.getItem(key);
      const j = await netz(C.url + '/rest/v1/app_state?on_conflict=app', C.key, { methode: 'POST', token: s.access,
        kopf: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: { app, data: JSON.parse(raw), updated_at: new Date().toISOString(), updated_by: s.email } });
      S(key + '.sync', { at: j[0].updated_at, dirty: localStorage.getItem(key) !== raw });
    }
    async function holen() {
      if (!bereit()) return;
      const s = await zugang(app); if (!s) return;
      const z = (await netz(C.url + '/rest/v1/app_state?app=eq.' + app + '&select=data,updated_at', C.key, { token: s.access }))[0];
      const m = meta(key);
      // Eigene Änderung offen: nur senden, wenn die Cloud seitdem unverändert ist. Sonst fragt die App beim Öffnen.
      if (m.dirty) { if (!z || z.updated_at === m.at) await senden(s); return; }
      if (z && !leer(z.data) && z.updated_at !== m.at && S(key, z.data)) S(key + '.sync', { at: z.updated_at, dirty: false });   // passt er nicht in den Speicher, bleibt alles, wie es ist
    }
    const merken = () => S(key + '.sync', Object.assign(meta(key), { dirty: true }));
    return { bereit, holen, merken };
  }

  const schreib = (k, v) => localStorage.setItem(k, v);
  // ---- Zusammenführen: Anfang (gleicher Block in gruppe.js aller Gruppen-Apps und in Jarvis/heute-apps.js, nur gemeinsam ändern) ----
  // Drei Stände: basis = zuletzt gemeinsamer Stand, lokal = dieses Gerät, fern = Gruppe. Jede Seite behält ihre Änderungen, auch Löschungen.
  // Haben beide dasselbe Feld geändert, gilt dieses Gerät; gelöscht gegen geändert: das Geänderte bleibt.
  // Lange Texte (Fotos) werden beim Vergleich durch einen Prüfwert ersetzt, damit die gemerkte Basis klein bleibt.
  const pruefwert = (t) => {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    return '\u0001' + t.length + '.' + (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
  };
  const zerlegen = (roh, lang) => {
    if (roh == null) return undefined;
    try { return JSON.parse(roh, (k, v) => { if (typeof v !== 'string' || v.length <= 300) return v; const p = pruefwert(v); lang.set(p, v); return p; }); } catch (e) { return undefined; }
  };
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const mischen = (basis, lokal, fern) => {
    const lang = new Map(), texte = new WeakMap();
    const S = (v) => { // Text zum Vergleichen, unabhängig von der Reihenfolge der Felder
      if (v === undefined) return '';
      if (v === null || typeof v !== 'object') return JSON.stringify(v);
      let t = texte.get(v);
      if (!t) { t = Array.isArray(v) ? '[' + v.map(S).join() + ']' : '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + S(v[k])).join() + '}'; texte.set(v, t); }
      return t;
    };
    // Habit-Zähler (log/<Tag>/<Routine>, mehr als ein Haken): Beide Seiten haben gezählt, also zählen beide Änderungen
    let zaehlt = null;
    // Ebenso Summen, auf die nur draufgezahlt wird: Sparziele (goals/saved, Finanzrechner) und Rauchfreis „Lust überstanden“ (lust)
    let summen = false;
    const summe = (p) => summen && /^(\/goals(\/\*(\/saved)?)?|\/lust)?$/.test(p);
    const zaehler = (p) => summe(p) || zaehlt && (p === '' || p === '/log' || /^\/log\/[^/]+$/.test(p) || (/^\/log\/[^/]+\/[^/]+$/.test(p) && zaehlt.has(p.split('/')[3])));
    const eins = (b, l, f, p) => {
      const sb = S(b), sl = S(l), sf = S(f);
      if (sf === sb) return l;
      if (sl === sf && !zaehler(p)) return l;
      if (sl === sb) return f;
      if (summe(p) && [b, l, f].every((x) => typeof x === 'number')) return Math.max(0, Math.round((l + f - b) * 100) / 100);
      if (zaehler(p) && !summe(p) && [b, l, f].every((x) => x === undefined || typeof x === 'number')) return Math.max(0, (l || 0) + (f || 0) - (b || 0)) || undefined;
      if (l === undefined) return f;
      if (f === undefined) return l;
      // Bestwert im Quiz (Agenten-Fabrik): das bessere Ergebnis gilt
      if (p === '' && l.alle > 0 && f.alle > 0) return f.n / f.alle > l.n / l.alle ? f : l;
      // Feste Plätze (Finanzrechner: Name 1 und Name 2) einzeln vergleichen
      if (/\/names$/.test(p) && [b, l, f].every((x) => Array.isArray(x) && x.length === l.length)) return l.map((x, i) => eins(b[i], x, f[i], p + '/' + i));
      if (Array.isArray(l) && Array.isArray(f)) return listen(Array.isArray(b) ? b : [], l, f, p);
      if (obj(l) && obj(f)) {
        // Zwei verschiedene Dinge am selben Platz (z. B. Tagesaufgabe): nicht mischen. Der neuere Tag gilt, dann das Erledigte, dann dieses Gerät
        if (l.id != null && f.id != null && l.id !== f.id) {
          if (typeof l.date === 'string' && typeof f.date === 'string' && l.date !== f.date) return l.date > f.date ? l : f;
          return f.done && !l.done ? f : l;
        }
        const alt = obj(b) ? b : {}, neu = {};
        new Set([...Object.keys(f), ...Object.keys(l)]).forEach((k) => { const v = eins(alt[k], l[k], f[k], p + '/' + k); if (v !== undefined) neu[k] = v; });
        return neu;
      }
      if (b === undefined && typeof l === 'boolean' && typeof f === 'boolean') return l || f; // auf beiden neu: Haken bleibt
      return l;
    };
    const listen = (b, l, f, p) => {
      // Einträge erkennen: am ersten Feld, das in allen drei Listen eindeutig ist, sonst am ganzen Inhalt
      const alle = [b, l, f];
      const feld = alle.every((a) => a.every(obj)) && ['id', 't', 'verfall', 'name'].find((n) => alle.every((a) => a.every((x) => x[n] != null) && new Set(a.map((x) => String(x[n]))).size === a.length));
      const karte = (a) => {
        const zahl = {}, m = new Map();
        a.forEach((x) => { const s = feld ? String(x[feld]) : S(x); if (!feld) zahl[s] = (zahl[s] || 0) + 1; m.set(feld ? s : s + '#' + zahl[s], x); });
        return m;
      };
      const mb = karte(b), ml = karte(l), mf = karte(f);
      const kl = [...ml.keys()], kf = [...mf.keys()], kb = [...mb.keys()];
      // Reihenfolge: die eigene, wenn hier umsortiert wurde, sonst die der Gruppe; Neues der anderen Seite hinter seinen Vorgänger
      const umsortiert = kl.filter((k) => mb.has(k)).join('\n') !== kb.filter((k) => ml.has(k)).join('\n');
      const [haupt, neben] = umsortiert ? [kl, kf] : [kf, kl];
      const folge = haupt.slice(), drin = new Set(haupt);
      neben.forEach((k, i) => { if (!drin.has(k)) { folge.splice(i ? folge.indexOf(neben[i - 1]) + 1 : 0, 0, k); drin.add(k); } });
      return folge.map((k) => eins(mb.get(k), ml.get(k), mf.get(k), p + '/*')).filter((x) => x !== undefined);
    };
    const b = zerlegen(basis, lang), l = zerlegen(lokal, lang), f = zerlegen(fern, lang);
    if (l === undefined) return fern;
    if (f === undefined) return lokal;
    if (b !== undefined && obj(l.log) && Array.isArray(l.routines)) zaehlt = new Set(l.routines.filter((r) => obj(r) && (r.limit || r.ziel > 1)).map((r) => String(r.id)));
    summen = obj(b) && (Array.isArray(l.goals) || typeof l.lust === 'number');
    const sb = S(b), sl = S(l), sf = S(f);
    if (sf === sb || (sl === sf && !zaehler(''))) return lokal;
    if (sl === sb) return fern;
    return JSON.stringify(eins(b, l, f, ''), (k, v) => (typeof v === 'string' && lang.has(v) ? lang.get(v) : v));
  };
  const klein = (roh) => { const v = zerlegen(roh, new Map()); return v === undefined ? roh : JSON.stringify(v); };
  // ---- Verlauf ----
  // Verlauf = die letzten Stände dieses Geräts je App (gruppe.<App>.verlauf), jeder mit Kennung. Die Gruppe führt mit, welche Kennungen
  // in ihrem Stand stecken: „spur“ = die letzten 200, „uhr“ = je Gerät die jüngste (reicht beliebig weit zurück).
  // Basis zum Zusammenführen ist der jüngste eigene Stand, den die Gruppe kennt. Warum mehrere: Ein hängendes Gerät kann auch
  // mehrere Speicherungen von hier überschreiben. Fehlt der Gruppe die jüngste eigene Kennung, wird neu zusammengeführt und gesendet.
  const fernVon = (z) => {
    const d = (z && z[0] && z[0].data) || {};
    return { roh: typeof d.roh === 'string' ? d.roh : null, spur: Array.isArray(d.spur) ? d.spur : [], uhr: obj(d.uhr) ? d.uhr : {} };
  };
  const kennt = (d, id) => { // Kennung = Gerät.Zeit; ohne Kennung (alter Stand) gilt er als bekannt
    if (!id || d.spur.includes(id)) return true;
    if (d.spur.length < 200) return false;
    const [wer, zeit] = id.split('.');
    return !zeit || (d.uhr[wer] || 0) >= parseInt(zeit, 36);
  };
  const basisAus = (v, d) => { for (let i = v.e.length - 1; i >= 0; i--) if (kennt(d, v.e[i].id)) return JSON.stringify(v.e[i].s); return null; };
  const ueberholt = (v, d) => { const e = v.e.filter((x) => x.eigen).pop(); return !!e && !kennt(d, e.id); };
  const anhaengen = (v, id, eigen, roh) => {
    const s = zerlegen(roh, new Map()); if (s === undefined) return;
    const n = v.e.length - 1, i = id ? v.e.findIndex((x) => x.id === id) : n >= 0 && !v.e[n].id ? n : -1;
    if (i < 0) v.e.push({ id: id || null, eigen: eigen ? 1 : 0, t: Date.now(), s: s });
    else { v.e[i].s = s; if (!eigen) v.e[i].da = 1; }
  };
  // Jüngster Stand, der sicher in der Gruppe war. Er wird nie weggeräumt. Warum: Kommen mehrere Speicherungen hintereinander nicht an,
  // bliebe sonst keine Basis übrig und Gelöschtes käme zurück.
  const sicher = (e) => { for (let i = e.length - 1; i > 0; i--) if (!e[i].eigen || e[i].da) return i; return 0; };
  const gesehen = (v, d) => { anhaengen(v, d.spur[d.spur.length - 1], false, d.roh); v.spur = d.spur; v.uhr = d.uhr; };
  // Neuer eigener Stand: enthält alles, was Gruppe und Gerät kannten. teil = 'a' (App) oder 'j' (Jarvis), beide teilen sich den Speicher
  const eigenerStand = (v, d, teil, roh) => {
    if (d.roh != null) anhaengen(v, d.spur[d.spur.length - 1], false, d.roh);
    let geraet = localStorage.getItem('gruppe.geraet');
    if (!geraet) { geraet = Math.random().toString(36).slice(2, 8); try { schreib('gruppe.geraet', geraet); } catch (e) {} }
    const wer = geraet + teil, uhr = Object.assign({}, v.uhr);
    Object.keys(d.uhr).forEach((k) => { uhr[k] = Math.max(uhr[k] || 0, d.uhr[k]); });
    uhr[wer] = Math.max(Date.now(), (uhr[wer] || 0) + 1);
    const id = wer + '.' + uhr[wer].toString(36);
    v.uhr = Object.fromEntries(Object.entries(uhr).sort((a, b) => b[1] - a[1]).slice(0, 60));
    v.spur = [...new Set([...v.spur.filter((x) => !d.spur.includes(x)), ...d.spur])].concat(id).slice(-200);
    anhaengen(v, id, true, roh);
  };
  const verlaufLesen = (app, code) => {
    const hol = (k) => { try { return JSON.parse(localStorage.getItem('gruppe.' + app + k)); } catch (e) { return null; } };
    let v = hol('.verlauf');
    if (!v || v.code !== code || !Array.isArray(v.e)) v = { code: code, spur: [], uhr: {}, e: [] };
    // Form vom 24.12.2026 (basis und sendung) übernehmen
    const alt = localStorage.getItem('gruppe.' + app + '.basis'), s = hol('.sendung');
    if (alt && alt.startsWith(code + '|')) {
      const eigen = s && s.code === code ? s : null;
      if (eigen && eigen.vor) { v.e.push({ id: null, eigen: 0, t: Date.now(), s: zerlegen(eigen.vor, new Map()) }); }
      v.e.push({ id: eigen ? eigen.id : null, eigen: eigen ? 1 : 0, t: Date.now(), s: zerlegen(alt.slice(code.length + 1), new Map()) });
      if (eigen) v.spur = v.spur.concat(eigen.id);
      v.e = v.e.filter((x) => x.s !== undefined);
    }
    return v;
  };
  // Speicher voll: stufenweise Platz schaffen. Der Verlauf einer App mit ungesendeten Änderungen wird nie ganz gelöscht (außer der
  // eigene als letztes Mittel, die Daten selbst gehen vor). Warum: Ohne Basis käme Gelöschtes zurück.
  const raeumen = (stufe, app) => Object.keys(localStorage).forEach((k) => {
    const m = /^gruppe\.(.+)\.(verlauf|basis|sendung)$/.exec(k); if (!m) return;
    if (stufe > 0 && m[1] !== app && localStorage.getItem('gruppe.' + m[1] + '.offen') !== '1') return localStorage.removeItem(k);
    if (stufe === 3 && m[1] === app) return localStorage.removeItem(k);
    if (m[2] !== 'verlauf') return;
    try {
      const v = JSON.parse(localStorage.getItem(k));
      const n = v.e.length - 1, i = sicher(v.e);
      if (n > (stufe < 2 ? 1 : 0)) { v.e = stufe < 2 ? [v.e[i < n ? i : 0], v.e[n]] : [v.e[i]]; schreib(k, JSON.stringify(v)); }
    } catch (e) { /* bleibt, wie er ist */ }
  });
  const ablegen = (app, k, wert, stufen) => {
    for (let i = 0; i < (stufen || 4); i++) { try { return schreib(k, wert); } catch (e) { raeumen(i, app); } }
    schreib(k, wert);
  };
  const verlaufSetzen = (app, v) => { // false = kein Platz, dann bleibt der ältere Verlauf stehen (auch er ist eine richtige Basis)
    while (v.e.length > 2 && sicher(v.e) > 0 && Date.now() - v.e[1].t > 900000) v.e.shift();
    while (v.e.length > 8 || (v.e.length > 2 && JSON.stringify(v).length > 150000)) v.e.splice(sicher(v.e) !== 1 ? 1 : v.e.length > 3 ? 2 : 0, 1);
    try { ablegen(app, 'gruppe.' + app + '.verlauf', JSON.stringify(v), 2); } catch (e) { return false; }
    ['.basis', '.sendung'].forEach((x) => localStorage.removeItem('gruppe.' + app + x));
    return true;
  };
  const verlaufWeg = (app) => ['.verlauf', '.basis', '.sendung'].forEach((x) => localStorage.removeItem('gruppe.' + app + x));
  // Vor der ersten Änderung ohne Verlauf (z. B. Start ohne Netz): Der unveränderte Stand auf dem Gerät ist der der Gruppe
  const vorAenderung = (app, code, roh) => {
    if (!code || roh == null || localStorage.getItem('gruppe.' + app + '.offen') === '1') return;
    const v = verlaufLesen(app, code);
    if (!v.e.length) { anhaengen(v, null, false, roh); verlaufSetzen(app, v); }
  };
  // ---- Zusammenführen: Ende ----

  // Gruppen-Apps: Gruppe mit Code, wie gruppe.js in den Apps. Der Gerätespeicher gehört Jarvis und der App-Kopie gemeinsam;
  // die aktive Gruppe steht unter gruppe.<App>.aktiv, die letzten Stände unter gruppe.<App>.verlauf (Erklärung oben).
  function gruppenApp(app, key) {
    const AKTIV = 'gruppe.' + app + '.aktiv', OFFEN = 'gruppe.' + app + '.offen';
    const code = () => localStorage.getItem(AKTIV);
    const bereit = () => !!(code() && localStorage.getItem(key) != null);
    // Immer erst den Stand der Gruppe holen, zusammenführen, dann senden. Warum: sonst überschreibt Jarvis die Einträge anderer Geräte.
    async function abgleich(versuch) {
      const c = code(); if (!c || localStorage.getItem(key) == null) return;
      const marke = () => ['.verlauf', '.basis', '.sendung'].map((x) => localStorage.getItem('gruppe.' + app + x)).join('\n');
      const vorher = marke();
      const z = await rpc('grp_lesen', { p_code: c, p_app: app });
      if (code() !== c || localStorage.getItem(key) == null) return;
      // Die App in einem anderen Tab war schneller: der geholte Stand kann veraltet sein, also neu holen
      if (marke() !== vorher) { if (versuch >= 3) throw new Error('belegt'); return abgleich(versuch + 1); }
      const fern = fernVon(z), lokal = localStorage.getItem(key), v = verlaufLesen(app, c);
      if (localStorage.getItem(OFFEN) !== '1' && !ueberholt(v, fern)) {
        if (fern.roh == null) return;
        if (lokal !== fern.roh) ablegen(app, key, fern.roh);
        gesehen(v, fern);
        if (!verlaufSetzen(app, v)) verlaufWeg(app);
        return;
      }
      const roh = fern.roh == null ? lokal : mischen(basisAus(v, fern), lokal, fern.roh);
      if (roh !== lokal) ablegen(app, key, roh);
      eigenerStand(v, fern, 'j', roh);
      const gemerkt = verlaufSetzen(app, v);
      ablegen(app, OFFEN, '1');
      const stand = marke();
      await rpc('grp_speichern', { p_code: c, p_app: app, p_data: { roh, spur: v.spur, uhr: v.uhr } });
      if (code() !== c || marke() !== stand) return;
      if (!gemerkt) verlaufWeg(app);
      if (localStorage.getItem(key) === roh) localStorage.setItem(OFFEN, '0');
    }
    // Nacheinander: zwei überlappende Abgleiche würden sich gegenseitig alte Stände unterschieben
    let reiheApp = Promise.resolve();
    const holen = () => { const p = reiheApp.then(() => abgleich(0)); reiheApp = p.catch(() => {}); return p; };
    const vorher = () => vorAenderung(app, code(), localStorage.getItem(key));
    const merken = () => { if (code()) localStorage.setItem(OFFEN, '1'); };
    return { bereit, holen, merken, vorher };
  }

  // Kochbuch: allgemeiner Gruppenschutz wie Haus-Cockpit und Finanzrechner
  const kochbuch = gruppenApp('kochbuch', 'kochbuch-v1');

  // To-Do „Partner“: gemeinsame Liste, Daten und Stand in einem Eintrag
  const paar = (() => {
    const key = 'ziele.partner.v1';
    async function senden() {
      let g = L(key);
      // Erst nachsehen und zusammenführen, wie partner.js in der App. Warum: td_push ersetzt die ganze Liste
      const da = await rpc('td_pull', { p_id: g.id, p_code: g.code });
      if (da.error) throw new Error(da.error);
      const id = g.id; g = L(key); if (!g || g.id !== id) return;
      if (da.updated_at !== g.at && da.data && Array.isArray(da.data.ziele)) {
        g.ziele = JSON.parse(mischen(g.basis ? '{"ziele":' + g.basis + '}' : null, JSON.stringify({ ziele: g.ziele }), JSON.stringify({ ziele: da.data.ziele }))).ziele;
        g.basis = JSON.stringify(da.data.ziele); g.at = da.updated_at; S(key, g);
      }
      const gesendet = JSON.stringify(g.ziele);
      const r = await rpc('td_push', { p_id: g.id, p_code: g.code, p_data: { ziele: g.ziele } });
      if (r.error) throw new Error(r.error);
      const jetzt = L(key); if (!jetzt || jetzt.id !== id) return;
      jetzt.at = r.updated_at; jetzt.basis = gesendet; jetzt.dirty = JSON.stringify(jetzt.ziele) !== gesendet; S(key, jetzt);
    }
    async function holen() {
      const g = L(key); if (!g) return;
      if (g.dirty) return senden();
      const r = await rpc('td_pull', { p_id: g.id, p_code: g.code });
      const jetzt = L(key);
      if (r.error || !jetzt || jetzt.dirty || !r.data || !r.data.ziele || r.updated_at === jetzt.at) return;
      jetzt.ziele = r.data.ziele; jetzt.basis = JSON.stringify(r.data.ziele); jetzt.at = r.updated_at; if (r.name) jetzt.name = r.name; S(key, jetzt);
    }
    const merken = () => { const g = L(key); g.dirty = true; S(key, g); };
    return { bereit: () => !!L(key), holen, merken };
  })();

  const haus = gruppenApp('haus-cockpit', 'haus-cockpit-v1');
  const anouk = kontoApp('anouk', 'anouk-v1');
  const finanz = gruppenApp('finanzrechner', 'finanzrechner.v1');
  // Auch diese vier gehören zu einer Gruppe. Ohne Abgleich hier holt die App beim Öffnen den alten Stand, und der Haken von „Heute“ ist weg.
  const todo = gruppenApp('todo', 'ziele.v1');
  const habit = gruppenApp('habit', 'habit.v1');
  const rauchfrei = gruppenApp('rauchfrei', 'rauchfrei.v1');
  const vergiss = gruppenApp('vergissmeinnicht', 'vergissmeinnicht.v1');
  const unter = kontoApp('unterstuetzung', 'unterstuetzung-v1');
  const lougenuss = kontoApp('lougenuss', 'lougenuss-cockpit-v1');

  // Foto-Challenge: Zusammenfassung (Aufgabe, Anzahl mit Foto) liegt in der Haushalts-Gruppe von Haus-Cockpit.
  // Entscheidung 19.12.2026: dieselbe Gruppe wie Haus, weil die Foto-Gruppe ein Haushalt ist. Fotos selbst bleiben in „Öffentlich“.
  const WB_KEY = 'wochenbild.zusammen.v1';
  const wbGruppe = () => localStorage.getItem('gruppe.haus-cockpit.aktiv');
  const wbSync = {
    bereit: () => !!(wbGruppe() && localStorage.getItem(WB_KEY) != null),
    holen: async () => {
      const c = wbGruppe(); const raw = localStorage.getItem(WB_KEY);
      if (!c || raw == null) return;
      const z = await rpc('grp_lesen', { p_code: c, p_app: 'wochenbild' });
      let roh = z && z[0] && z[0].data && typeof z[0].data.roh === 'string' ? z[0].data.roh : null;
      // Nur senden, was die Foto-Challenge hier neu gezählt hat. Warum: sonst überschreibt ein Gerät mit altem Stand den neueren der Gruppe
      const woche = (t) => { try { return JSON.parse(t).woche; } catch (e) { return -1; } };
      if (raw !== roh && localStorage.getItem(WB_KEY + '.gesendet') !== c + '|' + raw && !(woche(roh) > woche(raw))) {
        await rpc('grp_speichern', { p_code: c, p_app: 'wochenbild', p_data: { roh: raw } });
        roh = raw;
      }
      if (raw === roh) S(WB_KEY + '.gesendet', c + '|' + raw);
      try { KARTEN.wochenbild.stand = roh ? JSON.parse(roh) : null; } catch (e) { KARTEN.wochenbild.stand = null; }
    },
    merken: () => {}
  };

  // Höchstens alle 20 Sekunden neu holen; Fehler (kein Netz) lassen den Stand vom Gerät stehen
  const geholt = new Map();
  async function frisch(a) {
    if (Date.now() - (geholt.get(a) || 0) < 20000) return false;
    geholt.set(a, Date.now());
    try { await a.holen(); return true; } catch (e) { geholt.delete(a); return false; }
  }
  /* Eine Änderung: holen, auf den frischen Stand anwenden, speichern, senden. Nacheinander, damit sich nichts überholt. */
  let reihe = Promise.resolve();
  function aendern(a, key, tun, standard) {
    reihe = reihe.then(async () => {
      if (a) await frisch(a);
      const d = L(key) || (standard && standard());
      if (!d || tun(d) === false) return zeichnen();
      if (a && a.vorher) a.vorher();
      if (!S(key, d)) return;
      if (a) a.merken();
      zeichnen();
      if (key === 'habit.v1') window.dispatchEvent(new Event('jarvis-habit'));
      if (a) { try { geholt.delete(a); await a.holen(); } catch (e) { H.toast('Auf diesem Gerät gespeichert, wird später gesendet.', 'warn'); } }
    }).catch(() => H.toast('Das hat nicht geklappt.', 'fehler'));
    return reihe;
  }

  /* ---------- Bausteine ---------- */
  const el = (...a) => H.el(...a);
  const hinweis = (text) => el('p', { class: 'vk-hinweis', text });
  const zwischen = (text) => el('h3', { class: 'vk-zwischen', text });
  function knopf(klasse, text, tun, label) {
    const k = el('button', { type: 'button', class: klasse, text });
    if (label) k.setAttribute('aria-label', label);
    k.addEventListener('click', tun);
    return k;
  }
  // Zeile mit Haken: an = erledigt, tun(neu) bekommt den gewünschten Wert
  function haken(text, an, tun, sub, extra) {
    const k = el('button', { type: 'button', class: 'vk-haken' + (an ? ' an' : ''), 'aria-pressed': String(an) }, [
      el('i', { 'aria-hidden': 'true' }), el('span', null, [el('span', { class: 'vk-text', text }), sub ? el('small', { text: sub }) : null])
    ]);
    k.addEventListener('click', () => {
      const ziel = !an && k.closest('.vk') && k.closest('.vk').querySelector('.vk-kopf a > *');   // Haken fliegt im Bogen ins App-Symbol
      if (ziel && window.Feinschliff) Feinschliff.bogen(k.querySelector('i'), ziel, { inhalt: '<b style="display:block;width:16px;height:16px;border-radius:50%;background:' + getComputedStyle(k).getPropertyValue('--c') + '"></b>' });
      k.classList.toggle('an', !an); if (!an && navigator.vibrate) navigator.vibrate(10); tun(!an); });
    return extra ? el('div', { class: 'vk-zeile' }, [k, extra]) : k;
  }
  const info = (text, wert, art) => el('div', { class: 'vk-info' + (art ? ' ' + art : '') }, [el('span', { text }), el('b', { text: wert })]);
  const offenZeigen = new Set();
  // Lange Listen kurz halten
  function kurzListe(id, knoten, max = 6) {
    if (knoten.length <= max) return knoten;
    const auf = offenZeigen.has(id);
    return [...(auf ? knoten : knoten.slice(0, max)), knopf('link vk-mehr', auf ? 'Weniger' : 'Alle ' + knoten.length + ' zeigen', () => { if (auf) offenZeigen.delete(id); else offenZeigen.add(id); zeichnen(); })];
  }
  function eingabe(feld, platzhalter, tun) {
    const i = el('input', { type: 'text', 'data-feld': feld, placeholder: platzhalter, 'aria-label': platzhalter, autocomplete: 'off', enterkeyhint: 'done', maxlength: '200' });
    const f = el('form', { class: 'vk-neu' }, [i, el('button', { type: 'submit', 'aria-label': 'Hinzufügen', text: '+' })]);
    f.addEventListener('submit', (e) => { e.preventDefault(); const t = i.value.trim(); if (!t) return i.focus(); i.value = ''; tun(t); });
    return f;
  }
  const erstOeffnen = (name) => ({ kurz: 'Noch nicht verbunden', inhalt: [hinweis(name + ' einmal aus Jarvis öffnen (und dort anmelden), dann erscheint hier alles.')] });

  /* ---------- Die Karten ---------- */
  const TODO = 'ziele.v1';
  const PERIODE = { tag: () => tagKey(), woche: () => wochenKey(), monat: () => monatKey() };
  const todoLeer = () => ({ ziele: [], v: 1, beginn: '08:00', routinen: [] });
  // Wiederholungen anlegen, falls die To-Do-App heute noch nicht offen war (gleiche Regel wie dort)
  function faellig(r, d = new Date()) {
    if (r === 'werktags') return d.getDay() >= 1 && d.getDay() <= 5;
    if (/^wt/.test(r)) return d.getDay() === Number(r[2]);
    if (/^mt/.test(r)) return d.getDate() === Math.min(Number(r.slice(2)), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate());
    return true;
  }
  function routinenIn(db) {
    let neu = false;
    if (!db || !Array.isArray(db.routinen)) return neu;
    db.routinen.forEach((r) => {
      const p = PERIODE[r.bereich]();
      if (r.zuletzt === p || (r.bereich === 'tag' && !faellig(r.regel))) return;
      const fest = 'r-' + r.id + '-' + p;   // feste ID wie in der App: zwei Geräte legen dasselbe Ziel an, nicht zwei
      if (db.ziele.some((x) => x.id === fest) || (db.weg || []).includes(fest)) { r.zuletzt = p; neu = true; return; }   // schon da oder schon gelöscht
      const z = { id: fest, text: r.text, bereich: r.bereich, periode: p, erledigt: false, erstellt: Date.now() + db.ziele.length, routine: r.id };
      if (r.bereich === 'tag' && r.dauer) z.dauer = r.dauer;
      if (r.uhr) z.uhr = r.uhr;
      db.ziele.push(z); r.zuletzt = p; neu = true;
    });
    return neu;
  }
  function routinen() { const db = L(TODO); if (routinenIn(db)) S(TODO, db); }
  // Der frisch geholte Stand der Gruppe kennt die Wiederholungen von heute vielleicht noch nicht: vor der Änderung anlegen
  const todoAendern = (tun, standard) => aendern(todo, TODO, (d) => { routinenIn(d); return tun(d); }, standard);

  const KARTEN = {
    todo: {
      teile: () => [{ id: 'tag', name: 'Heute' }, { id: 'woche', name: 'Woche' }, { id: 'monat', name: 'Monat' }, { id: 'paar', name: 'Paar' }],
      start: ['woche', 'monat', 'paar'],
      sync: (an) => (an('paar') ? [todo, paar] : [todo]),
      zeichne(an) {
        routinen();
        const db = L(TODO) || todoLeer();
        const inhalt = [], stand = [];
        [['tag', 'Heute', 'Neues Ziel für heute'], ['woche', 'Diese Woche', 'Neues Ziel für die Woche'], ['monat', 'Dieser Monat', 'Neues Ziel für den Monat']].forEach(([b, titel, ph]) => {
          if (!an(b)) return;
          const p = PERIODE[b]();
          // Wer „Offenes mitnehmen“ eingeschaltet hat, sieht Liegengebliebenes auch hier
          const alle = db.ziele.filter((z) => !(db.weg || []).includes(z.id) && z.bereich === b && (z.periode === p || (b === 'tag' && db.autoMorgen && !z.routine && !z.erledigt && z.periode < p)))
            .sort((x, y) => (x.erledigt - y.erledigt) || (x.erstellt - y.erstellt));
          const offen = alle.filter((z) => !z.erledigt).length;
          stand.push(titel.replace('Diese ', '').replace('Dieser ', '') + ' ' + (alle.length - offen) + '/' + alle.length);
          inhalt.push(zwischen(titel), ...kurzListe('todo-' + b, alle.map((z) => haken(z.text, z.erledigt, (neu) => todoAendern((d) => {
            const x = d.ziele.find((y) => y.id === z.id); if (!x) return false;
            x.erledigt = neu;
            if (b === 'tag') {
              x.periode = p;
              const tage = new Set(d.tage || []);   // Serie wie in der App
              if (neu || d.ziele.some((y) => y.bereich === 'tag' && y.periode === p && y.erledigt)) tage.add(p); else tage.delete(p);
              d.tage = [...tage].sort().slice(-400);
            }
          }), z.uhr || ''))), eingabe('todo-' + b, ph, (text) => todoAendern((d) => {
            d.ziele.push({ id: uid(), text: text.slice(0, 200), bereich: b, periode: PERIODE[b](), erledigt: false, erstellt: Date.now() });
          }, todoLeer)));
        });
        if (an('paar')) {
          const g = L('ziele.partner.v1');
          inhalt.push(zwischen('Paar' + (g && g.name ? ' · ' + g.name : '')));
          if (!g) inhalt.push(hinweis('In der To-Do-App unter „Partner“ eine Gruppe anlegen oder beitreten.'));
          else {
            // Abgelaufene Plätze zeigt die App als Pool
            const platz = (z) => (z.bereich && z.periode === PERIODE[z.bereich]() ? { tag: 'Heute', woche: 'Woche', monat: 'Monat' }[z.bereich] : 'Pool');
            const liste = (g.ziele || []).filter((z) => !(z.erledigt && z.bereich && z.periode !== PERIODE[z.bereich]())).sort((x, y) => (x.erledigt - y.erledigt) || (x.erstellt - y.erstellt));
            stand.push('Paar ' + liste.filter((z) => !z.erledigt).length + ' offen');
            inhalt.push(...kurzListe('todo-paar', liste.map((z) => haken(z.text, !!z.erledigt, (neu) => aendern(paar, 'ziele.partner.v1', (d) => { if (!d.dirty && !d.basis) d.basis = JSON.stringify(d.ziele);
              const x = d.ziele.find((y) => y.id === z.id); if (!x) return false; x.erledigt = neu;
            }), platz(z)))), eingabe('todo-paar', 'Neues gemeinsames Ziel', (text) => aendern(paar, 'ziele.partner.v1', (d) => { if (!d.dirty && !d.basis) d.basis = JSON.stringify(d.ziele);
              d.ziele.push({ id: uid(), text: text.slice(0, 200), bereich: null, periode: null, erledigt: false, erstellt: Date.now() });
            })));
          }
        }
        return { kurz: stand.join(' · '), inhalt };
      }
    },

    habit: {
      teile: () => ((L('habit.v1') || {}).routines || []).map((r) => ({ id: r.id, name: (r.emoji ? r.emoji + ' ' : '') + r.name })),
      sync: () => [habit],
      zeichne(an) {
        const db = L('habit.v1');
        if (!db || !(db.routines || []).length) return { kurz: 'Noch keine Routinen', inhalt: [hinweis('Im Habit-Tracker Routinen anlegen, dann kannst du sie hier abhaken.')] };
        const k = tagKey(new Date(Date.now() - (db.grenze || 0) * 3600e3));
        const wert = (id) => (db.log[k] && db.log[k][id]) || 0;
        const wtag = (vomKey(k).getDay() + 6) % 7;
        if (db.ruhe && db.ruhe[k]) return { kurz: 'Ruhetag', inhalt: [hinweis('Heute ist Ruhetag. Genieß ihn.')] };
        const rs = db.routines.filter((r) => an(r.id) && (!Array.isArray(r.tage) || r.tage.includes(wtag)));
        const setze = (id, v) => aendern(habit, 'habit.v1', (d) => {
          d.log[k] = d.log[k] || {};
          if (v(d.log[k][id] || 0) > 0) d.log[k][id] = v(d.log[k][id] || 0); else delete d.log[k][id];
        });
        const fertig = rs.filter((r) => (r.limit ? wert(r.id) <= r.ziel : wert(r.id) >= r.ziel)).length;
        const zeilen = rs.map((r) => {
          const c = wert(r.id), name = (r.emoji ? r.emoji + ' ' : '') + r.name;
          if (!r.limit && r.ziel <= 1) return haken(name, c >= 1, (neu) => setze(r.id, () => (neu ? 1 : 0)));
          const zahlen = c.toLocaleString('de-DE') + ' / ' + r.ziel.toLocaleString('de-DE') + (r.einheit ? ' ' + r.einheit : '') + (r.limit ? ' höchstens' : '');
          const balken = el('i', null); balken.style.width = Math.min(100, r.ziel ? (c / r.ziel) * 100 : 0) + '%';
          return el('div', { class: 'vk-zaehler' + (r.limit && c > r.ziel ? ' drueber' : !r.limit && c >= r.ziel ? ' voll' : '') }, [
            el('div', null, [el('span', { class: 'vk-text', text: name }), el('small', { text: zahlen }), el('span', { class: 'vk-balken', 'aria-hidden': 'true' }, [balken])]),
            knopf('vk-rund', '−', () => setze(r.id, (x) => Math.max(0, x - r.schritt)), r.name + ' weniger'),
            knopf('vk-rund plus', '+', () => setze(r.id, (x) => x + r.schritt), r.name + ' plus ' + r.schritt)
          ]);
        });
        return { kurz: rs.length ? fertig + ' von ' + rs.length + ' geschafft' : 'Heute nichts dran', anteil: rs.length ? fertig / rs.length : null, inhalt: zeilen.length ? zeilen : [hinweis('Heute ist keine der gewählten Routinen dran.')] };
      }
    },

    kochbuch: {
      teile: () => [...((L('kochbuch-v1') || {}).einkauf || []).map((l) => ({ id: l.id, name: l.name })), { id: 'plan', name: 'Essensplan' }],
      start: ['plan'],
      sync: () => [kochbuch],
      zeichne(an) {
        if (!kochbuch.bereit()) return erstOeffnen('Das Kochbuch');
        const d = L('kochbuch-v1'), inhalt = [];
        let offen = 0;
        const punkt = (lid, pid, tun) => aendern(kochbuch, 'kochbuch-v1', (x) => {
          const l = x.einkauf.find((y) => y.id === lid), p = l && l.punkte.find((y) => y.id === pid);
          if (!p) return false;
          tun(p, l, x);
        });
        (d.einkauf || []).filter((l) => an(l.id)).forEach((l) => {
          offen += l.punkte.filter((p) => !p.an).length;
          const zeilen = [...l.punkte].sort((a, b) => a.an - b.an).map((p) => haken(p.text, !!p.an, (neu) => punkt(l.id, p.id, (q, ll, x) => {
            q.an = neu;
            const name = window.zutatName ? window.zutatName(q.name || q.text) : (q.name || q.text).trim();
            x.vorrat = x.vorrat || [];
            if (neu) { if (name && !x.vorrat.some((v) => v.toLowerCase() === name.toLowerCase())) { x.vorrat.push(name); q.neu = true; } }
            else if (q.neu) { x.vorrat = x.vorrat.filter((v) => v !== name); delete q.neu; }
          }), p.fuer || '', knopf('vk-weg', '×', () => punkt(l.id, p.id, (q, ll) => {
            ll.punkte = ll.punkte.filter((y) => y.id !== q.id);
          }), p.text + ' löschen')));
          inhalt.push(zwischen(l.name), ...(zeilen.length ? kurzListe('ek-' + l.id, zeilen, 8) : [hinweis('Liste ist leer.')]),
            eingabe('ek-' + l.id, 'Was brauchst du?', (text) => aendern(kochbuch, 'kochbuch-v1', (x) => {
              const ll = x.einkauf.find((y) => y.id === l.id); if (!ll) return false;
              ll.punkte.push({ id: uid(), text, an: false });
            })));
        });
        if (!(d.einkauf || []).length) inhalt.push(knopf('knopf zweit vk-breit', '+ Einkaufsliste anlegen', () => aendern(kochbuch, 'kochbuch-v1', (x) => {
          x.einkauf = x.einkauf || []; x.einkauf.push({ id: uid(), name: 'Einkauf', typ: 'einkauf', punkte: [] });
        })));
        if (an('plan')) {
          const zeilen = [0, 1, 2].flatMap((n) => {
            const t = tagKey(new Date(Date.now() + n * 86400000));
            return ((d.woche || {})[t] || []).map((e) => info(e.rid ? ((d.rezepte || []).find((r) => r.id === e.rid) || {}).titel || 'Rezept' : e.text, kurzTag(t)));
          });
          inhalt.push(zwischen('Essensplan'), ...(zeilen.length ? zeilen : [hinweis('Für die nächsten Tage steht nichts im Plan.')]));
        }
        return { kurz: offen ? mehrzahl(offen, 'Sache', 'Sachen') + ' offen' : 'Alles im Wagen', inhalt };
      }
    },

    haus: {
      teile: () => ((L('haus-cockpit-v1') || {}).areas || []).map((a) => ({ id: a.id, name: a.icon + ' ' + a.name })),
      sync: () => [haus],
      zeichne(an) {
        if (!haus.bereit()) return erstOeffnen('Das Haus-Cockpit');
        const d = L('haus-cockpit-v1');
        const bald = (d.settings && d.settings.soon) || 14;
        const liste = (d.tasks || []).filter((t) => an(t.area) && tageBis(t.due) <= bald).sort((a, b) => a.due.localeCompare(b.due));
        const zeilen = liste.map((t) => haken(t.title, false, () => hausErledigt(t.id), tageBis(t.due) < 0 ? 'überfällig seit ' + kurzTag(t.due) : 'fällig ' + kurzTag(t.due)));
        const ueber = liste.filter((t) => tageBis(t.due) < 0).length;
        return { kurz: ueber ? mehrzahl(ueber, 'Aufgabe', 'Aufgaben') + ' überfällig' : liste.length ? mehrzahl(liste.length, 'steht an', 'stehen an') : 'Nichts fällig',
          art: ueber ? 'schlecht' : '', inhalt: zeilen.length ? kurzListe('haus', zeilen) : [hinweis('In den nächsten ' + bald + ' Tagen ist nichts fällig.')] };
      }
    },

    vergissmeinnicht: {
      teile: () => {
        const d = L('vergissmeinnicht.v1') || {};
        return [...(d.trips || []).filter((t) => t.to >= tagKey()).map((t) => ({ id: t.id, name: '🧳 ' + t.place })), ...(d.lists || []).map((l) => ({ id: l.id, name: (l.icon || '📋') + ' ' + l.name }))];
      },
      sync: () => [vergiss],
      zeichne(an) {
        const d = L('vergissmeinnicht.v1') || {};
        const inhalt = [];
        let offen = 0;
        const hake = (art, gid, iid, tun) => aendern(vergiss, 'vergissmeinnicht.v1', (x) => {
          const i = ((x[art].find((g) => g.id === gid) || {}).items || []).find((y) => y.id === iid);
          if (!i) return false; tun(i);
        });
        const block = (titel, gruppe, art, feld) => {
          offen += gruppe.items.filter((i) => !i[feld]).length;
          inhalt.push(zwischen(titel), ...kurzListe('vm-' + gruppe.id, [...gruppe.items].sort((a, b) => a[feld] - b[feld]).map((i) => haken((i.icon ? i.icon + ' ' : '') + i.name + (i.qty > 1 ? ' × ' + i.qty : ''), !!i[feld], (neu) => hake(art, gruppe.id, i.id, (y) => {
            y[feld] = neu; if (feld === 'packed' && !neu) y.back = y.left = false;
          }))), 8));
        };
        (d.trips || []).filter((t) => t.to >= tagKey() && an(t.id)).sort((a, b) => a.from.localeCompare(b.from)).forEach((t) => block(t.place + ' · ab ' + kurzTag(t.from), t, 'trips', 'packed'));
        (d.lists || []).filter((l) => an(l.id)).forEach((l) => block(l.name, l, 'lists', 'done'));
        return { kurz: offen ? offen + ' noch nicht gepackt' : inhalt.length ? 'Alles gepackt' : 'Keine Reise geplant', inhalt: inhalt.length ? inhalt : [hinweis('Keine Reise und keine Alltagsliste.')] };
      }
    },

    anouk: {
      teile: () => [{ id: 'fotos', name: 'Foto und Video' }, { id: 'erinnerungen', name: 'Erinnerungen' }],
      sync: () => [anouk],
      zeichne(an) {
        if (!anouk.bereit()) return erstOeffnen('Die Anouk-App');
        const d = L('anouk-v1'), inhalt = [];
        let offen = 0;
        const umschalten = (art, k, neu) => aendern(anouk, 'anouk-v1', (x) => {
          x[art] = x[art] || {};
          if (neu) x[art][k] = { datum: tagKey() }; else delete x[art][k];
        });
        if (an('fotos')) {
          const wk = wochenKey(), w = !!(d.wochen || {})[wk];
          if (!w) offen++;
          inhalt.push(haken('Gesichtsfoto der Woche', w, (neu) => umschalten('wochen', wk, neu), 'bis Sonntag'));
          if (d.geburt) {
            const j = new Date(), ziel = new Date(j.getFullYear(), j.getMonth() + (j.getDate() > 19 ? 1 : 0), 19), mk = monatKey(ziel), m = !!(d.monate || {})[mk];
            if (!m) offen++;
            inhalt.push(haken('Monatsvideo', m, (neu) => umschalten('monate', mk, neu), 'bis ' + kurzTag(tagKey(ziel))));
          }
        }
        if (an('erinnerungen')) {
          const e = (d.erinnerungen || []).filter((x) => x.datum >= tagKey()).sort((a, b) => a.datum.localeCompare(b.datum)).slice(0, 4);
          if (e.length) inhalt.push(zwischen('Erinnerungen'), ...e.map((x) => info(x.text, kurzTag(x.datum))));
        }
        return { kurz: offen ? offen + ' offen' : 'Alles erledigt', inhalt: inhalt.length ? inhalt : [hinweis('Nichts anstehend.')] };
      }
    },

    rauchfrei: {
      sync: () => [rauchfrei],
      zeichne() {
        const db = L('rauchfrei.v1');
        if (!db || !db.eingerichtet) return erstOeffnen('Rauchfrei');
        const heute = tagKey(), c = db.log.filter((e) => tagKey(new Date(e.t)) === heute).length;
        const stufen = Math.floor(Math.max(0, -tageBis(db.planStart || db.start)) / Math.max(1, db.tage));
        const grenze = db.auto ? Math.max(0, db.limit - stufen * db.schritt) : db.limit;
        const plus = knopf('knopf zweit vk-breit', '+ 1 Zigarette eintragen', () => {
          const t = Date.now();
          aendern(rauchfrei, 'rauchfrei.v1', (d) => { d.log.push({ t, g: '' }); });
          H.toast('Eingetragen.', 'info', { text: 'Rückgängig', tun: () => aendern(rauchfrei, 'rauchfrei.v1', (d) => { d.log = d.log.filter((e) => e.t !== t); }) });
        });
        return { kurz: c + ' von höchstens ' + grenze, art: c > grenze ? 'schlecht' : '', inhalt: [info('Heute geraucht', c + ' / ' + grenze, c > grenze ? 'schlecht' : ''), plus] };
      }
    },

    wochenbild: {
      stand: null,
      sync: () => [wbSync],
      zeichne() {
        const d = KARTEN.wochenbild.stand || L(WB_KEY);
        if (!d || !d.titel) return { kurz: 'Noch keine Aufgabe', inhalt: [hinweis('Öffne die Foto-Challenge einmal, dann erscheint die Aufgabe hier.')] };
        const kein = wbGruppe() ? [] : [hinweis('Keine Gruppe gewählt. In Haus-Cockpit eine Gruppe wählen, dann synchronisiert die Karte.')];
        return { kurz: d.fertig + ' von ' + d.von + ' mit Foto', inhalt: [info(d.titel, 'Woche ' + (d.woche + 1) + ' · ' + d.fertig + ' von ' + d.von), ...kein] };
      }
    },

    lager: {
      stand: null,
      sync: () => [{ holen: async () => {
        const key = 'sb_publishable_18GRmrCwrUodSpv_-oZXGQ_VgpPFkkk';
        const z = await netz('https://oyesontlhecbtqshhgtk.supabase.co/rest/v1/lager_bestand?id=eq.main&select=data', key);
        KARTEN.lager.stand = z[0] && z[0].data;
      } }],
      zeichne() {
        const d = KARTEN.lager.stand || L('lager.v1');
        if (!d || !d.products) return { kurz: 'Noch kein Bestand', inhalt: [hinweis('Bestand wird geladen.')] };
        const menge = (p) => (p.pack ? Math.floor(p.stock / p.pack) : p.stock);
        const knapp = d.products.filter((p) => menge(p) <= p.threshold);
        return { kurz: knapp.length ? knapp.length + ' nachkaufen' : 'Genug da', art: knapp.length ? 'warn' : '',
          inhalt: knapp.length ? kurzListe('lager', knapp.map((p) => info((p.icon ? p.icon + ' ' : '') + p.name, menge(p) + (p.pack ? ' Kästen' : ' Stück')))) : [hinweis('Nichts unter der Mindestmenge.')] };
      }
    },

    finanzrechner: {
      teile: () => [{ id: 'fix', name: 'Fixkosten' }, { id: 'ausgaben', name: 'Ausgaben im Monat' }],
      sync: () => [finanz],
      zeichne(an) {
        if (!finanz.bereit()) return erstOeffnen('Der Finanzrechner');
        const d = L('finanzrechner.v1'), m = monatKey(), inhalt = [];
        const teiler = { monthly: 1, quarterly: 3, yearly: 12 };
        if (an('fix')) inhalt.push(info('Fixkosten je Monat', euro((d.entries || []).filter((e) => ['fix', 'abo', 'rate'].includes(e.type) && (!e.from || e.from <= m) && (!e.to || e.to >= m)).reduce((s, e) => s + e.amount / (teiler[e.interval] || 1), 0))));
        if (an('ausgaben')) inhalt.push(info('Erfasste Ausgaben diesen Monat', euro((d.txs || []).filter((t) => t.kind !== 'income' && t.date.startsWith(m)).reduce((s, t) => s + t.amount, 0))));
        return { kurz: new Date().toLocaleDateString('de-DE', { month: 'long' }), inhalt };
      }
    },

    unterstuetzung: {
      sync: () => [unter],
      zeichne() {
        if (!unter.bereit()) return erstOeffnen('Die Unterstützungs-App');
        const offen = (L('unterstuetzung-v1').eintraege || []).reduce((s, e) => s + (e.art === 'erhalten' ? e.betrag : -e.betrag), 0) / 100;
        return { kurz: euro(offen) + ' offen', inhalt: [info('Noch offen', euro(offen))] };
      }
    },

    lougenuss: {
      sync: () => [lougenuss],
      zeichne() {
        if (!lougenuss.bereit()) return erstOeffnen('Das Lougenuss-Cockpit');
        const d = L('lougenuss-cockpit-v1');
        const liefern = (d.projekte || []).filter((p) => p.termin && p.status !== 'Geliefert' && p.termin >= tagKey()).sort((a, b) => a.termin.localeCompare(b.termin)).slice(0, 4);
        const neu = (d.anfragen || []).filter((a) => a.status === 'neu').length;
        return { kurz: neu ? mehrzahl(neu, 'neue Anfrage', 'neue Anfragen') : liefern.length ? 'Nächste Lieferung ' + kurzTag(liefern[0].termin) : 'Nichts anstehend',
          art: neu ? 'warn' : '', inhalt: liefern.length ? liefern.map((p) => info(p.name, kurzTag(p.termin))) : [hinweis('Keine Lieferung geplant.')] };
      }
    },

    bugoutbag: {
      zeichne() {
        const d = L('bugoutbag.v3');
        if (!d || !d.items) return erstOeffnen('Die Bug-Out-Bag');
        const bald = d.items.flatMap((i) => (i.chargen || []).filter((c) => c.menge > 0 && c.verfall && tageBis(c.verfall) <= 60).map((c) => ({ name: i.name, verfall: c.verfall })))
          .sort((a, b) => a.verfall.localeCompare(b.verfall));
        return { kurz: bald.length ? mehrzahl(bald.length, 'läuft bald ab', 'laufen bald ab') : 'Nichts läuft ab', art: bald.length ? 'warn' : '',
          inhalt: bald.length ? kurzListe('bob', bald.map((x) => info(x.name, kurzTag(x.verfall), tageBis(x.verfall) < 0 ? 'schlecht' : ''))) : [hinweis('In den nächsten 60 Tagen läuft nichts ab.')] };
      }
    },

    tagebuch: {
      zeichne() {
        const e = (L('tagebuch.v1') || {}).entries || [];
        const heute = e.some((x) => x.date === tagKey()), monat = e.filter((x) => String(x.date).startsWith(monatKey())).length;
        return { kurz: heute ? 'Heute geschrieben' : 'Heute noch nichts', inhalt: [info('Einträge diesen Monat', String(monat)), link('tagebuch', heute ? 'Tagebuch öffnen' : 'Jetzt schreiben')] };
      }
    },

    fuerdich: {
      zeichne() {
        const d = L('fuer-dich:v1') || {};
        const naechstes = (x) => { let t = x.date; if (x.yearly && t < tagKey()) { t = new Date().getFullYear() + t.slice(4); if (t < tagKey()) t = (new Date().getFullYear() + 1) + t.slice(4); } return { name: x.name, t }; };
        const liste = [...(d.days || []), ...(d.gifts || [])].map(naechstes).filter((x) => x.t >= tagKey()).sort((a, b) => a.t.localeCompare(b.t)).slice(0, 3);
        return { kurz: liste.length ? liste[0].name + ' · ' + kurzTag(liste[0].t) : 'Nichts eingetragen', inhalt: liste.length ? liste.map((x) => info(x.name, kurzTag(x.t))) : [link('fuerdich', 'Tagesaufgabe ansehen')] };
      }
    },

    bucketshot: {
      zeichne() {
        const p = ((L('bucketshot.v1') || {}).projekte || []).map((x) => ({ name: x.name || x.titel || x.ort || 'Projekt', offen: (x.shots || []).filter((s) => !s.fertig).length })).filter((x) => x.offen);
        return { kurz: p.length ? mehrzahl(p.reduce((s, x) => s + x.offen, 0), 'Shot offen', 'Shots offen') : 'Keine offenen Shots', inhalt: p.length ? kurzListe('bs', p.map((x) => info(x.name, x.offen + ' offen'))) : [link('bucketshot', 'Projekt anlegen')] };
      }
    },

    levelirl: {
      zeichne() {
        const d = L('levelirl.v1');
        if (!d || !d.sessions) return erstOeffnen('Level-IRL');
        const min = d.sessions.filter((x) => x.date === tagKey()).reduce((a, x) => a + x.min, 0);
        return { kurz: min + ' Min. gespielt', inhalt: [info('Heute am Bildschirm gespielt', min + ' Min.'), link('levelirl', 'Level-IRL öffnen')] };
      }
    }
  };

  function hausErledigt(id) {
    let vorher = null, eintrag = null, naechster = '';
    const plus = (s, n, unit, anker) => {
      const d = vomKey(s);
      if (unit === 'days') d.setDate(d.getDate() + n);
      else if (unit === 'weeks') d.setDate(d.getDate() + 7 * n);
      else { const tag = anker || d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + (unit === 'years' ? n * 12 : n)); d.setDate(Math.min(tag, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
      return tagKey(d);
    };
    aendern(haus, 'haus-cockpit-v1', (d) => {
      const t = d.tasks.find((x) => x.id === id); if (!t) return false;
      vorher = { due: t.due, tag: t.tag, ticked: t.ticked, lastDone: t.lastDone };
      eintrag = { id: uid(), taskId: t.id, title: t.title, area: t.area, date: tagKey(), due: t.due };
      if (t.kosten) eintrag.kosten = t.kosten;
      const wer = (localStorage.getItem('ich.haus-cockpit') || '').toLowerCase();
      if (wer === 'pan' || wer === 'tinkerbell') eintrag.von = wer;
      let tag = t.tag || vomKey(t.due).getDate(), next = plus(t.due, t.n, t.u, tag);
      if (tageBis(next) <= 0) { tag = new Date().getDate(); next = plus(tagKey(), t.n, t.u); }
      t.due = next; t.tag = tag; t.ticked = {}; t.lastDone = tagKey(); naechster = next;
      d.history = d.history || []; d.history.unshift(eintrag);
    }).then(() => {
      if (!vorher) return;
      H.toast('Erledigt. Nächstes Mal ' + kurzTag(naechster).replace(/\.$/, '') + '.', 'ok', { text: 'Rückgängig', tun: () => aendern(haus, 'haus-cockpit-v1', (d) => {
        const t = d.tasks.find((x) => x.id === id); if (!t) return false;
        Object.assign(t, vorher); d.history = d.history.filter((h) => h.id !== eintrag.id);
      }) });
    });
  }

  function link(ordner, text) { return el('a', { class: 'knopf zweit vk-breit', href: 'apps/' + ordner + '/', text }); }

  /* ---------- Auswahl und Anzeige ---------- */
  const karteVon = (id) => KARTEN[id] || null;
  const liste = () => window.JHub.vorne().filter((x) => window.JHub.apps().some((a) => a.id === x.id));
  const merkeListe = (l) => { window.JHub.vorneMerken(l); zeichnen(); };
  const neuEintrag = (id) => ({ id, aus: ((karteVon(id) || {}).start || []).slice() });
  const zu = () => L('jarvis.vk-zu') || [];
  const bildVon = (a) => (a.repo ? el('b', { class: 'buchstabe', 'aria-hidden': 'true', text: a.name[0] }) : el('img', { src: 'apps/' + a.ordner + '/icons/icon-192.png', alt: '', width: '36', height: '36' }));

  function karte(e) {
    const a = window.JHub.apps().find((x) => x.id === e.id);
    const k = karteVon(e.id);
    const an = (teil) => !(e.aus || []).includes(teil);
    let r;
    try { r = k ? k.zeichne(an) : { kurz: 'Antippen zum Öffnen', inhalt: [] }; }
    catch (err) { r = { kurz: 'Daten nicht lesbar', inhalt: [hinweis('Diese Karte konnte nicht gezeichnet werden. Die App selbst öffnen.')] }; }
    // Am Handy standardmäßig zu (Julius, 31.12.2026: nur die Namen), am großen Bildschirm wie bisher offen
    const eng = !!(window.JKlappen && window.JKlappen.eng()), auf = () => L('jarvis.vk-auf') || [];
    const geschlossen = eng ? !auf().includes(e.id) : zu().includes(e.id);
    const kopf = el('header', { class: 'vk-kopf' }, [
      el('a', { href: a.repo ? window.JHub.adresse(a) : 'apps/' + a.ordner + '/', 'aria-label': a.name + ' öffnen' }, [bildVon(a)]),
      el('button', { type: 'button', class: 'vk-titel', 'aria-expanded': String(!geschlossen) }, [el('b', { text: a.name }), el('small', { class: r.art || '', text: r.kurz || '' })]),
      knopf('vk-mehrknopf', '⋯', () => einstellen(e.id), a.name + ' einstellen')
    ]);
    kopf.querySelector('.vk-titel').addEventListener('click', () => {
      const von = s.offsetHeight;
      if (eng) S('jarvis.vk-auf', geschlossen ? [...auf(), e.id] : auf().filter((x) => x !== e.id));
      else S('jarvis.vk-zu', geschlossen ? zu().filter((x) => x !== e.id) : [...zu(), e.id]);
      zeichnen();
      const neu = document.querySelector('#vorne [data-vk="' + e.id + '"]');
      if (neu && window.JKlappen) window.JKlappen.karte(neu, von, geschlossen);
    });
    const s = el('section', { class: 'vk' + (geschlossen ? ' zu' : '') }, [kopf]);
    s.style.setProperty('--c', a.farbe);
    s.dataset.vk = e.id;
    if (r.anteil !== undefined && r.anteil !== null) { const b = el('i', null); b.style.width = Math.round(r.anteil * 100) + '%'; s.append(el('div', { class: 'vk-fortschritt', 'aria-hidden': 'true' }, [b])); }
    if (!geschlossen && r.inhalt.length) s.append(el('div', { class: 'vk-inhalt' }, r.inhalt));
    return s;
  }

  function zeichnen() {
    const box = $('vorne');
    if (!box || !window.JHub.ich()) return;
    // Angefangenes in den Eingabefeldern und den Cursor behalten
    const werte = {}, aktiv = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.feld : null;
    box.querySelectorAll('input[data-feld]').forEach((i) => { if (i.value) werte[i.dataset.feld] = i.value; });
    const y = window.scrollY;
    const l = liste();
    if (l.length) box.replaceChildren(el('h2', { class: 'abschnitt', text: 'Meine Apps' }), ...l.map(karte));
    else {
      const schnell = [['todo', 'To-Do'], ['habit', 'Habits'], ['kochbuch', 'Einkauf']].map(([id, name]) => knopf('chip', '+ ' + name, () => merkeListe([...liste(), neuEintrag(id)])));
      box.replaceChildren(el('div', { class: 'vk-start' }, [el('b', { text: 'Deine Apps direkt hier' }), el('p', { class: 'sub', text: 'Abhaken und eintragen, ohne die App zu öffnen.' }), el('div', { class: 'vk-chips' }, schnell)]));
    }
    box.querySelectorAll('input[data-feld]').forEach((i) => { if (werte[i.dataset.feld]) i.value = werte[i.dataset.feld]; });
    if (aktiv) { const i = box.querySelector('input[data-feld="' + aktiv + '"]'); if (i) i.focus({ preventScroll: true }); }
    window.scrollTo(0, y);
  }

  /* Abgleich aller gezeigten Cloud-Karten, danach neu zeichnen */
  async function laden() {
    if (!window.JHub.ich()) return;
    zeichnen();
    const quellen = new Set();
    liste().forEach((e) => { const k = karteVon(e.id); if (k && k.sync) k.sync((t) => !(e.aus || []).includes(t)).forEach((q) => quellen.add(q)); });
    if (!quellen.size) return;
    await Promise.all([...quellen].map(frisch));
    zeichnen();
  }

  /* Blatt: welche Apps, welche Teile, welche Reihenfolge. nur = nur diese eine App */
  function einstellen(nur) {
    const l = liste();
    const nochmal = () => einstellen(nur);
    const setze = (neu) => { merkeListe(neu); nochmal(); laden(); };
    const zeile = (a) => {
      const i = l.findIndex((x) => x.id === a.id), e = l[i], k = karteVon(a.id);
      const box = el('input', { type: 'checkbox', role: 'switch', 'aria-label': a.name + ' auf Heute zeigen' });
      box.checked = !!e;
      box.addEventListener('change', () => setze(box.checked ? [...l, neuEintrag(a.id)] : l.filter((x) => x.id !== a.id)));
      const kopf = el('label', { class: 'anp-kopf' }, [bildVon(a), el('span', { text: a.name }), box]);
      const block = el('div', { class: 'anp' + (e ? ' an' : '') }, [kopf]);
      block.style.setProperty('--c', a.farbe);
      if (!e) return block;
      const teile = k && k.teile ? k.teile() : [];
      if (teile.length) block.append(el('div', { class: 'vk-chips' }, teile.map((t) => {
        const an = !(e.aus || []).includes(t.id);
        const c = knopf('chip' + (an ? ' aktiv' : ''), t.name, () => {
          e.aus = an ? [...(e.aus || []), t.id] : (e.aus || []).filter((x) => x !== t.id);
          setze(l);
        });
        c.setAttribute('aria-pressed', String(an));
        return c;
      })));
      const schieben = (d) => () => { const n = l.slice(); [n[i], n[i + d]] = [n[i + d], n[i]]; setze(n); };
      const hoch = knopf('chip', '↑', schieben(-1), a.name + ' höher'), runter = knopf('chip', '↓', schieben(1), a.name + ' tiefer');
      hoch.disabled = i === 0; runter.disabled = i === l.length - 1;
      block.append(el('div', { class: 'anp-reihe' }, [hoch, runter]));
      return block;
    };
    const apps = window.JHub.apps().filter((a) => !a.repo);
    const gewaehlt = l.map((e) => apps.find((a) => a.id === e.id)).filter(Boolean);
    const rest = apps.filter((a) => !gewaehlt.includes(a));
    const blattInhalt = $('plus-hg').hidden ? 0 : $('plus-hg').querySelector('.blatt').scrollTop;
    H.blatt(nur ? apps.find((a) => a.id === nur).name : 'Heute anpassen', nur
      ? [zeile(apps.find((a) => a.id === nur)), knopf('knopf zweit', 'Alle Apps wählen', () => einstellen())]
      : [el('p', { class: 'sub', text: 'Einschalten, was du auf Heute sehen willst, und antippen, welche Teile.' }), ...gewaehlt.map(zeile), gewaehlt.length && rest.length ? el('h3', { class: 'vk-zwischen', text: 'Weitere Apps' }) : el('span'), ...rest.map(zeile)]);
    $('plus-hg').querySelector('.blatt').scrollTop = blattInhalt;
  }

  // Für das Habit-Fenster auf Heute (habit-fenster.js): gleiche Speicherlogik wie die Karten
  const habitLeer = () => ({ routines: [], log: {}, petName: 'Capy', grenze: 0, v: 6 });
  window.JHabit = {
    aendern: (tun) => aendern(habit, 'habit.v1', tun, habitLeer),
    // Leer nur ohne Gruppe: sonst könnte vor dem ersten Abgleich ein leerer Stand entstehen
    lesen: () => {
      const d = L('habit.v1') || (localStorage.getItem('gruppe.habit.aktiv') ? null : habitLeer());
      if (d) { d.routines = d.routines || []; d.log = d.log || {}; }
      return d;
    },
    hinweis: (text, zurueck) => { if (H) H.toast(text, 'info', zurueck ? { text: 'Rückgängig', tun: zurueck } : undefined); },
    frisch: () => frisch(habit)
  };

  window.JVorne = {
    init(hilfen) {
      H = hilfen;
      // Geändert in einem anderen Tab (App offen nebenan)
      window.addEventListener('storage', () => { if (!$('app').hidden) zeichnen(); });
    },
    laden, zeichnen, einstellen: () => einstellen()
  };
})();
