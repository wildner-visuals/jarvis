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
  fetch('data.json?' + Date.now()).then((r) => r.json()).then((d) => {
    const st = new Date(d.stand);
    $('stand').textContent = 'Stand: ' + st.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + ', ' +
      st.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
    const alle = d.kanaele.flatMap((k) => k.videos);
    const sum = alle.reduce((s, v) => s + v.aufrufe, 0);
    const abos = d.kanaele.reduce((s, k) => s + (k.abos || 0), 0);
    [[zahl(abos), 'Abonnenten gesamt'], [zahl(sum), 'Aufrufe gesamt'], [alle.filter((v) => v.status === 'oeffentlich').length, 'veröffentlicht'], [alle.filter((v) => v.status === 'geplant').length, 'geplant']].forEach(([z, l]) => {
      const k = el('div', 'kachel'); k.append(el('b', '', String(z)), el('span', '', l)); $('summe').append(k);
    });
    const ziele = d.ziele || { abos: 1000, shorts_aufrufe_90t: 10000000 };
    const monKopf = el('div', 'klein', 'Monetarisierung (YouTube-Partnerprogramm): 1.000 Abonnenten und 4.000 Wiedergabestunden in 12 Monaten, oder 10 Mio. Shorts-Aufrufe in 90 Tagen. Pro Kanal ist das Ziel der Abonnenten; der Shorts-Weg zählt die Aufrufe gesamt (Kanäle sind jung, also etwa 90 Tage).');
    monKopf.className = 'klein erklaerung';
    $('liste').append(monKopf);
    d.kanaele.forEach((k) => {
      const box = el('div', 'kanal'); box.style.setProperty('--f', k.farbe);
      const kopf = el('div', 'kopf');
      const links = el('div'); links.append(el('h2', '', k.name));
      const gesamt = k.videos.reduce((s, v) => s + v.aufrufe, 0);
      kopf.append(links, el('div', 'z', zahl(gesamt)));
      box.append(kopf, el('div', 'klein', (k.abos || 0) + ' Abonnenten · ' + k.videos.length + ' Videos · Aufrufe gesamt'));
      const ul = el('ul');
      k.videos.slice().sort((a, b) => (b.status === 'sichtprobe') - (a.status === 'sichtprobe') || (b.datum + b.zeit).localeCompare(a.datum + a.zeit)).forEach((v) => {
        const li = el('li');
        const t = el('div', 't');
        t.append(el('span', 'chip ' + (v.status === 'oeffentlich' ? 'o' : 'g'), v.status === 'oeffentlich' ? 'live' : 'geplant ' + v.zeit), document.createTextNode(v.titel));
        if (v.status === 'sichtprobe') {
          t.firstChild.remove();
          const chip = v.link ? el('a', 'chip s', 'Sichtprobe ›') : el('span', 'chip s', 'Sichtprobe · Link folgt');
          if (v.link) { chip.href = v.link; chip.target = '_blank'; chip.rel = 'noopener'; }
          t.prepend(chip);
          if (v.grund) t.append(el('div', 'grund', v.grund));
        }
        li.append(t, el('div', 'a', zahl(v.aufrufe)));
        ul.append(li);
      });
      box.append(ul);
      box.append(balken('Abonnenten', k.abos || 0, ziele.abos, k.farbe));
      box.append(balken('Shorts-Aufrufe (Ziel 10 Mio.)', gesamt, ziele.shorts_aufrufe_90t, k.farbe));
      $('liste').append(box);
    });
    // Animation: Balken von 0 auf den Zielwert fahren.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.querySelectorAll('.fuell').forEach((f) => { f.style.width = f.dataset.ziel + '%'; });
    }));
  }).catch(() => { $('fehler').textContent = 'Daten konnten nicht geladen werden.'; $('stand').textContent = ''; });
})();
