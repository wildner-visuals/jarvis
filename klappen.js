/* Heute am Handy (31.12.2026): jeder Bereich zeigt nur Name und Kurzwert und klappt auf Antippen auf.
   Die Inhalte bleiben, wo app.js sie hinzeichnet: hier kommt nur eine Kopfzeile dazu und die Bewegung.
   Ab 1100 px bleibt alles offen wie bisher (Regeln in style.css). */
(function () {
  const KEY = 'jarvis.klapp', eng = matchMedia('(max-width: 1099px)'), ruhe = matchMedia('(prefers-reduced-motion: reduce)');
  const offen = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const feder = window.CSS && CSS.supports('animation-timing-function', 'linear(0, 1)')
    ? 'linear(0, .006, .025 2.8%, .101 6.1%, .539 18.9%, .721 25.3%, .849 31.5%, .937 38.1%, .991 45.7%, 1.012 52%, 1.022 60%, 1.012 74%, 1)' : 'cubic-bezier(.3, 1.18, .5, 1)';
  const txt = (s, sel) => { const e = s.querySelector(sel); return e ? e.textContent.replace('›', '').trim() : ''; };
  // id, Titel, Teile die beim Öffnen erscheinen, Kurzwert, Ziel für „Alles ansehen“
  const BEREICHE = [
    ['rechner-huelle', 'Rechner', ':scope > .rechner', (s) => [...s.querySelectorAll('.r-karte')].filter((k) => k.querySelector('.r-marke')).map((k) => txt(k, '.r-name').replace('Mac ', '') + ' ' + txt(k, '.r-marke')).join(', ')],
    ['t-braucht', 'Braucht dich', ':scope > #braucht', (s) => { const z = txt(s, '#braucht-zahl'), m = s.querySelector('#braucht-zahl'); return m && !m.hidden && z ? z + ' offen' : 'nichts'; }],
    ['t-vorschlaege', 'Vorschläge', ':scope > .handy', (s) => txt(s, '.tipp .wert'), 'tagesbot'],
    ['t-sitzungen', 'Sitzungen', ':scope > .handy', (s) => txt(s, '.tipp .wert'), 'mac'],
    ['t-heute', 'Termine', ':scope > #tag, :scope > #heute-eintraege', (s) => txt(s, '.handy .tipp .wert'), 'termine'],
    ['t-ideen', 'Ideen', ':scope > #ideen-kurzliste', (s) => { const n = s.querySelectorAll('#ideen-kurzliste .eintrag').length; return n ? String(n) : ''; }, 'ideen'],
    ['t-programm', 'Upload-Kalender', ':scope > #programm-kachel', (s) => { const m = txt(s, '.ka-haupt b'); if (m) return m + ' in 7 Tagen'; const f = txt(s, '.ka-satz').match(/^(\d+) frei/); return f ? f[1] + ' frei' : ''; }],
    ['t-mac', 'Mac', ':scope > #mac-jetzt', (s) => txt(s, '.handy .tipp .wert'), 'mac'],
    ['t-kontingent', 'Claude verbraucht', ':scope > .handy', (s) => [...s.querySelectorAll('.frei .meter b')].map((b) => b.textContent).join(' · '), 'kontingent'],
    ['t-kanaele', 'Heute online', ':scope > .handy', (s) => txt(s, '.handy h2 .rechts'), 'kanaele']
  ];
  const el = (t, k, text) => { const e = document.createElement(t); if (k) e.className = k; if (text) e.textContent = text; return e; };

  // Inhalte nacheinander hereinholen
  function auftritt(teile, ab) {
    const stuecke = teile.flatMap((t) => { let e = t; while (e.children.length === 1 && e.firstElementChild.children.length) e = e.firstElementChild; return e.children.length ? [...e.children] : [e]; }).filter((e) => e.offsetParent !== null);
    stuecke.forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(18px) scale(.96)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
      { duration: 460, delay: ab + Math.min(i, 12) * 38, easing: feder, fill: 'backwards' }));
  }
  // Höhe federnd von „von“ auf die neue Höhe; fertig läuft auch bei Abbruch nicht doppelt
  function hoehe(s, von, bis, dauer, kurve, fertig) {
    if (s.laeuft) s.laeuft.cancel();
    s.classList.add('klapp-bewegt');
    const a = s.laeuft = s.animate([{ height: von + 'px' }, { height: bis + 'px' }], { duration: dauer, easing: kurve, fill: 'forwards' });
    // Die Uhr als Rückfall: in einem Hintergrund-Tab meldet sich onfinish verspätet, und dann bliebe die Karte halb offen
    const ende = () => { if (s.laeuft !== a) return; s.laeuft = null; s.classList.remove('klapp-bewegt'); if (fertig) fertig(); a.cancel(); };
    a.onfinish = ende; setTimeout(ende, dauer + 150);
  }

  function baue([id, titel, teileSel, wert, ziel]) {
    const s = document.getElementById(id);
    if (!s) return;
    const teile = [...s.querySelectorAll(teileSel)];
    if (!teile.length) return;
    s.classList.add('klapp');
    teile.forEach((t) => t.classList.add('klapp-teil'));
    const kopf = el('button', 'klapp-kopf'), w = el('span', 'klapp-wert'), pfeil = el('i', 'klapp-pfeil');
    kopf.type = 'button'; pfeil.setAttribute('aria-hidden', 'true');
    kopf.append(el('span', 'klapp-titel', titel), w, pfeil);
    s.prepend(kopf);
    if (ziel) { const m = el('button', 'link klapp-mehr', 'Alles ansehen ›'); m.type = 'button'; m.dataset.ziel = ziel; s.append(m); }
    const stelle = (auf) => { s.classList.toggle('auf', auf); kopf.setAttribute('aria-expanded', String(auf)); };
    stelle(!!offen()[id]);
    const zeige = () => { const v = wert(s); if (w.textContent !== v) w.textContent = v; s.classList.toggle('klapp-ruft', id === 't-braucht' && v !== 'nichts'); };
    zeige();
    new MutationObserver(zeige).observe(s, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
    kopf.addEventListener('click', () => {
      const auf = kopf.getAttribute('aria-expanded') !== 'true', alle = offen();
      alle[id] = auf; try { localStorage.setItem(KEY, JSON.stringify(alle)); } catch (e) { /* Speicher voll */ }
      kopf.setAttribute('aria-expanded', String(auf));
      if (ruhe.matches) return stelle(auf);
      const von = s.offsetHeight;
      if (s.laeuft) { s.laeuft.cancel(); s.laeuft = null; }
      s.getAnimations({ subtree: true }).forEach((a) => { if (!(a instanceof CSSAnimation)) a.cancel(); });
      s.classList.remove('klapp-geht', 'klapp-bewegt');
      stelle(auf);
      const bis = s.offsetHeight;
      if (auf) { hoehe(s, von, bis, 560, feder); auftritt(teile, 70); return; }
      // Zu: Inhalt bleibt sichtbar, bis die Höhe unten ist
      s.classList.add('auf', 'klapp-geht');   // aria-expanded bleibt „zu“, damit ein zweiter Tipp wieder öffnet
      teile.forEach((t) => t.animate([{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'translateY(-10px) scale(.97)', filter: 'blur(6px)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }));
      hoehe(s, von, bis, 320, 'cubic-bezier(.4, 0, .1, 1)', () => { stelle(false); s.classList.remove('klapp-geht'); teile.forEach((t) => t.getAnimations().forEach((a) => a.cancel())); });
    });
  }
  BEREICHE.forEach(baue);

  /* Für „Meine Apps“: die Karte wird neu gezeichnet, deshalb Höhe von vorher mitgeben */
  window.JKlappen = {
    eng: () => eng.matches,
    karte(neu, von, auf) {
      if (ruhe.matches) return;
      const bis = neu.offsetHeight;
      hoehe(neu, von, bis, auf ? 560 : 320, auf ? feder : 'cubic-bezier(.4, 0, .1, 1)');
      const innen = neu.querySelector('.vk-inhalt');
      if (auf && innen) auftritt([innen], 70);
    }
  };
})();
