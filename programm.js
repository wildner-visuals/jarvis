/* Kachel „Upload-Kalender“ auf Heute (31.12.2026): Programm je Plattform und die 7-Tage-Kurven.
   Daten: kanal_dashboard (nur Pan), dieselben Regeln wie kanaele/kanaele.js. Ohne Daten bleibt die Kachel weg. */
(function () {
  const PLATT = ['YouTube', 'TikTok', 'Instagram'], NS = 'http://www.w3.org/2000/svg';
  const merk = (k, erlaubt) => { const v = localStorage.getItem('jarvis.kalender.' + k); return erlaubt.includes(v) ? v : erlaubt[0]; };
  const setze = (k, v) => { try { localStorage.setItem('jarvis.kalender.' + k, v); } catch (e) { /* Speicher voll */ } };
  let D = null, ansicht = merk('ansicht', ['programm', 'zahlen']), wo = merk('wo', PLATT), box = null, gezeichnet = '', woche = 0;   // 0 = ab heute, bis 4: gut ein Monat voraus
  const el = (t, a, ...k) => { const e = document.createElement(t); for (const n in a) n === 'f' ? e.style.setProperty('--f', a[n]) : e.setAttribute(n, a[n]); e.append(...k.filter((x) => x !== null)); return e; };
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const zahl = (n) => Math.round(n || 0).toLocaleString('de-DE');
  const summe = (r) => r.reduce((s, x) => s + (x.v || 0), 0);

  function schalter(name, punkte, wert, tun) {
    return el('div', { class: 'ka-wahl', role: 'group', 'aria-label': name }, ...punkte.map(([w, t]) => {
      const b = el('button', { type: 'button', 'aria-pressed': String(w === wert) }, t);
      b.addEventListener('click', () => { tun(w); zeichne(true); });
      return b;
    }));
  }

  function programm() {
    const tage = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + woche * 7 + i); return d; });
    const kurzTag = (d) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }), spanne = kurzTag(tage[0]) + ' bis ' + kurzTag(tage[6]), jetzt = (i) => !woche && !i;
    const pfeil = (z, name, schritt) => { const b = el('button', { type: 'button', 'aria-label': name }, z); b.disabled = woche + schritt < 0 || woche + schritt > 4; b.addEventListener('click', () => { woche += schritt; zeichne(true); }); return b; };
    const quelle = (k) => wo === 'YouTube' ? k : k[wo.toLowerCase()];
    const aktiv = D.kanaele.filter((k) => k.menge && !k.pausiert), da = aktiv.filter((k) => quelle(k) && quelle(k).plaene);
    let frei7 = 0, frei2 = 0;
    const gitter = el('div', { class: 'ka-gitter' }, el('span', {}), ...tage.map((d, i) => el('span', { class: 'ka-tag' + (jetzt(i) ? ' jetzt' : '') }, jetzt(i) ? 'Heute' : d.toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2) + (woche ? ' ' + d.getDate() : ''))));
    da.forEach((k) => {
      gitter.append(el('span', { class: 'ka-name' }, k.kurz || k.name));
      tage.forEach((d, i) => {
        const q = quelle(k), [o, p] = q.plaene[iso(d)] || [0, 0], frei = Math.max(0, (q.menge || k.menge) - o - p);
        frei7 += frei; if (i < 2) frei2 += frei;
        const text = `${k.name}, ${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}: ${o} online, ${p} geplant, ${frei} frei`;
        gitter.append(el('span', { class: 'ka-feld' + (jetzt(i) ? ' jetzt' : '') + (o + p + frei > 6 ? ' viele' : ''), f: k.farbe, role: 'img', title: text, 'aria-label': text },
          ...[['o', o], ['p', p], ['', frei]].flatMap(([c, n]) => Array.from({ length: n }, () => el('s', c ? { class: c } : {})))));
      });
    });
    const ohne = aktiv.length - da.length;
    return [schalter('Plattform', PLATT.map((p) => [p, p]), wo, (w) => { wo = w; setze('wo', w); }),
      el('p', { class: 'ka-satz' }, !da.length ? `Noch kein ${wo}-Konto verbunden.` : woche ? (frei7 ? `${frei7} frei in dieser Woche.` : 'In dieser Woche ist alles belegt.') : frei7 ? `${frei7} frei in 7 Tagen, ${frei2} davon heute und morgen.` : 'Alle Plätze der nächsten 7 Tage sind belegt.'),
      da.length ? el('div', { class: 'ka-blaettern' }, pfeil('‹', 'Woche zurück', -1), el('span', { 'aria-live': 'polite' }, spanne), pfeil('›', 'Woche weiter', 1)) : null,
      da.length ? gitter : null,
      da.length ? el('p', { class: 'ka-legende' }, el('s', { class: 'o' }), 'online', el('s', { class: 'p' }), 'geplant', el('s', {}), 'frei') : null,
      da.length && ohne ? el('p', { class: 'ka-satz' }, `${ohne} ${ohne === 1 ? 'Kanal' : 'Kanäle'} ohne ${wo}-Konto.`) : null];
  }

  function linie(werte, hoehe) {
    const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'polyline'), max = Math.max(1, ...werte), n = Math.max(1, werte.length - 1);
    s.setAttribute('viewBox', `0 0 100 ${hoehe}`); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('points', werte.map((v, i) => `${(i / n * 100).toFixed(1)},${(hoehe - 2 - v / max * (hoehe - 4)).toFixed(1)}`).join(' '));
    s.append(p); return s;
  }

  function zahlen() {
    // Nur abgeschlossene Tage wie im Kanal-Dashboard: der laufende Tag sähe wie ein Absturz aus
    const reihen = D.kanaele.map((k) => ({ k, r: (k.tage || []).slice(-8, -1), davor: summe((k.tage || []).slice(-15, -8)) }));
    const ges = (reihen[0] ? reihen[0].r : []).map((_, i) => reihen.reduce((s, z) => s + ((z.r[i] || {}).v || 0), 0));
    const total = reihen.reduce((s, z) => s + summe(z.r), 0), davor = reihen.reduce((s, z) => s + z.davor, 0);
    return [el('div', { class: 'ka-haupt' }, el('b', {}, zahl(total)), el('span', {}, 'YouTube-Aufrufe in 7 Tagen' + (davor ? `, ${total >= davor ? '+' : '−'}${zahl(Math.abs(total - davor))} zur Woche davor` : ''))),
      el('div', { class: 'ka-gross' }, linie(ges, 40)),
      el('div', { class: 'ka-tage' }, ...(reihen[0] ? reihen[0].r : []).map((x) => el('span', {}, new Date(x.d + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)))),
      el('ul', { class: 'ka-liste' }, ...reihen.sort((a, b) => summe(b.r) - summe(a.r)).map(({ k, r }) =>
        el('li', { f: k.farbe }, el('span', { class: 'ka-name' }, k.kurz || k.name), linie(r.map((x) => x.v || 0), 24), el('b', {}, zahl(summe(r))))))];
  }

  function zeichne(vonHand) {
    if (!box) return;
    const karte = box.closest('.tafel'), da = !!(D && Array.isArray(D.kanaele) && D.kanaele.length);
    karte.hidden = !da;
    if (!da) return;
    // Nur neu bauen, wenn sich Daten, Wahl oder Tag ändern: sonst springt die Kachel beim Aktualisieren
    const kennung = [D.stand, ansicht, wo, iso(new Date())].join('|');
    if (!vonHand && kennung === gezeichnet) return;
    gezeichnet = kennung;
    const alt = Date.now() - new Date(D.stand) > 26 * 36e5;
    box.replaceChildren(...[schalter('Ansicht', [['programm', 'Programm'], ['zahlen', 'Zahlen']], ansicht, (w) => { ansicht = w; setze('ansicht', w); }),
      ...(ansicht === 'programm' ? programm() : zahlen()),
      alt ? el('p', { class: 'ka-satz alt' }, 'Stand ' + new Date(D.stand).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })) : null,
      el('a', { class: 'ka-mehr', href: 'kanaele/' }, 'Kanal-Dashboard ›')].filter(Boolean));
  }
  window.JProgramm = (ziel, daten) => { box = ziel; D = daten; zeichne(); };
})();
