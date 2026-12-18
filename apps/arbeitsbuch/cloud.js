'use strict';
/* Privater Abgleich mit der Cloud (Supabase). Nur das Pan-Konto hat Zugriff,
   Tabelle arbeitsbuch_daten (nicht app_state, dort sehen beide Konten alles).
   Zusammenführung: Einträge werden über ihre ID vereinigt, bei gleicher ID gewinnt der neuere Stand.
   Nichts wird gelöscht. Der Anon-Schlüssel ist öffentlich vorgesehen; geschützt wird durch Login + RLS. */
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
    lokal.forEach((e) => karte.set(e.id, e));
    fern.forEach((e) => {
      const alt = karte.get(e.id);
      if (!alt) karte.set(e.id, e);
      else if (String(e.geaendert || '') > String(alt.geaendert || '')) karte.set(e.id, e);
    });
    const liste = [...karte.values()];
    const gleich = liste.length === lokal.length && liste.every((e, i) => JSON.stringify(e) === JSON.stringify(lokal[i]));
    return { liste, neu: liste.length - lokal.length, gleich };
  }

  /* Vom Button „Mit Cloud abgleichen“ aufgerufen. Fragt nur beim ersten Mal nach dem Passwort. */
  async function abgleichen() {
    let tk = await token();
    if (!tk) {
      const pw = window.prompt('Passwort für das Pan-Konto (nur auf diesem Gerät gespeichert, als Anmeldung):');
      if (!pw) return 'Abgebrochen.';
      tk = await anmelden(pw);
    }
    const lokal = window.arbeitsbuchStand();
    const fern = await holen(tk);
    const { liste, neu, gleich } = vereinigen(lokal, fern);
    if (!gleich) window.arbeitsbuchSetzen(liste);
    await schreiben(tk, liste);
    lsSet('arbeitsbuch-letzter-abgleich', new Date().toISOString());
    return 'Abgeglichen: ' + liste.length + ' Einträge' + (neu > 0 ? ' (' + neu + ' aus der Cloud dazu)' : '') + '.';
  }

  /* Nach jedem Speichern: wenn angemeldet, still hochladen. Ohne Anmeldung passiert nichts. */
  let timer = null;
  function spaeter() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!sitzung()) return;
      try {
        const tk = await token(); if (!tk) return;
        const { liste, gleich } = vereinigen(window.arbeitsbuchStand(), await holen(tk));
        if (!gleich) window.arbeitsbuchSetzen(liste);
        await schreiben(tk, liste);
      } catch (e) { /* offline, später */ }
    }, 1500);
  }

  /* Entfernt nur die Anmeldung auf diesem Gerät. Die Einträge bleiben erhalten. */
  function abmelden() { lsDel(SK); return 'Abgemeldet. Die Einträge bleiben auf diesem Gerät.'; }

  window.ArbeitsCloud = { abgleichen, spaeter, abmelden };
})();
