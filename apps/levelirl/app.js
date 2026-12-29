(function () {
  'use strict';
  const L = window.Logic;
  const STORE = 'levelirl.v1';
  // Bei jeder spürbaren Änderung Kennung und Punkte ersetzen (und VERSION in sw.js erhöhen)
  const NEWS_ID = '2026-12-29-design';
  const NEWS = [
    ['Quests:', 'Drei Felder zeigen, wie viele Tagesquests du schon hast. Beim Abhaken fliegt ein Punkt hinein.'],
    ['Alle drei geschafft?', 'Dann gibt es einen eigenen Abschluss.'],
    ['Aufgeräumt:', 'Neon leuchtet nur noch da, wo es drauf ankommt.'],
  ];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => L.dayKey(new Date());
  const AVATARS = ['🦊', '🐺', '🐉', '🤖', '🥷', '👾', '🦁', '💀'];
  const DEVICES = ['PlayStation', 'Handy', 'Xbox', 'PC', 'Switch'];
  const DREAMS = ['💪 Fitter werden', '🚗 Führerschein', '💶 Geld verdienen', '🎮 Eigenes Setup', '🧑‍🤝‍🧑 Mehr mit Freunden', '🎸 Neues Können', '📈 Bessere Noten', '😴 Besser schlafen'];

  const blank = () => ({ profile: null, sessions: [], zero: {}, quests: {}, confirmed: {}, own: [], rewards: [], parent: null, timer: null, news: null, lastDev: null });
  let S = load(), tab = 'home', shownDay = today();

  function load() {
    try { return Object.assign(blank(), JSON.parse(localStorage.getItem(STORE))); } catch (e) { return blank(); }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { toast('Speichern nicht möglich – Speicher voll oder privater Modus?'); }
  }

  // ---- Effekte --------------------------------------------------------
  let toastTimer;
  // Kurze Meldung oben; mit undo erscheint ein „Rückgängig“-Knopf (länger sichtbar)
  function toast(text, undo) {
    const el = $('toast');
    el.textContent = text;
    if (undo) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Rückgängig';
      b.addEventListener('click', (e) => { e.stopPropagation(); el.classList.remove('show'); undo(); });
      el.append(b);
    }
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), undo ? 5000 : 2400);
  }

  function confetti(count) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = $('fx'), ctx = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight;
    const colors = ['#22e1ff', '#8b5cf6', '#ff3da6', '#b6ff3b', '#ffb020'];
    const bits = Array.from({ length: count }, (_, i) => ({ x: innerWidth / 2, y: innerHeight * .55, vx: (Math.random() - .5) * 13, vy: -Math.random() * 15 - 3, s: 5 + Math.random() * 7, c: colors[i % colors.length] }));
    let frame = 0;
    (function step() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (++frame > 100) return;
      for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += .45; ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.s, b.s * .6); }
      requestAnimationFrame(step);
    })();
  }

  let audio;
  function sound(notes) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      notes.forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .09;
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .14);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .15);
      });
    } catch (e) { /* ohne Ton weiter */ }
    if (navigator.vibrate) navigator.vibrate(30);
  }

  // Änderung speichern und XP/Level-Up feiern
  function commit(change, message) {
    const before = L.xp(S), lvlBefore = L.level(before).level;
    change();
    save();
    const after = L.xp(S), lvl = L.level(after);
    render(false);
    const gain = after - before;
    if (message || gain > 0) toast((message || '') + (gain > 0 ? (message ? ' ' : '') + '+' + gain + ' XP' : ''));
    if (gain > 0) { sound([523, 659, 784]); confetti(50); }
    if (lvl.level > lvlBefore) {
      sound([523, 659, 784, 1046, 1318]); confetti(180);
      $('levelup').innerHTML = `<div class="pop"><div style="font-size:5rem">${S.profile.avatar}</div><h1 class="grad" style="font-size:3.2rem">LEVEL UP!</h1><div class="huge">${lvl.level}</div><p class="rank">${lvl.rank}</p><p class="xp">Belohnungspunkte: +${L.levelPoints(lvl.level) - L.levelPoints(lvlBefore)}</p>${Math.floor(lvl.level / 10) > Math.floor(lvlBefore / 10) ? `<h2 style="margin-top:14px">Das kommt als Nächstes</h2>${roadmapTable(lvl.level)}` : ''}<br><button class="btn" data-act="closeLevel">Weiter</button></div>`;
      $('levelup').hidden = false;
    }
  }

  // ---- Sheets ---------------------------------------------------------
  let sheetTimer;
  const openSheet = (html) => { clearTimeout(sheetTimer); $('sheet').classList.remove('out'); $('sheet-body').innerHTML = html; $('sheet').hidden = false; document.body.classList.add('sheet-open'); };
  // Weich ausblenden; ein direkt danach geöffnetes Fenster bricht das Ausblenden ab
  const closeSheet = () => {
    unlocked = false; document.body.classList.remove('sheet-open');
    const sh = $('sheet');
    if (sh.hidden) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { sh.hidden = true; return; }
    sh.classList.add('out');
    clearTimeout(sheetTimer);
    sheetTimer = setTimeout(() => { sh.hidden = true; sh.classList.remove('out'); }, 180);
  };

  function showNews() {
    if (!S.profile || S.news === NEWS_ID) return;
    openSheet(`<h3>✨ Neu im Update</h3><ul>${NEWS.map(([h, t]) => `<li><b>${esc(h)}</b> ${esc(t)}</li>`).join('')}</ul><button class="btn" data-act="newsOk">Alles klar</button>`);
  }

  // ---- Onboarding -----------------------------------------------------
  let ob = null, draft = null;
  const hours = (v) => L.fmt(v * 60);
  const STEPS = [
    { icon: '🎮', title: 'Dein echtes Leben ist das beste Game', text: 'Erstell deinen Charakter. Dauert eine Minute. Tipp: Leg die Seite vorher auf den Home-Bildschirm.', key: 'name', type: 'name' },
    { icon: '😴', title: 'Wie lange schläfst du im Schnitt?', text: 'Stunden pro Nacht.', key: 'sleep', type: 'range', min: 4, max: 12, step: .5, label: hours },
    { icon: '🏫', title: 'An wie vielen Tagen hast du Schule oder Ausbildung?', text: 'Tage pro Woche, ab Montag gezählt.', key: 'schoolDays', type: 'range', min: 0, max: 6, step: 1, label: (v) => v + (v === 1 ? ' Tag' : ' Tage') },
    { icon: '⏱️', title: 'Wie lange bist du dort an so einem Tag?', text: 'Unterricht oder Arbeit inklusive Pausen.', key: 'school', type: 'range', min: 0, max: 11, step: .5, label: hours },
    { icon: '🚌', title: 'Und der Weg hin und zurück?', text: 'Zusammen, pro Tag.', key: 'way', type: 'range', min: 0, max: 4, step: .25, label: hours },
    { icon: '📚', title: 'Hausaufgaben und Lernen?', text: 'Im Schnitt pro Schultag. Ehrlich ist besser als schön.', key: 'homework', type: 'range', min: 0, max: 4, step: .25, label: hours },
    { icon: '⚽', title: 'Verein, Sport, Hobbys, draußen?', text: 'Stunden pro Woche, alles zusammen.', key: 'hobby', type: 'range', min: 0, max: 30, step: 1, label: hours },
    { icon: '🕹️', title: 'Worauf zockst du?', text: 'Mehrere möglich.', key: 'devices', type: 'chips', options: DEVICES },
    { icon: '🔮', title: 'Schätz mal: Wie lange zockst du am Tag?', text: 'Handy-Games zählen mit. Später siehst du, ob du richtig lagst.', key: 'guess', type: 'range', min: 0, max: 14, step: .5, label: hours },
    { icon: '✨', title: 'Was hättest du gern mehr?', text: 'Mehrere möglich.', key: 'dreams', type: 'chips', options: DREAMS },
    { icon: '🎯', title: 'Dein Tagesziel – du bestimmst', text: 'Maximal so lange zocken. Lieber ein Ziel, das du wirklich schaffst.', key: 'goal', type: 'range', min: .5, max: 10, step: .5, label: hours },
    { icon: '🎉', title: 'Und am Wochenende?', text: 'Samstag und Sonntag dürfen ein eigenes Ziel haben. Pro Tag.', key: 'goalWE', type: 'range', min: .5, max: 10, step: .5, label: hours }
  ];
  const DEFAULTS = { name: '', avatar: '🦊', sleep: 8, schoolDays: 5, school: 7, way: 1, homework: .75, hobby: 3, devices: ['PlayStation', 'Handy'], guess: 4, dreams: [], goal: 3, goalWE: 4 };

  function renderOnboarding() {
    $('nav').hidden = true;
    const bar = `<div class="steps">${STEPS.concat(0).map((_, i) => `<i class="${i <= ob ? 'on' : ''}"></i>`).join('')}</div>`;
    if (ob === STEPS.length) {
      const b = L.dayBudget(draft, '2026-11-23'), share = b.free ? Math.round((draft.guess * 60 / b.free) * 100) : 100;
      $('view').innerHTML = `${bar}<div class="center-text"><div class="ob-icon pop">${draft.avatar}</div><h1>${esc(draft.name)}, dein Charakter steht.</h1></div>
        <div class="card"><h2>Ein Schultag von dir</h2>${dayBar(draft, '2026-11-23', draft.guess * 60)}</div>
        <div class="card glow center-text"><p class="muted">Wenn deine Schätzung stimmt, zockst du pro Jahr</p><div class="huge grad">${L.yearDays(draft.guess * 60)}</div><p><b>komplette Tage – rund um die Uhr.</b></p><p class="muted small">An Schultagen sind das ${share} % deiner freien Zeit.</p></div>
        <div class="ob-actions"><button class="btn" data-act="obDone">Game starten 🚀</button><button class="btn ghost" data-act="obBack">Zurück</button></div>`;
      return;
    }
    const st = STEPS[ob], v = draft[st.key];
    let body = '';
    if (st.type === 'name') {
      body = `<input type="text" id="ob-name" maxlength="20" placeholder="Dein Name oder Gamertag" value="${esc(v)}" autocomplete="off"><div class="avatars">${AVATARS.map((a) => `<button data-act="avatar" data-v="${a}" class="${a === draft.avatar ? 'on' : ''}">${a}</button>`).join('')}</div>`;
    } else if (st.type === 'range') {
      body = `<div class="value grad" id="ob-value">${st.label(v)}</div><input type="range" id="ob-range" min="${st.min}" max="${st.max}" step="${st.step}" value="${v}" aria-label="${esc(st.title)}">`;
    } else {
      body = `<div class="chips">${st.options.map((o) => `<button class="chip ${v.includes(o) ? 'on' : ''}" data-act="obChip" data-v="${esc(o)}">${o}</button>`).join('')}</div>`;
    }
    $('view').innerHTML = `${bar}<div class="ob-icon pop">${st.icon}</div><h1>${st.title}</h1><p class="muted" style="margin:8px 0 18px">${st.text}</p>${body}
      <div class="ob-actions"><button class="btn" data-act="obNext">Weiter</button>${ob || S.profile ? '<button class="btn ghost" data-act="obBack">Zurück</button>' : ''}</div>`;
    const range = $('ob-range');
    if (range) range.addEventListener('input', () => { draft[st.key] = Number(range.value); $('ob-value').textContent = st.label(draft[st.key]); });
    const name = $('ob-name');
    if (name) name.addEventListener('input', () => { draft.name = name.value; });
  }

  const startOnboarding = (step) => { ob = step; draft = JSON.parse(JSON.stringify(S.profile || DEFAULTS)); if (draft.goalWE == null) draft.goalWE = draft.goal; render(true); };

  // ---- Bausteine ------------------------------------------------------
  function dayBar(profile, key, gamed) {
    const b = L.dayBudget(profile, key);
    const parts = [['Schlaf', b.sleep, '#5b6cff'], ['Schule + Weg', b.school, '#ffb020'], ['Lernen', b.homework, '#ffe45e'], ['Hobbys', b.hobby, '#b6ff3b'], ['Zocken', gamed, '#ff3da6'], ['Übrige Zeit', Math.max(0, b.free - gamed), '#4a4570']].filter((p) => p[1] > 0);
    const total = Math.max(1440, parts.reduce((a, p) => a + p[1], 0));
    return `<div class="daybar">${parts.map((p) => `<i style="width:${(p[1] / total) * 100}%;background:${p[2]}"></i>`).join('')}</div>
      <div class="legend">${parts.map((p) => `<span style="--c:${p[2]}">${p[0]} <b>${L.fmt(p[1])}</b></span>`).join('')}</div>`;
  }

  function header() {
    const t = today(), lv = L.level(L.xp(S)), p = S.profile;
    return `<header class="row"><div class="avatar">${p.avatar}<em>${lv.level}</em></div>
      <div class="grow"><div class="rank">${esc(p.name)} · <span class="grad">${lv.rank}</span></div><div class="xpbar"><i style="width:${(lv.into / lv.need) * 100}%"></i></div><div class="muted small">${lv.into} / ${lv.need} XP bis Level ${lv.level + 1}</div></div>
      <div class="flame" title="Tage in Folge mit eingetragener Spielzeit"><b>🔥</b><strong>${L.streak(S, t)}</strong><small>Serie</small></div></header>`;
  }

  const running = () => (S.timer ? Math.max(0, Date.now() - S.timer.start) : 0);
  const clock = (ms) => { const s = Math.floor(ms / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':'); };
  // Heutige Minuten inklusive laufender Sitzung
  const liveMinutes = () => L.minutesOn(S, today()) + (S.timer ? L.splitSession(S.timer.start, Date.now(), S.timer.dev).filter((x) => x.date === today()).reduce((a, x) => a + x.min, 0) : 0);

  function ring() {
    const min = liveMinutes(), goal = L.goalOn(S.profile, today()), C = 2 * Math.PI * 100;
    const frac = Math.min(1, min / goal);
    const color = min > goal ? '#ff3da6' : frac > .75 ? '#ffb020' : '#22e1ff';
    const sub = min > goal ? L.fmt(min - goal) + ' über deinem Ziel' : 'noch ' + L.fmt(goal - min).replace(/ /g, '\u00a0') + '<br>bis zum Limit';
    return `<div class="ring ${S.timer ? 'live' : ''}"><svg viewBox="0 0 232 232" aria-hidden="true"><circle class="track" cx="116" cy="116" r="100"/><circle class="val" cx="116" cy="116" r="100" style="color:${color};stroke-dasharray:${C};stroke-dashoffset:${C * (1 - frac)};opacity:${min ? 1 : 0}"/></svg>
      <div><div class="muted small">${S.timer ? 'Session läuft · ' + esc(S.timer.dev) : 'Heute gezockt'}</div><strong id="ring-time">${S.timer ? clock(running()) : L.fmt(min)}</strong><div class="small" style="color:${color}">${S.timer ? 'heute ' + L.fmt(min) : sub}</div></div></div>`;
  }

  function questCard(q, key, boss) {
    const done = !!(S.quests[key] && S.quests[key][q.id]);
    const sealed = !!S.confirmed[key + '|' + q.id];
    const seal = sealed ? ' · ✔ bestätigt' : done ? '<br>⏳ wartet auf Eltern' : '';
    return `<div class="card quest ${done ? 'done' : ''} ${boss ? 'boss' : ''}"><div class="ico">${q.icon}</div><div class="grow"><h3>${esc(q.title)}</h3>${q.text ? `<p class="small muted">${esc(q.text)}</p>` : ''}<span class="xp">+${q.xp} XP${seal}</span></div>
      <button class="check" data-act="quest" data-id="${q.id}" data-key="${key}" data-xp="${q.xp}" aria-label="${done ? 'Erledigt – zurücknehmen' : 'Als erledigt markieren'}">✓</button></div>`;
  }

  function rewardCard() {
    const waiting = L.pending(S).length;
    if (!S.parent) return waiting ? `<div class="card"><h2>⏳ Wartet auf Bestätigung: ${waiting}</h2><p class="muted small">XP gibt es erst, wenn deine Eltern bestätigt haben. Dafür brauchen sie einmal ihre PIN.</p><button class="link" data-act="parent">Eltern-PIN einrichten →</button></div>` : '';
    const open = S.rewards.filter((r) => !r.redeemed), have = L.balance(S);
    const list = open.map((r) => `<div class="reward"><div class="row between"><b>${esc(r.title)}</b><span class="small">${Math.min(have, r.cost)} / ${r.cost}</span></div><div class="xpbar"><i style="width:${Math.min(100, (have / r.cost) * 100)}%"></i></div>${have >= r.cost ? '<p class="small xp">Freigeschaltet! Zeig es deinen Eltern.</p>' : ''}</div>`).join('');
    return `<div class="card"><h2>🎁 Belohnungen · ${have} Punkt${have === 1 ? '' : 'e'}</h2>${list || '<p class="muted small">Noch keine Belohnung hinterlegt.</p>'}<p class="muted small" style="margin-top:10px">1 Punkt je Level, bei jedem zehnten 3.${waiting ? ` ⏳ Wartet auf Bestätigung: ${waiting}` : ''}</p><button class="link" data-act="parent">Eltern-Bereich →</button></div>`;
  }

  function roadmapTable(lvl) {
    return `<table class="road"><tr><th>Level</th><th>Rang</th><th>ab XP</th><th>Punkte</th></tr>${L.roadmap(lvl).map((r) => `<tr class="${r.level <= lvl ? 'reached' : ''}"><td>${r.level}</td><td>${r.rank}</td><td>${r.xp.toLocaleString('de-DE')}</td><td>+${r.points}</td></tr>`).join('')}</table>`;
  }

  // ---- Ansichten ------------------------------------------------------
  // Nach langer Session eine kleine Pause vorschlagen (ab 60 Minuten am Stück)
  function pauseHinweis() {
    if (!S.timer) return '';
    const seit = Math.round((Date.now() - S.timer.start) / 60000);
    if (seit < 60) return '';
    return `<div class="card tip"><b>🧃</b><div><h2>Pause?</h2><p>Du spielst seit ${L.fmt(seit)} am Stück. Steh kurz auf, trink etwas und schau aus dem Fenster.</p></div></div>`;
  }
  function viewHome() {
    const t = today(), quests = L.ownQuests(S, t).concat(L.dailyQuests(t, L.minutesOn(S, t)));
    const next = quests.find((q) => !(S.quests[t] && S.quests[t][q.id]));
    const y = L.addDays(t, -1), missedYesterday = !L.checked(S, y) && L.loggedDays(S).some((k) => k < y);
    return `${header()}
      <div class="card glow">${ring()}
        <button class="big ${S.timer ? 'stop' : ''}" data-act="${S.timer ? 'stop' : 'start'}">${S.timer ? '■ Session beenden' : '▶ Ich zocke jetzt'}</button>
        <div class="quick"><button class="chip" data-act="add">＋ Nachtragen</button>${L.checked(S, t) || S.timer ? '<button class="chip" data-act="entries">✏️ Einträge</button>' : '<button class="chip" data-act="zero">👻 Heute gar nicht</button>'}</div>
      </div>
      ${missedYesterday ? '<div class="card"><b>Gestern fehlt noch.</b> <span class="muted">Nachtragen rettet deine Serie.</span><br><button class="link" data-act="addYesterday">Gestern nachtragen →</button></div>' : ''}
      ${pauseHinweis()}
      ${rewardCard()}
      <div class="card tip"><b>🤖</b><div><h2>Dein Coach</h2><p>${esc(L.tip(S, t))}</p></div></div>
      <div class="card"><h2>Dein Tag heute</h2>${dayBar(S.profile, t, liveMinutes())}</div>
      ${next ? `<h2 style="margin-top:22px">Nächste Quest</h2>${questCard(next, t)}` : '<div class="card center-text alle">🏆 <b>Alle Quests für heute geschafft!</b></div>'}
      <div class="push-platz" data-push-platz></div>`;
  }

  const OHNE_BILDSCHIRM = ['Bau etwas aus Dingen, die du findest.', 'Zeichne dein Zimmer von oben.', 'Spiel eine Runde Karten mit jemandem.', 'Geh raus und finde drei verschiedene Blätter.',
    'Lies ein Kapitel in einem Buch.', 'Back oder koch etwas Kleines mit Hilfe.', 'Räum eine Schublade auf und finde einen Schatz.', 'Erfinde eine eigene Superheldin oder einen eigenen Superhelden.',
    'Mach 10 Hampelmänner und 10 Kniebeugen.', 'Schreib jemandem eine Nachricht auf Papier.', 'Lern einen Zaubertrick.', 'Bau eine Höhle aus Decken.'];
  let letzteIdee = '';
  // Fortschritt der Tagesquests als drei Felder, bei allen dreien ein Abschluss
  function questStand(done) {
    const felder = `<div class="qfelder" role="img" aria-label="${done} von 3 geschafft">${[0, 1, 2].map((i) => `<i class="${i < done ? 'an' : ''}"></i>`).join('')}</div>`;
    if (done < 3) return `<div class="qstand"><b>${done} von 3 geschafft</b>${felder}</div>`;
    return `<div class="card qstand voll"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="100" d="M5 12.5l4.5 4.5L19 7.5"/></svg><div class="grow"><b>Alle drei geschafft!</b><span>${S.parent ? 'Lass sie von deinen Eltern bestätigen, dann gibt es XP.' : 'Stark. Morgen warten neue Quests.'}</span>${felder}</div></div>`;
  }
  function viewQuests() {
    const t = today(), mon = L.monday(t);
    const quests = L.dailyQuests(t, L.minutesOn(S, t));
    const done = quests.filter((q) => S.quests[t] && S.quests[t][q.id]).length, own = L.ownQuests(S, t);
    return `${header()}${own.length ? `<h2 style="margin-top:22px">🏠 Von deinen Eltern</h2>${own.map((q) => questCard(q, t)).join('')}` : ''}<h2 style="margin-top:22px">Tagesquests</h2>${questStand(done)}${quests.map((q) => questCard(q, t)).join('')}
      <h2 style="margin-top:22px">🐉 Boss der Woche · noch ${7 - L.weekday(t)} ${L.weekday(t) === 6 ? 'Tag' : 'Tage'}</h2>${questCard(L.bossQuest(t), mon, true)}
      ${rewardCard()}
      <button class="btn ghost" data-act="idee" style="margin-top:14px">🎲 Was mache ich ohne Bildschirm?</button>
      ${letzteIdee ? `<div class="card" role="status">${esc(letzteIdee)}</div>` : ''}
      <p class="muted small center-text" style="margin-top:14px">Abhaken, dann bestätigen lassen: Erst dann gibt es XP. Morgen gibt es neue Quests.</p>`;
  }

  function viewStats() {
    const t = today(), w = L.week(S, t), p = S.profile;
    const max = Math.max(...w.days.map((d) => L.goalOn(p, d.date)), ...w.days.map((d) => d.min), 60);
    const names = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    const month = S.sessions.filter((x) => x.date.slice(0, 7) === t.slice(0, 7)).reduce((a, x) => a + x.min, 0);
    const diff = w.prevLogged && w.logged ? w.avg - w.prevAvg : null;
    const reality = w.logged >= 3
      ? `<p>Geschätzt: <b>${L.fmt(p.guess * 60)}</b> am Tag. Echt diese Woche: <b>${L.fmt(w.avg)}</b>.</p><p class="muted small">${w.avg > p.guess * 60 + 30 ? 'Es ist mehr, als du dachtest.' : w.avg < p.guess * 60 - 30 ? 'Weniger als gedacht – nice.' : 'Ziemlich gut eingeschätzt.'}</p>`
      : `<p class="muted">Ab 3 eingetragenen Tagen siehst du hier, ob deine Schätzung (${L.fmt(p.guess * 60)}) stimmt.</p>`;
    // Der ruhigste Tag der Woche mit Eintrag
    const ruhig = w.days.filter((d) => d.logged).sort((a, b) => a.min - b.min)[0];
    const ruhigHTML = ruhig ? `<div class="card"><b>🌿 Ruhigster Tag: ${names[(L.parse(ruhig.date).getDay() + 6) % 7]}</b> <span class="muted">mit ${L.fmt(ruhig.min)}</span></div>` : '';
    const bisHeute = w.days.filter((d) => d.date <= t && d.logged);
    const imZiel = bisHeute.filter((d) => L.underGoal(S, d.date)).length;
    return `${header()}
      ${ruhigHTML}
      <div class="card"><h2>Diese Woche</h2><div class="bars">${w.days.map((d, i) => `<div><span>${d.logged ? (d.min / 60).toFixed(1).replace('.', ',') : ''}</span><i class="${!d.logged ? 'none' : d.min > L.goalOn(p, d.date) ? 'over' : ''}" style="height:${d.logged ? (d.min / max) * 75 : 2}%"></i>${names[i]}</div>`).join('')}</div>
        <p class="muted small" style="margin-top:8px">${w.logged ? `Stunden pro Tag. Pink = über deinem Ziel. Im Ziel: ${imZiel} von ${bisHeute.length} ${bisHeute.length === 1 ? 'Tag' : 'Tagen'}.` : 'Noch nichts eingetragen diese Woche. Starte den Timer auf der Basis oder trag nach – dann wachsen hier die Balken.'}</p></div>
      <div class="tiles"><div class="card"><span class="muted small">Woche</span><strong>${L.fmt(w.total)}</strong></div><div class="card"><span class="muted small">Monat</span><strong>${L.fmt(month)}</strong></div>
        <div class="card"><span class="muted small">Ø pro Tag</span><strong>${w.logged ? L.fmt(w.avg) : '–'}</strong></div><div class="card"><span class="muted small">zur Vorwoche</span><strong>${diff === null ? '–' : (diff > 0 ? '▲ ' : diff < 0 ? '▼ ' : '') + L.fmt(Math.abs(diff))}</strong></div></div>
      ${w.avg ? `<div class="card glow center-text"><p class="muted">Bei diesem Tempo sind das pro Jahr</p><div class="huge grad">${L.yearDays(w.avg)}</div><p><b>komplette Tage vor dem Screen.</b></p><p class="muted small">Eine Stunde weniger am Tag schenkt dir ${L.yearDays(60)} volle Tage im Jahr${p.dreams.length ? ' – Zeit für: ' + esc(p.dreams.join(', ')) : ''}.</p></div>` : ''}
      <div class="card"><h2>Realitäts-Check</h2>${reality}</div>
      <div class="card"><h2>🗺️ Level-Fahrplan</h2>${roadmapTable(L.level(L.xp(S)).level)}<p class="muted small" style="margin-top:10px">Bei jedem zehnten Level gibt es 3 Punkte und die nächste Übersicht.</p></div>
      <h2 style="margin-top:22px">Abzeichen · ${L.badges(S, t).filter((b) => b.got).length} / ${L.badges(S, t).length}</h2><div class="badges">${L.badges(S, t).map((b) => `<div class="badge ${b.got ? '' : 'locked'}"><b>${b.icon}</b><strong>${b.name}</strong><span class="muted">${b.text}</span></div>`).join('')}</div>`;
  }

  // Erledigte Quests, die die Eltern noch nicht bestätigt haben (gleiche Zählung wie im Eltern-Bereich)
  function wartendeQuests() {
    if (!S.parent) return '';
    const n = L.pending(S).length;
    return n
      ? `<p><b>${n}</b> erledigte ${n === 1 ? 'Quest wartet' : 'Quests warten'} auf deine Bestätigung.</p>`
      : '<p class="muted small">Alle erledigten Quests sind bestätigt.</p>';
  }

  function viewProfile() {
    const p = S.profile;
    return `${header()}
      <div class="card"><h2>Eltern-Bereich</h2>${wartendeQuests()}<p class="muted small">${S.parent ? 'Hier bestätigen deine Eltern Quests und legen Belohnungen an. Mit ihrer PIN.' : 'XP gibt es erst, wenn deine Eltern bestätigen. Gib ihnen für die PIN kurz dein Handy.'}</p><br><button class="btn" data-act="parent">🔒 ${S.parent ? 'Öffnen' : 'Eltern-PIN einrichten'}</button></div>
      <div class="card"><h2>Mit den Eltern teilen</h2><p class="muted small">Nur wenn du willst. Du siehst vorher genau, was rausgeht. Von allein wird kein Bericht verschickt.</p><br><button class="btn ghost" data-act="report">📤 Wochenbericht ansehen</button></div>
      <div class="card"><h2>Dein Charakter</h2><div class="ziele"><div><span class="muted small">Mo bis Fr</span><strong>${L.fmt(p.goal * 60)}</strong></div><div><span class="muted small">Sa und So</span><strong>${L.fmt((p.goalWE ?? p.goal) * 60)}</strong></div></div><button class="btn ghost" data-act="goals">🎯 Zeitziele ändern</button><button class="btn ghost" data-act="editAll">Alle Angaben ändern</button></div>
      <div class="card"><h2>Spielzeit nachschauen</h2><p class="small"><b>iPhone:</b> Einstellungen → Bildschirmzeit.<br><b>Android:</b> Einstellungen → Digitales Wohlbefinden.<br><b>PlayStation / Xbox:</b> Die App kann das nicht auslesen – nutz den Timer beim Start der Konsole.</p></div>
      <div class="card"><h2>Als App installieren</h2><p class="muted small">Am besten zuerst installieren und dann einrichten.</p><p class="small"><b>iPhone:</b> in Safari auf Teilen → „Zum Home-Bildschirm“.<br><b>Android:</b> Menü ⋮ → „App installieren“.</p></div>
      <div class="card"><h2>Deine Daten</h2><p class="muted small">Deine Daten liegen auf diesem Gerät und in deiner Gruppe im Internet. Wer den Gruppencode hat, kann sie sehen.</p><button class="link" data-act="reset">Alles löschen …</button></div>`;
  }

  function reportText() {
    const t = today(), w = L.week(S, t), lv = L.level(L.xp(S));
    const quests = w.days.reduce((a, d) => a + Object.keys(S.quests[d.date] || {}).filter((id) => S.confirmed[d.date + '|' + id]).length, 0);
    const under = w.days.filter((d) => L.underGoal(S, d.date)).length;
    return `Level IRL – meine Woche\n🎮 Gezockt: ${L.fmt(w.total)} (Tage eingetragen: ${w.logged})\n📊 Schnitt: ${w.logged ? L.fmt(w.avg) : '–'} pro Tag, Ziel ${L.fmt(S.profile.goal * 60)}${(S.profile.goalWE ?? S.profile.goal) !== S.profile.goal ? `, am Wochenende ${L.fmt(S.profile.goalWE * 60)}` : ''}\n🎯 Tage im Ziel: ${under}\n✅ Quests bestätigt: ${quests}\n⭐ Level ${lv.level} (${lv.rank}), Serie in Tagen: ${L.streak(S, t)}`;
  }

  function render(animate) {
    const view = $('view');
    view.className = animate ? 'view-in' : '';
    if (ob !== null) return renderOnboarding();
    $('nav').hidden = false;
    for (const b of $('nav').children) b.classList.toggle('on', b.dataset.tab === tab);
    view.innerHTML = { home: viewHome, quests: viewQuests, stats: viewStats, profile: viewProfile }[tab]();
  }

  // ---- Eintragen ------------------------------------------------------
  let form = null;
  const devices = () => (S.profile.devices.length ? S.profile.devices : DEVICES);
  const devChips = (selected) => `<div class="chips">${devices().map((d) => `<button class="chip ${d === selected ? 'on' : ''}" data-act="formDev" data-v="${d}">${d}</button>`).join('')}</div>`;

  function addSheet() {
    openSheet(`<h3>Spielzeit nachtragen</h3>
      <div class="chips">${[['Heute', 0], ['Gestern', 1]].map(([n, i]) => `<button class="chip ${form.back === i ? 'on' : ''}" data-act="formDay" data-v="${i}">${n}</button>`).join('')}</div>
      <label>Wie lange?</label><div class="chips">${[15, 30, 60, 120, 180, 240].map((m) => `<button class="chip ${form.min === m ? 'on' : ''}" data-act="formMin" data-v="${m}">${L.fmt(m)}</button>`).join('')}</div>
      <label for="f-min">Oder genau in Minuten</label><input type="number" id="f-min" inputmode="numeric" min="1" max="1440" value="${form.min || ''}">
      <label>Womit?</label>${devChips(form.dev)}
      <button class="btn" data-act="formSave">Eintragen</button><button class="btn ghost" data-act="close">Abbrechen</button>`);
    $('f-min').addEventListener('input', (e) => { form.min = Number(e.target.value); });
  }

  // start = Beginn der laufenden Session: Beenden zwei Geräte dieselbe, hat sie dieselbe Kennung und zählt nach dem Abgleich nur einmal
  function addEntries(entries, start) {
    for (const e of entries) {
      const room = 1440 - L.minutesOn(S, e.date);
      if (room <= 0) continue;
      S.sessions.push({ id: start ? start + '-' + e.date : Date.now() + '-' + Math.random().toString(36).slice(2, 7), date: e.date, min: Math.min(room, e.min), dev: e.dev });
      delete S.zero[e.date];
    }
  }

  function entriesSheet() {
    const t = today(), keys = [t, L.addDays(t, -1)];
    const list = S.sessions.filter((x) => keys.includes(x.date)).reverse();
    openSheet(`<h3>Einträge heute & gestern</h3>${list.map((x) => `<div class="entry"><span>${x.date === t ? 'Heute' : 'Gestern'} · ${esc(x.dev)} · <b>${L.fmt(x.min)}</b></span><button data-act="del" data-v="${x.id}" aria-label="Eintrag löschen">🗑️</button></div>`).join('') || '<p class="muted">Keine Spielzeit eingetragen.</p>'}<button class="btn ghost" data-act="close">Schließen</button>`);
  }

  function finishTimer(minutes) {
    if (!S.timer) return;
    const { start, dev } = S.timer;
    commit(() => { addEntries(L.splitSession(start, start + minutes * 60000, dev), start); S.timer = null; }, 'Session gespeichert.');
  }

  // ---- Eltern-Bereich -------------------------------------------------
  // Offen nur, solange das Fenster offen ist. Die PIN wird nicht im Klartext gespeichert.
  let unlocked = false;
  async function pinHash(pin, salt) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  const pinField = (id, label) => `<label for="${id}">${label}</label><input type="password" id="${id}" inputmode="numeric" maxlength="4" autocomplete="off">`;

  function setupSheet(intro) {
    openSheet(`<h3>Eltern-PIN festlegen</h3><p>${intro}</p>${pinField('p-new', '4 Ziffern')}${pinField('p-again', 'Noch einmal')}<button class="btn" data-act="pinSave">Speichern</button><button class="btn ghost" data-act="close">Abbrechen</button>`);
  }

  function guideSheet() {
    openSheet(`<h3>Kurz erklärt für Eltern</h3>
      <ul>
        <li><b>Abhaken und bestätigen:</b> Ihr Kind hakt Quests ab, Sie bestätigen nur, was wirklich passiert ist. Erst dann gibt es XP.</li>
        <li><b>XP je Aufgabe:</b> Familie 50, Bewegung 30, Kleinkram wie Wasser trinken 10, Wochen-Boss 150.</li>
        <li><b>Eigene Quests:</b> Sie können selbst Aufgaben anlegen, täglich, nur am Wochenende oder einmalig.</li>
        <li><b>Punkte:</b> Für jedes neue Level 1 Punkt, bei Level 10, 20, 30 … 3 Punkte. Mit Punkten werden Ihre Belohnungen bezahlt.</li>
        <li><b>Tempo:</b> Am Anfang kommen die Punkte schnell. Später etwa einer pro Woche, wenn gut mitgemacht wird.</li>
      </ul>
      <h2 style="margin-top:18px">Vorschlag für Preise</h2>
      <table class="road"><tr><th>Belohnung</th><th>Punkte</th><th>später etwa</th></tr>
        <tr><td>Klein: Lieblingsessen aussuchen</td><td>3</td><td>3 Wochen</td></tr>
        <tr><td>Mittel: Kinoabend</td><td>6</td><td>6 Wochen</td></tr>
        <tr><td>Groß: z. B. Geld für ein Spiel</td><td>15</td><td>3 Monate</td></tr>
      </table>
      <p class="muted small" style="margin-top:12px">Am besten gemeinsam mit Ihrem Kind festlegen. Zugesagtes dann auch einlösen. Die Spielzeit bringt weder XP noch Punkte.</p>
      <button class="btn" data-act="guideOk">Verstanden</button>`);
    $('sheet-body').scrollTop = 0;
  }

  // Beim allerersten Mal zuerst die Erklärung zeigen
  const enterParent = () => { if (S.parent.guide) { $('sheet-body').scrollTop = 0; parentSheet(); } else guideSheet(); };

  function parentSheet() {
    const waiting = L.pending(S), have = L.balance(S), scroll = $('sheet-body').scrollTop;
    const day = (k) => L.parse(k).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
    openSheet(`<h3>Eltern-Bereich</h3>
      <h2>Zu bestätigen</h2>${waiting.map((q) => `<div class="entry"><span>${q.icon} <b>${esc(q.title)}</b><br><span class="muted small">${day(q.key)} · ${q.xp} XP</span></span><button class="chip" data-act="confirm" data-v="${q.key}|${q.id}">✔ Stimmt</button></div>`).join('') || '<p class="muted small">Nichts offen.</p>'}
      <p class="muted small">Nur bestätigen, was Sie wirklich gesehen haben. Was nicht stimmt, einfach stehen lassen.</p>
      <h2 style="margin-top:22px">Eigene Quests</h2>${S.own.filter((q) => !q.weg).map((q) => `<div class="entry"><span>${q.icon} <b>${esc(q.title)}</b><br><span class="muted small">${WANN[q.wann]} · ${q.xp} XP</span></span><span><button data-act="ownEdit" data-v="${q.id}" aria-label="Quest bearbeiten">✏️</button><button data-act="ownDel" data-v="${q.id}" aria-label="Quest löschen">🗑️</button></span></div>`).join('') || '<p class="muted small">Noch keine. Zum Beispiel „Hund ausführen“ oder „Vokabeln lernen“.</p>'}
      <button class="btn ghost" data-act="ownNew">＋ Eigene Quest anlegen</button>
      <h2 style="margin-top:22px">Belohnungen · Guthaben ${have} P.</h2>${S.rewards.map((r) => `<div class="entry"><span><b>${esc(r.title)}</b><br><span class="muted small">${r.cost} P.${r.redeemed ? ' · eingelöst am ' + day(r.redeemed) : ''}</span></span><span>${!r.redeemed && have >= r.cost ? `<button class="chip on" data-act="redeem" data-v="${r.id}">Einlösen</button>` : ''}${r.redeemed ? '' : `<button data-act="rewardDel" data-v="${r.id}" aria-label="Belohnung löschen">🗑️</button>`}</span></div>`).join('') || '<p class="muted small">Noch keine.</p>'}
      <label for="r-title">Neue Belohnung</label><input type="text" id="r-title" maxlength="40" placeholder="z. B. Kinoabend">
      <label for="r-cost">Kosten in Punkten</label><input type="number" id="r-cost" inputmode="numeric" min="1" max="99" value="3">
      <p class="muted small">Richtwert: klein 3, mittel 6, groß 15 Punkte.</p>
      <button class="btn" data-act="rewardAdd">Belohnung anlegen</button><button class="btn ghost" data-act="guide">❓ So funktioniert’s</button><button class="btn ghost" data-act="pinChange">PIN ändern</button><button class="btn ghost" data-act="close">Fertig und sperren</button>`);
    $('sheet-body').scrollTop = scroll;
  }

  // Eigene Quest anlegen oder ändern (nur entsperrt)
  const WANN = { tag: 'Jeden Tag', we: 'Am Wochenende', einmal: 'Einmalig' };
  const OWN_ICONS = ['🏠', '🐕', '🧹', '📚', '🍽️', '🛒', '🌱', '🚗', '👶', '⭐'];
  function ownSheet(q) {
    const c = (art, v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-act="pick" data-art="${art}" data-v="${v}">${label}</button>`;
    openSheet(`<h3>${q.id ? 'Quest ändern' : 'Eigene Quest'}</h3>
      <label for="o-title">Was ist zu tun?</label><input type="text" id="o-title" maxlength="40" placeholder="z. B. Hund ausführen" value="${esc(q.title || '')}">
      <label for="o-text">Genauer (freiwillig)</label><input type="text" id="o-text" maxlength="120" placeholder="z. B. 20 Minuten, vor dem Abendessen" value="${esc(q.text || '')}">
      <label>Symbol</label><div class="chips symbole">${OWN_ICONS.map((i) => c('icon', i, i, i === (q.icon || '🏠'))).join('')}</div>
      <label>Wie oft?</label><div class="chips">${Object.entries(WANN).map(([k, n]) => c('wann', k, n, k === (q.wann || 'tag'))).join('')}</div>
      <label>Wie viel XP?</label><div class="chips">${[[10, 'Klein · 10'], [30, 'Mittel · 30'], [50, 'Groß · 50']].map(([x, n]) => c('xp', x, n, x === (q.xp || 30))).join('')}</div>
      <button class="btn" data-act="ownSave" data-v="${q.id || ''}">Speichern</button><button class="btn ghost" data-act="ownBack">Zurück</button>`);
    $('sheet-body').scrollTop = 0;
  }

  // Zeitziele direkt ändern, ohne alle Fragen noch einmal
  function goalSheet() {
    const p = S.profile, feld = (id, name, v) => `<label for="${id}">${name}</label><div class="value grad" id="${id}-v" style="font-size:2.4rem;margin:4px 0">${hours(v)}</div><input type="range" id="${id}" min=".5" max="10" step=".5" value="${v}">`;
    openSheet(`<h3>Deine Zeitziele</h3><p class="muted small">Höchstens so lange zocken, pro Tag.</p>${feld('g-wo', 'Montag bis Freitag', p.goal)}${feld('g-we', 'Samstag und Sonntag', p.goalWE ?? p.goal)}<button class="btn" data-act="goalSave">Speichern</button><button class="btn ghost" data-act="close">Abbrechen</button>`);
    ['g-wo', 'g-we'].forEach((id) => $(id).addEventListener('input', (e) => { $(id + '-v').textContent = hours(Number(e.target.value)); }));
  }

  // Änderung durch Eltern: nur im entsperrten Bereich
  function parentChange(change) {
    if (!unlocked) return closeSheet();
    change(); save(); render(false); parentSheet();
  }

  const ACTIONS = {
    idee: () => {
      const andere = OHNE_BILDSCHIRM.filter((x) => x !== letzteIdee);
      letzteIdee = andere[Math.floor(Math.random() * andere.length)];
      render();
    },
    parent: () => {
      if (!S.parent) return setupSheet('<b>Das machen die Eltern.</b> Bitte eine PIN wählen, die Ihr Kind nicht kennt. Sie lässt sich ohne die alte PIN nicht ändern.');
      openSheet(`<h3>Eltern-Bereich</h3><p class="muted small">PIN eingerichtet am ${L.parse(S.parent.since).toLocaleDateString('de-DE')}.</p>${pinField('p-pin', 'Eltern-PIN')}<button class="btn" data-act="unlock">Entsperren</button><button class="btn ghost" data-act="close">Abbrechen</button>`);
    },
    pinSave: async () => {
      const pin = $('p-new').value;
      if (!/^\d{4}$/.test(pin)) return toast('Bitte genau 4 Ziffern.');
      if (pin !== $('p-again').value) return toast('Die Eingaben sind verschieden.');
      if (S.parent && !unlocked) return closeSheet();
      const salt = Math.random().toString(36).slice(2);
      S.parent = { salt, hash: await pinHash(pin, salt), since: today(), fails: 0, lockedUntil: 0, guide: !!(S.parent && S.parent.guide) };
      unlocked = true; save(); render(false); enterParent(); toast('PIN gespeichert.');
    },
    unlock: async () => {
      const p = S.parent;
      if (Date.now() < p.lockedUntil) return toast('Zu viele Versuche – kurz warten.');
      if (await pinHash($('p-pin').value, p.salt) !== p.hash) {
        if (++p.fails >= 5) { p.fails = 0; p.lockedUntil = Date.now() + 5 * 60000; }
        save(); $('p-pin').value = '';
        return toast(p.lockedUntil > Date.now() ? '5 Fehlversuche – 5 Minuten gesperrt.' : 'Falsche PIN.');
      }
      p.fails = 0; unlocked = true; save(); enterParent();
    },
    guideOk: () => { if (!unlocked) return closeSheet(); S.parent.guide = true; save(); $('sheet-body').scrollTop = 0; parentSheet(); },
    guide: () => { if (unlocked) guideSheet(); },
    pinChange: () => { if (unlocked) setupSheet('Neue PIN wählen.'); },
    confirm: (v) => { if (!unlocked) return closeSheet(); commit(() => { S.confirmed[v] = true; }, 'Bestätigt.'); parentSheet(); },
    goals: goalSheet,
    goalSave: () => { S.profile.goal = Number($('g-wo').value); S.profile.goalWE = Number($('g-we').value); save(); closeSheet(); render(false); toast('Zeitziele gespeichert.'); },
    pick: (_, el) => { for (const c of el.parentNode.children) c.classList.toggle('on', c === el); },
    ownNew: () => { if (unlocked) ownSheet({}); },
    ownEdit: (id) => { if (unlocked) ownSheet(S.own.find((q) => q.id === id)); },
    ownBack: () => { $('sheet-body').scrollTop = 0; if (unlocked) parentSheet(); else closeSheet(); },
    ownSave: (id) => {
      const title = $('o-title').value.trim(), wahl = (art) => $('sheet-body').querySelector(`.chip.on[data-art="${art}"]`).dataset.v;
      if (!title) return toast('Was ist zu tun?');
      const q = { title, text: $('o-text').value.trim(), icon: wahl('icon'), wann: wahl('wann'), xp: Number(wahl('xp')) };
      parentChange(() => { const alt = S.own.find((x) => x.id === id); if (alt) Object.assign(alt, q); else S.own.push(Object.assign({ id: 'e' + Date.now() }, q)); });
      toast(id ? 'Quest geändert.' : 'Quest angelegt.');
    },
    // Nur ausblenden: schon Abgehaktes behält Namen und XP
    ownDel: (id) => {
      parentChange(() => { S.own.find((q) => q.id === id).weg = true; });
      toast('Quest entfernt.', () => { S.own.find((q) => q.id === id).weg = false; save(); render(false); if (unlocked) parentSheet(); });
    },
    rewardAdd: () => {
      const title = $('r-title').value.trim(), cost = Math.round(Number($('r-cost').value));
      if (!title) return toast('Wie heißt die Belohnung?');
      if (!(cost >= 1 && cost <= 99)) return toast('Kosten zwischen 1 und 99 Punkten.');
      parentChange(() => { S.rewards.push({ id: 'r' + Date.now(), title, cost }); });
    },
    rewardDel: (id) => {
      const i = S.rewards.findIndex((r) => r.id === id);
      if (i < 0 || !unlocked) return closeSheet();
      const weg = S.rewards[i];
      parentChange(() => { S.rewards.splice(i, 1); });
      toast('Belohnung entfernt.', () => { S.rewards.splice(Math.min(i, S.rewards.length), 0, weg); save(); render(false); if (unlocked) parentSheet(); });
    },
    redeem: (id) => parentChange(() => {
      const r = S.rewards.find((x) => x.id === id);
      if (r && !r.redeemed && L.balance(S) >= r.cost) { r.redeemed = today(); confetti(160); sound([523, 659, 784, 1046]); toast('Eingelöst 🎉'); }
    }),
    closeLevel: () => { $('levelup').hidden = true; },
    close: closeSheet,
    newsOk: () => { S.news = NEWS_ID; save(); closeSheet(); },
    avatar: (v) => { draft.avatar = v; render(false); },
    obChip: (v) => { const list = draft[STEPS[ob].key]; const i = list.indexOf(v); i < 0 ? list.push(v) : list.splice(i, 1); render(false); },
    obNext: () => {
      if (ob === 0) { draft.name = draft.name.trim(); if (!draft.name) return toast('Gib deinem Charakter einen Namen.'); }
      ob++; render(true); scrollTo(0, 0); sound([660]);
    },
    obBack: () => { if (ob === 0) ob = null; else ob--; render(true); },
    obDone: () => {
      const first = !S.profile;
      S.profile = draft; if (first) S.news = NEWS_ID;
      ob = null; tab = 'home'; save(); render(true); scrollTo(0, 0);
      if (first) { sound([523, 659, 784, 1046]); confetti(140); toast('Willkommen im Game, ' + S.profile.name + '!'); }
    },
    editAll: () => { startOnboarding(0); scrollTo(0, 0); },
    start: () => {
      const dev = devices().includes(S.lastDev) ? S.lastDev : devices()[0];
      form = { dev };
      openSheet(`<h3>Womit zockst du?</h3>${devChips(dev)}<button class="btn" data-act="startNow">▶ Timer starten</button><button class="btn ghost" data-act="close">Abbrechen</button>`);
    },
    startNow: () => { S.timer = { start: Date.now(), dev: form.dev }; S.lastDev = form.dev; save(); closeSheet(); render(false); sound([440, 880]); toast('GG – Timer läuft.'); },
    stop: () => {
      const min = Math.round(running() / 60000);
      if (min < 1) { S.timer = null; save(); render(false); return toast('Unter 1 Minute – nicht gespeichert.'); }
      if (min <= 360) return finishTimer(min);
      openSheet(`<h3>Timer vergessen?</h3><p>Er lief <b>${L.fmt(min)}</b>. Wie viele Minuten hast du davon wirklich gezockt?</p><label for="f-real">Minuten</label><input type="number" id="f-real" inputmode="numeric" min="0" max="${min}" value="${min}"><button class="btn" data-act="stopReal">Speichern</button><button class="btn ghost" data-act="close">Weiterlaufen lassen</button>`);
    },
    stopReal: () => {
      const v = Math.round(Number($('f-real').value));
      if (!(v >= 0) || v > Math.round(running() / 60000)) return toast('Bitte eine passende Minutenzahl eingeben.');
      closeSheet(); finishTimer(v);
    },
    add: () => { form = { back: 0, min: 60, dev: devices().includes(S.lastDev) ? S.lastDev : devices()[0] }; addSheet(); },
    addYesterday: () => { ACTIONS.add(); form.back = 1; addSheet(); },
    formDay: (v) => { form.back = Number(v); addSheet(); },
    formMin: (v) => { form.min = Number(v); addSheet(); },
    formDev: (v, el) => { form.dev = v; for (const c of el.parentNode.children) c.classList.toggle('on', c === el); },
    formSave: () => {
      const min = Math.round(form.min);
      if (!(min >= 1 && min <= 1440)) return toast('Zwischen 1 und 1440 Minuten.');
      const date = L.addDays(today(), -form.back);
      if (L.minutesOn(S, date) >= 1440) return toast('Der Tag ist schon voll.');
      closeSheet(); S.lastDev = form.dev;
      commit(() => addEntries([{ date, min, dev: form.dev }]), 'Eingetragen.');
    },
    zero: () => commit(() => { S.zero[today()] = true; }, '👻 Ghost Mode.'),
    entries: entriesSheet,
    del: (id) => {
      const i = S.sessions.findIndex((x) => String(x.id) === id);
      if (i < 0) return;
      const gone = S.sessions[i];
      commit(() => { S.sessions.splice(i, 1); });
      entriesSheet();
      toast('Eintrag gelöscht.', () => { S.sessions.splice(Math.min(i, S.sessions.length), 0, gone); save(); render(false); if (!$('sheet').hidden) entriesSheet(); toast('Wiederhergestellt.'); });
    },
    quest: (_, el) => {
      const { id, key, xp } = el.dataset;
      const day = S.quests[key] || (S.quests[key] = {});
      if (S.confirmed[key + '|' + id]) return toast('Schon von deinen Eltern bestätigt.');
      if (day[id]) return commit(() => { delete day[id]; }, 'Zurückgenommen.');
      commit(() => { day[id] = Number(xp); }, 'Abgehakt – wartet auf deine Eltern.');
      sound([523, 659, 784]); confetti(50);
      const hit = document.querySelector(`.check[data-id="${id}"][data-key="${key}"]`);
      if (hit) hit.classList.add('hit');
      // Punkt fliegt vom Haken ins gefüllte Feld (feinschliff.js)
      const feld = [...document.querySelectorAll('.qfelder i.an')].pop();
      if (hit && feld && key === today() && feld.getBoundingClientRect().top > 60) window.Feinschliff?.bogen(hit, feld);
    },
    report: () => {
      openSheet(`<h3>Dein Wochenbericht</h3><textarea id="f-report" aria-label="Wochenbericht">${esc(reportText())}</textarea><button class="btn" data-act="share">Teilen</button><button class="btn ghost" data-act="close">Doch nicht</button>`);
    },
    share: async () => {
      const text = $('f-report').value;
      try {
        if (navigator.share) { await navigator.share({ text }); closeSheet(); }
        else { await navigator.clipboard.writeText(text); closeSheet(); toast('Kopiert – füg es in den Chat ein.'); }
      } catch (e) { if (e.name !== 'AbortError') toast('Teilen ging nicht – Text bitte selbst kopieren.'); }
    },
    reset: () => openSheet('<h3>Wirklich alles löschen?</h3><p>Level, Quests, Spielzeiten, Belohnungen und Eltern-PIN sind dann weg. Die Gruppe verlässt du dabei. Gelöscht wird nur auf diesem Gerät, die anderen behalten alles. Das lässt sich nicht rückgängig machen.</p><button class="btn danger" data-act="resetNow">Ja, alles löschen</button><button class="btn ghost" data-act="close">Abbrechen</button>'),
    resetNow: () => { window.gruppeVergessen?.(); localStorage.removeItem(STORE); S = blank(); closeSheet(); startOnboarding(0); }
  };

  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-tab]');
    if (nav) { tab = nav.dataset.tab; render(true); scrollTo(0, 0); return; }
    const el = e.target.closest('[data-act]');
    if (el && $('sheet').classList.contains('out') && $('sheet').contains(el)) return; // zweiter Tipp beim Schließen
    if (el) ACTIONS[el.dataset.act](el.dataset.v, el);
  });

  // Tippen neben das Fenster oder Esc schließt; Enter löst den Hauptknopf aus
  $('sheet').addEventListener('click', (e) => {
    if (e.target !== $('sheet')) return;
    const news = $('sheet-body').querySelector('[data-act="newsOk"]');
    news ? news.click() : closeSheet();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('levelup').hidden) $('levelup').hidden = true;
      else if (!$('sheet').hidden) closeSheet();
      return;
    }
    if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('input')) return;
    if (e.target.id === 'ob-name') { e.preventDefault(); ACTIONS.obNext(); return; }
    const main = $('sheet-body').contains(e.target) && $('sheet-body').querySelector('.btn:not(.ghost)');
    if (main) { e.preventDefault(); main.click(); }
  });

  // Eltern-Bereich erst sperren, wenn die App länger als eine Minute im Hintergrund war
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (unlocked && Date.now() - hiddenAt > 60000) closeSheet();
  });

  // Laufenden Timer anzeigen; bei Tageswechsel neu zeichnen
  let ticks = 0, gemeldet = '';
  setInterval(() => {
    if (ob !== null) return;
    // Beim Spielen: einmal am Tag Bescheid sagen, wenn das Tagesziel erreicht ist
    if (S.timer && gemeldet !== today() && liveMinutes() >= L.goalOn(S.profile, today())) {
      gemeldet = today();
      toast('🎯 Dein Tagesziel ist erreicht. Guter Moment zum Aufhören.');
      sound([660, 440]);
    }
    if (shownDay !== today()) { shownDay = today(); render(false); return; }
    const el = $('ring-time');
    if (S.timer && el) { el.textContent = clock(running()); if (++ticks % 60 === 0) render(false); }
  }, 1000);

  if (S.profile) { render(true); showNews(); } else startOnboarding(0);

  // Automatische Aktualisierung: neue Version suchen und nach Übernahme einmal neu laden
  if ('serviceWorker' in navigator) {
    // Beim ersten Öffnen aus Jarvis steuert dessen Service Worker die Seite, das ist kein Update dieser App
    const steuert = navigator.serviceWorker.controller;
    const had = !!steuert && steuert.scriptURL === new URL('sw.js', document.baseURI).href;
    let reloaded = false;
    // Nicht mitten in einem offenen Fenster oder der Einrichtung, sonst ist das Getippte weg
    const neuLaden = () => { if ($('sheet').hidden && ob === null) location.reload(); else setTimeout(neuLaden, 1000); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; neuLaden(); } });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      reg.update();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update(); });
    }).catch(() => {});
  }
})();
