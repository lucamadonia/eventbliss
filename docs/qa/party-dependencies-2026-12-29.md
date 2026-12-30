# EventBliss · Spielarten und Partyablauf

Lokale Browserprüfung am 28. und 29. Dezember 2026. Die Tests verwenden vier synthetische Spieler, einen Gastgeber mit Premium-Zugriff und bei Bedarf ein separates TV-Fenster. Beim Joystick-Test spielt der Gastgeber selbst mit. Geprüft wurde in Chromium mit isolierten Browserprofilen, lokaler SQL-Datenbank und nachgebildeter Echtzeitverbindung.

## Was man unabhängig spielen kann

| Aufbau | Beobachtetes Ergebnis | Was das belegt |
|---|---|---|
| Einzelspiel am Handy | 75 von 75 Fällen aus 23 Titeln | 40 Enden, 33 einzelne Spielzüge oder Zwischenwertungen und 2 Fehlerfälle bei fehlender Karte. Fünf weitere Fälle prüfen getrennte Speicherstände. |
| Ein Handy, kein TV, kein Online-Raum | 23 von 23 Stationen bis zur Siegerehrung | Spielauswahl, Spielansicht, Ergebnisübernahme, Gesamtpunkte, Pause und Fortsetzen. Für diese Prüfung gibt der Test die Ergebnisse vor. |
| Ein Handy und TV, ohne Joysticks | 23 von 23 Stationen bis zur Siegerehrung | Derselbe Plan mit Verbindung über TV-Code, zusätzlichem Regelbildschirm und Startbestätigung. Vorgegebene Ergebnisse. |
| Ein Handy mit echten Spielzügen | Je 5 von 5 Titeln bis zur Siegerehrung mit und ohne TV | This or That, Fake or Fact, Emoji-Raten, Geteilt & Gequizzt und Story Builder. Ohne TV mit Pause nach Spiel eins. |
| Joysticks ohne TV | 23 von 23 Spiele in einer vorab geplanten Party | Alle vier Handys starten jeden Titel, kehren in die Lobby zurück und haben nach jedem Spiel dieselbe Ergebnisliste. |
| Joysticks mit TV | 23 von 23 Spiele bis zur Siegerehrung | Pro Spiel eigener Spielzustand am TV, Ergebnis für alle vier Spieler und nächster Eintrag in derselben Liste. |
| Online-Raum ohne TV und ohne Joystick-Party | 23 von 23 Titel im [separaten Durchlauf](independent-modes-2026-12-28.md) | Neuer Raum je Spiel, Beitritt, Bereitschaft und Ergebnisansicht beim Gastgeber. |
| Online-Raum mit TV ohne Joystick-Party | 23 von 23 Titel über zwei Läufe | 20 im ersten Lauf. Drück das Wort, Ohrwurm und Gebräu bestanden im Nachtest. Abgleich der TV-Spielkennung und der unveränderten lokalen Partyhistorie. |

**So wird weitergespielt.** Der Gastgeber stellt die Liste einmal zusammen. Nach jeder Wertung bestätigt er das nächste Spiel. Bei einer lokalen Party mit verbundenem TV kann die Gruppe vorher die Regeln lesen. Ohne TV entfällt dieser zusätzliche Schritt. Eine vollständige Party setzt passende Spielerzahlen und verfügbare Spielrechte voraus. Der reine Online-Raum bleibt ein einzelner Spielraum. Für den Abend mit gemeinsamem Punktestand dient die Party-Lobby.

**Prüftiefe.** Bei der Joystick-Party setzt der Test die Liste über die Lobby zusammen, verschiebt den ersten Eintrag und schiebt ihn wieder zurück. Ab dem ersten Start bleibt die Liste unverändert. Jeder Abschluss muss eine neue Match-ID verwenden. Alle Handys müssen dieselbe Reihenfolge und dieselben Ergebnisse sehen. Ein zweiter Test startet This or That zweimal direkt hintereinander und danach Fake or Fact. Der lokale Auswahlbildschirm schaltet einen Titel beim zweiten Antippen ab. Dort kann er nur einmal in derselben Liste stehen.

## Reihenfolge und Auswertung

Die Zahlen sind die Position im jeweils vorab zusammengestellten Plan. Die beiden Joystick-Pläne haben absichtlich unterschiedliche Reihenfolgen. Die Spalte „TV im Online-Raum“ enthält die tatsächlich empfangene Spielkennung. Die separate [Regelprüfung](independent-modes-2026-12-28.md) beschreibt die getesteten Varianten je Titel.

| Spiel | Ein Handy | Ein Handy + TV | Joysticks | Joysticks + TV | TV im Online-Raum | Partywertung |
|---|---:|---:|---:|---:|---|---|
| Tickende Bombe | 1 | 1 | 18 | 3 | `bomb` | Punkte |
| Heads Up | 2 | 2 | 19 | 21 | `headup` | Mitgespielt |
| Tabu | 3 | 3 | 22 | 22 | `taboo` | Punkte |
| Kategorie | 4 | 4 | 11 | 14 | `category` | Punkte |
| This or That | 5 | 5 | 1 | 4 | `thisorthat` | Punkte |
| Hochstapler | 6 | 6 | 9 | 12 | `impostor` | Punkte |
| Wahrheit oder Pflicht | 7 | 7 | 12 | 15 | `truthdare` | Punkte |
| Wer bin ich? | 8 | 8 | 2 | 5 | `whoami` | Punkte |
| Flaschendrehen | 9 | 9 | 10 | 13 | `bottlespin` | Punkte |
| Emoji-Raten | 10 | 10 | 3 | 6 | `emojiguess` | Punkte |
| Fake or Fact | 11 | 11 | 4 | 7 | `fakeorfact` | Punkte |
| Schnellzeichner | 12 | 12 | 8 | 11 | `quickdraw` | Punkte |
| Split Quiz | 13 | 13 | 7 | 10 | `splitquiz` | Punkte |
| Geteilt & Gequizzt | 14 | 14 | 5 | 8 | `sharedquiz` | Punkte |
| Story Builder | 15 | 15 | 6 | 9 | `storybuilder` | Mitgespielt |
| Wo ist was? | 16 | 16 | 20 | 1 | `findit` | Punkte |
| Drück das Wort | 17 | 17 | 21 | 2 | `wordpress` | Punkte |
| Ohrwurm | 18 | 18 | 17 | 20 | `ohrwurm` | Punkte |
| Hit-Buzzer | 19 | 19 | 16 | 19 | `hitbuzzer` | Punkte |
| Pixeljagd | 20 | 20 | 13 | 16 | `pixeljagd` | Punkte |
| Nah dran | 21 | 21 | 14 | 17 | `closeenough` | Punkte |
| Pantomime | 22 | 22 | 23 | 23 | `pantomime` | Punkte |
| Gebräu | 23 | 23 | 15 | 18 | `brew` | Punkte |

Die Tests kontrollieren die beteiligten Spieler, gültige Zahlen, den Abgleich zwischen Geräten und im lokalen Plan die Summe der Platzierungspunkte. Die Rohpunktformel jedes Modus wird dabei nicht unabhängig nachgerechnet. Heads Up und Story Builder fließen nach der vorhandenen Partyregel ohne Platzierungspunkte in die Historie ein.

## Was korrigiert wurde

1. **„Weiter“ und „Los geht’s“.** Die App merkt sich den abgeschlossenen Platz der Liste. Zuvor konnte der Startknopf verschwinden, sobald der Zeiger auf das nächste Spiel wechselte. Ein separat gestartetes Spiel mit derselben Kennung schließt den geplanten Eintrag nicht ab. Auch der Fortsetzen-Knopf in der Spielübersicht berücksichtigt die aktuelle Gruppengröße.
2. **Pause nach der Wertung.** Fortsetzen führt zum nächsten offenen Spiel. Die vorherige Wertung wird nicht wiederholt. Falls der nächste Eintrag nicht zur Besetzung passt, prüft die App den nächsten geeigneten Titel.
3. **Trennung der Spielarten.** Die Route bestimmt, ob ein Spiel auf den Party-Kader, den Spielstand, die TV-Fernbedienung und die Wertung zugreift. Eine gespeicherte lokale Party darf einen fremden Online-Raum nicht übernehmen.
4. **TV-Verbindung.** Ein offener Sendekanal allein löst keine grüne Verbindungsanzeige aus. Nach einer Rückmeldung vom TV bleibt die Anzeige bis zu 45 Sekunden ohne weiteren Kontakt aktiv. Beim Wechsel der Raumkennung werden Anzeige, übernommene Spielinformationen, Rangliste und Zeichnung des früheren Raums verworfen. Die Paarungsanleitung lässt sich auch über dem Startbildschirm öffnen und schließen.
5. **Zeit und Aktionen.** Bei der Bombe hing der Ablauf an der Bildaktualisierung. Die Uhr misst jetzt die verstrichene Zeit unabhängig vom Zeichnen der Oberfläche. Tests decken einmaliges Auslösen ohne neue Frames, Verbindungsunterbrechung und Abbruch ab. Bei Wo ist was? können laufende Raumaktualisierungen die Sekundenintervalle nicht ständig neu starten. Eine ungültige Auswahl stoppt den Countdown nicht.
6. **Wechsel auf mehrere Handys.** Der Browserlauf übernimmt zwei lokale Profile und den ursprünglichen TV-Code, prüft den Wechsel des QR-Ziels, die Übernahme eines Platzes und den Wiedereinstieg eines Gasts in derselben Ohrwurm-Phase nach Neuladen.
7. **Mehrere Sieger.** Bei vier Personen mit je 20 Punkten zeigte die Endtabelle vier erste Plätze, das Siegerpodest aber nur drei Personen. Der Nachtest mit This or That und Emoji-Raten vergleicht die Namen und Werte der TV-Tabelle mit allen vier Handys und prüft das gemeinsame Podest auf allen fünf Bildschirmen.

## Was bei der Prüfung auffiel

- Der bisherige Test für einzelne Titel schrieb den Spielplan vor jedem Start neu. Der zusätzliche Langzeittest erkennt übersprungene Einträge, doppelte Ergebnisse und eine verfrühte Siegerehrung.
- Beim ersten TV-Lauf tippte der Ohrwurm-Test stets auf den frühesten Zeitpunkt und überschritt die Zeitgrenze. Er variiert nun die Auswahl zwischen den sichtbaren Plätzen. In weiteren Läufen blieben die Bombe und später Wo ist was? stehen. Die oben beschriebenen Änderungen adressieren diese Fälle. Aus den Screenshots allein lässt sich der erste Auslöser nicht zweifelsfrei ableiten.
- Beim ersten Online-Test mit TV fehlten für Drück das Wort und Gebräu bestätigte TV-Pakete. Ohrwurm blieb im Setup. Alle drei wurden nach den Änderungen noch einmal mit einem separaten Raum je Titel geprüft. Die vollständig bestandenen Fälle stammen aus mehreren lokalen Zwischenständen. Nach den letzten Änderungen an Raumwechsel und TV-Anzeige wurden kurze Partien und betroffene Einzelspiele gezielt nachgetestet. Die beiden 23er-Läufe wurden nicht für jede spätere Änderung wiederholt.
- Die Tests kontrollieren empfangene TV-Spielzustände und einzelne Bildschirmaufnahmen. Eine pixelgenaue Prüfung jeder TV-Ansicht und aller Sprachvarianten steht aus.

## Grenzen und nächste Entscheidungen

- Keine Veröffentlichung, keine produktiven Spieler und keine realen iOS-, Android- oder Smart-TV-Geräte. Live-Supabase, Nicht-Premium-Grenzen, Maximalbesetzung, Gerätewechsel im Mobilfunknetz und reale TV-Fernbedienungen sind in diesem Durchlauf nicht vollständig erprobt. Es wurden weder alle denkbaren Reihenfolgen noch alle Untermodi in jeder Geräteanordnung gespielt.
- Für Musikspiele lief ein stummes Testsignal. Die Abläufe sind damit überprüfbar. Musikdienste, tatsächliche Tonausgabe, Latenz und Wechsel des Lautsprechers brauchen einen Gerätetest. Bei Karten wurde der Weg bei fehlendem Dienst geprüft.
- **Vor dem Release** würde ich die Party auf zwei echten Handys und einem Fernseher mit Sperren und Entsperren, WLAN-Wechsel und TV-Neuverbindung prüfen. Auf einem gemeinsamen Handy fehlen für 18 Titel noch vollständige End-to-End-Partien im selben Spielplan mit echten Eingaben.
- **Produktentscheidung** ist die Wertung bei Heads Up. Die App hat bereits Treffer je Person. Falls das Spiel zur Gesamtwertung beitragen soll, sollten dafür zuerst die Regeln für identische Redezeit und Gleichstände festgelegt werden. Die Punktevergabe blieb unverändert.

## Reproduzieren

Die QA-Server nutzen lokale Testadapter. Für die Beispiele sind zwei getrennte Terminals mit den Ports 5186 und 5184 vorgesehen. Während langer Testläufe sollten die Quelldateien auf dem verwendeten Testserver unverändert bleiben.

```powershell
node node_modules/vite/bin/vite.js --config scripts/qa/party-play-vite.config.ts --port 5186 --strictPort
node node_modules/vite/bin/vite.js --config scripts/qa/games-matrix.config.ts --port 5184 --strictPort
```

In einem weiteren Terminal mit den installierten Projektabhängigkeiten ausführen.

```powershell
$env:QA_PARTY_URL = "http://127.0.0.1:5186"
$env:QA_ORIGIN = "http://127.0.0.1:5184"
$env:QA_BASE_URL = $env:QA_ORIGIN
$env:QA_SILENT_MEDIA = '1'
node scripts/qa/party-play-full-list.mjs
node scripts/qa/party-play-full-list.mjs --tv
$env:QA_LABEL = 'repeat'
node scripts/qa/party-play-full-list.mjs this-or-that this-or-that fake-or-fact
$env:QA_LABEL = 'shared-winners'
node scripts/qa/party-play-full-list.mjs --tv this-or-that emoji-raten
$env:QA_LABEL = 'local-pause'
node scripts/qa/party-local-full-list.mjs --pause
$env:QA_LABEL = 'local-tv'
node scripts/qa/party-local-full-list.mjs --tv
$env:QA_LABEL = 'actual'
node scripts/qa/party-local-full-list.mjs --play --pause this-or-that fake-or-fact emoji-raten geteilt-gequizzt story-builder
$env:QA_LABEL = 'actual-tv'
node scripts/qa/party-local-full-list.mjs --play --tv this-or-that fake-or-fact emoji-raten geteilt-gequizzt story-builder
node scripts/qa/party-play-modes-matrix.mjs --mode online --tv --counts typical --budget 600
node scripts/qa/party-play-modes-matrix.mjs --mode online --counts typical --budget 600
node scripts/qa/party-local-to-controllers.mjs
$env:QA_LABEL = 'solo'
node scripts/qa/standalone-games.mjs
$env:QA_RESUME = '1'
$env:QA_LABEL = 'resume'
node scripts/qa/standalone-games.mjs
Remove-Item Env:QA_RESUME
node node_modules/vitest/vitest.mjs run --maxWorkers=3 --testTimeout=30000
```

Die Ergebnisdateien liegen unter `QA_PARTY_OUT` oder dem Standardpfad des jeweiligen Skripts. Nur explizite PASS-Zeilen zählen. Ein WARN oder Timeout ist offen, bis der betreffende Fall bestanden wurde.

Die lokale Testsuite bestand alle 2.445 Tests. Die Typprüfung und der Web-Build waren erfolgreich. ESLint meldete über 125 geprüfte Dateien 0 Fehler und 65 Warnungen, vor allem zu React-Hooks und Fast Refresh. Die abschließende Podeständerung wurde separat im Browser geprüft.