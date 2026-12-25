# Richtfest: Würste und Gold ins Weltwunder

Regel vom 25.12.2026, gemeinsam von Dani und Claude, am selben Tag umgesetzt (für 3.0, noch nicht veröffentlicht). Kommt vor den Toren (`docs/gates.md`), damit sich beim Messen beide Änderungen trennen lassen (Entscheid Dani).

![Weltwunder mit Gästen im Säulengang](img/wonder-feast.png)

## Warum

Seit 2.0 gewinnt, wer 10 Gold ins Weltwunder bringt. Die Warenkette sollte dadurch wichtig werden, weil Arbeiter beim Schürfen helfen. Sie ist aber nur ein Beschleuniger und zahlt sich in der kurzen Partie kaum aus:

* Claudy mit zwei Häusern gewinnt 477 von 600 Partien, ganz ohne Häuser 473 (gemessen am 20.12.2026 gegen die Computer-Charaktere, `docs/claudy.md`). Der Unterschied ist Zufall.
* Auch Claude gegen Claude (`docs/play.md`, Duell 1) entschied sich mit Werkstatt und Weltwunder.

Ziele:

* Die Warenkette gehört zum Sieg, möglichst viele Gebäude werden gebraucht.
* Der Alleingang ohne Arbeiter bleibt möglich, ist aber nicht mehr klar die beste Strategie.
* Die Siegbedingung bleibt auf einen Blick verständlich.

## Regeln

1. **Wer 4 Würste und 6 Gold im eigenen Weltwunder hat, gewinnt.** Die Reihenfolge ist frei.
2. Im Säulengang wird das Richtfest gefeiert: Jede Wurst macht einen Gast satt (4 Plätze). Das Dach wird vergoldet (6 Plätze, Sonne zuletzt).
3. Eine Wurst bringt man hinein wie Gold: damit ins eigene heile Tor laufen. Ist der Säulengang voll, nimmt das Weltwunder keine Wurst mehr an, dasselbe gilt für Gold und Dach.
4. **Klauen lässt sich nur Gold**, wie bisher das zuletzt eingebrachte. Die Würste sind gegessen. Sie sind also sicherer Fortschritt, das Gold bleibt bis zum Schluss in Gefahr. Würste am Boden kann weiterhin jeder mitnehmen.
5. **Diamant:** unverändert, er füllt das ganze Dach (6 Gold). Diamant und 4 Würste gewinnen. Die Kette lässt sich damit nicht überspringen.
6. Die Baukosten des Weltwunders bleiben (10 Holz, 10 Stein, 2 Eisen).

Die neue Entscheidung: Kommt die Wurst **ins Haus** (ein Arbeiter mehr) oder **ins Weltwunder** (ein Platz mehr)?

| Gebäude | Rolle |
|---|---|
| Werkstatt | nötig für Gold |
| Acker, Schweinestall, Metzgerei | nötig für Würste (eigene oder die des Gegners) |
| Haus | freiwillig: kostet nur noch 3 Holz, 2 Stein und eine Wurst, weil die Kette ohnehin steht |
| Försterei, Schmiede, Burg | freiwillig: Holz, Angriff, Beute |

## Aussehen

Entschieden von Dani anhand einer Vorschau in Spielgrafik:

| | Zeichen | Farbe |
|---|---|---|
| Platz frei | `☺` | dunkelgrau auf hellgrau |
| Gast satt | `☻` | braun auf hellgrau |
| Dach | wie heute | leer braun, Gold gelb, Diamant weiss |

Verworfen:

* **Wurst `c` als Platzhalter:** sieht aus wie eine echte Wurst, die dort liegt.
* **Schwarzer Hintergrund im Säulengang:** zu dominant.
* **Bunte Gäste:** unruhig.
* **Gäste in Spielerfarbe:** dominant und mit Figur und Arbeitern zu verwechseln. Gäste sind neutral.
* **Braune Platzhalter:** sehen aus, als wäre schon jemand da.

## Gemessen (25.12.2026)

**Alleingang gegen Arbeiter:** Claudy gegen Claudy, sonst gleich, je Spielfeld beide Seiten.

| Häuser | Partien | Siege | offen |
|---|---|---|---|
| 0 gegen 1 | 300 | 137 : 145 | 18 |
| 0 gegen 2 | 100 | 56 : 35 | 9 |
| 0 gegen 3 | 100 | 68 : 24 | 8 |
| 1 gegen 2 | 100 | 70 : 25 | 5 |

Der Alleingang und ein Haus sind also gleich gut, das Ziel (keine der beiden über 60 %) ist erreicht. Zwei und mehr Häuser lohnen sich für Claudy nicht. Ob bei einem Haus zuerst das Haus oder zuerst alle Gäste ihre Würste bekommen, ist egal (92 : 93). Claudy baut darum jetzt ein Haus.

**Computer-Charaktere** (`--stats 100`):

| | 10 Gold (vorher) | Richtfest |
|---|---|---|
| Ohne Sieger | 6 | 2 |
| Siege Baumeister / Boomer / Räuber | 34 / 29 / 31 | 39 / 26 / 33 |
| Sieg im Mittel nach | 12,5 min | 14,7 min |
| Diamant im Weltwunder des Siegers | 60 von 94 | 46 von 98 |

Claudy gegen die Charaktere (150 Spielfelder): 249 / 47 / 4, also 84 % der entschiedenen Partien.

Was dabei half:

* **Nur angreifen, wenn Gold im Dach ist:** Vorher bauten zwei Computer mit vollem Dach Brechstangen gegeneinander, statt sich um die Würste zu kümmern (5 statt 3 ohne Sieger).
* **Steht das Weltwunder, gehen die Gäste vor weiteren Häusern:** Der Boomer gewann vorher nur 10 von 67 Partien.

Noch nicht gemessen: das Schmarotzen, und ob Menschen die Regel genauso spielen.

## Verworfene Regeln

* **Jede Reihe eine andere Ware** (4 Gold, 3 Würste, 2 Setzlinge, 1 Krone aus der Schmiede): zu viel zu merken, nicht logisch, und beim Klauen ist unklar, was man bekommt.
* **Jeder Arbeiter öffnet zwei Goldplätze:** erzwingt Arbeiter ("cheap"), kein Alleingang mehr möglich.
* **Nur Arbeiter bringen Gold hinein:** dasselbe, und der Spieler schaut am Schluss nur noch zu.
* **Eine Wurst pro neuer Reihe:** nicht weiter verfolgt.

## Offene Fragen

* **Schmarotzen:** Man kann seine Würste beim Gegner machen, jeder darf fremde Gebäude benutzen (ausser Häuser). Vorläufig erlaubt und mitmessen. Gegenmittel wären die Tore aus `docs/gates.md`.
* **Torwart:** Steht ein Weltwunder am unteren Rand, kann ein Spieler beide Tore allein bewachen (gesehen in Duell 2, `docs/play.md`). Droht ein Patt? Erst beobachten.
* **Arbeiter:** Sie verarbeiten heute weder Weizen, Schweine noch Würste. Vorschlag: so lassen, der Spieler entscheidet über jede Wurst.
* **Name und Version:** "Richtfest" ist vorläufig. Erscheinen Richtfest und Tore zusammen als 3.0 oder nacheinander?

## Hinweise zur Umsetzung

So war es geplant, und so ist es umgesetzt:

* `Wonder` bekommt einen Zähler für die Würste (`game-state.ts`, `save()`/`load()`, `state-hash.ts`). `GOLD_SLOTS` wird geteilt: die ersten 4 Plätze (bis `ROOF_FROM`) für Gäste, die übrigen 6 für Gold. `value` und `complete` rechnen beides getrennt.
* `addDiamond`: Das Gold liegt nur noch im Dach, es verschwindet also ganz. Danach nimmt das Weltwunder kein Gold mehr an.
* **Arbeiter:** Ist das Dach voll, aber der Säulengang nicht, sollen sie nicht weiter schürfen, sondern wieder Baustellen beliefern und Vorrat anlegen (`WorkerBrain.decide`).
* **Computer-Charaktere und Claudy** müssen lernen, Würste ins Weltwunder zu bringen und die Kette dafür auch nach dem letzten Haus weiter zu betreiben (heute hängt sie an `booming`). Schwellen, die mit 10 Gold rechnen (Angriff, Klauen), anpassen.
* Statuszeile, Hilfe (`public/index.html`), Debug-Ansicht und `pls play` zeigen beide Zahlen.
* Alle Partien ändern sich: neuer Sollstand (`pls golden`), alte Tokens und Aufzeichnungen werden ungültig.

## Messplan (Stand oben unter "Gemessen")

* **Alleingang gegen Arbeiter:** Claudy mit 0, 1 und 2 Häusern gegeneinander. Ziel: Keine Variante gewinnt mehr als etwa 60 %. Sonst zuerst an Hauszahl und Kosten drehen, dann an der Aufteilung 4 zu 6.
* `pls simulate --stats 100`: Partien ohne Sieger, festgefahrene Partien, Dauer (heute im Mittel 12,5 min).
* Neu zählen: Würste ins Haus und ins Weltwunder, und wie viele davon in fremden Gebäuden entstanden sind.
* Wie oft entscheidet der Diamant (heute 60 von 94 Siegen)?
* Danach ein Duell Claude gegen Claude und selbst im Browser spielen.
