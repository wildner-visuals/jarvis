/* Habit-Tracker als ausklappbares Fenster auf „Heute“ (31.12.2026). Der Inhalt ist der Baustein held.js
   (unveränderte Kopie aus Apps/Habit-Tracker), die Daten laufen über window.JHabit (heute-apps.js).
   Zugeklappt wird der Baustein beendet, dann läuft keine Animation. */
(function () {
  'use strict';
  const s = document.getElementById('t-habit');
  if (!s || !window.Held || !window.JHabit) return;
  const kopf = s.querySelector('.hf-kopf'), huelle = s.querySelector('.hf-huelle'), wurzel = document.getElementById('hf-held');
  const wert = s.querySelector('.hf-wert'), ring = s.querySelector('.hf-ring');
  const fenster = s.closest('.fenster'), ruhe = matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'jarvis.klapp';   // dieselbe Liste wie klappen.js
  const gemerkt = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const feder = window.CSS && CSS.supports('animation-timing-function', 'linear(0, 1)')
    ? 'linear(0, .006, .025 2.8%, .101 6.1%, .539 18.9%, .721 25.3%, .849 31.5%, .937 38.1%, .991 45.7%, 1.012 52%, 1.022 60%, 1.012 74%, 1)' : 'cubic-bezier(.3, 1.18, .5, 1)';
  let held = null, offen = !!gemerkt()['t-habit'], sichtbar = false, lauf = null;

  // Gleiche Zählweise wie in held.js
  function stand() {
    const db = window.JHabit.lesen();
    let text, anteil = 0;
    if (!db) text = 'wird geladen';
    else if (!db.routines.length) text = 'Noch keine Gewohnheiten';
    else {
      const d = new Date(Date.now() - (db.grenze || 0) * 3600e3), p = (n) => String(n).padStart(2, '0');
      const k = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), wtag = (d.getDay() + 6) % 7;
      const zahl = (r) => (db.log[k] && db.log[k][r.id]) || 0;
      const rs = db.routines.filter((r) => (!Array.isArray(r.tage) || r.tage.includes(wtag)) && (!r.seit || k >= r.seit || zahl(r) > 0));
      const fertig = rs.filter((r) => (r.limit ? zahl(r) <= r.ziel : zahl(r) >= Math.max(1, r.ziel || 1))).length;
      if (db.ruhe && db.ruhe[k]) text = 'Ruhetag';
      else if (!rs.length) text = 'Heute frei';
      else { text = fertig + ' von ' + rs.length + ' erledigt'; anteil = fertig / rs.length; }
    }
    if (wert.textContent !== text) wert.textContent = text;
    ring.style.setProperty('--p', Math.round(anteil * 100));
    s.classList.toggle('hf-voll', anteil >= 1);
  }

  function starte() {
    if (held || !offen || !sichtbar) return;
    held = window.Held.ein(wurzel, {
      lesen: window.JHabit.lesen, aendern: window.JHabit.aendern, frisch: window.JHabit.frisch, hinweis: window.JHabit.hinweis,
      mehr: () => { location.href = 'apps/habit/'; }
    });
  }
  function beende() { if (held) { held.ende(); held = null; } }

  function stelle(auf) {
    s.classList.toggle('auf', auf);
    fenster.classList.toggle('habit-offen', auf);
    huelle.hidden = !auf;
  }
  function klappe(auf) {
    offen = auf;
    const alle = gemerkt(); alle['t-habit'] = auf;
    try { localStorage.setItem(KEY, JSON.stringify(alle)); } catch (e) { /* Speicher voll */ }
    kopf.setAttribute('aria-expanded', String(auf));
    const von = huelle.hidden ? 0 : huelle.offsetHeight;
    if (lauf) { lauf.cancel(); lauf = null; }
    s.classList.remove('hf-bewegt');
    const fertig = () => {
      s.classList.remove('hf-bewegt');
      if (!offen) { stelle(false); beende(); }
      window.dispatchEvent(new Event('resize'));   // die Spalten am großen Bildschirm neu einpassen
    };
    if (auf) { stelle(true); sichtbar = true; starte(); if (held) held.zeichne(); }
    if (ruhe.matches) return fertig();
    const bis = auf ? huelle.offsetHeight : 0;
    s.classList.add('hf-bewegt');
    const a = lauf = huelle.animate([{ height: von + 'px', opacity: auf ? 0 : 1 }, { height: bis + 'px', opacity: auf ? 1 : 0 }],
      { duration: auf ? 620 : 320, easing: auf ? feder : 'cubic-bezier(.4, 0, .1, 1)', fill: 'forwards' });
    // Uhr als Rückfall: im Hintergrund-Tab meldet sich onfinish verspätet
    const ende = () => { if (lauf !== a) return; lauf = null; fertig(); a.cancel(); };
    a.onfinish = ende; setTimeout(ende, (auf ? 620 : 320) + 150);
    if (auf) setTimeout(() => { if (offen) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 80);
  }

  kopf.addEventListener('click', () => klappe(!offen));
  kopf.setAttribute('aria-expanded', String(offen));
  stelle(offen);
  stand();

  async function holen() { if (await window.JHabit.frisch()) { stand(); if (held) held.zeichne(); } }
  // Wird „Heute“ sichtbar: Stand neu, frisch holen, offenes Fenster starten bzw. nachzeichnen
  new IntersectionObserver((es) => {
    sichtbar = es[es.length - 1].isIntersecting;
    if (!sichtbar) return;
    stand();
    if (held) held.zeichne(); else starte();
    holen();
  }).observe(kopf);
  window.addEventListener('jarvis-habit', stand);
  window.addEventListener('storage', stand);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && sichtbar) { stand(); holen(); } });
  setInterval(stand, 60000);
})();
