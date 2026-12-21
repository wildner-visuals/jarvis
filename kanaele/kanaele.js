(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const zahl = (n) => n.toLocaleString('de-DE');
  const tag = (d) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  function el(tagName, klasse, text) {
    const e = document.createElement(tagName);
    if (klasse) e.className = klasse;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  fetch('data.json?' + Date.now()).then((r) => r.json()).then((d) => {
    const st = new Date(d.stand);
    $('stand').textContent = 'Stand: ' + st.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + ', ' +
      st.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
    const alle = d.kanaele.flatMap((k) => k.videos);
    const sum = alle.reduce((s, v) => s + v.aufrufe, 0);
    [[zahl(sum), 'Aufrufe gesamt'], [alle.filter((v) => v.status === 'oeffentlich').length, 'veröffentlicht'], [alle.filter((v) => v.status === 'geplant').length, 'geplant'], [alle.filter((v) => v.status === 'sichtprobe').length, 'Sichtprobe']].forEach(([z, l]) => {
      const k = el('div', 'kachel'); k.append(el('b', '', String(z)), el('span', '', l)); $('summe').append(k);
    });
    d.kanaele.forEach((k) => {
      const box = el('div', 'kanal'); box.style.setProperty('--f', k.farbe);
      const kopf = el('div', 'kopf');
      const links = el('div'); links.append(el('h2', '', k.name));
      const gesamt = k.videos.reduce((s, v) => s + v.aufrufe, 0);
      kopf.append(links, el('div', 'z', zahl(gesamt)));
      box.append(kopf, el('div', 'klein', k.videos.length + ' Videos, Aufrufe gesamt'));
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
      $('liste').append(box);
    });
  }).catch(() => { $('fehler').textContent = 'Daten konnten nicht geladen werden.'; $('stand').textContent = ''; });
})();
