#!/usr/bin/env python3
"""Holt die Apps als Unterseiten nach apps/<name>/. Die Originale bleiben die Quelle:
Änderungen dort machen, dann dieses Skript neu laufen lassen. Nur versionierte Laufzeit-Dateien
werden kopiert (keine Notizen, keine privaten Dateien).
Mit --pruefen wird nichts geändert, nur gemeldet, welche Kopie nicht mehr zum Original passt."""
import filecmp
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HUB = Path(__file__).resolve().parent.parent
APPS = HUB.parent
# Name im Hub -> (Ordner der App, Vorsatz ihres Offline-Speichers)
LISTE = {
    "finanzrechner": ("Finanzrechner/app", "finanzrechner-"),
    "tagebuch": ("Tagebuch", "tagebuch-"),
    "todo": ("To-Do-App", "todo-"),
    "habit": ("Habit-Tracker", "habit-"),
    "anouk": ("Anouk-App", "anouk-"),
    "meinbaby": ("Mein-Baby", "meinbaby-"),
    "kochbuch": ("Kochbuch-App", "kochbuch-"),
    "vergissmeinnicht": ("Vergissmeinnicht", "vergissmeinnicht-"),
    "haus": ("Haus-Cockpit", "haus-cockpit-"),
    "bugoutbag": ("Bug-Out-Bag", "bugoutbag-"),
    "fuerdich": ("Beziehungs-App", "fuer-dich-"),
    "unterstuetzung": ("Unterstuetzungs-App", "unterstuetzung-"),
    "bucketshot": ("Bucket-Shot", "bucketshot-"),
    "wochenbild": ("Foto-Challenge", "wochenbild-"),
    "levelirl": ("Level-IRL", "levelirl-"),
    "rauchfrei": ("Rauchfrei", "rauchfrei-"),
    "lager": ("Lager", "lager-"),
    "kammer": ("Kammer", "kammer-"),
    "lougenuss": ("Lougenuss-Cockpit", "lougenuss-cockpit-"),
    "arbeitsbuch": ("../Arbeitsbuch", "arbeitsbuch-"),
    "prompter": ("Daily-Prompter", "prompter-"),
    "gesten": ("Gesten-Karte", "gesten-"),
}
EIGENER = """  async function eigenerWorker() {
    const reg = await navigator.serviceWorker.register('sw.js');
    const w = reg.installing || reg.waiting;
    if (!reg.active && w) await new Promise(fertig => w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') fertig(); }));
    return reg;
  }
"""
# Ohne ".json": so kommen Startdaten wie seed.json nie in die öffentliche Kopie. ".gz" und "" = Texterkennung samt Lizenzen
ENDUNGEN = {".html", ".js", ".css", ".svg", ".png", ".webmanifest", ".gz", ".txt", ""}


def ersetzen(text, muster, neu, datei, anzahl=1):
    text, n = re.subn(muster, neu, text)
    if n < anzahl:
        raise SystemExit(f"{datei}: Stelle nicht gefunden ({muster})")
    return text


PRUEFEN = "--pruefen" in sys.argv
BASIS = Path(tempfile.mkdtemp()) if PRUEFEN else HUB / "apps"
abweichend = []


def gleich(a, b):
    liste = lambda o: {p.relative_to(o) for p in o.rglob("*") if p.is_file() and p.name != ".DS_Store"}
    return liste(a) == liste(b) and all(filecmp.cmp(a / p, b / p, shallow=False) for p in liste(a))


for name, (ordner, vorsatz) in LISTE.items():
    quelle, ziel = APPS / ordner, BASIS / name
    dateien = subprocess.run(["git", "-C", str(quelle), "ls-files", "-z"], capture_output=True, check=True).stdout.decode().split("\0")
    shutil.rmtree(ziel, ignore_errors=True)   # ziel ist vollständig erzeugt, nie von Hand ändern
    for d in filter(None, dateien):
        if Path(d).suffix not in ENDUNGEN or Path(d).name.startswith(".") or d.startswith("tools/"):
            continue
        (ziel / d).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(quelle / d, ziel / d)

    seite = ziel / "index.html"
    html = seite.read_text()
    # Installiert wird nur Jarvis
    html = re.sub(r'<link rel="manifest"[^>]*>\n?', "", html)   # nicht jede App hat ein Manifest
    html = ersetzen(html, r"</head>", '<script src="../../zurueck.js" defer></script>\n</head>', seite)
    seite.write_text(html)

    # Eigener Offline-Speicher, damit Kopie und Original sich nicht gegenseitig löschen (gleiche Adresse)
    sw = ziel / "sw.js"
    if sw.exists():   # nicht jede App hat einen Service Worker
        sw.write_text(ersetzen(sw.read_text(), "'" + re.escape(vorsatz), "'hub-" + vorsatz, sw))
    # Push: jede Kopie meldet sich mit ihrem eigenen Service Worker an. ".ready" könnte beim ersten Laden
    # den von Jarvis liefern und dessen Anmeldung ersetzen.
    push = ziel / "push.js"
    if push.exists():
        js = ersetzen(push.read_text(), r"await navigator\.serviceWorker\.ready", "await eigenerWorker()", push, 4)
        js = ersetzen(js, r"  function unterstuetzt\(\) \{", EIGENER + "  function unterstuetzt() {", push)
        push.write_text(js)
        # Tipp auf die Nachricht öffnet die App im Hub ("/" gäbe es hier nicht)
        sw.write_text(ersetzen(sw.read_text(), r"clients\.openWindow\(\(event\.notification\.data && event\.notification\.data\.url\) \|\| '/'\)",
                               "clients.openWindow('./')", sw))
    if not PRUEFEN:
        print(f"{name}: aus {ordner}")
    elif not gleich(ziel, HUB / "apps" / name):
        abweichend.append(ordner)

if PRUEFEN:
    shutil.rmtree(BASIS)
    print("Nicht gleich: " + ", ".join(abweichend) if abweichend else "Alle Kopien passen zu den Originalen.")
    sys.exit(1 if abweichend else 0)
