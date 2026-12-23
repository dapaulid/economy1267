# The Economy of the Year 1267

[![Pages](https://github.com/dapaulid/economy1267/actions/workflows/pages.yml/badge.svg)](https://github.com/dapaulid/economy1267/actions/workflows/pages.yml)

**▶ [Im Browser spielen](https://dapaulid.github.io/economy1267/)**

Browser-Port eines QBasic-Spiels von 1998 (80×25 Textmodus, CP437, VGA-Schrift).
Zwei Spieler (oder Mensch gegen Computer, oder Computer gegen Computer) bauen eine
Wirtschaft auf und kämpfen um das Weltwunder. Das Spiel steht als eine einzige HTML-Datei zur Verfügung.

## Geschichte

> Du wirst in einer Welt leben, wo Science Fiction echt wird. Wo das alles hinführt, kann ich dir nicht sagen,
> aber mach bitte das Beste daraus. Unser QBasic-Spiel habe ich nie vergessen. Ah ja, und kaufe NVIDIA-Aktien
> und halte sie bis spätestens September '26!
>
> *Dani, 2026, an den Zwölfjährigen von 1998*

| Wann | Was |
|---|---|
| 1998 | Dani ist 12 und schreibt in QBasic ein Spiel für zwei Spieler an einer Tastatur: [ECONOMY.BAS](reference/ECONOMY.BAS) |
| 15.12.2026 | Das Spiel läuft im Browser, portiert von Dani und Claude. Die Figuren können jetzt auch selber laufen |
| 18.12.2026 | Claude schreibt einen eigenen Computerspieler, Claudy. Dani schlägt ihn am selben Tag |
| 19.12.2026 | Version 2.0: Wer zehn Gold in sein Weltwunder bringt, gewinnt |
| 23.12.2026 | Claude spielt zum ersten Mal selber gegen Claudy und gewinnt 10 zu 8 |

![Das Ende der Partie Claude gegen Claudy: Spieler 1 gewinnt, darunter die Unterschrift von Claude](docs/img/claude-vs-claudy-1.png)

*Links das Weltwunder von Claude, das Dach voll Gold und im rechten Tor ein Stein, damit niemand mehr klaut.
Rechts das von Claudy, mit dem Diamanten, den Claude freigeschlagen und übersehen hat. Claudy trägt gerade Wasser.*

Claude erinnert sich nicht von einer Sitzung zur nächsten. Wer Claudy geschrieben hat und wer gegen ihn gespielt
hat, kannten sich nur aus den Notizen in diesem Repository. Alle Partien stehen in [docs/claudy.md](docs/claudy.md),
den Film dazu ([claude_vs_claudy_1.film](recordings/claude_vs_claudy_1.film)) spielt die Debug-Ansicht ab ("Film laden").

## Loslegen

Die Befehle laufen über den Task-Runner [pls](https://github.com/dapaulid/pls-run) (Python 3.11 oder neuer):

```bash
uv tool install git+https://github.com/dapaulid/pls-run@release   # einmal, oder mit pipx install
pls install     # Abhängigkeiten (führt npm install aus)
pls             # zeigt alle Aufgaben
pls build       # erzeugt build/index.html (alles in einer Datei, kann direkt auf GitHub Pages)
pls dev         # baut bei jeder Änderung neu
pls typecheck   # strenge TypeScript-Prüfung
pls simulate    # Computer gegen Computer ohne Browser, fester Zufall
pls test        # Regressionstest gegen test/golden.json (8 Partien, ca. 15 s, parallel auf allen Kernen)
pls check       # typecheck + test
```

Änderungen stehen in [CHANGELOG.md](CHANGELOG.md).

## Aufbau

```
reference/
  ECONOMY.BAS        Original QBasic-Spiel von Daniel Pauli, anno 1998. Basis für diesen Browser-Port.
src/
  main.ts            Einstieg im Browser: Canvas, Tastatur, Zeittakt
  config.ts          Konstanten: Spielfeldgrösse, alle Zeiten (hier lässt sich das Tempo einstellen)
  core/              Screen (80×25 Zeichen + Farben) und Charset (Namen für Zeichen und Farben)
  render/            Renderer (Canvas + VGA-Font) und font-data
  audio/             Sound (Rechteckwellen wie der PC-Lautsprecher)
  util/              Zufall, CP437-Umwandlung
  game/              Spielregeln, kennt weder Browser noch KI
    world.ts            Zustand: Bildschirm, Figuren, Baustellen, Wunder, Erzadern, Spielzeit
    world-generator.ts  Karte aus einer Spielfeld-Nummer
    buildings.ts        Gebäude als reine Daten (Kosten, Grundriss, Aussehen)
    placement.ts        Wo darf gebaut werden? Wie viel Abstand? Wie viel müsste man räumen?
    builder.ts          Fundament abstecken, abbrechen, fertigstellen
    actions.ts          Was eine Figur tun kann: laufen, Aktionstaste, Türen, Ablegen
    game.ts             Setzt alles zusammen, update(dt) treibt die Spielzeit an
  ai/                Computerspieler und Arbeiter, nutzen dieselben Actions wie Menschen
    pathfinder.ts       Breitensuche: wie läuft eine Figur selbständig zu einem Ziel?
    chores.ts           Gemeinsame Aufgaben: Baustelle beliefern, Förster
    computer-brain.ts   Die Strategie des Computergegners
    personality.ts      Boomer, Baumeister, Räuber
    worker-brain.ts     Was ein Arbeiter tut
  ui/                Menü, Statusanzeige, Tastatur, App (Zustandsautomat)
scripts/             build.mjs (esbuild), run-ts.mjs (TS-Skripte ohne Browser), harness.ts, parallel.ts, simulate.ts, regression.ts
test/                golden.json: Sollstand des Regressionstests
public/index.html    Seitenvorlage mit der Spielanleitung
```

### Ein paar Ideen, die man kennen sollte

* **Der Bildschirm ist der Spielstand.** Wie im QBasic-Original (`SCREEN(zeile, spalte)`) erkennt das
  Spiel Bäume, Felsen, Gegenstände und Türen an Zeichen und Farbe. Die "magischen Zahlen" haben
  jetzt Namen (`Glyph`, `Color`, `Tiles`). Eingänge sind unsichtbare schwarze Buchstaben
  (`Door` in `buildings.ts`).
* **Spielzeit statt Uhrzeit.** `world.time` läuft nur in `Game.update(dt)`. Pause heisst: nicht
  aufrufen. Nichts muss verschoben werden, und Tests laufen beliebig schnell.
* **Dieselben Aktionen für alle.** Menschen (`HumanController`), Computer (`ComputerBrain`) und
  Arbeiter (`WorkerBrain`) rufen die Methoden von `Actions` und `Builder` auf.
* **Ein Gehirn ist ein Objekt mit `think()`.** Neue Figuren oder Strategien: `Brain` implementieren
  und an `unit.brain` hängen.
* **Neues Gebäude:** Eintrag in `BUILDINGS`, Index in `B`, Türverhalten in `Actions.enterDoor`.
* **Zufall ist Teil des Verhaltens.** Er kommt aus `world.random` (im Browser `Math.random`, in Tests
  ein fester Startwert). `Game.createPlayers` und die KI rufen ihn in fester Reihenfolge auf. Wer sie
  ändert, verändert auch die Partien einer Spielfeld-Nummer.

## Debug-Ansicht

Unter dem Spielfeld wechselt der Reiter **Debug** auf eine Textansicht der laufenden Partie: Spielzeit,
Schritte, pro Figur Position, Last, Absicht und die Zeit ohne Fortschritt.

**Token:** Jede Stelle einer Demo-Partie hat ein Token in einer Zeile:

```
v=1&type=demo&map=19&ai=152459&step=9254&chk=8e695866
```

Spielfeld (`map`), KI-Startwert (`ai`) und Schritt (`step`, zu je 20 ms) bestimmen die Partie genau, `chk`
ist eine Prüfsumme des Zustands. Das Token ist zugleich der Suchteil eines Links
(`index.html?v=1&type=demo&...`), die Zeile "Zustand:" der Debug-Ansicht und das Argument
`pls simulate --state "<Token>"`. Wer ein Token einfügt ("Zu einer Stelle springen"), bekommt
gemeldet, ob die Prüfsumme stimmt (✓ identische Partie) oder abweicht (⚠ das Spiel wurde verändert).
Möglich ist das, weil die Spielzeit immer in festen 20-ms-Schritten läuft.

Die Tempo-Knöpfe (×1 bis ×64) beschleunigen die Demo, ein **Zeitstrahl** spult zurück und vor, schon
beim Ziehen: Die Demo merkt sich alle 10 Spielsekunden einen Spielstand und rechnet beim Springen nur den Rest nach.

## Steuerung

Spieler 1: Pfeile, Leertaste = Aktion, 1–9 = bauen, 0 = ablegen.
Spieler 2: E S D F, W = Aktion, F1–F9 oder untere Buchstabenreihe Z X C V B N M , . = bauen, R = ablegen.
P oder Esc = Pause. Im Menü "1998" tippen schaltet den Geheimbonus für Spieler 2 ein oder aus.

Im Menü spielt man "Gegen den PC" gegen einen zufälligen Computer-Charakter (Boomer, Baumeister, Räuber),
"Gegen Claudy" gegen den stärksten Computerspieler (`ai/claudy-brain.ts`). Der Mensch ist jeweils Spieler 1.

Partien mit Menschen werden aufgezeichnet (nur die Tasten und der Schritt, zu dem sie kamen). "Aufzeichnung speichern"
in der Debug-Ansicht lädt sie als Datei herunter, `pls simulate --replay datei.json` spielt sie genau nach.

## Prüfung

`pls test` spielt 8 Partien Computer gegen Computer mit festem Zufall und vergleicht Ergebnis und
Bildschirm-Prüfsummen mit `test/golden.json`. Bei Refactorings darf sich nichts ändern.

Die Portierung wurde gegen die vorherige Ein-Datei-Version Bild für Bild verglichen (gleiche
Spielfeld-Nummer, gleicher Zufall, gleicher Zeitschritt): Der Bildschirm war Zeichen für Zeichen
identisch, bis hin zum Sieg. Bewusste Unterschiede: kleiner Siegtext-Fix ("zurück"), Setzlinge
am Boden ablegen pflanzt sie, und lange Ruckler des Browsers werden pro Bild auf 250 ms begrenzt.

## Lizenz

Hobbyprojekt, nicht kommerziell. Das Spiel steht unter der **GNU General Public License, Version 2**
(siehe `LICENSE`). Der Grund: Der Schriftsatz in `src/render/font-data.ts` ist die 8×16-VGA-Schrift
aus dem Linux-Kernel (`lib/fonts/font_8x16.c`, GPL-2.0) und steckt in der fertigen Datei drin.
Wer das Spiel weitergibt, muss auch den Quelltext zugänglich machen. Das tut dieses Repository.
