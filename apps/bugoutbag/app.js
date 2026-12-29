/* Bug-Out-Bag: Notfallrucksack und Notvorrat. Daten nur auf diesem Gerät (localStorage).
   Übersicht: nur ansehen. Produkte: eintragen, ändern, Chargen mit Menge und Ablaufdatum. */
(() => {
  'use strict';
  const KEY = 'bugoutbag.v3';
  const ALT_KEYS = ['bugoutbag.v2', 'bugoutbag.v1'];
  const WARN_TAGE = 60;
  const PRIO = { 1: 'sehr wichtig', 2: 'wichtig', 3: 'optional' };

  // Neun Gruppen (Reiter). Grundlage: BBK-Empfehlungen (10 Tage Vorrat, 2 Liter Wasser pro Person und Tag).
  const GRUPPEN = [
    { id: 'wasser', name: 'Wasser', tip: 'Etwa 2 Liter pro Person und Tag, Vorrat für 10 Tage.' },
    { id: 'essen', name: 'Essen', tip: 'Haltbare Lebensmittel für 10 Tage, ohne Kühlung essbar. Konserven mit Ablaufdatum eintragen.' },
    { id: 'licht', name: 'Licht & Strom', tip: 'Ohne Strom muss Licht, Radio und Handy laufen.' },
    { id: 'werkzeug', name: 'Werkzeug & Kommunikation', tip: 'Dinge, die man im Notfall schnell braucht, und Wege, wenn das Netz ausfällt.' },
    { id: 'medizin', name: 'Medizin & Erste Hilfe', tip: 'Persönliche Medikamente mit Ablaufdatum. Verbandskasten beachten.' },
    { id: 'hygiene', name: 'Hygiene', tip: 'Was man im Alltag ohne Nachschub braucht.' },
    { id: 'waerme', name: 'Wärme & Schutz', tip: 'Schutz vor Kälte, Nässe und Wind.' },
    { id: 'dokumente', name: 'Dokumente & Geld', tip: 'Kopien in einer wasserdichten Mappe. Bargeld in kleinen Scheinen.' },
    { id: 'kleidung', name: 'Kleidung', tip: 'Robust, warm, wechselbar.' },
  ];

  // Vorschläge: [Gruppe, Name, Wichtigkeit (1–3), Zielmenge]
  const VORSCHLAEGE = [
    ['wasser', 'Trinkwasser in Flaschen (Liter)', 1, 20], ['wasser', 'Wasserfilter / Entkeimungstabletten', 2, 1],
    ['essen', 'Konserven', 1, 20], ['essen', 'Trockenfutter / Reis / Nudeln (kg)', 1, 5], ['essen', 'Müsliriegel / Knäckebrot (Packung)', 2, 4],
    ['essen', 'Nüsse (Packung)', 3, 2], ['essen', 'Babynahrung / Tiernahrung (falls nötig)', 2, 1],
    ['licht', 'Kurbelradio (mit Notfallwarnung)', 1, 1], ['licht', 'Taschenlampe', 1, 2], ['licht', 'Stirnlampe', 3, 1],
    ['licht', 'Ersatzbatterien (Set)', 1, 2], ['licht', 'Powerbank', 1, 2], ['licht', 'Kerzen', 2, 4],
    ['licht', 'Feuerzeug / Streichhölzer', 2, 2], ['licht', 'Ladekabel für alle Geräte', 2, 3], ['licht', 'Ersatz-Ladegerät fürs Auto', 3, 1],
    ['werkzeug', 'Funkgerät (mit Akku)', 2, 1], ['werkzeug', 'Telefonnummern auf Papier', 1, 1], ['werkzeug', 'Multitool', 2, 1],
    ['werkzeug', 'Klebeband', 3, 1], ['werkzeug', 'Feuerlöscher (klein)', 2, 1],
    ['medizin', 'Dauermedikation (Reserve 10 Tage)', 1, 10], ['medizin', 'Schmerzmittel', 1, 1], ['medizin', 'Brille / Hörgerät-Batterien', 3, 1],
    ['medizin', 'Verbandskasten', 1, 1], ['medizin', 'Pflaster und Wundauflagen', 1, 1], ['medizin', 'Desinfektionsmittel', 2, 1], ['medizin', 'Wärmefolie', 3, 1],
    ['hygiene', 'Seife und Desinfektionstücher', 2, 1], ['hygiene', 'Zahnbürste und Zahnpasta', 2, 1],
    ['hygiene', 'Toilettenpapier (Rolle)', 2, 8], ['hygiene', 'Müllbeutel', 2, 10],
    ['waerme', 'Rettungsdecke', 1, 2], ['waerme', 'Wolldecke / Schlafsack', 2, 1], ['waerme', 'Regenponcho', 2, 1], ['waerme', 'Atemschutzmasken', 2, 5],
    ['dokumente', 'Ausweis-Kopien', 1, 1], ['dokumente', 'Versicherungs- und Impfnachweise', 1, 1],
    ['dokumente', 'Bargeld (kleine Scheine, Euro)', 1, 200], ['dokumente', 'Haustürschlüssel (Ersatz)', 2, 1],
    ['kleidung', 'Wechselwäsche (Set)', 2, 1], ['kleidung', 'Feste Schuhe (Paar)', 2, 1], ['kleidung', 'Regenjacke', 2, 1], ['kleidung', 'Mütze und Handschuhe', 3, 1],
  ];

  // BBK-Empfehlung für 1 Person und 10 Tage: [Kennung, Gruppe, Name, Menge, Einheit, Beispiele]
  const BBK = [
    ['getraenke', 'wasser', 'Trinkwasser in Flaschen (Liter)', 20, 'Liter', 'Wasser, Saft, Tee'],
    ['getreide', 'essen', 'Brot, Reis, Nudeln, Kartoffeln (kg)', 3.5, 'kg', 'Knäckebrot, Reis, Haferflocken'],
    ['gemuese', 'essen', 'Gemüse und Hülsenfrüchte (kg)', 4, 'kg', 'Dosen und Gläser: Bohnen, Mais, Erbsen'],
    ['obst', 'essen', 'Obst und Nüsse (kg)', 2.5, 'kg', 'Dosenobst, Trockenobst, Nüsse'],
    ['milch', 'essen', 'Milchprodukte (kg)', 2.6, 'kg', 'H-Milch, Hartkäse, Milchpulver'],
    ['fleisch', 'essen', 'Fisch, Fleisch, Ei (kg)', 1.5, 'kg', 'Thunfisch, Dosenwurst, Volleipulver'],
    ['fett', 'essen', 'Öl und Fett (kg)', 0.36, 'kg', 'Öl, Margarine, Streichfett'],
  ];

  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  let ansicht = 'uebersicht';      // 'uebersicht' oder 'produkte'
  let aktiveGruppe = GRUPPEN[0].id;

  // ---------- Daten ----------
  const gruppeVon = (kat) => {
    const m = { kommunikation: 'werkzeug', 'erste-hilfe': 'medizin' }[kat] || kat;
    return GRUPPEN.some((g) => g.id === m) ? m : 'werkzeug';
  };
  const charge = (menge, verfall) => ((Number(menge) > 0 || verfall) ? [{ id: 'c0', menge: Number(menge) || 0, verfall: verfall || '' }] : []);

  const grenze = (n, min, max, sonst) => Math.min(max, Math.max(min, parseInt(n, 10) || sonst));
  function planVon(p) { return { personen: grenze(p && p.personen, 1, 20, 1), tage: grenze(p && p.tage, 1, 60, 10) }; }
  const runden = (n) => Math.round(n * 10) / 10;
  const zahl = (n) => runden(n).toLocaleString('de-DE');

  // Jede Charge hat eine Kennung (alte: nach Platz). Warum: Ändern zwei Geräte dieselbe Charge, stand sie nach dem Abgleich sonst doppelt da
  // Einträge aus alten Ständen oder Sicherungen geradeziehen, damit Sortieren und Anzeige nicht abbrechen
  function heil(items) {
    return items.filter((i) => i && typeof i === 'object').map((i) => ({
      ...i, id: String(i.id || neueId()).replace(/[^\w-]/g, ''), name: String(i.name || 'Ohne Namen'), gruppe: gruppeVon(i.gruppe), soll: Math.max(0, Number(i.soll) || 0),
      chargen: (Array.isArray(i.chargen) ? i.chargen : []).filter((c) => c && typeof c === 'object').map((c, n) => ({ id: String(c.id || 'c' + n), menge: Math.max(0, Number(c.menge) || 0), verfall: /^\d{4}-\d{2}-\d{2}$/.test(c.verfall) ? c.verfall : '' })),
    }));
  }
  function laden() {
    try {
      const neu = JSON.parse(localStorage.getItem(KEY));
      if (neu && Array.isArray(neu.items)) return { plan: planVon(neu.plan), items: heil(neu.items) };
    } catch (e) { /* weiter mit Altbestand */ }
    // Altbestand aus Version 2 oder 1 übernehmen: ein Eintrag mit Ist und Ablauf wird eine Charge
    for (const key of ALT_KEYS) {
      try {
        const alt = JSON.parse(localStorage.getItem(key));
        if (alt && Array.isArray(alt.items)) {
          return { plan: planVon(), items: alt.items.map((a) => ({
            id: a.id, gruppe: gruppeVon(a.kat), name: a.name, prio: a.prio || 2,
            soll: a.soll ?? 1, ort: a.ort || '', notiz: a.notiz || '', chargen: charge(a.ist || 0, a.verfall || ''),
          })) };
        }
      } catch (e) { /* nächsten Schlüssel probieren */ }
    }
    return { plan: planVon(), items: [] };
  }
  let daten = laden();
  function speichern() { localStorage.setItem(KEY, JSON.stringify(daten)); }
  const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- Datum und Status ----------
  const heute = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const isoVon = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const datumVon = (iso) => { const [y, m, t] = iso.split('-').map(Number); return new Date(y, m - 1, t); };
  const tageBis = (iso) => Math.round((datumVon(iso) - heute()) / 86400000);
  const datumText = (iso) => datumVon(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const menge = (i) => runden(i.chargen.reduce((s, c) => s + (Number(c.menge) || 0), 0));
  const fehlt = (i) => i.soll > 0 && menge(i) < i.soll;

  // Abgelaufenes zählt weiter als vorhanden (Julius, 22.12.), wird aber überall mit ⚠ und Wort markiert
  const istAlt = (c) => !!c.verfall && tageBis(c.verfall) < 0;
  const altMenge = (i) => runden(i.chargen.filter(istAlt).reduce((s, c) => s + (Number(c.menge) || 0), 0));
  const altText = (i, einheit = '') => (altMenge(i) ? `⚠ ${altMenge(i) < menge(i) ? `${zahl(altMenge(i))}${einheit} ` : ''}vorhanden, abgelaufen` : '');

  // Der früheste Ablauf zählt: abgelaufen, bald (WARN_TAGE) oder ok
  function status(i) {
    const mit = i.chargen.filter((c) => c.menge > 0 && c.verfall);
    if (!mit.length) return { key: 'none', text: '', tage: Infinity };
    const frueh = mit.slice().sort((a, b) => a.verfall.localeCompare(b.verfall))[0];
    const t = tageBis(frueh.verfall);
    const extra = mit.length > 1 ? ` · ${mit.length} Chargen` : '';
    if (t < 0) return { key: 'abgelaufen', text: `${altText(i)} seit ${datumText(frueh.verfall)}${extra}`, tage: t };
    if (t <= WARN_TAGE) return { key: 'bald', text: `läuft ab ${datumText(frueh.verfall)} (${t === 0 ? 'heute' : t === 1 ? 'morgen' : `in ${t} Tagen`})${extra}`, tage: t };
    return { key: 'ok', text: `haltbar bis ${datumText(frueh.verfall)}${extra}`, tage: t };
  }
  const sortiert = (liste) => liste.slice().sort((a, b) => (a.prio || 2) - (b.prio || 2) || a.name.localeCompare(b.name, 'de'));

  // ---------- Helfer ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function toast(text) {
    toastEl.textContent = text; toastEl.hidden = false;
    toastEl.classList.remove('an'); void toastEl.offsetWidth; toastEl.classList.add('an');
    clearTimeout(toast.t); toast.t = setTimeout(() => { toastEl.classList.remove('an'); setTimeout(() => { toastEl.hidden = true; }, 200); }, 2200);
  }
  // Bereitschaft: wie viel vom Soll ist da (jedes Produkt zählt höchstens voll)
  function bereitschaft() {
    const mitSoll = daten.items.filter((i) => i.soll > 0);
    if (!mitSoll.length) return null;
    const summe = mitSoll.reduce((s, i) => s + Math.min(1, menge(i) / i.soll), 0);
    return Math.round((summe / mitSoll.length) * 100);
  }
  let letzteBereitschaft = null;
  const prioTag = (i) => `<span class="prio p${i.prio || 2}">${PRIO[i.prio || 2]}</span>`;
  const gruppeName = (id) => (GRUPPEN.find((g) => g.id === id) || { name: 'Sonstiges' }).name;

  // ---------- Ansichten ----------
  function gruppenReiter(modus) {
    return `<nav class="reiter" aria-label="Gruppen">` + GRUPPEN.map((g) => {
      const offen = daten.items.filter((i) => i.gruppe === g.id && fehlt(i)).length;
      return `<button type="button" data-grp="${g.id}" class="${g.id === aktiveGruppe ? 'aktiv' : ''}" aria-pressed="${g.id === aktiveGruppe}">${esc(g.name)}${offen && modus === 'uebersicht' ? ` <span class="badge">${offen}</span>` : ''}</button>`;
    }).join('') + `</nav>`;
  }

  // Übersicht: nur ansehen, keine Eingaben
  function zeileUebersicht(i) {
    const s = status(i);
    const m = menge(i);
    const mangel = fehlt(i);
    const detail = i.chargen.filter((c) => c.menge > 0).length > 1
      ? `<div class="chargenliste">${i.chargen.filter((c) => c.menge > 0).sort((a, b) => (a.verfall || 'z').localeCompare(b.verfall || 'z')).map((c) => (istAlt(c) ? `<span class="alt">⚠ ${zahl(c.menge)} × ${datumText(c.verfall)} abgelaufen</span>` : `${zahl(c.menge)} × ${c.verfall ? datumText(c.verfall) : 'ohne Datum'}`)).join(' · ')}</div>` : '';
    return `<li class="eintrag ${s.key}" data-edit="${i.id}">
      <div class="kopf"><div class="name">${esc(i.name)}</div><div class="ist ${mangel ? 'mangel' : ''}"><strong>${zahl(m)}</strong><span class="muted"> / ${zahl(i.soll)}</span></div></div>
      <div class="meta">${prioTag(i)}${i.ort ? ` <span class="muted">· ${esc(i.ort)}</span>` : ''}</div>
      ${s.text ? `<div class="status ${s.key}">${esc(s.text)}</div>` : ''}${detail}
    </li>`;
  }

  // Stichprobe: drei vorhandene Dinge ziehen, die man kurz in die Hand nimmt
  let stichprobe = [];
  function stichprobeZiehen() {
    const da = daten.items.filter((i) => menge(i) > 0).sort(() => Math.random() - 0.5);
    stichprobe = da.slice(0, 3).map((i) => i.id);
    render();
    if (!da.length) toast('Noch nichts im Rucksack');
  }

  const HAKEN_BILD = '<svg class="gross-haken" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M15 24.5l6.5 6.5L33.5 18" pathLength="1"/></svg>';
  function uebersichtHtml() {
    const alle = daten.items;
    const kritisch = alle.map((i) => ({ i, s: status(i) }))
      .filter((x) => x.s.key === 'abgelaufen' || x.s.key === 'bald')
      .sort((a, b) => a.s.tage - b.s.tage);
    const offen = alle.filter(fehlt);
    const sehr = offen.filter((i) => i.prio === 1).length;
    const gruppe = GRUPPEN.find((g) => g.id === aktiveGruppe);
    const nAlt = kritisch.filter((x) => x.s.key === 'abgelaufen').length;
    const liste = sortiert(alle.filter((i) => i.gruppe === aktiveGruppe));

    let h = `<header class="top"><h1>Bug-Out-Bag</h1><p>Was ist da, was fehlt, was läuft ab.</p></header>`;
    // Zuerst die Hauptfrage: Sind wir bereit? Dann, was dafür noch fehlt.
    const b = bereitschaft(), bereit = b === 100 && !nAlt && !offen.length;
    if (b != null) h += `<section class="bereit${bereit ? ' fertig' : ''}" aria-label="Vorrat zu ${b} Prozent vollständig">
        <div class="bereit-kopf">${bereit ? HAKEN_BILD : ''}<div><strong>${bereit ? 'Alles bereit' : `${b} % bereit`}</strong>
        <span>${bereit ? 'Es fehlt nichts, und nichts ist abgelaufen.' : offen.length ? `Es ${offen.length === 1 ? 'fehlt noch 1 Produkt' : `fehlen noch ${offen.length} Produkte`}${sehr ? `, <b class="rot">${sehr === offen.length ? (sehr === 1 ? 'sehr wichtig' : 'alle sehr wichtig') : `${sehr} davon sehr wichtig`}</b>` : ''}` : 'Die Menge stimmt.'}</span></div></div>
        <div class="bereit-balken${b === 100 ? ' voll' : ''}"><i data-ziel="${b}" style="width:${letzteBereitschaft ?? b}%"></i></div>
        ${nAlt ? `<p class="alt">⚠ Mitgezählt, aber abgelaufen: ${nAlt === 1 ? '1 Produkt' : `${nAlt} Produkte`}</p>` : ''}
      </section>`;
    if (alle.length) h += `<section class="ueberblick">
        <div><strong>${alle.length}</strong><span>${alle.length === 1 ? 'Produkt' : 'Produkte'}</span></div>
        <div class="${sehr ? 'rot' : ''}"><strong>${offen.length}</strong><span>${offen.length === 1 ? 'fehlt' : 'fehlen'}</span></div>
        <div class="${nAlt ? 'rot' : kritisch.length ? 'warn' : ''}"><strong>${kritisch.length}</strong><span>prüfen</span></div>
      </section>`;
    if (!alle.length) h += `<div class="leer-gross"><div class="leer-bild" aria-hidden="true">🎒</div><strong>Dein Rucksack ist noch leer</strong><span>Unter „Produkte“ trägst du ein, was du hast. Mit „Vorschläge übernehmen“ bekommst du eine fertige Liste nach BBK.</span><button class="btn primary" data-view="produkte">Zu den Produkten</button></div>`;
    if (!alle.length) return h;
    const wasser = daten.items.find((i) => i.gruppe === 'wasser' && /\(liter\)/i.test(i.name));
    if (wasser) {
      const tage = Math.floor(menge(wasser) / (2 * daten.plan.personen));
      const alt = runden(wasser.chargen.filter((c) => c.verfall && tageBis(c.verfall) < 0).reduce((s, c) => s + c.menge, 0));
      h += `<button type="button" class="reicht" data-view="rechner"><span>💧</span><span><strong>Dein Wasser reicht ${tage === 1 ? '1 Tag' : `${tage} Tage`}</strong><small>für ${daten.plan.personen === 1 ? '1 Person' : `${daten.plan.personen} Personen`}, Ziel ${daten.plan.tage} Tage${alt ? `<span class="alt"> · ⚠ davon ${zahl(alt)} Liter vorhanden, abgelaufen</span>` : ''}</small></span><em>Rechner ›</em></button>`;
    }
    if (kritisch.length) h += `<h2>Jetzt prüfen</h2><ul class="liste">${kritisch.map(({ i }) => zeileUebersicht(i)).join('')}</ul>`;
    if (kalenderListe().length) h += `<div class="knoepfe"><button class="btn" data-act="kalender">🔔 Vor dem Ablaufen erinnern</button></div>
      <p class="tip">Legt jedes Ablaufdatum in deinen Kalender, mit Hinweis 30 und 7 Tage vorher. Nach Änderungen einfach noch mal tippen.</p>`;
    if (offen.length) {
      h += `<h2>Einkaufsliste (${offen.length})</h2>
        <ul class="liste">${sortiert(offen).map((i) => `<li class="eintrag" data-edit="${i.id}"><div class="kopf"><div class="name">${esc(i.name)}</div><div class="ist mangel"><strong>+${zahl(i.soll - menge(i))}</strong></div></div>${i.ort ? `<div class="meta"><span class="muted">${esc(i.ort)}</span></div>` : ''}${altMenge(i) ? `<div class="status abgelaufen">${altText(i)}</div>` : ''}</li>`).join('')}</ul>
        <div class="knoepfe"><button class="btn" data-act="einkauf">Einkaufsliste teilen</button></div>`;
    }
    const zieh = stichprobe.map((id) => daten.items.find((i) => i.id === id)).filter(Boolean);
    h += `<div class="knoepfe"><button class="btn" data-act="stichprobe">🎲 3 Dinge kurz prüfen</button></div>`;
    if (zieh.length) h += `<p class="tip">Funktioniert es noch, ist es voll, liegt es am Platz?</p><ul class="liste">${zieh.map(zeileUebersicht).join('')}</ul>`;
    // Bei Alarm mitnehmen: feste Liste zum Abhaken, nur auf diesem Gerät
    const alarm = alarmStand(), gepackt = ALARM.filter(([id]) => alarm[id]).length;
    h += `<h2>Bei Alarm mitnehmen</h2><div class="gepackt${gepackt === ALARM.length ? ' voll' : ''}"><div class="bereit-balken"><i style="width:${gepackt / ALARM.length * 100}%"></i></div>
      <p>${gepackt === ALARM.length ? `${HAKEN_BILD}<b>Alles gepackt. Ihr könnt los.</b>` : `<b>${gepackt} von ${ALARM.length}</b> gepackt`}</p></div><ul class="liste">${ALARM.map(([id, t]) => `<li class="eintrag${alarm[id] ? ' eingepackt' : ''}"><button type="button" class="haken" data-alarm="${id}" aria-pressed="${!!alarm[id]}"><span aria-hidden="true">${alarm[id] ? '✓' : ''}</span><em>${esc(t)}</em></button></li>`).join('')}</ul>`;
    if (gepackt) h += `<div class="knoepfe"><button class="btn" data-act="alarm-neu">Haken zurücksetzen</button></div>`;
    // Notrufnummern in Deutschland, zum Antippen
    h += `<h2>Notrufnummern</h2><ul class="liste">${NOTRUF.map(([n, t]) => `<li class="eintrag"><a class="notruf" href="tel:${n.replace(/\s/g, '')}"><strong>${esc(n)}</strong> ${esc(t)}</a></li>`).join('')}</ul>`;
    h += gruppenReiter('uebersicht');
    h += `<p class="tip">${esc(gruppe.tip)}</p>`;
    h += liste.length
      ? `<ul class="liste">${liste.map(zeileUebersicht).join('')}</ul><p class="tip" style="margin-top:8px">Tipp: Eintrag antippen, um Menge oder Datum zu ändern.</p>`
      : `<p class="leer">In dieser Gruppe ist noch nichts. Neues trägst du unten unter „Produkte“ ein.</p>`;
    return h;
  }

  // Alle künftigen Ablaufdaten, je Produkt und Datum ein Termin
  function kalenderListe() {
    return daten.items.flatMap((i) => [...new Set(i.chargen.filter((c) => c.menge > 0 && c.verfall && tageBis(c.verfall) >= 0).map((c) => c.verfall))]
      .map((v) => ({ i, v, n: i.chargen.filter((c) => c.verfall === v).reduce((s, c) => s + c.menge, 0) })));
  }
  function inKalender() {
    window.kalenderTermine(kalenderListe().map(({ i, v, n }) => ({
      uid: `bob-${i.id}-${v}`, titel: `Läuft ab: ${i.name}`, start: datumVon(v), ganztags: true,
      alarme: [30, 7, 0].filter((t) => tageBis(v) > t || t === 0).map((t) => t * 1440 - 540), // jeweils 9 Uhr
      notiz: `${zahl(n)} × im Vorrat${i.ort ? `, Ort: ${i.ort}` : ''}. Aufbrauchen und ersetzen.`,
    })), 'Ablaufdaten Notvorrat');
  }

  // Vorrats-Rechner nach BBK: Personen mal Tage
  const bedarf = (m) => runden(m * daten.plan.personen * daten.plan.tage / 10);
  const bbkItem = ([k, gruppe, name]) => daten.items.find((i) => i.bbk === k) || daten.items.find((i) => i.gruppe === gruppe && i.name === name);
  function rechnerHtml() {
    const { personen, tage } = daten.plan;
    const regler = (k, name, wert) => `<div class="regler"><span>${name}</span><div class="zaehler"><button type="button" data-plan="${k}" data-um="-1" aria-label="Weniger ${name}">−</button><strong>${wert}</strong><button type="button" data-plan="${k}" data-um="1" aria-label="Mehr ${name}">+</button></div></div>`;
    return `<header class="top"><h1>Rechner</h1><p>So viel braucht ihr, wenn ihr eine Weile nicht einkaufen könnt.</p></header>
      <section class="regler-karte">${regler('personen', 'Personen', personen)}${regler('tage', 'Tage', tage)}
        <div class="reiter schnell">${[3, 7, 10, 14].map((n) => `<button type="button" data-tage="${n}" class="${n === tage ? 'aktiv' : ''}">${n} Tage</button>`).join('')}</div></section>
      <h2>Das braucht ihr</h2>
      <ul class="liste">${BBK.map((z) => {
        const it = bbkItem(z), b = bedarf(z[3]), da = it ? menge(it) : 0, p = Math.min(100, da / b * 100);
        return `<li class="eintrag"><div class="kopf"><div class="name">${esc(z[2].replace(/ \((Liter|kg)\)/, '').replace('Trinkwasser in Flaschen', 'Getränke'))}</div><div class="ist"><strong>${zahl(b)}</strong><span class="muted"> ${z[4]}</span></div></div>
          <div class="meta muted">${esc(z[5])}${it ? ` · da: ${zahl(da)} ${z[4]}` : ''}</div>${it && altMenge(it) ? `<div class="status abgelaufen">${altText(it, ` ${z[4]}`)}</div>` : ''}${it ? `<div class="bereit-balken klein${p >= 100 ? ' voll' : ''}"><i style="width:${p}%"></i></div>` : ''}</li>`;
      }).join('')}</ul>
      <div class="knoepfe"><button class="btn primary breit" data-act="ziele">Als Ziele in meine Liste übernehmen</button></div>
      <p class="tip">Grundlage sind die Empfehlungen des Bundesamts für Bevölkerungsschutz (BBK) für Erwachsene, etwa 2.200 kcal am Tag. Im Wasser ist ein halber Liter zum Kochen schon drin. Für Babys, Tiere und Medikamente bitte selbst planen.</p>`;
  }
  function zieleUebernehmen() {
    BBK.forEach((z) => {
      const soll = Math.ceil(bedarf(z[3]) * 10 - 1e-9) / 10, it = bbkItem(z);
      if (it) { it.soll = soll; it.bbk = z[0]; }
      else daten.items.push({ id: neueId(), bbk: z[0], gruppe: z[1], name: z[2], prio: 1, soll, ort: '', notiz: z[5], chargen: [] });
    });
    speichern(); aktiveGruppe = 'essen'; ansicht = 'uebersicht'; render(); toast('Ziele übernommen');
  }

  // Produkte: eintragen und ändern
  let suche = '';
  const produktZeile = (i) => `<li class="eintrag ${status(i).key}" data-id="${i.id}">
          <div class="kopf"><div class="name">${esc(i.name)}</div><div class="muted">${zahl(menge(i))} / ${zahl(i.soll)}</div></div>
          <div class="meta">${prioTag(i)}${suche ? ` <span class="muted">· ${esc(gruppeName(i.gruppe))}</span>` : ''}${i.ort ? ` <span class="muted">· ${esc(i.ort)}</span>` : ''}</div>
          ${status(i).text ? `<div class="status ${status(i).key}">${esc(status(i).text)}</div>` : ''}
        </li>`;
  // Ohne Suchwort die gewählte Gruppe, mit Suchwort alle Gruppen (auch nach Ort)
  function produktListe() {
    const q = suche.trim().toLowerCase();
    const liste = sortiert(daten.items.filter((i) => (q ? `${i.name} ${i.ort || ''}`.toLowerCase().includes(q) : i.gruppe === aktiveGruppe)));
    if (liste.length) return `<ul class="liste">${liste.map(produktZeile).join('')}</ul>`;
    return q ? `<p class="leer">Nichts gefunden für „${esc(suche.trim())}“.</p>`
      : `<div class="leer-gross"><div class="leer-bild" aria-hidden="true">📦</div><strong>Noch nichts in ${esc(gruppeName(aktiveGruppe))}</strong><span>Tipp auf „+ Produkt“ oder übernimm die Vorschläge.</span></div>`;
  }
  function produkteHtml() {
    let h = `<header class="top"><h1>Produkte</h1><p>Hier trägst du ein, was du hast und wie viel du davon brauchst.</p></header>
      <div class="knoepfe">
        <button class="btn primary" data-act="neu">+ Produkt</button>
        <button class="btn" data-act="vorschlag">Vorschläge übernehmen</button>
      </div>`;
    if (daten.items.length) h += `<input type="search" id="suche" class="suchfeld" placeholder="Alle Produkte durchsuchen" aria-label="Alle Produkte durchsuchen" value="${esc(suche)}">`;
    h += gruppenReiter('produkte');
    h += `<div id="produktliste">${produktListe()}</div>`;
    h += `<h2>Sichern</h2>
      <div class="knoepfe">
        <button class="btn" data-act="export">Liste sichern (Datei)</button>
        <label class="btn" for="import">Sicherung laden</label>
        <input type="file" id="import" accept="application/json" hidden>
      </div>
      <p class="tip">Sichere die Liste ab und zu als Datei, dann ist sie auch ohne Netz und Account da.</p>`;
    return h;
  }

  let letzteAnsicht = '';
  const ALARM = [
    ['ausweis', 'Ausweis und Kopien der Dokumente'], ['handy', 'Handy mit Ladekabel und Powerbank'],
    ['medizin', 'Medikamente für 3 Tage'], ['bargeld', 'Bargeld in kleinen Scheinen'],
    ['schluessel', 'Schlüssel'], ['wasser', 'Trinkflasche'], ['licht', 'Taschenlampe'],
    ['notiz', 'Zettel mit wichtigen Nummern und Adressen'],
  ];
  const alarmStand = () => { try { return JSON.parse(localStorage.getItem('bugoutbag.alarm')) || {}; } catch (e) { return {}; } };
  const NOTRUF = [['112', 'Feuer, Rettungsdienst, Notarzt'], ['110', 'Polizei'], ['116 117', 'Ärztlicher Bereitschaftsdienst'], ['0800 111 0 111', 'Telefonseelsorge']];
  function render() {
    const schluessel = ansicht + '|' + aktiveGruppe;
    const inhalt = ansicht === 'uebersicht' ? uebersichtHtml() : ansicht === 'rechner' ? rechnerHtml() : produkteHtml();
    app.innerHTML = inhalt;
    // Die untere Leiste bleibt stehen (wird nicht bei jedem Tippen neu aufgebaut)
    unten.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('aktiv', b.dataset.view === ansicht));
    // Gestaffeltes Einblenden nur beim Wechsel von Ansicht oder Gruppe
    app.classList.toggle('rein', schluessel !== letzteAnsicht);
    app.querySelectorAll('.liste > li').forEach((li, n) => li.style.setProperty('--i', Math.min(n, 12)));
    if (ansicht !== letzteAnsicht.split('|')[0]) window.scrollTo(0, 0);
    letzteAnsicht = schluessel;
    // Bereitschafts-Balken wächst vom letzten Stand
    const bar = app.querySelector('.bereit-balken i');
    if (bar) { requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = bar.dataset.ziel + '%'; })); letzteBereitschaft = Number(bar.dataset.ziel); }
    const aktiv = app.querySelector('.reiter button.aktiv');
    if (aktiv) { const nav = aktiv.parentElement; if (aktiv.offsetLeft + aktiv.offsetWidth > nav.clientWidth || aktiv.offsetLeft < nav.scrollLeft) nav.scrollLeft = aktiv.offsetLeft - 16; }
  }

  // ---------- Formular (Produkt und Chargen) ----------
  const chargenZeile = (c = { menge: '', verfall: '' }) => `<div class="charge" data-id="${esc(c.id || neueId())}">
      <input name="cm" type="number" min="0" step="any" inputmode="decimal" value="${esc(c.menge)}" aria-label="Menge">
      <input name="cv" type="date" value="${esc(c.verfall)}" aria-label="Ablaufdatum">
      <button type="button" class="weg" data-act="cdel" aria-label="Charge entfernen">×</button>${istAlt(c) && Number(c.menge) > 0 ? '<span class="alt">⚠ vorhanden, abgelaufen</span>' : ''}
    </div>`;

  function formular(item) {
    if (document.querySelector('.overlay:not(.zu)')) return;   // Doppeltippen öffnet nicht zwei Fenster
    const bearbeiten = !!item;
    const d = item || { name: '', gruppe: aktiveGruppe, prio: 2, soll: 1, ort: '', notiz: '', chargen: [] };
    const back = document.createElement('div');
    back.className = 'overlay';
    const chargen = d.chargen.length ? d.chargen : [];
    back.innerHTML = `
      <form class="sheet" autocomplete="off">
        <h2>${bearbeiten ? 'Produkt bearbeiten' : 'Neues Produkt'}</h2>
        <label>Name<input name="name" required maxlength="80" value="${esc(d.name)}" placeholder="z. B. Ravioli, Kurbelradio"></label>
        <label>Gruppe<select name="gruppe">${GRUPPEN.map((g) => `<option value="${g.id}" ${g.id === d.gruppe ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
        <label>Wichtigkeit<select name="prio">${[1, 2, 3].map((p) => `<option value="${p}" ${p === d.prio ? 'selected' : ''}>${PRIO[p]}</option>`).join('')}</select></label>
        <label>Soll (Ziel, Anzahl)<input name="soll" type="number" min="0" step="any" inputmode="decimal" value="${d.soll}"></label>
        <div class="abschnitt">Vorhanden (Chargen)</div>
        <p class="tip">Eine Charge ist eine Menge mit gleichem Ablaufdatum. Bei mehreren Dosen mit unterschiedlichem Datum eine Zeile pro Datum.</p>
        <div class="chargen">${chargen.map((c) => chargenZeile(c)).join('')}</div>
        <button type="button" class="btn" data-act="cadd">+ Charge</button>
        <label>Ort<input name="ort" maxlength="60" value="${esc(d.ort)}" placeholder="z. B. Rucksack, Keller"></label>
        <label>Notiz<textarea name="notiz" maxlength="300">${esc(d.notiz)}</textarea></label>
        <div class="knoepfe">
          <button class="btn primary" type="submit">Speichern</button>
          ${bearbeiten ? '<button class="btn danger" type="button" data-act="loeschen">Entfernen</button>' : ''}
          <button class="btn" type="button" data-act="abbrechen">Abbrechen</button>
        </div>
      </form>`;
    back.querySelector('form').insertAdjacentHTML('afterbegin', '<div class="griff" aria-hidden="true"></div>');
    back.querySelector('form').setAttribute('role', 'dialog');
    back.querySelector('form').setAttribute('aria-modal', 'true');
    back.querySelector('form').setAttribute('aria-label', bearbeiten ? 'Produkt bearbeiten' : 'Neues Produkt');
    document.body.append(back);
    const form = back.querySelector('form');
    const taste = (e) => { if (e.key === 'Escape') zu(); };
    const zu = () => {
      document.removeEventListener('keydown', taste);
      back.classList.add('zu'); setTimeout(() => back.remove(), 200);
    };
    document.addEventListener('keydown', taste);
    back.addEventListener('click', (e) => {
      if (e.target === back) return zu();
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'abbrechen') return zu();
      if (a.dataset.act === 'cadd') { form.querySelector('.chargen').insertAdjacentHTML('beforeend', chargenZeile()); const z = form.querySelector('.charge:last-child'); z.classList.add('neu'); z.querySelector('input').focus(); }
      if (a.dataset.act === 'cdel') { const z = a.closest('.charge'); z.classList.add('weg-anim'); setTimeout(() => z.remove(), 180); }
      if (a.dataset.act === 'loeschen') {
        if (!confirm(`„${item.name}“ aus der Liste entfernen?`)) return;
        daten.items = daten.items.filter((i) => i.id !== item.id);
        speichern(); zu(); render(); toast('Entfernt');
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (form.dataset.fertig) return;   // Häkchen läuft noch, sonst entstünde das Produkt doppelt
      const f = new FormData(form);
      const name = String(f.get('name')).trim();
      if (!name) return;
      const chargenNeu = [...form.querySelectorAll('.charge')].map((z) => ({
        id: z.dataset.id,
        menge: Math.max(0, runden(parseFloat(z.querySelector('[name="cm"]').value) || 0)),
        verfall: z.querySelector('[name="cv"]').value || '',
      })).filter((c) => c.menge > 0 || c.verfall);
      const eintrag = {
        id: item ? item.id : neueId(),
        name,
        gruppe: String(f.get('gruppe')),
        prio: Number(f.get('prio')) || 2,
        soll: Math.max(0, runden(parseFloat(f.get('soll')) || 0)),
        ort: String(f.get('ort')).trim(),
        notiz: String(f.get('notiz')).trim(),
        chargen: chargenNeu,
        ...(item && item.bbk ? { bbk: item.bbk } : {}),
      };
      aktiveGruppe = eintrag.gruppe;
      if (item) daten.items = daten.items.map((i) => (i.id === item.id ? eintrag : i));
      else daten.items.push(eintrag);
      speichern();
      // Gespeichert ist schon. Kurzer Haken im Knopf, dann schließen.
      const weiter = () => { zu(); render(); toast('Gespeichert'); };
      if (!window.Feinschliff) return weiter();
      form.dataset.fertig = '1';
      Feinschliff.ring(form.querySelector('[type=submit]')).haken(200);
      setTimeout(weiter, 620);
    });
    if (!bearbeiten) form.querySelector('input[name="name"]').focus();
  }

  // ---------- Vorschläge (fehlende, ohne Bestand) ----------
  function vorschlaegeUebernehmen() {
    let neu = 0;
    for (const [gruppe, name, prio, soll] of VORSCHLAEGE) {
      if (daten.items.some((i) => i.gruppe === gruppe && i.name === name)) continue;
      daten.items.push({ id: neueId(), gruppe, name, prio, soll, ort: '', notiz: '', chargen: [] });
      neu++;
    }
    speichern(); render();
    toast(neu ? `${neu} Vorschläge übernommen` : 'Alle Vorschläge sind schon da');
  }

  // ---------- Sichern ----------
  function exportieren() {
    const blob = new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `bug-out-bag-${isoVon(new Date())}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function importieren(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const neu = JSON.parse(reader.result);
        if (!neu || !Array.isArray(neu.items)) throw new Error('format');
        if (!confirm(`${neu.items.length} Produkte aus der Datei laden und die jetzigen ersetzen?`)) return;
        daten = { plan: planVon(neu.plan), items: heil(neu.items) };
        speichern(); render(); toast('Sicherung geladen');
      } catch (e) { toast('Die Datei passt nicht.'); }
    };
    reader.readAsText(file);
  }

  // Einkaufsliste als Text: fehlende Menge je Produkt, nach Wichtigkeit sortiert
  function einkaufKopieren() {
    const offen = sortiert(daten.items.filter(fehlt));
    if (!offen.length) { toast('Nichts zu kaufen'); return; }
    const zeilen = offen.map((i) => `- ${zahl(i.soll - menge(i))} × ${i.name}${i.ort ? ' (' + i.ort + ')' : ''}`);
    const text = `Einkaufsliste Notfallrucksack\n${zeilen.join('\n')}`;
    const fertig = () => toast(`${offen.length} Produkte kopiert`);
    if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(fertig, () => toast('Kopieren nicht möglich'));
    else toast('Kopieren nicht möglich');
  }

  // ---------- Ereignisse ----------
  const unten = document.getElementById('unten');
  unten.addEventListener('click', (e) => {
    const view = e.target.closest('[data-view]');
    if (view) { ansicht = view.dataset.view; render(); }
  });
  app.addEventListener('click', (e) => {
    const zu = e.target.closest('[data-view]');
    if (zu) { ansicht = zu.dataset.view; return render(); }
    const pl = e.target.closest('[data-plan]');
    if (pl) { daten.plan = planVon({ ...daten.plan, [pl.dataset.plan]: daten.plan[pl.dataset.plan] + Number(pl.dataset.um) || 1 }); speichern(); return render(); }
    const tg = e.target.closest('[data-tage]');
    if (tg) { daten.plan.tage = Number(tg.dataset.tage); speichern(); return render(); }
    const grp = e.target.closest('[data-grp]');
    if (grp) { aktiveGruppe = grp.dataset.grp; return render(); }
    const act = e.target.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'neu') return formular(null);
      if (a === 'alarm-neu') { localStorage.removeItem('bugoutbag.alarm'); return render(); }
      if (a === 'vorschlag') return vorschlaegeUebernehmen();
      if (a === 'export') return exportieren();
      if (a === 'einkauf') return einkaufKopieren();
      if (a === 'stichprobe') return stichprobeZiehen();
      if (a === 'kalender') return inKalender();
      if (a === 'ziele') return zieleUebernehmen();
    }
    const ed = e.target.closest('.eintrag[data-edit]');
    if (ed) { const it = daten.items.find((i) => i.id === ed.dataset.edit); if (it) formular(it); return; }
    const al = e.target.closest('[data-alarm]');
    if (al) {
      const alarm = alarmStand();
      alarm[al.dataset.alarm] = !alarm[al.dataset.alarm];
      localStorage.setItem('bugoutbag.alarm', JSON.stringify(alarm));
      const alt = app.querySelector('.gepackt i').style.width;
      render();
      const i = app.querySelector('.gepackt i'), neu = i.style.width;   // Balken wächst vom alten Stand
      i.style.transition = 'none'; i.style.width = alt; void i.offsetWidth; i.style.transition = ''; i.style.width = neu;
      app.querySelector(`[data-alarm="${al.dataset.alarm}"]`)?.focus({ preventScroll: true });
      return;
    }
    const li = e.target.closest('.eintrag[data-id]');
    if (li && ansicht === 'produkte') formular(daten.items.find((i) => i.id === li.dataset.id));
  });
  app.addEventListener('input', (e) => {
    if (e.target.id === 'suche') { suche = e.target.value; document.getElementById('produktliste').innerHTML = produktListe(); }
  });
  app.addEventListener('change', (e) => {
    if (e.target.id === 'import' && e.target.files[0]) { importieren(e.target.files[0]); e.target.value = ''; }   // sonst lässt sich dieselbe Datei nicht noch einmal wählen
  });

  render();
  // Über Nacht offen: Ablaufdaten neu bewerten (nicht, während ein Formular offen ist)
  let standTag = isoVon(new Date());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || standTag === isoVon(new Date()) || document.querySelector('.overlay')) return;
    standTag = isoVon(new Date()); render();
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
