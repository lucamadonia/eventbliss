# EventBliss · Einstieg und Spieleabend

Lokale Prüfung vom 29. Dezember 2026. Grundlage war das im Chat beschriebene Konzept. Die dort benannte PDF und die ursprüngliche HTML-Demo waren nicht verfügbar. Die separate lokale Vorschau „EventBliss-Spieleabend.html“ verwendet den Planer aus diesem Arbeitsstand sowie acht Aufnahmen der getesteten Oberfläche.

## Was sich für Gäste und Gastgeber ändert

| Situation | Verhalten | Grenze |
| --- | --- | --- |
| Erste Nutzung der App | Vier direkte Einstiege zum Planen, Spielen, Beitreten und Entdecken. Der Rundgang ist freiwillig. Das Plus öffnet die bisherigen Schnellaktionen. | Die öffentliche Website behält ihre eigene Startseite. |
| Feier in Aussicht | Die nächstgelegene aktive Feier mit Datum steht oben. Bei gleichem Datum haben eigene Veranstaltungen Vorrang. Die Quote zählt bestätigte Zusagen aus den sichtbaren Teilnehmerdaten. | Der Balken zeigt Zusagen. Einen belastbaren Prozentsatz für die gesamte Planung gibt es hier noch nicht. |
| Kurze Pause am Veranstaltungstag | Für Gastgeber prüft die App den heutigen Ablauf beim Aufruf und alle 30 Sekunden, solange die Startseite geöffnet ist. Bei zwei bis zwölf Zusagen und bis zu 90 Minuten bis zum nächsten Termin kann ein passender Spielvorschlag erscheinen. | Lokale Gerätezeit und gespeicherter Zeitplan. Zusagen sind nur ein Ausgangswert. Die tatsächliche Gruppe ist im Planer änderbar. Es werden keine Termine verschoben. |
| Laufende Party | Die Startseite zeigt zuerst die Party mit Gruppengröße, Spiel, Folgeeintrag und bestätigter TV-Verbindung, soweit verfügbar. Weiterspielen führt zur passenden Lobby. | Ein lokaler Entwurf ohne Gruppe und ohne Plan verdrängt die Startseite nicht. Die Wiederaufnahme der Party stellt keine beliebigen Spielzüge wieder her. |
| Gemeinsames Handy | Unter „Spiele finden“ ergeben Größe, Stimmung und Dauer eine bearbeitbare Liste. Für neue Gruppen gibt es umbenennbare Platzhalter. Vorhandene Namen bleiben bestehen. Der Start erfolgt bewusst erst nach der Vorschau. | Bis zwölf Plätze. Für größere lokale Gruppen steht jeder Platz für ein Team mit einer gemeinsamen Entscheidung pro Zug. 14 Personen ergeben fünf Teams, 16+ ist eine Sammeloption mit sechs Teams. |
| Joystick-Lobby | Solange die Liste leer ist, verwendet der Planer die aktuellen Mitglieder, die Rolle des Gastgebers und gemeinsam genutzte Handys. Gültige Pläne schließen niemanden aus. | Der Raum hat weiterhin maximal zwölf Plätze. Bestehende Listen werden bei einem Beitritt nicht automatisch überschrieben. |
| QR-Einladung | Ein vollständiger Link mit gültigem Gastschlüssel führt in App und Browser zur Namenseingabe. Der App-Scanner bewahrt das benötigte Fragment. Der Browserplatz wird in derselben Sitzung wiederhergestellt. | Ein sechsstelliger Code allein berechtigt nicht zum anonymen Beitritt. Dann wird der Weg zum vollständigen Link bzw. Scanner angeboten. Die Erstellung eines Joystick-Raums behält ihre bisherigen Kontovoraussetzungen. |

Die Empfehlungen beruhen auf kuratierten Listen für sechs Stimmungen, den Spielregeln im Katalog, den Freigaben, dem verbleibenden Zeitbudget und dem Zugang des Gastgebers. Die Liste enthält keine Duplikate. Individuelle Dauern sind Schätzungen, der Planer addiert sie vor dem Runden. Für freie Planung werden bis zu drei Spiele empfohlen. Ein Abend darf kürzer ausfallen, wenn weitere Spiele nicht zur Gruppe passen. Das Gerät kann auch ohne TV und ohne Joystick lokal spielen. Preise, Zahlungen und Abos blieben unverändert.

## Ergebnis der Prüfung

| Prüfung | Beobachtung |
| --- | --- |
| Vitest | 2.455 Tests in 203 Dateien bestanden. Zusätzlich 54 gezielte Tests für Sprachen, Einladungen und Gastgeberlogik bestanden. |
| Regeln | 900 Kombinationen lokaler Gruppen und 1.056 Raumkonstellationen innerhalb der automatisierten Tests. Geprüft wurden unter anderem verfügbare Zeit, Zugang, Gruppengröße, geteilte Geräte, ausgeschlossene Personen und ausgeblendete Spiele. Auch ein leerer Vorschlag bei fehlender Eignung ist korrekt. |
| Build und statische Prüfung | TypeScript und Vite-Produktionsbuild bestanden. ESLint über 142 geänderte Skript- und Quelldateien ergab 0 Fehler und 65 Warnungen. Der Build meldet unter anderem große Pakete und Warnungen von Drittbibliotheken. |
| Browser mit lokalem PGlite und simuliertem Echtzeitkanal | 320, 390 und 768 Pixel. Acht, neun und vierzehn Personen, Teamliste und Wiederaufnahme. Acht von zehn Zusagen, zunächst zwölf Minuten bis zum Essen mit „This or That“ für etwa sieben Minuten. 20 Minuten zusätzliche Zeit führten zu mehr Vorschlägen. |
| Getrennte Browsersitzungen | Einladung vom TV über das Eingabefeld des Scanners. Ein Gast ohne Konto behielt nach unterbrochenem Neuladen und erneutem Verbindungsversuch seinen Platz. Die offene Planung reagierte auf ein, zwei und drei Mitglieder. |
| TV-Ausfall | Die Gruppe konnte während des simulierten Ausfalls den Plan veröffentlichen. Die Anzeige wechselte nach rund 41 Sekunden. Das entspricht der Toleranz von drei 15-Sekunden-Intervallen seit dem letzten Signal. Der TV erhielt nach dem Wiederladen wieder die Lobby, die gemeinsame Liste blieb erhalten. |
| Gemeinsame Abstimmung | „This or That“ mit TV, Host, Browsergast und weiterem Teilnehmer. Fünf Runden und Revanche mit getrennten Wertungen, anschließend Verlassen und Entfernen der lokalen Gastplatzdaten. |
| Gebaute App | Chromium mit simulierter Capacitor-Plattform. Deutscher Android-Einstieg, arabischer und französischer iOS-Einstieg, deutscher Browserbeitritt. Schnellaktionen, Planer, Bereitschaft und direkter Link überprüft. Altlinks separat bei 320 und 390 Pixeln geprüft. |
| Eigenständige Vorschau | Die lokale HTML-Datei wurde im Browser geöffnet. Es wurden 336 Kombinationen aus sieben Größen, vier Zeitfenstern, sechs Stimmungen und zwei Zugängen sowie alle acht Aufnahmen geprüft. Nur der Planer ist interaktiv. |

Für die lokale Validierung wurde wegen des knappen Speicherplatzes auf C eine Arbeitskopie auf D mit den Projektabhängigkeiten verwendet. Der Hash-Abgleich über 160 geänderte Quell-, Skript- und Testdateien ergab keine Unterschiede. Es gab keinen Rollout, keine Änderung an Produktivdaten und keine echten Einladungen.

## Was als Nächstes zählt

1. **Echte Geräte vor Freigabe.** Je ein iPhone und Android-Gerät mit und ohne installierte App, Kamera, Universal Link, App-Wechsel, Gerätesperre, WLAN-Wechsel und realem TV testen. Dieselbe Person muss nach der Rückkehr genau einen Platz behalten. Auch der serverseitige Gastzugang muss in der Zielumgebung vorhanden sein.
2. **Verbindungsstatus schneller erklären.** Nach einem ausbleibenden TV-Signal zunächst „Verbindung wird geprüft“ anzeigen. Die bisherige Toleranz für einen endgültigen Wechsel kann bestehen bleiben. Ein TV-Ausfall darf den Abend nicht stoppen.
3. **Private Stimmungsabfrage.** Nach der Runde vier freiwillige Antworten anbieten. Nur das Gruppenergebnis zur nächsten Empfehlung nutzen, Einzelantworten weder auf dem TV noch im Rückblick zeigen. Vor dem Austausch eines bereits geplanten Spiels entscheidet der Gastgeber.
4. **Spiele aus Einladungen und Rückblicke.** Zuerst eine freiwillige Mehrheitsfrage mit gemeinsamer Auswertung umsetzen. Vor dem Teilen eines Rückblicks Namen und Ergebnisse einzeln abwählbar machen. Vorlagen, Designwelten und ein befristeter Party-Pass sind getrennte Produktentscheidungen.

## Wiederholen

- Die Regeltests liegen in `tests/games/smart-host.test.ts` und `tests/games/party-deep-links.test.ts`.
- Für die lokale Mehrgeräteprüfung den vorhandenen QA-Server mit `scripts/qa/party-play-vite.config.ts` und Testkonfiguration starten. `QA_PARTY_URL` bezeichnet dessen lokale Adresse. Danach `node scripts/qa/smart-host.mjs` und mit `QA_BROWSER_GUEST=1` auch `node scripts/qa/duel-browser.mjs` ausführen.
- Für den gebauten Stand die lokale Vite-Vorschau als `QA_ORIGIN` setzen und `node scripts/qa/smart-entry.mjs` sowie `node scripts/qa/controller-web-fallback.mjs` ausführen.

Die früheren Einzel- und Partyspielprüfungen stehen im [Prüfbericht zu den Spielmodi](party-dependencies-2026-12-29.md). Die neue Prüfung konzentriert sich auf die geänderten Einstiege und ihre Übergänge. Sie ersetzt weder den Gerätetest noch eine umfassende Sicherheitsprüfung.
