# Jarvis

Startbildschirm für die eigenen Apps, dazu Termine, Zahlen, Ideen und Projekte. Als Web-App (PWA) auf dem Handy nutzbar: im Safari „Zum Home-Bildschirm“ hinzufügen.

## Aufbau

- Reines HTML, CSS und JavaScript, ohne Build und ohne fremde Bibliotheken.
- Daten und Ideen liegen in Supabase. Row Level Security: Die Mac-Daten sieht nur ein Konto, anmelden kann sich in Jarvis nur dieses Konto. Konten aus den anderen Cockpits sehen in der Datenbank nur eigene Daten und die ihrer Gruppen. Einrichtung: `supabase-super-app.sql`.
- Anmeldung mit E-Mail und Passwort.
- `apps/` sind erzeugte Kopien der Apps (`python3 tools/apps-holen.py`), nicht von Hand ändern.
- Auf dem Mac läuft ein Sync-Programm (nicht Teil dieses Repos). Es lädt die Daten nur auf Anfrage hoch (beim Öffnen der App, über den Pfeil oben und im großen Fenster alle 5 Minuten, solange es sichtbar ist) und legt Ideen ab. Der Chat ist ausgeschaltet.

## Lokal ausprobieren

```bash
python3 -m http.server 8800
```

Dann http://127.0.0.1:8800/ öffnen.

## Sicherheit

- Im Code steht nur der öffentliche Schlüssel (publishable). Keine Passwörter, keine Service-Schlüssel.
- Datenschutz: Dieses Repo enthält keine persönlichen Daten. Die Daten liegen nur in der geschützten Datenbank.
