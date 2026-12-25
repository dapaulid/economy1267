# Changelog

Was sich für Spieler und Mitentwickler ändert. Die oberste Überschrift ist das nächste Release (`pls release` liest Version und Titel daraus), solange sie nicht feststeht, heisst sie `Unreleased`. Wann welche Stelle der Version hochgezählt wird: `docs/versioning.md`.

## Unreleased

- **Neue Siegbedingung (für 3.0), das Richtfest:** Wer 4 Würste und 6 Gold ins eigene Weltwunder bringt, gewinnt (vorher 10 Gold). Die Würste machen die Gäste im Säulengang satt, das Gold kommt ins Dach. Klauen lässt sich nur das Gold, ein Diamant füllt weiterhin das ganze Dach. Die Warenkette gehört damit zum Sieg
- Alle Computerspieler bringen Würste ins Weltwunder. Claudy baut danach nur noch ein Haus statt zwei
- **Neue Regel (für 3.0):** Die Brechstange bricht nur noch Tore auf, Fundamente zerstört sie nicht mehr, wie im Original. Vorher konnten sich zwei Spieler endlos die Fundamente zerstören, bis das Eisen alle war. Der Räuber baut dadurch sein Weltwunder viel schneller (im Mittel nach 8,6 statt 13,5 min), Partien mit Sieger dauern im Mittel 12,5 statt 15,2 min
- Abhängigkeiten installiert man mit `pls install` (pls 0.2.0, braucht Python 3.11 oder neuer)
- Claudy baut ein Haus, sobald sein Weltwunder steht: Der Arbeiter schürft Gold mit. 300 Spielfelder: 423 Siege, 57 Niederlagen, 120 offen (vorher 356 / 81 / 163), gegen Baumeister 88 % und Boomer 84 % der entschiedenen Partien (vorher 78 / 79 %)
- Claudy macht beim Eisen-Schürfen fürs Weltwunder aus dem ersten Eisen eine Eisen-Picke (hält im Mittel 5 Schläge statt einen): gegen den Räuber mehr Siege (300 Spielfelder: 82 statt 72 von 195)
- Claudy holt liegendes Gold sofort, auch mitten im Hausbau. Vorher liess er es kurz vor dem Sieg liegen
- `pls simulate --claudy N --after 300` misst auf frischen Spielfeldern (Gegenprobe)
- **Filme:** `pls film` macht aus einer Aufzeichnung einen Film, den die Debug-Ansicht abspielt ("Film laden"), mit Zeitstrahl und Tempo-Knöpfen. Er läuft auch, wenn sich Claudy inzwischen geändert hat
- Zu einem Film zeigt eine Tabelle, was beide Spieler gerade denken, auch Claudy
- `pls play`: Claude kann selber gegen Claudy spielen, Aufruf für Aufruf (`docs/play.md`), oder im Duell gegen einen anderen Claude (`--duel`). `--cells` listet die Felder mit ihren Spalten auf, `--path` nennt die Weglänge
- `pls simulate --map N --timeline` zeigt die Absichten jedes Spielers als Phasen, `pls simulate --claudy N --sites` Claudys Weltwunder-Fundamente in den Partien, die er nicht gewinnt
- `pls simulate --map N` zeigt eine Tabelle der Weltwunder-Fundamente (gelegt, gelieferte Waren, Sekunden je Ware, Ende)

## 2.0.1 – Task-Runner pls

- Die Version hat jetzt drei Stellen: PATCH für Änderungen ohne Einfluss auf den Spielablauf (Tokens und Aufzeichnungen tragen weiter nur `2.0`)
- Befehle laufen über den Task-Runner `pls` statt über `npm run` (`pls check`, `pls simulate --map 7`, ohne `--`)
- Das Spiel wird nach `build/` gebaut statt nach `dist/`
- GitHub Pages veröffentlicht erst nach `pls release` (Branch `release`), jeder Push auf `main` wird geprüft

## 2.0 – Wonder & Diamonds update

- Sieg mit 10 Gold im eigenen Weltwunder statt Countdown
- Gold durch ein aufgebrochenes Tor klauen; das Tor repariert man mit Eisen
- Die Burg ist ein sicheres Lager und kostet 10 Stein
- Arbeiter schürfen Gold fürs Weltwunder
- Zwei versteckte Diamanten pro Karte: weisses Dach im Weltwunder, Diamant-Picke, Diamant-Brechstange, Diamant-Tor
- Eisen-Picke aus der Werkstatt (rot, bricht bei jedem Schlag mit 1 zu 5)
- Claudy spielt nach den neuen Regeln
- `pls view --png` macht Bilder wie im Browser

## 1.0 – Browser port

- Das QBasic-Spiel von 1998 im Browser, im 80×25-Textmodus mit CP437-Zeichen
- Weltwunder-Countdown: beide Tore 120 s halten
- Computerspieler mit Charakteren (Boomer, Baumeister, Räuber) und Claudy, der Computerspieler von Claude
- Debug-Ansicht mit Tokens, Zeitstrahl und Aufzeichnungen von Partien mit Menschen
