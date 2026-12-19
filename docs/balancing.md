# Balancing

Hier sammeln wir, wie gut die Regeln zusammenspielen: was wir messen, wo wir stehen und welche Ideen wir im Hinterkopf behalten. Entscheidungen über Regeln trifft Dani. Die Zahlen sind Startwerte zum Messen, keine heiligen Werte.

## Ziele

Aus dem "Wonder & Diamonds Update" (`docs/wonder-diamonds.md`):

* Die Warenkette wird wichtig: Wer viele Arbeiter hat, ist im Vorteil.
* Jedes Gebäude ist für mindestens eine Strategie sinnvoll.
* Keine einzige beste Strategie: Jeder Charakter (Baumeister, Boomer, Räuber) gewinnt einen guten Teil seiner Partien.
* Fast jede Partie hat nach 30 Minuten einen Sieger.
* Erkunden lohnt sich (Diamanten), entscheidet aber nicht fast jede Partie.

## So messen wir

```bash
npm run simulate -- --stats 100            # Statistik über 100 Spielfelder
npm run simulate -- --stats 100 --details  # dazu je Partie ohne Sieger: Weltwunder und Absichten
npm run view -- --map N                    # Ende einer Partie: liegende Waren, übrige Bergfelder je Metall, versteckte Diamanten
```

Wichtige Zahlen aus der Statistik:

* **Ohne Sieger** nach 30 min, davon festgefahren (über 3 min ohne Fortschritt).
* **Siege je Charakter**, dazu wie oft und wann sein Weltwunder steht, und seine Arbeiter.
* **Diamanten:** gefunden, im Weltwunder, davon beim Sieger.
* **Dauer** bis zum Sieg.

Kleine Unterschiede (ein, zwei Partien) sind meist Zufall.

## Stand

Version 2.0, Teil 5 des Updates (19.12.2026), `--stats 100`:

| | |
|---|---|
| Ohne Sieger | 5 (3 festgefahren), Version 1.0: 6 |
| Siege Baumeister / Boomer / Räuber | 37 / 37 / 21 (von 72 / 67 / 61 Partien) |
| Weltwunder fertig im Mittel nach | 9,7 / 10,1 / 13,5 min |
| Sieg im Mittel nach | 15,2 min |
| Diamant im Weltwunder des Siegers | 64 von 95 Siegen |

Wie wir dorthin kamen, steht in `docs/wonder-diamonds.md` (Teil 5).

## Engpässe, die wir kennen

* **Holz:** Eine Holz-Picke hält einen Schlag, jeder zweite Schlag in einen Erzberg bringt das Metall. Ein Gold kostet so 2 Holz. Die Eisen-Picke (bricht mit 1 zu 5) senkt das auf etwa 0,8 Holz. Ohne sie standen am Ende keine Bäume mehr, aber noch über 30 Goldfelder im Berg.
* **Eisen:** Wird für Weltwunder (2), Reparatur, Brechstange und Eisen-Picke gebraucht. Auf manchen Karten ist es ausgeschöpft (Spielfeld 17: kein Eisenfeld mehr übrig).
* **Stein** liegt im Endspiel herum (Spielfeld 15: über 40). Die Burg (10 Stein) baut nur der Räuber.

## Im Hinterkopf

* **Diamant zählt weniger:** nur das obere Dach (Spitze, obere Reihe, Sonne), also 4 Gold statt 6. Falls der Diamant zu oft entscheidet (Stand: 64 von 95 Siegen). Dani: erst mal so lassen.
* **Nur ein Diamant pro Karte**, als Alternative dazu.
* **Burg für alle Charaktere**, damit der herumliegende Stein gebraucht wird.

## Verworfen

* **Erzberg gibt immer das Metall** (statt zur Hälfte Stein): gemessen 13 ohne Sieger und schnellere Siege, aber Dani mag die Ader mit 50/50. Stattdessen die Eisen-Picke.
* **Eisen-Picke mit festem Zähler** (genau 5 Schläge): Eine liegende Picke bräuchte eigenen Zustand. Zufall 1 zu 5 passt besser zum Bildschirm als Spielstand und zu QBasic.
* **Alle Computer zerstören Weltwunder-Fundamente:** 52 statt 18 ohne Sieger, sie reissen sich gegenseitig alles ein.
