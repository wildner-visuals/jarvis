'use strict';
const $ = (id) => document.getElementById(id);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
for (const id of ['text', 'tempo', 'groesse']) {
  const el = $(id);
  el.value = localStorage.getItem(id) ?? el.value;
  el.addEventListener('input', () => { localStorage.setItem(id, el.value); anzeige(); if (id === 'text') schaetzen(); });
}
function anzeige() {
  // important: die Zoomsperre setzt Eingabefelder sonst auf 16px
  for (const el of [$('text'), $('lauf')]) el.style.setProperty('font-size', $('groesse').value + 'px', 'important');
}
anzeige();

// Sprechzeit: etwa 2,5 Wörter je Sekunde, [Bildwünsche] zählen nicht
function schaetzen() {
  const n = $('text').value.replace(/\[[^\]]*\]/g, ' ').split(/\s+/).filter(Boolean).length;
  const s = Math.round(n / 2.5);
  $('info').innerHTML = n ? `<span${s > 60 ? ' class="lang"' : ''}>${n} Wörter · ca. ${mmss(s)}${s > 60 ? ' · länger als ein Short' : ''}</span>` : 'Tipp: [Kaffee] vor einem Satz wünscht dieses Bild.';
}

// Pegel: zeigt, ob das Mikrofon dich hört
let audio, pegelTakt, spitze = 0;
function pegelStart(mik) {
  audio = new (window.AudioContext || window.webkitAudioContext)();
  const an = audio.createAnalyser(), werte = new Uint8Array(an.fftSize);
  audio.createMediaStreamSource(mik).connect(an);
  spitze = 0;
  $('pegel').hidden = false;
  const f = () => {
    an.getByteTimeDomainData(werte);
    const laut = werte.reduce((m, v) => Math.max(m, Math.abs(v - 128)), 0) / 128;
    if (document.body.dataset.z === 'laeuft') spitze = Math.max(spitze, laut);
    $('pegel').firstChild.style.transform = `scaleX(${Math.min(1, laut * 1.6)})`;
    pegelTakt = requestAnimationFrame(f);
  };
  f();
}
function pegelEnde() {
  cancelAnimationFrame(pegelTakt);
  audio?.close();
  $('pegel').hidden = true;
}

// Bildwünsche im laufenden Text golden und klein
function laufText(text) {
  $('lauf').replaceChildren(...text.split(/(\[[^\]]*\])/).map((t) => {
    if (!t.startsWith('[')) return document.createTextNode(t);
    const s = document.createElement('span');
    s.className = 'wunsch';
    s.textContent = '▣ ' + t.slice(1, -1) + ' ';
    return s;
  }));
}

// Angeschlossenes Mikrofon (Funk, USB) vor dem eingebauten nehmen. Ohne Echo- und Rauschfilter:
// die schalten am iPhone gern auf das eingebaute zurück und klingen schlechter.
const ROH = { echoCancellation: false, noiseSuppression: false };
const EINGEBAUT = /iphone|ipad|macbook|built-?in|internal|integriert|eingebaut/i;
const KEIN_MIK = /virtual|blackhole|aggregate|teams|zoom/i;
async function mikrofon() {
  const erst = await navigator.mediaDevices.getUserMedia({ audio: ROH });
  const name = erst.getAudioTracks()[0].label;
  if (name && !EINGEBAUT.test(name)) return erst;
  const alle = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  const extern = alle.find((g) => g.kind === 'audioinput' && g.deviceId !== 'default' && g.label && !EINGEBAUT.test(g.label) && !KEIN_MIK.test(g.label));
  if (!extern) return erst;
  erst.getTracks().forEach((t) => t.stop());
  return navigator.mediaDevices.getUserMedia({ audio: { ...ROH, deviceId: { exact: extern.deviceId } } })
    .catch(() => navigator.mediaDevices.getUserMedia({ audio: ROH }));
}

const zeig = (html) => { $('di').innerHTML = html; $('d').showModal(); };
$('hilfe').onclick = () => zeig('<h2>So gehts</h2><ol><li>Skript einfügen. Mit [Kaffee] vor einem Satz wünschst du dir dieses Bild.</li><li>Externes Mikrofon vorher anschließen. Sein Name steht beim Aufnehmen unten.</li><li>Aufnehmen. Ein Tipp auf den Text hält ihn an. Verspricht man sich, den Satz einfach neu anfangen.</li><li>Stopp, anhören, Senden.</li><li>„In Dateien sichern“ → iCloud Drive → Daily Vlog → Voiceover.</li></ol>');
$('neu').onclick = () => zeig('<h2>Neu (24.12.2026)</h2><p>Ein angeschlossenes Mikrofon (Funk oder USB) wird automatisch genommen. Unten steht, welches gerade aufnimmt.</p><h2>22.12.2026</h2><p>Beim Schreiben schimmert deine Stimme als Wellenform durch. Beim Ablesen bleibt die Fläche ruhig.</p><p>Neues Aussehen, Countdown, Querformat.</p><p>Bildwünsche in [Klammern], Sprechzeit und Pegelanzeige.</p>');

let rec, datei, takt, sperre, uhr, abbruch, pause = false, startet = false;
// Tipp auf den Text hält den Lauf an und setzt ihn fort
$('lauf').onclick = () => { pause = !pause; };
function rollen() {
  const box = $('lauf');
  let alt = performance.now(), pos = 0;
  box.scrollTop = 0;
  pause = false;
  const f = (t) => { if (!pause) pos += $('tempo').value * (t - alt) / 1000; alt = t; box.scrollTop = pos; takt = requestAnimationFrame(f); };
  takt = requestAnimationFrame(f);
}

function fertig(teile, mik) {
  const mikName = mik.getAudioTracks()[0].label || 'Mikrofon';
  mik.getTracks().forEach((t) => t.stop());
  cancelAnimationFrame(takt);
  clearInterval(uhr);
  pegelEnde();
  sperre?.release();
  const typ = rec.mimeType.split(';')[0], d = new Date(), z = (n) => String(n).padStart(2, '0');
  const name = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
  datei = [
    new File(teile, name + (typ.includes('mp4') ? '.m4a' : '.webm'), { type: typ }),
    new File([$('text').value], name + '.txt', { type: 'text/plain' }),
  ];
  URL.revokeObjectURL($('hoeren').src);
  $('hoeren').src = URL.createObjectURL(datei[0]);
  $('info').textContent = spitze < 0.08 ? '⚠️ Sehr leise. Näher ans Mikrofon und neu aufnehmen.' : 'Pegel gut. Anhören, dann Senden.';
  $('info').append(` · 🎙 ${mikName}`);
  zustand('pruefen');
}

async function countdown() {
  abbruch = false;
  zustand('countdown');
  for (const n of [3, 2, 1]) {
    $('zahl').textContent = n;
    await new Promise((r) => setTimeout(r, 800));
    if (abbruch) return false;
  }
  return true;
}

// bereit | countdown | laeuft | pruefen
function zustand(z) {
  document.body.dataset.z = z;
  const vorn = z === 'laeuft' || z === 'countdown';
  $('text').hidden = vorn;
  $('lauf').hidden = $('marke').hidden = !vorn;
  $('zahl').hidden = z !== 'countdown';
  $('hoeren').hidden = $('teilen').hidden = z !== 'pruefen';
  $('auf').querySelector('span').textContent = { bereit: 'Aufnehmen', countdown: 'Abbrechen', laeuft: 'Stopp', pruefen: 'Neu aufnehmen' }[z];
}

$('auf').onclick = async () => {
  if (rec?.state === 'recording') { rec.stop(); return; }
  if (document.body.dataset.z === 'countdown') { abbruch = true; return; }
  if (startet) return;
  startet = true;
  let mik;
  try { mik = await mikrofon(); }
  catch { startet = false; zeig('<h2>Kein Mikrofon</h2><p>Bitte den Zugriff in den Einstellungen erlauben.</p>'); return; }
  const teile = [];
  rec = new MediaRecorder(mik);
  const mikName = mik.getAudioTracks()[0].label || 'Mikrofon';
  $('info').textContent = '🎙 ' + mikName;
  rec.ondataavailable = (e) => teile.push(e.data);
  rec.onstop = () => fertig(teile, mik);
  startet = false;
  laufText($('text').value);
  pegelStart(mik);
  if (!await countdown()) { mik.getTracks().forEach((t) => t.stop()); pegelEnde(); schaetzen(); zustand('bereit'); return; }
  zustand('laeuft');
  rec.start();
  const start = Date.now();
  const tick = () => {
    const b = document.createElement('b');
    b.textContent = `● ${mmss((Date.now() - start) / 1000)}`;
    $('info').replaceChildren(b, ` · 🎙 ${mikName}`);
  };
  tick(); uhr = setInterval(tick, 500);
  rollen();
  sperre = await navigator.wakeLock?.request('screen').catch(() => null);
};

$('teilen').onclick = async () => {
  if (navigator.canShare?.({ files: datei })) { await navigator.share({ files: datei }).catch(() => {}); return; }
  for (const f of datei) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); }
};
zustand('bereit');
schaetzen();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
