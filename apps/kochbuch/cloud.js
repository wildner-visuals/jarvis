'use strict';
/* Kochbuch: Gruppen mit Gruppencode statt Konten (Supabase, Funktionen kb_*).
   Der Gruppencode ist das Geheimnis einer Gruppe; die Gruppen liegen auf diesem Gerät in „kochbuch.gruppen“.
   Die App-Skripte werden erst nach der Gruppenwahl geladen (data-then). Kein CDN, nur fetch.
   Der Anon-Key ist öffentlich vorgesehen; geprüft wird in der Datenbank über den Gruppencode. */
(function () {
  const SB = 'https://xgutbeabqmyvmvlgqlwu.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhndXRiZWFicW15dm12bGdxbHd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0NTU4NzQsImV4cCI6MjExMTAzMTg3NH0.7xUAuYSlz3t0sr4G76weo1ACmIJxr2Y1sZAoR5Ya9-E';
  const me = document.currentScript;
  const KEY = me.dataset.key;
  const NEXT = (me.dataset.then || '').split(',').filter(Boolean);
  const GK = 'kochbuch.gruppen', AK = 'kochbuch.aktiv', NK = 'kochbuch.name', MK = KEY + '.sync';

  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { /* egal */ } };
  const getJSON = k => { try { return JSON.parse(lsGet(k)); } catch (e) { return null; } };
  const meta = () => getJSON(MK) || { at: null, dirty: false };
  const setMeta = m => lsSet(MK, JSON.stringify(m));
  const gruppen = () => getJSON(GK) || [];
  const setGruppen = g => lsSet(GK, JSON.stringify(g));
  const aktiv = () => { const id = lsGet(AK); return gruppen().find(g => g.id === id) || null; };
  const setAktiv = id => lsSet(AK, id || '');
  const name = () => lsGet(NK) || '';
  const fmtCode = c => { const s = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4) : s; };

  /* ---------- Netzwerk ---------- */
  async function rpc(fn, body) {
    const r = await fetch(SB + '/rest/v1/rpc/' + fn, {
      method: 'POST', body: JSON.stringify(body),
      headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }
    });
    let j = null; try { j = await r.json(); } catch (e) { /* leer */ }
    if (!r.ok) throw new Error('http ' + r.status);
    return j || {};
  }
  const FEHLER = { code: 'Der Gruppencode stimmt nicht.', name: 'Der Gruppenname braucht 1 bis 40 Zeichen.' };
  const fehlerText = e => FEHLER[e.message] || (e.message === 'Failed to fetch' ? 'Keine Verbindung. Zum Erstellen oder Beitreten braucht es Internet.' : 'Das hat nicht geklappt (' + e.message + ').');

  /* ---------- Sync ---------- */
  async function pushNow() {
    const g = aktiv(); if (!g) return;
    const raw = lsGet(KEY); if (!raw) return;
    let data; try { data = JSON.parse(raw); } catch (e) { return; }
    const r = await rpc('kb_push', { p_id: g.id, p_code: g.code, p_data: data });
    if (r.error) throw new Error(r.error);
    /* Wurde zwischenzeitlich erneut lokal gespeichert, bleibt dirty bestehen. */
    if (lsGet(KEY) === raw) setMeta({ at: r.updated_at, dirty: false });
    else setMeta({ at: r.updated_at, dirty: true });
  }
  /* Vor jedem Gruppenwechsel: offene Änderungen müssen oben sein. */
  async function sichern() {
    if (meta().dirty) await pushNow();
  }
  let timer = null, busy = false;
  function queuePush() {
    setMeta({ ...meta(), dirty: true });
    clearTimeout(timer); timer = setTimeout(flush, 800);
  }
  async function flush() {
    if (busy) { timer = setTimeout(flush, 800); return; }
    if (!meta().dirty) return;
    busy = true;
    try { await pushNow(); } catch (e) { /* offline: bleibt dirty, nächster Versuch */ }
    busy = false;
    if (meta().dirty && navigator.onLine) { clearTimeout(timer); timer = setTimeout(flush, 5000); }
  }
  /* Holt den Stand der aktiven Gruppe, wenn er in der Cloud neuer ist und hier nichts offen ist. */
  /* Gruppe ist in der Cloud nicht mehr da (anderswo gelöscht): vom Gerät nehmen, Stand sichern. */
  /* sichern=false nur bei bewusstem Löschen in der Cloud. Stand der aktiven Gruppe wird entfernt,
     damit eine neue Gruppe nicht aus Versehen die alten Rezepte übernimmt. */
  function gruppeWeg(id, sichern = true) {
    const war = lsGet(AK) === id;
    if (war && sichern && lsGet(KEY)) lsSet(KEY + '.verwaist', lsGet(KEY));
    const rest = gruppen().filter(x => x.id !== id);
    setGruppen(rest);
    if (war) { if (!rest.length) lsDel(KEY); setAktiv(rest[0] ? rest[0].id : ''); setMeta({ at: null, dirty: false }); }
    location.reload();
  }
  async function abgleich(neuladen) {
    const g = aktiv(); if (!g) return;
    try {
      if (meta().dirty) await pushNow();
      const r = await rpc('kb_pull', { p_id: g.id, p_code: g.code });
      if (r.error) throw new Error(r.error);
      setGruppen(gruppen().map(x => x.id === g.id && r.name ? { ...x, name: r.name } : x));
      if (meta().dirty || r.updated_at === meta().at) return;
      lsSet(KEY, JSON.stringify(r.data || {}));
      setMeta({ at: r.updated_at, dirty: false });
      if (neuladen) location.reload();
    } catch (e) {
      if (e.message === 'code') gruppeWeg(g.id);
      throw e;
    }
  }

  /* ---------- Gruppen (gemeinsam für Start-Maske und Mehr) ---------- */
  async function gruppeNeu(nm, gname, data) {
    const g = await rpc('kb_create', { p_name: gname, p_data: data });
    if (g.error) throw new Error(g.error);
    setGruppen([...gruppen(), { id: g.id, name: g.name, code: g.code }]);
    setAktiv(g.id); lsSet(NK, nm);
    lsSet(KEY, JSON.stringify(data));
    setMeta({ at: null, dirty: true });   /* beim nächsten Abgleich bestätigt die Cloud den Stand */
    return g;
  }
  async function gruppeBeitreten(nm, code) {
    const c = fmtCode(code);
    const g = await rpc('kb_join', { p_code: c });
    if (g.error) throw new Error(g.error);
    if (lsGet(KEY)) lsSet(KEY + '.vor-gruppe', lsGet(KEY));   /* Sicherung des bisherigen Standes auf diesem Gerät */
    setGruppen([...gruppen().filter(x => x.id !== g.id), { id: g.id, name: g.name, code: c }]);
    setAktiv(g.id); lsSet(NK, nm);
    lsSet(KEY, JSON.stringify(g.data || {}));
    setMeta({ at: g.updated_at, dirty: false });
    return g;
  }
  async function wechseln(id) {
    await sichern();
    const g = gruppen().find(x => x.id === id); if (!g) return;
    const r = await rpc('kb_pull', { p_id: g.id, p_code: g.code });
    if (r.error) { if (r.error === 'code') gruppeWeg(g.id); throw new Error(r.error); }
    setGruppen(gruppen().map(x => x.id === g.id && r.name ? { ...x, name: r.name } : x));
    setAktiv(id);
    lsSet(KEY, JSON.stringify(r.data || {}));
    setMeta({ at: r.updated_at, dirty: false });
    location.reload();
  }
  /* modus: 'rezepte' = Rezepte und Geräte dieses Stands übernehmen, Einkauf leer; 'leer' = ganz neu. */
  /* modus 'urlaub': eigene kurze Gruppe nur mit den Urlaubslisten aus „extra.einkauf“, ohne Rezepte und Plan. */
  async function neuInApp(gname, modus, extra) {
    await sichern();
    let data = {};
    if (modus === 'rezepte') {
      const d = getJSON(KEY) || {};
      data = { geraete: d.geraete || [], rezepte: d.rezepte || [], einstellungen: d.einstellungen || { schrift: 'hand' }, importe: [], einkauf: [], vorrat: [], personen: [], plan: null };
    }
    if (modus === 'urlaub') {
      data = { modus: 'urlaub', geraete: [], rezepte: [], importe: [], einstellungen: { schrift: 'hand' }, einkauf: (extra && extra.einkauf) || [], vorrat: [], personen: [], plan: null, woche: {} };
    }
    await gruppeNeu(name(), gname, data);
    location.reload();
  }
  async function beitretenInApp(gcode, nm) {
    await sichern();
    await gruppeBeitreten(nm || name(), gcode);
    location.reload();
  }
  /* Name in der Cloud und auf diesem Gerät ändern. */
  async function umbenennen(id, nm) {
    const g = gruppen().find(x => x.id === id); if (!g) throw new Error('code');
    const r = await rpc('kb_rename', { p_id: g.id, p_code: g.code, p_name: nm });
    if (r.error) { if (r.error === 'code') gruppeWeg(g.id); throw new Error(r.error); }
    setGruppen(gruppen().map(x => x.id === id ? { ...x, name: r.name } : x));
    return r;
  }
  /* In der Cloud löschen: Rezepte, Listen und Pläne dieser Gruppe sind dann weg, auch auf den anderen Geräten. */
  async function loeschen(id) {
    const g = gruppen().find(x => x.id === id); if (!g) throw new Error('code');
    const r = await rpc('kb_delete', { p_id: g.id, p_code: g.code });
    if (r.error && r.error !== 'code') throw new Error(r.error);
    gruppeWeg(g.id, false);
  }
  /* Nur auf diesem Gerät: die Gruppe bleibt in der Cloud und ist mit ihrem Code wieder erreichbar. */
  async function verlassen(id) {
    try { await sichern(); } catch (e) { /* offline: Änderungen bleiben in der Cloud-Warteschlange nicht erhalten */ }
    gruppeWeg(id);
  }

  /* ---------- Start-Maske ---------- */
  const CSS = '#cl{position:fixed;inset:0;z-index:99999;display:flex;align-items:flex-start;justify-content:center;padding:24px;overflow:auto;background:#f6efe9;color:#2a1d16;font:16px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}' +
    '@media(prefers-color-scheme:dark){#cl{background:#2a1d16;color:#f3e9e2}#cl form{background-color:#3a2a20!important}#cl input{background:#2a1d16!important;color:#f3e9e2!important;border-color:#5a4538!important}#cl .seg button{background:#2a1d16!important;color:#f3e9e2!important}#cl .seg .an{background:#b5562b!important;color:#fff!important}}' +
    '#cl form{width:100%;max-width:360px;margin-top:8vh;background:#fff url(kopf.svg) center top/100% 140px no-repeat;border-radius:20px;overflow:hidden;padding:160px 24px 24px;box-shadow:0 4px 24px rgba(0,0,0,.12)}' +
    '#cl h1{font-size:22px;margin:0 0 4px}#cl .sub{margin:0 0 14px;color:#7a6255;font-size:14px}' +
    '#cl label{display:block;font-size:13px;margin:12px 0 4px;color:#7a6255}#cl input{box-sizing:border-box;width:100%;font:inherit;padding:12px;border:1px solid #e0cfc4;border-radius:12px;background:#fff;color:inherit}' +
    '#cl .seg{display:flex;gap:8px}#cl .seg button{flex:1;margin:0;padding:10px;border:1px solid #e0cfc4;border-radius:12px;background:#fff;color:inherit;font:inherit;font-size:14px}#cl .seg .an{background:#b5562b;color:#fff;border-color:#b5562b}' +
    '#cl .go{width:100%;margin-top:18px;padding:13px;border:0;border-radius:12px;font:inherit;font-weight:600;background:#b5562b;color:#fff}#cl .go:disabled{opacity:.6}' +
    '#cl .err{color:#c0392b;font-size:14px;margin:12px 0 0;min-height:1em}#cl .code{font:700 28px ui-monospace,Menlo,monospace;letter-spacing:.08em;text-align:center;padding:14px;border:2px dashed #b5562b;border-radius:14px;margin:12px 0;user-select:all}' +
    '#cl [hidden]{display:none}';

  function gate() {
    return new Promise(resolve => {
      const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
      const box = document.createElement('div'); box.id = 'cl';
      const form = document.createElement('form'); form.autocomplete = 'off';
      form.innerHTML = '<h1></h1><p class="sub">Erstellt eine Gruppe oder tretet einer Gruppe bei. Danach landet ihr auf diesem Gerät immer in dieser Gruppe.</p>' +
        '<div class="seg"><button type="button" data-m="neu" class="an">Neue Gruppe</button><button type="button" data-m="join">Beitreten</button></div>' +
        '<label for="cln">Dein Name</label><input id="cln" maxlength="20" autocomplete="given-name" required>' +
        '<div data-feld="neu"><label for="cgn">Name der Gruppe</label><input id="cgn" maxlength="40" placeholder="z. B. Wir zwei"></div>' +
        '<div data-feld="join" hidden><label for="ccd">Gruppencode</label><input id="ccd" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD-EFGH"></div>' +
        '<div class="err" role="alert"></div><button type="submit" class="go">Gruppe erstellen</button>';
      form.querySelector('h1').textContent = document.title || 'Kochbuch';
      box.append(form); document.body.append(box);
      const cln = form.querySelector('#cln'), cgn = form.querySelector('#cgn'), ccd = form.querySelector('#ccd');
      const err = form.querySelector('.err'), btn = form.querySelector('.go');
      let m = 'neu';
      const zeige = mode => {
        m = mode; err.textContent = '';
        form.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('an', b.dataset.m === mode));
        form.querySelector('[data-feld="neu"]').hidden = mode !== 'neu';
        form.querySelector('[data-feld="join"]').hidden = mode !== 'join';
        btn.textContent = mode === 'neu' ? 'Gruppe erstellen' : 'Beitreten';
      };
      form.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => zeige(b.dataset.m)));
      form.addEventListener('submit', async ev => {
        ev.preventDefault(); err.textContent = ''; btn.disabled = true;
        const nm = cln.value.trim();
        try {
          if (!nm) throw new Error('name');
          if (m === 'neu') {
            const d = getJSON(KEY) || {};
            const g = await gruppeNeu(nm, cgn.value.trim() || 'Unsere Gruppe', d);
            /* Der Code wird nur hier gezeigt: einmal notieren oder teilen. */
            form.innerHTML = '<h1></h1><p class="sub">Gruppe angelegt. Dieser Code führt auf jedem Gerät wieder in diese Gruppe:</p><div class="code"></div>' +
              '<p class="sub">Bitte notieren oder teilen. Er wird nicht noch einmal angezeigt.</p><button type="button" class="go">Weiter</button>';
            form.querySelector('h1').textContent = g.name;
            form.querySelector('.code').textContent = g.code;
            form.querySelector('.go').addEventListener('click', () => { box.remove(); css.remove(); resolve(); });
            return;
          }
          await gruppeBeitreten(nm, ccd.value);
          box.remove(); css.remove(); resolve();
        } catch (e) {
          err.textContent = e.message === 'name' ? 'Bitte deinen Namen eintragen.' : fehlerText(e);
          btn.disabled = false;
        }
      });
      zeige('neu');
      cln.value = name();
    });
  }

  function loadScripts(list, done) {
    const next = () => {
      const src = list.shift(); if (!src) { done && done(); return; }
      const s = document.createElement('script'); s.src = src; s.onload = next; s.onerror = next; document.body.appendChild(s);
    };
    next();
  }

  /* ---------- Schnittstelle für die App ---------- */
  window.Cloud = {
    queuePush,
    user: () => name(),
    gruppen: () => gruppen(),
    aktiv: () => aktiv(),
    wechseln, neuInApp, beitretenInApp, verlassen, umbenennen, loeschen,
    logout: () => { const g = aktiv(); if (g) verlassen(g.id); },
    flush
  };

  /* ---------- Start ---------- */
  (async function boot() {
    if (!gruppen().length) { await gate(); }
    else {
      if (!aktiv()) setAktiv(gruppen()[0].id);
      try { await abgleich(false); } catch (e) { /* offline: lokal weiterarbeiten */ }
    }
    loadScripts(NEXT.slice(), null);
    addEventListener('online', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && aktiv()) abgleich(true).catch(() => {});
    });
  })();
})();
