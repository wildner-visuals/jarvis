(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const zahl = (n) => Number(n).toLocaleString('de-DE');
  function el(tagName, klasse, text) {
    const e = document.createElement(tagName);
    if (klasse) e.className = klasse;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  // „geplant“, aber die Uhrzeit ist vorbei: erst der YouTube-Abgleich bestätigt, ob es online ist.
  const status = (v) => (v.status === 'geplant' && new Date(v.datum + 'T' + (v.zeit || '23:59') + ':00') <= new Date() ? 'unbestaetigt' : v.status);
  // Fortschrittsbalken: startet bei 0 und läuft per CSS-Übergang auf den Wert.
  function balken(label, wert, ziel, farbe) {
    const box = el('div', 'mon');
    const kopf = el('div', 'mon-kopf');
    kopf.append(el('span', '', label), el('span', '', zahl(wert) + ' / ' + zahl(ziel)));
    const spur = el('div', 'spur');
    const fuell = el('div', 'fuell');
    fuell.style.background = farbe;
    fuell.dataset.ziel = String(Math.min(100, (wert / ziel) * 100));
    spur.append(fuell);
    const rest = wert >= ziel ? 'Ziel erreicht' : 'Noch ' + zahl(ziel - wert) + ' bis zum Ziel';
    box.append(kopf, spur, el('div', 'klein', rest));
    return box;
  }
  // Kalender: je Kanal eine Zeile, je Tag so viele Felder wie Videos geplant sind, Farbe = Status.
  // Tagesmenge ab 29.12.2026 (Julius, 28.12.): 4 je Kanal, Wildner Visuals 3 (2 Foto erwacht + 1 GTA).
  // Schlüssel = „kurz“ aus data.json. „Wirklich“ hat noch keinen Plan, also keine freien Felder.
  const NEU_AB = '2026-12-29';
  const DREI = ['08:30', '13:00', '19:30'];
  const VIER = ['08:30', '13:00', '16:00', '19:30'];
  const PLAN = {
    Visuals: { neu: ['12:00', '16:00', '19:00'], alt: ['12:00', '19:00'] },
    'Lo-Fi': { neu: ['08:30', '13:00', '18:00', '19:30'] },
    Blocks: { neu: ['12:00', '14:30', '17:00', '19:30'] },
    Wirklich: { neu: [], alt: [] }
  };
  const plaetze = (kurz, tag) => {
    const p = PLAN[kurz] || {};
    return tag < NEU_AB ? p.alt || DREI : p.neu || VIER;
  };
  const min = (z) => Number(z.slice(0, 2)) * 60 + Number(z.slice(3, 5));
  // Videos eines Tages auf die Felder verteilen: jedes nimmt das nächste freie, Überzählige bekommen ein eigenes.
  function felder(slots, videos) {
    const f = slots.map((s) => ({ zeit: s, v: null }));
    const rang = (v) => ({ oeffentlich: 0, geplant: 1 }[v.status] ?? 2);
    [...videos].sort((a, b) => rang(a) - rang(b) || a.zeit.localeCompare(b.zeit)).forEach((v) => {
      let best = null;
      f.forEach((x) => { if (!x.v && (!best || Math.abs(min(x.zeit) - min(v.zeit)) < Math.abs(min(best.zeit) - min(v.zeit)))) best = x; });
      if (best) best.v = v;
      else if (rang(v) < 2) f.push({ zeit: v.zeit, v });
    });
    return f.sort((a, b) => a.zeit.localeCompare(b.zeit));
  }
  function kalender(kanaele) {
    const iso = (t) => t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
    let versatz = -1;
    function zeichne() {
      const tage = Array.from({ length: 7 }, (_, i) => { const t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() + versatz + i); return t; });
      const kurz = (t) => t.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
      $('kal-titel').textContent = kurz(tage[0]) + ' – ' + kurz(tage[6]);
      const tab = el('table'); const kopf = el('tr'); kopf.append(el('th'));
      const heute = iso(new Date());
      tage.forEach((t) => kopf.append(el('th', iso(t) === heute ? 'heute' : '', t.toLocaleDateString('de-DE', { weekday: 'short' }) + ' ' + t.getDate())));
      tab.append(kopf);
      kanaele.forEach((k) => {
        const tr = el('tr'); const name = el('td', '', k.kurz); name.style.color = k.farbe; tr.append(name);
        tage.forEach((t) => {
          const tag = iso(t); const td = el('td', tag === heute ? 'heute' : '');
          felder(plaetze(k.kurz, tag), k.videos.filter((v) => v.datum === tag && v.zeit)).forEach((x) => {
            const v = x.v;
            const s = v ? v.zeit : x.zeit;
            const b = el('button', 'p ' + (v ? (v.status === 'sichtprobe' ? 'hochgeladen' : status(v)) : ''));
            const info = k.name + ', ' + kurz(t) + ', ' + s + ' Uhr: ' + (v ? v.titel + (status(v) === 'unbestaetigt' ? ' (noch nicht bestätigt)' : '') : 'noch offen');
            b.title = info; b.setAttribute('aria-label', info);
            b.addEventListener('click', () => { $('kal-info').textContent = info; });
            td.append(b);
          });
          tr.append(td);
        });
        tab.append(tr);
      });
      $('kalender').replaceChildren(tab);
    }
    $('zurueck').addEventListener('click', () => { versatz -= 7; zeichne(); });
    $('vor').addEventListener('click', () => { versatz += 7; zeichne(); });
    zeichne();
  }
  const wann = (v) => (v.datum || '9999') + (v.zeit || '');
  function zeile(v) {
    const li = el('li');
    const t = el('div', 't');
    const st = status(v);
    const wort = { oeffentlich: 'live', hochgeladen: 'hochgeladen', unbestaetigt: 'nicht bestätigt', sichtprobe: '' }[st] ?? 'geplant';
    if (v.status === 'sichtprobe') {
      const chip = v.link ? el('a', 'chip s', 'Sichtprobe ›') : el('span', 'chip s', 'Sichtprobe · Link folgt');
      if (v.link) { chip.href = v.link; chip.target = '_blank'; chip.rel = 'noopener'; }
      t.append(chip);
    }
    t.append(document.createTextNode(v.titel));
    if (v.grund) t.append(el('div', 'grund', v.grund));
    if (v.datum) {
      const tag = new Date(v.datum + 'T12:00:00');
      const form = { day: 'numeric', month: 'short' };
      if (tag.getFullYear() !== new Date().getFullYear()) form.year = 'numeric';
      const info = el('div', 'meta', tag.toLocaleDateString('de-DE', form) + (v.zeit ? ', ' + v.zeit : ''));
      if (wort) info.prepend(el('span', 'chip ' + ({ oeffentlich: 'o', unbestaetigt: 'u' }[st] || 'g'), wort));
      t.append(info);
    }
    li.append(t);
    if (st === 'oeffentlich') {
      const a = el('div', 'a', zahl(v.aufrufe)); a.append(el('small', '', 'Aufrufe')); li.append(a);
    }
    return li;
  }
  function liste(videos) { const ul = el('ul'); ul.append(...videos.map(zeile)); return ul; }
  function klappe(titel, videos) {
    const d = el('details');
    d.append(el('summary', '', titel + ' (' + videos.length + ')'));
    // Zeilen erst beim ersten Aufklappen bauen (ein Kanal hat über 100 Videos).
    d.addEventListener('toggle', () => { if (d.open && d.children.length === 1) d.append(liste(videos)); });
    return d;
  }
  // Oben Sichtproben und die 3 neuesten, darunter Ältere (rückwärts), ganz unten Geplantes (vorwärts).
  function videoListe(box, videos) {
    const proben = videos.filter((v) => v.status === 'sichtprobe');
    const vorbei = videos.filter((v) => ['oeffentlich', 'unbestaetigt'].includes(status(v))).sort((a, b) => wann(b).localeCompare(wann(a)));
    const kommt = videos.filter((v) => ['geplant', 'hochgeladen'].includes(status(v))).sort((a, b) => wann(a).localeCompare(wann(b)));
    const oben = [...proben, ...vorbei.slice(0, 3)];
    if (oben.length) box.append(liste(oben));
    if (vorbei.length > 3) box.append(klappe('Ältere', vorbei.slice(3)));
    if (kommt.length) box.append(klappe('Geplant', kommt));
  }
  fetch('data.json?' + Date.now()).then((r) => r.json()).then((d) => {
    const st = new Date(d.stand);
    $('stand').textContent = 'Stand: ' + st.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + ', ' +
      st.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
    kalender(d.kanaele);
    const alle = d.kanaele.flatMap((k) => k.videos);
    const sum = alle.reduce((s, v) => s + v.aufrufe, 0);
    const abos = d.kanaele.reduce((s, k) => s + (k.abos || 0), 0);
    [[zahl(abos), 'Abonnenten gesamt'], [zahl(sum), 'Aufrufe gesamt'], [alle.filter((v) => v.status === 'oeffentlich').length, 'veröffentlicht'], [alle.filter((v) => status(v) === 'geplant').length, 'geplant']].forEach(([z, l]) => {
      const k = el('div', 'kachel'); k.append(el('b', '', String(z)), el('span', '', l)); $('summe').append(k);
    });
    const ziele = d.ziele || { abos: 1000, shorts_aufrufe_90t: 10000000 };
    const mon = el('details', 'erklaerung');
    const monKopf = el('div', 'klein', '1.000 Abonnenten und 4.000 Wiedergabestunden in 12 Monaten, oder 10 Mio. Shorts-Aufrufe in 90 Tagen. Pro Kanal ist das Ziel der Abonnenten; der Shorts-Weg zählt die Aufrufe gesamt (Kanäle sind jung, also etwa 90 Tage).');
    mon.append(el('summary', '', 'Wann verdient ein Kanal Geld?'), monKopf);
    $('liste').append(mon);
    d.kanaele.forEach((k) => {
      const box = el('div', 'kanal'); box.style.setProperty('--f', k.farbe);
      const kopf = el('div', 'kopf');
      const links = el('div'); links.append(el('h2', '', k.name));
      const gesamt = k.videos.reduce((s, v) => s + v.aufrufe, 0);
      kopf.append(links, el('div', 'z', zahl(gesamt)));
      box.append(kopf, el('div', 'klein', (k.abos == null ? 'Abos unbekannt' : k.abos + ' Abonnenten') + ' · ' + k.videos.length + ' Videos · Aufrufe gesamt'));
      const offen = k.videos.filter((v) => status(v) === 'geplant').map((v) => v.datum).sort();
      const ende = offen.length ? 'Geplant bis ' + new Date(offen[offen.length - 1] + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) + ' (' + offen.length + ' Videos)' : 'Nichts geplant';
      box.append(el('b', 'klein', ende));
      if (k.hinweis) box.append(el('div', 'klein', k.hinweis));
      videoListe(box, k.videos);
      if (k.abos != null) box.append(balken('Abonnenten', k.abos || 0, ziele.abos, k.farbe));
      box.append(balken('Shorts-Aufrufe (Ziel 10 Mio.)', gesamt, ziele.shorts_aufrufe_90t, k.farbe));
      $('liste').append(box);
    });
    // Animation: Balken von 0 auf den Zielwert fahren.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.querySelectorAll('.fuell').forEach((f) => { f.style.width = f.dataset.ziel + '%'; });
    }));
  }).catch(() => { $('fehler').textContent = 'Daten konnten nicht geladen werden.'; $('stand').textContent = ''; });
})();
