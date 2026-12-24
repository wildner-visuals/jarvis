'use strict';
/* Privater Abgleich mit der Cloud (Supabase). Nur das Pan-Konto hat Zugriff,
   Tabelle arbeitsbuch_daten (nicht app_state, dort sehen beide Konten alles).
   Zusammenführung: Einträge werden über ihre ID vereinigt, bei gleicher ID gewinnt der neuere Stand.
   Vom Nutzer Gelöschtes kommt als Löschvermerk { id, geloescht: true, geaendert } mit und ersetzt den Eintrag,
   wenn es der neuere Stand ist. Fehlen allein löscht nie etwas. Der Anon-Schlüssel ist öffentlich vorgesehen; geschützt wird durch Login + RLS. */
(function () {
  const SB = 'https://xgutbeabqmyvmvlgqlwu.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhndXRiZWFicW15dm12bGdxbHd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0NTU4NzQsImV4cCI6MjExMTAzMTg3NH0.7xUAuYSlz3t0sr4G76weo1ACmIJxr2Y1sZAoR5Ya9-E';
  const MAIL = 'pan@haushalt.local';
  const SK = 'arbeitsbuch-sitzung';

  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* voll oder gesperrt */ } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* egal */ } };
  const sitzung = () => { try { return JSON.parse(lsGet(SK)); } catch (e) { return null; } };

  async function http(pfad, { methode = 'GET', body, token, prefer } = {}) {
    const kopf = { apikey: ANON, Authorization: 'Bearer ' + (token || ANON), 'Content-Type': 'application/json' };
    if (prefer) kopf.Prefer = prefer;
    const r = await fetch(SB + pfad, { method: methode, body: body ? JSON.stringify(body) : undefined, headers: kopf });
    let j = null; try { j = await r.json(); } catch (e) { /* leer */ }
    return { ok: r.ok, status: r.status, json: j };
  }
  function speichernSitzung(j) {
    const s = { access: j.access_token, refresh: j.refresh_token, exp: Math.floor(Date.now() / 1000) + (j.expires_in || 3600) };
    lsSet(SK, JSON.stringify(s)); return s.access;
  }
  async function anmelden(passwort) {
    const r = await http('/auth/v1/token?grant_type=password', { methode: 'POST', body: { email: MAIL, password: passwort } });
    if (!r.ok) throw new Error(r.status === 400 ? 'Passwort stimmt nicht.' : 'Anmeldung fehlgeschlagen (' + r.status + ').');
    return speichernSitzung(r.json);
  }
  /* Token, oder null wenn nicht angemeldet. Erneuert ein abgelaufenes Token still. */
  async function token() {
    const s = sitzung();
    if (!s || !s.access) return null;
    if (s.exp - 60 > Date.now() / 1000) return s.access;
    const r = await http('/auth/v1/token?grant_type=refresh_token', { methode: 'POST', body: { refresh_token: s.refresh } });
    if (r.ok) return speichernSitzung(r.json);
    if (r.status === 400 || r.status === 401) { lsDel(SK); return null; }
    throw new Error('offline');
  }

  async function holen(tk) {
    const r = await http('/rest/v1/arbeitsbuch_daten?id=eq.pan&select=eintraege,updated_at', { token: tk });
    if (!r.ok) throw new Error('Laden fehlgeschlagen (' + r.status + ').');
    return (r.json && r.json[0] && Array.isArray(r.json[0].eintraege)) ? r.json[0].eintraege : [];
  }
  async function schreiben(tk, eintraege) {
    const r = await http('/rest/v1/arbeitsbuch_daten?on_conflict=id', {
      methode: 'POST', token: tk, prefer: 'resolution=merge-duplicates,return=minimal',
      body: { id: 'pan', eintraege, updated_at: new Date().toISOString() }
    });
    if (!r.ok) throw new Error('Speichern fehlgeschlagen (' + r.status + ').');
  }

  /* Vereinigt zwei Listen über die ID. Bei gleicher ID gewinnt der Eintrag mit dem neueren Stand „geaendert“. */
  function vereinigen(lokal, fern) {
    const karte = new Map();
    const kennung = (e) => e.id || JSON.stringify(e);   // ohne ID nicht alle in einen Topf werfen
    lokal.concat(fern).filter((e) => e && typeof e === 'object').forEach((e) => {
      const alt = karte.get(kennung(e));
      if (!alt || String(e.geaendert || '') > String(alt.geaendert || '')) karte.set(kennung(e), e);
    });
    const liste = [...karte.values()];
    const gleich = liste.length === lokal.length && liste.every((e, i) => JSON.stringify(e) === JSON.stringify(lokal[i]));
    const lebend = (l) => l.filter((e) => !e.geloescht).length;
    return { liste, anzahl: lebend(liste), neu: lebend(liste) - lebend(lokal), gleich };
  }

  /* Vom Button „Mit Cloud abgleichen“ aufgerufen. Fragt nur beim ersten Mal nach dem Passwort. */
  async function abgleichen() {
    let tk = await token();
    if (!tk) {
      passwortMaske();   // richtige Anmeldemaske statt Eingabefenster, sonst schlägt kein Passwort-Manager etwas vor
      return 'Bitte anmelden, dann nochmal abgleichen.';
    }
    const fern = await holen(tk);
    const { liste, anzahl, neu, gleich } = vereinigen(window.arbeitsbuchStand(), fern);
    if (!gleich) window.arbeitsbuchSetzen(liste);
    await schreiben(tk, liste);
    lsSet('arbeitsbuch-letzter-abgleich', new Date().toISOString());
    return 'Abgeglichen: ' + anzahl + ' Einträge' + (neu > 0 ? ' (' + neu + ' aus der Cloud dazu)' : '') + '.';
  }

  /* Nach jedem Speichern: wenn angemeldet, still hochladen. Ohne Anmeldung passiert nichts. */
  let timer = null;
  function spaeter() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!sitzung()) return;
      try {
        const tk = await token(); if (!tk) return;
        const fern = await holen(tk);
        const { liste, gleich } = vereinigen(window.arbeitsbuchStand(), fern);
        if (!gleich) window.arbeitsbuchSetzen(liste);
        await schreiben(tk, liste);
      } catch (e) { /* offline, später */ }
    }, 1500);
  }

  /* Entfernt nur die Anmeldung auf diesem Gerät. Die Einträge bleiben erhalten. Danach fragt die App wieder nach dem Passwort. */
  function abmelden() { lsDel(SK); location.reload(); return 'Abgemeldet.'; }

  /* ---------- App-Sperre: 4-stelliger Code und optional Face ID ----------
     Der Code wird nur als Hash (PBKDF2 mit Salt) auf diesem Gerät gespeichert, nie im Klartext und nie in der Cloud.
     Face ID/Touch ID läuft über WebAuthn (Plattform-Authenticator) als reine Entsperr-Abfrage auf dem Gerät.
     Voraussetzung: einmal mit dem Pan-Passwort angemeldet. Nach 5 falschen Codes ist wieder das Passwort nötig. */
  const PK = 'arbeitsbuch-code', FK = 'arbeitsbuch-faceid', ZK = 'arbeitsbuch-code-fehler', CODE_MAX = 5;
  const codeFehler = () => parseInt(lsGet(ZK), 10) || 0;
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const unhex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
  async function hashen(code, saltHex) {
    const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unhex(saltHex), iterations: 150000, hash: 'SHA-256' }, m, 256));
  }
  const codeGesetzt = () => !!lsGet(PK);
  const faceGesetzt = () => !!lsGet(FK);
  async function codeSetzen(code) {
    if (!sitzung()) throw new Error('Bitte erst mit dem Pan-Passwort anmelden.');
    if (!/^\d{4}$/.test(code)) throw new Error('Der Code muss genau 4 Ziffern haben.');
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    lsSet(PK, JSON.stringify({ salt, hash: await hashen(code, salt) })); lsDel(ZK);
  }
  async function codePruefen(code) {
    let d; try { d = JSON.parse(lsGet(PK)); } catch (e) { d = null; }
    return !!d && (await hashen(code, d.salt)) === d.hash;
  }
  function codeEntfernen() { lsDel(PK); lsDel(FK); lsDel(ZK); }
  const faceMoeglich = () => !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
  async function faceEinrichten() {
    if (!codeGesetzt()) throw new Error('Lege zuerst einen Code fest.');
    if (!faceMoeglich()) throw new Error('Face ID geht hier nicht (nur in Safari/Home-Bildschirm-App über https).');
    const c = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Arbeitsbuch' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'pan', displayName: 'Pan' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000 } });
    lsSet(FK, hex(c.rawId));
  }
  async function faceFragen() {
    const id = lsGet(FK); if (!id) return false;
    try {
      await navigator.credentials.get({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unhex(id) }],
        userVerification: 'required', timeout: 60000 } });
      return true;
    } catch (e) { return false; }
  }
  const sperrStatus = () => ({ code: codeGesetzt(), face: faceGesetzt(), faceMoeglich: faceMoeglich() });

  const BOX = 'position:fixed;inset:0;z-index:99999;background:#14181c;color:#eaeff3;display:flex;align-items:center;justify-content:center;padding:24px;font:16px system-ui,-apple-system,sans-serif';
  const EING = 'width:100%;box-sizing:border-box;padding:12px;margin:6px 0 12px;border-radius:10px;border:1px solid #2b333b;background:#1d2329;color:#eaeff3;font:inherit';
  const GOLD = 'width:100%;padding:13px;border:0;border-radius:10px;background:#d8b26e;color:#14181c;font:inherit;font-weight:600';
  const ZWEIT = 'width:100%;padding:12px;margin-top:10px;border:1px solid #2b333b;border-radius:10px;background:none;color:#9aa6b2;font:inherit';

  /* Passwort-Maske (Erstanmeldung, oder wenn Code vergessen/gesperrt) */
  function passwortMaske() {
    const box = document.createElement('div');
    box.id = 'anmeldung'; box.style.cssText = BOX;
    box.innerHTML = '<form style="width:100%;max-width:320px">' +
      '<h1 style="font-size:22px;margin:0 0 12px">Arbeitsbuch</h1>' +
      // Namensfeld, damit Passwort-Manager den Login erkennen. Kein „Pan“ am Passwortfeld: PAN heißt auch Kartennummer („Karte scannen“).
      '<label for="anm-name" style="font-size:13px;color:#9aa6b2">Name</label>' +
      '<input id="anm-name" name="username" type="text" value="pan" readonly autocomplete="username" style="' + EING + '">' +
      '<label for="anm-pw" style="font-size:13px;color:#9aa6b2">Passwort</label>' +
      '<input id="anm-pw" name="password" type="password" autocomplete="current-password" required style="' + EING + '">' +
      '<div id="anm-fehler" role="alert" style="color:#ff7a7a;min-height:1.2em;font-size:14px"></div>' +
      '<button type="submit" style="' + GOLD + '">Anmelden</button></form>';
    document.body.appendChild(box);
    const pw = box.querySelector('#anm-pw'), fehler = box.querySelector('#anm-fehler'), knopf = box.querySelector('button');
    box.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault(); fehler.textContent = ''; knopf.disabled = true;
      try { await anmelden(pw.value); lsDel(ZK); box.remove(); }
      catch (e) { fehler.textContent = e.message === 'Failed to fetch' ? 'Keine Verbindung. Zum Anmelden braucht die App Internet.' : e.message; knopf.disabled = false; pw.select(); }
    });
    pw.focus();
  }

  /* Code-Maske: 4 Ziffern, Face ID wird beim Öffnen automatisch angeboten */
  function codeMaske() {
    const box = document.createElement('div');
    box.id = 'anmeldung'; box.style.cssText = BOX;
    box.innerHTML = '<div style="width:100%;max-width:320px;text-align:center">' +
      '<h1 style="font-size:22px;margin:0 0 6px">Arbeitsbuch</h1>' +
      '<div style="font-size:14px;color:#9aa6b2;margin-bottom:14px">Code eingeben</div>' +
      '<div id="pk-punkte" style="font-size:30px;letter-spacing:10px;height:40px">○○○○</div>' +
      '<div id="pk-fehler" role="alert" style="color:#ff7a7a;min-height:1.4em;font-size:14px;margin-bottom:8px"></div>' +
      '<div id="pk-feld" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px"></div>' +
      (faceGesetzt() ? '<button id="pk-face" style="' + ZWEIT + '">Mit Face ID entsperren</button>' : '') +
      '<button id="pk-pw" style="' + ZWEIT + '">Mit Passwort anmelden</button></div>';
    document.body.appendChild(box);
    const punkte = box.querySelector('#pk-punkte'), fehler = box.querySelector('#pk-fehler'), feld = box.querySelector('#pk-feld');
    let eingabe = '', sperre = false;
    const zeigen = () => { punkte.textContent = '●'.repeat(eingabe.length) + '○'.repeat(4 - eingabe.length); };
    const auf = () => box.remove();
    const taste = (t, wert) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
      b.style.cssText = 'padding:16px 0;font:600 22px system-ui;border:0;border-radius:12px;background:#1d2329;color:#eaeff3' + (wert === null ? ';visibility:hidden' : '');
      b.addEventListener('click', () => druecken(wert)); feld.appendChild(b);
    };
    ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach((z) => taste(z, z));
    taste('', null); taste('0', '0'); taste('⌫', 'x');
    async function druecken(w) {
      if (sperre || w === null) return;
      fehler.textContent = '';
      if (w === 'x') { eingabe = eingabe.slice(0, -1); zeigen(); return; }
      if (eingabe.length >= 4) return;
      eingabe += w; zeigen();
      if (eingabe.length < 4) return;
      sperre = true;
      const n = codeFehler() + 1; lsSet(ZK, String(n));   // vor der Prüfung zählen, sonst spart Neuladen währenddessen den Fehlversuch
      if (await codePruefen(eingabe)) { lsDel(ZK); auf(); return; }
      eingabe = ''; zeigen(); sperre = false;
      if (n >= CODE_MAX) { box.remove(); passwortMaske(); return; }   // Zähler bleibt stehen, bis das Passwort stimmt
      fehler.textContent = 'Code stimmt nicht (' + n + ' von 5).';
    }
    box.querySelector('#pk-pw').addEventListener('click', () => { box.remove(); passwortMaske(); });
    const fb = box.querySelector('#pk-face');
    const face = async () => { if (await faceFragen()) auf(); };
    if (fb) { fb.addEventListener('click', face); face(); }
  }

  /* Beim Öffnen: mit Code (und Sitzung vorhanden) nur Code/Face ID, sonst Passwort. Nach 5 falschen Codes hilft auch Neuladen nicht. */
  function sperre() { (codeGesetzt() && sitzung() && codeFehler() < CODE_MAX) ? codeMaske() : passwortMaske(); }
  sperre();

  // Löschungen von anderen Geräten ankommen lassen: beim Öffnen, Zurückkehren und wenn wieder Netz da ist (nur angemeldet)
  window.addEventListener('online', spaeter);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) spaeter(); });
  spaeter();

  window.ArbeitsCloud = { abgleichen, spaeter, abmelden, sperrStatus, codeSetzen, codeEntfernen, faceEinrichten };
})();
