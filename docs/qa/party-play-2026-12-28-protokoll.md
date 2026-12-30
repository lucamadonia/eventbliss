# Testprotokoll vom 28. Dezember 2026

Die Szenarionamen stammen aus dem Testprogramm. Die Spalten zeigen den ersten und letzten Lauf pro Kennung. Ein erfolgreicher Wiederholungslauf weist nur den beschriebenen Ablauf nach. „Offen“ bezeichnet fehlende Prüfschritte, „Vertagt“ einen im Testprogramm zurückgestellten Fall.

## Party, Beitritt und TV

| Test | Ablauf | Erster Lauf | Letzter Lauf | Läufe |
|---|---|---|---|---|
| A01 | Scan → "Wer bist du?" ≤ 3 s after app start (signed in) | Bestanden | Bestanden | 1 |
| A03 | Signed out → login → continues into the join without re-scan | Bestanden | Bestanden | 1 |
| A05 | Already in another party → "Party wechseln?", old one left cleanly | Bestanden | Bestanden | 1 |
| A06 | Code typed manually → same as scan | Bestanden | Bestanden | 1 |
| A07 | Party full (12) → clear message, no half join | Bestanden | Bestanden | 1 |
| A08 | Party ended → "Diese Party ist vorbei" + own party | Bestanden | Bestanden | 1 |
| A09 | Old app version (min_client) → update hint with store link | Bestanden | Bestanden | 1 |
| A10 | Join during a running game → "Ab der nächsten Runde dabei" | Bestanden | Bestanden | 1 |
| A12 | Create with / without playing → role correct in lobby and on TV | Bestanden | Bestanden | 1 |
| B01 | Claim free 🔁 seat → points/profile kept, TV 🔁→📱 | Bestanden | Bestanden | 1 |
| B02 | Two devices claim the same seat at once → exactly one wins, other sees seat_taken | Bestanden | Bestanden | 1 |
| B03 | Wrong seat → "Das bin ich nicht" gives it back, nothing lost | Bestanden | Bestanden | 1 |
| B04 | Claim during a game → pending, completed after the round | Bestanden | Bestanden | 1 |
| B06 | Same account on a second device → "Auf dieses Handy wechseln?" | Bestanden | Bestanden | 1 |
| B07 | App restarted → own seat restored automatically | Bestanden | Bestanden | 1 |
| B07b | Member re-opens the invite link (re-scan / app via link) → straight back to own seat | Bestanden | Bestanden | 1 |
| B08 | Host recalls a 📱 seat → phone: "Du spielst jetzt am Host-Handy" | Bestanden | Bestanden | 1 |
| B09 | No 🔁 seats → "Wer bist du?" skipped | Bestanden | Bestanden | 1 |
| B10 | Only one 🔁 seat → still a choice, no auto-assignment | Bestanden | Bestanden | 1 |
| B11 | "Ich finde mich nicht – neu anlegen" despite free seats → new seat, guests untouched | Bestanden | Bestanden | 1 |
| B12 | New name similar to a free seat → "Bist du Max?" yes takes over, no creates new | Bestanden | Bestanden | 1 |
| B13 | Create new in a full party → "Party voll – übernimm einen Platz" | Bestanden | Bestanden | 1 |
| C01 | Change name/avatar/colour → TV + all phones ≤ 1 s | Fehler | Bestanden | 2 |
| C02 | Profile change during a game → locked with hint | Bestanden | Bestanden | 1 |
| C03 | Validation: empty, spaces, >24, emoji, RTL; TV renders correctly | Bestanden | Bestanden | 1 |
| C06 | Host edits guest profile (ok); host cannot edit a 📱 profile | Bestanden | Bestanden | 1 |
| D01 | Host plays / does not play → marked on TV + lobby; guests shown either way | Bestanden | Bestanden | 1 |
| D04 | End party → TV finale, all phones → closing screen | Bestanden | Bestanden | 1 |
| D05 | Kick from lobby / player leaves → points archived, tactful notices | Bestanden | Bestanden | 1 |
| E01 | Not all ready → start disabled, names of the missing | Bestanden | Bestanden | 1 |
| E02 | Player count does not fit → hint + next fitting game | Bestanden | Bestanden | 1 |
| E03 | Brew includes both guests on the host phone alongside a remote player | Fehler | Bestanden | 2 |
| E04 | Brew starts with host and two guests sharing one phone | Fehler | Bestanden | 2 |
| F01 | turns: guest is up → hidden handover, clock paused, TV hint | Fehler | Bestanden | 2 |
| F02 | sequential: 3 guests answer in turn, all answers count | Bestanden | Bestanden | 2 |
| F03 | secret: reveal/cover never visible without confirmation | Bestanden | Bestanden | 1 |
| F04 | Brew guest membership and score follow the registered shared-device policy | Fehler | Bestanden | 2 |
| F05 | 📱 player offline → pause; after 30 s host options | Bestanden | Bestanden | 1 |
| F06 | Host offline → everyone paused, no result loss | Bestanden | Bestanden | 1 |
| F07 | Abort → does not count, lobby, TV waiting room | Bestanden | Bestanden | 1 |
| F10 | Pause / resume → all clocks stop, deadlines move | Offen | Offen | 1 |
| F11 | Device hangs (no input > 30 s) → stuck_detected + host way out | Vertagt | Vertagt | 1 |
| F12 | Input after deadline (delayed device) → discarded, "zu spät" | Bestanden | Bestanden | 1 |
| F13a | Kick non-current player mid-game: this-or-that | Bestanden | Bestanden | 1 |
| F13b | Kick non-current player mid-game: fake-or-fact | Bestanden | Bestanden | 1 |
| F13c | Kick non-current player mid-game: flaschendrehen | Bestanden | Bestanden | 1 |
| F14 | Kick the player whose turn it is → turn skipped, no hang | Bestanden | Bestanden | 1 |
| F15 | Kick → too few players → abort / lobby choice, scores untouched | Bestanden | Bestanden | 1 |
| F16 | Kick + ban, player rescans → rejected; unban lets him back | Bestanden | Bestanden | 1 |
| F17 | Kick via TV remote vs lobby → same result, all devices ≤ 1 s | Bestanden | Bestanden | 1 |
| F18 | "Only this game" → stays in the party, back in the next game | Fehler | Bestanden | 2 |
| F19 | Kicked player held a key role (hochstapler) → role reassigned or round restarted | Bestanden | Bestanden | 1 |
| G01 | Pair TV by QR ≤ 10 s, phone language | Offen | Offen | 1 |
| G02 | Pairing code expired → TV renews; old link → "neu scannen" | Offen | Offen | 1 |
| G03 | TV reloads → reconnects by itself | Bestanden | Bestanden | 2 |
| G04 | Two TVs → identical display, in sync | Bestanden | Bestanden | 1 |
| G05 | "Startbild" called during the game → current state | Fehler | Bestanden | 2 |
| G06 | Secret info never on the TV (fake-or-fact answer, hochstapler role) | Bestanden | Bestanden | 1 |
| H03 | 800 ms latency + 5 % loss → playable, no ghost states | Bestanden | Bestanden | 2 |
| H03L | 800 ms latency only (no loss) → match completes | Bestanden | Bestanden | 1 |
| H04 | Deep link during a game → asks instead of leaving silently | Bestanden | Bestanden | 1 |
| H05 | All new Party-Play texts translated in 10 languages (static key check) | Bestanden | Bestanden | 1 |
| I01 | Local party after update keeps working (smoke) | Bestanden | Bestanden | 1 |
| I02 | Mixed party raises min_client; current client not blocked | Bestanden | Bestanden | 1 |
| P-this-or-that | Guests on the host phone (sequential): this-or-that — F01–F04, secrecy, T-1 | Bestanden | Bestanden | 1 |
| SMOKE | Harness smoke: host creates, phone joins, TV renders | Bestanden | Bestanden | 1 |
| T-1 | Scene change 6 devices + TV → skew ≤ 250 ms | Fehler | Bestanden | 3 |
| T-2 | One device with 800 ms latency → jumps in, ≤ 500 ms skew | Fehler | Bestanden | 4 |
| T-3 | Device clock 5 min wrong → server-time sync compensates | Bestanden | Bestanden | 1 |
| T-4 | Countdown T05 → all devices show the same number | Fehler | Bestanden | 3 |
| T-quickdraw-start | Schnellzeichner start reaches host, phone and TV within 250 ms | Fehler | Bestanden | 2 |
| X01 | Reactions in waiting phases → emoji flies over TV, max 1/s | Offen | Offen | 1 |

## Lokale Spielstarts

Bei 320 × 900 Pixeln prüft das Skript für beide Grenzen das lokale Spiel mit dem jeweiligen Kader. Es beginnt auf Englisch und wechselt für die Layoutprüfung auf Arabisch. Bei Pixeljagd und Close Enough sind die Testinhalte synthetisch.

| Spiel-ID | Minimum | Maximum | Beide Starts und Layouts |
|---|---:|---:|---|
| bomb | 2 | 20 | Bestanden |
| headup | 2 | 12 | Bestanden |
| taboo | 4 | 20 | Bestanden |
| category | 2 | 15 | Bestanden |
| this-or-that | 2 | 20 | Bestanden |
| hochstapler | 3 | 15 | Bestanden |
| wahrheit-pflicht | 2 | 20 | Bestanden |
| wer-bin-ich | 2 | 10 | Bestanden |
| flaschendrehen | 2 | 12 | Bestanden |
| emoji-raten | 2 | 20 | Bestanden |
| fake-or-fact | 2 | 20 | Bestanden |
| schnellzeichner | 2 | 10 | Bestanden |
| split-quiz | 4 | 30 | Bestanden |
| geteilt-gequizzt | 3 | 10 | Bestanden |
| story-builder | 2 | 20 | Bestanden |
| wo-ist-was | 1 | 10 | Bestanden |
| drueck-das-wort | 1 | 8 | Bestanden |
| ohrwurm | 2 | 20 | Bestanden |
| hitbuzzer | 2 | 20 | Bestanden |
| pixeljagd | 2 | 8 | Bestanden |
| closeenough | 2 | 8 | Bestanden |
| pantomime | 4 | 16 | Bestanden |
| brew | 2 | 8 | Bestanden |

## Offene Paketmeldungen aus dem Produktionsscan

Die 22 Zählungen der pnpm-Metadaten beziehen sich auf 16 unterschiedliche Hinweise. Der vollständige Scan mit Entwicklungswerkzeugen ist separat im Bericht ausgewiesen. Diese Liste enthält die vom Scanner betroffenen Paketversionen und direkte Verweise auf die Hinweise.

| Paket | Im Paketbaum | Einstufung | Sicherheitshinweis |
|---|---|---|---|
| glob | 13.0.6, 10.5.0, 11.1.0 | Mittel | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) |
| glob | 13.0.6 | Mittel | [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c) |
| i18next | 25.7.3 | Mittel | [GHSA-6jcc-5g8w-32mx](https://github.com/advisories/GHSA-6jcc-5g8w-32mx) |
| minimatch | 10.2.4, 9.0.9, 10.2.6 | Mittel | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) |
| minimatch | 10.2.4, 9.0.9, 10.2.6 | Mittel | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| protocol-buffers-schema | 3.6.0 | Mittel | [GHSA-j452-xhg8-qg39](https://github.com/advisories/GHSA-j452-xhg8-qg39) |
| react-router | 6.30.6 | Mittel | [GHSA-wrjc-x8rr-h8h6](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6) |
| react-router | 6.30.6 | Mittel | [GHSA-337j-9hxr-rhxg](https://github.com/advisories/GHSA-337j-9hxr-rhxg) |
| react-router | 6.30.6 | Mittel | [GHSA-7m2v-44vx-v55w](https://github.com/advisories/GHSA-7m2v-44vx-v55w) |
| react-router | 6.30.6 | Hoch | [GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) |
| semver | 7.8.1 | Mittel | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) |
| serialize-javascript | 6.0.2 | Hoch | [GHSA-5c6j-r48x-rmvq](https://github.com/advisories/GHSA-5c6j-r48x-rmvq) |
| serialize-javascript | 6.0.2 | Mittel | [GHSA-qj8w-gfj5-8c6v](https://github.com/advisories/GHSA-qj8w-gfj5-8c6v) |
| serialize-javascript | 6.0.2 | Niedrig | [GHSA-m5mm-p8h7-m29v](https://github.com/advisories/GHSA-m5mm-p8h7-m29v) |
| yaml | 2.6.0 | Mittel | [GHSA-48c2-rrv3-qjmp](https://github.com/advisories/GHSA-48c2-rrv3-qjmp) |
| zod | 3.25.76 | Hoch | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |
