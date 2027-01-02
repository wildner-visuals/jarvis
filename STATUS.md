## 02.01.2027: Programm 5 Wochen voraus blättern (v161)
- Pfeile im Kanal-Dashboard und in der Kachel „Upload-Kalender“. Warum: Julius will einen Monat voraus sehen. `kanal_zahlen.py` speichert dafür 36 statt 11 Tage (`VORAUS`). Am iPhone ungeprüft.

## 01.01.2027: Social lokal und Social remote als Kacheln (v160)
Beide unter „Apps“, nur für Julius sichtbar, führen zu github.io/social/. Warum: Julius will sie bei den Apps haben. Am iPhone ungeprüft.

## 01.01.2027: Entscheidungs-Stapel (v157)
- Neu: `stapel.js`, Unterseite „Stapel“, am Handy Zahl oben auf „Heute“ („x Entscheidungen, etwa y Minuten“), am großen Bildschirm Zeile in „Braucht dich“. Karten: Entscheidung (Ja/Nein), Zum Ansehen (Passt/Ändern), Selber machen (Erledigt/Streichen), immer Später; dazu offene Sitzungsfragen und „Zu sichten“. Warum: Julius' Engpass ist das Abarbeiten offener Punkte.
- Nur Knöpfe, kein Wischen. Warum: beim Scrollen soll nie versehentlich geantwortet werden. „Zurück“ nimmt die letzte Antwort zurück (nicht bei Sitzungsfragen, dort wartet schon jemand).
- Mac: `Jarvis-Cockpit/entscheidungen.py` (Liste pflegen, Antworten lesen), Aktion `entscheidung` in `jarvis_sync.py`, kein neues SQL. Antworten werden nur notiert, sie starten nichts. Inhalte nur in der privaten Datenbank, nie in diesem Repo.
- Mit erfundenen Daten und nachgebauter Datenbank in headless Chrome geprüft (390 und 1440 px). Offen: Jarvis-Dienst auf dem Mac mini neu starten (sonst kommt jede Antwort als Karte zurück), iPhone.

## 01.01.2027: Rechner-Belegung Tag für Tag (v158)
- Im Blatt je Rechner: Heute, Morgen, Übermorgen zum Antippen oder Wischen, bis zu fünf Tage, wenn Laufendes oder Wartendes so weit reicht. Aufgaben über Mitternacht stehen an jedem Tag mit dem passenden Stück. Warum im Blatt, nicht auf der Karte: die Karte ist am Handy halb breit und selbst ein Knopf.
- rechner_status.py meldet geplante Läufe jetzt 4 Tage statt 24 Std. voraus (voraus_s), wartende Aufgaben bleiben bis zu 4 Tage. Warum: sonst wären die Folgetage falsch frei.
- Mac mini eingesetzt. MacBook: dort Jarvis-Cockpit/rechner-status/einrichten.sh laufen lassen (iCloud-Kopie noch alt). Bis dahin sagt Jarvis, bis wann geplante Läufe bekannt sind.
- Geprüft mit erfundenen Daten (30 und 70 Std.) in headless Chrome bei 390 px, nicht am iPhone.

## 01.01.2027: Kostenloses Aktualisieren schneller (46,7 s auf 25,5 s)
- Festplatte, YouTube und Kanäle laufen gleichzeitig; Bots und Rechner danach. Warum: der längste Schritt bestimmt jetzt die Dauer, und die beiden melden so nicht den Lauf selbst.
- Feeds, Video-Details und die Wiederholungs-Durchgänge der Videoliste werden gleichzeitig abgefragt. Warum gleiche Abfragen statt Zwischenspeicher: es darf keine Information verloren gehen. Alt gegen neu je Kanal: gleiche Videos, Reihenfolge und Angaben.
- Code in Jarvis-Cockpit (nicht versioniert). Der Dienst de.julius.jarvis-sync braucht einen Neustart, damit der App-Knopf die Schritte gleichzeitig startet.
- Bremse bleibt: Wildner Visuals, rund 18 s (Videoliste blättert Seite für Seite).

## 31.12.2026: Wochenplan beim Kontingent (v156)
- Zweite Kachel „Wochenplan“ im Kontingent-Feld und auf der Seite: eigene Tagesgrenzen Do bis Do, Stand, Rest, Aufteilung. Grenzen stehen in `app.js` (`TAGESGRENZEN`), Quelle ist die Gedächtnisnotiz. Warum: Julius will mitverfolgen, ob wir im Plan liegen.
- Mit nachgebauten Werten in headless Chrome geprüft. Offen: Blick am iPhone und am Mac mit echten Werten.

## 01.01.2027: Flüssiger (v159)
- Alle App-Motive laufen beim Scrollen weiter, Lichtverläufe vorgezeichnet (Bucket-Shot, Tagebuch stockten stark). Jarvis hält die Fensterbewegungen nur an, wenn sie aus dem Bild gescrollt sind. Warum: Julius fand es nicht flüssig. Im Browser gemessen, nicht am iPhone.

## 31.12.2026: Qwen bei den Apps (v155)
- Kachel „Lokale KI“ heißt jetzt „Qwen“ und steht bei „Apps“ statt „Webseiten“. Warum: Julius hat sie nicht gefunden. Nicht am iPhone geprüft.

## 31.12.2026: Habit Tracker nachgezogen (v154)
- Kopie auf habit-v40 (neue Heute-Seite, Kommas im „Neu“-Fenster weg). Nicht am iPhone geprüft.

## 31.12.2026: Qwen testen (v153)
- „Lokale KI“: acht Prüfaufgaben mit Lösung, Noten Gut / Geht so / Falsch (nur im Handy gespeichert, „Ergebnis kopieren“ für den Chat), „Nachbessern“. Mit nachgebauten Daten geprüft, nicht am iPhone.

## 31.12.2026: Gesten-Karte als Kachel (v152)
- `Apps/Gesten-Karte` über `tools/apps-holen.py` nach `apps/gesten/`, nur für Julius (`nur: true`), mit QR. Warum: Julius will die Drohnen-Gesten in Jarvis.
- Geprüft in Handybreite am Mac. Offen: iPhone und an der Drohne.

## 31.12.2026: Qwen vom Handy (v151)
- Kachel „Lokale KI“ (`lokal/`): Auftrag an Qwen schreiben (Fragen, Titel, Warum, Kürzen), Antwort kommt auf die Seite. Weg: `jarvis_auftraege` (art `bots`, payload `aktion: qwen`), der Mac mini rechnet (`Jarvis-Cockpit/jarvis_sync.py` + `qwen_auftrag.py`, über `grossjob`). Warum: läuft mit der vorhandenen Anmeldung auch im Mobilfunk, ohne neuen Server und ohne Claude-Kontingent. Das Lo-Fi Studio (Tailscale) steht darunter eingeklappt.
- Geprüft: Mac-Seite mit einem echten Lauf ohne Datenbank (57 s), Seite in Handybreite mit nachgebauten Antworten. Offen: Jarvis-Dienst auf dem Mac mini neu starten, dann erster echter Auftrag vom iPhone. Antworten sind ungeprüfte Entwürfe.

## 31.12.2026: Kachelfarben (v150)
- Am Handy hat jede Kachel auf „Heute“ ihren eigenen Ton als Verlauf, von oben nach unten von Blau nach Grün und etwas dunkler, Orange nur „Braucht dich“ (Ende von `style.css`; v148 mit ganzem Farbkreis war Julius zu sehr Regenbogen; oben kein Lila, v150). Habit-Tracker gleich kräftig wie die anderen. Warum: Julius will auf einen Blick unterscheiden, ohne dass eine Kachel heraussticht.
- Geprüft mit nachgebauten Kacheln in headless Chrome (390 px). Offen: Blick am iPhone.

## 31.12.2026: Habit-Tracker als Fenster auf Heute (v147)
- Auf „Heute“ ein ausklappbares Fenster mit dem ganzen Habit-Tracker (`held.js`/`held.css` unverändert aus `Apps/Habit-Tracker` kopiert, Anschluss in `habit-fenster.js`/`.css`). Zugeklappt Karte mit „x von y erledigt“, keine Animationsschleifen. Am Handy ist dafür die Habit-Karte unter „Meine Apps“ ausgeblendet. Warum: Julius will denselben Tracker in Jarvis wie in der Einzel-App.
- Reiter „2027“ (`jahr.js`/`jahr.css`) entfernt. Warum: sonst doppelt; liegt in der Git-Historie.
- Änderungen am Tracker nur in `Apps/Habit-Tracker` machen, dann beide Dateien neu kopieren.

## 31.12.2026: Reiter 2027 (v146)
- `jahr.js`/`jahr.css`: neuer Reiter „2027“ mit denselben Daten wie der Habit-Tracker (`habit.v1`, Schreiben über `window.JHabit` in `heute-apps.js`). Warum: Julius will den Tracker nach dem Vorbild-Reel schöner und bewegter; ein Reiter statt eines Felds auf Heute, weil die Ansicht eine eigene Bühne braucht und Heute voll ist.
- 15 Ideen: 1 Wasserkugel mit Fortschrittsring, 2 Stadt aus 28 Tagen (Turm antippen), 3 rollende Zahlen, 4 Sonnenaufgang und Konfetti bei 100 %, 5 Satz-Eingabe mit Marken, 6 Marken fliegen in ihre Zeile, 7 Wasserglas mit Strahl, 8 Shaker mit Pulver, 9 Pillen zerplatzen zu einem 3D-Haken, 10 Serien-Münzen zum Umdrehen, 11 Weg durch 2027 mit wanderndem Licht, 12 Lichtkante folgt dem Finger, 13 Lichtstrahl wandert beim Scrollen, 14 Himmel nach Tageszeit, 15 gestaffelter Aufbau.
- Getestet mit Probedaten in Chrome (390, 800, 1440 px): Satz absenden, Rückgängig, leerer Start, alles geschafft, Reiterwechsel, Speichern, reduzierte Bewegung. Nicht am echten iPhone, Flüssigkeit der Animationen dort ungeprüft.
- Behoben aus den Runden: Prozentzahl winzig, Stadt überdeckte die Kugel, Neues aus dem Satz wurde nicht abgehakt, Meldung verdeckte Knöpfe, Münz-Namen abgeschnitten.

## 31.12.2026: Heute klappbar (v145)
- `klappen.js`: am Handy jeder Bereich (auch Rechner und Meine Apps) zugeklappt mit Name und Kurzwert, federnde Höhe, Inhalte nacheinander; ab 1100 px wie bisher. Warum: Julius findet Heute am Handy sonst zu voll.

## 31.12.2026: Fehlersuche (v144)
- Rechner-Karten zeigen am schmalen Handy wieder den ganzen Namen; im Kanal-Dashboard meldet ein einzelnes 401 nicht mehr ganz Jarvis ab; große Zahlen in „Alle Kanäle“ brechen nicht mehr um.

## 31.12.2026: Upload-Kalender auf Heute (v143)
- Neue Karte `programm.js`: Programm (YouTube/TikTok/Instagram) und 7-Tage-Kurven, Link ins Kanal-Dashboard, abschaltbar unter „Seite anpassen“. Am großen Bildschirm ersetzt sie die Kanal-Spalte und scrollt in sich. Warum: Julius will den Kalender sofort beim Öffnen sehen, Zahlen als 7-Tage-Tendenz.

## 31.12.2026: Kanäle „Programm“ mit Instagram (v141)
- Dritter Umschalter Instagram neben YouTube und TikTok, 3 Plätze am Tag (Entscheidung 31.12.). Verbunden ist nur Wildner Visuals, die anderen stehen darunter. Warum: Julius will auch Instagram vorgeplant sehen.

## 31.12.2026: Rechner-Zeiten berichtigt (v140)
- Leerlauf zählt erst ab der ersten Messung. „Frei“ heißt jetzt „nicht verplant“ / „nichts angesagt“. Überzogene Aufgaben wachsen in Viertelstunden statt bei jedem Laden zu springen und bleiben, solange die Sitzung arbeitet. Warum: Julius fand 22 Stunden frei und wandernde Kacheln unglaubwürdig.

## 31.12.2026: Chat-Budget „Chats heute“ (v139)
- 60 % vom Wochenlimit auf 7 Tage (8,6 Punkte je Tag, Tag ab 08:00 Uhr wie der Wochenreset). Bei 20 % Rest einmal Telegram. Rechnet `Jarvis-Cockpit/rechner-status/chat_budget.py` auf dem Mac mini, ohne Claude. Geschätzt: Wochenverbrauch mal Token-Anteil der Chats (MacBook und Cloud nicht trennbar). Warum: Julius will Wichtiges zuerst machen.

## 31.12.2026: Kanäle „Je Plattform“ (v138)
- Umschalter YouTube / TikTok / Instagram: je Kanal wie oft am Tag (Schnitt nächste 7 Tage), online, vorgeplant bis. Instagram kommt aus Upload-Protokoll und Vorrat (`kanal_zahlen.py`), Meta wird nicht abgefragt. Warum: alle Kanäle ziehen nach und nach auf TikTok und Instagram.

## 31.12.2026: Rechner-Karte sagt „Belegt bis“ und hat einen Fahrplan (v137)
- Karte: belegt bis wann, wie lange noch, wie viele in der Schlange, was heute noch frei ist, wie viel geplant. Antippen: Fahrplan 24 Stunden mit Lücken. Warum: Julius will Lücken auf einen Blick finden. Nicht angesagte Arbeit und Mac-Dienste fehlen.

## 31.12.2026: „Serverfehler 400“ beim Aktualisieren behoben (v136)
- Die App fragte beim zweiten Tipp eine Spalte `aktualisiert` ab, die es in der echten Datenbank nicht gibt. Der gemerkte Auftrag blieb liegen, deshalb kam der Fehler bei jedem Tipp. Warum wichtig: `supabase-auftraege.sql` beschreibt nicht den Live-Stand.

## 31.12.2026: Rechner-Karten zeigen den ganzen Tag (v135)
- Balken 0 bis 24 Uhr statt nächste 12 Stunden: links, was gearbeitet wurde, weißer Strich = jetzt, rechts Geplantes als einzelne Striche. Antippen: Leerlauf heute und die letzten 7 Tage. Warum: Julius will am Tagesende auf einen Blick den Leerlauf sehen.
- Verlauf führt jeder Mac selbst (`~/.claude/rechner-status/verlauf.json`, 8 Tage), geschickt als `verlauf` mit der Meldung. Die ersten Tage sind aus den Chat-Protokollen geschätzt. Aus oder Ruhezustand zählt als Leerlauf.

## 31.12.2026: Zwei Rechner auf Heute (v132)
- Oben auf „Heute“ je eine Karte für Mac mini und MacBook (`rechner.js`): arbeitet oder frei, ab wann frei, Zeitleiste 12 Stunden; antippen zeigt Jetzt, Schlange, Lücken und Geplantes. Warum: Julius will ohne Nachfragen im Chat sehen, wann er dem nächsten Rechner etwas geben kann.
- Daten: `jarvis_daten` `rechner_mini` / `rechner_macbook`; jeder Mac meldet selbst jede Minute ohne Claude (`Jarvis-Cockpit/rechner-status/`, LaunchAgent `de.julius.rechner-status`). Schätzungen sagen die Chats an (`rechner_status.py start MINUTEN "Titel"`).
- Meldungen der Rechner zählen nicht für „Stand vom Mac“, sonst sähe der Jarvis-Dienst immer wach aus.

## 30.12.2026: Zu sichten (v131)
- Neuer Bereich „Zu sichten“ (unter Mac und bei „Braucht dich“), zuerst nur Fotos für „Foto erwacht“: Kartenstapel, rechts Ja, links Nein, Zurück, Wunsch je Foto, Übersicht, „Urteil abschicken“. Warum: Julius will sichten, ohne eine Claude-Sitzung zu öffnen.
- Daten: `jarvis_daten` (Schlüssel `sichten` und `sichten_bild_<Nr>`, kein neues SQL); Mac-Seite `Jarvis-Cockpit/sichten.py`, Urteil kommt als Auftrag `bots` / `sichten_urteil` und landet in `Videos/Foto erwacht/Fotopool.md`.
- Offen: Mac-Dienst `de.julius.jarvis-sync` neu starten, vorher meldet er das Urteil als Fehler (die App behält die Auswahl). Noch nie ein echter Stapel: erster am 05.01.2027.
- Geprüft mit Beispieldaten und nachgebauter Datenbank im Handyformat, nicht am iPhone.

## 30.12.2026: Ideen abhaken (v130)
- Haken „Erledigt“ je Idee (Ideen-Ansicht und Kachel im großen Fenster) mit „Rückgängig“. Warum: Julius will schon gemachte Ideen aus der Liste haben.
- Mac (`server.py`, `jarvis_sync.py`, alte Fassungen in `alt/`): der Abschnitt wandert aus `Ideen/Eingang *.md` nach `Ideen/alt/Erledigte Ideen.md`, nichts wird gelöscht. Jede Idee hat eine Nummer aus Datei, Titel und erster Zeile, damit gleiche Titel nicht verwechselt werden.
- Offen: Mac-Dienst `de.julius.jarvis-sync` neu starten, vorher meldet er den Auftrag als Fehler und die Idee erscheint wieder.
- Geprüft an Kopien der Eingangsdateien und in headless Chrome (390 und 1440 px, Aufträge abgefangen), nicht am iPhone.

## 30.12.2026: Kontingent zeigt „verbraucht“ (v129)
- Überall in Jarvis Verbrauch statt Rest, Balken füllen sich. Warum: Julius will sehen, was schon verbraucht ist. Geprüft in headless Chrome, nicht am iPhone.

## 30.12.2026: Heute am Handy umgebaut (v128)
- Unter 1100 px: kleines Fensterbild, „Heute online“ (Zeitleiste aus `kanaele/data.json`), „Frei bei Claude“, je eine Zeile für Termine, Braucht dich, Vorschläge vom Tagesbot, Sitzungen, Mac; Knöpfe, Apps und „Seite anpassen“ darunter. „Braucht dich“ zeigt nur Fragen, wartende Sitzungen und rote Meldungen (höchstens 3). Großes Fenster unverändert. Warum: Julius war die Seite zu unübersichtlich und hat die Vorschau bestätigt.
- Gelbe Wächter-Meldungen stehen am Handy nur noch unter Mac → Wächter.
- Geprüft in headless Chrome (390 und 1440 px, Testfragen, eigene Reihenfolge, alter Stand), nicht am iPhone.
- Mac-Dienst am 30.12. neu gestartet.

## 30.12.2026: Kanal-Dashboard ohne Zoom, mit YouTube-Block (v127)
- `kanaele/`: Zoom am Handy gesperrt (`zoomsperre.js`). Warum: Julius' Wunsch („Kanal-Dashboard“ aus der Spracheingabe gelesen).
- Neuer Block „YouTube“ über „TikTok“, gleiche Karten. Warum: Die YouTube-Zahlen waren da, standen aber nur klein an den Kurven; nur TikTok hatte eine eigene Übersicht.
- Geprüft in headless Chrome (390 px, echte Messdatei, Supabase abgefangen), nicht am iPhone.

## 30.12.2026: Sitzungszahl und Titel richtig (v126)
- Mac (`Jarvis-Cockpit/sitzungen.py`, alte Fassung in `alt/`): Titel, „archiviert“ und „wartet auf dich“ kommen jetzt aus dem Verzeichnis der Claude-Desktop-App. Archivierte, „✅“ und „Archivieren:“ zählen nicht mehr. Warum: 14 von 17 angezeigten Sitzungen waren schon archiviert, und jedes Fragezeichen galt als „wartet“.
- App: unter einer wartenden Sitzung steht, worauf sie wartet; in den Details „In Claude öffnen“ (nur Sitzungen mit Remote Control). Warum: Julius will von Jarvis aus hinspringen.
- Geprüft: Mac-Teil mit echten Daten, ohne hochzuladen; App in headless Chrome. Offen: Link am iPhone. Mac-Dienst ist neu gestartet.
- Erledigt mit v128: Umbau Heute am Handy.

## 30.12.2026: „Seite anpassen“ (v125)
- Unten auf Heute und unter Mac: Farbe, Himmel, Fensterbild, Schrift, Knöpfe, Zeilen bei „Braucht dich“, Karten an/aus und Reihenfolge, je Gerät. Ohne Auswahl wie vorher. Warum: Julius will die Seite stärker selbst einstellen. Geprüft in headless Chrome ohne Daten, nicht am iPhone.
- Offen (Julius, 30.12.): Heute am Handy zu unübersichtlich, Sitzungen erschlagen; Zahl der Sitzungen passt nicht zu den am Handy offenen; großes Fenster am Rechner gemeinsam ansehen.

## 30.12.2026: Kachel „Lokale KI“ (v124)
- Seite `lokal/` führt zum Studio auf dem Mac, nur über das private Tailscale-Netz; die Adresse wird je Gerät gespeichert, nicht im Repo. Warum: Julius will die lokale KI vom Handy bedienen, das Repo ist öffentlich. Vom Handy geprüft am 01.01.2027: Seite geht auf.

## 30.12.2026: Gegenprüfung, Runde 3 (v120)
- Laufende Sachen bleiben auch bei 1100 px sichtbar, derselbe Aktualisieren-Auftrag geht nicht zweimal an den schlafenden Mac, gescheiterte Schritte werden beim Namen genannt, und die Texte der drei Knöpfe passen zum neuen Mac-Dienst. Warum: „Mit Claude“ hätte sonst mehrfach Kontingent gekostet, und „Fertig“ stand auch bei einem gescheiterten Tagesbot da.

## 30.12.2026: Automatik alle 2 Stunden, Roblox-Knopf (v123)
- Voller kostenloser Lauf im Dauerbild und Messung der Kanal-Seite alle 2 Stunden; Live-Stand weiter jede Minute. Roblox-Seite hat „Roblox aktualisieren“ (Dienst-Umfang `roblox`, Mac-Dienst am 30.12. um 07:34 Uhr neu gestartet). Speicher eines kostenlosen Laufs gemessen: Spitze 75 MB. Warum: Julius' Wunsch. Roblox-Knopf nicht gegen den echten Dienst geprüft.

## 30.12.2026: Kanal-Kurven mit dem Finger
- `kanaele/`: waagrechtes Wischen bewegt den Zeitfaden statt das Bild, senkrecht scrollt weiter, der Wert bleibt nach dem Loslassen stehen. Warum: Julius konnte am Handy die Zeitleiste nicht durchgehen. Geprüft mit nachgestellter Berührung in Chrome, nicht am iPhone.

## 30.12.2026: Dauerbild jede Minute (v122)
- Großes Fenster: jede Minute kostenloser Bots-Auftrag, stündlich der kostenlose Gesamtlauf; mit Claude nur per Knopf. Warum: Julius' Wunsch. Die Auftragstabelle wächst dabei um bis zu 1440 Zeilen am Tag, Aufräumen fehlt.

## 30.12.2026: Bergsee im Fenster, Kanal-Seite im selben Look (v121)
- Szene zeigt Berge, Wald und See; `kanaele/` hat Farben und Karten wie Jarvis, Daten und Logik unverändert. Warum: Julius' Wunsch. Nicht am iPhone, in Safari oder am Fernseher geprüft.

## 30.12.2026: Farben „Nachtschicht“ (v119)
- Schieferblau-Schwarz, Bernstein, Petrol, Stahlblau, Moosgrün, Warnung in Rost; Himmel von Tiefblau über Petrol zu gebranntem Orange; Tisch aus dunklem Holz, Kopfhörer, dunkles Schnittprogramm. Warum: Julius wollte eine coolere, männlichere Farbauswahl statt Pflaume und Rosa.
- Unverändert: Kennfarben der Kanäle (kommen aus den Daten) und die App-Symbole; darunter sind noch rosa und lila Töne.

## 30.12.2026: Aussehen, Runde 2 (v118)
- Großes Fenster: größere Schrift, Knöpfe und Reiter wachsen bis 27 Zoll mit, je Kanal nur noch eine Zeile (Titel und „geplant bis“ stehen unter Kanäle, Engpässe weiter in Worten), Termine nach zwei Stunden weg, alle Spalten enden auf einer Linie. Warum: aus 2 m lesbar und ruhiger.
- Szene: Lichterkette, Kamera, Notizheft, ferner Bergzug, Kirche, Rauch; Lampe kleiner und Mond tiefer, weil beide unter der Leiste oder am Rand abgeschnitten waren. Derselbe Himmel liegt schmal hinter dem Kopf aller anderen Seiten. Warum: Diese sahen noch nach alter App aus.
- „Mac“: die zehn Seiten als Kacheln ganz oben, Aktualisieren kürzer darunter. Zahlen: eine Tabelle statt elfmal dieselben Überschriften, Balken von alt nach neu. App-Adressen stehen jetzt im Blatt „Teilen“. Claudes Antworten zeigen Fettes und Punkte statt Sternchen.
- iPhone: beim Scrollen deckt ein Streifen die Statusleiste ab (vorher lag Text unter der Uhr). Geprüft mit nachgestellten 59 px in Chrome, nicht am echten iPhone, nicht in Safari.

## 30.12.2026: Drei Wege zum Aktualisieren (v117)
- Am Pfeil und unter „Mac“: „Kostenlos aktualisieren“ (voller Lauf ohne claude-Aufruf), „Mit Claude aktualisieren“ (wie bisher, kostet Kontingent), „Arbeitsablauf“ (was der Mac rechnet und die Warteschlange der großen Jobs). „Nur, was gerade läuft“ und „Bots-Stand holen“ sind raus. Warum: Wunsch von Julius, Kontingent sparen.
- `kostenlos` und `ablauf` gehen als `umfang: bots` mit zusätzlichem `modus` an den Mac. Warum: Der alte Dienst startet bei unbekanntem Umfang den bezahlten Lauf; so liest er nur die Bots, und die App sagt, dass er neu starten muss.
- `Jarvis-Cockpit/jarvis_sync.py` schickt beim Arbeitsablauf nur feste kurze Namen, keine Pfade, Befehle oder Dateinamen. Der kostenlose Lauf lässt mit dem Tagesbot auch dessen iCloud-Sicherung aus.
- Geprüft: Mac-Teil mit ersetzten Aufrufen (kein Upload, kein claude), App in headless Chrome mit altem und neuem Dienst. Offen: Mac-Dienst neu starten, danach ein echter Lauf.

## 30.12.2026: Logik-Runde 1 (v117)
- Dauerbetrieb: Tageswechsel auch ohne Netz, neue Versionen kommen alle 30 Minuten an (auch nach dem allerersten Öffnen), hängende Anfragen enden nach 25 Sekunden, ein abgelehntes Token wird erst erneuert statt abzumelden. Warum: Das Fenster bleibt tagelang offen.
- „Alles aktualisieren“ wartet bis zu 30 Minuten, solange der Mac daran arbeitet. Warum: Die Festplatten-Prüfung dauert über 11 Minuten, nach 5 stand da fälschlich „Der Mac antwortet nicht“.
- „und 3 weitere“ bei „Braucht dich“ öffnet ein Blatt mit allem; Details zeigen immer die neueste Antwort; alte Bot-Stände, Kanalzahlen und Prognosen sind als alt erkennbar.
- Geprüft: Mac (headless Chrome, erfundene Daten, Zeitraffer), auch Sitzungen abhaken, Konten, Sichtbarkeit, Gruppen, Kacheln ziehen. Offen: iPhone, Safari, echtes Vollbild und echter Wake Lock.

## 30.12.2026: Oberfläche neu, Thema „Abend“ (v116)
- Lo-Fi-Zimmer statt HUD: selbst gezeichnete Fensterszene (`szene.js`), nur noch dunkel. Der Himmel folgt der Sonne, die Lampe brennt, solange der Mac antwortet, der Bildschirm leuchtet bei Arbeit, die Katze ist wach, wenn etwas auf Julius wartet. Warum: Julius fand das Alte verwirrend und nicht schön und mag den Lo-Fi-Stil.
- Ab 1100 px ist „Heute“ ein einziges Fenster ohne Scrollen, mit Vollbild und wachem Bildschirm. Was nicht passt, wird als „und 3 weitere“ gezählt. Warum: Es soll dauerhaft offen bleiben.
- Dauerbetrieb: im großen Fenster, nur sichtbar, alle 5 Minuten ein Auftrag `aktualisieren` mit `umfang: bots`. Liegt der letzte noch, kommt kein neuer dazu. Warum: Sonst stauen sich über Nacht über hundert Aufträge für den schlafenden Mac.
- Handy: 4 Reiter (Heute, Kanäle, Apps, Mac). Termine, Ideen, Briefing, Projekte, Zahlen, Woche, Wächter, Tagesbot, Kontingent, Festplatte und Einstellungen liegen unter Mac bei „Mehr“. „Meine Apps“ steht am Handy unter Heute, am großen Bildschirm unter Apps.
- Kanäle: Zahlen aus `kanal_dashboard`; fehlt der Schlüssel, nur der Plan aus `kanaele/data.json`.
- Entfernt: heller Modus, HUD (liegt in `alt/`), Reaktor-Ringe, der schon ausgeschaltete Chat-Code.
- Geprüft: Mac (headless Chrome, 390, 1100, 1440 und 1920 px, erfundene Daten, nachgebaute Datenbank). Offen: nicht am iPhone, nicht in Safari, nicht mit echten Daten; Vollbild und wacher Bildschirm nicht geprüft.

## 30.12.2026: Kanal-Dashboard neu gebaut
- `kanaele/` ist jetzt eine eigene große Seite für Fernseher und Handy: 48 Stunden, 7 und 30 Tage, alle Kanäle als Kurven-Wand zum Aufklappen, beste Clips, Weg zur Monetarisierung (YouTube und TikTok), Programm mit freien Plätzen, Kampagnen, Zahlen-Check. Warum: Julius will nicht mehr in jedes Studio schauen.
- Die ausführlichen Zahlen liegen nur in Supabase (`jarvis_daten`, Schlüssel `kanal_dashboard`, nur Pan liest), nicht im Repo. Warum: Das Repo ist öffentlich. Ohne Anmeldung zeigt die Seite keine Zahlen.
- Quelle: `Jarvis-Cockpit/kanal_zahlen.py` (YouTube-Schnittstelle, TikTok-Profilseite, Buffer). Mit `--oeffnen` geht das Dashboard nur auf, wenn alle Prüfungen bestanden sind. Warum: Julius will nur sicher aktuelle Zahlen sehen.
- Tageswerte: seit 30.12. aus der YouTube Analytics API (alle 11 Kanäle, etwa zwei Tage verzögert); an allen gemeinsamen Tagen bis 27.12. genau gleich wie die früher aus Studio gelesenen. Die Tage danach und die Stunden kommen weiter aus Differenzen eigener Messungen. Warum: Google liefert die letzten Tage noch nicht. Bei seltenen Messungen ist die Verteilung auf Stunden geschätzt.
- Kampagnen (nur Clip the World): je Video Aufrufe und Rest bis zum Ziel; bei erreichtem Ziel gelber Hinweis mit Ausrufezeichen ganz oben. Warum: Julius will Rewards nicht verpassen. Mit erfundenen Werten geprüft.
- Zweite Runde (Julius, 30.12.): Kurven enden am letzten vollen Tag und der letzten vollen Stunde; der laufende Tag steht nur als „Heute kamen schon … dazu“. Warum: Der gestrichelte Abfall wirkte deprimierend.
- TikTok-Zahlen direkt unter YouTube; Kampagnen zeigen YouTube und TikTok ab 0 Aufrufen. Warum: Wunsch von Julius.
- Programm (vierte Fassung, 30.12.): wieder Kästchen in Kanalfarbe wie in der ersten Fassung. Voll = geplant, weiß mit Haken = online, leerer Umriss = frei. Schalter YouTube/TikTok (merkt sich die Wahl), gilt auch für „Als Nächstes“. TikTok = Buffer plus Vorrat auf dem Mac, Kanäle ohne Konto werden genannt. Warum: Julius fand die Bänder und das einheitliche Blau schlechter als die erste Fassung.
- Pfeil-Knopf und Öffnen (ab 15 Minuten Alter, offen einmal je Stunde) lassen den Mac neu messen: Auftrag `aktualisieren`, Umfang `kanaele`, in `jarvis_sync.py`. Kein Claude-Kontingent. Warum: Julius will beim Öffnen aktuelle Zahlen.
- „YouTube Analytics API“ im Google-Projekt „Kanal Upload“ am 30.12. eingeschaltet (Julius’ Ja), Zustimmung für alle 11 Kanäle erteilt, nur Leserechte, getrennt vom Upload gespeichert. Warum: genaue Tageswerte, und der Upload darf davon nie abhängen. Wildner Visuals läuft über Julius’ privates Google-Konto, Lo-Fi ist der erste Eintrag der Kanalauswahl im Firmenkonto. „Stunden in 28 Tagen“ reicht seitdem nur bis zum letzten Google-Tag und wirkt bei neuen Kanälen zu klein.
- Tempo: Zeitfaden rechnet höchstens einmal je Bild, kein Unschärfe-Kopf. Warum: Es ruckelte. Gemessen bei vierfach gebremstem Rechner: Zeitfaden vorher bis 67 ms je Bild, danach rund 17 ms.
- `data.json` bleibt für die Karten in `app.js`; Reihe Null und ExplainTheWorldHQ ergänzt. Alte Seite in `kanaele/alt/`.
- Geprüft: Mac (headless Chrome 1920 px, Browser 375 px), keine JS-Fehler. Offen: nicht am iPhone geprüft.

## 29.12.2026: Kopien ohne Datenverlust beim Anmelden (v115)
- `gruppe.js` der App-Kopien übernommen: Rückfrage vor dem Ersetzen eigener Daten, Netzausfall beim ersten Account löscht nichts. Warum: Kopie gleich Original.

## 29.12.2026: Daily Prompter übernommen (v111, v112: prompter-v18)
- Kopie mit Technik-Runden (prompter-v17): Tempo als Zahl, Wischen beim Aufnehmen, große Aufnahmezeit, Ton auf Lautsprecher, Aufnahme bleibt gespeichert. Einzelheiten in `Apps/Daily-Prompter/STATUS.md`. Nicht am iPhone geprüft.

## 29.12.2026: Link zur Info-Seite „Kanal Upload“
- Unten im Kanal-Dashboard (`kanaele/`) führt ein Link zu https://wildner-visuals.github.io/kanal-upload/ (eigenes Repo, Quelle `Apps/Kanal-Upload/`). Warum: Julius hat zugestimmt; die Seite liefert Startseite, Datenschutz und Nutzungsbedingungen für das Google-Projekt von `Werkzeuge/yt-upload`. Offen: nicht am iPhone geprüft.

## 29.12.2026: Design-Runde (v109)
- `feinschliff.js` (Vorlage aus `Apps/_gemeinsam/`) eingebaut. Anmelden und „Sichtbarkeit speichern“ zeigen einen Ring, der zum Haken wird; ein Fehler schüttelt den Knopf. Erfolgsmeldungen haben einen gezeichneten Haken. Beim Aktualisieren leuchtet der Bildschirmrand, minimiert bleibt er ruhig. Haken bei eigenen Apps fliegen ins App-Symbol. Warum: Julius wollte das neue Designwissen überall sehen, die Cockpits sollen zusammenpassen.
- Block „Gemeinsame Cockpit-Sprache“ in `style.css` steht gleich in Lou's Cockpit, User-Cockpit und Lougenuss-Cockpit: bei Änderungen überall anpassen. Karten außen 18 px, Rahmen halbtransparent; Farben bleiben je Cockpit.
- `lds/index.html`: Anmeldeseite gestaltet (Kopie aus `Apps/LDS-Websites/docs/`).
- Der Flug der Haken ins App-Symbol wurde nicht einzeln angesehen. Geprüft: Mac (headless Chrome, 390 px, erfundene Daten, Schreibzugriffe gesperrt), keine JS-Fehler. Offen: nicht am iPhone geprüft.

## Stand 28.12.2026: Kanal-Kalender mit neuer Tagesmenge (v108)
- Ab 29.12. je Tag 4 Felder je Kanal (8:30, 13:00, 16:00, 19:30), Wildner Visuals 3 (12:00, 16:00, 19:00), „Wie war es wirklich?“ ohne freie Felder. Mehr Videos an einem Tag bekommen ein eigenes Feld. Warum: Julius hat die Menge erhöht und will so viele freie Felder wie geplante Videos. 16:00 liegt in der größten Lücke am Tag.
- Lo-Fi (8:30, 13:00, 18:00, 19:30) und Blockfunk (12:00, 14:30, 17:00, 19:30) behalten ihre schon genutzten Zeiten.
- Uncle Sencha neu in `data.json` (Folgen 002–042, Plätze aus Status Kanäle.md, nicht im Studio geprüft).
- Geprüft: Browser in Handybreite, keine Fehler. Offen: nicht am iPhone geprüft; `data.json` kennt nicht alle geplanten Videos, deren Felder wirken leer. Lo-Fi-Fahrt-Shorts ab 29.12. aus `Shorts Vorrat/Liste.md` nachgetragen.

## Stand 28.12.2026: Kanäle aufklappbar (v107)
- Je Kanal oben die 3 neuesten Videos, darunter „Ältere“ (rückwärts) und „Geplant“ (nach Datum vorwärts, das Späteste unten), beide eingeklappt. Jedes Video mit Datum, Aufrufe nur bei veröffentlichten. Warum: Julius war die lange Liste zu viel.
- Zwei Pfeile statt einem. Warum: So bleibt das am weitesten Geplante ganz unten und die alten Videos stören nicht dazwischen.
- Nach den Design-Regeln: Rahmen halbtransparent, Erklärung zur Monetarisierung eingeklappt.
- Geprüft: Browser in Handybreite, keine Fehler. Offen: nicht am iPhone geprüft.

## Stand 26.12.2026: Kontingent-Verlauf (v106)
- Die 24-Stunden-Linie kommt jetzt vom Mac (`jarvis_sync.py`, `verlauf.json`) statt vom Handy. Warum: Das Handy sammelte nur bei offener App, Punkte mit mehr als 1 Std. Abstand blieben unsichtbar, die Linie war fast leer. Die Prozentzahlen waren richtig.
- Verlauf einmalig aus `jarvis-sync.log` aufgefüllt. Offen: nicht am iPhone geprüft.

## Stand 25.12.2026, Kanal-Dashboard vollständig
- Geplantes und Veröffentlichtes aus YouTube Studio neu eingelesen (Lage, Warum, Promi, CTW, Lo-Fi, Blockfunk), Blockfunk und Wildner Visuals ergänzt, je Kanal „Geplant bis …“. Warum: Julius will sehen, wie weit vorgeplant ist.
- `kanaele_sync.py` vergleicht zuerst die Video-ID. Warum: viele Lo-Fi-Titel beginnen gleich, der Titelvergleich hätte sie verwechselt.
- Offen: Wildner Visuals liegt in einem anderen Google-Konto; Geplantes dort (25.12.–29.01., 19:00) stammt aus der Notiz vom 23.12., Titel fehlen.

## Stand 24.12.2026: Fragen an dich (v104)
- Auf „Heute“ oben ein Fach „Fragen an dich (N)“ mit Ja und Nein, nur für Pan, unsichtbar ohne offene Frage. Warum: Julius hat nur eine Zigarettenlänge und will Sitzungen mit einem Tipp antworten.
- Fragen stellt eine Sitzung mit `Jarvis-Cockpit/fragen.py stellen "Frage?" --von "Sitzungstitel" --warten` (im Hintergrund; endet mit der Antwort). Nachlesen: `fragen.py antworten`, zurücknehmen: `fragen.py zurueckziehen ID`.
- Keine Datenbank-Änderung: Fragen liegen in `jarvis_daten` (Schlüssel `fragen`, nur Pan liest), die Antwort geht als Auftrag `bots` mit `aktion: antwort`. Nie ins Repo.
- Offen: Mac-Dienst einmal neu starten (`launchctl kickstart -k gui/$(id -u)/de.julius.jarvis-sync`), vorher nimmt er Antworten nicht an. Keine Push-Meldung bei neuer Frage; offene App zeigt sie innerhalb einer Minute. Nicht geprüft: iPhone, Klick gegen die echte Datenbank.
- Geprüft: Chrome in Handybreite, Datenbank nachgebaut, echter Code von Skript und Dienst (Ja und Nein kommen an, ohne Admin unsichtbar).

## Stand 24.12.2026: Roblox-Seite (v103)
- Neu `roblox/` mit aktiv, Besuchen, Favoriten, Likes je Map; Kachel „Roblox“ und Knopf unter „Zahlen“. Warum: Julius will sehen, ob jemand seine Maps spielt.
- Zahlen holt `Jarvis-Cockpit/roblox_sync.py` bei „Alles aktualisieren“ (mit dem Kanal-Schritt). Nur öffentliche Zahlen. Warum: Jarvis liegt öffentlich im Netz, Einnahmen und Wiederkehrer gehören nicht hinein.
- Offen: `privat` der Festivalwiese in `roblox/data.json` nach dem Veröffentlichen entfernen; neue Maps dort eintragen. Nicht geprüft: iPhone, Lauf über den Mac-Dienst.

## Stand 24.12.2026: „Der Mac konnte nicht aktualisieren“ (Mac-Dienst)
- `Jarvis-Cockpit/jarvis_sync.py`: Läuft schon eine Aktualisierung, bleibt ein neuer Auftrag „offen“ und kommt danach dran. Warum: Die App stößt beim Öffnen selbst eine an; ein Druck auf den Knopf in dieser Zeit wurde abgelehnt.
- Geprüft: nachgebaute Aufträge (alte Fassung fällt durch), danach echter „Alles“-Lauf vom Handy, Exit 0.
- Offen: YouTube-Feed antwortete am 24.12. um 04:40 mit 503, deshalb blieben YouTube-Zahlen und Kanal-Dashboard alt. Mehrere Aufträge bei ausgeschaltetem Mac laufen jetzt nacheinander statt nur einer.

## Stand 24.12.2026: Vierte Fehlerrunde, nur Hub (v102)
- Zählung und Verlauf richten sich nach der Messzeit vom Mac. Warum: Seit der Mac nur auf Anfrage sendet, ist der Stand oft alt, und Gestriges zählte als heute.
- Sichtbarkeit der Apps: Schalter erst, wenn der echte Stand geladen ist; Umschalten während des Speicherns bleibt offen. Warum: Einstellungen für Lu und User konnten überschrieben werden oder verloren gehen.
- Foto-Challenge-Karte sendet nur neu Gezähltes. Warum: Ein Gerät mit altem Stand überschrieb den neueren der Gruppe.
- Kleineres: Suchtitel, ausgeblendete Wächter-Meldungen, Abmelden, Vorlesen, Tageswechsel, Fokus-Tag, Rückgängig, Meldung ohne Netz.
- Geprüft: im Browser am Mac mit nachgebautem Server, alte Fassung fällt durch, neue besteht. Nicht geprüft: iPhone, echte Datenbank.

## Stand 24.12.2026: Restliche Fehler (v101)
- Zahlen beide Geräte gleichzeitig auf dasselbe Sparziel ein (Finanzrechner) oder zählen „Lust überstanden“ (Rauchfrei), gelten jetzt beide. Warum: bisher blieb nur die Änderung eines Geräts. Folge: Tippen beide denselben Sparstand von Hand neu ein, zählt der Unterschied doppelt.
- Vorräte (Bug-Out-Bag) werden bewusst nicht addiert. Warum: Dort wird ein gezählter Bestand eingetragen, kein Zugang.
- Prompter-Kopie: Offline-Speicher nur noch aus der aktuellen Fassung.
- Geprüft: zwei nachgebaute Geräte mit nachgebautem Server. Nicht geprüft: iPhone, echte Datenbank.

## Stand 24.12.2026: Abgleich ohne Überschreiben (v98)
- „Heute“ gleicht jetzt auch To-Do, Habit, Rauchfrei und Vergissmeinnicht mit der Gruppe ab. Warum: Haken von „Heute“ verschwanden beim Öffnen der App.
- Alle zwölf Gruppen-Apps und Jarvis holen vor dem Speichern den Gruppenstand und führen zusammen (Block „Zusammenführen“ in `gruppe.js` und `heute-apps.js`, nur gemeinsam ändern). Warum: das zuletzt speichernde Gerät überschrieb die anderen.
- Arbeitsbuch: Sperre nach fünf falschen Codes bleibt bis zum richtigen Passwort. Warum: Neuladen hob sie auf.
- Offen: Schutz gilt erst, wenn alle Geräte die neue Fassung haben. Haken aus Jarvis ändern die „Heute“-Einträge im Cockpit der Partnerin erst, wenn die App selbst wieder speichert. Nicht am iPhone und nicht mit der echten Datenbank geprüft.

## Stand 22.12.2026 abends: Lebende Hintergründe in allen Unter-Apps (v95)
- Kopien neu geholt, jede App bringt ihr Motiv über `szene.js` mit. Jarvis selbst behält sein HUD. Warum: das HUD kam erst heute und passt.
- Nicht geprüft: iPhone.

## Stand 22.12.2026: Fehlerrunde Oberfläche (v94)
- Nach Abmeldung oder abgelaufener Sitzung bleiben keine Blätter über der Anmeldung liegen, und der Minuten-Takt löscht die Fehlermeldung dort nicht mehr. Warum: die Suche lag über dem Anmeldefeld.
- Neu laden auf „Einstellungen“ zeigte leere Listen; sie werden jetzt gefüllt.
- Eine Kachel nach unten ziehen lädt nicht mehr neu.
- „Zahlen“ zählt Kanal-Videos wie das Kanal-Dashboard (online nur bestätigt, geplant nur in der Zukunft). Warum: beide zeigten Verschiedenes.
- „Aktualisieren“ wartet bei kurzem Netzausfall weiter und lässt ohne Antwort keine endlos zählende Anzeige stehen.
- Offline-Speicher legt Dateien ohne „?…“ ab. Warum: die Kanal-Seite hätte ohne Netz den ältesten Stand gezeigt.
- QR-Codes für Kammer und Arbeitsbuch ergänzt (fehlten), Wochenstreifen bei Zeitumstellung richtig, Kanal-Seite kennt „hochgeladen“.
- Geprüft am Mac mit erfundenen Daten (Datenbank-Attrappe). Nicht geprüft: iPhone, echte Daten, Offline-Speicher im echten Betrieb.

## Stand 22.12.2026: Kanäle, „noch nicht bestätigt“
- Geplante Videos, deren Uhrzeit vorbei ist, erscheinen als orange umrandetes Kästchen bzw. „nicht bestätigt“ und zählen nicht mehr als „geplant“. Warum: nach der Uhrzeit sah gelb so aus, als wäre nichts veröffentlicht worden; den Status setzt erst der YouTube-Abgleich. Anzeige nur, data.json bleibt unverändert.
- Nicht geprüft: iPhone.

## Stand 22.12.2026: Daily Prompter (v93)
- Neue Kachel, nur für Julius. Warum: Voiceover für den Daily-Vlog direkt aus Jarvis aufnehmen.
- Nicht geprüft: iPhone (Aufnahme und Senden).

## Stand 22.12.2026: Live-Hintergrund (v91)
- Neue Datei `hintergrund.js`: eigenes HUD auf Canvas (Ringe, Kern, Suchstrahl, Umlaufbahnen, Sechsecke, Datenbalken, Teilchen), am Handy, am Rechner und auf der Anmeldeseite. Ersetzt die CSS-Ringe am Rechner. Warum: Julius wollte einen Live-Hintergrund wie bei seiner Google-Suche „coole hintergründe live jarvis“; nur der Stil, keine fremden Bilder.
- Karten und Kacheln leicht durchscheinend, 30 Bilder pro Sekunde, bei „Bewegung reduzieren“ Standbild. Warum: sichtbar, aber lesbar und akkuschonend.
- Geprüft am Mac: Anmeldeseite und Testseite (375 und 1280 px), keine Konsolenfehler. Nicht geprüft: iPhone, heller Look, angemeldete Ansicht, Akkuverbrauch.

## Stand 21.12.2026, Verbesserungsdurchgang in 4 Runden (Service Worker v85)
1. Übersicht: „Noch N offen“ als eigene Marke (vorher Umbruch mit „·“ am Zeilenanfang), „Seit deinem letzten Besuch“ zeigt drei Punkte plus „weitere“, Einstellungs-Karten mit Titel und Hinweis untereinander. Warum: ruhiger, weniger Scrollen.
2. Klüger: Die Lupe findet Apps und Webseiten und öffnet sie; Termine von heute zeigen „in 2 Std.“. Warum: weniger Tippen, Dringlichkeit auf einen Blick.
3. Schöner: Schalter statt Kästchen, Kacheln laufen ein, Buchstaben-Symbol statt kaputtem Bild, Senden-Pfeil, größere Tippflächen.
4. Feinschliff: 320 px ohne Überlauf, Buchstaben-Symbole im hellen Look lesbar, Neuigkeiten erneuert.
- Geprüft: Funktionstest mit erfundenen Daten 22/22, Bilder dunkel, hell, 320 px (headless Chrome). Nicht geprüft: iPhone, echte Daten.
- Bewusst offen: Dashboard nicht nach Themen gruppiert, weil die Reihenfolge Julius selbst zieht.

## Stand 22.12.2026: Rechner-Ansicht und nur Pan (v88)
- Ab 1000 px Breite: Reiter links, Heute zweispaltig, Termine/Zahlen/Projekte in Spalten, Ringe und Raster im Hintergrund. Warum: am Rechner sah es wie eine Tablet-App aus. Handy-Ansicht bleibt unverändert.
- Anmelden kann sich nur noch Pan (Prüfung `ist_pan`), „Konto erstellen“ ist entfernt, andere gemerkte Sitzungen werden abgemeldet. Warum: Jarvis ist Julius' eigenes Cockpit.
- „Zahlen“ zeigt jetzt auch die anderen Kanäle aus `kanaele/data.json` (Abos, Aufrufe, online, geplant, Stunden). Warum: am Rechner in Ruhe alles groß ansehen; das Kanal-Dashboard bleibt für unterwegs.
- Bewusst nicht geändert: Registrierung in der Datenbank, weil das User-Cockpit sie braucht. Die Sperre sitzt in der App, die Daten schützt weiter die Datenbank.

## Stand 22.12.2026: Apps sortieren (v87)
- Im Dashboard neben dem Raster-Knopf: Manuell, Meist genutzt, A–Z, Z–A. Warum: bei vielen Apps will Julius nicht alles von Hand ordnen. Eigene Reihenfolge bleibt gespeichert, erst Ziehen in einer anderen Sortierung übernimmt diese als neue eigene. Wahl und Nutzungszähler gelten je Gerät. Offen: auf dem iPhone noch nicht geprüft.

## Stand 21.12.2026, Kanal-Dashboard beim Alles-Aktualisieren
- „Alles aktualisieren“ (Mac-Lauf) holt jetzt auch das Kanal-Dashboard: Schritt `kanaele_sync.py` (Jarvis-Cockpit) liest den öffentlichen YouTube-Feed je Kanal, trägt neue Videos und den Status „oeffentlich“ ein, committet und pusht nur `kanaele/data.json`. Schritt steht in der Fortschrittsliste. „Nur Bots“ und „YouTube“ berühren es nicht. Warum: Julius will mit einem Knopf alles aktuell haben.
- Bewusst nicht geändert: Aufrufe, Abos und Wiedergabestunden. Der Feed zeigt niedrigere Aufrufe als das Studio (Test: 13 statt 29), deshalb bleiben die Studio-Zahlen stehen. Abos und Stunden kommen nur mit Anmeldung (`youtube.json` hat noch kein refresh_token).
- Offen: Julius' einmalige YouTube-Anmeldung (Link im Cockpit), dann können Aufrufe, Abos und Stunden automatisch kommen. Mehrere Kanäle über ein Konto sind noch nicht geprüft. Anmeldung wartet auf Julius.
- Geprüft: Testlauf ohne Push (keine Duplikate nach Umlaut-Fix), Syntax, Sync-Dienst neu gestartet (läuft). Nicht geprüft: echter Push vom Mac-Dienst (passiert beim nächsten Alles-Aktualisieren), Pages nach dem Push.

## Stand 21.12.2026, Kanäle: Sichtprobe
- Kanal-Seite (`kanaele/`) kennt jetzt den Status `sichtprobe`: blaue Kapsel „Sichtprobe ›“ vor dem Titel, Tippen öffnet das Video auf YouTube (Feld `link`; ohne Link steht „Link folgt“), darunter der Grund (`grund`). Eigene Kachel „Sichtprobe“ oben, Sichtproben stehen im Kanal ganz oben. Warum: Bei gravierenden Änderungen soll Julius das Video selbst ansehen, nicht nur Zahlen. Geprüft am Mac (390 px) mit der Test-Folge; nicht geprüft: iPhone, echter YouTube-Link (noch keiner hochgeladen).

# Status: Jarvis

## Stand 31.12.2026: Komplette Aktualisierung mit Bericht (v134)
- Nach „Kostenlos aktualisieren“ erscheint ein Bericht: Schritte, Prüfungen der Kanal-Zahlen, letzte Meldung von Mac mini und MacBook. Warum: Julius will wissen, ob wirklich alles neu ist.
- Ohne Handy und ohne Dienst: `Jarvis-Cockpit/Alles aktualisieren.command` (oder `jarvis_sync.py --komplett`), kostet kein Claude-Kontingent.
- Offen: Der Dienst `de.julius.jarvis-sync` ist seit 30.12., 23:00 Uhr auf dem MacBook absichtlich aus (Umzug auf den Mac mini). Bis er auf einem Mac läuft, tut der Knopf am Handy nichts.
- Geprüft: ein echter Komplettlauf am MacBook. Nicht geprüft: Bericht am iPhone.


## Stand 19.12.2026, Optik Runde 3 von 3: Feinschliff (Service Worker v80)
- Chat: leerer Zustand mit drei Ringen, Überschrift und drei Vorschlags-Chips („Was ist heute offen?“ …), die den Text ins Feld setzen (nichts wird automatisch gesendet). Warum: ein leerer grauer Satz sah kaputt aus.
- Offene Fächer auf Heute bekommen links einen Streifen in der Farbe ihres Symbols; Trennlinien in der Sitzungsliste sind gerade statt abgerundet. Aktiver Reiter unten mit feinem Schein, Beschriftung kräftiger. Kopfzeile: kleiner Punkt vor „Stand“ (grün frisch, gelb wenn der Mac nicht sendet). Warum: man sieht den Zustand, ohne zu lesen.
- Neuigkeiten-Blatt hat einen Eintrag „Neuer Look“ (Kennung 2026-12-19-optik-3, erscheint einmal).
- Hinweis: Lokal meldet die Konsole 404 für die Symbole von „Lougenuss“ und „Wildner Visuals“; auf GitHub Pages liegen die Repos auf derselben Domain, dort laden sie. Kein Fehler.
- Geprüft am Mac (390 px, dunkel und hell) mit erfundenen Daten. Nicht geprüft: iPhone, echte Daten, Einstellungen und Kontoverwaltung nicht neu angefasst.

## Stand 19.12.2026, Optik Runde 2 von 3: Dashboard, Termine, Projekte (Service Worker v79)
- Dashboard: „Nächster Termin“ ist eine schlanke Zeile mit leuchtendem Punkt statt eines großen Kastens, das Suchfeld hat eine Lupe, die Abschnittsüberschrift („DEINE APPS“) ist klein und ruhig. Warum: der Kasten war so hoch wie eine App-Kachel und zog den Blick vom Wichtigen weg.
- Termine: innerhalb eines Tages jetzt nach Uhrzeit sortiert (vorher stand „Zahnarzt 14:30“ vor „Dienstbesprechung 09:00“). Kapsel „heute“ kräftiger.
- Projekte, Letzter Lauf: Fortschrittsbalken „1 von 3 fertig“, Status als farbige Kapsel mit richtigen Umlauten („läuft“ statt „laeuft“). Warum: der Stand war nur an einem kleinen grauen Wort zu lesen.
- Geprüft am Mac (390 px) mit erfundenen Daten. Nicht geprüft: iPhone, heller Look.

## Stand 19.12.2026, Optik Runde 1 von 3: Heute (Service Worker v78)
- Begrüßung zweizeilig: kleines „GUTEN MORGEN“, darunter das Datum groß. Warum: vorher hing ein „·“ am Zeilenende und das Datum brach mitten ab.
- Drei Aktionen („Idee einsprechen“, „Ich habe Zeit“, „Fokus 25 Min“) sind gleich große Kacheln mit Symbol über dem Text, statt zwei Knöpfe plus einer breiten Zeile. Warum: ruhiger, ein Blick, alle drei gleich wichtig.
- Leere „Deine Apps direkt hier“-Karte linksbündig und niedriger. Claude-Kontingent: Zeile zeigt nur die Werte, „knapp“ steht als rote Kapsel rechts. Warum: „Leer Sonntag um 20:33 · 5 Std. …“ wurde abgeschnitten; die Prognose steht aufgeklappt weiter im Fach.
- Geprüft am Mac (390 px) mit erfundenen Daten. Nicht geprüft: iPhone, heller Look.

## Stand 19.12.2026, Runde 6b (Service Worker v77)
- „Alle an“ in der Kontoverwaltung schickt jetzt einen gemeinsamen Hinweis („Neue Apps freigeschaltet: …“) statt einen pro App. Dafür neue Datenbankfunktion `konto_freischalten_viele` (Projekt Privat, nur Julius darf sie aufrufen, die alte Funktion bleibt). Warum: 19 Hinweise auf einmal wären Spam. Nicht geprüft: echter Aufruf (würde echte Hinweise auslösen).

## Stand 19.12.2026, Runde 6 (Service Worker v76)
- Kontoverwaltung: ein Reiter pro User-Konto (scrollt waagerecht), darunter Zähler, E-Mail, Schalter je App und „Alle an / Alle aus“. Warum: jedes User-Cockpit wird einzeln freigeschaltet, die lange Akkordeon-Liste war zu unruhig.
- „Alle an“ fragt vorher nach, weil pro App ein Hinweis an die Person geht (Datenbankfunktion konto_freischalten sendet pro Aufruf einen). Offen: ein Sammel-Hinweis wäre besser, braucht eine neue Datenbankfunktion.
- Geprüft am Mac mit erfundenen Konten: Reiter wechseln, Zähler, Alle an. Nicht geprüft: echtes Freischalten (Hinweis geht an echte Personen), iPhone.

## Stand 19.12.2026, Runde 5 (Service Worker v75)
- Einstellungen: jede Karte ist ein Einklapp-Fach mit einer Zeile Hinweis; Details erst beim Antippen. Warum: Julius will viele Details haben, aber erst wenn er sie braucht.
- Sichtbarkeit der Apps: drei Reiter (Jarvis, Lu, User) mit Zähler „14 von 19“, ein Schalter pro App, „Alle an / Alle aus“ je Reiter. Vorher drei Schalter pro App untereinander (57 Zeilen). Warum: ein Tipp statt 19 für „alle bei Lu freischalten“. Speichern bleibt gesammelt.
- Offen: Kontoverwaltung (Freischaltung je Konto) ist noch die lange Liste; Vorschlag: gleiche Reiter-Logik, wartet auf Julius.

## Stand 19.12.2026, Runde 4 (Service Worker v74)
- Fertige Fokus-Runden zählen in „Meine Woche“ und im Wochenrückblick mit. Warum: der Timer soll etwas hinterlassen. Offen: Hintergrund-Benachrichtigung bewusst nicht gebaut (iOS erlaubt sie in der Web-App nur mit Push-Server).
- Entscheidung: Verlauf bleibt lokal; Jarvis zeigt die leere Heute-Karte auf alten iOS-Versionen weiter, weil die Karte dort nur leer, nicht kaputt ist.

## Stand 19.12.2026, Runde 3 (Service Worker v73)
- Idee, Fokus-Timer: Knopf in „Jetzt zählt“ startet 25 Minuten. Restzeit im Knopf und im Tab-Titel, überlebt Neuladen, am Ende Vibration und Hinweis. Warum: Julius arbeitet in Blöcken, ein eigener Timer spart die Uhr-App. Offen: kein Ton und keine Push-Meldung, wenn Jarvis im Hintergrund ist.
- Geprüft: Syntax und Vorschau am Mac. Nicht geprüft: iPhone.

## Stand 19.12.2026, Runde 2 (Service Worker v72)
- Idee 1, Meine Woche: neues Fach mit sieben Balken (abgehakte Sitzungen pro Tag) und Serie. Zählt lokal ab dem ersten Öffnen. Warum: Julius sieht, was er geschafft hat, nicht nur was offen ist. Offen: Verlauf nur auf diesem Gerät, davor leer.
- Idee 2, Wochenrückblick teilen: Text mit Sitzungen, YouTube-Aufrufe (letzte 7 Videos, nicht 7 Tage), Ideen, Wochenlimit, Termine.
- Look: Schein oben wechselt je nach Tageszeit (nur dunkler Look).
- Geprüft: nur Syntax (node --check) und Vorschau am Mac. Nicht geprüft: iPhone, echte Daten.

## Stand 19.12.2026, Runde 1 (Service Worker v71)
- Übersichtlicher: Kopfzeile ohne Zeilenumbruch („Stand 02:31 · vor 2 Min.“). Im Dashboard verschwindet die leere „Heute“-Karte samt „Die gemeinsame Tabelle ist noch nicht eingerichtet“. Warum: Die Meldung stand dauerhaft da, weil `supabase-super-app.sql` nie lief, und war reiner Lärm.
- Idee 1, Zuletzt genutzt: vier letzte Apps als Chips oben im Dashboard (zählt auf diesem Gerät beim Tippen). Dazu ein Raster-Knopf für kompakte Kacheln (vier pro Zeile statt drei). Warum: 19 Apps heißt sieben Zeilen Scrollen.
- Idee 2, Kontingent-Verlauf: Linie der letzten 24 Stunden unter den Limit-Balken. Messpunkt alle 15 Minuten, 7 Tage, nur auf diesem Gerät, nur solange Jarvis offen ist. Warum: Julius will sehen, wie schnell das Limit sinkt, nicht nur den Stand. Offen: Lücken, wenn Jarvis zu ist; wird erst mit der Zeit aussagekräftig.
- Idee 3, Befehle in der Suche: bei leerem Suchfeld Schnellbefehle (Idee einsprechen, Ich habe Zeit, Sitzungen durchlesen, Aktualisieren, Chat).
- Grafik: Termine hat oben „Diese Woche“, sieben Tage mit Punkten, Antippen zeigt den Tag.
- Geprüft am Mac mit erfundenen Daten (Mock der Datenbank, 390 px): Heute, Dashboard kompakt, Zuletzt genutzt, Kontingent-Verlauf, Termine mit Wochenstreifen, Suche mit Befehlen. Nicht geprüft: iPhone, echte Daten, `:has()` auf älteren iOS-Versionen (Karte bleibt dort sichtbar, nur leer).

## Stand 19.12.2026: Dashboard übersichtlicher (Service Worker v66)
- Unten im Dashboard: „+ Neue Gruppe“ und „Einstellungen“ nebeneinander, „Kontoverwaltung“ volle Breite darunter (vorher drei gestapelte Knöpfe).
- Zähler bei „Deine Apps“ nur noch „N Apps“. Der Zusatz „lange drücken zum Verschieben“ ist weg. Warum: Der Satz wiederholte sich und machte die Zeile unruhig.
- Geprüft: Layout mit erfundenen Kacheln auf einer Testseite mit echter `style.css` (Breite 375 px ähnlich). Nicht geprüft: echte Anmeldung und echte Kacheln, iPhone.
- Fehleranalyse 19.12.2026: `grp_speichern` und fünf weitere `grp_`-Funktionen existieren in der Datenbank (Projekt „Privat“), ihr SQL liegt aber nicht im Repo. Erledigt: SQL gesichert als supabase-gruppen-funktionen.sql (c79dc48). Doppelte Regeln in `style.css` (`.kachel`, `.karte` mehrfach) bewusst nicht angefasst, weil die Reihenfolge das Aussehen bestimmt.

## Stand 18.12.2026: „Meine Apps“ auf Heute (Service Worker v55)
- Neue Datei `heute-apps.js`: Karten aus den Apps direkt auf „Heute“, ganz unten „Heute anpassen“ (Apps, Teile/Listen, Reihenfolge; über das Konto auf allen Geräten gleich). Warum: Julius will dort abhaken und eintragen, ohne die App zu öffnen, und selbst bestimmen, was vorne liegt.
- Abhaken/Eintragen: To-Do (Heute, Woche, Monat, Paar), Habits, Einkaufsliste, Haus-Aufgaben, Packlisten, Anouk-Fotos, Rauchfrei. Lager, Finanzrechner, Unterstützung, Lougenuss, Bug-Out-Bag, Tagebuch, Für dich, Bucket-Shot, Level-IRL nur zum Ansehen; Wochenbild nur Link.
- Warum so: Die Kopien teilen sich den Gerätespeicher mit Jarvis, Cloud-Apps gleichen wie in ihrer `cloud.js` ab. Folge: Ändert eine App ihr Datenformat, muss `heute-apps.js` mitziehen.
- Überblick-Zeilen mit farbigen Symbolen, größerer Gruß.
- Offen: nicht am iPhone und nicht mit echten Daten/echter Datenbank getestet. Eine einzeln zum Home-Bildschirm hinzugefügte App hat auf dem iPhone eigenen Speicher und bekommt die Haken von To-Do, Habits, Packlisten, Rauchfrei nicht (diese sichern nur lokal).

## Stand 18.12.2026: „Heute“ kompakt (Service Worker v53)
- Jeder Bereich ist eine Zeile mit Kurzstand zum Aufklappen, der Zustand bleibt gemerkt. Sitzungen zeigen erst 5, dann alle. Warum: Julius fand die Seite zu voll und unübersichtlich.
- Kasten „Sitzungen warten“ entfernt, die Zahl steht an der Zeile „Sitzungen“. Warum: stand doppelt da.
- Kopfzeile trägt den oberen Abstand selbst, installiert auf dem iPhone mindestens 52 px. Warum: Lupe, Hilfe und Aktualisieren lagen unter Uhr und Dynamic Island. Ursache am iPhone nicht nachgemessen.
- Drei Sichtprüfungen (zugeklappt, aufgeklappt, hell und 320 px) mit erfundenen Daten. Offen: am iPhone prüfen, ob der Kopf jetzt frei liegt.

## Stand 18.12.2026: 10 weitere Optimierungsrunden mit Recherche (Service Worker v35)
1. Neuer Tag rechnet Termine und Gruß neu (vorher blieb „heute“ von gestern stehen).
2. Zahl am App-Symbol (iOS ab 16.4, installiert, Mitteilungen erlaubt).
3. Herunterziehen lädt neu (installierte Apps können das sonst nicht).
4. Stand zeigt „vor N Min.“.
5. Jeder Reiter merkt sich die Scrollstelle, zweiter Tipp springt nach oben.
6. Termine nach Heute, Nächste 7 Tage, Später.
7. Briefing und Sitzungen teilen.
8. Bildschirm bleibt beim Lesen und Vorlesen an (iOS ab 18.4).
9. Content-Security-Policy: nur eigene Skripte, Verbindungen nur zu Supabase. Warum: Die Anmeldung liegt im Gerätespeicher.
10. Chat-Nachrichten lang drücken kopiert; Hilfe und Neuigkeiten erneuert.
- Geprüft am Mac mit erfundenen Daten: Runden 3, 5, 6, 7 (Teilen-Aufruf nachgestellt), 9 (keine Verstöße), helle Ansicht. Nicht geprüft: Runden 2 und 8 (braucht iPhone), alles am iPhone und mit echten Daten.

## Stand 18.12.2026: 7 Optimierungsrunden (Service Worker v25)
1. Chat: nicht gesendete oder angefangene Nachricht bleibt erhalten. Warum: Bei einem Fehler war der Text weg.
2. Häkchen auf der Festplatten-Karte und aufgeklappte Hinweise überleben das Nachladen. Warum: Der Abgleich alle 60 s zeichnet neu.
3. Zahl am Termine-Reiter (heute plus überfällig), Überfällig steht oben und ist leer ausgeblendet. Warum: ohne Öffnen sichtbar.
4. Bei offenem Blatt scrollt der Hintergrund nicht, der Fokus kehrt zurück.
5. Ohne Netz sofort ein Hinweis.
6. Bis 360 px Breite passt alles ins Bild. Warum: bei 320 px ragte „Ich habe Zeit“ 28 px heraus.
7. Kachel-Symbole liegen im Offline-Speicher.
- Geprüft am Mac im Browser mit erfundenen Daten: Runden 1, 2, 3, 4, 5, 6 und 7. Nicht geprüft: iPhone, echte Daten.

## Stand 18.12.2026: 5 Verbesserungsrunden (Service Worker v16)
1. Jarvis öffnet mit „Heute“, Start heißt „Dashboard“ und zeigt „Heute“ über den Kacheln. Warum: Julius will zuerst heute sehen, dann das Dashboard. Gruß mit Datum oben.
2. Dashboard-Kacheln mit App-Farbe und Leuchten. Warum: schneller wiedererkennen.
3. Diagramm mit Raster, stärkstes Video hervorgehoben, Rendite grün/rot.
4. Bei schwachem Netz nach 2,5 s der gespeicherte Stand. Vorverbindung zur Datenbank.
5. Aktiver Reiter als Fläche, Akzentstrich vor Überschriften, sichtbarer Tastaturfokus.
- Offen: nicht auf dem iPhone und nicht mit echten Daten getestet (ohne Anmeldung, Ansichten im Browser von Hand eingeblendet).

## Stand 17.12.2026: Super-App Phase 1 (Service Worker v11)
Gebaut: Start-Reiter mit 7 Kacheln, „‹ Jarvis“ in jeder App, Apps wählen, Gruppen mit Code, Heute-Karte, Anmeldung per E-Mail oder „Pan“, Konto mit Einladungscode, `supabase-super-app.sql`.

### Prüfung (17.12.2026, Browser 375×812, gegen eine nachgebaute Datenbank auf localhost)
| Geprüft | Ergebnis (gesehen) |
|---|---|
| Anmeldung „Pan“ | Start mit 7 Kacheln (je 102 px hoch), Mac-Reiter da, keine Konsolenfehler |
| Heute-Karte | „Testeintrag Zahnarzt · To-Do“ mit Knopf „Übergeben“ (Platzhalter) |
| Apps wählen | Haus und Bug-Out-Bag aus: gespeichert als `["haus","bugoutbag"]`; Finanzrechner und Tagebuch fest aus |
| Gruppe anlegen | „Haushalt Test“ mit Code; neues Konto sieht keinen Anlegen-Knopf und keinen Code |
| Konto mit Code | falscher Code: „Der Einladungscode stimmt nicht.“; richtiger (klein, ohne Striche): Konto angelegt, Gruppe automatisch beigetreten |
| Beitreten | falsch: „Der Code stimmt nicht.“; richtig: „Du bist jetzt in „Haushalt Test“.“ |
| Neues Konto | keine Mac-Reiter, keine Suche, eigene Auswahl (7 Kacheln) |
| Apps öffnen | alle 7 laden mit „‹ Jarvis“; Rückweg von To-Do führt zum Start, Anmeldung bleibt |
| Offline-Speicher | Kopien heißen `hub-…`, getrennt von den Originalen |
| Ohne ausgeführte SQL-Datei | Pan kommt rein, Kacheln und Mac-Reiter laufen, Hinweis „noch nicht eingerichtet“ |

**Nicht geprüft:** die SQL-Datei selbst (keine Postgres-Datenbank hier, die Zugriffsregeln wurden nie ausgeführt), echte Supabase-Anmeldung, echtes iPhone, Anmelden innerhalb der Apps.

### Julius muss
1. `supabase-super-app.sql` im Supabase-SQL-Editor (Projekt „Privat“) ausführen.
2. Danach die 3 Schritte oben in der Datei: Prüfliste leer → Hook `sa_vor_registrierung` → erst dann Registrierung einschalten.

### Offen
- **iPhone:** eine vom Home-Bildschirm installierte App hat eigenen Speicher. To-Do, Habit-Tracker, Vergissmeinnicht und Bug-Out-Bag wirken im Hub deshalb leer. Einmal in der alten App „Sichern“, im Hub „Laden“ (wo die App das anbietet).
- Apps auf demselben Gerät teilen ihre Daten unabhängig vom Jarvis-Konto; jede App behält ihre eigene Anmeldung.
- Keine App schreibt schon in `eintraege`, die Heute-Karte bleibt bis Phase 2 leer. Übergabe nur Platzhalter.
- Gruppen teilen noch keine App-Daten, nur künftige Einträge.
- **Push in den Kopien (17.12.2026):** To-Do, Habit-Tracker, Vergissmeinnicht, Haus-Cockpit, Bug-Out-Bag. Jede Kopie nutzt ihren eigenen Service Worker (sonst würde Jarvis' Anmeldung ersetzt), Tipp auf die Nachricht öffnet die Kopie. Geprüft in allen 5 mit nachgestellter Anmeldung; **kein echter Push, nicht auf dem iPhone getestet**. Wer Einzel-App und Jarvis angemeldet hat, bekommt Nachrichten doppelt.
- `jarvis_*`-Regeln bleiben bei `pan@haushalt.local` (bewusst: Regeln liegen nicht vollständig im Repo, Ersetzen könnte sie aufweichen).
- Finanzrechner und weitere Apps (Lager, Rauchfrei, Bucket-Shot, Level-IRL u. a.) sind nicht im Hub.
- **Gleichstand (Julius, 17.12.2026):** nach jeder App-Änderung `python3 tools/apps-holen.py`, committen, pushen; Kontrolle mit `python3 tools/apps-holen.py --pruefen`. Warum: Einzel-App (für andere) und Jarvis-Kopie (für Julius) sollen denselben Stand haben.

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
