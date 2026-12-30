# Eigenständige Spielmodi in EventBliss

Stand 28. Dezember 2026. Lokale Prüfung im Chromium-Browser mit synthetischen Testpersonen. Es wurde keine produktive Partie angelegt.

**75 Einzeltests für 23 Titel bestanden.** Davon erreichten 40 das Finale, 33 prüften einzelne Aktionen oder Zwischenwertungen und zwei den Umgang mit fehlenden Kartendiensten. Zusätzlich gelangen fünf Wechsel zwischen eigenem Spielstand und Party mit Fortsetzen und anschließendem Neustart. Je 23 Mehrgerätetests erreichten im Join-Raum und in der Controller-Party mit TV das vorgesehene Ergebnis.

## Was die Ergebnisse bedeuten

- **Einzelstart** öffnet jedes Spiel neu auf einem Handy mit 390 × 844 Pixeln, ohne aktive Party, Raum, TV oder angemeldetes Konto. Die Fälle wählen die Einstellungen in der Oberfläche aus und prüfen anschließend konkrete Aktionen. Sie verwenden ein gemeinsames Browserprofil, damit zurückgebliebene Spielstände auffallen.
- **Finale am Handy** zählt nur die Fälle, deren Test bis zum Spielende geht. Ein geprüfter Zug, ein Zeitablauf oder eine erfolgreiche Fehlerbehandlung zählen hier nicht. In den zwei Kartenfällen blieb der externe Dienst gezielt unerreichbar.
- **Join** verwendet pro Spiel einen neuen lokalen Raum mit einem Host und drei weiteren Browsern. Der Test prüft die Spielauswahl und erkennt die Ergebnisansicht beim Host. Eine exakte Nachrechnung aller Punktestände erfolgt dabei nicht.
- **Controller und TV** verwendet vier aktive Personen mit eigenen Browsern, darunter den Host, sowie eine eigene TV-Ansicht. Der Test prüft die Speicherung eines Ergebnisses mit genau vier aktiven Personen. Einzelne Titel werden nacheinander in einer Party aufgerufen. Dadurch prüft dieser Lauf auch den Wechsel zwischen Spielen.
- **Eigenes und geteiltes Handy** wurden bei „Wer bin ich?“ zusätzlich verglichen. Gäste bekamen das Host-Handy verdeckt weitergereicht. Der Test prüft die Sichtbarkeit der eigenen Figur, geheime Inhalte am TV, den Phasenwechsel und die Teilnahme an der Wertung.

Die Tabelle fasst pro Kombination den letzten Lauf einschließlich gezielter Wiederholungen zusammen. In einem ersten kurzen Durchlauf reichten 35 Sekunden pro Spiel für längere Partien nicht. Zeitüberschreitungen wurden nachgeprüft, die jeweiligen Abläufe korrigiert und mit der nötigen Spielzeit erneut ausgeführt. Die Testläufe liefen während der Entwicklung, nicht als ein einziger Durchlauf aller Varianten auf allen Gerätetypen.

## Ergebnisse je Spiel

| Spiel | Varianten am Handy | Prüfung | Finale am Handy | Join | Controller und TV |
|---|---|---|---:|---|---|
| Tickende Bombe | Kategorie, Quiz, Speed, alle reihum, Speed mit verdeckter Uhr | Weitergabe und Quizantwort, Strafpunkt bei „Weiß nicht“, verdeckte Uhr. Der Regeltest prüft die kürzere Zündzeit. | 0 von 5 | PASS | PASS |
| Heads Up | Tiere, Emoji | Bedienung per Taste, richtig, überspringen, Rundenwechsel nach Ablauf. | 2 von 2 | PASS | PASS |
| Tabu | Zwei Teams | Countdown, Treffer, Überspringen und Tabu-Taste. Volle Erklärzyklen für 4 bis 20 Personen zusätzlich im Regeltest. | 0 von 1 | PASS | PASS |
| Kategorie | Klassisch, Rapid, Buchstabe | Zeitvorgabe, mündliche Antwort, Wechsel, Doppeleingabe und Zeitablauf in Rapid. | 0 von 3 | PASS | PASS |
| This or That | Klassisch, Speed, Debatte, Chaos | Fünf Runden pro Variante, Gleichstand, Mehrheit, Punkte, 3 und 5 Sekunden, Diskussion und Überspringen. | 4 von 4 | PASS | PASS |
| Hochstapler | Normal, verdeckte Kategorie mit Zufallsreihenfolge | Drei Rollen nacheinander ansehen, abstimmen, auflösen und ggf. Bonusfrage. | 2 von 2 | PASS | PASS |
| Wahrheit oder Pflicht | Klassisch, Eskalation, nur Wahrheit, nur Pflicht | Je fünf Runden, erlaubte Auswahl, Aufgaben bestätigen und bei Pflicht abstimmen. | 4 von 4 | PASS | PASS |
| Wer bin ich? | Promis, Filmfiguren, Tiere, Berufe | Zuweisung und Auflösen für beide Personen. Im Raum zusätzlich Raten und bei geteiltem Host-Handy verdeckte Übergabe. | 4 von 4 | PASS | PASS |
| Flaschendrehen | Gemischt, nur Fragen, nur Aufgaben, nur Flasche | Drehen, je nach Auswahl annehmen, erledigen, abstimmen oder ohne Aufgaben weiterdrehen. | 4 von 4 | PASS | PASS |
| Emoji-Raten | Klassisch, Speed, Team | Start nach Übergabe, Zeitlimit, überspringen, Nullwertung und Spielerwechsel. | 3 von 3 | PASS | PASS |
| Fake or Fact | Klassisch, zwei Lügen | Je fünf Runden mit zwei Personen, zwei bzw. drei Antwortmöglichkeiten und gemeinsamer Auflösung. | 2 von 2 | PASS | PASS |
| Schnellzeichner | Klassisch, Speed, blind, Teams | Tatsächlicher Strich auf der Zeichenfläche, Abgabe, Raten und Passen bis zur Wortauflösung. | 0 von 4 | PASS | PASS |
| Split Quiz | Zwei Teams mit Neuauslosung | Zwei verschiedene Einsätze, getrennte Antwortmöglichkeiten und fünf Runden. | 1 von 1 | PASS | PASS |
| Geteilt & Gequizzt | Trio, Kette, alles oder nichts | Getrennte Rollen oder drei Antworten nacheinander, Wertung und Wechsel. | 3 von 3 | PASS | PASS |
| Story Builder | Klassisch, Schreibimpuls, Reim | Zwei Beiträge schreiben, weiterreichen und ganze Geschichte einblenden. Keine Bewertung der sprachlichen Qualität. | 3 von 3 | PASS | PASS |
| Wo ist was? | Gedächtnis, Speed, Unterschiede, Karte, Street View | Merken, Antwort und Folgefrage bzw. Auswahl einer Abweichung. Für die zwei Kartendienste nur Ladefehler, gesperrte Eingabe und Wiederholen. | 0 von 5 | PASS | PASS |
| Drück das Wort | Kategoriefilter, Farbwort, verbotenes Wort, Speed Rush | Modusspezifische Aufgabe, Start, Wort antippen und Wechsel in der laufenden Serie. | 0 von 4 | PASS | PASS |
| Ohrwurm | Solo, Gruppen | Wiedergabe, Titel zeitlich einordnen, auf Konter verzichten und auflösen. | 0 von 2 | PASS | PASS |
| Hit-Buzzer | Titel, Interpret, beides, Gruppen | Pause, Fortsetzen, Buzzern, passende Abfrage, Vergleich und korrekte Antwort für 100 Punkte. | 0 von 4 | PASS | PASS |
| Pixeljagd | Klassisch, Blitz, Pro, Gruppen | Buzzer, Lösung aufdecken, Treffer und Endstand mit einem Testbild. Freitext bleibt am gemeinsamen Handy gesperrt. | 4 von 4 | PASS | PASS |
| Nah dran | Entspannt, klassisch, Blitz, Teams | 60, 40 bzw. 20 Sekunden, Eingaben am Zahlenfeld, drei Fragen, im Team je eine Schätzung und Kontrolle der Punktesummen. | 4 von 4 | PASS | PASS |
| Pantomime | Klassisch, entspannt, Blitz | Rolle übernehmen, Aufgabe annehmen, Treffer und begrenztes Überspringen. | 0 von 3 | PASS | PASS |
| Gebräu | Mit und ohne Tablett, jeweils mit und ohne Theke | Ziehen und einschenken bzw. Zug beenden, bei Bedarf Strafe bestätigen, nächste Person. | 0 von 4 | PASS | PASS |

## Technische Kontrolle

Die vollständige Vitest-Suite bestand mit 2.415 Tests aus 200 Dateien. Während der parallelen Browser- und Build-Läufe überschritten neun Sprachprüfungen zunächst das Zeitlimit von fünf Sekunden. Der erneute Lauf mit 30 Sekunden pro Test bestand ohne ausgelassene Tests. Die dauerhafte Timeout-Konfiguration blieb unverändert. TypeScript und der Produktionsbuild bestanden. ESLint meldete in 96 geprüften Dateien 46 Warnungen und keine Fehler. Die Warnungen betreffen React-Hook-Abhängigkeiten und Fast Refresh. Vite meldete unter anderem große Bundles. Die Prüfungen liefen mit einer synchronisierten Arbeitskopie auf Laufwerk D und den Abhängigkeiten aus dem Projekt-Lockfile.

## Behobene Fehler

1. **„Wer bin ich?“ blieb nach der Zuweisung stehen.** Bei einem eigenen Handy blieb der Host in der Liste der Personen, die noch bestätigen sollten. Die Schaltfläche dafür war nur bei geteilten Geräten sichtbar. Auf dem eigenen Handy bestätigt jetzt der Start die Zuweisung. Bei einem geteilten Handy bleibt die Übergabe erforderlich.
2. **Platzhalter im Online-Spiel.** Die gemeinsame Einrichtung lud zuerst „Player 1“ und „Player 2“. In einem schnellen Start konnte dadurch eine nicht verbundene Person am Zug sein. Verbundene Spiele verwenden jetzt direkt die Raumliste und lassen sich mit einer noch leeren Liste nicht starten.
3. **Alte Partien im Einzelstart.** Pixeljagd, Nah dran, Pantomime, Ohrwurm und Hit-Buzzer trennen den unterbrochenen Einzelstart von der lokalen Party. Für die Party zählen Sitzung, Startzeit, Position in der Spielliste, Anzahl abgeschlossener Spiele und Besetzung. Beenden und Revanche in einem Online-Raum greifen nicht auf lokale Spielstände zu. Pro Titel bleiben höchstens ein Einzelspiel und eine lokale Party für zwei Stunden erhalten. Ein alter Spielstand ohne Sitzungskennung kann beim Einzelstart bewusst verworfen oder fortgesetzt werden.
4. **Runden und Zeiten.** „Rapid“ hat fünf Sekunden. „Speed“ und „Chaos“ haben getrennte Rundenwerte, fünf bzw. drei Sekunden und unterschiedliche Standardlängen. Reset und Neustart im selben Renderzyklus geben der nächsten Person eine volle erste Sekunde. Eine übersprungene Diskussion wird beendet. Während der Debatte erscheinen die Anteile, Namen auf dem TV erst bei der Auflösung. Gerundete Anteile ergeben bei abgegebenen Stimmen zusammen 100 Prozent. Ein geteilter Sieg wird als Gleichstand bezeichnet.
5. **Regeln und Rückmeldung.** Bei der Bombe wird auch die verdeckte Speed-Zündzeit kürzer. Die rotierende Kategorie wechselt in „Alle reihum“ tatsächlich. Die Beschreibungen für Strafpunkte, falsche Quizantworten und das geteilte Quiz entsprechen dem Ablauf. Tabu zeigt die tatsächlich spielbare Zahl vollständiger Erklärzyklen. Bei Pantomime verschwinden im Finale die Ankündigung der nächsten Person und die doppelte Punktetafel.
6. **Schnelle Eingaben und Hilfe.** Bei „Fake or Fact“ wird eine ausblendende Antwort gesperrt. Der Host wertet denselben Zug nur einmal. Die Abstimmung bei Flaschendrehen hat benannte Ja- und Nein-Tasten. Die Testreihe für Hilfetexte löst für 23 Spiele in zehn Sprachen Titel und mindestens zwei Schritte ohne Sprachfallback auf. Das prüft die Zuordnung, nicht die Qualität jeder Übersetzung.
7. **Ausfall eines Kartendienstes.** Eine nicht geladene Karte lässt sich nach zehn Sekunden erneut laden oder verlassen. Der Countdown für den Tipp beginnt erst nach geladenen Kartenkacheln. Bei Street View bleibt der Wechsel zum Tipp gesperrt, solange das Panorama fehlt. Der Test beobachtet nach dem Ladefehler die Rückkehr zum Ladeversuch.

## Grenzen und nächste Prüfungen

Die Testumgebung verwendet lokale Datenbank- und Echtzeitadapter. Reale Funkverbindungen, physische Fernseher, iOS und Android, Bewegungssensoren und Unterbrechungen durch das Betriebssystem sind eigenständige Abnahmepunkte. Die Musiktests verwenden einen stummen Testclip. Bild und Schätzfrage stammen aus lokalen Testdaten. Die Verfügbarkeit von Musikanbietern, die Klangqualität, die Kartengenauigkeit und die Auswahl echter Panoramen sind offen.

Die Varianten am Einzelgerät sind gezielt ausgewählte Fälle. Es wurde nicht jede Kombination aus Thema, Gruppe, Timer, Sprache, Spielerzahl und Gerät durchgespielt. Beispielsweise ist die Freitexteingabe bei Pixeljagd für getrennte Geräte vorgesehen. Am Einzelgerät wird geprüft, dass diese Option gesperrt bleibt. Die Multiplayer-Läufe verwenden eine passende Konfiguration pro Titel. Eine vollständige Variantenmatrix für jede Verbindung und ein Sicherheitsnachweis sind damit nicht abgedeckt.

Für die nächste Geräteabnahme haben die gleichzeitige Eingabe bei schwachem WLAN, die Wiederaufnahme nach einem eingehenden Anruf und die externen Karten- und Audiowege Priorität.

## Wiederholen

Die lokalen Testserver mit den vorhandenen Projektabhängigkeiten jeweils in einem eigenen Terminal starten. Für den Einzeltest die lokalen Testwerte für Supabase konfigurieren. Die folgenden Beispiele verwenden PowerShell.

```powershell
$env:VITE_SUPABASE_URL = 'https://qa.invalid'
$env:VITE_SUPABASE_ANON_KEY = 'test'
$env:VITE_SUPABASE_PUBLISHABLE_KEY = 'test'
node node_modules/vite/bin/vite.js --config scripts/qa/games-matrix.config.ts --port 5184 --strictPort
```

```powershell
node node_modules/vite/bin/vite.js --config scripts/qa/party-play-vite.config.ts --port 5186 --strictPort
```

Die Variante lässt sich durch die Spielkennung und den Fallnamen aus `scripts/qa/standalone-cases.mjs` einschränken. Der Ergebnisordner liegt standardmäßig unter `scripts/tmp`. Für getrennte Protokolle den Wert von `QA_LABEL` pro Einzeltest ändern.

```powershell
$env:QA_LABEL = 'einzel'
node scripts/qa/standalone-games.mjs
$env:QA_LABEL = 'duell'
node scripts/qa/standalone-games.mjs this-or-that/chaos
$env:QA_RESUME = '1'
$env:QA_LABEL = 'spielstaende'
node scripts/qa/standalone-games.mjs
Remove-Item Env:QA_RESUME

$env:QA_SILENT_MEDIA = '1'
node scripts/qa/party-play-modes-matrix.mjs --mode online --counts typical --budget 340
node scripts/qa/party-play-modes-matrix.mjs --mode controller --counts typical --config 'phones,host-plays' --budget 340
node scripts/qa/party-play-browser.mjs --scenario 'P-wer-bin-ich'
node node_modules/vitest/vitest.mjs run --maxWorkers=3 --testTimeout=30000
```

Die Mehrgeräte-Matrix schreibt pro Titel PASS, WARN oder FAIL. WARN bedeutet, dass der Test die Auswertung nicht bestätigen konnte. Ein erfolgreicher Prozessstatus allein genügt dort nicht. Für die Einzeltests ist ein fehlgeschlagener Fall immer ein Fehler.
