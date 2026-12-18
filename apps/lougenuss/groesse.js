'use strict';
/* Rezepte auf andere Formen umrechnen. Gerechnet wird über die Grundfläche bei gleicher Höhe:
   rund = Durchmesser², eckig = Länge × Breite. Das Rezept selbst bleibt unverändert. */
const FORMEN = [15, 18, 20, 22, 24, 26, 28, 30, 32];
const formWahl = {};   // je Rezept: { art, rund: [cm], l, b, stueck }, nur für die Ansicht
/* „26 cm“, „Ø 26“, „30 x 40 cm“, „12 Stück“ */
function formLesen(text) {
  const t = String(text || '').toLowerCase().replace(/,/g, '.');
  const e = /(\d+(?:\.\d+)?)\s*(?:cm)?\s*[x×*]\s*(\d+(?:\.\d+)?)/.exec(t); if (e && e[1] > 0 && e[2] > 0) return { art: 'eckig', l: +e[1], b: +e[2] };
  const n = /\d+(?:\.\d+)?/.exec(t); if (!n || !(+n[0] > 0)) return null;
  return /cm|ø|durchmesser|rund/.test(t) ? { art: 'rund', rund: [+n[0]] } : { art: 'stueck', stueck: +n[0] };
}
const flaeche = f => f.art === 'rund' ? f.rund.reduce((s, d) => s + Math.PI * d * d / 4, 0) : f.art === 'eckig' ? f.l * f.b : f.stueck;
const formText = f => f.art === 'rund' ? (f.rund.length ? f.rund.map(fmtN).join(' + ') + ' cm' : 'keine Form') : f.art === 'eckig' ? fmtN(f.l) + ' × ' + fmtN(f.b) + ' cm' : fmtN(f.stueck) + ' Stück';

function groesseKarte(r) {
  const zeilen = (r.zutaten || '').split('\n').map(z => z.trim()).filter(Boolean);
  if (!zeilen.length) return '<section class="card"><h3>Zutaten</h3><p class="hinweis">Noch keine Zutaten eingetragen.</p></section>';
  const basis = formLesen(r.groesse), w = basis && (formWahl[r.id] || basis), f = basis ? flaeche(w) / flaeche(basis) : 1;
  const ohne = zeilen.filter(z => !mengeLesen(z) && !/:$/.test(z)).length;
  let wahl = '';
  if (!basis) wahl = `<p>Für welche Form ist das Rezept? Dann rechnet es sich auf jede andere um.</p>
      <div class="chips formen">${FORMEN.map(d => `<button class="fchip" data-act="form-basis" data-id="${r.id}" data-wert="${d} cm">${d} cm</button>`).join('')}</div>
      <button class="ghost" data-act="form" data-n="rezeptForm" data-id="${r.id}">Eckig oder Stückzahl eintragen</button>`;
  else {
    const arten = basis.art === 'stueck' ? '' : `<div class="seg">${[['rund', 'Rund'], ['eckig', 'Eckig']].map(([k, l]) => `<button data-act="form-art" data-id="${r.id}" data-wert="${k}" class="${w.art === k ? 'on' : ''}" aria-pressed="${w.art === k}">${l}</button>`).join('')}</div>`;
    const masse = w.art === 'rund' ? `<div class="chips formen">${[...new Set([...FORMEN, ...w.rund])].sort((a, b) => a - b).map(d => `<button class="fchip${w.rund.includes(d) ? ' on' : ''}" data-act="form-rund" data-id="${r.id}" data-wert="${d}" aria-pressed="${w.rund.includes(d)}">${fmtN(d)}</button>`).join('')}</div>
        <p class="hinweis">Durchmesser in cm. Für eine Torte mit Etagen mehrere antippen.</p>`
      : w.art === 'eckig' ? `<div class="masse"><label>Länge in cm<input inputmode="decimal" data-mass="l" data-id="${r.id}" value="${zahlFeld(w.l)}"></label><span>×</span><label>Breite in cm<input inputmode="decimal" data-mass="b" data-id="${r.id}" value="${zahlFeld(w.b)}"></label></div>`
      : `<div class="masse"><label>Stück<input inputmode="numeric" data-mass="stueck" data-id="${r.id}" value="${zahlFeld(w.stueck)}"></label></div>`;
    wahl = arten + masse;
  }
  return `<section class="card groesse"><h3>Zutaten</h3>${wahl}
    ${basis ? `<div class="faktor" id="faktor">${faktorHtml(r, basis, w, f)}</div>` : ''}
    <ul class="zliste" id="zliste">${zListe(zeilen, f)}</ul>
    ${basis && ohne ? `<p class="hinweis">Zutaten ohne Menge vorn rechnen nicht mit.</p>` : ''}</section>`;
}
const faktorHtml = (r, basis, w, f) => f > 0 ? `<b>${esc(formText(w))}</b><span>${Math.abs(f - 1) < .005 ? 'wie im Rezept' : fmtN(f) + '-fache Menge vom Rezept für ' + esc(formText(basis)) + '. Backzeit im Blick behalten, sie wächst nicht gleich mit.'}</span>` : '<b>Welche Größe?</b><span>Wähle mindestens eine Form.</span>';
const zListe = (zeilen, f) => zeilen.map(z => { const t = zeileRechnen(z, f > 0 ? f : 1); return /:$/.test(z) ? `<li class="zkopf">${esc(z)}</li>` : `<li><b>${esc(t.menge)}</b><span>${esc(t.text)}</span></li>`; }).join('');

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act^="form-"]'); if (!t) return;
  const r = R(t.dataset.id); if (!r) return;
  if (t.dataset.act === 'form-basis') { r.groesse = t.dataset.wert; speichern(); toast('Gemerkt: Rezept für ' + r.groesse); return render(true); }
  const basis = formLesen(r.groesse), w = formWahl[r.id] = formWahl[r.id] || JSON.parse(JSON.stringify(basis));
  if (t.dataset.act === 'form-art') { w.art = t.dataset.wert; if (w.art === 'rund') w.rund = w.rund || [26]; else { w.l = w.l || 30; w.b = w.b || 40; } }
  else { const d = Number(t.dataset.wert); w.rund = w.rund.includes(d) ? w.rund.filter(x => x !== d) : [...w.rund, d].sort((a, b) => b - a); }
  render(true);
});
document.addEventListener('input', e => {
  const m = e.target.dataset && e.target.dataset.mass; if (!m) return;
  const r = R(e.target.dataset.id), basis = formLesen(r.groesse), w = formWahl[r.id] = formWahl[r.id] || JSON.parse(JSON.stringify(basis));
  w[m] = zahl(e.target.value);
  const f = flaeche(w) / flaeche(basis);
  document.getElementById('faktor').innerHTML = faktorHtml(r, basis, w, f);
  document.getElementById('zliste').innerHTML = zListe((r.zutaten || '').split('\n').map(z => z.trim()).filter(Boolean), f);
});
