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
npm run simulate    # Computer gegen Computer ohne Browser, fester Zufall (npm run simulate 5 = fünf Spielfelder)
npm test            # Regressionstest: 8 feste Partien gegen test/golden.json (dauert ca. 40 s)
npm test -- --update  # neuen Sollstand speichern, nur nach bewusster Verhaltensänderung
npm run check       # typecheck + test (das läuft auch bei GitHub vor dem Veröffentlichen)
```

Nach jeder Änderung mindestens `npm run typecheck`. Bei Änderungen an Spiellogik oder KI zusätzlich `npm test`.
Bei einem **reinen Refactoring** muss `npm test` unverändert bestehen. Ändert man das Spielverhalten bewusst, sieht man sich die Folgen mit `npm run simulate` an und speichert dann mit `--update`.

## Architektur in Kürze

Details stehen in `README.md`. Die wichtigsten Regeln:

* **Schichten:** `core/` (Screen) und `render/` kennen keine Spielregeln. `game/` kennt weder Browser noch KI. `ai/` benutzt nur die öffentlichen Aktionen aus `game/`. `ui/` verbindet alles. `main.ts` ist der einzige Ort mit DOM-Ereignissen.
* **Der Bildschirm ist der Spielstand.** Wie im Original erkennt das Spiel Bäume, Felsen, Gegenstände, Türen und Tore an Zeichen und Farbe (`Tiles`, `Glyph`, `Color`). Eingänge sind unsichtbare schwarze Buchstaben auf Schwarz (`Door` in `buildings.ts`). Gesperrte Zellen (`lock`) sind Fundamente.
* **Spielzeit statt Uhrzeit.** `world.time` läuft nur in `Game.update(dt)`. Nie `performance.now()` oder `Date.now()` in der Spiellogik benutzen. Pause heisst: `update` nicht aufrufen.
* **Dieselben Aktionen für alle.** Mensch (`HumanController`), Computer (`ComputerBrain`) und Arbeiter (`WorkerBrain`) rufen `Actions` und `Builder` auf. Keine Sonderwege für die KI.
* **Gehirne** implementieren `Brain` (`interval`, `think()`, optional `onRaid()`) und hängen an `unit.brain`.
* **Neues Gebäude:** Eintrag in `BUILDINGS` und `B` (`buildings.ts`), Türverhalten in `Actions.enterDoor` (Buchstabe in `Door`), ggf. Spezialfall in `Builder.finish`. Bautaste = Index + 1.
* **Wegsuche** (`Pathfinder`) ist eine Breitensuche über freie Felder (`ch == 32 && !lock`). Das Ziel darf ein Hindernis sein. Die Richtungsreihenfolge `DIRECTIONS` bestimmt die Wegwahl bei Gleichstand.

## Regeln und Einschränkungen (wichtig)

* **Authentizität:** Nur Dinge, die ein 12-Jähriger in QBasic hätte machen können. Alles wird mit CP437-Zeichen im 80×25-Textmodus dargestellt, **keine Pixelgrafik** (z.B. sind Zäune echte `+ - |`-Zeichen). Neue Zeichen müssen im CP437-Zeichensatz existieren (`util/cp437.ts`).
* **Spielregeln unverändert lassen**, ausser Dani wünscht es ausdrücklich. Aktuelle Kosten (Holz/Stein): Schmiede 2/3, Burg 1/5, Acker 2/1, Schweinestall 3/1, Metzgerei 3/2, Haus 3/2, Försterei 0/3, Werkstatt 2/1, Weltwunder 8/8 plus 4 Gold.
* **Zufall gehört zum Verhalten.** Er kommt nie direkt aus `Math.random`, sondern aus `world.random` (Typ `Random` in `util/random.ts`, Standard im Browser `Math.random`; `GameOptions.random` überschreibt ihn). Simulation und Test übergeben einen festen Zufall (`Rng.asRandom()`). Die Zufallsaufrufe geschehen in fester Reihenfolge: `shuffle(PERSONALITIES)`, dann `shuffle(PRODUCTION_STEPS)` pro Spieler (auch für Menschen), später `wander` und Erzsuche. Wer die Reihenfolge ändert, ändert die Partien (der Regressionstest schlägt dann an). Das Gelände ist dagegen deterministisch (`Rng`, gleiche Spielfeld-Nummer = gleiche Karte).
* Geheimer Bonus: Im Menü "1998" tippen, dann baut Spieler 2 sein Haus für 1 Holz und 1 Stein. Bitte erhalten.
* Die Schrift (`src/render/font-data.ts`) stammt aus dem Linux-Kernel (`lib/fonts/font_8x16.c`, GPL-2.0). Deshalb steht das ganze Projekt unter GPL-2.0 (`LICENSE`, `package.json`). Neue Fremdcode- oder Schrift-Quellen müssen damit verträglich sein.

## Spielmechanik zum Nachschlagen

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

* In der Simulation endet etwa jede vierte Partie nach 30 Minuten ohne Sieger, teils mit 0 Arbeitern (im Golden-Stand z.B. Spielfeld 7 und 8). Ob das ein altes KI-Verhalten oder ein Portierungsfehler ist, ist ungeklärt. Dank festem Zufall lassen sich diese Partien jetzt gezielt nachspielen: zuerst nachsehen, wo der Computer hängt (Baustelle, Bauplatz, Material).
* Ideen, die Dani früher gut fand, aber noch nicht umgesetzt sind: Streik der Arbeiter ohne neue Wurst, Geologe, Trampelpfade, Watchdog gegen festgefahrene KI.
