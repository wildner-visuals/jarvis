/* Jarvis Plus: reine Rechenteile ohne Anzeige und ohne Netz, damit sie sich einzeln testen lassen.
   Alle Texte und Daten kommen aus dem Stand vom Mac. */
(function () {
  'use strict';
  const TAG = 86400000;
  const anfang = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const pad = (n) => String(n).padStart(2, '0');

  // „17.12.2026“ und „9:30 Uhr“ → Tage ab heute, Minuten am Tag. Selbst gerechnet, weil der Mac-Stand alt sein kann.
  function terminZeit(x, jetzt) {
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(x.datum || '');
    if (!m) return { tage: typeof x.tage === 'number' ? x.tage : null, min: null };
    const u = /(\d{1,2}):(\d{2})/.exec(x.uhrzeit || '');
    return { tage: Math.round((new Date(+m[3], +m[2] - 1, +m[1]).getTime() - anfang(jetzt)) / TAG), min: u ? +u[1] * 60 + +u[2] : null };
  }
  function tageText(t) {
    if (t === null) return '';
    return t === 0 ? 'heute' : t === 1 ? 'morgen' : t === -1 ? 'gestern' : t > 1 ? 'in ' + t + ' Tagen' : 'vor ' + -t + ' Tagen';
  }
  // „in 2 Std. 5 Min.“ bis zu einer Uhrzeit von heute (Minuten seit Mitternacht); leer, wenn schon vorbei
  function inZeit(min, jetzt) {
    const d = min === null || min === undefined ? -1 : min - (jetzt.getHours() * 60 + jetzt.getMinutes());
    if (d < 0) return '';
    if (d === 0) return 'jetzt';
    const s = Math.floor(d / 60), m = d % 60;
    return 'in ' + (s ? s + ' Std.' : '') + (s && m ? ' ' : '') + (m ? m + ' Min.' : '');
  }
  function termine(w) {
    const t = w('termine') || {};
    return [...(t.ueberfaellig || []), ...(t.naechste || [])].map((x) => (typeof x === 'string' ? { text: x } : x));
  }

  /* Offene Punkte aus allen Bereichen, das Wichtigste zuerst. min = grober Aufwand in Minuten. */
  function offenePunkte(w, sitzungen, jetzt) {
    const p = [];
    termine(w).forEach((x) => {
      const z = terminZeit(x, jetzt);
      const name = x.text || x.titel || 'Termin';
      const wann = tageText(z.tage) + (x.uhrzeit ? ', ' + x.uhrzeit : '');
      const id = 'termin:' + (x.datum || '') + ':' + name;
      if (z.tage === null) return;
      const vorbei = z.tage === 0 && z.min !== null && z.min < jetzt.getHours() * 60 + jetzt.getMinutes();
      if (z.tage < 0 || vorbei) p.push({ id, art: 'Termin vorbei', titel: name, sub: 'Erledigt oder verschieben? War ' + wann, min: 5, rang: vorbei ? 60 : 78, ziel: 'termine' });
      else if (z.tage === 0) p.push({ id, art: 'Heute', titel: name, sub: wann, min: 15, rang: 100, ziel: 'termine', uhr: z.min });
      else if (z.tage === 1) p.push({ id, art: 'Morgen', titel: name, sub: 'Kurz vorbereiten, ' + wann, min: 15, rang: 72, ziel: 'termine' });
      else if (z.tage <= 7) p.push({ id, art: 'Bald', titel: name, sub: 'Schon vorbereiten, ' + wann, min: 30, rang: 50 - z.tage, ziel: 'termine' });
    });
    (w('waechter') || []).filter((x) => x.stufe === 'bad').forEach((x) => p.push({ id: 'waechter:' + x.text, art: 'Wächter', titel: x.text, sub: 'Rote Meldung ansehen', min: 10, rang: 90, ziel: 'waechter-karte' }));
    (sitzungen || []).filter((s) => s.status === 'wartet').forEach((s, i) => p.push({ id: 'sitzung:' + s.id, art: 'Claude wartet', titel: s.titel || 'Sitzung', sub: 'Antwort lesen und weiterschicken', min: 5, rang: 64 - Math.min(i, 9), sitzung: s }));
    ((w('tagesbot') || {}).entscheidungen || []).forEach((e, i) => e.was && p.push({ id: 'entscheidung:' + e.was, art: 'Entscheidung', titel: e.was, sub: e.vorschlag || 'Ja oder Nein', min: 10, rang: 54 - i, ziel: 'tagesbot-karte' }));
    ((w('ideen') || {}).neueste || []).slice(0, 4).forEach((x, i) => p.push({ id: 'idee:' + x.titel, art: 'Idee', titel: x.titel || 'Idee', sub: 'Nächsten Schritt festlegen', min: 30, rang: 20 - i, ziel: 'ideen-karte' }));
    return p.sort((a, b) => b.rang - a.rang);
  }

  /* Genau zwei Vorschläge, die in die Zeit passen. Größere Aufgaben zuerst, damit 60 Minuten nicht mit 5-Minuten-Kram gefüllt werden. */
  function zeitfenster(punkte, minuten, runde) {
    const passt = punkte.filter((x) => x.min <= minuten);
    const gewicht = (x) => x.rang + (x.min / minuten) * 25;
    const sortiert = passt.slice().sort((a, b) => gewicht(b) - gewicht(a));
    if (sortiert.length <= 2) return sortiert;
    const start = ((runde || 0) * 2) % sortiert.length;
    return [sortiert[start], sortiert[(start + 1) % sortiert.length]];
  }

  /* Kontingent: reicht es bis zum Reset, wenn es so weitergeht? Gerechnet ab dem Messzeitpunkt. */
  function resetZeit(r) {
    if (r === null || r === undefined || r === '') return null;
    const n = Number(r);
    const t = Number.isFinite(n) ? (n < 1e11 ? n * 1000 : n) : new Date(r).getTime();   // Claude liefert Sekunden
    return Number.isFinite(t) ? t : null;
  }
  function prognose(f, standSek, jetzt) {
    const reset = resetZeit(f.reset);
    const laenge = /woche/i.test(f.label) ? 7 * TAG : 5 * 3600000;
    const mess = standSek ? standSek * 1000 : jetzt.getTime();
    if (!reset) return null;
    if (reset <= jetzt.getTime()) return { art: 'neu', reset };
    const vergangen = laenge - (reset - mess);
    if (f.verbraucht >= 100) return { art: 'leer', reset };
    if (vergangen < laenge * 0.05 || f.verbraucht < 3) return { art: 'offen', reset };
    const leer = mess + ((100 - f.verbraucht) / f.verbraucht) * vergangen;
    return leer < reset ? { art: 'knapp', reset, leer } : { art: 'reicht', reset, amEnde: Math.round((f.verbraucht / vergangen) * laenge) };
  }

  /* Was ist seit dem letzten Besuch passiert? */
  function abdruck(w) {
    const b = w('bots') || {};
    const s = {};
    (b.sitzungen || []).forEach((x) => { s[x.id] = x.status; });
    const p = {};
    const pr = w('projekte') || {};
    (pr.alle || pr.zuletzt || []).forEach((x) => { p[x.name] = x.stand; });
    return {
      ideen: (w('ideen') || {}).anzahl || 0,
      aufrufe: ((w('content') || {}).verlauf || []).reduce((n, x) => n + (x.aufrufe || 0), 0),
      sitzungen: s, projekte: p,
      waechter: (w('waechter') || []).filter((x) => x.stufe !== 'ok').map((x) => x.text)
    };
  }
  function unterschied(alt, neu) {
    const aus = [];
    const mehr = (n, ein, viele) => n + ' ' + (n === 1 ? ein : viele);
    const wartet = Object.keys(neu.sitzungen).filter((k) => neu.sitzungen[k] === 'wartet' && alt.sitzungen[k] !== 'wartet').length;
    if (wartet) aus.push({ text: mehr(wartet, 'Sitzung wartet neu auf dich', 'Sitzungen warten neu auf dich'), ziel: 'sitzungen-karte' });
    const meld = neu.waechter.filter((x) => !alt.waechter.includes(x)).length;
    if (meld) aus.push({ text: mehr(meld, 'neue Wächter-Meldung', 'neue Wächter-Meldungen'), ziel: 'waechter-karte' });
    if (neu.ideen > alt.ideen) aus.push({ text: mehr(neu.ideen - alt.ideen, 'neue Idee', 'neue Ideen'), ziel: 'ideen-karte' });
    if (alt.aufrufe && neu.aufrufe > alt.aufrufe) aus.push({ text: '+' + (neu.aufrufe - alt.aufrufe).toLocaleString('de-DE') + ' Aufrufe auf YouTube', ziel: 'zahlen' });
    const proj = Object.keys(neu.projekte).filter((k) => alt.projekte[k] !== neu.projekte[k]);
    if (Object.keys(alt.projekte).length && proj.length) aus.push({ text: proj.length === 1 ? 'Projekt „' + proj[0] + '“ geändert' : proj.length + ' Projekte geändert', ziel: 'projekte' });
    return aus;
  }

  /* Suche: alle Wörter müssen vorkommen, Umlaute und Großschreibung egal */
  const glatt = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');
  function verzeichnis(w, sitzungen, chat) {
    const a = [];
    termine(w).forEach((x) => a.push({ art: 'Termine', titel: x.text || x.titel || '', sub: [x.datum, x.uhrzeit, x.bereich].filter(Boolean).join(' · '), ziel: 'termine' }));
    const pr = w('projekte') || {};
    (pr.alle || pr.zuletzt || []).forEach((x) => a.push({ art: 'Projekte', titel: x.name || '', sub: x.stand ? 'Stand ' + x.stand : '', ziel: 'projekte' }));
    const id = w('ideen') || {};
    (id.alle || id.neueste || []).forEach((x) => a.push({ art: 'Ideen', titel: x.titel || '', sub: x.datum ? x.datum.split('-').reverse().join('.') : '', ziel: 'ideen-karte' }));
    (sitzungen || []).forEach((s) => a.push({ art: 'Sitzungen', titel: s.titel || '', sub: s.status || '', mehr: s.antwort, sitzung: s }));
    (chat || []).forEach((z) => a.push({ art: 'Chat', titel: String(z.text || '').replace(/\s+/g, ' ').slice(0, 120), sub: z.rolle === 'user' ? 'von dir' : 'von Jarvis', mehr: z.text, ziel: 'chat' }));
    return a;
  }
  function suchen(liste, frage) {
    const woerter = glatt(frage).split(/\s+/).filter(Boolean);
    if (!woerter.length) return [];
    return liste.map((x) => {
      const t = glatt(x.titel), alles = t + ' ' + glatt(x.sub) + ' ' + glatt(x.mehr);
      if (!woerter.every((q) => alles.includes(q))) return null;
      return { x, punkte: woerter.reduce((n, q) => n + (t.startsWith(q) ? 3 : t.includes(q) ? 2 : 0), 0) };
    }).filter(Boolean).sort((a, b) => b.punkte - a.punkte).map((r) => r.x);
  }

  window.JPlus = { inZeit, terminZeit, tageText, offenePunkte, zeitfenster, resetZeit, prognose, abdruck, unterschied, verzeichnis, suchen, datum: (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) };
})();
