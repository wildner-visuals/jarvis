'use strict';
/* Finanzrechner – alle Daten bleiben lokal im Browser (localStorage). Keine externen Requests. */

const KEY = 'finanzrechner.v1';
const TYPES = { income: 'Einnahme', fix: 'Fixkosten', abo: 'Abo', rate: 'Rate / Kredit', sparen: 'Sparen', variabel: 'Variabel' };
const FIXED_TYPES = ['fix', 'abo', 'rate'];
const CATS = ['Wohnen', 'Energie & Medien', 'Mobilität', 'Versicherung', 'Lebensmittel', 'Abos', 'Kredite & Raten', 'Sparen', 'Freizeit', 'Sonstiges'];
const COLORS = ['#0f9488', '#2f6fe0', '#8a6250', '#7c5ce0', '#16a34a', '#b8509a', '#d04545', '#1497b8', '#7d9a2e', '#64748b'];
const INTERVALS = { monthly: ['Monatlich', 1], quarterly: ['Vierteljährlich', 3], yearly: ['Jährlich', 12] };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ---------- Hilfsfunktionen ---------- */
const $ = (s, r = document) => r.querySelector(s);
const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const fmt = n => eur.format(Math.abs(n) < 0.005 ? 0 : n);
const pctf = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 0 });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const round2 = n => Math.round(n * 100) / 100;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const nowMonth = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const shiftMonth = (m, delta) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + delta, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const monthName = m => { const [y, mo] = m.split('-').map(Number); return new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' }).format(new Date(y, mo - 1, 1)); };
const monthKurz = m => { const [y, mo] = m.split('-').map(Number); return new Intl.DateTimeFormat('de-DE', { month: 'short', year: 'numeric' }).format(new Date(y, mo - 1, 1)); };
const monthShort = (y, i) => new Intl.DateTimeFormat('de-DE', { month: 'short' }).format(new Date(y, i, 1));
// „1.234“ ohne Komma ist auf Deutsch eintausendzweihundertvierunddreißig, nicht 1,23
const parseAmount = s => { const str = String(s).trim().replace(/[\s€]/g, ''); const n = Number(str.includes(',') || /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(str) ? str.replace(/\./g, '').replace(',', '.') : str); return str !== '' && isFinite(n) ? n : NaN; };
const signCls = n => (n > 0.004 ? 'pos' : n < -0.004 ? 'neg' : '');
const numStr = n => String(n).replace('.', ',');

/* ---------- Daten ---------- */
function cleanEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const amount = Number(e.amount);
  if (!isFinite(amount) || amount < 0 || amount > 1e9) return null;
  return {
    id: String(e.id || uid()).slice(0, 40),
    person: ['p1', 'p2', 'joint'].includes(e.person) ? e.person : 'joint',
    name: String(e.name || '').slice(0, 80),
    amount: round2(amount),
    type: has(TYPES, e.type) ? e.type : 'fix',
    category: CATS.includes(e.category) ? e.category : 'Sonstiges',
    interval: has(INTERVALS, e.interval) ? e.interval : 'monthly',
    from: MONTH_RE.test(e.from) ? e.from : '',
    to: MONTH_RE.test(e.to) ? e.to : '',
    note: String(e.note || '').slice(0, 200),
    day: Number.isInteger(Number(e.day)) && e.day >= 1 && e.day <= 31 ? Number(e.day) : 0,       // Tag der Abbuchung, 0 = offen
    dueMonth: Number.isInteger(Number(e.dueMonth)) && e.dueMonth >= 1 && e.dueMonth <= 12 ? Number(e.dueMonth) : 0   // nur bei viertel-/jährlich
  };
}
function cleanGoal(g) {
  if (!g || typeof g !== 'object') return null;
  const target = Number(g.target), saved = Number(g.saved);
  if (!isFinite(target) || target < 0 || !isFinite(saved)) return null;
  return { id: String(g.id || uid()).slice(0, 40), name: String(g.name || '').slice(0, 80), target: round2(target), saved: round2(saved) };
}
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function cleanTx(t) {
  if (!t || typeof t !== 'object') return null;
  const a = Number(t.amount), d = String(t.date || '');
  if (!isFinite(a) || a <= 0 || a > 1e9 || !DATE_RE.test(d) || isNaN(Date.parse(d))) return null;
  return {
    id: String(t.id || uid()).slice(0, 40), date: d, amount: round2(a),
    kind: t.kind === 'income' ? 'income' : 'expense',
    person: ['p1', 'p2', 'joint'].includes(t.person) ? t.person : 'joint',
    shop: String(t.shop || '').slice(0, 80),
    category: CATS.includes(t.category) ? t.category : 'Sonstiges',
    budgetId: String(t.budgetId || '').slice(0, 40), note: String(t.note || '').slice(0, 200)
  };
}
const todayStr = () => { const d = new Date(); return nowMonth() + '-' + String(d.getDate()).padStart(2, '0'); };
const isoOr = v => (typeof v === 'string' && !isNaN(Date.parse(v)) ? v : '');
function cleanMsg(m) {
  if (!m || typeof m !== 'object') return null;
  const text = String(m.text || '').trim().slice(0, 1000);
  if (!text) return null;
  return { id: String(m.id || uid()).slice(0, 40), from: m.from === 'p2' ? 'p2' : 'p1', at: isoOr(m.at) || new Date().toISOString(), text };
}
function cleanNote(n) {
  if (!n || typeof n !== 'object') return null;
  return { id: String(n.id || uid()).slice(0, 40), by: n.by === 'p2' ? 'p2' : 'p1', shared: !!n.shared, title: String(n.title || '').slice(0, 80), body: String(n.body || '').slice(0, 5000), updated: isoOr(n.updated) || new Date().toISOString() };
}
function cleanState(d) {
  const s = d && typeof d === 'object' ? d : {};
  const st = s.settings && typeof s.settings === 'object' ? s.settings : {};
  const nm = Array.isArray(st.names) ? st.names : [];
  const pct = Number(st.p1pct);
  return {
    app: 'finanzrechner', version: 2,
    settings: {
      names: [String(!nm[0] || nm[0] === 'Person 1' ? 'Pan' : nm[0]).slice(0, 20), String(!nm[1] || nm[1] === 'Person 2' ? 'Tinkerbell' : nm[1]).slice(0, 20)],
      mode: ['half', 'income', 'custom'].includes(st.mode) ? st.mode : 'half',
      p1pct: isFinite(pct) ? Math.min(100, Math.max(0, Math.round(pct))) : 50
    },
    entries: (Array.isArray(s.entries) ? s.entries : []).map(cleanEntry).filter(Boolean),
    goals: (Array.isArray(s.goals) ? s.goals : []).map(cleanGoal).filter(Boolean),
    txs: (Array.isArray(s.txs) ? s.txs : []).map(cleanTx).filter(Boolean),
    lastBackup: typeof s.lastBackup === 'string' && !isNaN(Date.parse(s.lastBackup)) ? s.lastBackup : '',
    messages: (Array.isArray(s.messages) ? s.messages : []).map(cleanMsg).filter(Boolean).slice(-300),
    notes: (Array.isArray(s.notes) ? s.notes : []).map(cleanNote).filter(Boolean).slice(0, 100),
    seen: { p1: isoOr(s.seen && s.seen.p1), p2: isoOr(s.seen && s.seen.p2) }
  };
}
let storageOk = true;
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return cleanState(JSON.parse(raw)); } catch (e) { storageOk = false; }
  return cleanState({});
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; window.Cloud && Cloud.queuePush(); } catch (e) { storageOk = false; setTimeout(() => toast('Speichern nicht möglich – bitte Backup exportieren!'), 0); }   // nach der Erfolgsmeldung
}
let state = load();
const ui = { tab: 'overview', month: nowMonth(), filter: 'all', search: '', cal: 'abo', calDay: 0, calMonth: '' };
/* Wer ist angemeldet? Pan = p1, Tinkerbell = p2 (Login-Name aus cloud.js) */
const me = () => (String(window.Cloud ? Cloud.user() : '').toLowerCase().startsWith('tinkerbell') ? 'p2' : 'p1');
const other = p => (p === 'p1' ? 'p2' : 'p1');
const who = p => state.settings.names[p === 'p1' ? 0 : 1];
const unreadCount = () => { const m = me(); return state.messages.filter(x => x.from !== m && x.at > (state.seen[m] || '')).length; };

/* ---------- Berechnung ---------- */
const active = (e, m) => (!e.from || e.from <= m) && (!e.to || e.to >= m);
const monthly = e => e.amount / INTERVALS[e.interval][1];
function calcMonth(m) {
  const z = () => ({ inc: 0, exp: 0, sav: 0, fix: 0, xinc: 0, xexp: 0 });
  const own = { p1: z(), p2: z(), joint: z() };
  const cats = {}, budgets = [];
  for (const e of state.entries) {
    if (!active(e, m)) continue;
    const v = monthly(e), b = own[e.person];
    if (e.type === 'income') b.inc += v;
    else {
      b.exp += v; if (e.type === 'sparen') b.sav += v; if (FIXED_TYPES.includes(e.type)) b.fix += v;
      cats[e.category] = (cats[e.category] || 0) + v;
      if (e.type === 'variabel') budgets.push({ e, budget: v, spent: 0 });
    }
  }
  /* Echte Buchungen: auf Budget gebucht = verbraucht das Budget (Mehrbetrag zählt extra), ohne Budget = Extra */
  const bmap = {}; budgets.forEach(b => { bmap[b.e.id] = b; });
  let hasTx = false;
  for (const t of state.txs) {
    if (t.date.slice(0, 7) !== m) continue;
    hasTx = true;
    if (t.kind === 'income') own[t.person].xinc += t.amount;
    else if (bmap[t.budgetId]) bmap[t.budgetId].spent += t.amount;
    else { own[t.person].xexp += t.amount; cats[t.category] = (cats[t.category] || 0) + t.amount; }
  }
  for (const b of budgets) {
    const over = Math.max(0, b.spent - b.budget);
    if (over > 0) { own[b.e.person].xexp += over; cats[b.e.category] = (cats[b.e.category] || 0) + over; }
  }
  let f1 = 0.5;
  if (state.settings.mode === 'income') { const t = own.p1.inc + own.p2.inc; f1 = t > 0 ? own.p1.inc / t : 0.5; }
  else if (state.settings.mode === 'custom') f1 = state.settings.p1pct / 100;
  const mk = (p, f) => {
    const o = own[p], j = own.joint;
    const pInc = o.inc + j.inc * f, pExp = o.exp + j.exp * f, xInc = o.xinc + j.xinc * f, xExp = o.xexp + j.xexp * f;
    return { share: f, jInc: (j.inc + j.xinc) * f, jExp: (j.exp + j.xexp) * f, inc: pInc + xInc, exp: pExp + xExp,
      planRest: pInc - pExp, sav: o.sav + j.sav * f, fix: o.fix + j.fix * f, rest: pInc + xInc - pExp - xExp };
  };
  const p1 = mk('p1', f1), p2 = mk('p2', 1 - f1);
  const jt = own.joint;
  return { p1, p2, joint: { inc: jt.inc + jt.xinc, exp: jt.exp + jt.xexp }, cats, budgets, hasTx,
    inc: p1.inc + p2.inc, exp: p1.exp + p2.exp, sav: p1.sav + p2.sav, fix: p1.fix + p2.fix,
    rest: p1.rest + p2.rest, planRest: p1.planRest + p2.planRest, f1 };
}

/* Echte Abbuchungen eines Monats: voller Betrag am Tag der Abbuchung, nicht auf Monate verteilt.
   Vierteljährlich und jährlich richten sich nach dem Abbuchungsmonat, sonst nach „Gültig ab“. */
function abbuchungen(m, alle) {
  const [y, mo] = m.split('-').map(Number), letzter = new Date(y, mo, 0).getDate();
  const mit = [], offen = [];
  for (const e of state.entries) {
    if (!(alle ? FIXED_TYPES.includes(e.type) : e.type === 'abo') || !active(e, m)) continue;
    const schritt = INTERVALS[e.interval][1], basis = e.dueMonth || (e.from ? Number(e.from.slice(5)) : 0);
    if (schritt > 1 && !basis) { offen.push(e); continue; }
    if (schritt > 1 && (((mo - basis) % schritt) + schritt) % schritt !== 0) continue;
    if (!e.day) offen.push(e); else mit.push({ e, tag: Math.min(e.day, letzter) });
  }
  return { mit: mit.sort((a, b) => a.tag - b.tag || b.e.amount - a.e.amount), offen, letzter };
}

/* ---------- UI-Helfer ---------- */
let toastT;
// Hinweis unten; mit undo gibt es einen Knopf „Rückgängig“ (bleibt dann länger stehen)
function toast(msg, undo) {
  const t = $('#toast'); t.textContent = msg;
  // Ein offenes Fenster liegt über der ganzen Seite: dann gehört der Hinweis in das Fenster, sonst sieht man ihn nicht
  const ort = $('#dlg').open ? $('#dlg') : document.body; if (t.parentElement !== ort) ort.append(t);
  if (undo) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Rückgängig';
    b.addEventListener('click', () => { clearTimeout(toastT); t.classList.remove('show'); undo(); }, { once: true });
    t.append(b);
  }
  t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), undo ? 6000 : 2600);
}
// Löschen mit „Rückgängig“: das Element kommt an seine alte Stelle zurück
function removeWithUndo(list, id, what) {
  const i = state[list].findIndex(x => x.id === id); if (i < 0) return;
  const [gone] = state[list].splice(i, 1); save(); render();
  toast(what + ' gelöscht', () => { state[list].splice(Math.min(i, state[list].length), 0, gone); save(); render(); toast('Wiederhergestellt'); });
}
const names = () => state.settings.names;
const personLabel = p => p === 'joint' ? 'Gemeinsam' : names()[p === 'p1' ? 0 : 1];
const signed = e => (e.type === 'income' ? 1 : -1) * monthly(e);

function donut(cats) {
  const arr = CATS.map((c, i) => [c, cats[c] || 0, COLORS[i]]).filter(x => x[1] > 0.004).sort((a, b) => b[1] - a[1]);
  const tot = arr.reduce((s, x) => s + x[1], 0);
  if (!tot) return '<p class="mute">Keine Ausgaben in diesem Monat.</p>';
  let off = 0;
  const seg = arr.map(([c, v, col]) => { const len = v / tot * 100; const s = `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${col}" stroke-width="6" stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${25 - off}"><title>${esc(c)}</title></circle>`; off += len; return s; }).join('');
  const legend = arr.map(([c, v, col]) => `<li><i style="background:${col}"></i>${esc(c)}<b>${fmt(v)} · ${pctf.format(v / tot)}</b></li>`).join('');
  return `<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="Ausgaben nach Kategorie">${seg}<text x="21" y="20.5" text-anchor="middle" font-size="3.4" fill="currentColor">Ausgaben</text><text x="21" y="25" text-anchor="middle" font-size="3.4" font-weight="700" fill="currentColor">${fmt(tot)}</text></svg><ul class="legend">${legend}</ul>`;
}

/* ---------- Ansichten ---------- */
/* Wie viel vom Einkommen ist schon weg? Ein Balken sagt das schneller als zwei Beträge. */
function verplant(c) {
  if (!(c.inc > 0)) return '';
  const q = c.exp / c.inc;
  return `<div class="hbalken" role="img" aria-label="${pctf.format(q)} der Einnahmen verplant"><i style="width:${Math.min(100, Math.max(0, q * 100))}%"></i></div>
    <div class="htext"><span>${pctf.format(q)} verplant</span><span>${q > 1.0004 ? 'über den Einnahmen' : pctf.format(Math.max(0, 1 - Math.round(q * 100) / 100)) + ' frei'}</span></div>`;
}
function viewOverview() {
  if (!state.entries.length && !state.txs.length) return emptyState();
  const m = ui.month, c = calcMonth(m);
  const [n1, n2] = names().map(esc);
  const days = state.lastBackup ? (Date.now() - Date.parse(state.lastBackup)) / 864e5 : Infinity;
  let h = '';
  if (!storageOk) h += `<div class="banner"><span>Speicher im Browser nicht verfügbar – Änderungen gehen verloren. Bitte Backup exportieren.</span></div>`;
  if (days > 30) h += `<div class="banner"><span>${state.lastBackup ? 'Letztes Backup vor ' + Math.floor(days) + ' Tagen.' : 'Noch kein Backup erstellt.'}</span><button class="btn" data-act="export">Jetzt sichern</button></div>`;
  const person = (p, n) => `<div class="card"><h2>${n}</h2><div class="big ${signCls(p.rest)}">${fmt(p.rest)}</div><div class="small mute">verbleibt im Monat</div>
    <div class="row"><span>Einnahmen</span><span>${fmt(p.inc)}</span></div>
    <div class="row"><span>Ausgaben</span><span>${fmt(-p.exp)}</span></div>
    <div class="row"><span class="small">davon Anteil Gemeinsam (${pctf.format(p.share)})</span><span class="small">${fmt(p.jInc - p.jExp)}</span></div>
    <div class="row"><span class="small">davon Sparen</span><span class="small">${fmt(p.sav)}</span></div></div>`;
  h += '<div class="actions" style="margin:0 0 12px"><button class="btn primary" data-act="newtx">+ Ausgabe buchen</button><button class="btn" data-act="receipt">Beleg einlesen</button></div>';
  h += `<div class="card haupt"><h2>Haushalt gesamt · ${esc(monthName(m))}</h2><div class="big ${signCls(c.rest)}">${fmt(c.rest)}</div><div class="small mute">${c.hasTx ? 'Prognose inkl. Buchungen · Plan-Rest ' + fmt(c.planRest) : 'Saldo (Einnahmen − Ausgaben)'}</div>${verplant(c)}
    <div class="row"><span>Einnahmen</span><span>${fmt(c.inc)}</span></div><div class="row"><span>Ausgaben</span><span>${fmt(-c.exp)}</span></div>
    <div class="row"><span>Sparquote</span><span>${c.inc > 0 ? pctf.format(c.sav / c.inc) : '–'}</span></div>
    <div class="row"><span>Fixkostenquote</span><span>${c.inc > 0 ? pctf.format(c.fix / c.inc) : '–'}</span></div></div>`;
  h += budgetsCard(c, false);
  h += `<div class="grid2 stack">${person(c.p1, n1)}${person(c.p2, n2)}</div>`;
  h += `<div class="card"><h2>Gemeinsamer Topf</h2><div class="row"><span>Einnahmen</span><span>${fmt(c.joint.inc)}</span></div><div class="row"><span>Ausgaben</span><span>${fmt(-c.joint.exp)}</span></div>
    <div class="small mute">Aufteilung: ${esc(splitText())}</div></div>`;
  h += `<div class="card"><h2>Ausgaben nach Kategorie</h2>${donut(c.cats)}</div>`;
  h += compareCard(c, m);
  return h;
}
/* Vergleich mit dem Vormonat je Kategorie, größte Veränderung zuerst */
function compareCard(c, m) {
  const vm = shiftMonth(m, -1), v = calcMonth(vm);
  if (!Object.values(v.cats).some(x => x > 0.004)) return '';
  const zeilen = CATS.map((k, i) => ({ k, col: COLORS[i], a: c.cats[k] || 0, b: v.cats[k] || 0 })).filter(x => x.a > 0.004 || x.b > 0.004)
    .map(x => ({ ...x, d: x.a - x.b })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d) || y.a - x.a);
  const max = Math.max(...zeilen.map(x => Math.max(x.a, x.b))), sum = c.exp - v.exp;
  const diff = d => Math.abs(d) < 0.5 ? '<span class="vdiff mute">gleich</span>' : `<span class="vdiff ${d > 0 ? 'neg' : 'pos'}">${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d))}</span>`;
  return `<div class="card vergleich"><h2>Vergleich mit ${esc(monthName(vm).split(' ')[0])}</h2>
    <p class="vsatz">${Math.abs(sum) < 0.5 ? 'Ihr gebt genauso viel aus wie im Vormonat.' : `<b class="${sum > 0 ? 'neg' : 'pos'}">${fmt(Math.abs(sum))} ${sum > 0 ? 'mehr' : 'weniger'}</b> als im Vormonat.`}${m === nowMonth() ? ' <span class="small mute">Der Monat läuft noch.</span>' : ''}</p>
    ${zeilen.map(x => `<div class="vzeile"><span>${esc(x.k)}</span><b>${fmt(x.a)}</b>${diff(x.d)}<div class="vbalken" aria-hidden="true"><i style="width:${x.a / max * 100}%;background:${x.col}"></i><u style="left:${x.b / max * 100}%"></u></div></div>`).join('')}
    <p class="small mute">Der Strich im Balken zeigt den Vormonat.</p></div>`;
}
function splitText() {
  const s = state.settings, [a, b] = names();
  if (s.mode === 'half') return `${a} 50 % / ${b} 50 %`;
  if (s.mode === 'custom') return `${a} ${s.p1pct} % / ${b} ${100 - s.p1pct} %`;
  return 'nach Einkommen (im jeweiligen Monat)';
}
function emptyState() {
  return `<div class="card empty"><div class="empty-ico" aria-hidden="true">🌱</div><h2>Willkommen</h2><p>Noch keine Einträge. Lege Einnahmen und Ausgaben an – die Daten liegen nur in eurer privaten Cloud und auf euren Geräten.</p>
  <div class="actions" style="justify-content:center"><button class="btn primary" data-act="new">Ersten Eintrag anlegen</button><button class="btn" data-act="import">Backup importieren</button></div></div>`;
}
const fab = () => '<button class="fab" data-act="new" aria-label="Neuer Eintrag">+</button>';

function viewEntries() {
  const chips = [['all', 'Alle'], ['p1', names()[0]], ['p2', names()[1]], ['joint', 'Gemeinsam']]
    .map(([k, l]) => `<button class="chip" data-act="filter" data-v="${k}" aria-pressed="${ui.filter === k}">${esc(l)}</button>`).join('');
  const q = ui.search.trim().toLowerCase();
  const list = state.entries.filter(e => (ui.filter === 'all' || e.person === ui.filter) && (!q || (e.name + ' ' + e.note + ' ' + e.category).toLowerCase().includes(q)));
  let h = `<input type="search" id="search" placeholder="Suchen …" value="${esc(ui.search)}" aria-label="Suchen"><div class="chips" style="margin-top:8px">${chips}</div>`;
  if (!state.entries.length) return h + emptyState() + fab();
  const groups = ['p1', 'p2', 'joint'].map(p => [p, list.filter(e => e.person === p)]).filter(g => g[1].length);
  for (const [p, items] of groups) {
    items.sort((a, b) => (a.type === 'income' ? 0 : 1) - (b.type === 'income' ? 0 : 1) || a.name.localeCompare(b.name, 'de'));
    h += `<div class="card"><h2>${esc(personLabel(p))}</h2>` + items.map(e => {
      const on = active(e, ui.month), v = signed(e);
      const meta = [TYPES[e.type], e.type === 'income' ? '' : e.category, e.interval !== 'monthly' ? INTERVALS[e.interval][0] + ' ' + fmt(e.amount) : '', e.from && e.to ? monthKurz(e.from) + ' bis ' + monthKurz(e.to) : e.from ? 'ab ' + monthKurz(e.from) : e.to ? 'bis ' + monthKurz(e.to) : '', e.note].filter(Boolean).join(' · ');
      return `<button class="item ${on ? '' : 'off'}" data-act="edit" data-id="${esc(e.id)}"><span class="t"><b>${esc(e.name || '(ohne Namen)')}</b><span class="tag">${esc(meta)}</span></span><span class="amt ${signCls(v)}">${fmt(v)}</span></button>`;
    }).join('') + '</div>';
  }
  if (!groups.length) h += '<p class="mute">Keine Treffer.</p>';
  return h + `<p class="small mute">Beträge pro Monat umgerechnet. Ausgegraut = in ${esc(monthName(ui.month))} nicht gültig.</p>` + fab();
}

function budgetsFor(m) { return state.entries.filter(e => e.type === 'variabel' && active(e, m)); }
function pickBudget(cat, person, m) { const bs = budgetsFor(m).filter(e => e.category === cat); return (bs.find(e => e.person === person) || bs[0] || {}).id || ''; }
function budgetOptions(m, sel) {
  return '<option value="">Kein Budget (Extra-Ausgabe)</option>' + budgetsFor(m).map(e => `<option value="${esc(e.id)}" ${e.id === sel ? 'selected' : ''}>${esc(e.name)} (${esc(personLabel(e.person))}, ${fmt(monthly(e))})</option>`).join('');
}
function budgetsCard(c, withHint) {
  if (!c.budgets.length) return withHint ? '<div class="card"><h2>Budgets</h2><p class="mute small">Noch keine variablen Budgets. Lege im Tab „Plan“ Posten vom Typ „Variabel“ an (z. B. Lebensmittel), dann kannst du Ausgaben dagegen buchen.</p></div>' : '';
  const tage = ui.month === nowMonth() ? abbuchungen(ui.month).letzter - new Date().getDate() + 1 : 0;   // Resttage mit heute
  return '<div class="card"><h2>Budgets · ' + esc(monthName(ui.month)) + '</h2>' + c.budgets.map(b => {
    const p = b.budget > 0 ? Math.min(1, b.spent / b.budget) : (b.spent > 0 ? 1 : 0), over = b.spent > b.budget + 0.004, left = b.budget - b.spent;
    const wort = over ? 'überzogen' : p >= .85 ? 'fast leer' : '';
    return `<div class="budget${over ? ' over' : wort ? ' knapp' : ''}"><div class="row"><span class="wer"><b>${esc(b.e.name)}</b> <span class="tag">${esc(personLabel(b.e.person))}</span></span><span>${fmt(b.spent)} / ${fmt(b.budget)}</span></div>
    <div class="bar" role="img" aria-label="${pctf.format(p)} verbraucht"><div style="width:${p * 100}%"></div></div>
    <div class="small ${over ? 'neg' : 'mute'}">${over ? 'überzogen um ' + fmt(-left) : (wort ? '<b>Fast leer:</b> ' : '') + 'noch ' + fmt(left) + ' frei' + (tage > 1 && left >= 1 ? ' · etwa ' + fmt(left / tage) + ' pro Tag' : '')}</div></div>`;
  }).join('') + '</div>';
}
function viewTx() {
  const m = ui.month, c = calcMonth(m);
  let h = '<div class="actions" style="margin:0 0 12px"><button class="btn primary" data-act="newtx">+ Ausgabe buchen</button><button class="btn" data-act="receipt">Beleg einlesen</button></div>';
  h += budgetsCard(c, true);
  const list = state.txs.filter(t => t.date.slice(0, 7) === m).sort((a, b) => b.date.localeCompare(a.date));
  h += '<div class="card"><h2>Buchungen · ' + esc(monthName(m)) + '</h2>';
  if (!list.length) h += '<div class="leerzeile"><span aria-hidden="true">🧾</span><p><b>Noch nichts gebucht</b><br>Trage eine Ausgabe ein oder lies einen Beleg ein. Der Rest wird sofort neu berechnet.</p></div>';
  let last = '';
  for (const t of list) {
    if (t.date !== last) { last = t.date; h += `<div class="small mute" style="padding-top:8px">${esc(new Date(t.date + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }))}</div>`; }
    const b = state.entries.find(e => e.id === t.budgetId);
    const meta = [personLabel(t.person), t.kind === 'income' ? 'Einnahme' : t.category, b ? 'Budget ' + b.name : '', t.note].filter(Boolean).join(' · ');
    h += `<button class="item" data-act="edittx" data-id="${esc(t.id)}"><span class="t"><b>${esc(t.shop || '(ohne Name)')}</b><span class="tag">${esc(meta)}</span></span><span class="amt ${t.kind === 'income' ? 'pos' : 'neg'}">${fmt(t.kind === 'income' ? t.amount : -t.amount)}</span></button>`;
  }
  h += '</div>';
  return h + '<button class="fab" data-act="newtx" aria-label="Ausgabe buchen">+</button>';
}

function viewYear() {
  const y = Number(ui.month.slice(0, 4));
  const rows = [];
  const tot = { inc: 0, exp: 0, sav: 0, r1: 0, r2: 0 };
  for (let i = 0; i < 12; i++) {
    const m = y + '-' + String(i + 1).padStart(2, '0'), c = calcMonth(m);
    rows.push({ m, i, c });
    tot.inc += c.inc; tot.exp += c.exp; tot.sav += c.sav; tot.r1 += c.p1.rest; tot.r2 += c.p2.rest;
  }
  const maxAbs = Math.max(1, ...rows.map(r => Math.abs(r.c.rest)));
  const bars = rows.map(r => {
    const hgt = Math.abs(r.c.rest) / maxAbs * 40, x = r.i * 20 + 3, pos = r.c.rest >= 0;
    return `<rect x="${x}" y="${pos ? 44 - hgt : 44}" width="14" height="${Math.max(hgt, 0.5)}" rx="2" fill="${pos ? '#16a34a' : '#dc2626'}"><title>${esc(monthShort(y, r.i))}: ${fmt(r.c.rest)}</title></rect><text x="${x + 7}" y="94" text-anchor="middle" font-size="7" fill="currentColor">${esc(monthShort(y, r.i).replace('.', '').slice(0, 3))}</text>`;
  }).join('');
  const body = rows.map(r => `<tr class="${r.m === nowMonth() ? 'now' : ''}"><td>${esc(monthShort(y, r.i))}</td><td class="${signCls(r.c.rest)}">${fmt(r.c.rest)}</td><td>${fmt(r.c.inc)}</td><td>${fmt(r.c.exp)}</td><td>${fmt(r.c.sav)}</td><td class="${signCls(r.c.p1.rest)}">${fmt(r.c.p1.rest)}</td><td class="${signCls(r.c.p2.rest)}">${fmt(r.c.p2.rest)}</td></tr>`).join('');
  return `<div class="card"><h2>Jahresübersicht ${y}</h2><div class="big ${signCls(tot.inc - tot.exp)}">${fmt(tot.inc - tot.exp)}</div><div class="small mute">Jahressaldo · Ø ${fmt((tot.inc - tot.exp) / 12)} pro Monat</div>
  <svg viewBox="0 0 246 98" width="100%" role="img" aria-label="Monatlicher Saldo" style="margin-top:10px"><line x1="0" y1="44" x2="246" y2="44" stroke="currentColor" opacity=".25"/>${bars}</svg></div>
  <div class="card"><div class="table"><table><thead><tr><th>Monat</th><th>Saldo</th><th>Einnahmen</th><th>Ausgaben</th><th>Sparen</th><th>${esc(names()[0])}</th><th>${esc(names()[1])}</th></tr></thead><tbody>${body}</tbody>
  <tfoot><tr><td>Summe</td><td>${fmt(tot.inc - tot.exp)}</td><td>${fmt(tot.inc)}</td><td>${fmt(tot.exp)}</td><td>${fmt(tot.sav)}</td><td>${fmt(tot.r1)}</td><td>${fmt(tot.r2)}</td></tr></tfoot></table></div>
  <p class="small mute">Berechnet aus den Einträgen und ihren Gültigkeitszeiträumen. Vierteljährliche/jährliche Posten sind auf Monate verteilt. „Sparen“ ist in den Ausgaben enthalten.</p></div>`;
}

/* Kalender: was wird an welchem Tag abgebucht */
function calendarCard(m) {
  const alle = ui.cal === 'alle', { mit, offen, letzter } = abbuchungen(m, alle);
  const [y, mo] = m.split('-').map(Number), vorne = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
  const heute = m === nowMonth() ? new Date().getDate() : 0;
  if (ui.calDay > letzter || ui.calMonth !== m) { ui.calDay = 0; ui.calMonth = m; }
  const jeTag = {}; mit.forEach(x => { (jeTag[x.tag] = jeTag[x.tag] || []).push(x.e); });
  const summe = mit.reduce((a, x) => a + x.e.amount, 0), rest = mit.filter(x => x.tag >= heute).reduce((a, x) => a + x.e.amount, 0);
  const zellen = Array.from({ length: vorne }, () => '<span></span>').join('') + Array.from({ length: letzter }, (_, i) => {
    const t = i + 1, l = jeTag[t], s = l ? l.reduce((a, e) => a + e.amount, 0) : 0;
    return `<button type="button" class="ktag ${l ? 'voll' : ''} ${t === heute ? 'heute' : ''} ${t === ui.calDay ? 'an' : ''}" data-act="calday" data-v="${t}" ${l ? '' : 'disabled'} aria-label="${t}. ${esc(monthName(m))}${l ? ', ' + fmt(s) : ''}"><b>${t}</b>${l ? `<small>${Math.round(s).toLocaleString('de-DE')}</small>` : ''}</button>`;
  }).join('');
  const liste = ui.calDay ? mit.filter(x => x.tag === ui.calDay) : mit;
  const zeile = (e, tag) => `<button class="item ${heute && tag && tag < heute ? 'weg' : ''}" data-act="edit" data-id="${esc(e.id)}"><span class="ktagnr">${tag ? tag + '.' : '?'}</span><span class="t"><b>${esc(e.name)}</b><span class="tag">${esc(personLabel(e.person))} · ${esc(INTERVALS[e.interval][0])}${heute && tag === heute ? ' · heute' : ''}</span></span><span class="amt">${fmt(e.amount)}</span></button>`;
  return `<div class="card kalender"><h2>Abbuchungen · ${esc(monthName(m))}</h2>
    <div class="chips"><button class="chip" data-act="calart" data-v="abo" aria-pressed="${!alle}">Nur Abos</button><button class="chip" data-act="calart" data-v="alle" aria-pressed="${alle}">Alle Fixkosten</button></div>
    ${mit.length ? `<div class="ksum"><div><b>${fmt(summe)}</b><span class="small mute">im ganzen Monat</span></div>${heute ? `<div><b>${fmt(rest)}</b><span class="small mute">kommen noch</span></div>` : ''}</div>` : ''}
    <div class="kgrid">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<span class="kw">${x}</span>`).join('')}${zellen}</div>
    ${ui.calDay ? '<button class="btn block" data-act="calday" data-v="0">Ganzen Monat zeigen</button>' : ''}
    ${liste.map(x => zeile(x.e, x.tag)).join('')}
    ${offen.length && !ui.calDay ? `<h3 class="kofen">Noch ohne Abbuchungstag (${offen.length})</h3><p class="small mute">Antippen und den Tag eintragen, dann stehen sie im Kalender.</p>${offen.map(e => zeile(e, 0)).join('')}` : ''}
    ${!mit.length && !offen.length ? `<p class="mute">In diesem Monat wird nichts abgebucht.</p>` : ''}</div>`;
}

function viewGoals() {
  const m = ui.month;
  const abos = state.entries.filter(e => e.type === 'abo' && active(e, m)).sort((a, b) => monthly(b) - monthly(a));
  const sumM = abos.reduce((s, e) => s + monthly(e), 0);
  let h = calendarCard(m) + `<div class="card"><h2>Abos im Überblick</h2>`;
  if (!abos.length) h += '<p class="mute">Keine Abos erfasst. Lege Einträge vom Typ „Abo“ an.</p>';
  else {
    h += abos.map(e => `<button class="item" data-act="edit" data-id="${esc(e.id)}"><span class="t"><b>${esc(e.name)}</b><span class="tag">${esc(personLabel(e.person))} · ${fmt(monthly(e))}/Monat</span></span><span class="amt">${fmt(monthly(e) * 12)}<span class="tag">/Jahr</span></span></button>`).join('');
    h += `<div class="row"><span><b>Summe</b></span><span><b>${fmt(sumM)}/Monat · ${fmt(sumM * 12)}/Jahr</b></span></div>`;
  }
  h += '</div><div class="card"><h2>Sparziele</h2>';
  if (!state.goals.length) h += '<div class="leerzeile"><span aria-hidden="true">🌱</span><p><b>Noch kein Sparziel</b><br>Worauf wollt ihr sparen? Lege ein Ziel an und sieh zu, wie der Balken wächst.</p></div>';
  h += state.goals.map(g => {
    const p = g.target > 0 ? Math.min(1, Math.max(0, g.saved / g.target)) : 0;
    const voll = g.target > 0 && g.saved >= g.target;
    return `<div class="ziel${voll ? ' voll' : ''}" data-ziel="${esc(g.id)}"><div class="row"><span class="wer"><b>${esc(g.name || '(ohne Namen)')}</b></span><span>${fmt(g.saved)} / ${fmt(g.target)}</span></div>
    <div class="bar" role="img" aria-label="${pctf.format(p)} erreicht"><div style="width:${p * 100}%"></div></div>
    <p class="zieltext">${voll ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7 12.4l3.4 3.4L17 9" pathLength="1"/></svg><b>Geschafft.</b> Das Ziel ist erreicht.' : `<b>${pctf.format(p)}</b> geschafft, noch ${fmt(Math.max(0, g.target - g.saved))}`}</p>
    <div class="actions"><button class="btn" data-act="deposit" data-id="${esc(g.id)}">+ Einzahlen</button><button class="btn" data-act="goal" data-id="${esc(g.id)}">Bearbeiten</button></div></div>`;
  }).join('');
  return h + '<button class="btn primary block" data-act="goal">Sparziel hinzufügen</button></div>';
}

function viewSettings() {
  const s = state.settings;
  const last = state.lastBackup ? new Date(state.lastBackup).toLocaleDateString('de-DE') : 'noch nie';
  return `<div class="card"><h2>Personen</h2><div class="two"><div><label for="n1">Name 1</label><input id="n1" maxlength="20" value="${esc(s.names[0])}"></div><div><label for="n2">Name 2</label><input id="n2" maxlength="20" value="${esc(s.names[1])}"></div></div></div>
  <div class="card"><h2>Aufteilung gemeinsamer Posten</h2><div class="radio">
  <label><input type="radio" name="mode" value="half" ${s.mode === 'half' ? 'checked' : ''}>50 / 50</label>
  <label><input type="radio" name="mode" value="income" ${s.mode === 'income' ? 'checked' : ''}>Nach Einkommen</label>
  <label><input type="radio" name="mode" value="custom" ${s.mode === 'custom' ? 'checked' : ''}>Individuell</label></div>
  <label for="pct">Anteil ${esc(s.names[0])} in % (nur „Individuell“)</label><input id="pct" inputmode="numeric" value="${s.p1pct}"></div>
  <div class="card"><h2>Zusammenarbeit</h2><p class="small mute">Nachrichten an den anderen Namen und gemeinsame Notizen.</p><div class="actions"><button class="btn primary" data-tab="msgs">Nachrichten${unreadCount() ? ` (${unreadCount()} neu)` : ''}</button><button class="btn" data-tab="notes">Notizen &amp; Rechnen</button></div></div>
  <div class="card push-card"><h2>Erinnerungen</h2><p class="small mute">Hinweise aufs Handy, wenn es etwas Neues gibt.</p><div id="push-slot"></div></div>
  <div class="card"><h2>Wer bist du?</h2><p class="small mute">Die Daten gehören eurer Gruppe und werden zwischen den Geräten der Gruppe abgeglichen. Wähle, wer auf diesem Gerät tippt.</p><select id="ich-wahl"><option value="pan" ${me() === 'p1' ? 'selected' : ''}>${esc(s.names[0])}</option><option value="tinkerbell" ${me() === 'p2' ? 'selected' : ''}>${esc(s.names[1])}</option></select></div>
  <div class="card"><h2>Backup</h2><p class="small mute">Daten liegen in eurer privaten Cloud und in diesem Browser. Letztes Backup: ${esc(last)}. Sichere regelmäßig – z. B. in iCloud Drive oder per AirDrop auf dem anderen Handy.</p>
  <div class="actions"><button class="btn primary" data-act="export">Exportieren</button><button class="btn" data-act="import">Importieren</button><button class="btn" data-act="csv">Buchungen als Tabelle</button></div></div>
  <div class="card"><h2>Hinweise</h2><p class="small mute">iPhone: In Safari „Teilen“ → „Zum Home-Bildschirm“. Die installierte App hat einen eigenen Speicher – Daten dort per Backup-Import übernehmen. Safari kann Daten nach längerer Nichtnutzung löschen; Backups schützen davor.</p></div>
  <div class="card"><h2>Daten</h2><div class="actions"><button class="btn danger" data-act="wipe">Alle Daten löschen</button></div></div>
  <p class="small mute" style="text-align:center">Finanzrechner v1 · private Cloud, kein Tracking</p>`;
}

/* ---------- Nachrichten & Notizen ---------- */
const fmtDT = iso => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function markSeen() {
  const m = me(), latest = state.messages.reduce((a, x) => (x.at > a ? x.at : a), '');
  if (latest && latest !== state.seen[m]) { state.seen[m] = latest; save(); }
}
function viewMsgs() {
  const m = me();
  markSeen();
  const bubbles = state.messages.map(x => {
    const mine = x.from === m;
    return `<div class="bubble${mine ? ' mine' : ''}"><div class="small mute">${esc(who(x.from))} · ${esc(fmtDT(x.at))}</div><div>${esc(x.text).replace(/\n/g, '<br>')}</div>${mine ? `<button class="linkbtn" data-act="msgdel" data-id="${esc(x.id)}">Löschen</button>` : ''}</div>`;
  }).join('');
  return `<div class="card"><h2>Nachrichten an ${esc(who(other(m)))}</h2>
  <p class="small mute">Nur in dieser App, z. B.: welche Zahlung oder Rechnung sich geändert hat.</p>
  <div class="chat" id="chat">${bubbles || '<p class="small mute">Noch keine Nachrichten.</p>'}</div>
  <form id="mf" class="msgform" autocomplete="off"><textarea id="mtext" rows="2" maxlength="1000" placeholder="Nachricht schreiben …" required></textarea><button class="btn primary" type="submit">Senden</button></form></div>
  <div class="actions"><button class="btn" data-tab="settings">‹ Zurück zu Mehr</button></div>`;
}
const NUM = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
/* Rechenzeile: nur Zahlen und + - * / ( ) . ; Komma = Dezimal, Punkt mit 3 Ziffern = Tausender */
function calcLine(line) {
  let s = String(line).trim();
  if (!s) return null;
  s = s.replace(/\d+(?:\.\d{3})+(?!\d)/g, x => /^0+\./.test(x) ? x : x.replace(/\./g, '')).replace(/,/g, '.');   // „0.125“ ist kein Tausender
  if (!/^[\d\s+\-*/().]+$/.test(s) || !/[+\-*/]/.test(s.replace(/^\s*-/, ''))) return null;
  const v = rechne(s);
  return v !== null && isFinite(v) ? v : null;
}
/* Eigener Rechner mit Punkt vor Strich und Klammern. Function() wäre kürzer, wird aber von der
   Sicherheitsregel (CSP) der App blockiert. */
function rechne(text) {
  const z = text.match(/\d+(?:\.\d+)?|\.\d+|[+\-*/()]/g) || [];
  if (z.join('') !== text.replace(/\s/g, '')) return null;
  let i = 0;
  const wert = () => {
    const x = z[i++];
    if (x === '-') return -wert();
    if (x === '+') return wert();
    if (x === '(') { const v = strich(); if (z[i++] !== ')') throw 0; return v; }
    if (x === undefined || !/\d/.test(x)) throw 0;
    return Number(x);
  };
  const punkt = () => { let v = wert(); while (z[i] === '*' || z[i] === '/') v = z[i++] === '*' ? v * wert() : v / wert(); return v; };
  const strich = () => { let v = punkt(); while (z[i] === '+' || z[i] === '-') v = z[i++] === '+' ? v + punkt() : v - punkt(); return v; };
  try { const v = strich(); return i === z.length ? v : null; } catch (e) { return null; }
}
const calcHtml = text => String(text || '').split('\n').filter(l => l.trim()).map(l => {
  const v = calcLine(l);
  return `<div class="cl">${esc(l.trim())}${v === null ? '' : ` <span class="cres">= ${NUM.format(v)}</span>`}</div>`;
}).join('');
function updateCalc(t) { const out = $(t.id === 'quick' ? '#quick-out' : '#nprev'); if (out) out.innerHTML = calcHtml(t.value); }
function viewNotes() {
  const m = me();
  const list = state.notes.filter(n => n.shared || n.by === m).sort((a, b) => (b.updated > a.updated ? 1 : -1));
  const cards = list.map(n => `<div class="card"><div class="row"><b>${esc(n.title || '(ohne Titel)')}</b><span class="small mute">${n.shared ? 'Gemeinsam' : 'Nur ' + esc(who(n.by))}</span></div><div class="calc">${calcHtml(n.body) || '<span class="small mute">Leer</span>'}</div><div class="actions"><button class="btn" data-act="note" data-id="${esc(n.id)}">Bearbeiten</button></div></div>`).join('');
  return `<div class="card"><h2>Schnellrechnung</h2><p class="small mute">Pro Zeile ein Rechenweg, z. B. 1200*0,3 oder 1.500+230+89. Wird nicht gespeichert.</p>
  <textarea id="quick" rows="3" placeholder="z. B. 1200*0,3"></textarea><div class="calc" id="quick-out"></div>
  <div class="actions"><button class="btn" data-act="notefromquick">Als Notiz speichern</button></div></div>
  ${cards}<button class="btn primary block" data-act="note">Neue Notiz</button>
  <p class="small mute">„Gemeinsam“ sehen beide Konten. Alles andere bleibt bei dir.</p>`;
}

/* ---------- Rendern ---------- */
const TITLES = { overview: 'Übersicht', tx: 'Buchungen', entries: 'Plan', year: 'Jahr', goals: 'Abos & Ziele', settings: 'Mehr', msgs: 'Nachrichten', notes: 'Notizen' };
let lastTab = null;
function render() {
  // Beim Reiterwechsel bauen sich Karten gestaffelt auf, Diagramme wachsen ein (nicht bei jedem Neuzeichnen)
  const fresh = lastTab !== ui.tab; lastTab = ui.tab;
  $('#view').innerHTML = { overview: viewOverview, tx: viewTx, entries: viewEntries, year: viewYear, goals: viewGoals, settings: viewSettings, msgs: viewMsgs, notes: viewNotes }[ui.tab]();
  $('#title').textContent = TITLES[ui.tab];
  $('#monthlabel').textContent = ui.tab === 'year' ? ui.month.slice(0, 4) : innerWidth < 360 ? monthName(ui.month).replace(/^(\S{3})\S{2,}/, '$1.') : monthName(ui.month);   // schmal: „Dez. 2026“, sonst wird die Überschrift abgeschnitten
  $('#monthnav').classList.toggle('hidden', ['settings', 'msgs', 'notes'].includes(ui.tab));
  if (ui.tab === 'msgs') { const c = $('#chat'); if (c) c.scrollTop = c.scrollHeight; }
  document.querySelectorAll('#tabs button').forEach(b => { if (b.dataset.tab === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (fresh) {
    const v = $('#view');
    [...v.children].forEach((n, i) => n.style.setProperty('--i', Math.min(i, 10)));
    v.classList.remove('intro'); void v.offsetWidth; v.classList.add('intro');
    clearTimeout(render.t); render.t = setTimeout(() => v.classList.remove('intro'), 1000);
  }
}
const dlg = $('#dlg');
function openDialog(html) { if (dlg.contains($('#toast'))) document.body.append($('#toast')); dlg.innerHTML = '<div class="dlg">' + html + '</div>'; if (!dlg.open) dlg.showModal(); }
/* Kurzer Haken im Knopf, dann erst schließen. Gespeichert ist da schon; die Sperre verhindert doppelte Buchungen. */
function fertig(id, text, danach) {
  const f = $('#' + id), k = f && f.querySelector('[type=submit]'), F = window.Feinschliff;
  const zu = () => { if (dlg.open && f.isConnected) closeDialog(); render(); if (text) toast(text); if (danach) danach(); };
  if (!F || !k) return zu();
  f.dataset.fertig = '1'; F.ring(k).haken(200); setTimeout(zu, 620);
}
function closeDialog() { if (dlg.open) dlg.close(); }

/* ---------- Dialoge ---------- */
function entryForm(id) {
  const e = id ? state.entries.find(x => x.id === id) : null;
  const d = e || { person: ui.filter === 'p1' || ui.filter === 'p2' ? ui.filter : 'joint', name: '', amount: '', type: 'fix', category: 'Sonstiges', interval: 'monthly', from: '', to: '', note: '', day: 0, dueMonth: 0 };
  const opt = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join('');
  openDialog(`<h2>${e ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</h2><form id="ef" autocomplete="off">
  <label for="f-person">Wer</label><select id="f-person"><option value="p1" ${d.person === 'p1' ? 'selected' : ''}>${esc(names()[0])}</option><option value="p2" ${d.person === 'p2' ? 'selected' : ''}>${esc(names()[1])}</option><option value="joint" ${d.person === 'joint' ? 'selected' : ''}>Gemeinsam</option></select>
  <label for="f-name">Beschreibung</label><input id="f-name" maxlength="80" required value="${esc(d.name)}">
  <div class="two"><div><label for="f-amount">Betrag (€)</label><input id="f-amount" inputmode="decimal" required value="${d.amount === '' ? '' : esc(numStr(d.amount))}"></div>
  <div><label for="f-interval">Intervall</label><select id="f-interval">${opt(INTERVALS, d.interval)}</select></div></div>
  <div class="two"><div><label for="f-type">Typ</label><select id="f-type">${opt(TYPES, d.type)}</select></div>
  <div><label for="f-cat">Kategorie</label><select id="f-cat">${CATS.map(c => `<option ${c === d.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div></div>
  <div class="two"><div><label for="f-from">Gültig ab (optional)</label><input id="f-from" type="month" value="${esc(d.from)}"></div><div><label for="f-to">Gültig bis (optional)</label><input id="f-to" type="month" value="${esc(d.to)}"></div></div>
  <div class="two" id="f-abb"><div><label for="f-day">Abgebucht am (Tag)</label><input id="f-day" inputmode="numeric" maxlength="2" placeholder="z. B. 15" value="${d.day || ''}"></div>
  <div id="f-duew"><label for="f-due">Im Monat</label><select id="f-due"><option value="0">offen</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${d.dueMonth === i + 1 ? 'selected' : ''}>${esc(new Date(2026, i, 1).toLocaleDateString('de-DE', { month: 'long' }))}</option>`).join('')}</select></div></div>
  <label for="f-note">Notiz</label><input id="f-note" maxlength="200" value="${esc(d.note)}">
  <p class="small mute">Betrag immer positiv eingeben – ob Einnahme oder Ausgabe bestimmt der Typ.</p>
  <div class="actions"><button class="btn primary" type="submit">Speichern</button><button class="btn" type="button" data-act="close">Abbrechen</button>
  ${e ? `<button class="btn" type="button" data-act="dup" data-id="${esc(e.id)}">Duplizieren</button><button class="btn danger" type="button" data-act="del" data-id="${esc(e.id)}">Löschen</button>` : ''}</div>
  <input type="hidden" id="f-id" value="${e ? esc(e.id) : ''}"></form>`);
  abbuchungsFelder();
}
// Abbuchungstag nur bei festen Posten, der Monat nur bei viertel- und jährlichen
function abbuchungsFelder() {
  $('#f-abb').hidden = !FIXED_TYPES.includes($('#f-type').value);
  $('#f-duew').hidden = $('#f-interval').value === 'monthly';
}
function goalForm(id) {
  const g = id ? state.goals.find(x => x.id === id) : { name: '', target: '', saved: 0 };
  if (!g) return;
  openDialog(`<h2>${id ? 'Sparziel bearbeiten' : 'Neues Sparziel'}</h2><form id="gf" autocomplete="off">
  <label for="g-name">Name</label><input id="g-name" maxlength="80" required value="${esc(g.name)}">
  <div class="two"><div><label for="g-target">Ziel (€)</label><input id="g-target" inputmode="decimal" required value="${esc(numStr(g.target))}"></div><div><label for="g-saved">Bisher gespart (€)</label><input id="g-saved" inputmode="decimal" required value="${esc(numStr(g.saved))}"></div></div>
  <div class="actions"><button class="btn primary" type="submit">Speichern</button><button class="btn" type="button" data-act="close">Abbrechen</button>${id ? `<button class="btn danger" type="button" data-act="goaldel" data-id="${esc(id)}">Löschen</button>` : ''}</div>
  <input type="hidden" id="g-id" value="${id ? esc(id) : ''}"></form>`);
}
function txForm(id) {
  const t = id ? state.txs.find(x => x.id === id) : null;
  const dd = ui.month === nowMonth() ? todayStr() : ui.month + '-01';
  const d = t || { kind: 'expense', date: dd, amount: '', shop: '', person: 'joint', category: 'Lebensmittel', budgetId: '', note: '' };
  if (!t) d.budgetId = pickBudget(d.category, d.person, d.date.slice(0, 7));
  openDialog(`<h2>${t ? 'Buchung bearbeiten' : 'Neue Buchung'}</h2><form id="tf" autocomplete="off">
  <div class="two"><div><label for="t-kind">Art</label><select id="t-kind"><option value="expense" ${d.kind === 'expense' ? 'selected' : ''}>Ausgabe</option><option value="income" ${d.kind === 'income' ? 'selected' : ''}>Einnahme</option></select></div>
  <div><label for="t-date">Datum</label><input id="t-date" type="date" required value="${esc(d.date)}"></div></div>
  <div class="two"><div><label for="t-amount">Betrag (€)</label><input id="t-amount" inputmode="decimal" required value="${d.amount === '' ? '' : esc(numStr(d.amount))}"></div>
  <div><label for="t-person">Wer</label><select id="t-person"><option value="p1" ${d.person === 'p1' ? 'selected' : ''}>${esc(names()[0])}</option><option value="p2" ${d.person === 'p2' ? 'selected' : ''}>${esc(names()[1])}</option><option value="joint" ${d.person === 'joint' ? 'selected' : ''}>Gemeinsam</option></select></div></div>
  <label for="t-shop">Geschäft / Beschreibung</label><input id="t-shop" maxlength="80" list="t-shops" value="${esc(d.shop)}">
  <datalist id="t-shops">${[...new Set(state.txs.map(x => x.shop).filter(Boolean).reverse())].slice(0, 30).map(s => `<option value="${esc(s)}"></option>`).join('')}</datalist>
  <label for="t-cat">Kategorie</label><select id="t-cat">${CATS.map(c => `<option ${c === d.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
  <label for="t-budget">Auf Budget buchen</label><select id="t-budget">${budgetOptions(d.date.slice(0, 7), d.budgetId)}</select>
  <label for="t-note">Notiz</label><input id="t-note" maxlength="200" value="${esc(d.note)}">
  <div class="actions"><button class="btn primary" type="submit">Speichern</button><button class="btn" type="button" data-act="close">Abbrechen</button>${t ? `<button class="btn danger" type="button" data-act="deltx" data-id="${esc(t.id)}">Löschen</button>` : ''}</div>
  <input type="hidden" id="t-id" value="${t ? esc(t.id) : ''}"></form>`);
}
function refreshBudgetSelect(prefix, nurDatum) {
  const date = $('#' + prefix + '-date').value || todayStr(), sel = $('#' + prefix + '-budget');
  const wahl = sel.value, da = budgetsFor(date.slice(0, 7)).map(e => e.id);
  if (nurDatum && [...sel.options].map(o => o.value).join() === ['', ...da].join()) return;   // gleiche Budgets: eigene Wahl behalten
  sel.innerHTML = budgetOptions(date.slice(0, 7), nurDatum && da.includes(wahl) ? wahl : pickBudget($('#' + prefix + '-cat').value, $('#' + prefix + '-person').value, date.slice(0, 7)));
}
function submitTx() {
  const amount = parseAmount($('#t-amount').value);
  if (isNaN(amount) || amount <= 0) return toast('Bitte einen gültigen Betrag über 0 eingeben.');
  const date = $('#t-date').value;
  if (!DATE_RE.test(date)) return toast('Bitte ein Datum wählen.');
  const id = $('#t-id').value, kind = $('#t-kind').value;
  const t = cleanTx({ id: id || uid(), date, amount, kind, person: $('#t-person').value, shop: $('#t-shop').value.trim(), category: $('#t-cat').value, budgetId: kind === 'expense' ? $('#t-budget').value : '', note: $('#t-note').value.trim() });
  if (!t) return toast('Bitte Betrag und Datum prüfen.');   // sonst stünde ein leerer Eintrag in den Daten und die App bliebe stehen
  const i = state.txs.findIndex(x => x.id === id);
  if (i >= 0) state.txs[i] = t; else state.txs.push(t);
  ui.month = date.slice(0, 7); save(); fertig('tf', 'Gebucht, neu berechnet');
}
function confirmDialog(text, okLabel, onOk) {
  openDialog(`<h2>Bist du sicher?</h2><p>${esc(text)}</p><div class="actions"><button class="btn danger" id="c-ok">${esc(okLabel)}</button><button class="btn" data-act="close">Abbrechen</button></div>`);
  $('#c-ok').onclick = () => { closeDialog(); onOk(); };
}
function depositDialog(id) {
  const g = state.goals.find(x => x.id === id); if (!g) return;
  openDialog(`<h2>Einzahlen: ${esc(g.name)}</h2><form id="df"><label for="d-amt">Betrag (€, negativ = entnehmen)</label><input id="d-amt" inputmode="decimal" required><input type="hidden" id="d-id" value="${esc(g.id)}">
  <div class="actions"><button class="btn primary" type="submit">Buchen</button><button class="btn" type="button" data-act="close">Abbrechen</button></div></form>`);
}

function noteForm(id, prefill) {
  const n = id ? state.notes.find(x => x.id === id) : { title: '', body: prefill || '', shared: false };
  if (!n) return;
  openDialog(`<h2>${id ? 'Notiz bearbeiten' : 'Neue Notiz'}</h2><form id="nf" autocomplete="off">
  <label for="n-title">Titel</label><input id="n-title" maxlength="80" value="${esc(n.title)}" placeholder="z. B. Kredit-Vergleich">
  <label for="nbody">Rechenweg (pro Zeile, z. B. 1200*0,3)</label><textarea id="nbody" rows="6" maxlength="5000">${esc(n.body)}</textarea>
  <div class="calc" id="nprev">${calcHtml(n.body)}</div>
  <label class="check"><input type="checkbox" id="n-shared" ${n.shared ? 'checked' : ''}> Mit dem anderen Konto teilen</label>
  <div class="actions"><button class="btn primary" type="submit">Speichern</button><button class="btn" type="button" data-act="close">Abbrechen</button>${id ? `<button class="btn danger" type="button" data-act="notedel" data-id="${esc(id)}">Löschen</button>` : ''}</div>
  <input type="hidden" id="n-id" value="${id ? esc(id) : ''}"></form>`);
}
function submitNote() {
  const id = $('#n-id').value;
  const old = id ? state.notes.find(x => x.id === id) : null;
  const n = cleanNote({ id: id || uid(), by: old ? old.by : me(), shared: $('#n-shared').checked, title: $('#n-title').value.trim(), body: $('#nbody').value.replace(/\s+$/, ''), updated: new Date().toISOString() });
  const i = state.notes.findIndex(x => x.id === id);
  if (i >= 0) state.notes[i] = n; else state.notes.unshift(n);
  save(); fertig('nf', 'Gespeichert');
}
function sendMsg() {
  const text = $('#mtext').value.trim();
  if (!text) return;
  state.messages.push(cleanMsg({ id: uid(), from: me(), at: new Date().toISOString(), text }));
  state.messages = state.messages.slice(-300);
  save(); render();
}

/* ---------- Aktionen ---------- */
function submitEntry() {
  const amount = parseAmount($('#f-amount').value);
  if (isNaN(amount) || amount < 0) return toast('Bitte einen gültigen, nicht negativen Betrag eingeben.');
  const from = $('#f-from').value, to = $('#f-to').value;
  if (from && to && from > to) return toast('„Gültig bis“ liegt vor „Gültig ab“.');
  const type = $('#f-type').value, tagText = $('#f-day').value.trim();
  if (FIXED_TYPES.includes(type) && tagText && !(/^\d{1,2}$/.test(tagText) && tagText >= 1 && tagText <= 31)) return toast('Der Abbuchungstag liegt zwischen 1 und 31.');
  let cat = $('#f-cat').value;
  if (type === 'sparen') cat = 'Sparen'; else if (type === 'abo' && cat === 'Sonstiges') cat = 'Abos'; else if (type === 'rate' && cat === 'Sonstiges') cat = 'Kredite & Raten';
  const id = $('#f-id').value;
  const e = cleanEntry({ id: id || uid(), person: $('#f-person').value, name: $('#f-name').value.trim(), amount, type, category: cat, interval: $('#f-interval').value, from, to, note: $('#f-note').value.trim(), day: FIXED_TYPES.includes(type) ? Number(tagText) : 0, dueMonth: $('#f-interval').value === 'monthly' ? 0 : Number($('#f-due').value) });
  if (!e) return toast('Der Betrag ist zu groß.');
  const i = state.entries.findIndex(x => x.id === id);
  if (i >= 0) state.entries[i] = e; else state.entries.push(e);
  save(); fertig('ef', 'Gespeichert');
}
function submitGoal() {
  const target = parseAmount($('#g-target').value), saved = parseAmount($('#g-saved').value);
  if (isNaN(target) || target < 0 || isNaN(saved)) return toast('Bitte gültige Beträge eingeben.');
  const id = $('#g-id').value;
  const g = cleanGoal({ id: id || uid(), name: $('#g-name').value.trim(), target, saved });
  const i = state.goals.findIndex(x => x.id === id);
  if (i >= 0) state.goals[i] = g; else state.goals.push(g);
  save(); fertig('gf', 'Gespeichert');
}
function submitDeposit() {
  const g = state.goals.find(x => x.id === $('#d-id').value); if (!g) return;
  const v = parseAmount($('#d-amt').value);
  if (isNaN(v)) return toast('Ungültiger Betrag');
  if (round2(g.saved + v) < 0) return toast('So viel ist in diesem Ziel nicht drin.');
  const alt = g.target > 0 ? Math.min(100, Math.max(0, g.saved / g.target * 100)) : 0, vorher = g.saved >= g.target;
  g.saved = round2(g.saved + v); save();
  // Der Balken wächst sichtbar vom alten zum neuen Stand
  fertig('df', g.target > 0 && g.saved >= g.target && !vorher ? 'Ziel erreicht' : v < 0 ? 'Entnommen' : 'Eingezahlt', () => {
    const b = document.querySelector(`[data-ziel="${CSS.escape(g.id)}"] .bar>div`); if (!b) return;
    const neu = b.style.width; b.style.transition = 'none'; b.style.width = alt + '%'; void b.offsetWidth; b.style.transition = ''; b.style.width = neu;
  });
}
// Alle Buchungen als Tabelle (CSV mit Semikolon, Excel-tauglich mit Umlauten)
function exportCsv() {
  const feld = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const namen = (p) => (p === 'p1' ? state.settings.names[0] : p === 'p2' ? state.settings.names[1] : 'Gemeinsam');
  const zeilen = [['Datum', 'Art', 'Person', 'Betrag', 'Kategorie', 'Ort', 'Notiz'].map(feld).join(';')]
    .concat([...state.txs].sort((a, b) => a.date.localeCompare(b.date)).map(t => [
      t.date, t.kind === 'income' ? 'Einnahme' : 'Ausgabe', namen(t.person),
      t.amount.toFixed(2).replace('.', ','), t.category, t.shop, t.note
    ].map(feld).join(';')));
  const blob = new Blob(['﻿' + zeilen.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `buchungen-${todayStr()}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast(`${state.txs.length} Buchungen exportiert`);
}

async function exportData() {
  const stamp = todayStr(), jetzt = new Date().toISOString();
  const gesichert = () => { state.lastBackup = jetzt; save(); render(); };
  const blob = new Blob([JSON.stringify({ ...state, lastBackup: jetzt }, null, 2)], { type: 'application/json' });
  const file = new File([blob], `finanzrechner-backup-${stamp}.json`, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Finanzrechner Backup' }); gesichert(); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Backup exportiert'); gesichert();
}
function importData() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      if (f.size > 5e6) throw new Error('Datei zu groß');
      const d = JSON.parse(await f.text());
      if (!d || d.app !== 'finanzrechner' || !Array.isArray(d.entries)) throw new Error('kein Finanzrechner-Backup');
      const n = cleanState(d);
      confirmDialog(`Backup enthält ${n.entries.length} Einträge, ${n.txs.length} Buchungen und ${n.goals.length} Sparziele. Aktuelle Daten werden ersetzt.`, 'Importieren', () => { state = n; save(); render(); toast('Backup importiert'); });
    } catch (e) { toast('Import fehlgeschlagen: ' + e.message); }
  };
  inp.click();
}

/* ---------- Events ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act],[data-tab]'); if (!t) return;
  if (t.dataset.tab) { ui.tab = t.dataset.tab; render(); window.scrollTo(0, 0); return; }
  const id = t.dataset.id;
  switch (t.dataset.act) {
    case 'prev': ui.month = shiftMonth(ui.month, ui.tab === 'year' ? -12 : -1); render(); break;
    case 'next': ui.month = shiftMonth(ui.month, ui.tab === 'year' ? 12 : 1); render(); break;
    case 'today': ui.month = nowMonth(); render(); break;
    case 'filter': ui.filter = t.dataset.v; render(); break;
    case 'calart': ui.cal = t.dataset.v; ui.calDay = 0; render(); break;
    case 'calday': ui.calDay = ui.calDay === Number(t.dataset.v) ? 0 : Number(t.dataset.v); render(); break;
    case 'new': entryForm(null); break;
    case 'edit': entryForm(id); break;
    case 'close': closeDialog(); break;
    case 'dup': { const e = state.entries.find(x => x.id === id); if (e) { state.entries.push({ ...e, id: uid(), name: (e.name + ' (Kopie)').slice(0, 80) }); save(); closeDialog(); render(); toast('Dupliziert'); } break; }
    case 'del': confirmDialog('Eintrag wirklich löschen?', 'Löschen', () => removeWithUndo('entries', id, 'Eintrag')); break;
    case 'goal': goalForm(id || null); break;
    case 'goaldel': confirmDialog('Sparziel wirklich löschen?', 'Löschen', () => removeWithUndo('goals', id, 'Sparziel')); break;
    case 'deposit': depositDialog(id); break;
    case 'newtx': txForm(null); break;
    case 'edittx': txForm(id); break;
    case 'deltx': confirmDialog('Buchung wirklich löschen?', 'Löschen', () => removeWithUndo('txs', id, 'Buchung')); break;
    case 'receipt': pickReceipt(); break;
    case 'msgdel': confirmDialog('Nachricht wirklich löschen?', 'Löschen', () => { state.messages = state.messages.filter(x => x.id !== id); save(); render(); }); break;
    case 'note': noteForm(id || null); break;
    case 'notedel': confirmDialog('Notiz wirklich löschen?', 'Löschen', () => { state.notes = state.notes.filter(x => x.id !== id); save(); closeDialog(); render(); }); break;
    case 'notefromquick': noteForm(null, $('#quick').value); break;
    case 'export': exportData(); break;
    case 'csv': exportCsv(); break;
    case 'import': importData(); break;
    case 'wipe': confirmDialog('ALLE Einträge, Buchungen und Sparziele auf diesem Gerät löschen? Die Gruppe verlässt du dabei. Gelöscht wird nur auf diesem Gerät, die anderen behalten alles. Das kann nicht rückgängig gemacht werden.', 'Alles löschen', () => { window.gruppeVergessen?.(); localStorage.removeItem(KEY); state = cleanState({ settings: state.settings, messages: state.messages, notes: state.notes, seen: state.seen }); save(); render(); toast('Alle Daten gelöscht'); }); break;
  }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.dataset.fertig) return;
  if (ev.target.id === 'ef') submitEntry(); else if (ev.target.id === 'gf') submitGoal(); else if (ev.target.id === 'df') submitDeposit(); else if (ev.target.id === 'tf') submitTx();
  else if (ev.target.id === 'mf') sendMsg(); else if (ev.target.id === 'nf') submitNote();
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'quick' || t.id === 'nbody') { updateCalc(t); return; }
  if (t.id === 'search') { ui.search = t.value; const pos = t.selectionStart; render(); const s = $('#search'); s.focus(); s.setSelectionRange(pos, pos); }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'f-type' || t.id === 'f-interval') { abbuchungsFelder(); return; }
  // Neue Buchung: bei bekanntem Geschäft Art, Kategorie und Person wie beim letzten Mal
  if (t.id === 't-shop' && dlg.open && !$('#t-id').value) {
    const q = t.value.trim().toLowerCase(), alt = q && [...state.txs].reverse().find(x => x.shop.toLowerCase() === q);
    if (alt) { $('#t-kind').value = alt.kind; $('#t-cat').value = alt.category; $('#t-person').value = alt.person; refreshBudgetSelect('t'); }
    return;
  }
  const m = /^([tr])-(cat|person|date)$/.exec(t.id || '');
  if (m && dlg.open) { refreshBudgetSelect(m[1], m[2] === 'date'); return; }
  if (ui.tab !== 'settings' || dlg.open) return;
  if (t.id === 'n1' || t.id === 'n2') { state.settings.names[t.id === 'n1' ? 0 : 1] = t.value.trim().slice(0, 20) || (t.id === 'n1' ? 'Pan' : 'Tinkerbell'); save(); render(); }
  else if (t.name === 'mode') { state.settings.mode = t.value; save(); toast('Aufteilung gespeichert'); }
  else if (t.id === 'pct') { const v = Number(String(t.value).replace(',', '.')); state.settings.p1pct = isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : 50; save(); render(); }
});
dlg.addEventListener('close', () => { if (!dlg.open && dlg.contains($('#toast'))) document.body.append($('#toast')); });
dlg.addEventListener('click', ev => { if (ev.target === dlg) closeDialog(); });

/* ---------- Push-Knopf (push.js) ---------- */
// Schwebt nicht über den Karten, sondern steht unter „Mehr“ → Erinnerungen
let pushBtn = null;
function parkPush() {
  const b = document.querySelector('[data-push-knopf]');
  if (b) pushBtn = b;
  if (!pushBtn) return;
  if (!pushBtn.isConnected && !pushBtn.parentElement) { pushBtn = null; return; }   // von push.js entfernt
  const slot = document.getElementById('push-slot');
  if (slot && pushBtn.parentElement !== slot) slot.append(pushBtn);
}
new MutationObserver(parkPush).observe(document.body, { childList: true, subtree: true });

/* ---------- Start ---------- */
render();
// Bleibt die App über den Monatswechsel offen, sonst stünden neue Buchungen auf dem 1. des alten Monats
let standTag = todayStr();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || standTag === todayStr()) return;
  if (ui.month === standTag.slice(0, 7)) ui.month = nowMonth();
  standTag = todayStr();
  if (!dlg.open && !['settings', 'msgs', 'notes'].includes(ui.tab)) render();   // dort könnte gerade etwas getippt sein
});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
// Automatische Aktualisierung: beim Öffnen nach einer neuen Version suchen; wird sie übernommen, einmal neu laden.
if ('serviceWorker' in navigator) {
  // Beim ersten Öffnen aus Jarvis steuert dessen Service Worker die Seite, das ist kein Update dieser App
  const steuert = navigator.serviceWorker.controller;
  const hadController = !!steuert && steuert.scriptURL === new URL('sw.js', document.baseURI).href;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js').then((reg) => reg.update()).catch(() => {});
}
