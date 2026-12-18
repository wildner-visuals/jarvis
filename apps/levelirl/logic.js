// Reine Rechenlogik ohne DOM (Tests: tools/test.js)
(function (root) {
  'use strict';
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return dayKey(d); };
  const weekday = (k) => (parse(k).getDay() + 6) % 7; // 0 = Montag
  const monday = (k) => addDays(k, -weekday(k));

  function fmt(min) {
    min = Math.round(min);
    const h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + ' Min';
    return h + ' Std' + (m ? ' ' + m + ' Min' : '');
  }

  // Zerlegt eine Spielsitzung an Mitternacht in Tageseinträge
  function splitSession(start, end, dev) {
    const out = [];
    let t = start;
    while (t < end) {
      const d = new Date(t);
      const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const stop = Math.min(next, end);
      const min = Math.round((stop - t) / 60000);
      if (min > 0) out.push({ date: dayKey(d), min, dev });
      t = stop;
    }
    return out;
  }

  const minutesOn = (s, k) => s.sessions.reduce((a, x) => a + (x.date === k ? x.min : 0), 0);
  const checked = (s, k) => !!s.zero[k] || s.sessions.some((x) => x.date === k);
  const loggedDays = (s) => [...new Set(s.sessions.map((x) => x.date).concat(Object.keys(s.zero)))].sort();

  // Minuten des Tages ohne Zocken
  function dayBudget(p, k) {
    const isSchool = weekday(k) < p.schoolDays;
    const sleep = Math.round(p.sleep * 60);
    const school = isSchool ? Math.round((p.school + p.way) * 60) : 0;
    const homework = isSchool ? Math.round(p.homework * 60) : 0;
    const hobby = Math.round((p.hobby * 60) / 7);
    return { sleep, school, homework, hobby, free: Math.max(0, 1440 - sleep - school - homework - hobby) };
  }

  // Zeitziel des Tages in Minuten: Samstag und Sonntag dürfen ein eigenes haben
  const goalOn = (p, k) => (weekday(k) > 4 && p.goalWE != null ? p.goalWE : p.goal) * 60;
  const underGoal = (s, k) => checked(s, k) && minutesOn(s, k) <= goalOn(s.profile, k);

  const isConfirmed = (s, key, id) => !!(s.confirmed || {})[key + '|' + id];
  const allQuests = (s) => Object.keys(s.quests).sort().flatMap((key) => Object.keys(s.quests[key]).map((id) => ({ key, id, xp: s.quests[key][id] })));
  const questList = (s) => allQuests(s).filter((q) => isConfirmed(s, q.key, q.id));

  // XP nur für von Eltern bestätigte Quests: selbst Eingetragenes zählt nicht
  const xp = (s) => questList(s).reduce((a, q) => a + q.xp, 0);

  const RANKS = [[1, 'Noob'], [2, 'Rookie'], [4, 'Side-Quester'], [6, 'Grinder'], [9, 'Skiller'], [12, 'Tryhard'], [14, 'Sweat'], [16, 'Pro'], [18, 'Clutch-Master'], [20, 'Hardskiller'], [23, 'Carry'], [25, 'Elite'], [28, 'MVP'], [30, 'Legende'], [35, 'Unreal'], [40, 'GOAT'], [50, 'Mythos'], [60, 'Final Boss'], [75, 'Gott-Modus'], [100, 'Unsterblich']];
  const NEED_MAX = 600; // mehr XP kostet kein Level, damit Punkte erreichbar bleiben
  const need = (lvl) => Math.min(100 + (lvl - 1) * 50, NEED_MAX);
  const rankOf = (lvl) => RANKS.filter((r) => lvl >= r[0]).pop()[1];

  // Gesamt-XP, ab denen ein Level erreicht ist
  function xpFor(lvl) {
    let sum = 0;
    for (let l = 1; l < lvl; l++) sum += need(l);
    return sum;
  }

  function level(total) {
    let lvl = 1, into = total;
    while (into >= need(lvl)) { into -= need(lvl); lvl++; }
    return { level: lvl, into, need: need(lvl), rank: rankOf(lvl) };
  }

  function streak(s, today) {
    let k = checked(s, today) ? today : addDays(today, -1);
    let n = 0;
    while (checked(s, k)) { n++; k = addDays(k, -1); }
    return n;
  }

  // {m} = Minuten, wächst mit der Spielzeit
  const QUESTS = {
    family: [
      ['f1', '🍽️', 'Küchen-Raid', 'Hilf {m} Minuten in der Küche – kochen, Tisch oder Spülmaschine.'],
      ['f2', '🧺', 'Loot-Run Wäsche', 'Nimm deinen Eltern {m} Minuten Wäsche oder Aufräumen ab.'],
      ['f3', '🛒', 'Versorgungsmission', 'Frag, ob du einkaufen gehen oder die Einkäufe reintragen kannst.'],
      ['f4', '💬', 'Koop-Modus', 'Rede {m} Minuten mit Mama oder Papa – Handy bleibt weg.'],
      ['f5', '🗑️', 'Boss: Der Müll', 'Bring den Müll raus, bevor jemand fragen muss.'],
      ['f6', '📞', 'Alte Gilde', 'Ruf Oma, Opa oder jemanden aus der Familie an.'],
      ['f7', '🧹', 'Zonen-Säuberung', 'Räum {m} Minuten dein Zimmer auf.']
    ],
    move: [
      ['m1', '🚶', 'Open World', 'Geh {m} Minuten raus. Echte Grafik, volle Auflösung.'],
      ['m2', '💪', 'Strength +1', '20 Liegestütze und 30 Kniebeugen. In Etappen erlaubt.'],
      ['m3', '🚴', 'Speedrun', 'Fahr {m} Minuten Rad oder geh joggen.'],
      ['m4', '🤸', 'Respawn Stretch', 'Dehn dich 10 Minuten – Nacken, Rücken, Handgelenke.'],
      ['m5', '⚽', 'Multiplayer draußen', 'Schreib jemandem und unternehmt was draußen.'],
      ['m6', '🌇', 'Screenshot IRL', 'Geh raus und mach ein richtig gutes Foto von irgendwas.']
    ],
    self: [
      ['s1', '💧', 'Health-Potion', 'Trink zwei große Gläser Wasser.'],
      ['s2', '📚', 'Skill-Tree', 'Mach {m} Minuten was für Schule oder Ausbildung.'],
      ['s3', '🌙', 'Save Point', 'Heute Abend: Bildschirme 30 Minuten vor dem Schlafen aus.'],
      ['s4', '🎸', 'Neuer Skill', 'Übe {m} Minuten etwas Neues: Instrument, Zeichnen, Kochen, Schneiden.'],
      ['s5', '🚿', 'Fresh Spawn', 'Fenster auf, 5 Minuten lüften, kurz duschen oder frisch machen.'],
      ['s6', '🎯', 'Questlog', 'Schreib 3 Dinge auf, die du diese Woche schaffen willst.']
    ]
  };
  const BOSSES = [
    ['b1', '👨‍🍳', 'Chefkoch', 'Koch diese Woche einmal für die Familie – von Anfang bis Ende.'],
    ['b2', '🏕️', 'Tag ohne Konsole', 'Ein kompletter Tag diese Woche ohne Zocken.'],
    ['b3', '🏋️', 'Probetraining', 'Teste einen Sport oder Verein – oder geh zweimal trainieren.'],
    ['b4', '🤝', 'Squad IRL', 'Organisiere ein echtes Treffen mit Freunden.'],
    ['b5', '🔧', 'Großprojekt', 'Hilf deinen Eltern eine Stunde bei etwas Größerem.'],
    ['b6', '💶', 'Real Money', 'Verdien dir etwas dazu: Auto waschen oder Nachbarn helfen.']
  ];

  const hash = (str) => { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const dayNumber = (k) => Math.round(parse(k).getTime() / 86400000);

  function dailyQuests(k, gamedMin) {
    const m = gamedMin > 240 ? 30 : gamedMin > 120 ? 20 : 15;
    return ['family', 'move', 'self'].map((kind, i) => {
      const list = QUESTS[kind];
      const [id, icon, title, text] = list[(dayNumber(k) + i * 2) % list.length];
      return { id, icon, title, text: text.replace('{m}', m), kind, xp: kind === 'family' ? 50 : kind === 'move' ? 30 : 10 };
    });
  }

  function bossQuest(k) {
    const [id, icon, title, text] = BOSSES[Math.floor(dayNumber(monday(k)) / 7) % BOSSES.length];
    return { id, icon, title, text, kind: 'boss', xp: 150 };
  }

  // Eigene Quests der Eltern, die an diesem Tag dran sind. wann: 'tag', 'we' (Wochenende) oder 'einmal'
  function ownQuests(s, k) {
    return (s.own || []).filter((q) => {
      const heute = !!(s.quests[k] && s.quests[k][q.id]);
      if (heute) return true;
      if (q.weg) return false;
      if (q.wann === 'we') return weekday(k) > 4;
      if (q.wann === 'einmal') return !Object.keys(s.quests).some((key) => s.quests[key][q.id]);
      return true;
    }).map((q) => Object.assign({ kind: 'own' }, q));
  }

  function tip(s, k) {
    const min = minutesOn(s, k), goal = goalOn(s.profile, k);
    const pick = (arr) => arr[hash(k) % arr.length];
    if (!checked(s, k)) return pick([
      'Noch nichts eingetragen. Starte den Timer, sobald du loslegst – so bleibt deine Flamme an.',
      'Neuer Tag, neue Runde. Erledige eine Quest, bevor du die Konsole anmachst.'
    ]);
    if (!min) return 'Heute noch gar nicht gezockt. Respekt. Das ist Endgame-Niveau. 👑';
    const t = fmt(min);
    if (min > 300) return pick([
      'Heute ' + t + '. Die 15 Minuten, um deinen Eltern zu helfen, die hast du locker, oder?',
      'Heute ' + t + ' auf dem Zähler. Morgen eine Stunde weniger und raus – deal?',
      t + ' heute. Das ist fast ein Arbeitstag. Gönn deinen Augen und deinem Rücken eine Pause.'
    ]);
    if (min > goal) return pick([
      'Heute ' + t + ' – über deinem Ziel. Kein Drama: Schnapp dir jetzt eine Quest.',
      t + ' heute. Nutz morgen den Tag mal für was draußen und hilf 15 Minuten mit.'
    ]);
    return pick([
      t + ' heute – du liegst unter deinem Ziel. Stark. Genau so weiter.',
      t + ' heute und noch im grünen Bereich. Perfekter Moment für eine Quest.'
    ]);
  }

  function week(s, today) {
    const start = monday(today);
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => { const k = addDays(start, i); return { date: k, min: minutesOn(s, k), logged: checked(s, k) }; });
    const stats = (list) => {
      const logged = list.filter((d) => d.logged);
      const total = logged.reduce((a, d) => a + d.min, 0);
      return { total, logged: logged.length, avg: logged.length ? Math.round(total / logged.length) : 0 };
    };
    const prev = days.map((d) => { const k = addDays(d.date, -7); return { min: minutesOn(s, k), logged: checked(s, k) }; });
    return Object.assign({ days, prevAvg: stats(prev).avg, prevLogged: stats(prev).logged }, stats(days));
  }

  // Durchschnitt pro Tag -> volle 24-Stunden-Tage pro Jahr
  const yearDays = (avgMin) => Math.round((avgMin * 365) / 1440);

  // Längste Serie überhaupt, damit verdiente Abzeichen bleiben
  function bestStreak(s) {
    let best = 0, run = 0, prev = null;
    for (const k of loggedDays(s)) {
      run = prev && addDays(prev, 1) === k ? run + 1 : 1;
      best = Math.max(best, run);
      prev = k;
    }
    return best;
  }

  function badges(s, today) {
    const done = questList(s), st = bestStreak(s), lvl = level(xp(s)).level, days = loggedDays(s);
    const past = days.filter((k) => k < today);
    const under = past.filter((k) => underGoal(s, k)).length;
    const zeros = past.filter((k) => !minutesOn(s, k)).length;
    const count = (prefix) => done.filter((q) => q.id[0] === prefix).length;
    const redeemed = (s.rewards || []).filter((r) => r.redeemed).length;
    // Alle drei Tagesquests eines Tages bestätigt
    const perfect = Object.values(done.filter((q) => 'fms'.includes(q.id[0])).reduce((a, q) => { a[q.key] = (a[q.key] || 0) + 1; return a; }, {})).filter((n) => n >= 3).length;
    const weekend = done.some((q) => q.id[0] !== 'b' && weekday(q.key) > 4);
    return [
      ['🎬', 'First Blood', 'Erste Spielzeit eingetragen', days.length >= 1],
      ['✅', 'Quest accepted', 'Erste Quest bestätigt', done.length >= 1],
      ['🔥', 'On Fire', '3 Tage am Stück eingetragen', st >= 3],
      ['📅', 'Wochen-Streak', '7 Tage am Stück', st >= 7],
      ['🌋', 'Unaufhaltbar', '14 Tage am Stück', st >= 14],
      ['☄️', 'Monster-Streak', '30 Tage am Stück', st >= 30],
      ['🪐', 'Endlos-Modus', '100 Tage am Stück', st >= 100],
      ['🎯', 'Im Ziel', '5 Tage unter deinem Ziel', under >= 5],
      ['🏰', 'Disziplin-Tank', '20 Tage unter deinem Ziel', under >= 20],
      ['🧘', 'Zen-Meister', '50 Tage unter deinem Ziel', under >= 50],
      ['👻', 'Ghost Mode', 'Ein ganzer Tag ohne Zocken', zeros >= 1],
      ['🥷', 'Stealth-Profi', '5 Tage ohne Zocken', zeros >= 5],
      ['🌌', 'Offline-Legende', '15 Tage ohne Zocken', zeros >= 15],
      ['💎', 'Perfect Day', 'Alle 3 Tagesquests an einem Tag', perfect >= 1],
      ['👑', 'Flawless', '7 perfekte Tage', perfect >= 7],
      ['🛋️', 'Weekend Warrior', 'Quest am Wochenende', weekend],
      ['🤝', 'Familienheld', '10 Familien-Quests', count('f') + count('e') >= 10],
      ['🦸', 'Haus-MVP', '30 Familien-Quests', count('f') + count('e') >= 30],
      ['🥾', 'Entdecker', '10 Draußen-Quests', count('m') >= 10],
      ['🏔️', 'Open-World-Profi', '30 Draußen-Quests', count('m') >= 30],
      ['🧪', 'Selfcare', '10 Self-Quests', count('s') >= 10],
      ['⚙️', 'Max Stats', '30 Self-Quests', count('s') >= 30],
      ['🐉', 'Bossjäger', 'Erster Boss besiegt', count('b') >= 1],
      ['⚔️', 'Drachentöter', '5 Bosse besiegt', count('b') >= 5],
      ['🛡️', 'Raid-Leader', '15 Bosse besiegt', count('b') >= 15],
      ['🔟', 'Warm-up', '10 Quests', done.length >= 10],
      ['🏅', 'Halbzeit', '50 Quests', done.length >= 50],
      ['💯', 'Century', '100 Quests', done.length >= 100],
      ['🚀', 'Maschine', '300 Quests', done.length >= 300],
      ['🎁', 'First Loot', 'Erste Belohnung eingelöst', redeemed >= 1],
      ['💰', 'Loot-Sammler', '5 Belohnungen eingelöst', redeemed >= 5],
      ['🖐️', 'High Five', 'Level 5', lvl >= 5],
      ['⭐', 'Level 10', 'Level 10', lvl >= 10],
      ['🌟', 'Level 20', 'Level 20', lvl >= 20],
      ['✨', 'Level 30', 'Level 30', lvl >= 30],
      ['🐐', 'GOAT', 'Level 40', lvl >= 40],
      ['🔱', 'Mythos', 'Level 50', lvl >= 50]
    ].map(([icon, name, text, got]) => ({ icon, name, text, got }));
  }

  // Je Levelaufstieg 1 Belohnungspunkt, bei jedem zehnten Level 2 extra.
  // Gleichbleibend, damit einmal festgelegte Preise der Eltern nichts an Wert verlieren.
  const gain = (lvl) => (lvl < 2 ? 0 : lvl % 10 === 0 ? 3 : 1);
  function levelPoints(lvl) {
    let sum = 0;
    for (let l = 2; l <= lvl; l++) sum += gain(l);
    return sum;
  }

  // Die kommenden Level bis zum nächsten Zehner
  function roadmap(lvl) {
    const end = Math.floor(lvl / 10) * 10 + 10;
    const start = lvl < 10 ? 2 : end - 9;
    return Array.from({ length: end - start + 1 }, (_, i) => start + i).map((l) => ({ level: l, rank: rankOf(l), xp: xpFor(l), points: gain(l) }));
  }
  const ALL_QUESTS = Object.values(QUESTS).flat().concat(BOSSES);

  // Abgehakt, aber von den Eltern noch nicht bestätigt
  const pending = (s) => allQuests(s).filter((q) => !isConfirmed(s, q.key, q.id))
    .map((q) => {
      const own = (s.own || []).find((x) => x.id === q.id);
      const [, icon, title] = own ? [0, own.icon, own.title] : ALL_QUESTS.find((x) => x[0] === q.id) || [0, '❔', 'Frühere Quest'];
      return Object.assign({ icon, title }, q);
    });

  const balance = (s) => Math.max(0, levelPoints(level(xp(s)).level)
    - (s.rewards || []).reduce((a, r) => a + (r.redeemed ? r.cost : 0), 0));

  root.Logic = { bestStreak, xpFor, roadmap, levelPoints, pending, balance, dayKey, parse, addDays, weekday, monday, fmt, splitSession, minutesOn, checked, loggedDays, dayBudget, underGoal, goalOn, ownQuests, xp, level, streak, dailyQuests, bossQuest, tip, week, yearDays, badges };
})(globalThis);
