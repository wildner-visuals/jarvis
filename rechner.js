/* Die zwei Rechner auf „Heute“: was läuft, was wartet, was geplant ist und wann Platz ist.
   Daten: jarvis_daten rechner_mini / rechner_macbook (jeder Mac meldet selbst, Jarvis-Cockpit/rechner-status).
   Alles grob: Zeiten werden auf 5 Minuten gerundet. */
(function () {
  'use strict';
  const RECHNER = [['rechner_mini', 'Mac mini', 'mini'], ['rechner_macbook', 'MacBook', 'macbook']];
  const STUMM_S = 12 * 60;      // gemeldet wird spätestens alle 5 Minuten
  const FENSTER_S = 12 * 3600;  // so weit reicht die Zeitleiste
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
    const luecken = [];
    let ab = jetzt;
    const ende = jetzt + FENSTER_S, frei = (von, bis) => { if (Math.min(bis, ende) - von >= 15 * 60) luecken.push([von, Math.min(bis, ende)]); };
    s.forEach(([von, bis]) => { frei(ab, von); ab = Math.max(ab, bis); });
    frei(ab, ende);   // nach dem letzten Eintrag
    return {
      art: belegt ? 'belegt' : 'frei', stand: wert.stand, bloecke, luecken,
      freiAb: belegt ? s[0][1] : jetzt, freiBis: belegt ? (s[1] ? s[1][0] : null) : (s[0] ? s[0][0] : null),
      laeuft: bloecke.filter((b) => b.status === 'laeuft'), wartet: bloecke.filter((b) => b.status === 'wartet'),
      geplant: bloecke.filter((b) => b.status === 'geplant').sort((a, b) => a.von - b.von)
    };
  }

  function leiste(l, jetzt, gross) {
    const box = el('div', 'r-leiste' + (gross ? ' gross' : ''));
    const spur = el('div', 'r-spur');
    const anteil = (s) => Math.max(0, Math.min(100, (s - jetzt) / FENSTER_S * 100));
    // geplante zuunterst, laufende obenauf
    ['geplant', 'wartet', 'laeuft'].forEach((art) => (l.bloecke || []).filter((b) => b.status === art && b.von < jetzt + FENSTER_S && b.bis > jetzt).forEach((b) => {
      const i = el('i', 'r-' + art);
      i.style.left = anteil(b.von) + '%';
      i.style.width = Math.max(1.2, anteil(b.bis) - anteil(b.von)) + '%';
      spur.append(i);
    }));
    const skala = el('div', 'r-skala');
    const erste = new Date(jetzt * 1000); erste.setMinutes(0, 0, 0);
    for (let t = erste.getTime() / 1000 + 3600; t < jetzt + FENSTER_S; t += 3600) {
      const h = new Date(t * 1000).getHours(), p = anteil(t);
      if (h % 3 || p < 7 || p > 95) continue;
      const m = el('span', '', String(h)); m.style.left = p + '%'; skala.append(m);
      const strich = el('b'); strich.style.left = p + '%'; spur.append(strich);
    }
    const nun = el('span', 'r-nun', 'jetzt'); skala.prepend(nun);
    box.append(spur, skala);
    return box;
  }

  function satz(l) {
    if (l.art === 'nie') return ['Noch keine Meldung', 'Das Skript läuft dort noch nicht.'];
    if (l.art === 'stumm') return ['Meldet sich nicht', 'Zuletzt ' + uhr(l.stand) + ' Uhr. Aus oder im Ruhezustand.'];
    const jetzt = l.laeuft[0];
    const gross = l.art === 'frei' ? 'Jetzt frei' : 'Frei ab ca. ' + uhr(l.freiAb);
    let klein;
    if (l.art === 'belegt') {
      const teile = [jetzt ? jetzt.titel + (l.laeuft.length > 1 ? ' +' + (l.laeuft.length - 1) : '') : 'Gleich geht es los'];
      if (l.wartet.length) teile.push('danach ' + l.wartet.length + (l.wartet.length === 1 ? ' Aufgabe' : ' Aufgaben'));
      klein = teile.join(' · ');
    } else klein = l.freiBis ? 'Platz für ' + dauer(l.freiBis - Date.now() / 1000) + ', dann ' + (l.geplant[0] ? l.geplant[0].titel : 'weiter') : 'Nichts geplant in den nächsten 24 Stunden';
    return [gross, klein];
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

  function einzelheiten(name, l) {
    const jetzt = Date.now() / 1000, box = el('div', 'r-blatt');
    const [gross, klein] = satz(l);
    box.append(el('p', 'r-gross', gross), el('p', 'leise', l.art === 'belegt' || l.art === 'frei' ? 'Stand ' + uhr(l.stand) + ' Uhr, Zeiten grob' : klein));
    if (l.bloecke) {
      box.append(leiste(l, jetzt, true));
      const teil = (kopf, liste, leerText, bau) => {
        box.append(el('h3', '', kopf));
        if (!liste.length) box.append(el('p', 'leise', leerText)); else liste.forEach((x) => box.append(bau(x)));
      };
      teil('Jetzt', l.laeuft, 'Gerade nichts.', (b) => zeile(b, true));
      teil('Danach in der Schlange', l.wartet, 'Nichts wartet.', (b) => zeile(b, true));
      teil('Lücken zum Einplanen (12 Std.)', l.luecken, 'Keine Lücke ab 15 Minuten.', ([von, bis]) => {
        const z = el('div', 'r-zeile r-luecke'); z.append(el('b', '', (von <= jetzt + 60 ? 'jetzt' : uhr(von)) + ' bis ' + uhr(bis)), el('span', 'r-zeit', dauer(bis - von))); return z;
      });
      teil('Geplant (24 Std.)', l.geplant, 'Keine geplanten Aufgaben.', (b) => zeile(b, true));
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
      if (l.bloecke) k.append(leiste(l, jetzt, false));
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
    einzelheiten(RECHNER[i][1], lage(zuletzt[i], Math.floor(Date.now() / 1000)));
  });

  window.JRechner = { zeichnen };
})();
