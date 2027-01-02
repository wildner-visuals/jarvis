/* Kanal-Dashboard (30.12.2026). Daten: Supabase, jarvis_daten, Schlüssel „kanal_dashboard“, nur für Pan lesbar.
   Geschrieben von Jarvis-Cockpit/kanal_zahlen.py. Aufruf mit ?soll=<Stand> warnt, wenn ein älterer Stand ankommt. */
(() => {
  'use strict';
  const C = window.JC_CONFIG, SITZUNG = 'jarvis.sitzung.v1', $ = (id) => document.getElementById(id), F = window.Feinschliff;
  const zahl = (n) => Math.round(n).toLocaleString('de-DE');
  const kurz = (n) => n >= 1e6 ? (n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Mio.' : zahl(n);
  const el = (tag, attr = {}, ...kinder) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attr)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'f') e.style.setProperty('--f', v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    e.append(...kinder.filter((k) => k !== null && k !== undefined)); return e;
  };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attr) => { const e = document.createElementNS(NS, tag); for (const k in attr) e.setAttribute(k, attr[k]); return e; };
  const uhr = (d) => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const tag = (d, lang) => new Date(d).toLocaleDateString('de-DE', lang ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' });
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const bild = (k, klasse) => el('img', { src: 'bilder/' + k.id + '.jpg', alt: '', class: klasse, f: k.farbe });
  const extern = { target: '_blank', rel: 'noopener' };
  const clipLink = (v) => 'https://www.youtube.com/shorts/' + v.id;
  let D = null, bereich = localStorage.getItem('kanaele.bereich') || '30', offen = new Set();

  /* ---------- Anmeldung: dieselbe Sitzung wie Jarvis ---------- */
  const lesen = () => { try { return JSON.parse(localStorage.getItem(SITZUNG)); } catch (e) { return null; } };
  const merken = (s) => localStorage.setItem(SITZUNG, JSON.stringify({ access: s.access_token, refresh: s.refresh_token, ablauf: Date.now() + (s.expires_in || 3600) * 1000 }));
  async function auth(art, body) {
    const r = await fetch(C.url + '/auth/v1/token?grant_type=' + art, { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error('Anmeldung'), { status: r.status });
    merken(d); return d.access_token;
  }
  // abgelehnt: dieses Token wollte die Datenbank nicht, also erneuern, auch wenn es laut Uhr noch gilt (wie in app.js)
  async function schluessel(abgelehnt) {
    const s = lesen(); if (!s) return null;
    if (s.ablauf - Date.now() > 60000 && s.access !== abgelehnt) return s.access;
    try { return await auth('refresh_token', { refresh_token: s.refresh }); }
    catch (e) {
      const n = lesen(); if (n && n.access !== s.access) return n.access;   // ein anderer Tab war schneller
      if (e.status >= 400 && e.status < 500 && e.status !== 429) { localStorage.removeItem(SITZUNG); return null; }
      throw e;
    }
  }
  function anmeldung() {
    $('app').hidden = true; $('login').hidden = false;
    if (!$('facher').children.length) $('facher').append(...['lage', 'ctw', 'visuals', 'lofi', 'promi', 'blockfunk'].map((id) => bild({ id })));
  }
  $('login-form').addEventListener('submit', async (ev) => {
    ev.preventDefault(); const knopf = $('login-knopf'); knopf.disabled = true; $('login-fehler').textContent = '';
    const n = $('name').value.trim();
    try { await auth('password', { email: n.includes('@') ? n : n.toLowerCase() + '@haushalt.local', password: $('passwort').value }); $('passwort').value = ''; await laden(); }
    catch (e) { $('login-fehler').textContent = e.status >= 400 && e.status < 500 ? 'Name oder Passwort stimmt nicht.' : 'Keine Verbindung. Prüfe das Internet und versuch es noch einmal.'; }
    knopf.disabled = false;
  });

  /* ---------- Laden ---------- */
  function meldung(text) { $('meldung').hidden = !text; $('meldung').textContent = text || ''; }
  async function laden() {
    let t; try { t = await schluessel(); } catch (e) { if (!D) ausSpeicher(); meldung('Keine Verbindung. Du siehst den letzten Stand.'); return; }
    if (!t) return anmeldung();
    if (!D) ausSpeicher();
    if (!D && F) F.leuchten(true);
    try {
      const holen = (s) => fetch(C.url + '/rest/v1/jarvis_daten?select=wert&key=eq.kanal_dashboard', { headers: { apikey: C.key, Authorization: 'Bearer ' + s }, cache: 'no-store' });
      let r = await holen(t);
      if (r.status === 401) { const neu = await schluessel(t); if (!neu) return anmeldung(); r = await holen(neu); }   // erst das zweite 401 meldet ab
      if (r.status === 401) { localStorage.removeItem(SITZUNG); return anmeldung(); }
      if (!r.ok) throw new Error(r.status);
      const z = await r.json();
      if (!z.length || !z[0].wert) { $('login').hidden = true; $('app').hidden = false; return meldung('Noch keine Zahlen da. Sag in Claude „Bring alle Zahlen auf den aktuellsten Stand“.'); }
      meldung(''); zeigen(z[0].wert);
    } catch (e) { $('login').hidden = true; $('app').hidden = false; meldung(D ? 'Keine Verbindung. Du siehst den letzten Stand.' : 'Die Zahlen sind gerade nicht erreichbar. Lade die Seite gleich noch einmal.'); }
    finally { if (F) F.leuchten(false); }
  }
  function ausSpeicher() { try { const w = JSON.parse(localStorage.getItem('jarvis.daten')).kanal_dashboard.wert; if (w) zeigen(w); } catch (e) { /* noch nichts gespeichert */ } }

  /* ---------- Zeitreihen ---------- */
  // Nur abgeschlossene Stunden und Tage: der laufende Tag sähe wie ein Absturz aus (Julius, 30.12.2026)
  const tageBis = (k, n, davor = 0) => k.tage.slice(-n - 1 - davor, -1 - davor), heuteBisher = () => D.kanaele.reduce((s, k) => s + k.tage[k.tage.length - 1].v, 0);
  const reihe = (k) => bereich === '48' ? k.std : tageBis(k, Number(bereich));
  const gestern = (d) => { const g = new Date(); g.setDate(g.getDate() - 1); return d === iso(g) ? 'gestern' : tag(d + 'T12:00'); };
  // Ab 1.000 rundet die YouTube-Schnittstelle auf drei Stellen ab
  const aboText = (k) => k.abos === 1 ? '1 Abo' : zahl(k.abos) + (k.abos >= 1000 ? '+' : '') + ' Abos';
  const summe = (r) => r.reduce((s, x) => s + x.v, 0);
  const punktName = (x) => x.h ? tag(x.h + ':00') + ', ' + Number(x.h.slice(11)) + ' Uhr' : tag(x.d + 'T12:00', true);
  // Weiche Kurve ohne Überschwingen: waagerechte Kontrollpunkte, dadurch nie höher als der echte Wert
  function pfad(w, max, b, h) {
    const p = w.map((v, i) => [i * b / (w.length - 1), h - v / (max || 1) * h]);
    const stueck = (a, n) => { let d = 'M' + p[a]; for (let i = a + 1; i <= n; i++) { const m = (p[i - 1][0] + p[i][0]) / 2; d += `C${m},${p[i - 1][1]} ${m},${p[i][1]} ${p[i]}`; } return d; };
    const n = p.length - 1;
    return { voll: stueck(0, n) + `L${b},${h}L0,${h}Z`, linie: stueck(0, n) };
  }
  function kurve(s, w, h, decke) {
    s.setAttribute('viewBox', `0 0 1000 ${h}`);
    const p = pfad(w, Math.max(...w) * 1.04, 1000, h);
    s.replaceChildren(...(decke ? [svg('path', { d: p.voll, class: 'grund' })] : []), svg('path', { d: p.voll, class: 'flaeche' }), svg('path', { d: p.linie, class: 'linie' }));
  }

  /* ---------- Wand ---------- */
  let zeilen = [];
  function wand(erst) {
    const alle = D.kanaele.map((k) => ({ k, r: reihe(k) })).map((x) => ({ ...x, s: summe(x.r) })).sort((a, b) => b.s - a.s);
    const n = alle[0].r.length, ges = Array.from({ length: n }, (_, i) => alle.reduce((s, x) => s + x.r[i].v, 0)), total = summe(alle.flatMap((x) => x.r));
    if (F && !erst && F.ziffern) F.ziffern($('summe'), zahl(total)); else $('summe').textContent = zahl(total);
    $('summe-wort').textContent = 'Aufrufe';
    const zeit = { 48: 'in 48 Stunden', 7: 'in 7 Tagen', 30: 'in 30 Tagen' }[bereich];
    let vergleich = '';
    if (bereich === '7') {
      const davor = D.kanaele.reduce((s, k) => s + summe(tageBis(k, 7, 7)), 0);
      if (davor) vergleich = ` Das sind ${zahl(Math.abs(total - davor))} ${total >= davor ? 'mehr' : 'weniger'} als in den 7 Tagen davor.`;
    }
    const heute = heuteBisher();
    $('satz').textContent = `${zeit}. ${alle[0].k.name} liegt vorn mit ${zahl(alle[0].s)}.${vergleich}` + (bereich !== '48' && heute > 0 ? ` Heute kamen schon ${zahl(heute)} dazu.` : '');
    const g = $('gesamt-kurve'); kurve(g, ges, 300);
    const defs = svg('defs', {}), lg = svg('linearGradient', { id: 'licht', x1: 0, y1: 0, x2: 0, y2: 1 });
    lg.append(svg('stop', { offset: 0, 'stop-color': '#5fd4ff', 'stop-opacity': .42 }), svg('stop', { offset: 1, 'stop-color': '#5fd4ff', 'stop-opacity': 0 })); defs.append(lg); g.prepend(defs);
    zeilen = alle.map(({ k, r, s }, i) => {
      const q = svg('svg', { preserveAspectRatio: 'none', 'aria-hidden': 'true' }); kurve(q, r.map((x) => x.v), 100, true);
      const w = el('strong', {}, zahl(s)), m = el('i', { class: 'mass' });
      requestAnimationFrame(() => requestAnimationFrame(() => { m.style.width = (alle[0].s ? s / alle[0].s * 100 : 0) + '%'; }));
      const auf = offen.has(k.id), mehr = el('div', { class: 'mehr', id: 'mehr-' + k.id }, el('div'));
      if (auf) mehr.firstChild.append(innen(k)); else mehr.inert = true;
      const knopf = el('button', { class: 'reihe', 'aria-expanded': String(auf), 'aria-controls': 'mehr-' + k.id, 'aria-label': `${k.name}, ${zahl(s)} Aufrufe ${zeit}, Einzelheiten` },
        el('span', { class: 'wer' }, bild(k), el('span', {}, el('b', {}, k.name), el('span', { class: 'abo' }, aboText(k)))),
        el('span', { class: 'bild' }, q), el('span', { class: 'wert' }, w, m));
      const box = el('div', { class: 'kanal' + (auf ? ' offen' : ''), f: k.farbe }, knopf, mehr); box.style.setProperty('--i', i + 1);
      knopf.addEventListener('click', () => {
        const an = !offen.has(k.id); an ? offen.add(k.id) : offen.delete(k.id);
        if (an && !mehr.firstChild.children.length) mehr.firstChild.append(innen(k));
        void mehr.offsetHeight; faden.mass = null; setTimeout(() => { faden.mass = null; }, 450); box.classList.toggle('offen', an); mehr.inert = !an; knopf.setAttribute('aria-expanded', String(an)); fadenWeg();
      });
      return { box, w: w.firstChild, s, r };
    });
    $('kanaele').replaceChildren(...zeilen.map((z) => z.box));
    const r0 = alle[0].r, marken = bereich === '48' ? [0, 12, 24, 36, 47] : bereich === '7' ? [0, 1, 2, 3, 4, 5, 6] : [0, 7, 14, 21, 29], schmal = innerWidth < 760;
    $('achse').replaceChildren(...marken.filter((_, i) => !schmal || i % 2 === 0).map((i) => { const e = el('span', {}, i === n - 1 ? (bereich === '48' ? (Number(r0[i].h.slice(11)) + 1) + ' Uhr' : gestern(r0[i].d)) : bereich === '48' ? Number(r0[i].h.slice(11)) + ' Uhr' : tag(r0[i].d + 'T12:00')); e.style.left = i / (n - 1) * 100 + '%'; return e; }));
    faden.ges = ges; faden.total = total; faden.r = r0; faden.mass = null; faden.i = -1;
    if (erst) { $('wand').classList.add('neu'); setTimeout(() => $('wand').classList.remove('neu'), 2000); }
  }
  // Zeitfaden: läuft durch alle Kurven, die Zahlen rechts und oben zeigen den Wert an dieser Stelle
  const faden = {};
  function fadenWeg() {
    faden.i = -1; if (faden.bild) { cancelAnimationFrame(faden.bild); faden.bild = 0; }
    if ($('faden').hidden) return; $('faden').hidden = true;
    zeilen.forEach((z) => { z.w.data = zahl(z.s); }); $('summe').textContent = zahl(faden.total);
  }
  // Maße nur neu lesen, wenn sich etwas verschoben hat. Warum: Bei jeder Mausbewegung neu zu messen hat geruckelt
  ['scroll', 'resize'].forEach((e) => addEventListener(e, () => { faden.mass = null; }, { passive: true }));
  function fadenZiel(ev) {
    if (!D || ev.target.closest('.mehr')) return fadenWeg();
    faden.x = ev.clientX; faden.y = ev.clientY;
    if (!faden.bild) faden.bild = requestAnimationFrame(fadenZeigen);
  }
  // Auch ein Antippen setzt den Zeitfaden, nicht erst das Ziehen
  ['pointerdown', 'pointermove'].forEach((n) => $('wand').addEventListener(n, fadenZiel));
  function fadenZeigen() {
    faden.bild = 0; if (!faden.mass) faden.mass = [$('achse').getBoundingClientRect(), $('wand').getBoundingClientRect()];
    const [a, w] = faden.mass, n = faden.r.length, ev = { clientX: faden.x, clientY: faden.y };
    if (ev.clientX < a.left - 12 || ev.clientX > a.right + 12 || ev.clientY > a.top) return fadenWeg();
    const i = Math.max(0, Math.min(n - 1, Math.round((ev.clientX - a.left) / a.width * (n - 1)))), f = $('faden');
    if (i === faden.i) return; faden.i = i;
    f.hidden = false; f.style.left = a.left - w.left + i / (n - 1) * a.width + 'px'; f.style.height = a.top - w.top + 'px';
    f.classList.toggle('links', i > n * .7); f.firstElementChild.textContent = punktName(faden.r[i]);
    zeilen.forEach((z) => { z.w.data = zahl(z.r[i].v); }); $('summe').textContent = zahl(faden.ges[i]);
  }
  // Beim Finger bleibt der Wert nach dem Loslassen stehen, bis man woanders tippt
  $('wand').addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') fadenWeg(); });
  addEventListener('pointerdown', (ev) => { if (!$('wand').contains(ev.target)) fadenWeg(); });

  /* ---------- Aufgeklappter Kanal ---------- */
  const wert = (t, w) => el('div', {}, el('dt', {}, t), el('dd', {}, w));
  function clipListe(titel, liste, rechts) {
    return el('div', {}, el('h3', {}, titel), liste.length ? el('ul', { class: 'liste' }, ...liste.map((v) => el('li', {}, el('a', { href: clipLink(v), ...extern }, v.titel), el('b', {}, rechts(v))))) : el('p', { class: 'leise' }, 'Noch nichts da.'));
  }
  function innen(k) {
    const max = Math.max(1, ...k.std.map((x) => x.v)), spitze = k.std.find((x) => x.v === max), t = k.tiktok;
    const balken = el('div', { class: 'stunden', role: 'img', 'aria-label': `Aufrufe je Stunde, Spitze ${zahl(max)}` }, ...k.std.map((x) => { const i = el('i', { class: x.geschaetzt ? 'g' : '', title: punktName(x) + ': ' + zahl(x.v) + (x.geschaetzt ? ' (geschätzt)' : '') }); i.style.height = x.v / max * 100 + '%'; return i; }));
    return el('div', { class: 'innen' },
      el('dl', { class: 'werte breit' }, wert('48 Stunden', zahl(summe(k.std))), wert('7 Tage', zahl(summe(tageBis(k, 7)))), wert('30 Tage', zahl(summe(tageBis(k, 30)))), wert('Aufrufe gesamt', zahl(k.aufrufe)),
        wert('Abos', zahl(k.abos)), wert('Clips online', zahl(k.online)), wert('Geplant', zahl(k.geplant)), wert('Likes', zahl(k.likes)), wert('Kommentare', zahl(k.kommentare)),
        k.stunden28 === null || k.stunden28 === undefined ? null : wert('Stunden geschaut, 28 Tage', k.stunden28.toLocaleString('de-DE'))),
      el('div', { class: 'breit' }, el('h3', {}, 'Letzte 48 Stunden, Stunde für Stunde'), balken, el('div', { class: 'unter' }, el('span', {}, punktName(k.std[0])), spitze && spitze.v ? el('span', {}, `Spitze: ${zahl(max)} (${punktName(spitze)})`) : null, el('span', {}, (Number(k.std[k.std.length - 1].h.slice(11)) + 1) + ' Uhr')), k.std.some((x) => x.geschaetzt) ? el('p', { class: 'leise' }, 'Blasse Balken sind geschätzt: Dort lagen mehr als drei Stunden zwischen zwei Messungen.') : null),
      clipListe('Beste Clips', k.beste.slice(0, 5), (v) => zahl(v.v)), clipListe('Neueste Clips', k.neueste.slice(0, 5), (v) => zahl(v.v)),
      clipListe('Als Nächstes geplant', k.naechste.slice(0, 5), (v) => tag(v.wann) + ', ' + uhr(v.wann)),
      el('div', {}, el('h3', {}, 'TikTok'), t ? el('dl', { class: 'werte' }, wert('Follower', zahl(t.follower)), wert('Likes', zahl(t.likes)), wert('Videos', zahl(t.videos)), wert('Aufrufe über Buffer', t.gemessen ? zahl(t.aufrufe) : 'folgen'), wert('Geplant', zahl(t.geplant))) : el('p', { class: 'leise' }, 'Noch kein TikTok-Konto verbunden.')),
      el('div', { class: 'wege breit' }, el('a', { href: 'https://www.youtube.com/channel/' + k.yt, ...extern }, 'Kanal ansehen'), el('a', { href: 'https://studio.youtube.com/channel/' + k.yt + '/analytics', ...extern }, 'YouTube Studio'), t ? el('a', { href: 'https://www.tiktok.com/@' + t.name, ...extern }, 'TikTok-Profil') : null));
  }

  /* ---------- Übrige Teile ---------- */
  const finde = (id) => D.kanaele.find((k) => k.id === id);
  function spur(titel, ist, ziel, stufe, zusatz) {
    const p = Math.min(100, ist / ziel * 100), i = el('i'); requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = p + '%'; }));
    const strich = stufe ? el('u') : null; if (strich) strich.style.left = stufe / ziel * 100 + '%';
    return el('div', {}, el('div', { class: 'oben' }, el('span', {}, titel), el('b', {}, kurz(ist) + ' von ' + kurz(ziel))), el('div', { class: 'spur' }, i, strich),
      el('small', {}, (ist >= ziel ? 'Geschafft.' : 'Noch ' + kurz(ziel - ist) + ' (' + p.toLocaleString('de-DE', { maximumFractionDigits: p < 1 ? 2 : 1 }) + ' % geschafft).') + (zusatz ? ' ' + zusatz : '')));
  }
  function geld() {
    const wer = (k) => el('div', { class: 'wer' }, bild(k, 'bildchen'), k.name);
    $('geld').replaceChildren(...[...D.kanaele].sort((a, b) => b.partner - a.partner || b.abos / 1000 + b.shorts90 / 1e7 - a.abos / 1000 - a.shorts90 / 1e7).map((k) => el('div', { class: 'ziel', f: k.farbe }, wer(k),
      ...(k.partner ? [el('p', { class: 'fertig' }, '✓ Verdient schon: Partnerprogramm läuft, ' + aboText(k) + '.')] : [
        spur('Abos', k.abos, 1000, 500), spur('Shorts-Aufrufe, 90 Tage', k.shorts90, 1e7, 3e6, `Gerade ${zahl(summe(k.tage.slice(-8, -1)) / 7)} am Tag, nötig ${zahl(1e7 / 90)}.`)]))));
    $('geld-tt').replaceChildren(...D.kanaele.filter((k) => k.tiktok).sort((a, b) => b.tiktok.follower - a.tiktok.follower).map((k) => el('div', { class: 'ziel', f: k.farbe }, wer(k),
      spur('Follower', k.tiktok.follower, 1e4), k.tiktok.gemessen ? spur('Aufrufe geplanter Clips, 30 Tage', k.tiktok.aufrufe30, 1e5) : el('small', {}, 'Aufrufe kommen, sobald der erste geplante Clip online und gemessen ist.'))));
  }
  function clips() {
    $('heiss').replaceChildren(...D.heiss.map((v) => {
      const k = finde(v.kanal), b = el('img', { src: `https://i.ytimg.com/vi/${v.id}/oardefault.jpg`, alt: '', width: 405, height: 720, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
      b.addEventListener('error', () => { b.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`; }, { once: true });
      return el('a', { class: 'clip', href: clipLink(v), ...extern, f: k.farbe }, el('div', { class: 'foto' }, b, el('strong', {}, '+' + zahl(v.neu48))), el('p', {}, v.titel), el('small', {}, el('i', { class: 'punkt' }), k.name));
    }));
  }
  let wo = ['TikTok', 'Instagram'].includes(localStorage.getItem('kanaele.programm')) ? localStorage.getItem('kanaele.programm') : 'YouTube';
  let woche = 0;   // 0 = ab heute, bis 4: gut ein Monat voraus
  function programm() {
    const heute = new Date(), tage = Array.from({ length: 7 }, (_, i) => { const d = new Date(heute); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + woche * 7 + i); return d; });
    const lang = (d) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }), spanne = lang(tage[0]) + ' bis ' + lang(tage[6]), jetzt = (i) => !woche && !i;
    const pfeil = (z, name, schritt) => el('button', { type: 'button', 'aria-label': name, disabled: woche + schritt < 0 || woche + schritt > 4, onclick: () => { woche += schritt; programm(); } }, z);
    const blaettern = el('div', { class: 'blaettern' }, pfeil('‹', 'Woche zurück', -1), el('span', { 'aria-live': 'polite' }, spanne), pfeil('›', 'Woche weiter', 1));
    const yt = wo === 'YouTube', quelle = (k) => yt ? k : k[wo.toLowerCase()], wt = (d) => d.toLocaleDateString('de-DE', { weekday: 'long' });
    document.querySelectorAll('#programm-wo button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.wo === wo));
    const teile = [blaettern, el('div', { class: 'kopf' }), ...tage.map((d, i) => el('div', { class: 'kopf' + (jetzt(i) ? ' jetzt' : '') }, jetzt(i) ? 'Heute' : d.toLocaleDateString('de-DE', { weekday: 'short' }) + ' ' + d.getDate()))];
    let luecken = 0, erste = 0;
    const aktiv = D.kanaele.filter((k) => k.menge && !k.pausiert), da = aktiv.filter((k) => quelle(k) && quelle(k).plaene);
    da.forEach((k) => {
      teile.push(el('div', { class: 'n' }, bild(k, 'bildchen'), el('span', {}, k.kurz || k.name)));
      tage.forEach((d, i) => {
        const [o, p] = quelle(k).plaene[iso(d)] || [0, 0], menge = quelle(k).menge || k.menge, frei = Math.max(0, menge - o - p), text = `${k.name}, ${tag(d)}: ${o} online, ${p} geplant, ${frei} frei`; luecken += frei; if (i < 2) erste += frei;
        teile.push(el('div', { class: 'tagfeld' + (jetzt(i) ? ' jetzt' : '') + (o + p + frei > 6 ? ' viele' : ''), f: k.farbe, role: 'img', title: text, 'aria-label': text },
          ...[['o', o], ['p', p], ['', frei]].flatMap(([c, n]) => Array.from({ length: n }, () => el('s', c ? { class: c } : {})))));
      });
    });
    teile.push(el('div', { class: 'legende' }, el('span', {}, el('s', { class: 'o' }), 'online'), el('span', {}, el('s', { class: 'p' }), 'geplant'), el('span', {}, el('s'), 'noch frei')));
    // Ohne Daten wird nichts geraten, sondern gesagt, was fehlt
    const ohne = aktiv.filter((k) => !da.includes(k)).map((k) => k.name);
    if (!yt && ohne.length) teile.push(el('p', { class: 'einzeln leise' }, `Kein ${wo}-Konto verbunden: ` + ohne.join(', ') + '.'));
    // Pausierte Kanäle haben keine festen Plätze, einzelne Folgen stehen mit Titel darunter
    if (yt) D.kanaele.filter((k) => k.pausiert || !k.menge).forEach((k) => k.naechste.filter((v) => new Date(v.wann) > heute && iso(new Date(v.wann)) >= iso(tage[0]) && iso(new Date(v.wann)) <= iso(tage[6])).forEach((v) =>
      teile.push(el('div', { class: 'einzeln' }, bild(k, 'bildchen'), el('div', {}, v.titel, el('small', {}, `${k.name}, einzelne Folge am ${wt(new Date(v.wann))} um ${uhr(v.wann)} Uhr`))))));
    $('programm').replaceChildren(...teile);
    $('programm-satz').textContent = !da.length ? 'Noch keine Pläne gemessen.' : woche ? (luecken ? `${luecken} freie Plätze vom ${spanne}.` : `Vom ${spanne} ist alles belegt.`) : luecken ? `${luecken} freie Plätze in den nächsten 7 Tagen, davon ${erste} heute und morgen.` : 'Alle Plätze der nächsten 7 Tage sind belegt.';
    const kommt = D.kanaele.flatMap((k) => ((quelle(k) || {}).naechste || []).map((v) => ({ k, v }))).filter((x) => new Date(x.v.wann) > heute).sort((a, b) => new Date(a.v.wann) - new Date(b.v.wann)).slice(0, 9);
    $('naechste').replaceChildren(...kommt.map(({ k, v }) => el('li', { f: k.farbe }, el('time', { datetime: v.wann }, uhr(v.wann), el('small', {}, iso(new Date(v.wann)) === iso(heute) ? 'heute' : tag(v.wann))), bild(k, 'bildchen'), el('div', {}, v.titel, el('small', {}, k.name)))));
  }
  document.querySelectorAll('#programm-wo button').forEach((b) => b.addEventListener('click', () => { wo = b.dataset.wo; localStorage.setItem('kanaele.programm', wo); programm(); }));
  function kampagnen() {
    $('kampagnen-teil').hidden = !D.kampagnen.length;
    const da = D.kampagnen.flatMap((c) => c.clips.filter((v) => !v.geplant && v.v >= c.ziel).map((v) => ({ c, v })));
    $('ziel').hidden = !da.length;
    $('ziel').replaceChildren(el('b', { 'aria-hidden': 'true' }, '!'), el('span', {}, da.map(({ c, v }) => `Ziel erreicht: „${v.titel}“ (${c.name}, ${v.wo}) hat ${zahl(v.v)} Aufrufe, nötig waren ${zahl(c.ziel)}.`).join(' ')));
    $('kampagnen').replaceChildren(...D.kampagnen.map((c) => { const k = finde(c.kanal);
      return el('div', { class: 'kampagne', f: k.farbe }, el('h3', {}, `${c.name} auf ${k.name}`), el('p', { class: 'leise' }, `${c.anbieter}, Geld gibt es ab ${zahl(c.ziel)} Aufrufen.` + (c.beigetreten ? '' : ' Noch nicht beigetreten.')), el('p', { class: 'warnung' }, c.hinweis),
        ...['YouTube', 'TikTok'].map((wo) => [wo, c.clips.filter((v) => v.wo === wo).sort((a, b) => b.v - a.v || new Date(a.wann) - new Date(b.wann))]).filter((x) => x[1].length).map(([wo, l]) => el('div', { class: 'platz' }, el('h4', {}, `${wo}, ${l.length} ${l.length === 1 ? 'Clip' : 'Clips'}`), ...l.map((v) => el('div', {}, el('div', { class: 'oben' }, el('span', {}, v.titel, v.geplant ? el('small', {}, `kommt am ${tag(v.wann)} um ${uhr(v.wann)} Uhr`) : null), el('b', {}, v.v >= c.ziel ? '! Ziel erreicht: ' + zahl(v.v) : `${zahl(v.v)} von ${zahl(c.ziel)}, noch ${zahl(c.ziel - v.v)}`)), (() => { const i = el('i'); i.style.width = Math.min(100, v.v / c.ziel * 100) + '%'; return el('div', { class: 'spur' }, i); })()))))); }));
  }
  function check() {
    const soll = new URLSearchParams(location.search).get('soll'), alt = Date.now() - new Date(D.stand) > 26 * 36e5, veraltet = soll && new Date(D.stand) < new Date(soll), gut = D.ok && !alt && !veraltet;
    const heute = iso(new Date(D.stand)) === iso(new Date()), wann = (heute ? 'heute' : tag(D.stand)) + ', ' + uhr(D.stand) + ' Uhr', s = $('siegel');
    s.className = 'siegel' + (gut ? '' : ' alt'); s.innerHTML = gut ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M7.5 12.4l3 3 6-6.6"/></svg>' : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v6M12 16.6v.1"/></svg>';
    s.append((gut ? 'Geprüft ' : alt ? 'Alter Stand: ' : veraltet ? 'Neuer Stand fehlt: ' : 'Mit Lücken: ') + wann);
    const f = D.pruefung.filter((p) => !p.ok);
    $('check-satz').textContent = `Gemessen ${wann}. ` + (f.length ? `${f.length} von ${D.pruefung.length} Prüfungen sind nicht bestanden: ${f.map((p) => p.was).join(', ')}.` : `Alle ${D.pruefung.length} Prüfungen bestanden. Tageswerte bis ${tag(D.kanaele.map((k) => k.tage.filter((t) => !t.vorlaeufig).pop()).filter(Boolean).map((t) => t.d + 'T12:00').sort().pop() || D.stand)} kommen direkt von YouTube, neuere aus eigenen Messungen.`);
    $('check-liste').replaceChildren(...D.pruefung.map((p) => el('li', {}, el('span', {}, p.ok ? '✓' : '✗'), el('span', {}, p.was), el('span', {}, p.text))));
    const kopf = ['Kanal', '48 Std.', '7 Tage', '30 Tage', 'Gesamt', 'Abos', 'Online', 'Geplant', 'TikTok-Follower'];
    $('tabelle').replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, ...kopf.map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, ...D.kanaele.map((k) => el('tr', {}, el('th', { scope: 'row' }, k.name), ...[summe(k.std), summe(tageBis(k, 7)), summe(tageBis(k, 30)), k.aufrufe, k.abos, k.online, k.geplant, k.tiktok ? k.tiktok.follower : '–'].map((w) => el('td', {}, typeof w === 'number' ? zahl(w) : w)))))));
  }
  function eckdaten() {
    const s = (f) => D.kanaele.reduce((a, k) => a + f(k), 0);
    $('eck').replaceChildren(...[['YouTube-Abos', s((k) => k.abos)], ['Clips online', s((k) => k.online)], ['Clips geplant', s((k) => k.geplant)], ['Aufrufe insgesamt', s((k) => k.aufrufe)]].map(([t, w]) => el('div', {}, el('dt', {}, t), el('dd', {}, zahl(w)))));
  }
  // Gleiche Karten wie bei TikTok. Warum: Julius fand die YouTube-Zahlen nicht, sie standen nur klein an den Kurven
  function youtube() {
    $('yt').replaceChildren(...[...D.kanaele].sort((a, b) => b.abos - a.abos || b.aufrufe - a.aufrufe).map((k) =>
      el('a', { class: 'tt', f: k.farbe, href: 'https://www.youtube.com/channel/' + k.yt, ...extern }, el('div', { class: 'wer' }, bild(k, 'bildchen'), el('span', {}, k.name, el('small', {}, k.handle))),
        ...[['Abos', zahl(k.abos) + (k.abos >= 1000 ? '+' : '')], ['Aufrufe, 30 Tage', zahl(summe(tageBis(k, 30)))], ['Likes', zahl(k.likes)], ['Videos', zahl(k.online)], ['geplant', zahl(k.geplant)]].map(([n, w]) => el('div', { class: 'tw' }, el('b', {}, w), el('small', {}, n))))));
  }
  /* Je Plattform: wie oft jeder Kanal bespielt wird und bis wann vorgeplant ist */
  let jeWo = ['tiktok', 'instagram'].includes(localStorage.getItem('kanaele.je')) ? localStorage.getItem('kanaele.je') : 'youtube';
  function jePlattform() {
    const jetzt = new Date(), yt = jeWo === 'youtube';
    document.querySelectorAll('#je-wo button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wo === jeWo)));
    const zeilen = D.kanaele.map((k) => {
      const q = yt ? k : k[jeWo];
      if (!q) return { k, ohne: true };
      const bis = yt ? q.geplantBis : q.bis;
      // Schnitt der nächsten 7 Tage ab morgen: heute ist schon halb vorbei
      const woche = Array.from({ length: 7 }, (_, i) => { const d = new Date(jetzt); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i + 1); const [o, p] = (q.plaene || {})[iso(d)] || [0, 0]; return o + p; }).reduce((a, b) => a + b, 0) / 7;
      return { k, bis, woche, geplant: yt ? q.geplant : q.kommt, raus: yt ? q.online : q.raus !== undefined ? q.raus : q.videos, tage: bis ? Math.max(0, Math.round((new Date(bis) - jetzt) / 864e5)) : 0 };
    }).sort((a, b) => !!a.ohne - !!b.ohne || (b.tage || 0) - (a.tage || 0));
    const da = zeilen.filter((z) => !z.ohne), ohne = zeilen.filter((z) => z.ohne).map((z) => z.k.name);
    $('je-satz').textContent = (da.length ? `${da.reduce((s, z) => s + (z.geplant || 0), 0)} Clips vorgeplant auf ${da.length} ${da.length === 1 ? 'Kanal' : 'Kanälen'}.` : 'Noch kein Konto verbunden.') + (ohne.length && da.length ? ' Nicht verbunden: ' + ohne.join(', ') + '.' : '');
    $('je').replaceChildren(...da.map((z) => el('li', { f: z.k.farbe }, bild(z.k, 'bildchen'),
      el('div', { class: 'wie' }, el('b', {}, z.k.name), el('small', {}, (z.woche ? z.woche.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' am Tag' : 'diese Woche nichts') + (z.raus === undefined || z.raus === null ? '' : ' · ' + zahl(z.raus) + ' online'))),
      el('div', { class: 'weit' }, el('b', {}, z.bis ? 'bis ' + new Date(z.bis).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : 'leer'), el('small', {}, z.bis ? `${z.tage} ${z.tage === 1 ? 'Tag' : 'Tage'} · ${zahl(z.geplant)} Clips` : 'nichts geplant')))));
  }
  document.querySelectorAll('#je-wo button').forEach((b) => b.addEventListener('click', () => { jeWo = b.dataset.wo; localStorage.setItem('kanaele.je', jeWo); if (D) jePlattform(); }));
  function tiktok() {
    const k = D.kanaele.filter((x) => x.tiktok).sort((a, b) => b.tiktok.follower - a.tiktok.follower || b.tiktok.aufrufe30 - a.tiktok.aufrufe30), s = (f) => k.reduce((a, x) => a + (x.tiktok[f] || 0), 0);
    $('tt-teil').hidden = !k.length;
    $('tt-eck').replaceChildren(...[['Follower', s('follower')], ['Aufrufe in 30 Tagen', s('aufrufe30')], ['Likes', s('likes')], ['Videos', s('videos')], ['Clips geplant', s('geplant')]].map(([t, w]) => el('div', {}, el('dt', {}, t), el('dd', {}, zahl(w)))));
    const start = (t) => { const w = new Date(t.naechster), tg = iso(w) === iso(new Date()) ? 'heute' : 'am ' + tag(w); return `Erster Clip ${tg} um ${uhr(w)} Uhr`; };
    $('tt').replaceChildren(...k.map((x) => { const t = x.tiktok, da = t.videos > 0;
      return el('a', { class: 'tt', f: x.farbe, href: 'https://www.tiktok.com/@' + t.name, ...extern }, el('div', { class: 'wer' }, bild(x, 'bildchen'), el('span', {}, x.name, el('small', {}, '@' + t.name))),
        ...(da ? [['Follower', t.follower], ['Aufrufe, 30 Tage', t.aufrufe30], ['Likes', t.likes], ['Videos', t.videos]].map(([n, w]) => el('div', { class: 'tw' }, el('b', {}, zahl(w)), el('small', {}, n))) : [el('p', { class: 'start' }, t.naechster ? start(t) : 'Bereit für den ersten Clip')]),
        el('div', { class: 'tw' }, el('b', {}, zahl(t.geplant)), el('small', {}, 'geplant'))); }));
  }
  function zeigen(d) {
    const erst = !D; if (D && D.stand === d.stand) return; D = d;
    $('login').hidden = true; $('app').hidden = false;
    wand(erst); eckdaten(); jePlattform(); youtube(); tiktok(); clips(); geld(); programm(); kampagnen(); check();
  }
  document.querySelectorAll('[data-bereich]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.bereich === bereich));
    b.addEventListener('click', () => { bereich = b.dataset.bereich; localStorage.setItem('kanaele.bereich', bereich); document.querySelectorAll('[data-bereich]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('faden').hidden = true; if (D) wand(false); });
  });
  $('vollbild').addEventListener('click', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('app').hidden) laden().then(() => altern(15)); });
  /* ---------- Frisch messen: Auftrag an den Mac, ohne Claude. Beim Öffnen ab 15 Minuten Alter, offen alle 2 Stunden (YouTube erlaubt nur begrenzt viele Abfragen am Tag) ---------- */
  const AUFTRAG = 'kanaele.auftrag'; let misst = false;
  async function rest(pfad, opt = {}) {
    const t = await schluessel(); if (!t) throw new Error('abgemeldet');
    const r = await fetch(C.url + '/rest/v1/' + pfad, { cache: 'no-store', ...opt, headers: { apikey: C.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', Prefer: 'return=representation' } });
    if (!r.ok) throw new Error(r.status); return r.json();
  }
  async function frisch(vonHand) {
    if (misst || !D) return; misst = true; const k = $('frisch'); k.classList.add('dreht'); k.disabled = true; $('frisch-text').textContent = 'Misst gerade …';
    let text = '';
    try {
      let a = null; try { a = JSON.parse(localStorage.getItem(AUFTRAG)); } catch (e) { /* leer */ }
      if (a) { const z = (await rest('jarvis_auftraege?id=eq.' + a.id + '&select=status'))[0]; if (!z || z.status === 'fertig' || z.status === 'fehler' || Date.now() - a.zeit > 9e5) a = null; }   // nie Aufträge stapeln, während der Mac schläft
      if (!a) { a = { id: (await rest('jarvis_auftraege', { method: 'POST', body: JSON.stringify({ art: 'aktualisieren', payload: { umfang: 'kanaele' } }) }))[0].id, zeit: Date.now() }; localStorage.setItem(AUFTRAG, JSON.stringify(a)); }
      let z = null; const ende = Date.now() + 24e4;
      while (Date.now() < ende) { await new Promise((r) => setTimeout(r, 3000)); z = (await rest('jarvis_auftraege?id=eq.' + a.id + '&select=status').catch(() => []))[0]; if (z && (z.status === 'fertig' || z.status === 'fehler')) break; }
      if (z && z.status === 'fertig') { localStorage.removeItem(AUFTRAG); await laden(); }
      else if (z && z.status === 'fehler') { localStorage.removeItem(AUFTRAG); text = 'Messen hat nicht geklappt'; }
      else text = 'Der Mac antwortet gerade nicht';
    } catch (e) { text = vonHand ? 'Keine Verbindung' : ''; }
    misst = false; k.classList.remove('dreht'); k.disabled = false; $('frisch-text').textContent = text; if (text) setTimeout(() => { if (!misst) $('frisch-text').textContent = ''; }, 8000);
  }
  const altern = (min) => { if (D && !document.hidden && Date.now() - new Date(D.stand) > min * 6e4) frisch(false); };
  $('frisch').addEventListener('click', () => frisch(true));
  setInterval(() => { if (!document.hidden && !$('app').hidden) laden(); }, 5 * 60000);   // läuft auch als Dauerbild am Fernseher
  setInterval(() => altern(120), 5 * 60000);
  laden().then(() => altern(15));
})();
