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
  async function schluessel() {
    const s = lesen(); if (!s) return null;
    if (s.ablauf - Date.now() > 60000) return s.access;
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
      const r = await fetch(C.url + '/rest/v1/jarvis_daten?select=wert&key=eq.kanal_dashboard', { headers: { apikey: C.key, Authorization: 'Bearer ' + t }, cache: 'no-store' });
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
  const reihe = (k) => bereich === '48' ? k.std : k.tage.slice(-Number(bereich));
  // Ab 1.000 rundet die YouTube-Schnittstelle auf drei Stellen ab
  const aboText = (k) => k.abos === 1 ? '1 Abo' : (k.abos >= 1000 ? 'rund ' : '') + zahl(k.abos) + ' Abos';
  const summe = (r) => r.reduce((s, x) => s + x.v, 0);
  const punktName = (x) => x.h ? tag(x.h + ':00') + ', ' + Number(x.h.slice(11)) + ' Uhr' : (x.d === iso(new Date(D.stand)) ? 'Heute bis ' + uhr(D.stand) + ' Uhr' : tag(x.d + 'T12:00', true));
  // Weiche Kurve ohne Überschwingen: waagerechte Kontrollpunkte, dadurch nie höher als der echte Wert
  function pfad(w, max, b, h) {
    const p = w.map((v, i) => [i * b / (w.length - 1), h - v / (max || 1) * h]);
    const stueck = (a, n) => { let d = 'M' + p[a]; for (let i = a + 1; i <= n; i++) { const m = (p[i - 1][0] + p[i][0]) / 2; d += `C${m},${p[i - 1][1]} ${m},${p[i][1]} ${p[i]}`; } return d; };
    const n = p.length - 1;
    return { voll: stueck(0, n) + `L${b},${h}L0,${h}Z`, fest: stueck(0, n - 1), heute: stueck(n - 1, n) };
  }
  function kurve(s, w, h, decke) {
    s.setAttribute('viewBox', `0 0 1000 ${h}`);
    const p = pfad(w, Math.max(...w) * 1.04, 1000, h);
    s.replaceChildren(...(decke ? [svg('path', { d: p.voll, class: 'grund' })] : []), svg('path', { d: p.voll, class: 'flaeche' }), svg('path', { d: p.fest, class: 'linie' }), ...(p.heute ? [svg('path', { d: p.heute, class: 'linie heute' })] : []));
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
      const davor = D.kanaele.reduce((s, k) => s + summe(k.tage.slice(-14, -7)), 0);
      if (davor) vergleich = ` Das sind ${zahl(Math.abs(total - davor))} ${total >= davor ? 'mehr' : 'weniger'} als in den 7 Tagen davor.`;
    }
    $('satz').textContent = `${zeit}. ${alle[0].k.name} liegt vorn mit ${zahl(alle[0].s)}.${vergleich}`;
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
        void mehr.offsetHeight; box.classList.toggle('offen', an); mehr.inert = !an; knopf.setAttribute('aria-expanded', String(an)); fadenWeg();
      });
      return { box, w, s, r };
    });
    $('kanaele').replaceChildren(...zeilen.map((z) => z.box));
    const r0 = alle[0].r, marken = bereich === '48' ? [0, 12, 24, 36, 47] : bereich === '7' ? [0, 1, 2, 3, 4, 5, 6] : [0, 7, 14, 21, 29], schmal = innerWidth < 760;
    $('achse').replaceChildren(...marken.filter((_, i) => !schmal || i % 2 === 0).map((i) => { const e = el('span', {}, i === n - 1 ? (bereich === '48' ? 'jetzt' : 'heute') : bereich === '48' ? Number(r0[i].h.slice(11)) + ' Uhr' : tag(r0[i].d + 'T12:00')); e.style.left = i / (n - 1) * 100 + '%'; return e; }));
    faden.ges = ges; faden.total = total; faden.r = r0;
    if (erst) { $('wand').classList.add('neu'); setTimeout(() => $('wand').classList.remove('neu'), 2000); }
  }
  // Zeitfaden: läuft durch alle Kurven, die Zahlen rechts und oben zeigen den Wert an dieser Stelle
  const faden = {};
  function fadenWeg() {
    if ($('faden').hidden) return; $('faden').hidden = true;
    zeilen.forEach((z) => { z.w.textContent = zahl(z.s); }); $('summe').textContent = zahl(faden.total);
  }
  $('wand').addEventListener('pointermove', (ev) => {
    if (!D || ev.target.closest('.mehr')) return fadenWeg();
    const a = $('achse').getBoundingClientRect(), w = $('wand').getBoundingClientRect(), n = faden.r.length;
    if (ev.clientX < a.left - 12 || ev.clientX > a.right + 12 || ev.clientY > a.top) return fadenWeg();
    const i = Math.max(0, Math.min(n - 1, Math.round((ev.clientX - a.left) / a.width * (n - 1)))), f = $('faden');
    f.hidden = false; f.style.left = a.left - w.left + i / (n - 1) * a.width + 'px'; f.style.height = a.top - w.top + 'px';
    f.classList.toggle('links', i > n * .7); f.firstElementChild.textContent = punktName(faden.r[i]);
    zeilen.forEach((z) => { z.w.textContent = zahl(z.r[i].v); }); $('summe').textContent = zahl(faden.ges[i]);
  });
  $('wand').addEventListener('pointerleave', fadenWeg);

  /* ---------- Aufgeklappter Kanal ---------- */
  const wert = (t, w) => el('div', {}, el('dt', {}, t), el('dd', {}, w));
  function clipListe(titel, liste, rechts) {
    return el('div', {}, el('h3', {}, titel), liste.length ? el('ul', { class: 'liste' }, ...liste.map((v) => el('li', {}, el('a', { href: clipLink(v), ...extern }, v.titel), el('b', {}, rechts(v))))) : el('p', { class: 'leise' }, 'Noch nichts da.'));
  }
  function innen(k) {
    const max = Math.max(1, ...k.std.map((x) => x.v)), spitze = k.std.find((x) => x.v === max), t = k.tiktok;
    const balken = el('div', { class: 'stunden', role: 'img', 'aria-label': `Aufrufe je Stunde, Spitze ${zahl(max)}` }, ...k.std.map((x) => { const i = el('i', { class: x.geschaetzt ? 'g' : '', title: punktName(x) + ': ' + zahl(x.v) + (x.geschaetzt ? ' (geschätzt)' : '') }); i.style.height = x.v / max * 100 + '%'; return i; }));
    return el('div', { class: 'innen' },
      el('dl', { class: 'werte breit' }, wert('48 Stunden', zahl(summe(k.std))), wert('7 Tage', zahl(summe(k.tage.slice(-7)))), wert('30 Tage', zahl(summe(k.tage.slice(-30)))), wert('Aufrufe gesamt', zahl(k.aufrufe)),
        wert('Abos', zahl(k.abos)), wert('Clips online', zahl(k.online)), wert('Geplant', zahl(k.geplant)), wert('Likes', zahl(k.likes)), wert('Kommentare', zahl(k.kommentare)),
        k.stunden28 === null || k.stunden28 === undefined ? null : wert('Stunden geschaut, 28 Tage', k.stunden28.toLocaleString('de-DE'))),
      el('div', { class: 'breit' }, el('h3', {}, 'Letzte 48 Stunden, Stunde für Stunde'), balken, el('div', { class: 'unter' }, el('span', {}, punktName(k.std[0])), spitze && spitze.v ? el('span', {}, `Spitze: ${zahl(max)} (${punktName(spitze)})`) : null, el('span', {}, 'jetzt')), k.std.some((x) => x.geschaetzt) ? el('p', { class: 'leise' }, 'Blasse Balken sind geschätzt: Dort lagen mehr als drei Stunden zwischen zwei Messungen.') : null),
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
      const k = finde(v.kanal), b = el('img', { src: `https://i.ytimg.com/vi/${v.id}/oardefault.jpg`, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
      b.addEventListener('error', () => { b.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`; }, { once: true });
      return el('a', { class: 'clip', href: clipLink(v), ...extern, f: k.farbe }, el('div', { class: 'foto' }, b, el('strong', {}, '+' + zahl(v.neu48))), el('p', {}, v.titel), el('small', {}, el('i', { class: 'punkt' }), k.name));
    }));
  }
  function programm() {
    const heute = new Date(), tage = Array.from({ length: 7 }, (_, i) => { const d = new Date(heute); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; });
    const teile = [el('div', { class: 'kopf' }), ...tage.map((d, i) => el('div', { class: 'kopf' + (i ? '' : ' jetzt') }, i ? d.toLocaleDateString('de-DE', { weekday: 'short' }) + ' ' + d.getDate() : 'Heute'))];
    let luecken = 0, erste = 0;
    D.kanaele.filter((k) => k.menge || k.geplant).forEach((k) => {
      teile.push(el('div', { class: 'n' }, k.kurz || k.name));
      tage.forEach((d, i) => {
        const [o, p] = k.plaene[iso(d)] || [0, 0], frei = k.pausiert ? 0 : Math.max(0, k.menge - o - p); luecken += frei; if (i < 2) erste += frei;
        teile.push(el('div', { f: k.farbe, title: `${k.name}, ${tag(d)}: ${o} online, ${p} geplant, ${frei} frei`, 'aria-label': `${o} online, ${p} geplant, ${frei} frei` }, ...Array.from({ length: o }, () => el('s', { class: 'o' })), ...Array.from({ length: p }, () => el('s', { class: 'p' })), ...Array.from({ length: frei }, () => el('s'))));
      });
    });
    teile.push(el('div', { class: 'legende' }, el('span', {}, el('s', { class: 'o' }), 'online'), el('span', {}, el('s', { class: 'p' }), 'geplant'), el('span', {}, el('s'), 'noch frei')));
    $('programm').replaceChildren(...teile);
    $('programm-satz').textContent = luecken ? `${luecken} freie Plätze in den nächsten 7 Tagen, davon ${erste} heute und morgen.` : 'Alle Plätze der nächsten 7 Tage sind belegt.';
    const kommt = D.kanaele.flatMap((k) => k.naechste.map((v) => ({ k, v }))).filter((x) => new Date(x.v.wann) > heute).sort((a, b) => new Date(a.v.wann) - new Date(b.v.wann)).slice(0, 9);
    $('naechste').replaceChildren(...kommt.map(({ k, v }) => el('li', { f: k.farbe }, el('time', { datetime: v.wann }, uhr(v.wann), el('small', {}, iso(new Date(v.wann)) === iso(heute) ? 'heute' : tag(v.wann))), bild(k, 'bildchen'), el('div', {}, v.titel, el('small', {}, k.name)))));
  }
  function kampagnen() {
    $('kampagnen-teil').hidden = !D.kampagnen.length;
    const da = D.kampagnen.flatMap((c) => c.clips.filter((v) => !v.geplant && v.v >= c.ziel).map((v) => ({ c, v })));
    $('ziel').hidden = !da.length;
    $('ziel').replaceChildren(el('b', { 'aria-hidden': 'true' }, '!'), el('span', {}, da.map(({ c, v }) => `Ziel erreicht: „${v.titel}“ (${c.name}) hat ${zahl(v.v)} Aufrufe, nötig waren ${zahl(c.ziel)}.`).join(' ')));
    $('kampagnen').replaceChildren(...D.kampagnen.map((c) => { const k = finde(c.kanal);
      return el('div', { class: 'kampagne', f: k.farbe }, el('h3', {}, `${c.name} auf ${k.name}`), el('p', { class: 'leise' }, `${c.anbieter}, Geld gibt es ab ${zahl(c.ziel)} Aufrufen.` + (c.beigetreten ? '' : ' Noch nicht beigetreten.')), el('p', { class: 'warnung' }, c.hinweis),
        ...c.clips.map((v) => el('div', {}, el('div', { class: 'oben' }, el('span', {}, v.titel), el('b', {}, v.geplant ? 'geplant: ' + tag(v.wann) + ', ' + uhr(v.wann) : v.v >= c.ziel ? '! Ziel erreicht: ' + zahl(v.v) : `${zahl(v.v)} von ${zahl(c.ziel)}, noch ${zahl(c.ziel - v.v)}`)), (() => { const i = el('i'); i.style.width = Math.min(100, v.v / c.ziel * 100) + '%'; return el('div', { class: 'spur' }, i); })()))); }));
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
    $('tabelle').replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, ...kopf.map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, ...D.kanaele.map((k) => el('tr', {}, el('th', { scope: 'row' }, k.name), ...[summe(k.std), summe(k.tage.slice(-7)), summe(k.tage.slice(-30)), k.aufrufe, k.abos, k.online, k.geplant, k.tiktok ? k.tiktok.follower : '–'].map((w) => el('td', {}, typeof w === 'number' ? zahl(w) : w)))))));
  }
  function eckdaten() {
    const s = (f) => D.kanaele.reduce((a, k) => a + f(k), 0);
    $('eck').replaceChildren(...[['Abos', s((k) => k.abos)], ['TikTok-Follower', s((k) => (k.tiktok ? k.tiktok.follower : 0))], ['Clips online', s((k) => k.online)], ['Clips geplant', s((k) => k.geplant)], ['Aufrufe insgesamt', s((k) => k.aufrufe)]].map(([t, w]) => el('div', {}, el('dt', {}, t), el('dd', {}, zahl(w)))));
  }
  function zeigen(d) {
    const erst = !D; if (D && D.stand === d.stand) return; D = d;
    $('login').hidden = true; $('app').hidden = false;
    wand(erst); eckdaten(); clips(); geld(); programm(); kampagnen(); check();
  }
  document.querySelectorAll('[data-bereich]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.bereich === bereich));
    b.addEventListener('click', () => { bereich = b.dataset.bereich; localStorage.setItem('kanaele.bereich', bereich); document.querySelectorAll('[data-bereich]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('faden').hidden = true; if (D) wand(false); });
  });
  $('vollbild').addEventListener('click', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('app').hidden) laden(); });
  setInterval(() => { if (!document.hidden && !$('app').hidden) laden(); }, 5 * 60000);   // läuft auch als Dauerbild am Fernseher
  laden();
})();
