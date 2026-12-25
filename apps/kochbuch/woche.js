'use strict';
/* Wochenplan: Rezepte auf Tage legen und daraus die Einkaufsliste füllen.
   Daten: S.woche['JJJJ-MM-TT'] = [{ id, rid, text, mahl, portionen, von }]; rid leer = freier Text wie „Reste“. */
let heuteTeil = 'heute', wochenStart = null, planMahl = 'mittag', planSuche = '';
const montag = s => { const [y, m, t] = s.split('-').map(Number), d = new Date(y, m - 1, t); return ymdPlus(s, -((d.getDay() + 6) % 7)); };
const tagText = (s, o) => { const [y, m, t] = s.split('-').map(Number); return new Date(y, m - 1, t).toLocaleDateString('de-DE', o); };
const mahlName = k => (EK_MAHLZEITEN.find(m => m[0] === k) || [])[1] || '';
const mahlNr = k => { const i = EK_MAHLZEITEN.findIndex(m => m[0] === k); return i < 0 ? 9 : i; };
const planTag = t => [...(S.woche[t] || [])].sort((a, b) => mahlNr(a.mahl) - mahlNr(b.mahl));
const planTitel = x => x.rid ? (rezept(x.rid) || {}).titel || 'Gelöschtes Rezept' : x.text;
function planDazu(tag, x) {
  (S.woche[tag] = S.woche[tag] || []).push({ id: uid(), rid: x.rid || '', text: x.text || '', mahl: x.mahl || 'mittag', portionen: x.portionen || 0, von: autorName() });
  speichern();
}
function planZeile(tag, x) {
  const r = x.rid && rezept(x.rid), p = r && (x.portionen ? zahlText(x.portionen, '') + ' ' + (portionenWort(r.portionen) || 'Portionen') : r.portionen);
  const innen = `<span class="pmahl">${esc(mahlName(x.mahl))}</span><span class="ptitel">${esc(planTitel(x))}</span>${p ? `<span class="pport">${esc(p)}</span>` : ''}`;
  return `<div class="pzeile">${r ? `<button class="pwahl" data-act="plan-rezept" data-id="${r.id}" data-port="${x.portionen || ''}">${innen}</button>` : `<div class="pwahl">${innen}</div>`}
    <button class="x" data-act="plan-weg" data-tag="${tag}" data-id="${x.id}" aria-label="${esc(planTitel(x))} aus dem Plan nehmen">×</button></div>`;
}
function wocheHtml() {
  const heute = heuteYmd(), start = wochenStart || montag(heute), tage = Array.from({ length: 7 }, (_, i) => ymdPlus(start, i));
  const jetztWoche = start === montag(heute), anzahl = tage.filter(t => t >= heute).reduce((n, t) => n + planTag(t).filter(x => x.rid && rezept(x.rid)).length, 0);
  const karten = tage.map(t => {
    const l = planTag(t), vorbei = t < heute;
    if (vorbei && !l.length) return '';
    return `<section class="tagkarte${t === heute ? ' heute' : ''}${vorbei ? ' vorbei' : ''}"><div class="tagkopf"><b>${esc(tagText(t, { weekday: 'long' }))}</b><span>${t === heute ? 'heute' : esc(tagText(t, { day: 'numeric', month: 'long' }))}</span>
      ${vorbei ? '' : `<button data-act="plan-neu" data-tag="${t}" aria-label="Essen für ${esc(tagText(t, { weekday: 'long' }))} planen">+</button>`}</div>${l.map(x => planZeile(t, x)).join('')}</section>`;
  }).join('');
  return `<div class="wkopf"><button data-act="plan-woche" data-um="-7" aria-label="Vorige Woche">‹</button><div><b>${jetztWoche ? 'Diese Woche' : start === ymdPlus(montag(heute), 7) ? 'Nächste Woche' : 'Woche'}</b><span>${esc(tagText(start, { day: 'numeric', month: 'long' }))} bis ${esc(tagText(tage[6], { day: 'numeric', month: 'long' }))}</span></div><button data-act="plan-woche" data-um="7" aria-label="Nächste Woche">›</button></div>
    ${anzahl ? `<button class="primary" data-act="plan-einkauf" data-tag="${start}">Einkaufsliste füllen (${multi(anzahl, 'Rezept', 'Rezepte')})</button>` : ''}
    ${karten || '<p class="hinweis">In dieser Woche war nichts geplant.</p>'}
    ${!anzahl && tage[6] >= heute ? '<p class="hinweis">Leg mit + Rezepte auf die Tage. Danach füllt ein Knopf die Einkaufsliste, gleiche Zutaten werden zusammengezählt.</p>' : ''}`;
}

/* Essen für einen Tag wählen (oder einen Tag für ein Rezept) */
function planNeuAnsicht(v) {
  const r = v.rid && rezept(v.rid);
  const mahl = `<div class="chips mahlzeit" role="group" aria-label="Mahlzeit">${EK_MAHLZEITEN.map(([k, l]) => `<button type="button" class="chip${planMahl === k ? ' an' : ''}" data-act="plan-mahl" data-wert="${k}" aria-pressed="${planMahl === k}">${l}</button>`).join('')}</div>`;
  const kopf = '<div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button></div>';
  if (r) {
    const tage = Array.from({ length: 14 }, (_, i) => ymdPlus(heuteYmd(), i));
    return { titel: 'Wann kochen?', html: `${kopf}<p class="meta"><strong>${esc(r.titel)}</strong>${portion[r.id] ? ' · ' + zahlText(portion[r.id], '') + ' ' + esc(portionenZahl(r.portionen) ? portionenWort(r.portionen) || 'Portionen' : '× Menge') : ''}</p>${mahl}
      <ul class="liste">${tage.map((t, i) => `<li><button data-act="plan-setzen" data-tag="${t}" data-id="${r.id}"><span class="rtitel">${i === 0 ? 'Heute' : i === 1 ? 'Morgen' : esc(tagText(t, { weekday: 'long' }))}</span><span class="rsub">${esc(tagText(t, { day: 'numeric', month: 'long' }))}${planTag(t).length ? ' · schon geplant: ' + esc(planTag(t).map(planTitel).join(', ')) : ''}</span></button></li>`).join('')}</ul>` };
  }
  return { titel: tagText(v.tag, { weekday: 'long', day: 'numeric', month: 'long' }).replace('. ', '.\u00a0'), html: `${kopf}${mahl}
    <div class="ekadd"><input id="plan-frei" type="text" maxlength="80" placeholder="Ohne Rezept, z. B. Reste" autocomplete="off" enterkeyhint="done"><button class="ghost klein" data-act="plan-frei" data-tag="${v.tag}">Eintragen</button></div>
    <h3 class="abschnitt">Aus deinen Rezepten</h3>
    <input class="suche" type="search" placeholder="Rezept, Zutat oder Gericht suchen" value="${esc(planSuche)}" data-plan-suche>
    <div id="plan-liste">${planListe(v.tag)}</div>` };
}
function planListe(tag) {
  const q = planSuche.trim().toLowerCase(), wort = planSuche.trim();
  const l = S.rezepte.filter(r => passtSuche(planSuche, r.titel, r.zutaten)).sort((a, b) => Number((b.mahl || []).includes(planMahl)) - Number((a.mahl || []).includes(planMahl)) || nachTitel(a, b));
  const eigen = l.length ? `<ul class="liste">${l.map(r => `<li><button data-act="plan-setzen" data-tag="${tag}" data-id="${r.id}"><span class="rtitel">${esc(r.titel)}</span><span class="rsub">${esc([r.portionen && 'Für ' + r.portionen, r.zeit].filter(Boolean).join(' · ')) || 'Rezept'}</span></button></li>`).join('')}</ul>`
    : (q ? '' : `<div class="leer">${gSymbol('g-topf')}<b>Noch keine eigenen Rezepte</b><br>Such oben nach einem Gericht aus der Sammlung oder trag etwas ohne Rezept ein.</div>`);
  const treffer = sammlungTreffer(q);
  const samm = treffer.length ? `<h3 class="abschnitt">Aus der Rezeptsammlung</h3><ul class="liste">${treffer.map(({ e, i }) => `<li><button data-act="plan-samm" data-tag="${tag}" data-idx="${i}"><span class="rtitel">${esc(e[0])}</span><span class="rsub">${esc(e[1] + ' · ' + e[2])}</span></button></li>`).join('')}</ul>` : '';
  const exakt = q && [...l.map(r => r.titel), ...(window.REZEPTSAMMLUNG || []).map(e => e[0])].some(t => t.toLowerCase() === q);
  const neu = q && !exakt ? `<button class="primary" data-act="plan-neu-zutaten" data-tag="${tag}" data-titel="${esc(wort)}">„${esc(wort)}“ neu anlegen und Zutaten abfragen</button>` : '';
  const nichts = q && !l.length && !treffer.length ? '<p class="hinweis">Nichts gefunden. Darunter kannst du es neu anlegen.</p>' : '';
  return eigen + samm + nichts + neu;
}
/* Suche: Groß/Klein, Bindestriche und Leerzeichen egal. „Fladen“ findet alles mit Fladen im Namen (vorn oder hinten).
   „Fladentempeh“ findet „Tempeh-Fladen“, weil alle Wörter des Titels in der Sucheingabe stecken. */
const sucheNorm = s => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/[^a-zäöü0-9]+/g, '');
function passtSuche(q, titel, zutaten) {
  const qn = sucheNorm(q);
  if (!qn) return true;
  if (sucheNorm(titel).includes(qn) || sucheNorm(zutaten).includes(qn)) return true;
  const teile = String(titel || '').toLowerCase().split(/[^a-zäöüß0-9]+/).map(sucheNorm).filter(w => w.length >= 4);
  return teile.length > 0 && teile.every(w => qn.includes(w));
}
/* Treffer aus der Rezeptsammlung (rezepte-db.js); Titel-Treffer zuerst */
function sammlungTreffer(q) {
  if (!q) return [];
  const t = e => passtSuche(q, e[0]);
  return (window.REZEPTSAMMLUNG || []).map((e, i) => ({ e, i }))
    .filter(({ e }) => passtSuche(q, e[0], e[3]))
    .sort((a, b) => Number(!t(a.e)) - Number(!t(b.e)))
    .slice(0, 30);
}
/* Ein Gericht aus der Sammlung als eigenes Rezept übernehmen (nur einmal pro Titel) */
function samUebernehmen(idx) {
  const e = (window.REZEPTSAMMLUNG || [])[idx]; if (!e) return null;
  const vorhanden = S.rezepte.find(r => r.titel === e[0]); if (vorhanden) return vorhanden;
  const r = { id: uid(), titel: e[0], zeit: e[2], portionen: e[1], zutaten: e[3].split(';').map(s => s.trim()).filter(Boolean).join('\n'), schritte: e[4].split('|').map(s => s.trim()).filter(Boolean).join('\n'), geraete: [], mahl: [], notizen: [], fotos: [], angelegt: jetzt(), von: autorName(), quelle: 'sammlung' };
  S.rezepte.push(r); speichern(); return r;
}
/* Gericht ohne Zutaten: nach den Zutaten fragen, dann einplanen und direkt zum Einkauf dieser Woche */
function planZutatenAnsicht(v) {
  const r = v.rid && rezept(v.rid);
  const titel = r ? r.titel : v.titel || '';
  return { titel: 'Zutaten', html: `<div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button></div>
    <p class="meta"><strong>${esc(titel)}</strong> · ${esc(tagText(v.tag, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    <div class="card">
      <p class="hinweis">Für dieses Gericht sind noch keine Zutaten hinterlegt. Was brauchst du dafür? Eine Zutat pro Zeile, mit Menge, z. B. „250 g Mehl“. Danach geht es zum Einkauf, und die Zutaten kommen auf die Liste.</p>
      <div class="zeile">
        <label>Portionen<input id="pz-port" value="${esc(r ? r.portionen : '')}" placeholder="z. B. 4 Portionen"></label>
        <label>Zeit<input id="pz-zeit" value="${esc(r ? r.zeit : '')}" placeholder="z. B. 25 Min."></label>
      </div>
      <label>Zutaten<textarea id="pz-zut" rows="8" placeholder="250 g Mehl&#10;2 Eier&#10;1 Prise Salz">${esc(r ? r.zutaten : '')}</textarea></label>
      <div class="knopfreihe">
        <button class="primary" data-act="plan-zutaten-speichern" data-tag="${v.tag}">Speichern und zum Einkauf</button>
        <button class="ghost" data-act="plan-zutaten-nur" data-tag="${v.tag}">Nur einplanen</button>
      </div>
    </div>` };
}

/* Zutaten aller geplanten Rezepte ab heute, zusammengezählt */
function wochenZutaten(start) {
  const heute = heuteYmd(), zeilen = [];
  for (let i = 0; i < 7; i++) {
    const t = ymdPlus(start, i); if (t < heute) continue;
    for (const x of planTag(t)) {
      const r = x.rid && rezept(x.rid); if (!r) continue;
      const f = x.portionen ? x.portionen / (portionenZahl(r.portionen) || 1) : 1;
      String(r.zutaten || '').split('\n').forEach(z => zeilen.push({ zeile: z, faktor: f, fuer: r.titel }));
    }
  }
  return zutatenSumme(zeilen).map(z => ({ ...z, da: S.vorrat.some(v => passtZu(v, z.name)), grund: /^(salz|pfeffer|wasser|salz und pfeffer|eiswürfel)$/i.test(z.name) }));
}
function planEinkaufAnsicht(v) {
  const l = wochenZutaten(v.tag), kauf = l.filter(z => !z.da && !z.grund), rest = l.filter(z => z.da || z.grund);
  const listen = S.einkauf.filter(x => !ekIstUrlaub(x));
  const zeile = (z, an) => `<li><label class="wzutat"><input type="checkbox" data-wz="${esc(z.name)}"${an ? ' checked' : ''}><span><b>${esc(z.text)}</b><small>${z.da ? 'ist zu Hause · ' : ''}${esc(z.fuer.join(', '))}</small></span></label></li>`;
  return { titel: 'Einkauf füllen', html: `<div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button></div>
    ${l.length ? `${kauf.length ? `<h3 class="abschnitt">Kaufen</h3><ul class="liste">${kauf.map(z => zeile(z, true)).join('')}</ul>` : '<p class="hinweis">Alles ist schon zu Hause.</p>'}
    ${rest.length ? `<h3 class="abschnitt">Wohl schon da</h3><ul class="liste">${rest.map(z => zeile(z, false)).join('')}</ul>` : ''}
    <label class="label" for="wz-liste">Auf welche Liste?</label><select id="wz-liste">${listen.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}<option value="">Neue Liste „Wocheneinkauf“</option></select>
    <button class="primary" data-act="plan-uebernehmen" data-tag="${v.tag}">Auf die Liste setzen</button>
    <p class="hinweis">Rezepte, die schon über ihren Rezept-Knopf auf der Liste stehen, werden nicht doppelt gezählt. Ändert sich der Plan, füll die Liste einfach noch mal. Offene Einträge aus dieser Woche werden dann ersetzt, Abgehaktes und Selbstgeschriebenes bleibt.</p>` : '<p class="hinweis">In den geplanten Rezepten stehen noch keine Zutaten.</p>'}` };
}

/* Zutaten eines Rezepts mit der gewählten Portionszahl auf eine Einkaufsliste */
function rezeptEinkaufAnsicht(v) {
  const r = v.rid && rezept(v.rid);
  if (!r) return { titel: 'Einkauf', html: '<p class="hinweis">Rezept nicht gefunden.</p>' };
  const basis = portionenZahl(r.portionen), wahl = portionWahl(r.id, basis), schritt = basis ? 1 : 0.5;
  const z = zutatenSumme(String(r.zutaten || '').split('\n').map(zeile => ({ zeile, faktor: wahl / (basis || 1), fuer: r.titel })));
  const listen = S.einkauf.filter(x => !ekIstUrlaub(x));
  const wort = basis ? (portionenWort(r.portionen) || (wahl === 1 ? 'Portion' : 'Portionen')) : 'fache Menge';
  return { titel: 'Einkauf', html: `<div class="topbar"><button class="zur" data-act="zurueck">‹ Zurück</button></div>
    <h2 class="rkopf">${esc(r.titel)}</h2>
    <div class="portion"><button data-act="rezept-einkauf-port" data-id="${r.id}" data-um="-1" aria-label="Weniger"${wahl <= schritt ? ' disabled' : ''}>−</button>
      <output aria-live="polite"><b>${zahlText(wahl, '')}</b> ${esc(wort)}</output><button data-act="rezept-einkauf-port" data-id="${r.id}" data-um="1" aria-label="Mehr">+</button></div>
    ${z.length ? `<h3 class="abschnitt">Diese Zutaten kommen auf die Liste</h3><ul class="liste">${z.map(x => `<li><div class="wzutat"><span><b>${esc(x.text)}</b></span></div></li>`).join('')}</ul>
    <label class="label" for="rk-liste">Auf welche Liste?</label><select id="rk-liste">${listen.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}<option value="">Neue Liste „Einkauf“</option></select>
    <button class="primary" data-act="rezept-einkauf-setzen" data-id="${r.id}">Auf die Liste setzen</button>` : '<p class="hinweis">In diesem Rezept stehen noch keine Zutaten.</p>'}` };
}

/* Jede Zutat auf der Liste kennt ihre Herkunft: zeilen = [{zeile, faktor, fuer, woche, rid}].
   woche = Wochen-Tag (Wochenplan) oder null (aus einem Rezept). Alte Einträge ohne zeilen zählen mit ihrem Text. */
function ekZeilen(p) { if (p.zeilen) return p.zeilen; if (!p.text) return []; return [{ zeile: p.text, faktor: 1, fuer: p.fuer || '', woche: p.woche || null, rid: null }]; }
function ekNeuRechnen(p, zeilen) {
  const s = zutatenSumme(zeilen.map(z => ({ zeile: z.zeile, faktor: z.faktor, fuer: z.fuer })))[0];
  Object.assign(p, { text: s ? s.text : p.text, name: s ? s.name : p.name, fuer: [...new Set(zeilen.map(z => z.fuer).filter(Boolean))].join(', '), zeilen, woche: null });
}
/* Zeilen auf die Liste: gleiche offene Zutat wird zusammengerechnet, nicht doppelt angefügt */
function ekEintragen(l, eintraege) {
  const gruppen = new Map();
  for (const e of eintraege) { const n = zutatName(String(e.zeile).trim()); if (!n || /:\s*$/.test(String(e.zeile).trim())) continue; const k = n.toLowerCase(); gruppen.set(k, [...(gruppen.get(k) || []), e]); }
  for (const [k, es] of gruppen) {
    let ziel = l.punkte.find(p => !p.an && String(p.name || p.text).toLowerCase() === k);
    if (!ziel) { ziel = { id: uid(), an: false }; l.punkte.push(ziel); }
    const zeilen = [...ekZeilen(ziel), ...es.map(e => ({ zeile: e.zeile, faktor: e.faktor, fuer: e.fuer, woche: e.woche || null, rid: e.rid || null }))];
    ekNeuRechnen(ziel, zeilen);
  }
  speichern();
}
/* Alle offenen Zeilen eines Wochen-Tags aus der Liste nehmen (abgehakte bleiben). */
function ekWocheWeg(l, tag) {
  for (const p of [...l.punkte]) {
    if (p.an) continue;
    const alle = ekZeilen(p), rest = alle.filter(z => z.woche !== tag);
    if (rest.length === alle.length) continue;
    if (!rest.length) l.punkte = l.punkte.filter(x => x !== p); else ekNeuRechnen(p, rest);
  }
}
/* Alle Zutaten der geplanten Rezepte ab heute als Zeilen, mit Rezept-Kennung */
function wochenEintraege(start) {
  const heute = heuteYmd(), out = [];
  for (let i = 0; i < 7; i++) {
    const t = ymdPlus(start, i); if (t < heute) continue;
    for (const x of planTag(t)) {
      const r = x.rid && rezept(x.rid); if (!r) continue;
      const f = x.portionen ? x.portionen / (portionenZahl(r.portionen) || 1) : 1;
      String(r.zutaten || '').split('\n').forEach(zeile => out.push({ zeile, faktor: f, fuer: r.titel, woche: start, rid: r.id }));
    }
  }
  return out;
}

document.addEventListener('click', e => {
  const k = e.target.closest('[data-act^="rezept-einkauf"]');
  if (k) {
    const id = k.dataset.id;
    if (k.dataset.act === 'rezept-einkauf') { gehe({ name: 'rezept-einkauf', rid: id }); return; }
    const r = rezept(id); if (!r) return;
    if (k.dataset.act === 'rezept-einkauf-port') {
      const basis = portionenZahl(r.portionen), schritt = basis ? 1 : 0.5, alt = portionWahl(id, basis), um = Number(k.dataset.um);
      portion[id] = Math.min(99, Math.max(schritt, um > 0 ? Math.floor(alt / schritt + 1e-9) * schritt + schritt : Math.ceil(alt / schritt - 1e-9) * schritt - schritt));
      render(); return;
    }
    if (k.dataset.act === 'rezept-einkauf-setzen') {
      const basis = portionenZahl(r.portionen), wahl = portionWahl(id, basis);
      let l = ekListe(document.getElementById('rk-liste').value);
      if (l && l.punkte.some(p => !p.an && ekZeilen(p).some(z => z.rid === r.id))) { toast('„' + r.titel + '“ steht schon auf der Liste.'); return; }
      const eintraege = String(r.zutaten || '').split('\n').map(zeile => ({ zeile, faktor: wahl / (basis || 1), fuer: r.titel, woche: null, rid: r.id }));
      const z = zutatenSumme(eintraege);
      if (!l) { l = { id: uid(), name: 'Einkauf', typ: 'einkauf', punkte: [] }; S.einkauf.unshift(l); }
      ekEintragen(l, eintraege);
      tab = 'einkauf'; view = null; stapel = []; richtung = 'tab'; window.scrollTo(0, 0); render();
      toast('✓ ' + multi(z.length, 'Zutat', 'Zutaten') + ' auf „' + l.name + '“');
      return;
    }
  }
  const t = e.target.closest('[data-act^="plan-"]'); if (!t) return;
  const { tag, id } = t.dataset;
  switch (t.dataset.act) {
    case 'plan-woche': wochenStart = ymdPlus(wochenStart || montag(heuteYmd()), Number(t.dataset.um)); if (wochenStart === montag(heuteYmd())) wochenStart = null; render(); break;
    case 'plan-neu': planSuche = ''; gehe({ name: 'plan-neu', tag }); break;
    case 'plan-aus-rezept': gehe({ name: 'plan-neu', rid: id }); break;
    case 'plan-mahl': planMahl = t.dataset.wert; render(); break;
    case 'plan-rezept': if (t.dataset.port) portion[id] = Number(t.dataset.port); gehe({ name: 'rezept', id }); break;
    case 'plan-setzen': {
      const ohne = rezept(id);
      if (ohne && !String(ohne.zutaten || '').trim()) { gehe({ name: 'plan-zutaten', tag, rid: id }); break; }
      planDazu(tag, { rid: id, mahl: planMahl, portionen: view && view.rid ? portion[id] : 0 });
      toast('✓ Eingeplant für ' + tagText(tag, { weekday: 'long' })); zurueck(); break;
    }
    case 'plan-frei': {
      const text = document.getElementById('plan-frei').value.trim();
      if (!text) { toast('Bitte erst etwas eintragen.'); break; }
      planDazu(tag, { text, mahl: planMahl }); toast('✓ Eingeplant'); zurueck(); break;
    }
    case 'plan-weg': {
      const l = S.woche[tag] || [], x = l.find(y => y.id === id); if (!x) break;
      S.woche[tag] = l.filter(y => y !== x); if (!S.woche[tag].length) delete S.woche[tag];
      speichern(); render();
      toast('Aus dem Plan genommen', 'Rückgängig', () => { (S.woche[tag] = S.woche[tag] || []).push(x); speichern(); render(); }); break;
    }
    case 'plan-einkauf': gehe({ name: 'plan-einkauf', tag }); break;
    case 'plan-samm': {
      const r = samUebernehmen(Number(t.dataset.idx)); if (!r) break;
      planDazu(tag, { rid: r.id, mahl: planMahl });
      toast('✓ Eingeplant für ' + tagText(tag, { weekday: 'long' })); zurueck(); break;
    }
    case 'plan-neu-zutaten': gehe({ name: 'plan-zutaten', tag, titel: t.dataset.titel || '' }); break;
    case 'plan-zutaten-speichern':
    case 'plan-zutaten-nur': {
      const v = view; if (!v || v.name !== 'plan-zutaten') break;
      const zut = document.getElementById('pz-zut').value.split('\n').map(s => s.trim()).filter(Boolean).join('\n');
      const port = document.getElementById('pz-port').value.trim(), zeit = document.getElementById('pz-zeit').value.trim();
      if (t.dataset.act === 'plan-zutaten-speichern' && !zut) { toast('Bitte mindestens eine Zutat eintragen, oder „Nur einplanen“ nehmen.'); break; }
      let r = v.rid && rezept(v.rid);
      if (!r) { r = { id: uid(), titel: v.titel || 'Ohne Namen', zeit: '', portionen: '', zutaten: '', schritte: '', geraete: [], mahl: [], notizen: [], fotos: [], angelegt: jetzt(), von: autorName() }; S.rezepte.push(r); }
      Object.assign(r, { portionen: port, zeit, zutaten: zut || r.zutaten });
      speichern();
      planDazu(v.tag, { rid: r.id, mahl: planMahl });
      if (zut) { view = null; stapel = []; gehe({ name: 'plan-einkauf', tag: montag(v.tag) }); toast('✓ Eingeplant. Die Zutaten sind auf dem Einkauf.'); }
      else { toast('✓ Eingeplant'); zurueck(); }
      break;
    }
    case 'plan-uebernehmen': {
      const an = new Set([...document.querySelectorAll('[data-wz]')].filter(c => c.checked).map(c => c.dataset.wz));
      let l = ekListe(document.getElementById('wz-liste').value);
      if (!l) { l = { id: uid(), name: 'Wocheneinkauf', typ: 'einkauf', punkte: [] }; S.einkauf.unshift(l); }
      ekWocheWeg(l, tag);
      const gekauft = new Set(l.punkte.filter(p => p.an && ekZeilen(p).some(z => z.woche === tag)).map(p => String(p.name || p.text).toLowerCase()));
      const schonDa = new Set(l.punkte.filter(p => !p.an).flatMap(p => ekZeilen(p)).filter(z => !z.woche).map(z => z.rid).filter(Boolean));
      const anL = new Set([...an].map(x => x.toLowerCase()));
      const eintraege = wochenEintraege(tag).filter(e => !schonDa.has(e.rid) && anL.has(zutatName(String(e.zeile).trim()).toLowerCase()) && !gekauft.has(zutatName(String(e.zeile).trim()).toLowerCase()));
      const namen = new Set(eintraege.map(e => zutatName(String(e.zeile).trim()).toLowerCase()));
      ekEintragen(l, eintraege);
      tab = 'einkauf'; view = null; stapel = []; richtung = 'tab'; window.scrollTo(0, 0); render(); toast('✓ ' + multi(namen.size, 'Zutat', 'Zutaten') + ' auf „' + l.name + '“'); break;
    }
  }
});
document.addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-plan-suche]')) { planSuche = e.target.value; document.getElementById('plan-liste').innerHTML = planListe(view.tag); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'plan-frei' && !e.isComposing) { e.preventDefault(); document.querySelector('[data-act="plan-frei"]').click(); } });
