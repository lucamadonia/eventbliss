# EventBliss · Kann eine Gruppe sofort losspielen?

**Aktualisierung** · Der [Nachtrag zum Spielabend](./party-show-2026-12-28.md) dokumentiert den inzwischen umgesetzten Browserbeitritt, die Gestaltung, Empfehlungen, TV und Revanche. Die folgenden Zahlen und offenen Produktfragen stammen aus der ersten Prüfung.

**Gameplay- und Designprüfung vom 28. Dezember 2026** · Arbeitsstand auf Basis von `e4b32b5` · Version 1.6.7

Mein Urteil lautet **gut genug für einen betreuten Spielabend mit Testgeräten, noch keine Freigabe für eine breite Veröffentlichung**. Die neue Abstimmung ist mit einem Tipp spielbar. Die wichtigste offene Produktfrage ist, ob eingeladene Gäste erst ein Konto brauchen sollen. Für eine Veröffentlichung fehlen vor allem echte Gerätetests, die Bewertung der offenen Paketmeldungen und eine belastbare Aussage zur Vertraulichkeit zwischen den Geräten.

Ich habe „Joyn“ als Beitritt zur Party und „TVMove“ als TV-Modus einschließlich Fernbedienung und Synchronisation verstanden. Die Messungen beziehen sich auf lokale Browserfenster. Eine etwaige Bewegungssteuerung wurde damit nicht geprüft.

[Alle geprüften Szenarien, Spielgrenzen und offenen Produktionshinweise](./party-play-2026-12-28-protokoll.md)

## 1 · Vom Screenshot zur bedienbaren Abstimmung

Auf dem Ausgangsbild konkurrierten die Buchstaben A und B, die Begriffe und zwei kleine „Wählen“-Zeilen. Ob man auf das Wort oder auf die kleine Zeile tippen sollte, war unklar. Die Punkte am unteren Rand erklärten weder die Teilnehmerzahl noch den Stand der Abstimmung.

| Spielsituation | Neue Lösung | Woran die Wirkung überprüft wurde |
|---|---|---|
| Erste Sekunde | „Deine Wahl“, Runde, Fortschritt, zwei große Motive. Die gesamte Karte reagiert. | Bei 390 × 844 Pixeln misst jede Karte ungefähr 351 × 272 Pixel. |
| Kleines Handy | Lange Antworten dürfen umbrechen. Motiv und Text teilen sich den verfügbaren Platz. | Bei 320 × 568 Pixeln passen beide Karten mit 288 × 164 Pixeln ins Bild. Auch das längste deutsche Paar nach gemeinsamer Zeichenzahl passt. |
| Tablet und TV | Die Optionen stehen nebeneinander. Die Zuordnung von Motiven und Farben bleibt erhalten. | Tablet mit 768 × 1.024 und TV mit 1.920 × 1.080 Pixeln geprüft. |
| Nach dem Tippen | Beim Senden erscheint ein Ladesymbol. Erst der bestätigte Spielstand zeigt den Haken. Bei fehlender Bestätigung ist nach 2,4 Sekunden ein erneuter Versuch möglich. | Die zweite Karte war nach bestätigter Wahl gesperrt. Der Host akzeptiert je Sitz und Runde nur eine Stimme. |
| Gemeinsames Handy | Bei der Übergabe bleibt die vorherige Wahl verdeckt. Ein eigenes Handy erhält auch bei weiteren Gästen am Host-Handy eine Bestätigung. | Übergaben mit mehreren lokalen Gästen und separaten Handys getestet. |
| Auflösung | Namen, Prozentbalken und das Ergebnis teilen sich die Farben der Karten. Nur der Host schaltet weiter. | Erste Runde mit zwei Stimmen für Hund und einer für Katze. Angezeigt wurden 67 und 33 Prozent. Nach fünf Runden stimmten die gespeicherten Werte 4, 5 und 5. |

Die neue Gestaltung betrifft **This or That** auf Handy, Tablet und TV, einschließlich Rückmeldung und Ergebnis. Die Lobby hat bei einer leeren Liste eine direkte Aktion „Spiel wählen“. Die übrigen Spiele behalten vorerst ihr Erscheinungsbild. Zehn eigene Illustrationen decken fünf Gegensatzpaare ab. Feuer und Blitz übernehmen die übrigen Begriffe. Die Zuordnung arbeitet aktuell über lokalisierte Wörter. Eine feste Motiv-ID pro Karte wäre für weitere Sprachen und mehrdeutige Wörter robuster.

Für dieses Spiel wurde die zusätzliche Eingabesperre nach dem synchronen Phasenwechsel von 1.200 auf 160 ms verkürzt. Die Sperre verhindert, dass der Tap auf „Weiter“ unmittelbar eine Stimme abgibt. Andere Spiele behalten die bisherige Dauer. Die CSS-Bewegungen berücksichtigen die Einstellung für reduzierte Bewegung. Das Testprogramm simuliert diese Einstellung. Die normale Animation und das haptische Gefühl sind noch am Gerät zu beurteilen.

Für die nächste Designrunde würde ich die Lesbarkeit und die großen Touchflächen auf alle Spiele übertragen. Die Figuren würde ich auf lockere Abstimmungen beschränken. Für „Hochstapler“ ist eine verdeckte Identitätskarte sinnvoller, für „Schnellzeichner“ eine freie Zeichenfläche. Auch der TV sollte je Spiel nur die Angaben zeigen, die der ganze Raum gerade braucht.

## 2 · Spielabläufe und Messungen

### This or That

| Variante | Besetzung | Beleg |
|---|---|---|
| Lokal an einem Gerät | 2, 4 und 20 Personen | Alle drei Rundenfolgen erreichten einen gespeicherten Verlauf. Der erste Lauf mit 20 Personen endete am 70-Sekunden-Limit des Prüfprogramms. Mit 215 Sekunden Budget lief er nach 316 automatisierten Klicks ohne registrierten Stillstand durch. |
| Joystick mit TV | Host und drei eigene Handys | Vier Einträge in der Wertung. Rückkehr in die Party geprüft. |
| Joystick mit TV und Übergabe | Mitspielender Host, ein Gast auf seinem Handy und zwei eigene Handys | Alle vier aktiven Sitze gewertet. |
| Moderation mit TV | Host setzt aus, vier Spieler am eigenen Handy | Genau vier Einträge. Keine zusätzliche Wertung für die Moderation. |
| Online-Raum | Vier Personen | Ergebnisbildschirm nach 60 automatisierten Aktionen. Dieser Modus hat keine Party-Gesamtwertung. |
| Kontrollierte Partie | Host, zwei Mitspieler und TV, fünf Runden | Tatsächliche React-Ansichten, festgelegtes Testdeck und definierte Mehrheiten. Gast öffnet den im TV-QR hinterlegten Pfad. Keine physische Kamera verwendet. |

Der gesonderte Abstimmungstest setzt für die Vergleichbarkeit dasselbe Paar in alle fünf Runden ein. Eine zweite Ausführung verwendet die längste deutsche Kombination. Die Variante mit langem Text wurde vor der letzten Aktualisierung indirekter Pakete geprüft.

### Reaktion und Verbindung

| Beobachtung | Messwert | Einordnung |
|---|---:|---|
| Eingeladener, angemeldeter Gast bis zur Sitzwahl | 596 ms | Einschließlich lokalem Modulladen 2.699 ms. Einzelmessung A01. |
| Profiländerung bis TV und andere Geräte | 563–668 ms | Im Test unter einer Sekunde. |
| TV nach Neuladen wieder mit Spielerliste verbunden | 1.923 ms | Letzter Lauf G03. |
| Gemeinsamer Spielstart mit sechs Handys einschließlich Host und einem TV | 85 ms Versatz | Grenzwert 250 ms. Erster Lauf unter Last 270 ms. |
| Ein Gerät erhält Nachrichten mit 800 ms Verzögerung | 277 ms Versatz | Im vorigen erfolgreichen Lauf 297 ms. Beide unter dem Grenzwert von 500 ms. |
| Countdown auf fünf Anzeigen | maximal 174 ms je Ziffer | Erster Lauf 258 ms. Probelauf und Wiederholung schwanken mit der Rechnerlast. |
| Schnellzeichner auf Host, Handy und TV | 29 ms Versatz im Wiederholungslauf | Erster Lauf 423 ms. Verbindliche P95-Aussagen brauchen mehr Messungen. |
| Uhr eines Geräts fünf Minuten vorgestellt | 201 ms Versatz | Die Uhrkorrektur wurde im simulierten Test sichtbar. |
| Variable Verzögerung bis 800 ms und 5 % konfigurierte Verlustwahrscheinlichkeit | Partie abgeschlossen | Die Geräte kehrten in die Party zurück. Die Verlustwahrscheinlichkeit bezieht sich auf verwerfbare Pakete. |

**Beim Spielstart gab es einen reproduzierbaren Fehler.** Ein langsames Handy fehlte in zwei Durchläufen beim gemeinsamen Start. Der Zustandsabruf konnte die neue Spielkennung bereits liefern, während die Countdown-Nachricht noch zur Lobby gehörte. Der Host wiederholt nun dieselbe Szene nach dem erfolgreichen Start unter der neuen Kennung. Der Zielzeitpunkt bleibt gleich und dieselbe Szene startet nicht zweimal. Der Test verlangt jetzt für jedes beteiligte Gerät eine Aufzeichnung. Ein guter Durchschnitt der übrigen Geräte kann eine fehlende Anzeige dadurch nicht mehr verdecken.

Die Timingwerte messen den Abstand zwischen den Anzeigen. Sie messen weder die physische Latenz eines TV-Panels noch die Zeit vom Fingertipp zum sichtbaren Bild. Die Werte stammen aus einzelnen lokalen Durchläufen auf einem gemeinsamen Rechner.

## 3 · Wie belastbar sind die Ergebnisse?

| Prüfung | Ergebnis | Grenze |
|---|---|---|
| Vitest | 2.164 bestanden, 199 Dateien | Einschließlich neuer Prüfung, dass die zweite Zustellung denselben Countdown beibehält. |
| Datenbank | 31 von 31 bestanden | PGlite mit lokalem SQL und simulierten Identitäten. |
| Browser-Szenarien | **67 bestanden, fünf offen bei 72 Kennungen und 90 Einträgen einschließlich Wiederholungen** | Je Kennung gilt der letzte Lauf. Selektive Wiederholungen, keine vollständige Wiederholung nach jeder Änderung. |
| Lokale Spiele | 23 Titel, jeweils kleinste und größte Besetzung. 46 von 46 Starts und Layoutprüfungen erfolgreich. | Englischer Start und arabische Rechts-nach-links-Ansicht. Dieser Durchlauf stammt aus dem früheren Arbeitsstand vor der visuellen Überarbeitung. |
| TypeScript und Web-Bundle | `pnpm typecheck` und Vite-Produktionsbuild einschließlich Service Worker bestanden | Keine Veröffentlichung, kein Prerendering und keine Erneuerung der Sitemaps im Prüflauf. |
| ESLint | 36 bearbeitete Skript- und TypeScript-Dateien mit 0 Fehlern und 11 Warnungen | Der frühere breite Scan über 1.721 Dateien ergab 618 Fehler und 246 Warnungen. Die Gesamtbasis ist weiterhin offen. |
| Designvergleich | Neun Ansichten auf 390 und 1.440 Pixel breiten Browserfenstern geprüft | Bilder aus dem Spieltest und das ursprüngliche Nutzerbild. Die Galerie ist eine Dokumentation. |

Die Tests liefen mit einer lokalen Datenbank, Testkonten und einer simulierten Echtzeitverbindung. Sie umfassen den Beitritt per Link oder Code, die Rückkehr aus einer simulierten Anmeldung, volle und abgelaufene Partys, konkurrierende Sitzübernahmen, Wiederbeitritt, Ausschluss, Spielabbruch, TV-Fernbedienung und zwei parallele Fernseher. Die Rollenprüfungen untersuchen konkrete Szenarien. Ein erfolgreicher TV-Test für „Fake or Fact“ und „Hochstapler“ bestätigt nur die dort geprüften Felder und Zeitpunkte.

### Welche Rückschlüsse sich aus den Fehlläufen ziehen lassen

- Bei Profiländerungen griff das Testprogramm noch auf die frühere Auswahl zu. Es bedient jetzt die vorhandenen Optionsfelder. Der Test für das TV-Startbild öffnet die tatsächliche Fernbedienung.
- „Brew“ akzeptiert Gäste auf dem Host-Handy. Die alten Prüfungen E03, E04 und F04 erwarteten, dass sie aussetzen. Die neue Erwartung folgt der Freigabe im Spielkatalog. F04 prüft zusätzlich die gespeicherte Wertung. Der frühere Ausschlussfall ist aktuell mit „Brew“ nicht mehr herstellbar.
- „Bombe“ hat bewusst keine geheime Übergabe. F01 prüft die verdeckte Übergabe mit „Fake or Fact“. Die neuen Abstimmungstests verwenden stabile Kartenschaltflächen als Ziel.
- Die Prüfungen für den gemeinsamen Start verlangen nun auch bei ungleichmäßiger Verbindung alle erwarteten Geräte. Die Zeitgrenzen sind unverändert.

### Was noch fehlt

**G01 und G02** prüfen die TV-Kopplung per QR und die Erneuerung eines abgelaufenen Kopplungscodes noch nicht. Der verwendete Test verbindet den TV über den Code. Das spätere Öffnen des Gäste-QR ist ein anderer Ablauf. **F10** hat keine bedienbare Teststrecke für manuelle Pause und Fortsetzen. **F11** ist für einen verbundenen, aber inaktiven Spieler zurückgestellt. **X01** hat keine ausführbare Prüfung für Publikumsreaktionen. Aus fehlenden Testmarkierungen lässt sich nicht zuverlässig schließen, welche Bedienung dem Nutzer tatsächlich zur Verfügung steht.

Die 71 Kernfälle wurden aufgerufen. Aus den zusätzlichen 46 Ausschlussvarianten und 23 Gastvarianten ist „P-this-or-that“ separat protokolliert. F14 verwendet außerdem die Prüfung für „Fake or Fact“ aus der Ausschlussmatrix. Bei F13a bis F13c schlossen „This or That“, „Fake or Fact“ und „Flaschendrehen“ nach einem Ausschluss ohne Punkte für den entfernten Sitz ab. Auch die Kombination sämtlicher Spielmodi, Sprachen und Spielerzahlen ist offen. Der Fokus lag auf der gezeigten Abstimmung und den gemeinsamen Partyabläufen. Andere Teile von EventBliss wie Buchungen, Bezahlung und Verwaltung sind nicht vollständig durchgeklickt worden. Es wurde kein physisches Android-Gerät erkannt. iOS, Android, echte Fernseher, Kamera, Haptik und reale Supabase-Verbindungen bleiben offen.

## 4 · Sicherheit und Betrieb

### Paketstand

| pnpm-Prüfung | Kritisch | Hoch | Mittel | Niedrig | Gesamt |
|---|---:|---:|---:|---:|---:|
| Produktionsabhängigkeiten vorher | 6 | 87 | 62 | 14 | 169 |
| Produktionsabhängigkeiten jetzt | 0 | 3 | 18 | 1 | 22 |
| Einschließlich Entwicklungsabhängigkeiten jetzt | 0 | 24 | 30 | 1 | 55 |

Das sind die Zählungen der pnpm-Metadaten. Die 22 aktuellen Zählungen im Produktionsbaum verweisen auf **16 unterschiedliche Sicherheitshinweise**. Auch Build-Werkzeuge stehen in diesem Projekt unter Produktionsabhängigkeiten. Die Zahlen allein belegen keine Ausnutzbarkeit in der installierten App. Der vollständige Scan schließt die Produktionsabhängigkeiten ein. Die Zeilen dürfen nicht addiert werden.

Die im ersten Scan kritischen Hinweise zu [Capacitor Android und iOS](https://github.com/advisories/GHSA-rvm3-566m-v7fv), [Vite](https://github.com/advisories/GHSA-p4f5-76q4-ffq7), [tar](https://github.com/advisories/GHSA-23hp-3jrh-7fpw), [protobufjs](https://github.com/advisories/GHSA-xq3m-2v4x-88gg) und [cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) erscheinen im aktualisierten Stand nicht mehr. Aktualisiert wurden unter anderem Capacitor auf 8.7.2, Vite auf 6.4.6, Vitest auf 4.1.12 und DOMPurify auf 3.5.2. Vite bindet im Standardbetrieb nur an 127.0.0.1. Die expliziten Live-Reload-Befehle für Geräte verwenden weiterhin den externen Host-Schalter.

**Drei hohe Hinweise im Produktionsbaum verdienen eigene Änderungen mit Abnahmetests.**

| Paket und Einordnung | Empfohlener nächster Schritt | Abnahme vor Freigabe |
|---|---|---|
| [React Router 6.30.6](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) betrifft die Routenverarbeitung. | Migration auf eine gepatchte Version ab 7.18.3 vorbereiten. | Einladungen im Kaltstart, Anmeldung mit Rücksprung, gemischte Geräte, Zurück-Geste und alle geschützten Routen. |
| [Zod 3.25.76](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) betrifft die Verarbeitung großer Datenmengen. | Auf einen korrigierten Stand ab 4.6.6 migrieren und Größenbeschränkungen an den Eingängen prüfen. | Bisher gespeicherte Spielstände, Importformate und Fehlermeldungen mit gültigen und ungültigen Testdaten vergleichen. |
| [serialize-javascript 6.0.2](https://github.com/advisories/GHSA-5c6j-r48x-rmvq) liegt hier im Pfad über Workbox und das Terser-Plug-in. | PWA-Werkzeugkette gemeinsam aktualisieren. Für diesen Hinweis ist 7.0.3 die erste korrigierte Version. Weitere Hinweise derselben Bibliothek mitprüfen. | Neubau, Offline-Start, Update einer vorhandenen Installation und Cache-Wechsel. |

Die restlichen hohen Hinweise des Gesamtscans betreffen auch XML- und Bildwerkzeuge sowie DOM-Hilfsbibliotheken. Den Wechsel auf neue Hauptversionen von Router und Validierung habe ich nicht automatisch vorgenommen. Beides greift weit über den Spielbereich hinaus. Für indirekte Abhängigkeiten wurden Versionsvorgaben in `package.json` ergänzt. Besonders die neue CLI-Zuordnung unter `@capacitor/assets` sollte beim nächsten regulären Update entfernt werden, sobald das Werkzeug selbst eine passende Version verwendet.

### Schutz der laufenden Party

- **QR-Ziel eingeschränkt.** Der TV akzeptiert für die Einladung die öffentliche EventBliss-Adresse oder den eigenen Web-Ursprung mit exakt passendem Spielmodus und sechsstelliger Raumkennung. Bei abweichendem Ziel erscheint nur der Code. Der lokale QR zum Aktivieren der Handys bleibt für lokale Partys reserviert.
- **Sitz und Punktestand.** Die Datenbanktests decken Rechte des Hosts, Teilnehmerbindung, Wiederholung einer Wertung, abgelaufene Partys, Premium-Berechtigung, verspätete Beitritte und den Platzwechsel ab. Eine neue Prüfung deckt den Austritt während der Partie und den Erhalt der übrigen Wertung ab.
- **Wahlgeheimnis.** Der Fernseher erfährt bis zur Auflösung, wer bereits abgestimmt hat. Der allgemeine Spielzustand zwischen den Handys enthält weiterhin die Einzelentscheidungen. Die Anzeige allein bietet damit keine vertrauliche Wahl zwischen den Clients. Vor einem Versprechen wie „anonym abstimmen“ sollten Gäste ihre Wahl ausschließlich an den Host übermitteln. Andere Geräte benötigen vor der Auflösung nur den Teilnahmestand und eine persönliche Quittung. Das erfordert eine kompatible Umstellung für ältere App-Versionen.
- **Grenze der Prüfung.** Lokale Funktionstests und Paketprüfung ersetzen keine Prüfung der produktiven Rechte, Cloud-Konfiguration oder Lieferkette. Keine produktiven Daten verändert und keine externen Angriffstests durchgeführt.

### Technische Reproduzierbarkeit

Die aktualisierten Pakete wurden wegen sehr wenig freiem Platz auf C in einer separaten Arbeitskopie auf D geprüft. Die Paketdatei und das Lockfile sind bytegleich mit dem übergebenen Stand. Der lokale `node_modules`-Ordner im ursprünglichen Projekt enthält weiter den früheren Stand. Für die nächste reguläre Installation ist `pnpm install --frozen-lockfile` vorgesehen. Die Lockfile-Prüfung lief offline. Die 16 Android- und 15 iOS-Paketpfade wurden gegen den installierten Baum geprüft. Capacitor meldete 8.7.2, das Asset-Werkzeug öffnete nach dem Wiederaufbau des nativen Bildmoduls seine Hilfe. Native Synchronisation, Signierung, Installation, App-Store- und TestFlight-Veröffentlichung wurden nicht ausgeführt.

Der Vite-Build erzeugte einen Service Worker mit 876 vorab erfassten Einträgen und rund 19,8 MiB. Das größte JavaScript-Bündel „EventDashboard“ misst unkomprimiert rund 1,81 MB. Die Größen sind ein Anlass, den realen Netzwerkbedarf eines Beitritts separat zu messen. Sie entsprechen nicht automatisch der beim Beitritt übertragenen Datenmenge.

## 5 · Was EventBliss von etablierten Spielen übernehmen kann

Der Vergleich bezieht sich auf öffentlich dokumentierte Spielabläufe. Er liefert Ideen für Experimente. Ein Ranking nach Umsatz oder Nutzung wurde nicht erhoben.

| Referenz | Beobachtung | Konkreter Vorschlag und Messgröße |
|---|---|---|
| [Jackbox · Beitritt](https://support.jackboxgames.com/hc/en-us/articles/15794759479959-How-do-I-join-a-game) | Der Browser eines Gastes reicht zum Mitspielen. | Den eingeladenen Gast nach einem Scan nur noch nach seinem Namen fragen. Den Anteil der Gäste messen, die bei der ersten Einladung tatsächlich eine Stimme abgeben. |
| [AirConsole · Smartphone als Controller](https://www.airconsole.com/info) | Der große Bildschirm ist die gemeinsame Spielfläche. Das Handy ist die Eingabe. | Pro Spiel eine konkrete Hauptaktion auf dem Telefon. Bei einer Testgruppe messen, wie viele Menschen ohne Erklärung den ersten Zug schaffen. |
| [Kahoot · Live-Spiele moderieren](https://support.kahoot.com/hc/en-us/articles/360039900153-Tips-for-hosting-a-live-game) | Mehrere Spiele lassen sich bündeln und nach dem Podium wiederholen. | Nach dem Ergebnis „Revanche“ und „Nächstes Spiel“ für dieselbe Gruppe anbieten. Zeit vom Ergebnis bis zur ersten neuen Aktion messen. |

### Priorisierte Vorschläge für die Produktbesprechung

**P0 · Vor einer größeren Veröffentlichung**

1. Die drei hohen Paketmeldungen einzeln bearbeiten. Dazu den vollständigen Build, die Einladungslinks, das Wiederaufnehmen einer alten Sitzung und das PWA-Update wiederholen. Den aktuellen Mobilstand neu bauen und auf echten Geräten installieren.
2. Die gemeinsame Zeitplanung auf einem iPhone, einem Android-Handy, einem zweiten Host und einem TV im selben WLAN sowie über Mobilfunk prüfen. Je 20 Starts aufzeichnen. Vorgeschlagenes Ziel ist ein Versatz von höchstens 250 ms bei mindestens 95 % der normalen Starts. Sperrbildschirm, App-Wechsel, TV-Neuladen und Host-Abbruch gehören in denselben Test.
3. Den Unterschied zwischen einer verdeckten Bildschirmanzeige und einer vertraulichen Wahl beheben. Bei den Gastgeräten vor der Auflösung nur die notwendige Bestätigung zulassen. Einen Test mit einem alten und einem neuen Client ergänzen.

**P1 · Der größte Gewinn für den ersten Abend**

4. Einen Browser-Gastzugang zunächst nur für private Einladungen testen. Der Host bleibt angemeldet. Jeder Gast erhält einen serverseitig auf diese Party begrenzten, widerrufbaren Platz. Beim Partyende verfällt er. Die bestehende Kontoprüfung bleibt bis zu einer solchen Umsetzung bestehen. Als erstes Ziel würde ich eine mittlere Zeit von unter 20 Sekunden vom Scan bis zur spielbereiten Person setzen.
5. Die Lobby auf einen Blick verständlich machen. Eine leere Playlist ist jetzt direkt bedienbar. Als Nächstes sollte der Host die konkrete Startblockade samt Aktion sehen, etwa „Noch eine Person fehlt“ plus Einladung oder „Alle bereit“ plus Spielstart. Für den TV empfehle ich einen Scan-Test aus drei Metern mit sechs und zwölf Namen im Bild.
6. Den neuen Entscheidungsablauf in zwei weiteren Spielen erproben. Bei „Fake or Fact“ die Aussage zentral setzen und zwei eindeutige Antwortflächen verwenden. Beim „Hit Buzzer“ eine große Druckfläche mit eindeutigem Zustand für bereit, gedrückt und gesperrt testen. Erst nach fünf unmoderierten Spielgruppen entscheiden, welche Gestaltung sich auf die übrigen Titel übertragen lässt.

**P2 · Ein Grund für die nächste Partie**

7. Nach dem Finale eine Revanche mit denselben Plätzen, einer neuen Reihenfolge und noch nicht gespielten Karten anbieten. Ein optionaler Spielewechsel soll Namen und Platzbelegung erhalten.
8. Eine kurze Zusammenfassung des Abends aus bereits vorhandenen Spielwerten bilden, etwa die knappste Entscheidung und die längste gemeinsame Mehrheit. Eine Anzeige auf dem TV genügt für den ersten Versuch. Teilen nach außen braucht eine bewusste Aktion.
9. Für die Moderation einen wirklich synchronen Pausenmodus mit sichtbarem Fortsetzen anbieten. Bei ausbleibender Eingabe nur der Moderation eine Hilfe zeigen. Langes Nachdenken darf niemanden automatisch aus dem Spiel werfen.

### Meine Empfehlung zur Reihenfolge

Zuerst die offenen Freigabepunkte absichern. Danach würde ich den **Gastbeitritt ohne Kontozwang für eingeladene Mitspieler** vor weiteren Illustrationen priorisieren. Die Gäste müssen in die erste Partie gelangen, bevor sich das verbesserte Design auszahlt. Parallel bietet sich ein kleiner Designtest mit „Fake or Fact“ und „Hit Buzzer“ an.

Die beiden Entscheidungen für das Gespräch sind der gewünschte Zugang für spontane Gäste und die visuelle Richtung. Ich empfehle große, gut sichtbare Aktionen in jedem Spiel und einen eigenen Charakter pro Spieltyp. Die bunten Figuren passen zu schnellen Abstimmungen. Für Geheimrollen würde ich eine ruhigere Darstellung wählen.

## 6 · Prüfungen wiederholen

Die folgenden Befehle setzen den aktualisierten pnpm-Paketbaum und einen verfügbaren lokalen Chromium-Browser voraus. Für die Browserprüfungen wird die isolierte QA-Konfiguration ohne produktives Backend verwendet.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd typecheck
node node_modules/vitest/vitest.mjs run --maxWorkers=3
pnpm.cmd run test:db
pnpm.cmd exec vite build
pnpm.cmd audit --prod
pnpm.cmd audit
```

Den Testserver in einem separaten Terminal starten. Standardmäßig lauscht er auf 127.0.0.1 und Port 5186.

```powershell
node node_modules/vite/bin/vite.js --config scripts/qa/party-play-vite.config.ts --strictPort
```

Anschließend die gewünschten Strecken ausführen. Die Umgebungsvariable `QA_PARTY_OUT` steuert den Zielordner der Berichte. Für mehrere Ansichten getrennte Ausgabeordner verwenden.

```powershell
node scripts/qa/party-play-browser.mjs --scenario 'SMOKE,A*,B*,C*,D*,E*,F*,G*,H*,I*,T-*,X*,P-this-or-that' --viewport 390x844
node scripts/qa/party-play-modes-matrix.mjs --mode controller --games this-or-that --counts typical --budget 70
node scripts/qa/party-play-modes-matrix.mjs --mode online --games this-or-that --counts typical --budget 70
$env:QA_PARTY_OUT = 'scripts/tmp/party-play/standard'
node scripts/qa/duel-browser.mjs
$env:QA_PARTY_OUT = 'scripts/tmp/party-play/long'
$env:QA_DUEL_LONG = '1'
node scripts/qa/duel-browser.mjs
Remove-Item Env:QA_DUEL_LONG
```

Die lokale Spielmatrix verwendet einen eigenen Testserver mit `scripts/qa/games-matrix.config.ts` auf Port 5184. Dann sind folgende Prüfungen möglich.

```powershell
node scripts/qa/game-roster-matrix.mjs
node scripts/qa/party-play-modes-matrix.mjs --mode local --games this-or-that --counts min,typical,max --budget 215
```
