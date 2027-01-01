/* Die zwei Rechner auf „Heute“: was läuft, was wartet, was geplant ist und wann Platz ist.
   Daten: jarvis_daten rechner_mini / rechner_macbook (jeder Mac meldet selbst, Jarvis-Cockpit/rechner-status).
   Alles grob: Zeiten werden auf 5 Minuten gerundet. */
(function () {
  'use strict';
  const RECHNER = [['rechner_mini', 'Mac mini', 'mini'], ['rechner_macbook', 'MacBook', 'macbook']];
  const STUMM_S = 12 * 60;      // gemeldet wird spätestens alle 5 Minuten
  const MAX_TAGE = 5;           // heute und höchstens vier weitere (der Mac meldet 4 Tage voraus)
  const NAH_S = 10 * 60;        // kleinere Lücken zählen als belegt
  const SVG = {
    mini: '<svg viewBox="0 0 48 32" aria-hidden="true"><rect x="4" y="9" width="40" height="16" rx="5"/><path d="M9 25v2h30v-2"/><circle cx="36" cy="17" r="1.6"/></svg>',
    macbook: '<svg viewBox="0 0 48 32" aria-hidden="true"><rect x="10" y="4" width="28" height="19" rx="3"/><path d="M3 27h42M19 27h10"/></svg>'
  };
  let zuletzt = [null, null], gezeichnet = '';

  const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
  const rund = (s) => Math.round(s / 300) * 300;
  const uhr = (s) => {
    const d = new Date(rund(s) * 1000), heute = new Date();
    const zeit = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === heute.toDateString() ? zeit : d.toLocaleDateString('de-DE', { weekday: 'short' }) + ' ' + zeit;
  };
  const dauer = (s) => {
    const min = Math.max(5, Math.round(s / 300) * 5);
    return min < 60 ? min + ' Min.' : Math.floor(min / 60) + ' Std.' + (min % 60 ? ' ' + (min % 60) + ' Min.' : '');
  };

  /* Blöcke -> belegte Strecken ab jetzt (überlappende und fast anschließende zusammengefasst) */
  function strecken(bloecke, jetzt) {
    const s = [];
    bloecke.filter((b) => b.bis > jetzt).map((b) => [Math.max(jetzt, b.von), b.bis]).sort((a, b) => a[0] - b[0]).forEach(([von, bis]) => {
      const l = s[s.length - 1];
      if (l && von <= l[1] + NAH_S) l[1] = Math.max(l[1], bis); else s.push([von, bis]);
    });
    return s;
  }

  function lage(wert, jetzt) {
    if (!wert || !Array.isArray(wert.bloecke)) return { art: 'nie' };
    if (jetzt - wert.stand > STUMM_S) return { art: 'stumm', stand: wert.stand };
    // Vorbei ist vorbei; ein laufender Eintrag gilt bis zur nächsten Meldung weiter
    const bloecke = wert.bloecke.map((b) => (b.status === 'laeuft' ? Object.assign({}, b, { bis: Math.max(b.bis, jetzt + 60) }) : b)).filter((b) => b.bis > jetzt);
    const s = strecken(bloecke, jetzt);
    const belegt = s.length && s[0][0] <= jetzt + NAH_S;
    return {
      art: belegt ? 'belegt' : 'frei', stand: wert.stand, bloecke, voraus: wert.voraus_s || 86400,
      freiAb: belegt ? s[0][1] : jetzt, freiBis: belegt ? (s[1] ? s[1][0] : null) : (s[0] ? s[0][0] : null),
      laeuft: bloecke.filter((b) => b.status === 'laeuft'), wartet: bloecke.filter((b) => b.status === 'wartet'),
      geplant: bloecke.filter((b) => b.status === 'geplant').sort((a, b) => a.von - b.von)
    };
  }

  /* ---------- Tagesbalken 0 bis 24 Uhr: links, was war, rechts, was kommt ---------- */
  const tagName = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function grenzen(zurueck) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - zurueck);
    const e = new Date(d); e.setDate(e.getDate() + 1);
    return { name: tagName(d), datum: d, von: d.getTime() / 1000, bis: e.getTime() / 1000 };
  }

  function balken(tag, war, kommt, jetzt, gross) {
    const box = el('div', 'r-leiste' + (gross ? ' gross' : ''));
    const spur = el('div', 'r-spur');
    const anteil = (s) => Math.max(0, Math.min(100, (s - tag.von) / (tag.bis - tag.von) * 100));
    const strich = (klasse, von, bis, titel) => {
      if (bis <= tag.von || von >= tag.bis || bis <= von) return;
      const i = el('i', klasse);
      i.style.left = anteil(von) + '%';
      i.style.width = Math.max(.7, anteil(bis) - anteil(von)) + '%';
      if (titel) i.title = titel;
      spur.append(i);
    };
    (war || []).forEach(([von, bis]) => strich('r-war', von, bis));
    // jede geplante Aufgabe als eigener Strich; laufende obenauf, alles erst ab jetzt
    ['geplant', 'wartet', 'laeuft'].forEach((art) => kommt.filter((b) => b.status === art)
      .forEach((b) => strich('r-' + art, Math.max(b.von, jetzt), b.bis, b.titel)));
    const skala = el('div', 'r-skala');
    [0, 6, 12, 18, 24].forEach((h) => {
      const m = el('span', h === 0 ? 'r-anfang' : h === 24 ? 'r-ende' : '', String(h)); m.style.left = h / 24 * 100 + '%'; skala.append(m);
      if (h % 24) { const b = el('b'); b.style.left = h / 24 * 100 + '%'; spur.append(b); }
    });
    if (jetzt > tag.von && jetzt < tag.bis) { const n = el('u'); n.style.left = anteil(jetzt) + '%'; spur.append(n); }
    box.append(spur, skala);
    return box;
  }

  const belegtS = (strecken2, bis) => (strecken2 || []).reduce((n, [a, b]) => n + Math.max(0, Math.min(b, bis) - a), 0);
  /* Leerlauf zählt erst ab der ersten Messung: davor weiß niemand, was der Rechner tat */
  function messBeginn(verlauf) {
    const erster = Object.keys(verlauf).sort().find((t) => verlauf[t].length);
    return erster ? verlauf[erster][0][0] : null;
  }
  function bilanz(tag, war, bis, ab) {
    const von = Math.max(tag.von, ab || tag.von);
    const belegt = belegtS(war, bis), leer = Math.max(0, bis - von - belegt);
    return (belegt >= 150 ? dauer(belegt) : '0 Min.') + ' belegt · ' + (leer >= 150 ? dauer(leer) : '0 Min.') + ' Leerlauf' + (von > tag.von + 300 ? ' (erst ab ' + uhr(von).split(' ').pop() + ' gemessen)' : '');
  }
  const heuteBalken = (wert, l, jetzt, gross) => {
    const tag = grenzen(0);
    return balken(tag, wert && wert.verlauf && wert.verlauf[tag.name], l.bloecke || [], jetzt, gross);
  };

  function satz(l) {
    if (l.art === 'nie') return ['Noch keine Meldung', 'Das Skript läuft dort noch nicht.'];
    if (l.art === 'stumm') return ['Meldet sich nicht', 'Zuletzt ' + uhr(l.stand) + ' Uhr. Aus oder im Ruhezustand.'];
    const jetzt = l.laeuft[0];
    const gross = l.art === 'frei' ? 'Jetzt frei' : 'Belegt bis ca. ' + uhr(l.freiAb);
    let klein;
    if (l.art === 'belegt') {
      const teile = [jetzt ? jetzt.titel + (l.laeuft.length > 1 ? ' +' + (l.laeuft.length - 1) : '') : 'Gleich geht es los'];
      if (l.wartet.length) teile.unshift(l.wartet.length + ' in der Schlange');
      teile.unshift('noch ' + dauer(l.freiAb - Date.now() / 1000));
      klein = teile.join(' · ');
    } else klein = l.freiBis ? 'Platz für ' + dauer(l.freiBis - Date.now() / 1000) + ', dann ' + (l.geplant[0] ? l.geplant[0].titel : 'weiter') : 'Nichts geplant';
    return [gross, klein];
  }

  /* Rest des Tages in einer Zeile: was bis Mitternacht noch frei ist und wie viel Geplantes folgt */
  function ausblick(l, jetzt) {
    const ende = grenzen(0).bis;
    const zu = strecken(l.bloecke, jetzt).reduce((n, [a, b]) => n + Math.max(0, Math.min(b, ende) - a), 0);
    const frei = ende - jetzt - zu, heute = l.geplant.filter((b) => b.von < ende), n = heute.length;
    return 'Heute noch nicht verplant: ' + (frei >= 300 ? dauer(frei) : 'nichts') + ' · ' + (n ? n + ' geplant bis ' + uhr(heute[n - 1].von) : 'nichts geplant');
  }

  /* ---------- Tag für Tag: heute, morgen, übermorgen (wischen oder antippen) ---------- */
  /* Mindestens drei Tage; weiter nur, wenn Laufendes oder Wartendes so weit reicht */
  function anzahlTage(bloecke) {
    const ende = Math.max(0, ...bloecke.filter((b) => b.status !== 'geplant').map((b) => b.bis));
    let n = 3;
    while (n < MAX_TAGE && ende > grenzen(1 - n).bis) n++;
    return n;
  }
  const tagWort = (i, t) => (i === 0 ? 'Heute' : i === 1 ? 'Morgen' : t.datum.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }));
  const imTag = (s, tag) => (s >= tag.bis ? '24:00' : new Date(rund(Math.max(s, tag.von)) * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));

  const mitTag = (s) => { const d = new Date(rund(s) * 1000); return d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };

  function tagZeile(b, tag, jetzt) {
    const z = el('div', 'r-zeile r-' + b.status), t = el('div', 'r-titel');
    t.append(el('b', '', b.titel));
    const info = [];
    if (b.status === 'laeuft') info.push(b.art === 'sitzung' ? 'läuft, noch ohne Schätzung' : b.unsicher ? 'läuft, dauert länger als geschätzt' : 'läuft, noch ca. ' + dauer(b.bis - jetzt));
    else info.push((b.status === 'wartet' ? 'wartet, ' : '') + 'etwa ' + dauer(b.bis - b.von) + (b.unsicher ? ' (geraten)' : ''));
    if (b.von < tag.von && tag.von > jetzt) info.push('seit ' + mitTag(b.von));
    if (b.bis > tag.bis) info.push('geht weiter bis ' + mitTag(b.bis));
    t.append(el('small', '', info.join(' · ')));
    const von = Math.max(b.von, tag.von);
    z.append(t, el('span', 'r-zeit', b.status === 'laeuft' && von <= jetzt ? 'bis ' + imTag(b.bis, tag) : imTag(von, tag) + '–' + imTag(b.bis, tag)));
    return z;
  }

  function tagSeite(i, l, wert, jetzt) {
    const tag = grenzen(-i), seite = el('div', 'r-seite');
    const verlauf = (wert && wert.verlauf) || {}, ab = Math.max(tag.von, jetzt);
    seite.append(balken(tag, i === 0 ? verlauf[tag.name] : null, l.bloecke, jetzt, true));
    const drin = l.bloecke.filter((b) => b.bis > ab && b.von < tag.bis)
      .sort((a, b) => (a.status === 'laeuft' ? 0 : 1) - (b.status === 'laeuft' ? 0 : 1) || a.von - b.von);
    const zu = strecken(drin, ab).map(([a, b]) => [a, Math.min(b, tag.bis)]).filter(([a, b]) => b > a);
    const belegt = zu.reduce((n, [a, b]) => n + b - a, 0), frei = tag.bis - ab - belegt;
    if (i === 0) {
      // Nach dem letzten Lebenszeichen ist nichts bekannt, deshalb zählt die Bilanz nur bis dahin
      seite.append(el('p', 'leise', verlauf[tag.name] ? 'Bis ' + uhr(wert.stand) + ' Uhr: ' + bilanz(tag, verlauf[tag.name], wert.stand, messBeginn(verlauf)) : 'Für diesen Rechner gibt es noch keinen Tagesverlauf.'));
    }
    seite.append(el('p', 'r-summe', (i === 0 ? 'Rest des Tages: ' : '') + (belegt >= 150 ? dauer(belegt) : 'nichts') + ' verplant · ' + (frei >= 300 ? dauer(frei) : 'nichts') + ' frei'));
    const punkte = drin.map((b) => ({ von: Math.max(b.von, ab), bau: () => tagZeile(b, tag, jetzt) }));
    let weiter = ab;
    const luecke = (von, bis) => {
      if (bis - von < 15 * 60) return;
      punkte.push({ von, bau: () => {
        const z = el('div', 'r-zeile r-luecke');
        z.append(el('b', '', 'Nichts angesagt ' + (von <= jetzt + 60 ? 'ab jetzt' : imTag(von, tag)) + ' bis ' + imTag(bis, tag)), el('span', 'r-zeit', dauer(bis - von)));
        return z;
      } });
    };
    zu.forEach(([von, bis]) => { luecke(weiter, von); weiter = Math.max(weiter, bis); });
    luecke(weiter, tag.bis);
    punkte.sort((a, b) => a.von - b.von).forEach((p) => seite.append(p.bau()));
    if (tag.bis > wert.stand + l.voraus) seite.append(el('p', 'leise', 'Geplante Läufe sind erst bis ' + mitTag(wert.stand + l.voraus) + ' bekannt.'));
    return seite;
  }

  function tageBlock(l, wert, jetzt) {
    const n = anzahlTage(l.bloecke), huelle = el('div', 'r-tage'), leiste = el('div', 'r-wahl'), buehne = el('div', 'r-buehne');
    let nr = 0;
    const zeig = (neu, richtung) => {
      nr = Math.max(0, Math.min(n - 1, neu));
      [...leiste.children].forEach((k, i) => k.setAttribute('aria-pressed', String(i === nr)));
      const seite = tagSeite(nr, l, wert, jetzt);
      if (richtung) seite.classList.add(richtung > 0 ? 'von-rechts' : 'von-links');
      buehne.replaceChildren(seite);
    };
    for (let i = 0; i < n; i++) {
      const k = el('button', '', tagWort(i, grenzen(-i)));
      k.type = 'button'; k.onclick = () => zeig(i, i - nr); leiste.append(k);
    }
    let start = null;
    buehne.addEventListener('touchstart', (e) => { start = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    buehne.addEventListener('touchend', (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start[0], dy = e.changedTouches[0].clientY - start[1];
      start = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const ziel = nr + (dx < 0 ? 1 : -1);
      if (ziel >= 0 && ziel < n) zeig(ziel, ziel - nr);
    }, { passive: true });
    huelle.append(leiste, buehne);
    zeig(0, 0);
    return huelle;
  }

  function zeile(b, mitDauer) {
    const z = el('div', 'r-zeile r-' + b.status);
    const t = el('div', 'r-titel');
    t.append(el('b', '', b.titel));
    const info = b.status === 'laeuft'
      ? (b.art === 'sitzung' ? 'läuft, noch ohne Schätzung' : b.unsicher ? 'dauert länger als geschätzt' : 'noch ca. ' + dauer(b.bis - Date.now() / 1000))
      : mitDauer ? 'etwa ' + dauer(b.bis - b.von) + (b.unsicher ? ' (geraten)' : '') : '';
    t.append(el('small', '', info));
    z.append(t, el('span', 'r-zeit', b.status === 'laeuft' ? (b.art === 'sitzung' ? 'seit ' + uhr(b.von) : 'bis ' + uhr(b.bis)) : uhr(b.von)));
    return z;
  }

  function einzelheiten(name, l, wert) {
    const jetzt = Date.now() / 1000, box = el('div', 'r-blatt');
    const [gross, klein] = satz(l);
    box.append(el('p', 'r-gross', gross), el('p', 'leise', l.art === 'belegt' || l.art === 'frei' ? 'Stand ' + uhr(l.stand) + ' Uhr, Zeiten grob' : klein));
    const verlauf = (wert && wert.verlauf) || {};
    const frueher = [1, 2, 3, 4, 5, 6, 7].map(grenzen).filter((t) => verlauf[t.name]);
    if (l.bloecke) {
      box.append(tageBlock(l, wert, jetzt));
      box.append(el('p', 'leise', 'Enthält angesagte Aufgaben, große Jobs und geplante Claude-Läufe. Was ein Chat noch nicht angesagt hat, fehlt.'));
    } else box.append(el('h3', '', 'Heute'), heuteBalken(wert, l, jetzt, true));
    if (frueher.length) {
      box.append(el('h3', '', 'Letzte Tage'));
      frueher.forEach((t) => {
        const z = el('div', 'r-tag');
        z.append(el('b', '', t.datum.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })),
          el('small', '', bilanz(t, verlauf[t.name], Math.min(t.bis, wert.stand), messBeginn(verlauf))), balken(t, verlauf[t.name], [], jetzt, false));
        box.append(z);
      });
    }
    window.JBlatt(name, box);
  }

  function zeichnen(mini, macbook) {
    const box = document.getElementById('rechner');
    if (!box) return;
    zuletzt = [mini, macbook];
    const jetzt = Math.floor(Date.now() / 1000);
    const karten = RECHNER.map(([, name, art], i) => {
      const l = lage(zuletzt[i], jetzt), [gross, klein] = satz(l);
      const k = el('button', 'r-karte r-ist-' + l.art);
      k.type = 'button'; k.dataset.rechner = String(i);
      k.setAttribute('aria-label', name + ': ' + gross + '. ' + klein);
      const kopf = el('span', 'r-kopf');
      kopf.insertAdjacentHTML('beforeend', SVG[art]);
      kopf.append(el('span', 'r-name', name), el('em', 'r-marke', { belegt: 'arbeitet', frei: 'frei', stumm: 'aus', nie: 'fehlt' }[l.art]));
      k.append(kopf, el('strong', '', gross), el('span', 'r-klein', klein));
      if (l.art === 'belegt' || l.art === 'frei') k.append(el('span', 'r-aus', ausblick(l, jetzt)));
      if (l.bloecke || (zuletzt[i] && zuletzt[i].verlauf)) k.append(heuteBalken(zuletzt[i], l, jetzt, false));
      return k;
    });
    const kennung = karten.map((k) => k.outerHTML).join('');
    if (kennung === gezeichnet && box.childElementCount) return;   // stehen lassen, sonst verliert die Karte den Fokus
    gezeichnet = kennung;
    box.replaceChildren(...karten);
  }

  document.addEventListener('click', (e) => {
    const k = e.target.closest('[data-rechner]');
    if (!k) return;
    const i = Number(k.dataset.rechner);
    einzelheiten(RECHNER[i][1], lage(zuletzt[i], Math.floor(Date.now() / 1000)), zuletzt[i]);
  });

  window.JRechner = { zeichnen };
})();
