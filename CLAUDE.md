# CLAUDE.md

Projekt: **The Economy of the Year 1267**, Browser-Port eines QBasic-Spiels, das Dani 1998 mit 12 Jahren geschrieben hat.
Das Original liegt in `reference/ECONOMY.BAS` (nur lesen, nicht ändern).

## Zusammenarbeit

Wie Dani und Claude allgemein zusammenarbeiten (Sprache, Arbeitsweise, Git, Notizen), steht in Danis privatem Repo `claude-collaboration` und wird über `~/.claude/CLAUDE.md` in jeder Sitzung geladen. Hier nur, was dieses Projekt betrifft:

* **Spielfelder ansehen mit `pls view`, nicht mit Wegwerf-Skripten.** So sehen Dani und Claude dieselbe Darstellung. Brauchst du eine Information, die die Ansicht nicht zeigt, erweitere `scripts/view.ts`, statt ein einmaliges Skript zu schreiben.
* Neue Werkzeuge (siehe "Wiederkehrende Handgriffe werden Werkzeuge") kommen mit einer kurzen Zeile unter "Befehle", Einzelheiten nach `docs/commands.md`.
* Code, Kommentare und Doku sind in diesem Projekt **deutsch** (historisch, sonst ist bei Dani alles Englisch). Kommentare erklären das Warum, so dass auch ein Mensch das Projekt warten kann.
* Das Projekt ist Danis Kindheitsprojekt. Er schätzt, wenn es sich so anfühlt, wie er es sich damals vorgestellt hat.

## Wann was lesen

Diese Datei wird bei jeder Anfrage mitgeladen, darum stehen hier nur Regeln und Verweise. Messwerte, Verworfenes und Einzelheiten gehören in die Dokumente.

| Wann | Datei |
|---|---|
| ein Befehl oder seine Optionen sind unklar | `docs/commands.md` |
| vor Änderungen an der KI (`src/ai/`) | `docs/ai.md` |
| Claudy weiterentwickeln, Partien gegen ihn auswerten | `docs/claudy.md` |
| Debug-Ansicht, Token, Aufzeichnungen, Spielstände | `docs/debug-view.md` |
| Spielregeln nachschlagen oder ändern | `docs/mechanics.md` |
| selber spielen, Duelle | `docs/play.md` |
| Balancing messen, Ideen dazu | `docs/balancing.md` |
| Weltwunder und Diamanten (2.0), Tore für alle Gebäude (3.0, geplant) | `docs/wonder-diamonds.md`, `docs/gates.md` |
| Siegbedingung mit Würsten und Gold (Richtfest, für 3.0) | `docs/wonder-feast.md` |
| Arbeiter: Zuständigkeiten, Sichtweite (Worker Update, geplant) | `docs/workers.md` |
| Version, Changelog, Release | `docs/versioning.md` |
| interessante Stellen als Token (`pls test` prüft ihr `chk`) | `docs/tokens.md` |

## Befehle

Task-Runner ist **pls** (`pls.yml`), `pls` allein zeigt alle Aufgaben. Argumente hängt man einfach an, ohne `--`. Alle Optionen: `docs/commands.md`.

```bash
pls install                    # Abhängigkeiten
pls check                      # typecheck + test, vor jedem Commit
pls typecheck                  # tsc --noEmit, strikt
pls test                       # Prüfungen, Regressionstest gegen test/golden.json, Rundlauf (ca. 15 s)
pls golden                     # neuer Sollstand, nur nach bewusster Verhaltensänderung
pls build / pls dev            # build/index.html, einmal oder bei jeder Änderung
pls simulate --stats 100       # Computer gegen Computer, Statistik (ca. 18 s; so wird gemessen)
pls simulate --map 7           # eine Partie mit Einzelheiten (--timeline: Absichten als Phasen)
pls simulate --claudy 300      # Turnier für Claudy (--after 300: Gegenprobe auf frischen Feldern)
pls simulate --state TOKEN     # bis zur Stelle eines Tokens (--replay DATEI: Aufzeichnung nachspielen)
pls view --state TOKEN         # Stelle ansehen, auch --map N --step S, --replay DATEI, --area z,s,z,s, --png BILD
pls play DATEI "go 12,40"      # Claude spielt selber (docs/play.md). Während der Partie kein view/simulate darauf
pls film DATEI                 # aus einer Aufzeichnung einen Film für den Browser, gleich nach der Partie
pls bench                      # Zeit je Spielschritt
```

Nach jeder Änderung mindestens `pls typecheck`. Bei Änderungen an Spiellogik oder KI zusätzlich `pls test`.
Bei einem **reinen Refactoring** muss `pls test` unverändert bestehen. Ändert man das Spielverhalten bewusst, sieht man sich die Folgen mit `pls simulate` an und speichert dann mit `pls golden`.

## Architektur in Kürze

Details stehen in `README.md`. Die wichtigsten Regeln:

* **Schichten:** `core/` (Screen) und `render/` kennen keine Spielregeln. `game/` kennt weder Browser noch KI. `ai/` benutzt nur die öffentlichen Aktionen aus `game/`. `ui/` verbindet alles. `main.ts` ist der einzige Ort mit DOM-Ereignissen.
* **Der Bildschirm ist der Spielstand.** Wie im Original erkennt das Spiel Bäume, Felsen, Gegenstände, Türen und Tore an Zeichen und Farbe (`Tiles`, `Glyph`, `Color`). Eingänge sind unsichtbare schwarze Buchstaben auf Schwarz (`Door` in `buildings.ts`). Gesperrte Zellen (`lock`) sind Fundamente.
* **Fester Zeitschritt.** Die App ruft `Game.update` immer mit `TIMING.STEP` (20 ms) auf, egal wie lange ein Bild dauert (Rest wird gesammelt, `App.advanceGame`). Nur so ist eine Partie mit gleichem Zufall auf jedem Rechner und in der Simulation identisch. Wer `update` mit anderen Schrittgrössen füttert, bricht die Nachspielbarkeit und den Regressionstest.
* **Spielzeit statt Uhrzeit.** `world.time` läuft nur in `Game.update(dt)`. Nie `performance.now()` oder `Date.now()` in der Spiellogik benutzen. Pause heisst: `update` nicht aufrufen.
* **Dieselben Aktionen für alle.** Mensch (`HumanController`), Computer (`ComputerBrain`) und Arbeiter (`WorkerBrain`) rufen `Actions` und `Builder` auf. Keine Sonderwege für die KI.
* **Wer das Spielverhalten ändert**, macht alte Tokens und Aufzeichnungen ungültig (ihre Prüfsummen zeigen es an). Filme laufen weiter.
* **Neuer Zustand** (auch Gedächtnis der KI) gehört in `game-state.ts` bzw. in `save()`/`load()`, sonst schlägt der Rundlauf-Test an.
* **Bildschirm nur über `Screen.put/restore/lock/clear` ändern**, sonst stimmen die mitgezählten Tabellen (`World.tally`, `Screen.look`) nicht mehr. Prüfungen (`CellMatch`) müssen rein lesend sein.
* **App:** Alle Spielschritte laufen über `App.step`, sonst fehlen Zwischenstände für den Zeitstrahl.
* **Gehirne** (`ComputerBrain`, `WorkerBrain`, `ClaudyBrain`) erben von `AiBrain` und entscheiden in `decide()`. Neue Entscheidungszweige setzen `this.intent`. Die KI legt nie etwas direkt vor einen Eingang (`putDown(unit, true)`).
* **Version** (`src/version.ts`): `APP_VERSION` (MAJOR.MINOR.PATCH) steht im Menü, in der Debug-Ansicht, in `package.json` und als oberste Überschrift in `CHANGELOG.md`; `GAME_VERSION` (nur MAJOR.MINOR) in Tokens (`game=`) und Aufzeichnungen. **Wann was hochgezählt wird und wie man veröffentlicht, steht in `docs/versioning.md`** (Faustregel: neuer Sollstand im Regressionstest = mindestens MINOR, nur Anzeige = PATCH). Ändert ein Commit etwas, das Spieler oder Mitentwickler merken, bekommt `CHANGELOG.md` eine Zeile (unter `## Unreleased`). Veröffentlicht wird nur mit `pls release`, das ruft Dani auf, nie Claude.
* **Neues Gebäude:** Eintrag in `BUILDINGS` und `B` (`buildings.ts`), Türverhalten in `Actions.enterDoor` (Buchstabe in `Door`), ggf. Spezialfall in `Builder.finish`. Bautaste = Index + 1.

## Regeln und Einschränkungen (wichtig)

* **Authentizität:** Nur Dinge, die ein 12-Jähriger in QBasic hätte machen können. Alles wird mit CP437-Zeichen im 80×25-Textmodus dargestellt, **keine Pixelgrafik** (z.B. sind Zäune echte `+ - |`-Zeichen). Neue Zeichen müssen im CP437-Zeichensatz existieren (`util/cp437.ts`).
* **Spielregeln unverändert lassen**, ausser Dani wünscht es ausdrücklich. Aktuelle Kosten (Holz/Stein): Schmiede 2/3, Burg 0/10 (bis 1.0: 1/5), Acker 2/1, Schweinestall 3/1, Metzgerei 3/2, Haus 3/2, Försterei 0/3, Werkstatt 2/1, Weltwunder 10/10 plus 2 Eisen (bis Version 1.0: 8/8 plus 4 Gold).
* **Zufall gehört zum Verhalten.** Er kommt nie direkt aus `Math.random`, sondern aus `world.random` (Typ `Random` in `util/random.ts`, Standard im Browser `Math.random`; `GameOptions.random` überschreibt ihn). Simulation und Test übergeben einen festen Zufall (`Rng.asRandom()`). `shuffle` mischt von Hand (Fisher-Yates), nicht mit `sort(() => random() - 0.5)`: Bei einem zufälligen Vergleich ruft jede Engine ihn anders oft auf, und Node und Browser liefen so auseinander. Die Zufallsaufrufe geschehen in fester Reihenfolge: `shuffle(PERSONALITIES)`, dann `shuffle(PRODUCTION_STEPS)` pro Spieler (auch für Menschen), später `wander` und Erzsuche. Wer die Reihenfolge ändert, ändert die Partien (der Regressionstest schlägt dann an). Das Gelände ist dagegen deterministisch (`Rng`, gleiche Spielfeld-Nummer = gleiche Karte).
* Geheimer Bonus: Im Menü "1998" tippen, dann baut Spieler 2 sein Haus für 1 Holz und 1 Stein. Bitte erhalten.
* Die Schrift (`src/render/font-data.ts`) stammt aus dem Linux-Kernel (`lib/fonts/font_8x16.c`, GPL-2.0). Deshalb steht das ganze Projekt unter GPL-2.0 (`LICENSE`, `package.json`). Neue Fremdcode- oder Schrift-Quellen müssen damit verträglich sein.

## Spielmechanik in Kürze

* Kette: Wasser → Acker (3× giessen) → Weizen → Schweinestall (ab 4 Schweinen im Gehege kommt eines heraus) → Schwein → Metzgerei → Wurst → Haus → Arbeiter. Wasser → Försterei → Setzling → nach 30 s Baum.
* Werkstatt: Holz → Picke (ein Schlag), Eisen → Eisen-Picke (bricht mit 1 zu 5), Diamant → Diamant-Picke. Schmiede: Eisen → Brechstange, Diamant → Diamant-Brechstange.
* Jeder braune Berg enthält Eisen oder Gold, unsichtbar, bis jemand Metall herausschlägt. Jeder Schlag gibt zu 50 % Stein. Zwei Diamanten pro Karte sind darin versteckt.
* **Wer 4 Würste (Gäste) und 6 Gold (Dach) ins eigene Weltwunder bringt, gewinnt** (ein Diamant füllt das ganze Dach; Würste lassen sich nicht klauen). Es hat zwei Tore. Die Brechstange bricht nur Tore auf (keine Fundamente), dann lässt sich dort Gold klauen; der Besitzer repariert mit einem Eisen.
* **Einmauern bleibt ein Spielelement** (Entscheid Dani): Wer trägt und kein freies Feld hat, sitzt fest. Keine Regel "Last wegwerfen" einführen.
* Computer-Charaktere: Boomer (viele Häuser), Baumeister (ein Haus), Räuber (bricht Tore auf). **Claudy** ist Claudes eigener Computerspieler (`ai/claudy-brain.ts`), unabhängig von den anderen, ohne Spicken, Ziel mindestens 90 % der entschiedenen Partien.

## Testen

* `scripts/harness.ts` spielt Partien Computer gegen Computer mit festem Zufall. `scripts/simulate.ts` zeigt die Ergebnisse, `scripts/regression.ts` vergleicht Ergebnis und Bildschirm-Prüfsummen (eine pro Spielminute) mit `test/golden.json`. Gleiche Spielfeld-Nummer ergibt so jedes Mal dieselbe Partie.
* Die Portierung wurde einmal Bild für Bild gegen die frühere Ein-Datei-Version verglichen (gleiche Spielfeld-Nummer, gleicher Zufall, Zeitschritt 20 ms). Dessen Rolle übernimmt jetzt der Regressionstest (grobkörniger: eine Prüfsumme pro Spielminute). Die Abweichungsmeldung nennt die erste Minute, die sich unterscheidet.
* Vor grösseren Änderungen im Browser selbst spielen. Menschliche Eingabe und Pause wurden bisher nur von Hand getestet.

## Bekannte offene Punkte

* **Partien ohne Sieger:** 5 von 100 in der Simulation, siehe `docs/balancing.md`.
* **Balancing** (Ziele, Messweise, Stand, Ideen im Hinterkopf, Verworfenes): `docs/balancing.md`. Neue Messungen und geparkte Ideen dort eintragen.
* **Tore für alle Gebäude** ("Iron Gates Update", 3.0, Danis Idee vom 20.12.2026, noch nicht umgesetzt): Entwurf und Entscheidungen in `docs/gates.md`.
* Ideen, die Dani früher gut fand, aber noch nicht umgesetzt sind: Streik der Arbeiter ohne neue Wurst, Geologe, Trampelpfade, Watchdog gegen festgefahrene KI.
* Handy (19.12.2026, im Hinterkopf): Tastatur fehlt. Steuerkreuz neben dem Feld passt nur, wenn das Feld samt Statuszeilen eingepasst wird, dann ist es zu klein. Realistischer: Steuerung auf höherer Ebene (hintippen = hingehen und Aktion, Popup fürs Baumenü), beisst sich aber mit der DOS-Optik.
* **Spielstände speichern für Menschen** (Knöpfe, Datei): Technik ist fertig, Dani muss den Zusatz noch bestätigen (`docs/debug-view.md`).
