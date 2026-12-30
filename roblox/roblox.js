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

  /* Nur diese Seite neu holen: Auftrag an den Mac, ohne Claude */
  const C = window.JC_CONFIG, SITZUNG = 'jarvis.sitzung.v1';
  async function schluessel() {
    let s = null; try { s = JSON.parse(localStorage.getItem(SITZUNG)); } catch (e) { /* nicht angemeldet */ }
    if (!s) return null;
    if (s.ablauf - Date.now() > 60000) return s.access;
    const r = await fetch(C.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh }) });
    if (!r.ok) return null;
    const d = await r.json();
    localStorage.setItem(SITZUNG, JSON.stringify({ access: d.access_token, refresh: d.refresh_token, ablauf: Date.now() + (d.expires_in || 3600) * 1000 }));
    return d.access_token;
  }
  $('neu').addEventListener('click', async () => {
    const knopf = $('neu'), sag = (t) => { $('neu-text').textContent = t; };
    knopf.disabled = true; sag('Holt neue Zahlen …');
    try {
      const t = await schluessel();
      if (!t) return sag('Bitte einmal in Jarvis anmelden.');
      const rest = async (pfad, opt = {}) => {
        const r = await fetch(C.url + '/rest/v1/' + pfad, { cache: 'no-store', ...opt, headers: { apikey: C.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', Prefer: 'return=representation' } });
        if (!r.ok) throw new Error(r.status); return r.json();
      };
      const id = (await rest('jarvis_auftraege', { method: 'POST', body: JSON.stringify({ art: 'aktualisieren', payload: { umfang: 'roblox' } }) }))[0].id;
      let z = null; const ende = Date.now() + 120000;
      while (Date.now() < ende) {
        await new Promise((r) => setTimeout(r, 3000));
        z = (await rest('jarvis_auftraege?id=eq.' + id + '&select=status,ergebnis'))[0];
        if (z && (z.status === 'fertig' || z.status === 'fehler')) break;
      }
      if (!z || (z.status !== 'fertig' && z.status !== 'fehler')) return sag('Der Mac antwortet noch nicht. Die Zahlen kommen, sobald er läuft.');
      if (z.status === 'fehler') return sag('Der Mac konnte die Zahlen nicht holen.');
      if ((z.ergebnis || {}).modus !== 'roblox') return sag('Der Dienst auf dem Mac kennt den Knopf noch nicht. Er muss einmal neu starten.');
      sag('Geholt. Geänderte Zahlen sind in ein bis zwei Minuten hier zu sehen, dann die Seite neu laden.');
    } catch (e) { sag('Keine Verbindung. Bitte noch einmal.'); }
    finally { knopf.disabled = false; }
  });
})();
