#!/usr/bin/env python3
"""Holt die Apps als Unterseiten nach apps/<name>/. Die Originale bleiben die Quelle:
Änderungen dort machen, dann dieses Skript neu laufen lassen. Nur versionierte Laufzeit-Dateien
werden kopiert (keine Notizen, keine privaten Dateien)."""
import re
import shutil
import subprocess
from pathlib import Path

HUB = Path(__file__).resolve().parent.parent
APPS = HUB.parent
# Name im Hub -> (Ordner der App, Vorsatz ihres Offline-Speichers)
LISTE = {
    "todo": ("To-Do-App", "todo-"),
    "habit": ("Habit-Tracker", "habit-"),
    "anouk": ("Anouk-App", "anouk-"),
    "kochbuch": ("Kochbuch-App", "kochbuch-"),
    "vergissmeinnicht": ("Vergissmeinnicht", "vergissmeinnicht-"),
    "haus": ("Haus-Cockpit", "haus-cockpit-"),
    "bugoutbag": ("Bug-Out-Bag", "bugoutbag-"),
}
ENDUNGEN = {".html", ".js", ".css", ".svg", ".png", ".webmanifest"}


def ersetzen(text, muster, neu, datei, anzahl=1):
    text, n = re.subn(muster, neu, text)
    if n < anzahl:
        raise SystemExit(f"{datei}: Stelle nicht gefunden ({muster})")
    return text


for name, (ordner, vorsatz) in LISTE.items():
    quelle, ziel = APPS / ordner, HUB / "apps" / name
    dateien = subprocess.run(["git", "-C", str(quelle), "ls-files", "-z"], capture_output=True, check=True).stdout.decode().split("\0")
    shutil.rmtree(ziel, ignore_errors=True)   # ziel ist vollständig erzeugt, nie von Hand ändern
    for d in filter(None, dateien):
        if Path(d).suffix not in ENDUNGEN or d.startswith("tools/"):
            continue
        (ziel / d).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(quelle / d, ziel / d)

    seite = ziel / "index.html"
    html = seite.read_text()
    # Installiert wird nur Jarvis; Push bleibt bei den einzeln installierten Apps (Phase 1 ohne Push-Änderungen)
    html = ersetzen(html, r'<link rel="manifest"[^>]*>\n?', "", seite)
    html = re.sub(r'<script src="(push|pushplatz)\.js"[^>]*></script>\n?', "", html)
    html = ersetzen(html, r"</head>", '<script src="../../zurueck.js" defer></script>\n</head>', seite)
    seite.write_text(html)

    # Eigener Offline-Speicher, damit Kopie und Original sich nicht gegenseitig löschen (gleiche Adresse)
    sw = ziel / "sw.js"
    sw.write_text(ersetzen(sw.read_text(), "'" + re.escape(vorsatz), "'hub-" + vorsatz, sw))
    print(f"{name}: aus {ordner}")
