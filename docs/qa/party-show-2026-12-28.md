# EventBliss · Vom QR-Link bis zur Revanche

**28. Dezember 2026 · Lokaler Entwicklungsstand, Version 1.6.7.** Dieser Nachtrag ergänzt die [erste Analyse und Sicherheitsprüfung](party-play-2026-12-28.md) sowie das [Szenarienprotokoll](party-play-2026-12-28-protokoll.md). Es gab keine Veröffentlichung und keine Änderung an der produktiven Datenbank.

## Was die Gruppe jetzt sieht

| Moment | Umsetzung | Grenze |
|---|---|---|
| Einladung | Der QR-Link vom Host oder TV enthält eine Einladung für die aktuelle Controller-Party. Der Gast gibt im Browser einen Namen ein und bestätigt seine Bereitschaft. | Ein einfacher Raumcode ist kein anonymer Zugang. Alte Links ohne Einladung behalten ihren bisherigen Weg. |
| Auswahl | Locker, Action und Knobeln berücksichtigen aktive Plätze, Gruppengröße, gesperrte bzw. ausgeblendete Titel, Premium, Warteschlange und bereits gespielte Titel. Der Host kann weiterschalten oder den Vorschlag hinzufügen. | Die Auswahl folgt festen Regeln und nutzt keine externen Profile. |
| Gestaltung | 23 Titel haben eigene Farbkombinationen und gezeichnete Motive. Spielauswahl und Countdown verwenden die vorhandenen Cover, gemeinsame Einstiege zeigen die passende Illustration. | Die einzelnen Spiele behalten ihre eigenen Abläufe. Besonders überarbeitet wurden This or That, Fake or Fact und Hit-Buzzer. |
| Spielbeginn | Handy und TV verwenden dieselbe Startzeit. Der Countdown blockiert den Start auch bei langsam geladenem Bild nicht. Im laufenden Spiel der Controller-Party öffnet der Gast die Regeln über das Fragezeichen und die Meldung über die Spielerliste. | Synchronität wurde lokal mit simulierten Geräten geprüft. |
| Finale | Das Podest zeigt Gleichstände. Ein Rekord wird nur für ein tatsächlich erreichtes Spitzenergebnis im betreffenden Spiel vergeben. Die Rangliste des Browsergasts folgt der gleichen Platzberechnung wie der TV. | Rundenpunkte und Abendpunkte sind verschiedene Werte. |
| Revanche | Die Spielleitung kann die letzte Partie bei bereiter Gruppe erneut aufrufen. Geplante Folgespiele bleiben erhalten. Bei This or That werden Modus, Runden und Timer übernommen, bereits verwendete Paare der letzten Partie zurückgestellt. | Andere Spiele können weiter ihre eigenen Einstellungen abfragen. Die Deckhistorie gilt für den aktiven Host im selben Raum. Nach einem Neustart oder bei erschöpftem Vorrat können Fragen erneut erscheinen. |

## Beobachtungen aus dem Spieltest

Drei Teilnehmende, ein TV, ein eingeladener Browsergast und ein weiterer Spieler mit Konto. Die Einladung wurde aus dem QR-Inhalt übernommen. Ein erneutes Laden im selben Tab behielt den Platz. Die Stimmungsauswahl lieferte in dieser Gruppe Hit-Buzzer, Fake or Fact und This or That. Das Öffnen und Schließen der Hilfe sowie die Spielerliste mit Meldemöglichkeit funktionierten. Es wurde keine Meldung versendet.

Für die erste Partie wurde das Paar Hund und Katze als kontrollierte Testvorgabe verwendet. In der ersten Runde stimmten zwei Personen für Hund und eine für Katze. Die Auflösung zeigte 67 und 33 Prozent. Der Gast konnte nach Bestätigung kein zweites Mal abstimmen. Nach fünf Runden lagen die Spielpunkte bei 5, 5 und 4. Für die Revanche wurde der reguläre deutsche Kartensatz wiederhergestellt. Das erste Paar erschien in keiner der fünf neuen Runden. Das zweite Ergebnis mit 5, 5 und 5 wurde unter einer eigenen Partie-ID gespeichert. Der Abend endete mit 20, 20 und 15 Punkten und den Plätzen 1, 1 und 3. Beim Verlassen wurden Gastzugang und Raumidentität des Tabs entfernt.

Beim Test mit bestehendem Konto lud die Testumgebung nach einer Inhaltsänderung zuerst eine zweite Instanz des Kartensatzes. Der Test nutzt jetzt den Sprachlader der laufenden App. Beide Wege wurden danach erfolgreich wiederholt.

## Nachweise und Grenzen

| Prüfung | Beobachtung |
|---|---|
| Vitest | 2.169 Tests in 199 Dateien bestanden. Nach den letzten Korrekturen der deutschen Karten zusätzlich 51 einschlägige Tests bestanden, im Gesamtergebnis bereits enthalten. |
| Lokale Datenbank | 33 Tests bestanden. Unter anderem Platzbindung, kein Hostzugriff für Gäste, Verlassen, Sperre und Wechsel der Einladung. |
| Lokale Spiele | 23 deutsche Einstiege bei 390 × 844 ohne gemeldeten horizontalen Überlauf oder Laufzeitfehler. 46 Starts bei Mindest- und Höchstbesetzung bei 320 Pixeln Breite mit Wechsel von Englisch auf Arabisch. Fake or Fact nach der letzten Layoutänderung erneut mit zwei und zwanzig Spielern geprüft. |
| Controller und TV | D04, G03, G04 und T-4 bestanden. Getestet wurden Abschluss, Wiederverbindung nach Neuladen, zwei TVs und gemeinsame Countdown-Ziffern. Separates Finale in 1280 × 720 und 1920 × 1080 bestanden. |
| Browser | This or That mit Konto fünf Runden, mit Browsergast zweimal fünf Runden. Karten und Text bei 320 × 568, 390 × 844 und 768 × 1024 geprüft. Regulärer GamesHub für den Browsergast, QA-Router für die übrigen Rollen. |
| Build und statische Prüfung | Produktionsbuild und TypeScript bestanden. ESLint über 65 geänderte Skript- und TypeScript-Dateien mit 0 Fehlern und 19 Warnungen zu React-Exports und Hook-Abhängigkeiten. |
| Testumgebung | Separater Paketbaum auf Laufwerk D wegen geringem Platz auf C. Lokaler Chromium mit Puppeteer, lokaler SQL-Test über PGlite und nachgebildete Auth- und Echtzeitdienste. Einzelne Prüfungen wurden gezielt wiederholt. |

## Vor einer Freigabe

1. Die [Migration für Gastplätze](../../supabase/migrations/20261228180000_party_browser_guests.sql) zuerst in der Testumgebung anwenden. Erst die Migration stellt den neuen Gastzugang bereit. Web-App, Host und TV gemeinsam aktualisieren. Das Verhalten älterer Clients überprüfen.
2. Mit iOS und Android per Kamera scannen, App-Wechsel, geschlossenen Tab, Mobilfunkwechsel, Geräte-Ruhezustand und echte Fernseher prüfen. Ein Gastplatz ist an den Tab gebunden. Ein geschlossener Tab kann einen Platz zurücklassen, den die Spielleitung entfernen muss.
3. Die Einladung wie einen Zugang behandeln. Wer eine gültige Einladung besitzt, kann einen eigenen Platz anfragen. Der Server prüft den Platznachweis, speichert dessen Hash und entfernt Konto-IDs aus der Gastansicht. Eine Sperre erneuert den Einladungswert für die Gruppe. Weitergabe von QR-Fotos, produktive Zugriffskontrollen, Anfragelimits, Telemetrie und Vertraulichkeit zwischen den Geräten vor dem Rollout gesondert beurteilen.
4. Die erste Prüfung führte noch 22 Paketmeldungen im Produktionsbaum, davon drei hohe. Die offenen Szenarien G01 und G02 betreffen die erste TV-Kopplung per QR und den Ablauf eines Kopplungscodes. Der getestete Gäste-QR setzt ein bereits verbundenes TV voraus. X01, F10 und F11 betreffen TV-Reaktionen, manuelle Pause und ausbleibende Eingaben. Diese fünf Fälle bleiben offen.
5. Als nächste Produktentscheidung bietet sich eine Vorschau des nächsten Spiels für alle an, während der Host die Liste sortiert. Der Nutzen lässt sich an der Zeit vom letzten Beitritt bis zum Start und an der Zahl der Rückfragen zur Bedienung messen.
