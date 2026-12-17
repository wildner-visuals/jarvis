'use strict';
/* Einkauf (Listen, Haushalt, Urlaubsliste) und „Heute“ (Was essen wir heute?).
   Arbeitet mit den Daten aus app.js (S, speichern, render, uid, esc, toast). */

let heuteMahl = 'mittag';
let kindFormOffen = false;
let urlaubFormOffen = false;
const ymdVon = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function heuteYmd() { return ymdVon(new Date()); }
function ymdPlus(s, n) { const [y, m, t] = s.split('-').map(Number); return ymdVon(new Date(y, m - 1, t + n)); }

/* Fehlende Felder für ältere Datenstände ergänzen (wird beim Laden und Importieren aufgerufen). */
function ekErgaenzen(d) {
  d.einkauf = Array.isArray(d.einkauf) ? d.einkauf : [];
  d.vorrat = Array.isArray(d.vorrat) ? d.vorrat : [];
  d.personen = Array.isArray(d.personen) ? d.personen : [];
  d.woche = d.woche && typeof d.woche === 'object' && !Array.isArray(d.woche) ? d.woche : {};   // 'JJJJ-MM-TT' -> [{ id, rid, text, mahl, portionen, von }]
  /* Der alte Plan (nur heute, ein Rezept) wandert in die Woche */
  if (d.plan && d.plan.rid && d.plan.datum) (d.woche[d.plan.datum] = d.woche[d.plan.datum] || []).push({ id: 'alt-' + d.plan.rid, rid: d.plan.rid, text: '', mahl: d.plan.mahl, portionen: 0, von: d.plan.von || '' });
  d.plan = null;
  Object.keys(d.woche).forEach(k => { if (!Array.isArray(d.woche[k]) || !d.woche[k].length || k < ymdPlus(heuteYmd(), -60)) delete d.woche[k]; });
  return d;
}

const zahl = x => (Math.round(x * 100) / 100).toLocaleString('de-DE');
/* Alter aus dem Geburtsdatum. Unter 2 Jahren in Monaten (wichtig für Beikost), danach nur in Jahren. */
const kindMonate = p => {
  if (!p.geburt) return p.monate || 0;
  const g = new Date(p.geburt + 'T00:00:00'), h = new Date();
  let m = (h.getFullYear() - g.getFullYear()) * 12 + (h.getMonth() - g.getMonth());
  if (h.getDate() < g.getDate()) m--;
  return Math.max(0, m);
};
const kindAlter = m => m < 24 ? m + ' Monate' : Math.floor(m / 12) + ' Jahre';
const isoLokal = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const kindGrenzen = () => { const h = new Date(); return { max: isoLokal(h), min: isoLokal(new Date(h.getFullYear() - 18, h.getMonth(), h.getDate())) }; };
const ekIstUrlaub = l => l.typ === 'urlaub';

/* Vorrat: was gerade zu Hause ist. Wird beim Abhaken auf der Liste ergänzt. */
function vorratAdd(name) {
  const n = name.trim();
  if (!n) return;
  if (!S.vorrat.some(v => v.toLowerCase() === n.toLowerCase())) S.vorrat.push(n);
}

/* Supermarkt-Gänge: grobe Zuordnung über Wörter. Die Reihenfolge der Regeln zählt (erst die Ausnahmen). */
const EK_GAENGE = [
  [6, /tomatenmark|passierte|gehackte tomaten|kokosmilch|dose|glas |pulver/i],
  [7, /zahn|shampoo|seife|windel|feuchttuch|toilettenpapier|klopapier|küchenrolle|spülmittel|waschmittel|müllbeutel|schwamm|folie|backpapier|filter/i],
  [5, /wasser|saft|sprudel|cola|limo|bier|wein\b|kaffee|\btee\b|schorle/i],
  [4, /tiefkühl|\btk\b|pizza|(?<!r)eis\b|fischstäbchen|pommes/i],
  [2, /milch|joghurt|quark|käse|butter|sahne|schmand|frischkäse|mozzarella|parmesan|feta|\beier?\b|hack|fleisch(?!tomat)|hähnchen|wurst|schinken|lachs|fisch|tofu|hefe/i],
  [3, /brot|brötchen|toast|baguette|croissant|wraps?\b/i],
  [6, /nudel|pasta|spaghetti|reis|mehl|zucker|salz|pfeffer|gewürz|öl\b|essig|müsli|hafer|linsen|bohnen|kichererbsen|mais|brühe|senf|ketchup|mayo|honig|marmelade|schoko|keks|chips|nüsse|backpulver|vanille|couscous|bulgur|quinoa/i],
  [1, /apfel|äpfel|banane|birne|beere|trauben|orange|zitrone|limette|mango|kiwi|melone|pfirsich|pflaume|tomate|gurke|salat|paprika|zwiebel|knoblauch|karotte|möhre|kartoffel|zucchini|aubergine|brokkoli|blumenkohl|kohl|spinat|pilz|champignon|lauch|porree|sellerie|kürbis|avocado|ingwer|petersilie|basilikum|schnittlauch|dill|kräuter|rucola|radieschen|erbsen|obst|gemüse/i],
];
const EK_GANG_NAMEN = { 1: 'Obst & Gemüse', 2: 'Kühlregal', 3: 'Brot & Backwaren', 4: 'Tiefkühl', 5: 'Getränke', 6: 'Vorrat & Trockenes', 7: 'Haushalt & Drogerie', 8: 'Sonstiges' };
const ekGang = text => (EK_GAENGE.find(([, re]) => re.test(text)) || [8])[0];
const ekNachGang = () => localStorage.getItem('kochbuch.gaenge') === '1';

/* ---------- Einkauf-Reiter ---------- */
function einkaufTab() {
  return { titel: 'Einkauf', html: ekHaushalt() + ekListenHtml() };
}

function ekHaushalt() {
  const g = Cloud.aktiv();
  return g ? `<div class="card"><h3>${esc(g.name)}</h3><p class="hinweis">Gruppencode ${esc(g.code)} · Listen und Pläne gehören zu dieser Gruppe.</p></div>` : '';
}

function gruppenKarte() {
  const aktivId = (Cloud.aktiv() || {}).id;
  const zeilen = Cloud.gruppen().map(g => {
    const an = g.id === aktivId;
    return `<div class="gr-zeile">
      <button class="gr-wahl${an ? ' an' : ''}" data-act="gruppe-aktiv" data-id="${g.id}" aria-pressed="${an}">
        <span class="gr-box" aria-hidden="true">${an ? '✓' : ''}</span>
        <span class="gr-text"><span class="gr-name">${esc(g.name)}</span><span class="gr-code">Code ${esc(g.code)}</span></span>
      </button>
      <button class="gr-aktion" data-act="gruppe-umbenennen" data-id="${g.id}" aria-label="Gruppe umbenennen">✎</button>
      <button class="gr-aktion" data-act="gruppe-teilen" data-id="${g.id}" aria-label="Code teilen">⇪</button>
      <button class="gr-aktion" data-act="gruppe-verlassen" data-id="${g.id}" aria-label="Gruppe auf diesem Gerät verlassen">×</button>
      <button class="gr-aktion gefahr" data-act="gruppe-loeschen" data-id="${g.id}" aria-label="Gruppe in der Cloud löschen">🗑</button>
    </div>`;
  }).join('');
  return `<div class="card"><h3>Gruppen</h3>
    <p class="hinweis">Ihr landet immer in der Gruppe, die gerade aktiv ist. Für Urlaube legst du eine neue Gruppe an. Die Gruppe bleibt in der Cloud; mit dem Code kommt ihr auf jedem Gerät wieder hinein.</p>
    ${zeilen ? `<div class="gr-liste">${zeilen}</div>` : ''}
    <div class="knopfreihe"><button class="ghost" data-act="gruppe-neu">+ Neue Gruppe</button><button class="ghost" data-act="gruppe-beitreten">Gruppe beitreten</button></div></div>`;
}

function ekListenHtml() {
  const listen = S.einkauf.map(l => {
    const urlaub = ekIstUrlaub(l);
    const kopf = urlaub ? `Urlaub · ${l.personen} Personen · ${l.tage} Tage` : `${l.punkte.length} ${l.punkte.length === 1 ? 'Eintrag' : 'Einträge'}`;
    /* Herkunft (p.fuer, z. B. Rezeptname) als Zwischenüberschrift, nur wenn sie wechselt */
    let zuletzt = null;
    const nachGang = ekNachGang();
    const punkte = nachGang ? [...l.punkte].sort((a, b) => ekGang(a.name || a.text) - ekGang(b.name || b.text)) : l.punkte;
    const zeilen = punkte.map(p => {
      const gruppe = nachGang ? EK_GANG_NAMEN[ekGang(p.name || p.text)] : p.fuer || null;
      const kopf = gruppe && gruppe !== zuletzt ? `<li class="ekgruppe">${esc(gruppe)}</li>` : '';
      zuletzt = gruppe;
      const gesamt = urlaub && p.menge ? `<span class="pmenge">${zahl(p.menge * l.personen * l.tage)} gesamt</span>` : '';
      return `${kopf}<li class="ekp">
        <button class="ekcheck${p.an ? ' an' : ''}" data-act="ek-check" data-lid="${l.id}" data-pid="${p.id}" aria-pressed="${p.an}">
          <span class="box" aria-hidden="true">${p.an ? '✓' : ''}</span>
          <span class="ptext${p.an ? ' aus' : ''}">${esc(p.text)}</span>${gesamt}</button>
        ${urlaub ? `<button class="ghost klein" data-act="ek-menge" data-lid="${l.id}" data-pid="${p.id}" aria-label="Menge je Person und Tag">Menge</button>` : ''}
        <button class="x" data-act="ek-punkt-loeschen" data-lid="${l.id}" data-pid="${p.id}" aria-label="Eintrag löschen">×</button>
      </li>`;
    }).join('');
    const hatAbgehakt = l.punkte.some(p => p.an);
    return `<section class="card ekliste zettel">
      <div class="topbar"><div><h3>${esc(l.name)}</h3><p class="hinweis">${kopf}</p></div>
        <div class="knopfreihe">
          ${l.punkte.length > 1 ? `<button class="ghost klein" data-act="ek-gang" aria-pressed="${nachGang}">${nachGang ? '✓ ' : ''}Nach Gängen</button>` : ''}
          ${urlaub ? `<button class="ghost klein" data-act="ek-urlaub" data-lid="${l.id}">Personen &amp; Tage</button>` : ''}
          <button class="ghost klein gefahr" data-act="ek-liste-loeschen" data-lid="${l.id}">Löschen</button>
        </div></div>
      ${zeilen ? `<ul class="liste ekl">${zeilen}</ul>` : `<p class="hinweis">Noch leer. Unten eintragen, was fehlt.</p>`}
      <div class="ekadd">
        <input id="ek-in-${l.id}" type="text" placeholder="Was brauchst du?" data-ek-add data-lid="${l.id}" autocomplete="off" enterkeyhint="done">
        ${urlaub ? `<input id="ek-menge-${l.id}" class="menge" type="text" inputmode="decimal" placeholder="je Pers./Tag" aria-label="Menge je Person und Tag">` : ''}
        <button class="ghost klein" data-act="ek-add" data-lid="${l.id}">Hinzufügen</button>
      </div>
      ${hatAbgehakt ? `<div class="knopfreihe"><button class="ghost klein" data-act="ek-leeren" data-lid="${l.id}">Abgehakte entfernen</button></div>` : ''}
    </section>`;
  }).join('');
  /* Urlaubsgruppe: nur ihre Liste, keine Einkaufsliste und keine Vorräte. Hauptgruppe: Urlaubsliste bekommt eine eigene Gruppe. */
  if (S.modus === 'urlaub') {
    return `<div class="knopfreihe"><button class="primary alt" data-act="ek-liste-neu" data-typ="urlaub">+ Liste</button></div>
      ${listen || `<div class="leer">${gSymbol('g-topf')}<b>Noch keine Liste</b><br>Trag hier die Urlaubsliste ein.</div>`}
      <p class="hinweis">Diese Gruppe ist nur für die Urlaubsliste. Rezepte, Plan und Einkauf liegen in deiner Hauptgruppe. Auf der Urlaubsliste rechnet die App Menge × Personen × Tage.</p>`;
  }
  const anzahlUrlaub = S.einkauf.filter(ekIstUrlaub).length;
  const monat = new Date().toLocaleDateString('de-DE', { month: 'long' });
  const form = urlaubFormOffen ? `<section class="card ekliste">
      <h3>Urlaubsgruppe anlegen</h3>
      <p class="hinweis">Die Urlaubsliste bekommt eine eigene, kurze Gruppe. Dort siehst du nur diese Liste, nicht Rezepte, Plan oder Einkauf. Den Code teilst du mit, wer mitfährt.${anzahlUrlaub ? ` ${anzahlUrlaub === 1 ? 'Deine bisherige Urlaubsliste zieht' : anzahlUrlaub + ' bisherige Urlaublisten ziehen'} dorthin um.` : ''}</p>
      <div class="ekadd"><input id="ek-urlaub-name" type="text" value="Urlaub ${esc(monat)}" maxlength="40" autocomplete="off" enterkeyhint="done" aria-label="Name der Urlaubsgruppe">
        <button class="primary klein" data-act="ek-urlaub-anlegen">Anlegen</button></div>
      <div class="knopfreihe"><button class="ghost klein" data-act="ek-urlaub-form">Abbrechen</button></div>
    </section>` : '';
  return `<div class="knopfreihe">
      <button class="primary" data-act="ek-liste-neu" data-typ="einkauf">+ Einkaufsliste</button>
      <button class="primary alt" data-act="ek-urlaub-form" aria-expanded="${urlaubFormOffen}">+ Urlaubsliste</button>
    </div>
    ${form}
    ${listen || `<div class="leer">${gSymbol('g-topf')}<b>Noch keine Liste</b><br>Eine Einkaufsliste für die Woche oder eine Urlaubsliste für die Reise.</div>`}
    <p class="hinweis">Abhaken heißt gekauft. Was du abhakst, landet unter „Heute“ im Vorrat, damit die Rezeptvorschläge passen. Auf der Urlaubsliste rechnet die App Menge × Personen × Tage.</p>`;
}

/* Legt die Urlaubsgruppe an und verschiebt die Urlaublisten aus der Hauptgruppe dorthin.
   Scheitert das Anlegen, kommen die Listen zurück in die Hauptgruppe. */
async function urlaubsgruppeAnlegen(nm) {
  const listen = S.einkauf.filter(ekIstUrlaub);
  const vorher = S.einkauf;
  S.einkauf = vorher.filter(l => !ekIstUrlaub(l)); speichern();
  try {
    await Cloud.neuInApp(nm, 'urlaub', { einkauf: listen });
  } catch (e) {
    S.einkauf = vorher; speichern(); render();
    toast(e.message === 'Failed to fetch' ? 'Urlaubsgruppe braucht Verbindung. Bitte kurz online gehen.' : 'Das hat nicht geklappt. Deine Liste ist unverändert.');
  }
}

/* ---------- Heute: Was essen wir heute? ---------- */
const EK_MAHLZEITEN = [['fruehstueck', 'Frühstück'], ['mittag', 'Mittag'], ['abend', 'Abendbrot']];

/* Beikost- und Kinder-Ideen, kuratiert und allgemein. ab = Mindestalter in Monaten. Keine medizinische Beratung. */
const EK_BEIKOST = [
  { ab: 6, mahl: ['fruehstueck'], titel: 'Haferbrei mit Banane', zutaten: 'Haferflocken, Banane, Wasser', hinweis: 'Mit Wasser oder Muttermilch anrühren, nicht süßen.' },
  { ab: 6, mahl: ['fruehstueck'], titel: 'Apfel-Birnen-Brei', zutaten: 'Apfel, Birne', hinweis: 'Ohne Zucker, gut gegart.' },
  { ab: 6, mahl: ['mittag', 'abend'], titel: 'Kartoffel-Möhren-Brei', zutaten: 'Kartoffel, Möhre, Rapsöl', hinweis: 'Ein Löffel Rapsöl gibt gesunde Fette.' },
  { ab: 6, mahl: ['mittag', 'abend'], titel: 'Kürbis-Hirse-Brei', zutaten: 'Kürbis, Hirse, Rapsöl', hinweis: 'Hirse vorher gut ausspülen.' },
  { ab: 9, mahl: ['mittag', 'abend'], titel: 'Hähnchen mit Reis und Brokkoli', zutaten: 'Hähnchenbrust, Reis, Brokkoli, Karotte', hinweis: 'Ohne Salz garen.' },
  { ab: 9, mahl: ['mittag', 'abend'], titel: 'Linsen-Kartoffel-Brei', zutaten: 'Rote Linsen, Kartoffel, Zwiebel', hinweis: 'Mit Olivenöl verfeinern.' },
  { ab: 9, mahl: ['mittag'], titel: 'Fischfilet mit Kartoffeln', zutaten: 'Fisch, Kartoffel, Dill', hinweis: 'Gräten entfernen, gut durchgaren.' },
  { ab: 9, mahl: ['fruehstueck'], titel: 'Quark mit Obst', zutaten: 'Quark, Banane, Beeren', hinweis: 'Ungesüßter Quark.' },
  { ab: 12, mahl: ['mittag', 'abend'], titel: 'Nudeln mit Gemüsesauce', zutaten: 'Nudeln, Tomate, Zucchini, Karotte', hinweis: 'Familienessen, für das Kind ohne extra Salz.' },
  { ab: 12, mahl: ['abend'], titel: 'Ofengemüse mit Hähnchen', zutaten: 'Hähnchen, Paprika, Kartoffel, Zucchini', hinweis: 'Familienessen, Salz nur für die Erwachsenen.' },
  { ab: 12, mahl: ['fruehstueck'], titel: 'Vollkornbrot mit Frischkäse und Gurke', zutaten: 'Vollkornbrot, Frischkäse, Gurke' },
];

function heuteTab() {
  return { titel: 'Was gibt es?', html: `<div class="seg"><button data-act="heute-teil" data-wert="heute" class="${heuteTeil === 'heute' ? 'an' : ''}">Heute</button><button data-act="heute-teil" data-wert="woche" class="${heuteTeil === 'woche' ? 'an' : ''}">Woche</button></div>${heuteTeil === 'woche' ? wocheHtml() : heuteHtml()}` };
}


function heuteHtml() {
  const heutePlan = planTag(heuteYmd());
  const planKarte = heutePlan.length ? `<div class="card plan"><h3>Heute geplant</h3>${heutePlan.map(x => planZeile(heuteYmd(), x)).join('')}</div>` : '';
  const kinder = S.personen.filter(p => p.art === 'Kind');
  const juengstes = kinder.length ? Math.min(...kinder.map(kindMonate)) : null;
  const mahl = `<div class="chips mahlzeit" role="group" aria-label="Mahlzeit">${EK_MAHLZEITEN.map(([k, l]) =>
    `<button type="button" class="chip${heuteMahl === k ? ' an' : ''}" data-act="heute-mahl" data-wert="${k}" aria-pressed="${heuteMahl === k}">${l}</button>`).join('')}</div>`;

  const personen = S.personen.map(p => `<li class="ekp"><span class="ptext">${p.art === 'Kind' ? 'Kind · ' + kindAlter(kindMonate(p)) : esc(p.art)}</span>
    <button class="x" data-act="heute-person-loeschen" data-id="${p.id}" aria-label="Person entfernen">×</button></li>`).join('');
  const personenKarte = `<div class="card"><h3>Wer isst mit?</h3>
    ${personen ? `<ul class="liste ekl">${personen}</ul>` : '<p class="hinweis">Noch niemand eingetragen.</p>'}
    <div class="knopfreihe">
      <button class="ghost" data-act="heute-person" data-art="Frau">+ Frau</button>
      <button class="ghost" data-act="heute-person" data-art="Mann">+ Mann</button>
      <button class="ghost" data-act="heute-kind-form" aria-expanded="${kindFormOffen}">+ Kind</button>
    </div>${kindFormOffen ? `<div class="kindform"><label>Geburtsdatum<input id="heute-geb-in" type="date" min="${kindGrenzen().min}" max="${kindGrenzen().max}"></label>
      <button class="ghost klein" data-act="heute-kind-speichern">Hinzufügen</button></div>` : ''}</div>`;

  let kindHinweis = '';
  let beikost = '';
  if (juengstes !== null) {
    if (juengstes < 6) {
      kindHinweis = `<p class="hinweis hinweis-box">Unter 6 Monaten gibt es noch keinen Brei. Bis dahin Muttermilch oder Pre-Nahrung. Den Beikost-Start bitte mit dem Kinderarzt besprechen.</p>`;
    } else {
      kindHinweis = `<p class="hinweis hinweis-box">Die Ideen sind Anregungen und ersetzen nicht den Rat vom Kinderarzt. Neue Lebensmittel nacheinander und in kleinen Mengen probieren.</p>`;
      const ideen = EK_BEIKOST.filter(b => b.ab <= juengstes && b.mahl.includes(heuteMahl));
      if (ideen.length) {
        beikost = `<h3 class="abschnitt">Für das Kind (${kindAlter(juengstes)})</h3>
          <ul class="liste">${ideen.map(b => `<li class="vorschlag"><div class="rtitel">${esc(b.titel)}</div>
            <div class="rsub">${esc(b.zutaten)}${b.hinweis ? ' · ' + esc(b.hinweis) : ''}</div></li>`).join('')}</ul>`;
      } else {
        beikost = `<p class="hinweis">Für diese Mahlzeit gibt es noch keine Kinder-Idee. Wähl eine andere Mahlzeit oben.</p>`;
      }
    }
  }

  const vorrat = S.vorrat.map(v => `<li class="ekp"><span class="ptext">${esc(v)}</span>
    <button class="x" data-act="heute-vorrat-loeschen" data-wert="${esc(v)}" aria-label="${esc(v)} aus dem Vorrat nehmen">×</button></li>`).join('');
  const vorratKarte = `<div class="card"><h3>Zu Hause</h3>
    ${vorrat ? `<ul class="liste ekl">${vorrat}</ul>` : '<p class="hinweis">Noch nichts im Vorrat. Abgehakte Einkäufe landen hier automatisch.</p>'}
    <div class="ekadd">
      <input id="heute-vorrat-in" type="text" placeholder="z. B. Nudeln" autocomplete="off" enterkeyhint="done">
      <button class="ghost klein" data-act="heute-vorrat-add">Hinzufügen</button>
    </div></div>`;

  const vorschlaege = ekVorschlaege().slice(0, 8);
  const rezepte = vorschlaege.length
    ? `<h3 class="abschnitt">Aus deinen Rezepten</h3><ul class="liste">${vorschlaege.map(v => `<li>
        <button data-act="rezept" data-id="${v.r.id}"><span class="rtitel">${esc(v.r.titel)}</span>
          <span class="rsub">${S.vorrat.length ? `${v.hab.length} von ${v.n} Zutaten zu Hause` : `${v.n} Zutaten`}${v.fehlt.length && S.vorrat.length ? ' · fehlt: ' + esc(v.fehlt.slice(0, 3).join(', ')) + (v.fehlt.length > 3 ? ' …' : '') : ''}</span>
        </button>
        <div class="vknopf"><button class="ghost klein" data-act="heute-kochen" data-id="${v.r.id}">Heute kochen</button></div></li>`).join('')}</ul>`
    : `<div class="leer">${gSymbol('g-topf')}<b>Noch keine passenden Rezepte</b><br>Leg Rezepte an oder trag unter „Zu Hause“ ein, was da ist.</div>`;

  return `${planKarte}${mahl}${personenKarte}${kindHinweis}${beikost}${vorratKarte}${rezepte}`;
}

/* Rezepte für die gewählte Mahlzeit, sortiert nach dem, was zu Hause ist. */
function ekVorschlaege() {
  const vorrat = S.vorrat.map(v => v.toLowerCase().trim()).filter(Boolean);
  return S.rezepte
    .filter(r => !(r.mahl && r.mahl.length) || r.mahl.includes(heuteMahl))
    .map(r => {
      const zeilen = (r.zutaten || '').split('\n').map(z => z.trim()).filter(z => z && !/:$/.test(z));
      const hab = zeilen.filter(z => vorrat.some(v => passtZu(v, z)));
      const fehlt = zeilen.filter(z => !hab.includes(z)).map(z => zutatName(z, true));
      return { r, hab, fehlt, n: zeilen.length };
    })
    .sort((a, b) => b.hab.length - a.hab.length || a.r.titel.localeCompare(b.r.titel, 'de'));
}

/* ---------- Gruppen (Dialoge; die Cloud-Arbeit macht cloud.js) ---------- */
async function gruppeWechsel(id) {
  if ((Cloud.aktiv() || {}).id === id) return;
  try { await Cloud.wechseln(id); }
  catch (e) { toast('Gruppe wechseln braucht Verbindung. Bitte kurz online gehen.'); }
}
function gruppeNeuDialog() {
  const name = (prompt('Name der Gruppe (z. B. Urlaub Ostsee, Familie)') || '').trim();
  if (!name) return;
  const mit = confirm('Rezepte und Geräte von hier übernehmen?\n\nOK = ja (Einkauf und Plan starten leer)\nAbbrechen = ganz leer starten');
  Cloud.neuInApp(name, mit ? 'rezepte' : 'leer').catch(() => toast('Neue Gruppe braucht Verbindung.'));
}
function gruppenFehler(e) {
  if (e.message === 'code') return 'Die Gruppe gibt es in der Cloud nicht mehr.';
  if (e.message === 'name') return 'Der Name braucht 1 bis 40 Zeichen.';
  return e.message === 'Failed to fetch' ? 'Dafür braucht es Verbindung. Bitte kurz online gehen.' : 'Das hat nicht geklappt.';
}
function gruppeBeitretenDialog() {
  const code = (prompt('Gruppencode (z. B. ABCD-EFGH)') || '').trim();
  if (!code) return;
  Cloud.beitretenInApp(code).catch(e => toast(e.message === 'code' ? 'Der Gruppencode stimmt nicht.' : 'Beitreten braucht Verbindung.'));
}

/* ---------- Ereignisse ---------- */
/* Wochenplan: heute-teil, plan-… (Ansichten in woche.js) */
function ekListe(lid) { return S.einkauf.find(l => l.id === lid); }

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act^="ek-"], [data-act^="heute-"], [data-act^="gruppe-"]');
  if (!t) return;
  const a = t.dataset.act, lid = t.dataset.lid, pid = t.dataset.pid, id = t.dataset.id;
  const l = ekListe(lid);
  switch (a) {
    case 'gruppe-aktiv': gruppeWechsel(id); break;
    case 'gruppe-neu': gruppeNeuDialog(); break;
    case 'gruppe-beitreten': gruppeBeitretenDialog(); break;
    case 'gruppe-teilen': {
      const g = Cloud.gruppen().find(x => x.id === id); if (!g) break;
      const text = `Gruppe „${g.name}“ im Kochbuch · Code: ${g.code}`;
      if (navigator.share) { navigator.share({ title: 'Gruppe', text }).catch(() => {}); break; }
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Code kopiert.'), () => toast(text));
      else toast(text);
      break;
    }
    case 'gruppe-verlassen': {
      const g = Cloud.gruppen().find(x => x.id === id); if (!g) break;
      if (!confirm(`Gruppe „${g.name}“ auf diesem Gerät verlassen? Sie bleibt in der Cloud. Mit dem Code ${g.code} kommst du wieder hinein.`)) break;
      Cloud.verlassen(id); break;
    }
    case 'gruppe-umbenennen': {
      const g = Cloud.gruppen().find(x => x.id === id); if (!g) break;
      const nm = (prompt('Neuer Name der Gruppe', g.name) || '').trim();
      if (!nm || nm === g.name) break;
      Cloud.umbenennen(id, nm).then(() => { toast('Name geändert.'); render(); }, e => toast(gruppenFehler(e)));
      break;
    }
    case 'gruppe-loeschen': {
      const g = Cloud.gruppen().find(x => x.id === id); if (!g) break;
      if (!confirm(`Gruppe „${g.name}“ in der Cloud löschen?\n\nRezepte, Listen und Pläne dieser Gruppe sind dann weg, auch auf den anderen Geräten. Das lässt sich nicht rückgängig machen.`)) break;
      Cloud.loeschen(id).catch(e => toast(gruppenFehler(e)));
      break;
    }
    case 'heute-kochen': {
      planDazu(heuteYmd(), { rid: id, mahl: heuteMahl }); window.scrollTo({ top: 0, behavior: 'smooth' }); render(); toast('Für heute eingeplant.'); break;
    }
    case 'ek-urlaub-form': { urlaubFormOffen = !urlaubFormOffen; render(); break; }
    case 'ek-urlaub-anlegen': {
      const nm = ((document.getElementById('ek-urlaub-name') || {}).value || '').trim();
      if (!nm) { toast('Bitte einen Namen für die Urlaubsgruppe eintragen.'); break; }
      if (nm.length > 40) { toast('Der Name darf höchstens 40 Zeichen haben.'); break; }
      urlaubsgruppeAnlegen(nm); break;
    }
    case 'ek-liste-neu': {
      const urlaub = t.dataset.typ === 'urlaub';
      const name = (prompt(urlaub ? 'Name der Urlaubsliste (z. B. Ostsee Juli)' : 'Name der Liste', urlaub ? '' : 'Wocheneinkauf') || '').trim();
      if (!name) break;
      const neu = { id: uid(), name, typ: urlaub ? 'urlaub' : 'einkauf', punkte: [] };
      if (urlaub) { neu.personen = 2; neu.tage = 7; }
      S.einkauf.push(neu); speichern(); render(); break;
    }
    case 'ek-liste-loeschen': {
      if (!l || !confirm(`Liste „${l.name}“ löschen?`)) break;
      const pos = S.einkauf.indexOf(l);
      S.einkauf = S.einkauf.filter(x => x.id !== lid); speichern(); render();
      toast('Liste gelöscht', 'Rückgängig', () => { S.einkauf.splice(Math.min(pos, S.einkauf.length), 0, l); speichern(); render(); }); break;
    }
    case 'ek-gang': { localStorage.setItem('kochbuch.gaenge', ekNachGang() ? '0' : '1'); render(); break; }
    case 'ek-urlaub': {
      if (!l) break;
      const p = parseInt(prompt('Wie viele Personen fahren mit?', l.personen), 10);
      if (!(p > 0 && p < 100)) break;
      const tg = parseInt(prompt('Wie viele Tage?', l.tage), 10);
      if (!(tg > 0 && tg < 365)) break;
      l.personen = p; l.tage = tg; speichern(); render(); break;
    }
    case 'ek-add': {
      if (!l) break;
      const text = (document.getElementById('ek-in-' + lid)?.value || '').trim();
      if (!text) { toast('Bitte erst etwas eintragen.'); break; }
      const punkt = { id: uid(), text, an: false };
      if (ekIstUrlaub(l)) {
        const m = parseFloat((document.getElementById('ek-menge-' + lid)?.value || '').replace(',', '.'));
        if (m > 0) punkt.menge = m;
      }
      l.punkte.push(punkt); speichern(); render();
      document.getElementById('ek-in-' + lid)?.focus();
      break;
    }
    case 'ek-check': {
      const p = l && l.punkte.find(x => x.id === pid); if (!p) break;
      p.an = !p.an;
      const name = zutatName(p.name || p.text);
      if (p.an) { if (!S.vorrat.some(v => v.toLowerCase() === name.toLowerCase())) { vorratAdd(name); p.neu = true; } }
      else if (p.neu) { S.vorrat = S.vorrat.filter(v => v !== name); delete p.neu; }   // versehentlich abgehakt
      speichern(); render(); break;
    }
    case 'ek-menge': {
      const p = l && l.punkte.find(x => x.id === pid); if (!p) break;
      const m = parseFloat((prompt(`Menge je Person und Tag für „${p.text}“ (leer = keine Rechnung)`, p.menge || '') || '').replace(',', '.'));
      if (m > 0) p.menge = m; else delete p.menge;
      speichern(); render(); break;
    }
    case 'ek-punkt-loeschen': {
      if (!l) break;
      l.punkte = l.punkte.filter(x => x.id !== pid); speichern(); render(); break;
    }
    case 'ek-leeren': {
      if (!l) break;
      l.punkte = l.punkte.filter(x => !x.an); speichern(); render(); break;
    }
    case 'heute-teil': heuteTeil = t.dataset.wert; richtung = 'tab'; render(); break;
    case 'heute-mahl': heuteMahl = t.dataset.wert; render(); break;
    case 'heute-person': {
      S.personen.push({ id: uid(), art: t.dataset.art }); speichern(); render(); break;
    }
    case 'heute-kind-form': { kindFormOffen = !kindFormOffen; render(); break; }
    case 'heute-kind-speichern': {
      const g = ((document.getElementById('heute-geb-in') || {}).value || '').trim();
      const d = new Date(g + 'T00:00:00');
      const { min, max } = kindGrenzen();
      if (!g || isNaN(d)) { toast('Bitte das Geburtsdatum wählen.'); break; }
      if (g > max || g < min) { toast('Bitte ein Geburtsdatum der letzten 18 Jahre wählen.'); break; }
      S.personen.push({ id: uid(), art: 'Kind', geburt: g }); kindFormOffen = false; speichern(); render(); break;
    }
    case 'heute-person-loeschen': {
      S.personen = S.personen.filter(x => x.id !== id); speichern(); render(); break;
    }
    case 'heute-vorrat-add': {
      const el = document.getElementById('heute-vorrat-in');
      const n = (el?.value || '').trim();
      if (!n) break;
      vorratAdd(n); speichern(); render(); break;
    }
    case 'heute-vorrat-loeschen': {
      const w = t.dataset.wert;
      S.vorrat = S.vorrat.filter(v => v !== w); speichern(); render(); break;
    }
  }
});

/* Enter in den Eingabefeldern: wie „Hinzufügen“ */
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  if (e.target.matches && e.target.matches('[data-ek-add]')) {
    e.preventDefault();
    document.querySelector(`[data-act="ek-add"][data-lid="${e.target.dataset.lid}"]`)?.click();
  } else if (e.target.id === 'heute-vorrat-in') {
    e.preventDefault();
    document.querySelector('[data-act="heute-vorrat-add"]')?.click();
  }
});
