'use strict';
/* Anmeldung und Datenbank. Die Anmeldung ist dieselbe wie in Jarvis (gleiche Adresse, gleicher Speicherplatz). */
const Daten = (() => {
  const C = window.PROMPTER_CONFIG, SITZUNG = 'jarvis.sitzung.v1';
  const KONTEN = { pan: 'pan@haushalt.local' };
  const fehler = (art, text) => Object.assign(new Error(text), { art });
  const lesen = () => { try { return JSON.parse(localStorage.getItem(SITZUNG) || 'null'); } catch { return null; } };
  const merken = (s) => localStorage.setItem(SITZUNG, JSON.stringify({
    access: s.access_token, refresh: s.refresh_token, ablauf: Date.now() + (s.expires_in || 3600) * 1000,
  }));
  async function holen(pfad, optionen) {
    try { return await fetch(C.url + pfad, optionen); }
    catch { throw fehler('netz', 'Keine Verbindung.'); }
  }
  async function auth(pfad, body) {
    const r = await holen('/auth/v1' + pfad, { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) return r.json();
    throw fehler(r.status >= 400 && r.status < 500 && r.status !== 429 ? 'anmelden' : 'netz', r.status === 429 ? 'Zu viele Versuche. Bitte kurz warten.' : 'Anmeldung fehlgeschlagen.');
  }
  let erneuert = null;   // der Erneuerungs-Schlüssel gilt nur einmal, deshalb nie zwei Erneuerungen zugleich
  async function token() {
    const s = lesen();
    if (!s) throw fehler('anmelden', 'Bitte anmelden.');
    if (s.ablauf - Date.now() > 60000) return s.access;
    erneuert ??= auth('/token?grant_type=refresh_token', { refresh_token: s.refresh }).then((n) => { merken(n); return n.access_token; }).finally(() => { erneuert = null; });
    return erneuert;
  }
  async function api(pfad, methode = 'GET', body) {
    const r = await holen('/rest/v1/' + pfad, {
      method: methode,
      headers: { apikey: C.key, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: body && JSON.stringify(body),
    });
    if (r.ok) return methode === 'GET' ? r.json() : null;
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) throw fehler('anmelden', 'Bitte neu anmelden.');
    if (r.status === 404 || d.code === '42P01' || d.code === 'PGRST205') throw fehler('einrichten', 'Datenbank noch nicht eingerichtet.');
    if (r.status === 403) throw fehler('recht', 'Dieses Konto darf das nicht. Bitte als Pan anmelden.');
    throw fehler('server', `Serverfehler ${r.status}.`);
  }
  return {
    async anmelden(name, passwort) {
      const n = name.trim().toLowerCase();
      merken(await auth('/token?grant_type=password', { email: KONTEN[n] || n, password: passwort }));
    },
    texte: () => api('prompter_texte?select=id,titel,kanal,hinweis,szenen,status,verarbeitung,meldung,erstellt&order=erstellt.desc&limit=150'),
    status: (id, status) => api('prompter_texte?id=eq.' + encodeURIComponent(id), 'PATCH', { status }),
    async senden(id, datei, mikrofon) {
      if (datei.size > 10e6) throw fehler('gross', 'Die Aufnahme ist größer als 10 MB. Bitte in kürzeren Stücken aufnehmen.');
      const url = await new Promise((gut, schlecht) => { const l = new FileReader(); l.onload = () => gut(l.result); l.onerror = schlecht; l.readAsDataURL(datei); });
      await api('prompter_aufnahmen', 'POST', { text_id: id, typ: datei.type, mikrofon: mikrofon.slice(0, 200), daten: url.slice(url.indexOf(',') + 1) });
    },
  };
})();
