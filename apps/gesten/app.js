(() => {
  'use strict';
  const G = window.GESTEN;
  const $ = (id) => document.getElementById(id);
  const szene = $('szene'), satz = $('satz'), schritte = $('schritte'), wahl = $('wahl');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const LED = { aus: 'Leuchte aus', blau: 'Leuchte blau', blink: 'Leuchte blinkt blau', gruen: '' };

  const merk = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
  const param = new URLSearchParams(location.hash.slice(1));   // #g=weg&t=4 zum Pruefen

  let nr = Math.max(0, G.findIndex((g) => g.id === (param.get('g') || merk('geste'))));
  let t = Number(param.get('t')) || 0;
  let laeuft = !param.has('t') && !still.matches;
  let tempo = 1, zuletzt = 0, raf = 0, schrittNr = -1, ledAlt = '';

  const schrittZu = (g, zeit) => { let i = 0; g.steps.forEach((s, k) => { if (zeit >= s[0]) i = k; }); return i; };

  function zeichne() {
    const g = G[nr];
    szene.innerHTML = window.Figur.svg(g, t, { still: !laeuft });
    const i = schrittZu(g, t);
    if (i !== schrittNr) {
      schrittNr = i;
      satz.textContent = g.steps[i][1];
      satz.classList.remove('neu'); void satz.offsetWidth; satz.classList.add('neu');
      [...schritte.children].forEach((b, k) => b.setAttribute('aria-current', k === i ? 'step' : 'false'));
    }
    const von = g.steps[i][0], bis = g.steps[i + 1] ? g.steps[i + 1][0] : g.dur;
    [...schritte.children].forEach((b, k) => b.style.setProperty('--f', k < i ? 1 : k > i ? 0 : ((t - von) / (bis - von)).toFixed(3)));
    const led = window.Figur.stand(g, t).led;
    if (led !== ledAlt) {
      ledAlt = led;
      $('leuchte').dataset.led = led;
      $('leuchte').hidden = !LED[led];
      $('leuchte').lastElementChild.textContent = LED[led];
    }
  }

  function bild(jetzt) {
    const dt = zuletzt ? Math.min(.05, (jetzt - zuletzt) / 1000) : 0;
    zuletzt = jetzt;
    if (laeuft) { t = (t + dt * tempo) % G[nr].dur; zeichne(); }
    raf = laeuft ? requestAnimationFrame(bild) : 0;
  }

  function lauf(an) {
    laeuft = an;
    const p = $('pause');
    p.classList.toggle('steht', !an);
    p.setAttribute('aria-label', an ? 'Animation anhalten' : 'Animation abspielen');
    zuletzt = 0;
    if (an && !raf) raf = requestAnimationFrame(bild);
  }

  function zeige(neu, richtung) {
    nr = (neu + G.length) % G.length;
    const g = G[nr];
    if (!param.has('t')) t = 0;
    schrittNr = -1; ledAlt = '';
    $('titel').textContent = g.name;
    schritte.innerHTML = g.steps.map((s, i) => `<button type="button" data-i="${i}" aria-label="Schritt ${i + 1} von ${g.steps.length}"><b></b></button>`).join('');
    [...wahl.children].forEach((b, i) => b.setAttribute('aria-pressed', i === nr));
    merk('geste', g.id);
    if (still.matches || (!laeuft && !param.has('t'))) t = ruhebild(g);   // angehalten: erkennbare Haltung zeigen
    zeichne();
    if (richtung && !still.matches) szene.animate(
      [{ transform: `translateX(${richtung * 24}px)`, opacity: .3 }, { transform: 'none', opacity: 1 }],
      { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  /* Zeitpunkt, an dem die Geste am besten erkennbar ist */
  function ruhebild(g) {
    const BILD = { start: 3.6, hoch: 3.5, seite: 3.5, naeher: 3.1, weg: 4.8, stopp: 2.5, zurueck: 3.3, landen: 5, wechsel: 5 };
    return BILD[g.id] || g.steps[g.steps.length - 1][0];
  }

  wahl.innerHTML = G.map((g) => {
    const x = ruhebild(g);
    return `<button type="button" aria-pressed="false"><svg viewBox="${g.zwei ? '60 224 260 164' : '62 186 268 170'}" aria-hidden="true">${window.Figur.svg(g, x, { ohneSzene: true })}</svg><span>${g.kurz}</span></button>`;
  }).join('');
  /* In den kleinen Bildern ist die Drohne ausgeblendet, es zaehlt die Armhaltung. */
  wahl.querySelectorAll('.drohne').forEach((d) => d.remove());

  wahl.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const i = [...wahl.children].indexOf(b);
    zeige(i, Math.sign(i - nr));
    if (!still.matches) lauf(true);
  });
  schritte.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const g = G[nr], i = Number(b.dataset.i);
    /* angehalten: Ende des Schritts zeigen; beim letzten, bevor die Arme zurueckgehen */
    const ende = g.steps[i + 1] ? g.steps[i + 1][0] - .3 : g.keys[g.keys.length - 2].t - .05;
    t = still.matches || !laeuft ? ende : g.steps[i][0];
    zeichne();
  });
  $('pause').addEventListener('click', () => lauf(!laeuft));
  $('tempo').addEventListener('click', (e) => {
    tempo = tempo === 1 ? .5 : 1;
    e.currentTarget.setAttribute('aria-pressed', tempo !== 1);
  });

  let x0 = null, y0 = 0;
  $('buehne').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { x0 = e.clientX; y0 = e.clientY; } });
  $('buehne').addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) zeige(nr + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) lauf(!laeuft);
  });
  $('buehne').addEventListener('pointercancel', () => { x0 = null; });
  addEventListener('keydown', (e) => {
    if ($('info').open) return;
    if (e.key === 'ArrowRight') zeige(nr + 1, 1);
    if (e.key === 'ArrowLeft') zeige(nr - 1, -1);
  });
  $('infoknopf').addEventListener('click', () => $('info').showModal());
  /* nur Tipp neben das Blatt schliesst, nicht auf seinen Rand innen */
  $('info').addEventListener('click', (e) => { if (e.target === $('info') && e.clientY < $('info').getBoundingClientRect().top) $('info').close(); });
  document.addEventListener('visibilitychange', () => { zuletzt = 0; });

  zeige(nr);
  lauf(laeuft);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
