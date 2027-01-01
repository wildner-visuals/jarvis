/* Entscheidungs-Stapel (1. Januar 2027): alles, was auf Julius wartet, als eine Karte nach der anderen.
   Punkte kommen als daten.entscheidungen vom Mac, dazu die offenen Fragen der Sitzungen und „Zu sichten“.
   Eine Antwort geht sofort als Auftrag an den Mac und wird dort nur notiert. Nur Knöpfe, kein Wischen:
   beim Scrollen soll nie versehentlich etwas beantwortet werden. Inhalte stehen nie in diesem Repo. */
(function () {
  'use strict';
  const MERK = 'jarvis.stapel';
  const $ = (id) => document.getElementById(id);
  let H = null;                     // api, senden, abwarten, el, toast, admin, wert, fragen, frageAntworten, sichten, neu
  let letzte = null;                // zuletzt beantworteter Punkt (für „Zurück“)
  let gezeichnet = '', prueft = false;
  const entwurf = new Map();        // id -> angefangene Notiz
  const reihe = new Map();          // id -> laufendes Senden, damit „Zurück“ nie vor der Antwort ankommt

  const KNOEPFE = { frage: ['Nein', 'Ja'], ansehen: ['Ändern', 'Passt'], tun: ['Streichen', 'Erledigt'] };
  const ARTNAME = { frage: 'Entscheidung', ansehen: 'Zum Ansehen', tun: 'Selber machen' };

  const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function lesen() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(MERK)); } catch (e) { /* kaputt: neu anfangen */ }
    s = s && typeof s === 'object' ? s : {};
    s.weg = s.weg || {};            // id -> { p, auftrag, ok, zeit }
    s.auf = s.auf || {};            // id -> Punkt, zurückgenommen und noch nicht wieder in den Daten
    if (!s.spaeter || s.spaeter.tag !== heute()) s.spaeter = { tag: heute(), ids: [] };
    return s;
  }
  const merken = (s) => { try { localStorage.setItem(MERK, JSON.stringify(s)); } catch (e) { /* Speicher voll */ } };

  // Alle offenen Punkte, auch die auf später gelegten
  function alle() {
    if (!H || !H.admin()) return [];
    const s = lesen(), roh = H.wert('entscheidungen'), vomMac = Array.isArray(roh) ? roh.filter((p) => p && p.id && p.frage && KNOEPFE[p.art]) : [];
    const ids = new Set(vomMac.map((p) => p.id));
    const punkte = [...vomMac, ...Object.values(s.auf).filter((p) => !ids.has(p.id))].filter((p) => !s.weg[p.id]);
    const fragen = H.fragen().map((f) => ({ id: 'f:' + f.id, art: 'frage', frage: f.text, von: f.von, minuten: 0.5, sitzung: f }));
    const sicht = H.sichten();
    const fotos = sicht.n ? [{ id: 's:' + sicht.stapel, art: 'ansehen', frage: sicht.n + ' Fotos für „' + sicht.name + '“ durchsehen', minuten: Math.max(1, sicht.n * 0.1), fotos: true }] : [];
    const bald = (p) => p.frist && (new Date(p.frist) - new Date(heute())) / 86400000 <= 2;
    const rang = (p) => (bald(p) ? 0 : p.sitzung ? 1 : p.art === 'tun' ? 3 : 2);
    return [...fragen, ...punkte, ...fotos].sort((a, b) => rang(a) - rang(b) || String(a.frist || '9').localeCompare(String(b.frist || '9')));
  }
  function zahlen() {
    const liste = alle(), ent = liste.filter((p) => p.art !== 'tun'), tun = liste.length - ent.length;
    const minuten = Math.ceil(ent.reduce((n, p) => n + (Number(p.minuten) || 1), 0));
    const titel = ent.length ? ent.length + (ent.length === 1 ? ' Entscheidung' : ' Entscheidungen') + ', etwa ' + minuten + (minuten === 1 ? ' Minute' : ' Minuten')
      : tun ? tun + (tun === 1 ? ' Sache' : ' Sachen') + ' zum Selbermachen' : '';
    const sub = ent.length && tun ? 'dazu ' + tun + ' zum Selbermachen' : ent.length ? 'eine Karte nach der anderen' : '';
    return { n: liste.length, titel, sub, id: 'stapel' };
  }

  function fristText(f) {
    if (!f) return null;
    const tage = Math.round((new Date(f) - new Date(heute())) / 86400000);
    const datum = new Date(f + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
    return { text: tage < 0 ? 'Frist war am ' + datum : tage === 0 ? 'Heute fällig' : tage === 1 ? 'Bis morgen' : 'Bis ' + datum, eilt: tage <= 2 };
  }

  function zeichne() {
    if (!H) return;
    const z = zahlen(), kopf = $('stapel-kopf');
    if (kopf) {
      kopf.hidden = !z.n;
      kopf.querySelector('b').textContent = z.titel;
      kopf.querySelector('small').textContent = z.sub;
    }
    if (document.body.dataset.ansicht !== 'stapel') { gezeichnet = ''; return pruefen(); }
    const liste = alle(), s = lesen(), offen = liste.filter((p) => !s.spaeter.ids.includes(p.id)), p = offen[0];
    const marke = JSON.stringify([p || null, offen.length, liste.length, letzte && letzte.id]);
    pruefen();
    if (marke === gezeichnet) return;   // sonst verliert die Notiz jede Minute den Fokus
    gezeichnet = marke;
    const el = H.el, box = $('stapel');
    const knopf = (text, klasse, tun) => { const b = el('button', { type: 'button', class: klasse, text: text }); b.addEventListener('click', tun); return b; };
    const zurueck = letzte ? knopf('↺ Letzte Antwort zurücknehmen', 'link ruhig stapel-zurueck', zurueckNehmen) : null;
    if (!p) {
      const spaeter = liste.length;
      const nochmal = spaeter ? knopf(spaeter + ' auf später, jetzt doch zeigen', 'knopf zweit breit', () => { const n = lesen(); n.spaeter.ids = []; merken(n); zeichne(); }) : null;
      return box.replaceChildren(...[el('div', { class: 'karte' }, [el('p', { class: 'stapel-frage', text: spaeter ? 'Für jetzt durch.' : 'Nichts wartet auf dich.' })]), nochmal, zurueck].filter(Boolean));
    }
    const frist = fristText(p.frist);
    const karte = el('article', { class: 'karte stapel-karte', 'data-id': p.id }, [
      el('div', { class: 'stapel-marken' }, [el('span', { text: ARTNAME[p.art] }), frist ? el('span', { class: 'stapel-frist' + (frist.eilt ? ' eilt' : ''), text: frist.text }) : null]),
      el('p', { class: 'stapel-frage', text: p.frage }),
      p.vorschlag ? el('div', { class: 'stapel-rat' }, [el('b', { text: 'Claude schlägt vor' }), el('p', { text: p.vorschlag })]) : null,
      p.warum ? el('p', { class: 'leise stapel-warum', text: 'Warum: ' + p.warum }) : null,
      p.sitzung ? el('p', { class: 'leise klein', text: 'Eine Sitzung wartet auf diese Antwort, sie lässt sich nicht zurücknehmen.' }) : null,
      p.von ? el('p', { class: 'leise klein', text: 'Aus: ' + p.von }) : null
    ].filter(Boolean));
    const teile = [el('div', { class: 'stapel-stand', text: 'Noch ' + offen.length + (offen.length === 1 ? ' Karte' : ' Karten') }), el('div', { class: 'stapel-halter' + (offen.length > 1 ? ' mehr' : '') }, [karte])];
    let notiz = null;
    if (!p.sitzung && !p.fotos) {
      notiz = el('textarea', { class: 'sicht-wunsch', maxlength: '300', placeholder: p.art === 'ansehen' ? 'Was soll anders? (freiwillig)' : 'Notiz (freiwillig)', 'aria-label': 'Notiz zur Karte' });
      notiz.value = entwurf.get(p.id) || '';
      notiz.addEventListener('input', () => entwurf.set(p.id, notiz.value));
      teile.push(notiz);
    }
    const spaeter = knopf('Später', 'knopf zweit', () => { const n = lesen(); n.spaeter.ids.push(p.id); merken(n); zeichne(); });
    if (p.fotos) teile.push(el('div', { class: 'stapel-knoepfe zwei' }, [spaeter, knopf('Jetzt ansehen', 'knopf', () => H.zeigen('sichten'))]));
    else {
      const [nein, ja] = KNOEPFE[p.art];
      // kurz sperren: ein Doppeltipp soll nicht gleich die nächste Karte beantworten
      const reihen = el('div', { class: 'stapel-knoepfe' }, [knopf(nein, 'knopf zweit nein', () => antworten(p, 'nein', notiz)), spaeter, knopf(ja, 'knopf ja', () => antworten(p, 'ja', notiz))]);
      const tasten = [...reihen.children];
      tasten.forEach((b) => { b.disabled = true; });
      setTimeout(() => tasten.forEach((b) => { b.disabled = false; }), 350);
      teile.push(reihen);
    }
    if (zurueck) teile.push(zurueck);
    box.replaceChildren(...teile);
  }

  async function antworten(p, wert, feld) {
    if (p.sitzung) { letzte = null; H.frageAntworten(p.sitzung, wert === 'ja' ? 'Ja' : 'Nein'); return zeichne(); }
    const s = lesen(), eintrag = { p: p, zeit: Date.now() }, notiz = feld ? feld.value.trim() : '';
    s.weg[p.id] = eintrag; delete s.auf[p.id]; merken(s);
    letzte = p;
    H.neu();
    const lauf = (reihe.get(p.id) || Promise.resolve()).then(() => H.senden('bots', { aktion: 'entscheidung', id: p.id, antwort: wert, notiz: notiz }));
    reihe.set(p.id, lauf.catch(() => {}));
    try {
      const nr = await lauf, n = lesen();
      if (n.weg[p.id] && n.weg[p.id].zeit === eintrag.zeit) { n.weg[p.id].auftrag = nr; merken(n); }
      entwurf.delete(p.id);
      setTimeout(pruefen, 20000);
    } catch (e) { wiederDa(p, 'Nicht gesendet, die Karte ist wieder da. ' + (e.message || '')); }
  }
  function wiederDa(p, text) {
    const n = lesen();
    delete n.weg[p.id]; n.auf[p.id] = p; merken(n);
    if (letzte && letzte.id === p.id) letzte = null;
    H.neu(); H.toast(text, 'fehler');
  }
  async function zurueckNehmen() {
    const p = letzte;
    if (!p) return;
    letzte = null;
    const s = lesen(), vorher = s.weg[p.id];
    delete s.weg[p.id]; s.auf[p.id] = p; merken(s);
    H.neu();
    const lauf = (reihe.get(p.id) || Promise.resolve()).then(() => H.senden('bots', { aktion: 'entscheidung', id: p.id, antwort: 'zurueck' }));
    reihe.set(p.id, lauf.catch(() => {}));
    try { await lauf; } catch (e) {
      const n = lesen(); delete n.auf[p.id]; if (vorher) n.weg[p.id] = vorher; merken(n);
      H.neu(); H.toast('Zurücknehmen nicht gesendet, die alte Antwort gilt noch. ' + (e.message || ''), 'fehler');
    }
  }
  // Hat der Mac eine Antwort abgelehnt (auch erst, nachdem die App zu war), kommt die Karte zurück
  async function pruefen() {
    if (prueft || !H || !H.admin()) return;
    const s = lesen(), warten = Object.values(s.weg).filter((e) => e.auftrag && !e.ok);
    if (!warten.length) return;
    prueft = true;
    try {
      const zeilen = await H.api('jarvis_auftraege?id=in.(' + warten.map((e) => e.auftrag).join(',') + ')&select=id,status');
      const n = lesen(), zurueck = [];
      zeilen.forEach((z) => {
        const e = Object.values(n.weg).find((x) => x.auftrag === z.id);
        if (!e) return;
        if (z.status === 'fertig') e.ok = true;
        else if (z.status === 'fehler') zurueck.push(e.p);
      });
      // Erledigtes, das der Mac nicht mehr schickt, nach zwei Tagen vergessen
      const da = new Set((H.wert('entscheidungen') || []).map((p) => p.id));
      for (const id in n.weg) if (n.weg[id].ok && !da.has(id) && Date.now() - n.weg[id].zeit > 2 * 86400000) delete n.weg[id];
      merken(n);
      zurueck.forEach((p) => wiederDa(p, 'Der Mac hat eine Antwort nicht angenommen, die Karte ist wieder da.'));
    } catch (e) { /* ohne Netz: beim nächsten Mal */ }
    prueft = false;
  }

  window.JStapel = { init: (h) => { H = h; }, zeichne: zeichne, zahlen: zahlen };
})();
