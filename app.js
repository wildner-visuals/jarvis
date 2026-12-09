(function () {
  'use strict';

  const C = window.JC_CONFIG;
  const SITZUNG = 'jarvis.sitzung.v1';
  const $ = (id) => document.getElementById(id);
  let daten = {};        // key -> { wert, stand }
  let chatLetzteId = 0;
  let chatZeilen = [];
  let timerDaten = null;
  let timerChat = null;

  /* ---------- Hilfen ---------- */
  function el(tag, attrs, kinder) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kinder || []).forEach((k) => { if (k !== null && k !== undefined) e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return e;
  }
  function leer(text) { return el('p', { class: 'leise', text: text }); }
  function zeile(links, rechts) {
    return el('div', { class: 'zeile' }, [el('div', null, links), rechts ? el('div', { class: 'wert' }, [rechts]) : null]);
  }
  function feld(obj, namen) {
    for (const n of namen) if (obj && obj[n] !== undefined && obj[n] !== null && obj[n] !== '') return obj[n];
    return '';
  }
  function zahl(x) {
    return typeof x === 'number' ? x.toLocaleString('de-DE', { maximumFractionDigits: 2 }) : String(x ?? '');
  }
  function meldung(text) {
    const m = $('meldung');
    if (!text) { m.hidden = true; m.textContent = ''; return; }
    m.hidden = false; m.textContent = text;
  }
  /* Kurze Rückmeldung unten: art = ok | info | warn | fehler */
  let toastTimer = null;
  function toast(text, art) {
    const t = $('toast');
    t.textContent = text;
    t.className = 'toast ' + (art || 'info');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, (art === 'warn' || art === 'fehler') ? 5000 : 3000);
  }
  function verborgeneLesen() { try { return JSON.parse(localStorage.getItem('jarvis.verborgen') || '[]'); } catch (e) { return []; } }
  function verborgeneSpeichern(liste) { localStorage.setItem('jarvis.verborgen', JSON.stringify(liste)); }

  /* ---------- Anmeldung (Name und Passwort, wie bei den Familien-Apps) ---------- */
  const KONTEN = { pan: 'pan@haushalt.local' };
  function sitzungLesen() { try { return JSON.parse(localStorage.getItem(SITZUNG) || 'null'); } catch (e) { return null; } }
  function sitzungSpeichern(s) {
    if (!s) { localStorage.removeItem(SITZUNG); return; }
    localStorage.setItem(SITZUNG, JSON.stringify({
      access: s.access_token, refresh: s.refresh_token,
      ablauf: Date.now() + (s.expires_in || 3600) * 1000
    }));
  }
  async function authRuf(pfad, body) {
    const r = await fetch(C.url + '/auth/v1' + pfad, {
      method: 'POST',
      headers: { apikey: C.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.msg || d.error_description || d.error || ('Fehler ' + r.status));
    return d;
  }
  async function gueltigesToken() {
    const s = sitzungLesen();
    if (!s) return null;
    if (s.ablauf - Date.now() > 60000) return s.access;
    try {
      const neu = await authRuf('/token?grant_type=refresh_token', { refresh_token: s.refresh });
      sitzungSpeichern(neu);
      return neu.access_token;
    } catch (e) {
      sitzungSpeichern(null);
      return null;
    }
  }

  /* ---------- Daten ---------- */
  async function api(pfad, optionen) {
    const o = optionen || {};
    const t = await gueltigesToken();
    if (!t) { ansichtAnmelden(); throw new Error('Bitte neu anmelden.'); }
    const r = await fetch(C.url + '/rest/v1/' + pfad, {
      method: o.methode || 'GET',
      headers: Object.assign({ apikey: C.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, o.kopf || {}),
      body: o.body ? JSON.stringify(o.body) : undefined
    });
    if (r.status === 401) { sitzungSpeichern(null); ansichtAnmelden(); throw new Error('Sitzung abgelaufen.'); }
    if (!r.ok) throw new Error('Serverfehler ' + r.status);
    return r.status === 204 ? null : r.json();
  }

  let letzterStand = '';
  // Gibt { stand, alt, geaendert, leer } zurück, bei Fehler null
  async function datenLaden() {
    try {
      const zeilen = await api('jarvis_daten?select=key,wert,stand');
      daten = {};
      let neuster = '';
      zeilen.forEach((z) => { daten[z.key] = z; if (z.stand > neuster) neuster = z.stand; });
      const alt = !neuster || (Date.now() - new Date(neuster).getTime()) > 20 * 60 * 1000;
      const geaendert = !!neuster && neuster !== letzterStand;
      letzterStand = neuster;
      const stand = neuster ? new Date(neuster).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '';
      $('stand').textContent = neuster
        ? 'Stand ' + stand + (alt ? ' · veraltet (Mac schläft oder Sync läuft nicht)' : '')
        : 'Noch keine Daten vom Mac';
      $('stand').classList.toggle('warnung', alt);
      meldung('');
      zeichneHeute(); zeichneTermine(); zeichneZahlen(); zeichneProjekte();
      return { stand: stand, alt: alt, geaendert: geaendert, leer: !neuster };
    } catch (e) {
      if (e.message) meldung(e.message);
      return null;
    }
  }
  const w = (key) => (daten[key] && daten[key].wert) || null;

  /* ---------- Ansichten ---------- */
  function zeichneHeute() {
    const b = w('briefing');
    $('briefing').textContent = typeof b === 'string' ? b : '–';

    const tb = w('tagesbot');
    const tk = $('tagesbot-karte');
    tk.replaceChildren();
    if (tb) {
      tk.append(el('div', { class: 'kleinbuchstaben', text: 'Tagesbot · ' + feld(tb, ['stand']) }));
      if (tb.zusammenfassung) tk.append(el('p', { text: tb.zusammenfassung }));
      (tb.zahlen || []).forEach((z) => tk.append(zeile([el('div', { text: z.name }), el('div', { class: 'sub', text: z.aenderung || '' })], zahl(z.wert))));
      if ((tb.entscheidungen || []).length) {
        tk.append(el('h2', { text: 'Entscheidungen' }));
        tb.entscheidungen.forEach((e) => tk.append(zeile([el('div', { text: feld(e, ['was']) }), el('div', { class: 'sub', text: feld(e, ['vorschlag']) })])));
      }
      if ((tb.hinweise || []).length) {
        tk.append(el('details', null, [el('summary', { class: 'leise', text: 'Hinweise (' + tb.hinweise.length + ')' }), ...tb.hinweise.map((h) => el('p', { class: 'leise klein', text: h }))]));
      }
    } else {
      tk.append(el('h2', { text: 'Tagesbot' }), leer('Noch kein Lauf vorhanden.'));
    }

    const wa = w('waechter') || [];
    const wk = $('waechter-karte');
    const verborgen = verborgeneLesen();
    const sichtbar = wa.filter((x) => !verborgen.includes(x.text));
    wk.replaceChildren(el('h2', { text: 'Wächter' }));
    if (!sichtbar.length) wk.append(leer('Keine Meldungen.'));
    sichtbar.forEach((x) => {
      const aus = el('button', { class: 'knopf zweit klein-knopf', type: 'button', text: 'ausblenden' });
      aus.addEventListener('click', () => { verborgeneSpeichern([...verborgeneLesen(), x.text]); zeichneHeute(); toast('Ausgeblendet.', 'info'); });
      wk.append(zeile([el('div', null, [el('span', { class: 'stufe ' + (x.stufe || '') }), x.text || ''])], aus));
    });
    if (verborgen.length) {
      const alle = el('button', { class: 'knopf zweit klein-knopf', type: 'button', text: verborgen.length + ' ausgeblendet · alle zeigen' });
      alle.addEventListener('click', () => { verborgeneSpeichern([]); zeichneHeute(); toast('Alle Meldungen wieder sichtbar.', 'ok'); });
      wk.append(alle);
    }

    const id = w('ideen') || {};
    const il = $('ideen-liste');
    il.replaceChildren();
    const neueste = id.neueste || [];
    il.append(el('p', { class: 'leise klein', text: (id.anzahl || 0) + ' Ideen insgesamt' }));
    if (!neueste.length) il.append(leer('Keine Ideen.'));
    neueste.slice(0, 6).forEach((x) => il.append(zeile([el('div', { text: x.titel || '' }), el('div', { class: 'sub', text: x.datum || '' })])));
  }

  function zeichneTermine() {
    const t = w('termine') || {};
    for (const [id, liste] of [['termine-naechste', t.naechste], ['termine-ueberfaellig', t.ueberfaellig]]) {
      const box = $(id);
      box.replaceChildren();
      if (!liste || !liste.length) { box.append(leer(id === 'termine-naechste' ? 'Keine offenen Termine.' : 'Nichts überfällig.')); continue; }
      liste.forEach((x) => {
        const titel = typeof x === 'string' ? x : feld(x, ['titel', 'text', 'name', 'was']);
        const datum = typeof x === 'string' ? '' : feld(x, ['datum', 'zeit', 'frist', 'stand']);
        box.append(zeile([el('div', { text: titel }), el('div', { class: 'sub', text: datum })]));
      });
    }
  }

  function zeichneZahlen() {
    const c = w('content') || {};
    const v = c.verlauf || [];
    const summe = v.reduce((s, x) => s + (x.aufrufe || 0), 0);
    const yz = $('youtube-zahlen');
    yz.replaceChildren();
    yz.append(el('div', { class: 'raster' }, [
      el('div', null, [el('div', { class: 'leise klein', text: 'Videos' }), el('div', { class: 'kennzahl', text: String(v.length) })]),
      el('div', null, [el('div', { class: 'leise klein', text: 'Aufrufe gesamt' }), el('div', { class: 'kennzahl', text: zahl(summe) })])
    ]));
    const max = Math.max(1, ...v.slice(-14).map((x) => x.aufrufe || 0));
    const bx = $('youtube-balken');
    bx.replaceChildren();
    if (v.length) {
      const balken = el('div', { class: 'balken', role: 'img', 'aria-label': 'Aufrufe der letzten Videos' });
      v.slice(-14).forEach((x) => {
        const h = Math.max(2, Math.round(((x.aufrufe || 0) / max) * 100));
        balken.append(el('div', { style: 'height:' + h + '%', 'data-wert': (x.aufrufe || 0) + ' · ' + (x.datum || '') }));
      });
      bx.append(balken);
      const letztes = v.slice(-14);
      bx.append(el('div', { class: 'balken-beschriftung' }, [el('span', { text: letztes[0].datum || '' }), el('span', { text: letztes[letztes.length - 1].datum || '' })]));
    } else {
      bx.append(leer('Noch keine YouTube-Zahlen.'));
    }

    const k = (w('paper') || {}).krypto;
    const kb = $('krypto');
    kb.replaceChildren();
    if (!k) { kb.append(leer('Keine Krypto-Daten.')); return; }
    kb.append(el('div', { class: 'raster' }, [
      el('div', null, [el('div', { class: 'leise klein', text: 'Wert (Papiergeld)' }), el('div', { class: 'kennzahl', text: zahl(k.wert_eur) + ' €' })]),
      el('div', null, [el('div', { class: 'leise klein', text: 'Rendite' }), el('div', { class: 'kennzahl', text: zahl(k.rendite_prozent) + ' %' })])
    ]));
    kb.append(zeile([el('div', { text: 'Offene Positionen' })], zahl(k.offene_positionen)));
    kb.append(zeile([el('div', { text: 'Letzter Lauf' })], k.letzter_lauf || '–'));
    if (k.fazit) kb.append(el('p', { class: 'leise klein', text: k.fazit }));
    kb.append(el('p', { class: 'leise klein', text: 'Nur Testgeld (Paper-Trading), kein echtes Geld.' }));
  }

  function zeichneProjekte() {
    const p = w('projekte') || {};
    $('projekte-titel').textContent = 'Projekte (' + (p.anzahl ?? 0) + ')';
    const pl = $('projekte-liste');
    pl.replaceChildren();
    (p.zuletzt || []).forEach((x) => pl.append(zeile([el('div', { text: x.name || '' })], el('span', { class: 'sub', text: x.stand || '' }))));
    if (!(p.zuletzt || []).length) pl.append(leer('Keine Projekte.'));

    const f = w('fortschritt') || {};
    const fb = $('fortschritt');
    fb.replaceChildren();
    const filter = sessionStorage.getItem('jarvis.filter') || 'alle';
    const chips = el('div', null);
    [['alle', 'Alle'], ['laeuft', 'Läuft'], ['wartet', 'Wartet'], ['fertig', 'Fertig']].forEach(([k, t]) => {
      const b = el('button', { class: 'chip' + (filter === k ? ' aktiv' : ''), type: 'button', text: t });
      b.addEventListener('click', () => { sessionStorage.setItem('jarvis.filter', k); zeichneProjekte(); toast('Filter: ' + t, 'info'); });
      chips.append(b);
    });
    fb.append(el('p', { class: 'leise klein', text: (f.titel || '') + (f.stand ? ' · ' + f.stand : '') }), chips);
    const schritte = (f.schritte || []).filter((s) => filter === 'alle' || s.status === filter);
    if (!schritte.length) fb.append(leer('Keine Schritte in dieser Ansicht.'));
    schritte.forEach((s) => {
      const st = s.status === 'fertig' ? 'ok' : (s.status === 'laeuft' ? 'warnung' : '');
      fb.append(zeile([el('div', null, [el('span', { class: 'stufe ' + st }), s.text || ''])], el('span', { class: 'sub', text: s.status || '' })));
    });
  }

  /* ---------- Chat ---------- */
  function chatZeichnen() {
    const v = $('chat-verlauf');
    const nahe = v.scrollHeight - v.scrollTop - v.clientHeight < 80;
    v.replaceChildren();
    if (!chatZeilen.length) v.append(leer('Schreib Jarvis etwas. Die Antwort kommt, sobald dein Mac wach ist und der Sync läuft.'));
    chatZeilen.forEach((z) => {
      let klasse = 'blase ' + z.rolle;
      if (z.rolle === 'user' && !z.erledigt) klasse += ' wartet';
      if (z.rolle === 'assistant' && z.fehler) klasse += ' fehler';
      v.append(el('div', { class: klasse, text: z.text }));
    });
    if (nahe) v.scrollTop = v.scrollHeight;
  }
  async function chatLaden() {
    try {
      const zeilen = await api('jarvis_chat?select=id,rolle,text,erledigt,fehler&order=id.desc&limit=60');
      chatZeilen = zeilen.reverse();
      chatLetzteId = chatZeilen.length ? chatZeilen[chatZeilen.length - 1].id : 0;
      chatZeichnen();
    } catch (e) { if (e.message) meldung(e.message); }
  }
  let sendet = false;
  async function chatSenden(text) {
    if (sendet) return;
    sendet = true;
    $('chat-form').querySelector('button').disabled = true;
    try {
      await api('jarvis_chat', { methode: 'POST', kopf: { Prefer: 'return=minimal' }, body: { rolle: 'user', text: text } });
      await chatLaden();
      toast('Gesendet. Die Antwort kommt, sobald der Mac wach ist.', 'ok');
    } finally {
      sendet = false;
      $('chat-form').querySelector('button').disabled = false;
    }
  }

  /* ---------- Ablauf ---------- */
  function tab(name) {
    document.querySelectorAll('[data-ansicht]').forEach((s) => { s.hidden = s.dataset.ansicht !== name; });
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('aktiv', b.dataset.tab === name));
    sessionStorage.setItem('jarvis.tab', name);
    if (name === 'chat') { chatLaden(); timerChatStart(); } else { timerChatStop(); }
    window.scrollTo(0, 0);
  }
  function timerChatStart() { timerChatStop(); timerChat = setInterval(() => { if (!document.hidden) chatLaden(); }, 5000); }
  function timerChatStop() { if (timerChat) clearInterval(timerChat); timerChat = null; }
  function timerDatenStart() { if (timerDaten) clearInterval(timerDaten); timerDaten = setInterval(() => { if (!document.hidden) datenLaden(); }, 60000); }

  function ansichtAnmelden() {
    timerChatStop();
    $('app').hidden = true;
    $('login').hidden = false;
    $('login-fehler').textContent = '';
  }
  function ansichtApp() {
    $('login').hidden = true;
    $('app').hidden = false;
    tab(sessionStorage.getItem('jarvis.tab') || 'heute');
    datenLaden();
    timerDatenStart();
  }

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('login-fehler').textContent = '';
    const konto = KONTEN[$('name').value.trim().toLowerCase()];
    if (!konto) { $('login-fehler').textContent = 'Unbekannter Name.'; return; }
    try {
      const d = await authRuf('/token?grant_type=password', { email: konto, password: $('passwort').value });
      if (!d.access_token) throw new Error('Keine Sitzung erhalten.');
      sitzungSpeichern(d);
      $('passwort').value = '';
      ansichtApp();
      toast('Angemeldet.', 'ok');
    } catch (err) {
      $('login-fehler').textContent = /invalid/i.test(err.message) ? 'Name oder Passwort stimmt nicht.' : err.message;
    }
  });

  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab)));
  $('neu-laden').addEventListener('click', async () => {
    const k = $('neu-laden');
    k.classList.add('busy'); k.disabled = true;
    let r = null;
    try {
      r = await datenLaden();
      if (!$('app').hidden && sessionStorage.getItem('jarvis.tab') === 'chat') await chatLaden();
    } finally { k.classList.remove('busy'); k.disabled = false; }
    if (!r) return toast('Aktualisieren hat nicht geklappt.', 'fehler');
    if (r.leer) return toast('Der Mac hat noch keine Daten gesendet.', 'warn');
    if (r.alt) return toast('Keine frischen Daten. Letzter Stand: ' + r.stand + '. Mac schläft oder Sync läuft nicht.', 'warn');
    toast((r.geaendert ? 'Neue Daten geladen' : 'Schon aktuell') + ' · Stand ' + r.stand, 'ok');
  });
  $('abmelden').addEventListener('click', () => { sitzungSpeichern(null); ansichtAnmelden(); toast('Abgemeldet.', 'info'); });
  $('vorlesen').addEventListener('click', () => {
    const t = $('briefing').textContent;
    if (!t || t === '–') return toast('Noch kein Briefing zum Vorlesen.', 'warn');
    if (!('speechSynthesis' in window)) return toast('Vorlesen wird auf diesem Gerät nicht unterstützt.', 'fehler');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'de-DE';
    u.onend = () => toast('Vorlesen beendet.', 'info');
    speechSynthesis.speak(u);
    toast('Liest vor …', 'info');
  });

  const text = $('chat-text');
  text.addEventListener('input', () => { text.style.height = 'auto'; text.style.height = Math.min(text.scrollHeight, 140) + 'px'; });
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $('chat-form').requestSubmit();
    }
  });
  $('chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = text.value.trim();
    if (!t) return;
    text.value = ''; text.style.height = 'auto';
    try { await chatSenden(t); }
    catch (err) { toast(err.message || 'Senden hat nicht geklappt.', 'fehler'); }
  });

  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('app').hidden) datenLaden(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  // Start
  (async () => {
    if (await gueltigesToken()) ansichtApp(); else ansichtAnmelden();
  })();
})();
