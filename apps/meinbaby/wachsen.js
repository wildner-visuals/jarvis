'use strict';
/* Vorsorge (U-Untersuchungen, Impftermine) und Meilensteine. Wird vor app.js geladen und nutzt deren Hilfen.
   Alle Termine werden aus dem Geburtstag berechnet, der nur in den Daten steht, nie im Code.
   Quellen (gelesen am 17.12.2026):
   - Kinder-Richtlinie des G-BA, § 2, in Kraft seit 20.08.2026: Zeiträume und Toleranzgrenzen U1 bis U9
   - STIKO-Impfkalender 2026, Epidemiologisches Bulletin 4/2026, Tabelle 1A und 1B */
const VORSORGE_STAND = 'Stand der Angaben: Kinder-Richtlinie (August 2026) und STIKO-Impfkalender 2026';
// z = Zeitraum, t = Toleranzgrenze; Einheit: T = Lebenstag, W = Lebenswoche, M = Lebensmonat (jeweils von, bis)
const U_TERMINE = [
  { id: 'u1', name: 'U1', z: ['T', 1, 1], worum: 'Direkt nach der Geburt' },
  { id: 'u2', name: 'U2', z: ['T', 3, 10], t: ['T', 3, 14], worum: 'Erste gründliche Untersuchung' },
  { id: 'u3', name: 'U3', z: ['W', 4, 5], t: ['W', 3, 8], worum: 'Entwicklung, Hüfte, Ernährung' },
  { id: 'u4', name: 'U4', z: ['M', 3, 4], t: ['M', 2, 4.5], worum: 'Bewegung, Blickkontakt, Impfungen' },
  { id: 'u5', name: 'U5', z: ['M', 6, 7], t: ['M', 5, 8], worum: 'Drehen, Greifen, Schlaf und Essen' },
  { id: 'u6', name: 'U6', z: ['M', 10, 12], t: ['M', 9, 14], worum: 'Krabbeln, Sitzen, erste Laute' },
  { id: 'u7', name: 'U7', z: ['M', 21, 24], t: ['M', 20, 27], worum: 'Laufen, erste Wörter' },
  { id: 'u7a', name: 'U7a', z: ['M', 34, 36], t: ['M', 33, 38], worum: 'Sprache und Sehen' },
  { id: 'u8', name: 'U8', z: ['M', 46, 48], t: ['M', 43, 50], worum: 'Bewegung, Hören, Sehen, Sprache' },
  { id: 'u9', name: 'U9', z: ['M', 60, 64], t: ['M', 58, 66], worum: 'Fit für die Schule' }
];
const SECHS = 'Sechsfach-Impfung';
const IMPF_TERMINE = [
  { id: 'i6w', name: '6 Wochen', ab: ['w', 6], dosen: [['ro1', 'Rotaviren, 1. Dosis']] },
  { id: 'i2', name: '2 Monate', ab: ['m', 2], dosen: [['se1', SECHS + ', 1. Dosis'], ['pn1', 'Pneumokokken, 1. Dosis'], ['mb1', 'Meningokokken B, 1. Dosis']] },
  { id: 'i3', name: '3 Monate', ab: ['m', 3], dosen: [['ro2', 'Rotaviren, 2. Dosis']] },
  { id: 'i4', name: '4 Monate', ab: ['m', 4], dosen: [['se2', SECHS + ', 2. Dosis'], ['pn2', 'Pneumokokken, 2. Dosis'], ['mb2', 'Meningokokken B, 2. Dosis'], ['ro3', 'Rotaviren, 3. Dosis', 'nur bei manchen Impfstoffen']] },
  { id: 'i11', name: '11 Monate', ab: ['m', 11], dosen: [['se3', SECHS + ', 3. Dosis'], ['pn3', 'Pneumokokken, 3. Dosis'], ['mm1', 'Masern, Mumps, Röteln, 1. Dosis'], ['va1', 'Windpocken, 1. Dosis']] },
  { id: 'i12', name: '12 Monate', ab: ['m', 12], dosen: [['mb3', 'Meningokokken B, 3. Dosis']] },
  { id: 'i15', name: '15 Monate', ab: ['m', 15], dosen: [['mm2', 'Masern, Mumps, Röteln, 2. Dosis'], ['va2', 'Windpocken, 2. Dosis']] },
  { id: 'i5j', name: '5 bis 6 Jahre', ab: ['m', 60], bisM: 84, dosen: [['td1', 'Auffrischung Tetanus, Diphtherie, Keuchhusten']] }
];
const MEILENSTEINE = ['Erstes Lächeln', 'Lacht laut', 'Hält den Kopf', 'Dreht sich', 'Erster Brei', 'Erster Zahn', 'Sitzt allein', 'Robbt oder krabbelt', 'Winkt', 'Zieht sich hoch', 'Steht frei', 'Erste Schritte', 'Erstes Wort', 'Sagt Mama', 'Sagt Papa', 'Trinkt aus dem Becher', 'Isst mit dem Löffel', 'Schläft durch', 'Erste Haare geschnitten', 'Erste Schuhe', 'Erster Satz', 'Ohne Windel'];

/* Geburtstag + n Monate; gibt es den Tag nicht (31. → Februar), gilt der letzte Tag des Monats */
function plusMonate(n) {
  const l = new Date(GEBURT.getFullYear(), GEBURT.getMonth() + n + 1, 0).getDate();
  return new Date(GEBURT.getFullYear(), GEBURT.getMonth() + n, Math.min(GEBURT.getDate(), l));
}
const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/* „3. Lebensmonat“ beginnt mit 2 vollendeten Monaten; der Tag der Geburt ist der 1. Lebenstag */
function fenster([einheit, von, bis]) {
  if (einheit === 'T') return [plusTage(GEBURT, von - 1), plusTage(GEBURT, bis - 1)];
  if (einheit === 'W') return [plusTage(GEBURT, (von - 1) * 7), plusTage(GEBURT, bis * 7 - 1)];
  const ganz = Math.floor(bis);
  return [plusMonate(von - 1), plusTage(plusMonate(ganz), (bis > ganz ? 14 : 0) - 1)];
}
const eintrag = id => state.vorsorge[id] || {};
function vorsorgeListe() {
  if (!GEBURT) return [];
  const u = U_TERMINE.map(x => {
    const [von, bis] = fenster(x.z), [tvon, tbis] = x.t ? fenster(x.t) : [von, bis];
    return { ...x, art: 'u', von, bis, tvon, tbis, ok: !!eintrag(x.id).datum };
  });
  const i = IMPF_TERMINE.map(x => {
    const von = x.ab[0] === 'w' ? plusTage(GEBURT, x.ab[1] * 7) : plusMonate(x.ab[1]);
    const bis = plusTage(x.ab[0] === 'w' ? plusTage(von, 14) : plusMonate(x.bisM || x.ab[1] + 1), -1);
    const d = eintrag(x.id).dosen || {}, pflicht = x.dosen.filter(y => !y[2]);
    return { ...x, art: 'i', von, bis, tvon: von, tbis: bis, ok: pflicht.every(y => d[y[0]]), fertig: x.dosen.filter(y => d[y[0]]).length };
  });
  return [...u, ...i].sort((a, b) => a.von - b.von);
}
/* Stand: ok, jetzt (Zeitfenster offen), bald (in 6 Wochen), spaeter, vorbei */
function stand(v) {
  const t = heute();
  if (v.ok) return 'ok';
  if (t > v.tbis) return 'vorbei';
  if (t >= v.von) return 'jetzt';
  return tageBis(v.von) <= 42 ? 'bald' : 'spaeter';
}
const vTitel = v => v.art === 'u' ? v.name + '-Untersuchung' : 'Impfung mit ' + v.name.replace('Monate', 'Monaten').replace('Jahre', 'Jahren');
const langDatum = d => d.getDate() + '. ' + d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', '') + ' ' + d.getFullYear();
const spanne = (a, b) => a.getTime() === b.getTime() ? langDatum(a) : (a.getFullYear() === b.getFullYear() ? langDatum(a).replace(/ \d{4}$/, '') : langDatum(a)) + ' bis ' + langDatum(b);
const naechsteVorsorge = () => {
  const l = vorsorgeListe().filter(v => ['jetzt', 'bald', 'spaeter'].includes(stand(v)));
  const t = iso(heute()), mitTermin = l.filter(v => (eintrag(v.id).termin || '') >= t).sort((a, b) => eintrag(a.id).termin.localeCompare(eintrag(b.id).termin));
  return mitTermin[0] || l[0] || null;
};
function vorsorgeKarte(v) {
  const e = eintrag(v.id), s = stand(v);
  const pill = { ok: ['erledigt', 'ok'], jetzt: ['jetzt', 'today'], bald: ['in ' + tageBis(v.von) + (tageBis(v.von) === 1 ? ' Tag' : ' Tagen'), ''], spaeter: ['', ''], vorbei: ['offen?', ''] }[s];
  const termin = e.termin && s !== 'ok' ? 'Termin am ' + langDatum(new Date(e.termin + 'T00:00')) + (e.zeit ? ', ' + e.zeit + ' Uhr' : '') : '';
  const unter = s === 'ok' ? (e.datum && e.datum !== '1' ? 'am ' + langDatum(new Date(e.datum + 'T00:00')) : (v.art === 'i' ? v.dosen.length === 1 ? v.dosen[0][1] : 'alle Impfungen' : v.worum))
    : termin || spanne(v.von, v.bis);
  const extra = s === 'ok' ? '' : '<div class="cm">' + esc(v.art === 'u' ? v.worum : v.dosen.map(d => d[1].replace(/, \d\. Dosis/, '')).join(' · ')) + '</div>';
  return '<button class="card vk ' + s + '" data-vs="' + v.id + '"><span class="vico ' + v.art + '">' + (v.art === 'u' ? esc(v.name) : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4l6 6M17 7l-8.5 8.5a2 2 0 01-1 .5L5 17l1-2.5a2 2 0 01.5-1L15 5M5 17l-2 4M10 9l3 3"/></svg>') + '</span>' +
    '<span class="cbody"><span class="ct">' + esc(vTitel(v)) + '</span><span class="cm' + (termin ? ' fest' : '') + '">' + esc(unter) + '</span>' + extra + '</span>' +
    (pill[0] ? '<span class="pill ' + pill[1] + '">' + (s === 'ok' ? '✓ ' : '') + pill[0] + '</span>' : '') + '</button>';
}
const bindVorsorge = () => document.querySelectorAll('[data-vs]').forEach(b => b.addEventListener('click', () => vorsorgeSheet(b.dataset.vs)));

function vorsorgeSheet(id) {
  const v = vorsorgeListe().find(x => x.id === id); if (!v) return;
  const e = eintrag(id), dosen = { ...(e.dosen || {}) }, s = stand(v);
  openSheet('<h2>' + esc(vTitel(v)) + '</h2>' +
    '<p class="hint">' + esc(spanne(v.von, v.bis)) + (v.art === 'u' && v.t ? '<br>Spätestens möglich bis ' + esc(langDatum(v.tbis)) + '.' : '') + '</p>' +
    (s === 'vorbei' ? '<p class="vhinweis">' + (v.art === 'u' ? 'Der Zeitraum ist vorbei. War der Termin schon, hak ihn einfach ab. Sonst bitte in der Praxis nachfragen.' : v.dosen.every(x => x[0].startsWith('ro')) ? 'Der empfohlene Zeitpunkt ist vorbei. Schaut im Impfpass nach. Gegen Rotaviren wird nur in den ersten Lebensmonaten geimpft, je nach Impfstoff bis 24 oder 32 Wochen.' : 'Der empfohlene Zeitpunkt ist vorbei. Schaut im Impfpass nach. Fehlt etwas, fragt in der Praxis, ob ihr es nachholen könnt.') + '</p>' : '') +
    (v.art === 'i' ? '<div class="sec">Was geimpft wurde</div><div class="dosen">' + v.dosen.map(d => '<label><input type="checkbox" data-dosis="' + d[0] + '"' + (dosen[d[0]] ? ' checked' : '') + '><span>' + esc(d[1]) + (d[2] ? '<small>' + esc(d[2]) + '</small>' : '') + '</span></label>').join('') + '</div>' : '') +
    '<div class="sec">Termin</div><div class="btnrow"><div><label class="f" for="vTermin">Tag</label><input id="vTermin" type="date" value="' + esc(e.termin || '') + '"></div><div><label class="f" for="vZeit">Uhrzeit</label><input id="vZeit" type="time" value="' + esc(e.zeit || '') + '"></div></div>' +
    '<label class="f" for="vNotiz">Notiz</label><textarea id="vNotiz" maxlength="500" placeholder="z. B. Fragen an die Praxis, Gewicht, Größe">' + esc(e.notiz || '') + '</textarea>' +
    (v.art === 'u' ? '<button class="btn primary" id="vOk">' + (v.ok ? 'Wieder als offen zeigen' : 'War schon, abhaken') + '</button>' : '') +
    '<button class="btn' + (v.art === 'i' ? ' primary' : '') + '" id="vSpeichern">Speichern</button>' +
    (v.ok ? '' : '<button class="btn" id="vKal">In den Handy-Kalender</button>') +
    '<button class="btn" id="vZu">Abbrechen</button>', () => {
    const sichern = datum => {
      const neu = { termin: $('#vTermin').value, zeit: $('#vZeit').value, notiz: $('#vNotiz').value.trim(), datum };
      if (v.art === 'i') neu.dosen = Object.fromEntries([...document.querySelectorAll('[data-dosis]')].filter(c => c.checked).map(c => [c.dataset.dosis, dosen[c.dataset.dosis] || iso(heute())]));
      Object.keys(neu).forEach(k => { if (!neu[k] || (k === 'dosen' && !Object.keys(neu[k]).length)) delete neu[k]; });
      if (Object.keys(neu).length) state.vorsorge[id] = neu; else delete state.vorsorge[id];
      save();
    };
    // Abgehakt am Termintag, wenn der schon war; liegt das Zeitfenster zurück und fehlt ein Termin, bleibt das Datum offen
    const erledigtAm = () => { const t = $('#vTermin').value; return t && t <= iso(heute()) ? t : s === 'vorbei' ? '1' : iso(heute()); };
    if ($('#vOk')) $('#vOk').onclick = async () => { const war = v.ok; sichern(war ? '' : erledigtAm()); if (!war) await gespeichert('#vOk'); closeSheet(); go(tab, true); toast(war ? v.name + ' ist wieder offen' : v.name + ' abgehakt'); };
    $('#vSpeichern').onclick = async () => { sichern(e.datum || ''); await gespeichert('#vSpeichern'); closeSheet(); go(tab, true); toast('Gespeichert'); };
    if ($('#vKal')) $('#vKal').onclick = () => {
      sichern(e.datum || '');
      const { termin, zeit } = eintrag(id);
      const t0 = heute(), vor = plusTage(v.von, -28), merk = vor > t0 ? vor : plusTage(t0, 1);
      const eintr = termin
        ? { titel: vTitel(v), start: new Date(termin + 'T' + (zeit || '00:00')), ganztags: !zeit, minuten: 45, alarme: zeit ? [1440, 120] : [-480] }
        : { titel: 'Termin vereinbaren: ' + vTitel(v), start: new Date(merk.getFullYear(), merk.getMonth(), merk.getDate(), 9), alarme: [0], notiz: 'Zeitraum: ' + spanne(v.von, v.bis) };
      kalenderTermine([{ ...eintr, uid: 'meinbaby-' + id }], v.name);
      if (!termin) toast('Erinnerung zum Terminmachen am ' + langDatum(merk));
    };
    $('#vZu').onclick = closeSheet;
  });
}

/* Alter an einem Tag: „7 Monate, 12 Tage“ */
function alterAm(isoTag) {
  if (!GEBURT) return '';
  const d = new Date(isoTag + 'T00:00'); if (d < GEBURT) return '';
  let n = (d.getFullYear() - GEBURT.getFullYear()) * 12 + d.getMonth() - GEBURT.getMonth();
  if (plusMonate(n) > d) n--;
  const tage = Math.round((d - plusMonate(n)) / 86400000), j = Math.floor(n / 12), m = n % 12, w = (z, a, b) => z + ' ' + (z === 1 ? a : b);
  return [j && w(j, 'Jahr', 'Jahre'), m && w(m, 'Monat', 'Monate'), !j && tage && w(tage, 'Tag', 'Tage')].filter(Boolean).join(', ') || 'am Tag der Geburt';
}
let wachsenTeil = 'vorsorge';
function renderWachsen() {
  let h = '<div class="seg zwei"><button data-wt="vorsorge" class="' + (wachsenTeil === 'vorsorge' ? 'on' : '') + '">Vorsorge</button><button data-wt="meilen" class="' + (wachsenTeil === 'meilen' ? 'on' : '') + '">Meilensteine</button></div>';
  h += wachsenTeil === 'vorsorge' ? vorsorgeHtml() : meilenHtml();
  $('#view').innerHTML = h;
  $('#fab').hidden = wachsenTeil !== 'meilen';
  document.querySelectorAll('[data-wt]').forEach(b => b.addEventListener('click', () => { wachsenTeil = b.dataset.wt; renderWachsen(); einblenden(); }));
  bindVorsorge();
  document.querySelectorAll('[data-ms]').forEach(b => b.addEventListener('click', () => meilenSheet(b.dataset.ms)));
  document.querySelectorAll('[data-msneu]').forEach(b => b.addEventListener('click', () => meilenSheet(null, b.dataset.msneu)));
  if ($('#vAlle')) $('#vAlle').onclick = alleAbhaken;
  if ($('#zuMehr')) $('#zuMehr').onclick = () => go('mehr');
}
const ohneGeburt = was => '<div class="empty"><div class="big">🎂</div><p>Tragt zuerst den Geburtstag ein,<br>dann ' + was + '.</p><button class="btn primary" id="zuMehr">Zum Geburtstag</button></div>';
function vorsorgeHtml() {
  if (!GEBURT) return ohneGeburt('rechnet die App alle Untersuchungen und Impftermine aus');
  const l = vorsorgeListe(), g = k => l.filter(v => k.includes(stand(v)));
  const jetzt = g(['jetzt', 'bald']), vorbei = g(['vorbei']), spaeter = g(['spaeter']), ok = g(['ok']);
  const block = (t, x) => x.length ? '<div class="sec">' + t + ' <em>' + x.length + '</em></div>' + x.map(vorsorgeKarte).join('') : '';
  return '<div class="fort"><b>' + ok.length + ' von ' + l.length + '</b><span>Terminen erledigt</span><i><u style="width:' + ok.length / l.length * 100 + '%"></u></i></div>' +
    block('Jetzt dran', jetzt) +
    (vorbei.length ? '<div class="sec">Schon gewesen? <em>' + vorbei.length + '</em></div><p class="hint">Diese Zeiträume sind vorbei. Was im gelben Heft und im Impfpass steht, könnt ihr abhaken.</p>' +
      (vorbei.length > 1 ? '<button class="btn" id="vAlle">Alle ' + vorbei.length + ' waren schon</button>' : '') + vorbei.map(vorsorgeKarte).join('') : '') +
    block('Kommt später', spaeter) +
    (ok.length ? '<details class="jahr"><summary>Erledigt <span>' + ok.length + '</span></summary>' + ok.map(vorsorgeKarte).join('') + '</details>' : '') +
    '<p class="quelle"><b>Gut zu wissen:</b> Die App rechnet nur nach dem allgemeinen Kalender. Was für euer Kind gilt, sagt die Kinderarztpraxis. Frühgeborene bekommen mit 3 Monaten eine zusätzliche Sechsfach- und Pneumokokken-Impfung. Den RSV-Schutz im ersten Winter besprecht ihr ebenfalls dort.<br>' + VORSORGE_STAND + '.</p>';
}
function alleAbhaken() {
  const l = vorsorgeListe().filter(v => stand(v) === 'vorbei');
  if (!confirm('Alle ' + l.length + ' vergangenen Termine abhaken? Bitte nur, wenn sie wirklich stattgefunden haben.')) return;
  const vorher = JSON.stringify(state.vorsorge);
  l.forEach(v => {
    const e = { ...eintrag(v.id) };
    if (v.art === 'u') e.datum = e.termin || '1'; else e.dosen = { ...Object.fromEntries(v.dosen.filter(d => !d[2]).map(d => [d[0], '1'])), ...e.dosen };
    state.vorsorge[v.id] = e;
  });
  save(); renderWachsen(); toast(l.length + ' Termine abgehakt', 'Rückgängig', () => { state.vorsorge = JSON.parse(vorher); save(); go(tab, true); });
}
function meilenHtml() {
  const l = [...state.meilensteine].sort((a, b) => b.datum.localeCompare(a.datum));
  const offen = MEILENSTEINE.filter(t => !l.some(m => m.titel === t));
  return (l.length ? '<ol class="strahl">' + l.map(m => '<li><button data-ms="' + esc(m.id) + '"><b>' + esc(m.titel) + '</b><span class="cm">' + esc(langDatum(new Date(m.datum + 'T00:00'))) + '</span>' + (alterAm(m.datum) ? '<span class="alter">' + esc(alterAm(m.datum)) + '</span>' : '') + (m.notiz ? '<span class="mn">' + esc(m.notiz) + '</span>' : '') + '</button></li>').join('') + '</ol>'
    : '<div class="empty"><div class="big">👣</div><p>Haltet fest, was zum ersten Mal klappt.<br>Das Alter rechnet die App dazu.</p></div>') +
    (offen.length ? '<div class="sec">Antippen und Datum eintragen</div><div class="vorschlaege">' + offen.map(t => '<button data-msneu="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div><p class="hint">Jedes Kind hat sein eigenes Tempo. Die Reihenfolge ist kein Plan.</p>' : '');
}
function meilenSheet(id, vorgabe) {
  const m = id ? state.meilensteine.find(x => x.id === id) : null;
  openSheet('<h2>' + (m ? 'Meilenstein bearbeiten' : 'Neuer Meilenstein') + '</h2>' +
    '<label class="f" for="mTitel">Was hat geklappt?</label><input id="mTitel" maxlength="80" placeholder="z. B. Erste Schritte" value="' + esc(m ? m.titel : vorgabe || '') + '">' +
    '<label class="f" for="mDatum">Wann?</label><input id="mDatum" type="date" max="' + iso(heute()) + '" value="' + esc(m ? m.datum : iso(heute())) + '"><p class="hint" id="mAlter"></p>' +
    '<label class="f" for="mNotiz">Wie war das? (freiwillig)</label><textarea id="mNotiz" maxlength="500" placeholder="z. B. im Garten, direkt zu Oma">' + esc(m ? m.notiz || '' : '') + '</textarea>' +
    '<button class="btn primary" id="mOk">Speichern</button>' + (m ? '<button class="btn danger" id="mWeg">Löschen</button>' : '') + '<button class="btn" id="mZu">Abbrechen</button>', () => {
    const zeig = () => { const a = $('#mDatum').value && alterAm($('#mDatum').value); $('#mAlter').textContent = a ? 'Alter: ' + a : ''; };
    $('#mDatum').oninput = zeig; zeig();
    $('#mOk').onclick = async () => {
      const titel = $('#mTitel').value.trim(), datum = $('#mDatum').value;
      if (!titel) { toast('Bitte eintragen, was geklappt hat.'); return; }
      if (!datum || datum > iso(heute()) || (GEBURT && datum < state.geburt)) { toast('Das Datum liegt zwischen Geburt und heute.'); return; }
      const neu = { titel, datum, notiz: $('#mNotiz').value.trim() };
      if (m) Object.assign(m, neu); else state.meilensteine.push({ id: uid(), ...neu });
      save(); await gespeichert('#mOk'); closeSheet(); go(tab, true); toast('Meilenstein gespeichert');
    };
    if (m) $('#mWeg').onclick = () => {
      if (!confirm('Diesen Meilenstein löschen?')) return;
      state.meilensteine = state.meilensteine.filter(x => x !== m); save(); closeSheet(); go(tab, true);
      toast('Meilenstein gelöscht', 'Rückgängig', () => { state.meilensteine.push(m); save(); go(tab, true); });
    };
    $('#mZu').onclick = closeSheet;
    if (!m && !vorgabe) $('#mTitel').focus();
  });
}
