# Status: Jarvis

## Stand 17.12.2026 (Service Worker v10)
- **Idee kopieren:** lang auf eine Idee drücken (ca. 0,6 Sek.), Titel und Text gehen in die Zwischenablage, zum Einfügen in Claude Code. Warum: Die Idee soll dort ohne Nachfrage verständlich sein. Der Mac sendet dafür jetzt den Text der 8 neuesten und der ersten 60 Ideen (gekürzt auf 1.500 Zeichen).
- Nicht getestet: echtes iPhone (Zwischenablage und Lang-Drücken), echter Mac-Lauf mit neuem Sync.
- **Jetzt zählt:** ein einziger wichtigster Punkt, mit „Später“ bis morgen. Warum: Die Heute-Seite war lang, der nächste Schritt ging unter.
- **Lebendige Ringe:** Tag mit Terminen, 5-Stunden-Limit, Wochenlimit. Warum: Das Zeichen der App zeigt jetzt echte Werte.
- **Ich habe Zeit:** 5, 15, 30 oder 60 Minuten, immer genau zwei Vorschläge.
- **Seit deinem letzten Besuch:** Änderungen nach mindestens 30 Minuten Pause.
- **Kontingent-Prognose:** gerechnet ab dem Messzeitpunkt, mit Hinweis, wenn es vor dem Reset leer wäre.
- **Idee einsprechen:** geht als Chat-Nachricht mit festem Anfang „💡 Idee: “ an den Mac, der sie nur ablegt. Warum so: keine Änderung an der Datenbank nötig. Ohne Netz wartet die Idee auf dem Gerät.
- **Suche:** Termine, Projekte, Ideen, Sitzungen, Chat. Läuft nur auf dem Gerät.
- **Behoben:** Termine ohne Uhrzeit und Bereich, Abmeldung ohne Internet, doppelte Erneuerung der Anmeldung, verschwindende Häkchen beim Nachladen, Zoom.
- **Schneller:** letzter Stand sofort aus dem Gerätespeicher, danach nur geänderte Bereiche. Beim Abmelden wird der Speicher geleert.
- Aufbau: Rechenteile in `plus.js`, Anzeige in `app.js`, Diktat in `sprache.js` (gemeinsamer Baustein, nicht einzeln ändern).
- Getestet mit erfundenen Daten und nachgebauter Datenbank, hell und dunkel. Nicht getestet: echtes iPhone, echte Spracherkennung, echter Abgleich mit dem Mac.
