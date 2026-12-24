(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
  const FELDER = [['aktiv', 'gerade aktiv'], ['besuche', 'Besuche'], ['favoriten', 'Favoriten'], ['likes', 'Likes']];
  const zahl = (n) => (n === undefined ? '–' : n.toLocaleString('de-DE'));
  const paar = (box, z, l) => { box.append(el('b', '', z), el('span', 'klein', l)); return box; };
  fetch('data.json?' + Date.now()).then((r) => r.json()).then((d) => {
    $('stand').textContent = d.stand ? 'Stand: ' + new Date(d.stand).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : 'noch keine Zahlen';
    FELDER.forEach(([k, l]) => $('summe').append(paar(el('div', 'kachel'), zahl(d.maps.reduce((s, m) => s + (m[k] || 0), 0)), l)));
    d.maps.forEach((m) => {
      const privat = m.privat && !m.besuche;
      const box = el('div', 'kanal'); box.style.setProperty('--f', m.farbe);
      const kopf = el('div', 'kopf');
      const link = el(privat ? 'span' : 'a', 'klein', privat ? 'noch privat' : 'Spiel öffnen ›');
      if (!privat) { link.href = 'https://www.roblox.com/games/' + m.place; link.target = '_blank'; link.rel = 'noopener'; }
      kopf.append(el('h2', '', m.name), link);
      const w = el('div', 'w');
      FELDER.forEach(([k, l]) => w.append(paar(el('div'), privat ? '–' : zahl(m[k]), k === 'aktiv' ? 'aktiv' : l)));
      box.append(kopf, w);
      $('liste').append(box);
    });
  }).catch(() => { $('fehler').textContent = 'Daten konnten nicht geladen werden.'; $('stand').textContent = ''; });
})();
