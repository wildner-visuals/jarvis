/* Zeichnet Szene, Person und Drohne als SVG fuer einen Zeitpunkt t. Keine Zustaende. */
(() => {
  'use strict';
  const ease = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const mix = (a, b, p) => a + (b - a) * p;
  const n = (v) => Math.round(v * 10) / 10;

  function paar(keys, t) {
    let i = 0;
    while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1];
    const p = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1)));
    return [a, b, ease(p), p];
  }
  /* Die Hand schwingt im Bogen um die Schulter, immer aussen herum wie ein echter Arm. */
  function hand(a, b, p, sx, seite) {
    const polar = (h) => [Math.atan2(h[1] - 296, (h[0] - sx) * seite), Math.hypot(h[0] - sx, h[1] - 296)];
    const [wa, ra] = polar(a), [wb, rb] = polar(b);
    const w = mix(wa, wb, p), r = mix(ra, rb, p);
    return [sx + Math.cos(w) * r * seite, 296 + Math.sin(w) * r, p < .5 ? a[2] : b[2]];
  }

  /* Haltung zum Zeitpunkt t. Die Drohne reagiert kurz nach der Hand. */
  function stand(g, t) {
    const [a, b, p, roh] = paar(g.keys, t);
    const [c, d, q] = paar(g.keys, Math.max(0, t - .25));
    const ruhe = [223, 390, 'rest'];
    return {
      L: hand(a.L, b.L, p, 150, -1), R: hand(a.R, b.R, p, 210, 1), R2: hand(a.R2 || ruhe, b.R2 || ruhe, p, 210, 1),
      D: [0, 1, 2].map((i) => mix(c.D[i], d.D[i], q)),
      neig: Math.max(-12, Math.min(12, (d.D[0] - c.D[0]) * .09 * Math.sin(Math.PI * q))),
      led: a.led, front: (c.front && d.front) || (a.front && b.front),
      taste: a.taste ? roh : 0
    };
  }

  /* Arm mit Ellbogen (zwei Glieder). Die Knickseite kippt stufenlos, damit der Ellbogen
     beim Bewegen nicht umspringt: gerade durch null wirkt wie ein Knick nach vorn. */
  function ellbogen(sx, sy, hx, hy, seite) {
    const L = 50;
    const dx = hx - sx, dy = hy - sy;
    const d = Math.min(Math.hypot(dx, dy) || 1, L * 2 - .5);
    const w = Math.atan2(dy, dx), quer = Math.sqrt(L * L - d * d / 4);
    const px = -Math.sin(w), py = Math.cos(w);
    const k = Math.tanh((px * seite + py * .8) * 3);       // nach aussen und unten
    return [sx + Math.cos(w) * d / 2 + px * quer * k, sy + Math.sin(w) * d / 2 + py * quer * k];
  }

  function handForm(x, y, form, seite) {
    const t = `translate(${n(x)} ${n(y)}) scale(${seite} 1)`;
    if (form === 'palm') {
      return `<g transform="${t}" class="hand"><path d="M-13 12 C-16 4-16-4-15-9 C-14.5-13-9.5-13-9-9 L-8.5-3 L-8.5-19 C-8.5-24-2.5-24-2.5-19 L-2.5-5 L-2-22 C-2-27 4-27 4-22 L4-5 L5-19 C5.5-24 11-23 11-18 L10.5-3 L14-9 C17-13 22-9 19-4 L12 9 C10 15 5 18-1 18 C-7 18-11 16-13 12Z"/></g>`;
    }
    if (form === 'fist') {
      return `<g transform="${t}" class="hand"><rect x="-13" y="-11" width="27" height="26" rx="10"/><path class="linie" d="M-5-9v9M2-10v10M9-8v8M-11 3q10 3 22 0"/></g>`;
    }
    if (form === 'flat') {
      return `<g transform="${t}" class="hand"><path d="M-15 -3 C-9 -8 3 -9 12 -8 L29 -7 C35 -6 35 4 28 5 L17 6 C19 13 13 16 8 12 L2 8 C-5 10 -12 8 -15 5 Z"/><path class="linie" d="M13 -3 H31 M13 1 H31 M2 8 Q10 5 13 2"/></g>`;
    }
    return `<g transform="${t}" class="haut"><ellipse cx="0" cy="3" rx="8" ry="10"/></g>`;
  }

  function arm(sx, sy, h, seite) {
    const [ex, ey] = ellbogen(sx, sy, h[0], h[1], seite);
    const aktiv = h[2] !== 'rest';
    return `<path class="arm${aktiv ? ' aktiv' : ''}" d="M${sx} ${sy} L${n(ex)} ${n(ey)} L${n(h[0])} ${n(h[1])}"/>`
      + handForm(h[0], h[1] - (h[2] === 'palm' ? 6 : 0), h[2], seite);
  }

  /* Person von hinten */
  function person(L, R, klasse) {
    return `<g class="person ${klasse || ''}">
      <path class="hose" d="M157 366 L149 500 H171 L180 388 L189 500 H211 L203 366 Z"/>
      <path class="rumpf" d="M144 300 C146 284 162 278 180 278 C198 278 214 284 216 300 L204 374 C192 379 168 379 156 374 Z"/>
      <rect class="haut" x="172" y="264" width="16" height="18" rx="7"/>
      <circle class="haut" cx="162" cy="255" r="5"/><circle class="haut" cx="198" cy="255" r="5"/>
      <circle class="haare" cx="180" cy="250" r="20"/>
      ${arm(150, 296, L, -1)}${arm(210, 296, R, 1)}
    </g>`;
  }

  function drohne(x, y, s, led, t, neig, taste) {
    const wipp = Math.sin(t * 5) * 1.6;
    const lauf = (cx, k) => `<g transform="translate(${cx} 0)">
      <ellipse class="ring" rx="21" ry="13"/>
      <ellipse class="wirbel" rx="16" ry="8.5"/>
      <line class="blatt" x1="${n(-15 * Math.cos(t * 31 + k))}" y1="${n(-6 * Math.sin(t * 31 + k))}" x2="${n(15 * Math.cos(t * 31 + k))}" y2="${n(6 * Math.sin(t * 31 + k))}"/>
      <circle class="nabe" r="2.6"/></g>`;
    let an = led !== 'aus';
    if (led === 'blink') an = Math.floor(t * 5) % 2 === 0;
    const farbe = led === 'gruen' ? 'gruen' : 'blau';
    return `<g transform="translate(${n(x)} ${n(y + wipp)}) scale(${n(s * 100) / 100}) rotate(${n(neig)})" class="drohne">
      ${an ? `<circle class="schein ${farbe}" cx="0" cy="12" r="24"/>` : ''}
      ${lauf(-34, 0)}${lauf(34, 2)}
      <rect class="korpus" x="-19" y="-13" width="38" height="27" rx="10"/>
      <circle class="linse-rand" cx="0" cy="-1" r="8.5"/><circle class="linse" cx="0" cy="-1" r="5"/><circle class="glanz" cx="-1.8" cy="-2.8" r="1.5"/>
      <rect class="led ${an ? farbe : 'aus'}" x="-9" y="9.5" width="18" height="5" rx="2.5"/>
      ${taste ? `<circle class="druck" cx="0" cy="-13" r="${n(4 + (taste * 3 % 1) * 16)}" opacity="${n(1 - (taste * 3 % 1))}"/><circle class="knopf" cx="0" cy="-13" r="4.5"/>` : ''}
    </g>`;
  }

  function pfeil(x1, y1, x2, y2, p) {
    const w = Math.atan2(y2 - y1, x2 - x1), s = 11;
    const ex = mix(x1, x2, p), ey = mix(y1, y2, p);
    const sp = (dw) => `${n(ex - s * Math.cos(w + dw))} ${n(ey - s * Math.sin(w + dw))}`;
    const d = `M${x1} ${y1} L${n(ex)} ${n(ey)} M${sp(.65)} L${n(ex)} ${n(ey)} L${sp(-.65)}`;
    return `<path class="pfeil-rand" d="${d}"/><path class="pfeil" d="${d}"/>`;
  }

  const HINTERGRUND = `
    <rect class="himmel" x="-400" y="-400" width="1160" height="660"/>
    <circle class="sonne" cx="304" cy="92" r="17"/>
    <path class="wolke" d="M44 118 q4-16 22-13 q8-14 24-6 q18-2 19 14 q2 8-10 8 h-46 q-12 0-9-3z"/>
    <path class="berg" d="M-400 232 L-200 236 L-20 214 Q60 176 130 214 Q190 242 260 204 Q320 176 380 212 L560 236 L760 232 V250 H-400Z"/>
    <rect class="wiese" x="-400" y="232" width="1160" height="500"/>
    <path class="weg" d="M172 232 h16 L300 640 H60Z"/>
    <path class="gras" d="M52 342q3-12 6 0q3-16 6 0q3-10 6 0z M92 276q2-7 4 0q2-9 4 0q2-6 4 0z M292 396q3-12 6 0q3-16 6 0q3-10 6 0z M274 262q2-7 4 0q2-9 4 0q2-6 4 0z"/>
    <ellipse class="schatten" cx="180" cy="428" rx="62" ry="9"/>`;

  function svg(g, t, opt) {
    const o = opt || {};
    const still = !!o.still;
    const s = stand(g, t);
    const [dx, dy, ds] = s.D;
    const fliegt = drohne(dx, dy, ds, s.led, t, s.neig, s.taste);
    let leute;
    if (g.zwei) {
      leute = `<g transform="translate(-36 86) scale(.8)">${person(s.L, s.R)}</g>
               <g transform="translate(94 86) scale(.8)">${person([137, 390, 'rest'], s.R2, 'zweite')}</g>`;
    } else leute = person(s.L, s.R);
    let pfeile = '';
    if (o.ohneSzene) for (const xy of g.mini || []) pfeile += pfeil(...xy, 1);
    else for (const [a, b, ...xy] of g.arrows || []) {
      if (t >= a && t < b) pfeile += `<g opacity="${n(Math.min(1, (b - t) * 4))}">${pfeil(...xy, ease(Math.min(1, (t - a) / .9)))}</g>`;
    }
    const figuren = (s.front ? leute + fliegt : fliegt + leute) + pfeile;
    if (o.ohneSzene) return figuren;
    /* "Erkannt": Ring um die Drohne, sobald die Leuchte blau wird */
    let ring = '';
    g.keys.forEach((key, i) => {
      const alter = t - key.t;
      if (i && key.led === 'blau' && g.keys[i - 1].led !== 'blau' && alter >= 0 && alter < .7) {
        ring = `<circle class="erkannt" cx="${n(dx)}" cy="${n(dy)}" r="${n(24 + alter * 60)}" opacity="${n(1 - alter / .7)}"/>`;
      }
    });
    /* weicher Uebergang an der Nahtstelle der Schleife */
    const blende = still ? 1 : Math.max(0, Math.min(1, t / .3, (g.dur - t) / .3));
    return HINTERGRUND + `<g opacity="${n(.45 + .55 * blende)}">${ring}${figuren}</g>`;
  }

  window.Figur = { svg, stand };
})();
