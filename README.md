# Jarvis

Persönliche Oberfläche für Termine, Zahlen, Ideen und Projekte, mit Chat. Als Web-App (PWA) auf dem Handy nutzbar: im Safari „Zum Home-Bildschirm“ hinzufügen.

## Aufbau

- Reines HTML, CSS und JavaScript, ohne Build und ohne fremde Bibliotheken.
- Daten und Chat liegen in Supabase. Der Zugriff ist durch Row Level Security auf ein einziges Konto beschränkt. Ohne Anmeldung ist nichts sichtbar.
- Anmeldung per Code aus der Mail, kein Passwort.
- Auf dem Mac läuft ein Sync-Programm (nicht Teil dieses Repos). Es lädt die Daten hoch und beantwortet Chat-Nachrichten.

## Lokal ausprobieren

```bash
python3 -m http.server 8800
```

Dann http://127.0.0.1:8800/ öffnen.

## Sicherheit

- Im Code steht nur der öffentliche Schlüssel (publishable). Keine Passwörter, keine Service-Schlüssel.
- Datenschutz: Dieses Repo enthält keine persönlichen Daten. Die Daten liegen nur in der geschützten Datenbank.
