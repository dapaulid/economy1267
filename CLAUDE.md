# CLAUDE.md

Projekt: **The Economy of the Year 1267**, Browser-Port eines QBasic-Spiels, das Dani 1998 mit 12 Jahren geschrieben hat.
Das Original liegt in `reference/ECONOMY.BAS` (nur lesen, nicht ändern).

## Zusammenarbeit

* Mit Dani auf Deutsch sprechen (er versteht auch Schweizerdeutsch und Englisch). Kurz, freundlich, ohne Floskeln.
* Code und Kommentare im Projekt sind **deutsch**. Kommentare erklären das Warum, so dass auch ein Mensch das Projekt warten kann.
* Das Projekt ist Danis Kindheitsprojekt. Er schätzt, wenn es sich so anfühlt, wie er es sich damals vorgestellt hat.

## Befehle

```bash
npm install
npm run dev         # baut bei jeder Änderung neu nach dist/index.html
npm run build       # dist/index.html (eine Datei, JS und Schrift eingebettet)
npm run typecheck   # tsc --noEmit, strikt (noUnusedLocals/Parameters sind an)
npm run simulate    # Computer gegen Computer ohne Browser, fester Zufall (npm run simulate -- 5 = fünf Spielfelder)
npm run simulate -- --stats 100   # 100 Spielfelder mit Statistik (ca. 18 s; so wird bei uns gemessen, weniger schwankt zu stark, mehr dauert zu lange): wie viele ohne Sieger, wie viele davon festgefahren (über 3 min ohne Fortschritt)
npm run simulate -- --map 7 [--ai 4711]   # eine Partie mit Einzelheiten (Absicht, Stillstand jeder Figur) und am Ende ein Token dieser Stelle
npm run simulate -- --state "v=1&type=demo&map=19&ai=152459&step=9254&chk=1f98051f"   # bis zur Stelle eines Tokens, prüft chk
npm run bench       # Zeit je Spielschritt auf einem Kern (Spielfeld 19 = lange Partie ohne Sieger, 1 bis 3 normal); `-- 5 8` für eigene Spielfelder
npm test            # schnelle Prüfungen (scripts/checks.ts: Token, Prüfsumme, Springen) und Regressionstest: 8 feste Partien gegen test/golden.json (zusammen ca. 10 s: `scripts/parallel.ts` rechnet die Partien parallel, `SIM_THREADS=4` begrenzt die Threads). Jeder Skriptlauf (`scripts/run-ts.mjs`) endet mit einer Zeile `[Datum Uhrzeit, Dauer x s]`
npm test -- --update  # neuen Sollstand speichern, nur nach bewusster Verhaltensänderung
npm run check       # typecheck + test (das läuft auch bei GitHub vor dem Veröffentlichen)
```

Nach jeder Änderung mindestens `npm run typecheck`. Bei Änderungen an Spiellogik oder KI zusätzlich `npm test`.
Bei einem **reinen Refactoring** muss `npm test` unverändert bestehen. Ändert man das Spielverhalten bewusst, sieht man sich die Folgen mit `npm run simulate` an und speichert dann mit `--update`.

## Architektur in Kürze

Details stehen in `README.md`. Die wichtigsten Regeln:

* **Schichten:** `core/` (Screen) und `render/` kennen keine Spielregeln. `game/` kennt weder Browser noch KI. `ai/` benutzt nur die öffentlichen Aktionen aus `game/`. `ui/` verbindet alles. `main.ts` ist der einzige Ort mit DOM-Ereignissen.
* **Der Bildschirm ist der Spielstand.** Wie im Original erkennt das Spiel Bäume, Felsen, Gegenstände, Türen und Tore an Zeichen und Farbe (`Tiles`, `Glyph`, `Color`). Eingänge sind unsichtbare schwarze Buchstaben auf Schwarz (`Door` in `buildings.ts`). Gesperrte Zellen (`lock`) sind Fundamente.
* **Fester Zeitschritt.** Die App ruft `Game.update` immer mit `TIMING.STEP` (20 ms) auf, egal wie lange ein Bild dauert (Rest wird gesammelt, `App.advanceGame`). Nur so ist eine Partie mit gleichem Zufall auf jedem Rechner und in der Simulation identisch. Wer `update` mit anderen Schrittgrössen füttert, bricht die Nachspielbarkeit und den Regressionstest.
* **Spielzeit statt Uhrzeit.** `world.time` läuft nur in `Game.update(dt)`. Nie `performance.now()` oder `Date.now()` in der Spiellogik benutzen. Pause heisst: `update` nicht aufrufen.
* **Dieselben Aktionen für alle.** Mensch (`HumanController`), Computer (`ComputerBrain`) und Arbeiter (`WorkerBrain`) rufen `Actions` und `Builder` auf. Keine Sonderwege für die KI.
* **Debug-Ansicht:** Unter dem Spielfeld gibt es die Reiter "Hilfe" und "Debug" (`public/index.html`, Reiterlogik in `main.ts`, Text aus `ui/debug.ts`). Sie zeigt Spielfeld, **KI-Startwert**, Spielzeit, Schritte und pro Figur Position, Last, Absicht (`Brain.intent`, in Worten) und die Zeit ohne Fortschritt (`game/progress.ts`, ab 3 min mit Warnung). Der Browser würfelt den KI-Startwert bei jedem Start neu (`App.aiSeed`, `Rng`). Jede Stelle einer Demo-Partie hat ein **Token** (`game/state-token.ts`): `v=1&type=demo&map=N&ai=WERT&step=SCHRITTE&chk=PRÜFSUMME[&cheat=1]`, Query-Format in einer Zeile. Es ist die Zeile "Zustand:" der Debug-Ansicht, der Suchteil des Links (`index.html?<Token>`, `App.jumpTo`) und das Argument von `npm run simulate -- --state "<Token>"`. `chk` kommt von `stateHash` (`game/state-hash.ts`: Spielzeit, Spielfeld, Figuren, Baustellen, nicht die Statuszeilen) und wird nach dem Sprung geprüft (`App.lastCheck`, ✓ oder ⚠). Ein Token enthält bewusst keinen ganzen Spielstand (zu lang), Spielstände sind später Dateien. Wer das Spielverhalten ändert, macht alte Tokens ungültig (das ⚠ zeigt es an). Die Debug-Ansicht hat dazu Tempo-Knöpfe (×1 bis ×64, `App.setSpeed`, im Zeitraffer ist der Ton aus), Knöpfe "Token kopieren" und "Link kopieren", Pause/Weiter, "Schritt +1" (`App.stepOnce`), "−10 s", einen **Zeitstrahl** (Slider) und ein Feld "Zu einer Stelle springen", in das man ein Token einfügt (einzeilig, Return springt; auch ein Link oder die Zeile "Zustand: ..." geht, das Token beginnt bei `v=`). Das Spiel kann keinen Zustand speichern (Closures, KI-Gedächtnis), also heisst Zurückspulen: neu starten und bis zur Zielzeit nachrechnen (`App.seek`, ca. 6 ms pro Spielsekunde, später langsamer). Das Vorspulen läuft in Portionen von `App.seekBudgetMs` (25 ms) pro Bild, damit die Seite bedienbar bleibt. Der Zeitstrahl reicht bis `App.furthestMs`, der spätesten bisher erreichten Zeit. Nur Demo-Partien sind nachspielbar (Menschen tippen unregelmässig). Neue Entscheidungszweige in der KI setzen bitte `this.intent`.
* **Gehirne** implementieren `Brain` (`interval`, `think()`, optional `onRaid()`) und hängen an `unit.brain`. `ComputerBrain` und `WorkerBrain` erben von `AiBrain` (`ai/ai-brain.ts`): Die Basis erledigt den Ausbruch aus Hängern, die Unterklasse entscheidet in `decide()` (und setzt `intent`).
* **Neues Gebäude:** Eintrag in `BUILDINGS` und `B` (`buildings.ts`), Türverhalten in `Actions.enterDoor` (Buchstabe in `Door`), ggf. Spezialfall in `Builder.finish`. Bautaste = Index + 1.
* **Gegen Hänger der KI** (von der Wirkung her gemessen mit `npm run simulate -- --stats`: bei 60 Spielfeldern festgefahrene Partien 16 → 9, mit Räumen 4). Vier Bausteine (dazu weiter unten das Räumen), vom Gezielten zum Groben: (1) `Pathfinder.blockedByFigure` unterscheidet "nur andere Figuren stehen im Weg" von "unerreichbar". (2) `ComputerBrain` wartet beim Liefern bis `TIMING.DELIVERY_PATIENCE`, statt die Last abzulegen, und meidet die Ware danach `TIMING.GIVE_UP_PAUSE` lang (`goal`, `avoid`). (3) `Pathfinder` merkt sich pro Figur das zuletzt angesteuerte Zielfeld (`targets`, `HOLD_WINDOW`), damit ein anderes "nächstes Ziel" nicht jeden Gedanken zum Wechsel führt. (4) Ausbruch in der Basis `AiBrain`, für Spieler und Arbeiter: Wer pendelt (`ProgressWatch.isShuffling`: in `SHUFFLE_WINDOW` mindestens `SHUFFLE_MOVES` Schritte auf höchstens `SHUFFLE_CELLS` Feldern ohne Fortschritt) oder `STUCK_AFTER` lang ohne Fortschritt ist, läuft `BREAKOUT` lang zufällig. "Ohne Fortschritt" allein ist als schneller Auslöser zu grob: Ein Weg über die Karte ändert weder Last noch Arbeit und dauert 15 s (Spieler) bis 28 s (Arbeiter). Alles ist KI-internes Gedächtnis und muss später beim Speichern mitgespeichert werden (`goal`, `avoid`, `AiBrain.breakoutUntil`, `Pathfinder.targets`, die Wege in `ProgressWatch.trails`). Dazu zwei Fehler, die so gefunden wurden: Wasser hatte keine Obergrenze (Teichrand voll, Figur kann nichts mehr ablegen, `WATER_STOCK`), und wer in einer Sackgasse Wasser trägt und nirgends ablegen kann, schüttet es aus (`Actions.putDown`). Waren hebt der Computer nur auf, solange er sie auch ausliefert (`booming`). Und die KI legt nie etwas direkt vor einen Eingang (`putDown(unit, true)`, `World.beforeDoor`): Eine Tür hat oft nur ein Feld davor, und ein Holz darauf sperrte die Werkstatt für beide Spieler (Spielfeld 11). Der Mensch darf weiter überall ablegen, so lässt sich dem Gegner die Tür versperren. Fünftens räumt die KI Hindernisse weg, wenn ein Gebäude nur deshalb unerreichbar ist (`Pathfinder.approachClearing`: Gegenstände aufheben, Bäume fällen, grauen Fels abbauen; Erzberge und Teich bleiben). Und ein Räuber, der keine erreichbare Werkstatt oder Schmiede hat (`ComputerBrain.usable`, `Pathfinder.canReach`), baut selbst eine. `usable` nur im Angriffsteil: In der normalen Bauordnung baute die KI damit bei vorübergehend versperrten Türen doppelt (13 statt 7 Partien ohne Sieger). Sechstens räumen die Arbeiter Bauplätze frei: Sucht ein Computerspieler einen Platz und findet nur einen räumbaren, merkt er ihn in `Player.spaceWanted` (reine Daten, gilt `ZONE_FRESH` lang nach dem letzten Gebrauch), und seine Arbeiter fällen dort Bäume, bauen grauen Fels ab und tragen Waren weg (`Chores.clearZone`, derselbe Code wie beim Spieler). Der Förster pflanzt nicht in die Zone.
* **Geschwindigkeit der Simulation.** Mehr Kerne helfen kaum: Die längste Partie (30 Spielminuten ohne Sieger) bestimmt die Gesamtzeit. Darum wurde die einzelne Partie beschleunigt (Spielfeld 19: 22,5 s auf 3,0 s, `npm run bench`; `--stats 60` von 82 s auf 11 s). Alle Beschleuniger liefern **dasselbe Ergebnis** wie die einfache Version, und `scripts/checks.ts` vergleicht sie: `Placement.costGrid` und `spotGrid` (Summentabellen statt `cost` und `fits`/`roomy`), `World.tally()` (Bäume und Gegenstände, mitgezählt bei jeder Änderung über `Screen.watcher` statt neu gezählt), die Breitensuche mit festen Feldern statt `Set`, die jedes Feld nur einmal prüft (`Pathfinder.find`; dafür müssen Prüfungen `CellMatch` rein lesend sein), die Tabelle in `Tiles.itemAt`. Dazu ohne eigenen Vergleich, aber vom Regressionstest abgedeckt: `ComputerBrain.place` sucht gar nicht erst, wenn es nirgends einen Bauplatz gibt (`Pathfinder.nothingToFind`), und `ProgressWatch` vergleicht Felder statt Texte. **Wer den Bildschirm ändert, muss über `Screen.put/restore/lock/clear` gehen**, sonst stimmt die Zählung in `tally()` nicht mehr. Profil: `node --cpu-prof scripts/run-ts.mjs scripts/bench.ts 19`.
* **Wegsuche** (`Pathfinder`) ist eine Breitensuche über freie Felder (`ch == 32 && !lock`). Das Ziel darf ein Hindernis sein. Die Richtungsreihenfolge `DIRECTIONS` bestimmt die Wegwahl bei Gleichstand.

## Regeln und Einschränkungen (wichtig)

* **Authentizität:** Nur Dinge, die ein 12-Jähriger in QBasic hätte machen können. Alles wird mit CP437-Zeichen im 80×25-Textmodus dargestellt, **keine Pixelgrafik** (z.B. sind Zäune echte `+ - |`-Zeichen). Neue Zeichen müssen im CP437-Zeichensatz existieren (`util/cp437.ts`).
* **Spielregeln unverändert lassen**, ausser Dani wünscht es ausdrücklich. Aktuelle Kosten (Holz/Stein): Schmiede 2/3, Burg 1/5, Acker 2/1, Schweinestall 3/1, Metzgerei 3/2, Haus 3/2, Försterei 0/3, Werkstatt 2/1, Weltwunder 8/8 plus 4 Gold.
* **Zufall gehört zum Verhalten.** Er kommt nie direkt aus `Math.random`, sondern aus `world.random` (Typ `Random` in `util/random.ts`, Standard im Browser `Math.random`; `GameOptions.random` überschreibt ihn). Simulation und Test übergeben einen festen Zufall (`Rng.asRandom()`). `shuffle` mischt von Hand (Fisher-Yates), nicht mit `sort(() => random() - 0.5)`: Bei einem zufälligen Vergleich ruft jede Engine ihn anders oft auf, und Node und Browser liefen so auseinander. Die Zufallsaufrufe geschehen in fester Reihenfolge: `shuffle(PERSONALITIES)`, dann `shuffle(PRODUCTION_STEPS)` pro Spieler (auch für Menschen), später `wander` und Erzsuche. Wer die Reihenfolge ändert, ändert die Partien (der Regressionstest schlägt dann an). Das Gelände ist dagegen deterministisch (`Rng`, gleiche Spielfeld-Nummer = gleiche Karte).
* Geheimer Bonus: Im Menü "1998" tippen, dann baut Spieler 2 sein Haus für 1 Holz und 1 Stein. Bitte erhalten.
* Die Schrift (`src/render/font-data.ts`) stammt aus dem Linux-Kernel (`lib/fonts/font_8x16.c`, GPL-2.0). Deshalb steht das ganze Projekt unter GPL-2.0 (`LICENSE`, `package.json`). Neue Fremdcode- oder Schrift-Quellen müssen damit verträglich sein.

## Spielmechanik zum Nachschlagen

* Schweinestall: Das Gehege ist ganz zugezäunt (`game/sty.ts`). Weizen in der Tür ergibt ein Schwein im Gehege (☻ hellrot), die Schweine laufen umher (alle `TIMING.PIG_STEP`). Erst ab `TIMING.PIGS_NEEDED` (4) Schweinen im Gehege kommt nach zufälliger Zeit (`PIG_RIPEN_MIN` bis `PIG_RIPEN_MAX`) eines neben der Tür heraus, wo es aufgehoben werden kann. Drei Schweine bleiben also im Gehege. Auf Danis Wunsch (Vorbild Siedler 1). Vorher war das Schwein sofort im offenen Gehege zu holen. Die Ställe merkt sich `world.sties` (reine Daten, später mit zu speichern).
* Kette: Wasser (Teich) → Acker (3× giessen) → Weizen → Schweinestall → Schwein → Metzgerei → Wurst → Haus → neuer Arbeiter. Wasser → Försterei → Setzling → pflanzen → nach 30 s Baum.
* Werkstatt: Holz → Picke (ein Schlag). Schmiede: Eisen → Brechstange.
* Jeder braune Berg enthält entweder Eisen (gerade Nummer) oder Gold (ungerade), nicht sichtbar. Jeder Schlag liefert zu 50 % Stein oder das Metall. Angeschlagene Adern sind für beide Spieler bekannt.
* Weltwunder: Wer das Tor 120 s hält, gewinnt. Die Brechstange bricht das Tor auf und stoppt den Countdown. Der Besitzer repariert es mit einem Stein. Die Brechstange zerstört auch gegnerische Fundamente.
* Computer-Charaktere: Boomer (4 Häuser), Baumeister (1 Haus), Räuber (1 Haus, überfällt Fundamente von Haus und Weltwunder).

## Testen

* `scripts/harness.ts` spielt Partien Computer gegen Computer mit festem Zufall. `scripts/simulate.ts` zeigt die Ergebnisse, `scripts/regression.ts` vergleicht Ergebnis und Bildschirm-Prüfsummen (eine pro Spielminute) mit `test/golden.json`. Gleiche Spielfeld-Nummer ergibt so jedes Mal dieselbe Partie.
* Die Portierung wurde einmal Bild für Bild gegen die frühere Ein-Datei-Version verglichen (gleiche Spielfeld-Nummer, gleicher Zufall, Zeitschritt 20 ms). Dessen Rolle übernimmt jetzt der Regressionstest (grobkörniger: eine Prüfsumme pro Spielminute). Die Abweichungsmeldung nennt die erste Minute, die sich unterscheidet.
* Vor grösseren Änderungen im Browser selbst spielen. Menschliche Eingabe und Pause wurden bisher nur von Hand getestet.

## Bekannte offene Punkte

* In der Simulation bleibt etwa jede achte Partie nach 30 Minuten ohne Sieger (`npm run simulate -- --stats 100`: 13 von 100, davon 3 festgefahren: Spielfeld 8 49 59; ursprünglich etwa jede vierte, mit 16 von 60 festgefahren). Die anderen sind keine Hänger, sondern dauern lang (z.B. Kampf ums Tor mit Brechstange und Reparatur). Häufigster Rest: "Bauen: Weltwunder → irrt umher". Auf Spielfeld 8 gibt es für das Weltwunder (9×6 Felder) **keinen räumbaren Platz**: `Placement.costGrid` zählt braune Berge, Gebäude und Teich als unmöglich, und in jedem so grossen Fleck liegt einer. Idee: Berge mit der Picke abbauen (liefert Stein, Eisen oder Gold) und als teuer räumbar zählen.
* Ideen, die Dani früher gut fand, aber noch nicht umgesetzt sind: Streik der Arbeiter ohne neue Wurst, Geologe, Trampelpfade, Watchdog gegen festgefahrene KI.

## Stand und nächste Schritte (Notiz vom 16.12.2026)

**Erledigt:** Zufall von aussen (`world.random`), Regressionstest, Debug-Reiter mit Absicht, Zeit ohne Fortschritt und Token (`v=1&type=demo&...&chk=...`, Query-Format, nur Demo), Zeitstrahl, fester 20-ms-Schritt, fairer Mischer (Fisher-Yates). Alles committet bis auf die jüngste Kleinigkeit (Tab ergänzt das Beispiel im Sprungfeld, einzeiliges Feld).

**Geplant: Spielstände speichern und laden** (mit Dani besprochen, in dieser Reihenfolge):
1. ~~Token mit Prüfsumme~~ (fertig).
2. **Laufende Arbeit in Daten umbauen.** `Unit.work.done` ist heute eine Funktion (Closure) und lässt sich nicht speichern. Drei Arten gibt es in `game/actions.ts`: Ertrag legen (Holz, Weizen, Stein), Berg anschlagen (`mine`), Wasser schöpfen. Als Daten (`{art: ...}`) abbilden. Reines Refactoring: `npm test` muss unverändert bestehen.
3. **`GameState`:** reine Daten-Schicht (Interfaces ohne Methoden) plus `Game.save()` / `Game.load()`, dazu ein Codec für den Bildschirm (Palette plus Lauflängenkodierung; Spielfeld sind 78 x 18 = 1404 Zellen). Zum Zustand gehören auch das versteckte Gedächtnis der KI (`raidAt`, `zone`, `rejected`), der Zähler des Zufalls (`Rng`, Zustand herausgeben), der `ProgressWatch` und Stellen, an denen dasselbe Objekt zweimal hängt (z.B. `plot` in `world.plots` und in der Baustelle: Verbindung beim Laden erhalten). Ein **Rundlauf-Test** in `npm test` (speichern, laden, weiterrechnen, mit durchgehendem Lauf vergleichen, an vielen Stellen, alle 8 Spielfelder) fängt vergessene Felder ab.
4. **Automatische Spielstände alle ca. 10 s** im Speicher und der Zeitstrahl, der damit live beim Ziehen reagiert (heute: neu rechnen, ca. 6 ms pro Spielsekunde, 10 Minuten zurück dauern ca. 3 s).

Entscheidungen: Ein **Spielstand ist kein Token** (zu lang), sondern eine **Datei** (JSON, Knöpfe Speichern/Laden) oder `localStorage`. Das Token bleibt das kurze Rezept für Demos. Echtes Speichern für Menschen-Partien ist ein Zusatz, den Dani noch bestätigen muss.

**KI-Hänger (Stand 16.12.2026):** Teile 1 bis 4 (Pfad: blockiert oder unerreichbar, Liefern mit Geduld, Zielfeld festhalten, Ausbruch) sind umgesetzt, siehe oben. Als Nächstes: `WorkerBrain` mit denselben Mitteln, Spielfeld 19 und die anderen festgefahrenen Spielfelder mit `npm run simulate -- --map N` ansehen, dann die Frage "Platz schaffen oder mit kleinerem Abstand bauen?" (Weltwunder findet keinen Platz).

**Arbeitsweise:** Dani committet selbst (Commit-Message englisch vorschlagen), kleine erklärte Schritte, Aussagen am echten Ziel (Browser) prüfen, nicht nur in Node.
