/* Reine Logik ohne Oberfläche: Prüfen, Sortieren, Filtern, Sicherung lesen. */
(() => {
  'use strict';

  const MOODS = [
    ['😊', 'gut'],
    ['😌', 'ruhig'],
    ['😐', 'naja'],
    ['😔', 'traurig'],
    ['😤', 'genervt'],
    ['😴', 'müde'],
  ];
  const MAX_TEXT = 20000;
  // Schreibfragen: jeden Tag eine andere, ohne Zufall (am selben Tag immer dieselbe)
  const FRAGEN = [
    'Was war heute der schönste Moment?', 'Wofür bist du heute dankbar?', 'Was hat dich heute zum Lachen gebracht?', 'Was war heute schwerer als gedacht?',
    'Wem hast du heute gern zugehört?', 'Was hast du heute Neues gelernt?', 'Worauf freust du dich morgen?', 'Was würdest du heute anders machen?',
    'Welcher Geruch oder Klang gehört zu diesem Tag?', 'Was hat dir heute Kraft gegeben?', 'Was hat dich heute Kraft gekostet?', 'Worauf bist du heute stolz?',
    'Was ging dir heute nicht aus dem Kopf?', 'Wann warst du heute ganz bei dir?', 'Wem möchtest du noch Danke sagen?', 'Was hast du heute draußen gesehen?',
    'Welches Lied passt zu diesem Tag?', 'Was möchtest du loslassen?', 'Was hat dich heute überrascht?', 'Welche kleine Sache hat gut geklappt?',
    'Was hättest du heute gern jemandem erzählt?', 'Was war heute typisch für dich?', 'Wobei hast du heute die Zeit vergessen?', 'Was brauchst du gerade am meisten?',
    'Woran willst du dich in einem Jahr erinnern?', 'Was hast du heute für dich getan?', 'Was hast du heute für andere getan?', 'Wie würdest du diesen Tag in drei Worten nennen?',
    'Was hat heute gut geschmeckt?', 'Welche Entscheidung war heute richtig?', 'Was macht dir gerade Sorgen?', 'Welches Bild bleibt von heute?',
    'Was hat sich in letzter Zeit verändert?', 'Wer hat dir heute gutgetan?', 'Was möchtest du diese Woche noch schaffen?', 'Worüber hast du heute lange nachgedacht?',
  ];
  const frageFuer = (iso, plus = 0) => {
    const [y, m, d] = iso.split('-').map(Number);
    return FRAGEN[(Math.floor(Date.UTC(y, m - 1, d) / 864e5) * 7 + plus) % FRAGEN.length];
  };

  const pad = (n) => String(n).padStart(2, '0');
  // Lokales Datum als JJJJ-MM-TT (nicht UTC, sonst springt der Tag nachts)
  const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const isDate = (s) => {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // Gibt eine Fehlermeldung zurück, leer heißt: gültig
  const validate = (e) => {
    if (!isDate(e.date)) return 'Bitte ein gültiges Datum wählen.';
    if (!String(e.text || '').trim()) return 'Der Text ist noch leer.';
    if (String(e.text).length > MAX_TEXT) return `Der Text ist zu lang (höchstens ${MAX_TEXT.toLocaleString('de-DE')} Zeichen).`;
    return '';
  };

  // Neueste zuerst; am selben Tag die zuletzt angelegte zuerst
  const sortEntries = (list) =>
    [...list].sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));

  const filterEntries = (list, { from = '', to = '', q = '', mood = '' } = {}) => {
    const needle = q.trim().toLowerCase();
    return sortEntries(list).filter((e) =>
      (!mood || e.mood === mood) &&
      (!from || e.date >= from) &&
      (!to || e.date <= to) &&
      (!needle || (e.title + ' ' + e.text).toLowerCase().includes(needle)));
  };

  // Liest eine Sicherungsdatei. Wirft einen Fehler, wenn es keine Tagebuch-Sicherung ist.
  const parseBackup = (text) => {
    let d = null;
    try { d = JSON.parse(text); } catch (e) { /* unten kommt die verständliche Meldung */ }
    if (!d || d.app !== 'Tagebuch' || !Array.isArray(d.entries)) {
      throw new Error('Das ist keine Tagebuch-Sicherung.');
    }
    const entries = d.entries
      .filter((e) => e && isDate(e.date) && typeof e.text === 'string')
      .map((e) => ({
        id: String(e.id || uid()),
        date: e.date,
        title: String(e.title || ''),
        text: e.text,
        mood: String(e.mood || ''),
        created: Number(e.created) || Date.now(),
        ...(typeof e.bild === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(e.bild) ? { bild: e.bild } : {}),
      }));
    return { entries, name: typeof d.name === 'string' ? d.name : '' };
  };

  // Zusammenführen ohne Doppelte: vorhandene Einträge bleiben unverändert
  const mergeEntries = (current, incoming) => {
    const ids = new Set(current.map((e) => e.id));
    return [...current, ...incoming.filter((e) => !ids.has(e.id))];
  };

  const backupObject = (entries, name, now = new Date()) => ({
    app: 'Tagebuch',
    version: 1,
    exportiert: now.toISOString(),
    name,
    entries,
  });

  const api = { FRAGEN, frageFuer, MOODS, MAX_TEXT, today, isDate, uid, validate, sortEntries, filterEntries, parseBackup, mergeEntries, backupObject };
  globalThis.Logic = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
