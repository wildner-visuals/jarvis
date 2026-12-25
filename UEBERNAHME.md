# Übernahme: Verbesserungslauf vom 25.12.2026

**Stand: Nichts ist live.** Alles liegt auf dem Branch `claude/verbesserungen`. Auf den Hauptzweig kommt nur, was Julius mit Nummer freigibt.

## Was und warum
- Verbesserungsläufe über Jarvis und alle Apps in `apps/`: erst Fehler, dann Optik, dann Bedienung. Danach eine zweite Runde als Gegenprüfung.
- Warum: Julius wollte Fehler und Darstellungsprobleme im Handyformat beseitigt haben.
- Getestet in Chromium bei 390x844, hell und dunkel, mit erfundenen Daten und nachgebautem Server. Keine echte Datenbank, keine neuen Konten.
- Nicht getestet: echtes iPhone und Safari, Kamera, Mikrofon, Push, echtes Teilen, echter Cloud-Abgleich.

## So wird übernommen
1. **Den Branch nie als Ganzes mergen.** Er enthält alle Änderungen, in `jarvis/apps/` auch gebündelt.
2. Je freigegebener Nummer die genannten Commits im Original-Repo auf `main` cherry-picken (Reihenfolge wie genannt).
3. In jeder geänderten App die Cache-Version in `sw.js` erhöhen und das Neuigkeiten-Fenster anpassen.
4. In `jarvis` die Jarvis-Nummern cherry-picken, dann `python3 tools/apps-holen.py`, prüfen mit `--pruefen`, beide Repos pushen.
5. Danach hier in der Spalte „Live“ eintragen.

## Sichtbare Änderungen
| Nr. | App (Repo) | Änderung | Commits | Hinweis | Live |
|---|---|---|---|---|---|
| 1 | Jarvis (`jarvis`) | Hilfe und Neuigkeiten öffneten ganz unten, jetzt beginnen sie beim Titel und „Verstanden“ bleibt sichtbar. | `5024358` |  | nein |
| 2 | Jarvis (`jarvis`) | Bei Meldungen der Stufe „fehler“ war der rote Punkt ein langer Strich, jetzt ist er rund. | `aabbf0f` |  | nein |
| 3 | Jarvis (`jarvis`) | Bei langer Adresse brach „Teilen“ in zwei Zeilen um, jetzt steht es in einer. | `e8b2b2b` |  | nein |
| 4 | Jarvis (`jarvis`) | „Std. 28 T.“ brach um und der Wert hing tiefer, jetzt stehen alle Werte auf einer Höhe. | `bf19beb 50f8870 9701b8d` |  | nein |
| 5 | Jarvis (`jarvis`) | Bei langem Gruppennamen war „Löschen“ aus dem Bild geschoben, jetzt rutschen die Knöpfe in die nächste Zeile. | `7ab03dc` |  | nein |
| 6 | Jarvis (`jarvis`) | „Alle an“ brach in drei Zeilen um und lange Namen waren hart abgeschnitten, jetzt passt beides. | `c6586fb` |  | nein |
| 7 | Jarvis (`jarvis`) | Im Detail einer Sitzung stand „Erledigt“ nur links, jetzt geht der Knopf über die ganze Breite. | `ef3eb25` |  | nein |
| 8 | Jarvis (`jarvis`) | Termine ohne Uhrzeit standen im Wochenstreifen ganz oben, jetzt wie überall am Ende. | `f8cc60d` |  | nein |
| 9 | Jarvis (`jarvis`) | Oben stand abgeschnitten „Noch keine Daten vom…“, jetzt „Noch keine Mac-Daten“. | `2bb0823` |  | nein |
| 10 | Jarvis (`jarvis`) | Bei einer Suche ohne Treffer blieb das Dashboard stumm leer, jetzt steht dort ein Satz. | `f0b3aa1` |  | nein |
| 11 | Jarvis (`jarvis`) | Nach „Anmelden“ passierte sichtbar nichts, jetzt ist der Knopf gesperrt und zeigt „Anmelden …“. | `5b15c13` |  | nein |
| 12 | Jarvis (`jarvis`) | Die Kanal-Seite hatte keinen Weg zurück, jetzt steht oben „‹ Jarvis“. | `5432856` |  | nein |
| 13 | Jarvis (`jarvis`) | Die LDS-Anmeldung hatte keinen Weg zurück, jetzt steht oben „‹ Jarvis“. | `e10df94` | dazu in lds-websites: f6993b7 | nein |
| 14 | Finanzrechner (`finanzrechner`) | Hinweise wie "gültigen Betrag eingeben" lagen unsichtbar hinter dem Fenster; jetzt stehen sie oben darüber. | `4d59a88` |  | nein |
| 15 | Finanzrechner (`finanzrechner`) | Mit Buchungen, aber ohne Plan stand dort "noch keine Einträge"; jetzt sieht man die Zahlen. | `21db956` |  | nein |
| 16 | Finanzrechner (`finanzrechner`) | Lange Links und Wörter liefen aus der Karte; jetzt brechen sie um. | `01ba5fe` |  | nein |
| 17 | Finanzrechner (`finanzrechner`) | Dort stand „2027-01 bis offen“; jetzt steht „ab Jan. 2027“. | `55ac2c2` |  | nein |
| 18 | Lager (`lager`) | Lange Namen schoben die Knöpfe aus dem Bild; jetzt passt alles. | `bb5837e` |  | nein |
| 19 | Lager (`lager`) | Sehr lange Wörter waren abgeschnitten; jetzt werden sie getrennt (auch andere lange Namen). | `6bda675` |  | nein |
| 20 | Haus-Cockpit (`haus-cockpit`) | Beim Blättern blieb die Liste beim alten Tag; jetzt zeigt sie einen Tag aus dem sichtbaren Monat. | `dcbfaf2` |  | nein |
| 21 | Haus-Cockpit (`haus-cockpit`) | Dort stand "1 Tage über"; jetzt "1 Tag über". | `c0c1870` |  | nein |
| 22 | Haus-Cockpit (`haus-cockpit`) | Auf sehr schmalen Handys ragte der Sonntag aus dem Kalender; jetzt passen alle sieben Tage hinein. | `5c4dbd9` |  | nein |
| 23 | Bug-Out-Bag (`bug-out-bag`) | Lange Namen liefen unter die Menge; jetzt brechen sie um. | `f3f6755` |  | nein |
| 24 | Bug-Out-Bag (`bug-out-bag`) | Bei langen Namen stand "2 / 2" untereinander; jetzt in einer Zeile. | `525769e` |  | nein |
| 25 | Bug-Out-Bag (`bug-out-bag`) | Die Knöpfe Support und Account lagen über dem Neuigkeiten-Fenster; jetzt liegen sie dahinter (kleiner Unterschied: sie sind jetzt abgedunkelt). | `efa44f4` |  | nein |
| 26 | To-Do (`to-do-app`) | Beim Anlegen oder Beitreten waren Fehlermeldungen unsichtbar, jetzt stehen sie unter den Karten. | `7eeaff4` |  | nein |
| 27 | To-Do (`to-do-app`) | Der Hinweistext im Eingabefeld war abgeschnitten, jetzt passt er ganz hinein. | `a760237 f63c238` |  | nein |
| 28 | To-Do (`to-do-app`) | Tage mit vielen erledigten Zielen hatten gleich hohe Balken, jetzt sieht man den Unterschied. | `8b29409` |  | nein |
| 29 | Habit-Tracker (`habit-tracker`) | Die Balken bei den Wochentagen waren unsichtbar, jetzt sind sie farbig zu sehen. | `aa3689b` |  | nein |
| 30 | Habit-Tracker (`habit-tracker`) | Beim Bearbeiten fehlte das eigene Symbol der Routine in der Auswahl, jetzt steht es vorne und ist markiert. | `1de99c6` |  | nein |
| 31 | Rauchfrei (`rauchfrei`) | Hohe Balken waren alle gleich hoch, jetzt sind sie richtig abgestuft. | `37ad11b` |  | nein |
| 32 | Rauchfrei (`rauchfrei`) | Lange Wörter liefen aus der Karte, jetzt brechen sie um. | `f19e883` |  | nein |
| 33 | Vergissmeinnicht (`vergissmeinnicht`) | Name und Gruppe standen eng nebeneinander und waren abgeschnitten, jetzt steht die Gruppe in einer eigenen Zeile. | `3278f0b` |  | nein |
| 34 | Tagebuch (`tagebuch`) | Lange Links wurden am Rand abgeschnitten, jetzt brechen sie um. | `1f8aa6a` |  | nein |
| 35 | Anouk (`anouk-app`) | Vorher liefen die Nährwerte als Textwust untereinander, jetzt gibt es Kacheln und Balken. | `5904d82` |  | nein |
| 36 | Anouk (`anouk-app`) | Vorher stand „1.6 mg“ und „kcal 864 kcal“, jetzt „1,6 mg“ und „Energie 864 kcal“. | `b46a34f` |  | nein |
| 37 | Anouk (`anouk-app`) | Ein langes Thema schob sich unter „Mehr“ über den Rand, jetzt bricht es in der Karte um. | `e2581b1` |  | nein |
| 38 | Anouk (`anouk-app`) | Im Rückblick stand „19.12. 2026“, jetzt „19.12.2026“. | `715057c` |  | nein |
| 39 | Anouk (`anouk-app`) | Ohne Geburtstag stand dort, alle Monatsvideos seien abgehakt, jetzt steht da, dass erst der Geburtstag fehlt. | `ee5b61b` |  | nein |
| 40 | Anouk (`anouk-app`) | Vorher stand „1 Jahr, 8“ über „Monate“, jetzt „1 Jahr,“ über „8 Monate“. | `a2bf442` |  | nein |
| 41 | Mein Baby (`mein-baby`) | Vorher liefen die Nährwerte als Textwust untereinander, jetzt gibt es Kacheln und Balken. | `287d06e` |  | nein |
| 42 | Mein Baby (`mein-baby`) | Vorher stand „1.6 mg“ und „kcal 864 kcal“, jetzt „1,6 mg“ und „Energie 864 kcal“. | `93f4b95` |  | nein |
| 43 | Mein Baby (`mein-baby`) | Ein langes Thema schob sich unter „Mehr“ über den Rand, jetzt bricht es in der Karte um. | `9a09e76` |  | nein |
| 44 | Mein Baby (`mein-baby`) | Im Rückblick stand „19.12. 2026“, jetzt „19.12.2026“. | `5a08871` |  | nein |
| 45 | Mein Baby (`mein-baby`) | Ohne Geburtstag stand dort, alle Monatsvideos seien abgehakt, jetzt steht da, dass erst der Geburtstag fehlt. | `1e3658b` |  | nein |
| 46 | Mein Baby (`mein-baby`) | Vorher stand „1 Jahr, 8“ über „Monate“, jetzt „1 Jahr,“ über „8 Monate“. | `cad847f` |  | nein |
| 47 | Kochbuch (`kochbuch-app`) | Die Wörter standen Buchstabe für Buchstabe untereinander, jetzt ist die Liste lesbar. | `41a3377 d0c3cd7` |  | nein |
| 48 | Kochbuch (`kochbuch-app`) | Der graue Hinweis im Feld war abgeschnitten, jetzt passt er ganz hinein. | `88def16` |  | nein |
| 49 | Kochbuch (`kochbuch-app`) | „Menge“ und „gesamt“ waren auf dem hellen Zettel kaum zu sehen, jetzt sind sie dunkel und lesbar. | `2994a14` | braucht 47 | nein |
| 50 | Kochbuch (`kochbuch-app`) | Lange Gerätenamen schoben die Seite seitlich aus dem Bild, jetzt brechen sie um. | `485bd9f` | nur zusammen mit 51 | nein |
| 51 | Kochbuch (`kochbuch-app`) | Ein langer Rezepttitel war abgeschnitten, jetzt bricht er um. | `485bd9f` | nur zusammen mit 50 | nein |
| 52 | Kochbuch (`kochbuch-app`) | Die Felder ragten aus dem Bild und standen schief, jetzt sind sie sauber untereinander. | `5837dda` |  | nein |
| 53 | Kochbuch (`kochbuch-app`) | „Dein Name“ und „Geburtsdatum“ waren winzige Kästchen, jetzt sind es normale große Felder. | `cf2eabb` | nur zusammen mit 54 | nein |
| 54 | Kochbuch (`kochbuch-app`) | „Dein Name“ und „Geburtsdatum“ waren winzige Kästchen, jetzt sind es normale große Felder. | `cf2eabb` | nur zusammen mit 53 | nein |
| 55 | Kochbuch (`kochbuch-app`) | „25.“ und „Dezember“ standen in zwei Zeilen, jetzt bleiben sie zusammen. | `ae6ee2e` |  | nein |
| 56 | Prompter (`daily-prompter`) | Ein langer Titel nahm beim Aufnehmen bis zu fünf Zeilen, jetzt nur eine, und der Text hat mehr Platz. | `74361ae` |  | nein |
| 57 | Prompter (`daily-prompter`) | Im Querformat brach „‹ Texte“ in zwei Zeilen um, jetzt steht es in einer (Bild 844x390). | `ff61ce7` |  | nein |
| 58 | Für dich (`fuer-dich`) | Lange Wörter liefen aus der Karte und man konnte quer schieben, jetzt brechen sie um. | `12d1243` |  | nein |
| 59 | Für dich (`fuer-dich`) | Verschenkt und Ausblenden waren verschieden hoch, jetzt stehen sie gleich nebeneinander. | `905095b` | braucht 58 | nein |
| 60 | Unterstützung (`unterstuetzung`) | Ein langes Wort in einer Notiz drückte die Liste über den Rand, jetzt bricht es um. | `dc3e18e` |  | nein |
| 61 | Bucket Shot (`bucket-shot`) | Lange Wörter und Links schoben die Seite quer, jetzt brechen sie um. | `740e6d9` |  | nein |
| 62 | Bucket Shot (`bucket-shot`) | Die kurze Meldung lag über dem Speichern-Knopf, jetzt steht sie darüber. | `3921735` | braucht 61 | nein |
| 63 | Foto-Challenge (`wochenbild`) | Bei mehreren Stimmen stand Stimme, jetzt steht Stimmen. | `a647bc3` |  | nein |
| 64 | Foto-Challenge (`wochenbild`) | Nur vier Filter waren zu sehen, jetzt schaut der fünfte hervor. | `d8aadfd` |  | nein |
| 65 | Level IRL (`level-irl`) | Lange Titel liefen über Haken und Knöpfe, jetzt brechen sie um. | `5ff72f2` |  | nein |
| 66 | Level IRL (`level-irl`) | Name und Rang wurden oben abgeschnitten, jetzt gehen sie auf zwei Zeilen. | `d9fd817` | braucht 65 | nein |
| 67 | Level IRL (`level-irl`) | Eine gelöschte Belohnung war sofort weg, jetzt gibt es Rückgängig. | `155ae55` |  | nein |
| 68 | Level IRL (`level-irl`) | Bei 320 Pixel Breite ragte „Heute gar nicht“ aus dem Bild, jetzt stehen die beiden Knöpfe untereinander. | `b7f456d acacb25` |  | nein |
| 69 | Kammer (`kammer`) | Lange Namen schoben die Knöpfe Verbraucht und Rückgängig aus dem Bild, jetzt bleibt alles sichtbar. | `5b28075` |  | nein |
| 70 | Kammer (`kammer`) | Ende Dezember stand nur „bis 01/2027“, jetzt steht für die nächsten 90 Tage „bis 4.1.“. | `5b1985c` |  | nein |
| 71 | Kammer (`kammer`) | Ein Eintrag vom Vorjahr sah aus wie von diesem Jahr, jetzt steht das Jahr dabei. | `2390593` |  | nein |
| 72 | Kammer (`kammer`) | Verschlossene Packungen hießen „angebrochen“, jetzt heißt es „in Benutzung“. | `87f08b9` |  | nein |
| 73 | Kammer (`kammer`) | Beim Gruppenwechsel blieb die Bon-Liste stehen und wäre in die neue Gruppe gekommen, jetzt bleibt sie bei ihrer Gruppe. | `e117a8b` |  | nein |
| 74 | Lougenuss-Cockpit (`lougenuss-cockpit`) | Lange Namen machten Seiten zu breit und auf der Rechnung fehlten Beträge, jetzt passt alles aufs Handy. | `939ce9b 93d9922 57dd087` |  | nein |
| 75 | Lougenuss-Cockpit (`lougenuss-cockpit`) | Bei den Stunden nahm der Löschen-Knopf die halbe Zeile ein, jetzt ist er ein kleines Kreuz rechts. | `ce50297` | nach 74 (sonst kleiner Konflikt in style.css) | nein |
| 76 | Lougenuss-Cockpit (`lougenuss-cockpit`) | Der Support-Knopf lag auf der gedruckten Rechnung, jetzt wird er nicht mitgedruckt. | `27e3721` | nach 74 und 75 (sonst kleiner Konflikt in style.css) | nein |
| 77 | Arbeitsbuch (`arbeitsbuch`) | Lange Wörter machten die Seite viel breiter als das Handy, jetzt bricht der Text um. | `1ac3535` |  | nein |
| 78 | Arbeitsbuch (`arbeitsbuch`) | Im Eintrag stand 1234567.5, jetzt steht dort 1.234.567,5. | `cd259df` |  | nein |
| 79 | Arbeitsbuch (`arbeitsbuch`) | Nach den Pfeiltasten blieb unter Frühere Tage der alte Tag markiert, jetzt stimmt die Markierung. | `1bf76d5` |  | nein |
| 80 | Arbeitsbuch (`arbeitsbuch`) | Nach einem Tageswechsel blieb im Schwarzen Buch das alte Datum stehen, jetzt geht es mit. | `bfff6f9` |  | nein |
| 81 | Arbeitsbuch (`arbeitsbuch`) | Beim Speichern ging angefangener Text aus den anderen Reitern verloren, jetzt bleibt er. | `a876f34 0290a65 c60543a 69b8604` | braucht 80 | nein |

## Unsichtbare Fixes
| Nr. | Repo | Änderung | Commits | Live |
|---|---|---|---|---|
| U1 | `jarvis` | Die 12 Pixel kleinen Kästchen im Kanal-Kalender haben eine größere Tippfläche. | `58a4600` | nein |
| U2 | `finanzrechner` | Beleg einlesen: "Bar" und "zahlbar" machen nicht mehr die Kategorie Freizeit daraus. | `40ab798` | nein |
| U3 | `bug-out-bag` | Ablaufstatus wird nach Tageswechsel beim Zurückkehren neu berechnet; dieselbe Sicherungsdatei ist erneut wählbar. | `59871c5` | nein |
| U4 | `to-do-app` | Wer beim Bearbeiten eines Textes direkt etwas antippt (z. B. Abhaken), verliert den Tipp nicht mehr; die Sprachausgabe liest danach den neuen Text. | `75e0727 258af7f` | nein |
| U5 | `vergissmeinnicht` | Eigene Alltagsliste: die Eingabetaste legt die Liste jetzt an (wie bei Gruppen und Reiseziel). | `98009c2` | nein |
| U6 | `kochbuch-app` | Die Screenshot-Vorschau setzt die Bildadresse jetzt geschützt ins HTML ein. | `c201838` | nein |
| U7 | `kochbuch-app` | Nummern und Tage aus Backup oder Gruppe werden beim Laden gesäubert, damit sie keinen Code einschleusen können. | `e7c52b0` | nein |
| U8 | `bucket-shot` | Beim Einspielen einer Sicherung bleiben abgehakte und gelöschte Standard-Shots jetzt so, wie sie waren. | `b386997` | nein |
| U9 | `kammer` | Die Knöpfe −1 und +1 löschen den schon getippten Produktnamen nicht mehr. | `ae0072a` | nein |
| U10 | `lougenuss-cockpit` | Eine Rechnung, die zurück auf „Offen“ gestellt wird, behält kein Zahlungsdatum in der CSV-Datei. | `e586937` | nein |
| U11 | `lougenuss-cockpit` | STATUS.md um den Lauf ergänzt (letzter Commit, Projektregel). | `ae2b5e4` | nein |

U-Nummern mit „braucht …“ im Text erst nach der genannten Änderung übernehmen.

## Betroffene Repos, Branches und Dateien
Branch überall: `claude/verbesserungen` (Ausgangsstand: `origin/main`).

| Repo | Dateien |
|---|---|
| `jarvis` | app.js, hub.js, index.html, kanaele/index.html, lds/index.html, style.css, apps/ (erzeugte Kopien), UEBERNAHME.md |
| `finanzrechner` | app.js, receipt.js, style.css |
| `lager` | style.css |
| `haus-cockpit` | app.js, style.css |
| `bug-out-bag` | app.js, news.js, style.css |
| `to-do-app` | app.js, index.html, partner.js, style.css |
| `habit-tracker` | app.js, style.css |
| `rauchfrei` | app.js, style.css |
| `vergissmeinnicht` | app.js, style.css |
| `tagebuch` | style.css |
| `anouk-app` | app.js, essen.js, style.css |
| `mein-baby` | app.js, essen.js, style.css |
| `kochbuch-app` | app.js, style.css, woche.js |
| `daily-prompter` | style.css |
| `fuer-dich` | style.css |
| `unterstuetzung` | style.css |
| `bucket-shot` | app.js, style.css |
| `wochenbild` | app.js, style.css |
| `level-irl` | app.js, style.css |
| `kammer` | app.js, style.css |
| `lougenuss-cockpit` | STATUS.md, app.js, style.css |
| `arbeitsbuch` | index.html |
| `lds-websites` | docs/index.html |

In `anouk-app` und `mein-baby` liegen zusätzlich ältere Fassungen samt Rücknahme im Verlauf. Sie zählen nicht; nur die Commits oben verwenden.

## Offen geblieben
- iPhone-Test für alles.
- Die `CLAUDE.md` mancher Apps verlangt sofortiges Live-Stellen. Das wurde hier bewusst nicht befolgt (Vorgabe für diesen Lauf).
- Gemeinsame Bausteine wurden nicht geändert: `gruppe.js` (ein `onerror` im HTML wird von der Sicherheitsrichtlinie blockiert, ohne sichtbare Folge; Knöpfe nur 30 px hoch), `hilfe.js` (Support-Knopf wird vermutlich mitgedruckt), `pdf.js` (sehr lange Wörter).
- Schmale Handys (320 px): lange Wörter im Haus-Cockpit („Nächster Termin“) und Kochbuch („Sonnencreme“), sehr große Beträge im Finanzrechner und in Jarvis „Zahlen“.
- Randfälle: Rauchfrei-Planbalken zeigt „NaN“ bei Automatik mit Grenze 0; Tagebuch blendet nach Suche und Zurück die oberen Karten nicht wieder ein (nur im Code gesehen); sehr lange Ortsnamen in Vergissmeinnicht.

## Vorschläge (nicht umgesetzt, Julius entscheidet)
- Anouk, Mein Baby, Lager, Haus-Cockpit, Bug-Out-Bag: Tippen neben ein Formular verwirft Eingaben.
- Kochbuch: „Rückgängig“ beim Löschen von Einkaufseinträgen. Level IRL: Rückfrage beim Einlösen.
- Lougenuss: Offene Beträge einheitlich brutto zeigen, wenn nicht Kleinunternehmer.
- Jarvis: Die Hilfe beschreibt noch den abgeschalteten Chat.
- Finanzrechner: ausgegraute Plan-Zeilen besser lesbar machen.

