# Worker Update: Arbeiter (Entwurf)

Brainstorming von Dani und Claude am 26.12.2026. Zuständigkeiten und Reihenfolge sind mit Dani abgemacht. **Noch nicht umgesetzt**, Zahlen sind Startwerte zum Messen. Was die Arbeiter heute tun, steht im Kommentar von `src/ai/worker-brain.ts`.

## Warum

* **Häuser lohnen sich zu wenig:** Claudy mit zwei Häusern verliert gegen Claudy ohne Haus 35 zu 56 (`docs/wonder-feast.md`).
* **Arbeiter verschenken Gelegenheiten:** In Duell 2 (`docs/play.md`) lagen um 10:38 zwei Gold am Boden, genau die zwei, die Blau fehlten. Sein Arbeiter schürfte weiter, weil er mit einer Picke in der Hand nichts Liegendes beachtet.
* **Zuständigkeiten sind unklar.** Niemand soll unwissentlich Arbeit doppelt machen.

Ziele:

* **Das Repetitive macht der Arbeiter, Taktik und Strategie bleiben beim Spieler.**
* Die Regeln sind so einfach, dass sie in die Hilfe im Spiel passen.
* Arbeiter handeln natürlich, nicht wie ein Schwarm, der alles weiss.
* Zwei Häuser sind mindestens so gut wie keines, aber keine Variante gewinnt über 60 %.

## Wer macht was

**Bis zum Schwein der Arbeiter, ab dem Schwein der Spieler.**

| Arbeiter | Spieler |
|---|---|
| Holz und Stein holen, Baustelle beliefern | entscheiden, was wo gebaut wird |
| Gold schürfen und heimbringen, Diamanten heimbringen | entscheiden, ob die Wurst ins Haus oder ins Weltwunder kommt |
| giessen, ernten, Weizen in den Stall bringen | Schwein und Wurst tragen |
| Wald pflanzen, wenn es eine Försterei gibt; Vorrat in die Burg bringen | klauen, bewachen, Tore aufbrechen und reparieren |

Selber mitmachen darf der Spieler überall.

## Was ein Arbeiter weiss

* **Orte kennt jeder:** Gebäude, Baustellen, Teich, Berge und **der Wald**, egal wie weit weg.
* **Dinge muss er sehen:** liegende Waren und andere Figuren, im Umkreis von 16 Spalten und 8 Zeilen (auf dem Bildschirm ein Kreis, weil Zeichen doppelt so hoch wie breit sind).
* **Absprache durch Zuschauen:** Steuert ein Kollege in Sichtweite ein Ziel schon an, nimmt er ein anderes. Weit auseinander machen zwei auch einmal dasselbe.

## Reihenfolge

Das Erste, was passt:

1. **Wertvolles heimbringen:** Sieht er Gold oder einen Diamanten, den das eigene Weltwunder braucht, legt er seine Last ab und bringt es heim.
2. **Baustelle beliefern.** Ein Fundament ist das stärkste Signal des Spielers.
3. **Wald pflanzen**, wenn Holz knapp wird (siehe unten).
4. **Gold schürfen**, nur so viele Arbeiter, wie noch Gold fehlt.
5. **Stall füttern:** giessen, ernten, Weizen bringen, solange weniger als 4 Schweine im Gehege sind.
6. **Vorrat anlegen**, in der eigenen Burg, sonst wie bisher (siehe unten).
7. **Zum Spieler kommen** und in seiner Nähe Arbeit suchen. Er hält Abstand, damit er niemanden einmauert. Das kommt selten vor, und das ist gut so: Sie sollen vor allem nützlich sein (Dani).

Unterwegs plant er um, wenn ein **deutlich** näheres Ziel frei wird. Bei kleinen Unterschieden bleibt er bei seinem Ziel, sonst weichen sich zwei Figuren ewig aus (`Pathfinder.findHolding`).

### Förster nach Bedarf

Niemand ist mehr fest eingeteilt (heute: je Försterei der dienstälteste Arbeiter, bis 80 Bäume stehen). Steht eine eigene Försterei, zählt der Wald auf der ganzen Karte:

| Bäume | Es pflanzen |
|---|---|
| 40 und mehr | niemand |
| unter 40 | einer |
| unter 20, oder der Baustelle fehlt Holz und es sind unter 40 | zwei |

Zum Vergleich, 9 Spielfelder: am Anfang 73 bis 86 Bäume, nach 5 Minuten 37 bis 63, nach 10 Minuten 9 bis 25. Gepflanzt würde also meist ab der Mitte der Partie. Ein Setzling braucht 30 s, darum beginnt es, bevor das Holz ausgeht.

### Vorrat in der Burg

Danis Idee: Die Burg wird das Lager der Arbeiter. Durch ihr Tor kommen nur der Besitzer und seine Arbeiter, der Vorrat ist also sicher, und die Burg bekommt eine Aufgabe (heute baut sie fast nur der Räuber).

* **Wertvolles zuerst:** Diamant, Gold, Eisen. Dann Holz und Stein. Gold und Diamanten kommen nur hinein, wenn das eigene Weltwunder sie nicht braucht oder noch nicht steht.
* **Baustelle und Weltwunder bedienen sich** aus dem Vorrat.
* **Ohne Burg** bleibt es wie heute: bis 8 Holz und 8 Stein, wo sie gerade anfallen.

Beim Umsetzen beachten:

* **Platz:** Der Hof hat nach dem Bauplan 14 Felder, die Computerspieler benutzen heute nur die drei hinter dem Tor. Arbeiter füllen von hinten nach vorne und lassen den Weg zum Tor frei, sonst mauert sich jemand ein. Für Wertvolles bleiben ein paar Felder reserviert.
* **Kein Kreislauf:** Was schon im Hof liegt, zählt nicht mehr als Ware zum Einlagern.

## Eigentum

Von Dani am 26.12.2026 entschieden:

* **Nur eigene Gebäude:** Arbeiter bedienen keine fremden Äcker und Ställe. Dafür muss das Spiel sich den Besitzer merken, bisher haben Produktionsgebäude keinen (für `docs/gates.md` ohnehin nötig).
* **Was am Boden liegt, gehört jedem:** Loses Gold heben sie auch neben dem gegnerischen Weltwunder auf.
* **Werkzeug bleibt liegen:** Picken und Brechstangen räumen sie nie weg, die hat der Spieler vielleicht absichtlich hingelegt. Eisen schon.

## Anzeige

Nur in der Debug-Ansicht: Checkbox "Sichtweite", standardmässig an, zeichnet um jeden Arbeiter einen Kreis in Spielerfarbe. Er wird über das Bild gelegt und ändert den Spielstand nicht. Vorschau (Stelle aus Duell 2, der Arbeiter steht neben den zwei Gold):

![Sichtweite eines Arbeiters](img/workers-sight.png)

## Plan

Nach den Schritten 2 bis 4 wird jeweils einzeln gemessen.

1. Regeln und Vorschau (dieses Dokument).
2. Sicht, Absprache, Wertvolles zuerst, umplanen. Dazu die Kreise in der Debug-Ansicht, sie helfen beim Prüfen.
3. Förster nach Bedarf, Baustelle vor Gold, Vorrat in der Burg, zum Spieler kommen.
4. Giessen, ernten, Stall füttern. Computerspieler und Claudy überlassen das ihren Arbeitern.
5. Falls das Ziel noch fehlt: schneller laufen (heute 400 ms je Schritt, Computerspieler 220 ms), zuletzt ein billigeres Haus.
6. Hilfe im Spiel, `docs/mechanics.md`, `CHANGELOG.md`.

## Offen

* Version: Zusammen mit Richtfest und Iron Gates als 3.0, oder einzeln?

## Verworfen

* **Vorrat in der Nähe des Spielers:** Die Burg ist der bessere Ort (Dani).
* **Eigener Kommunikationsradius:** Zuschauen in Sichtweite genügt, eine Zahl weniger zu erklären.
* **Radius im Spiel anzeigen** (Punkte auf freien Feldern): zu unruhig (Dani).
* **Pflanzen nur, wenn er wenige Bäume sieht:** zu restriktiv, es käme kaum Wald nach (Dani).
* **Arbeiter reparieren Tore:** Dann wäre ein Überfall kaum noch etwas wert.
* **Ohne Arbeit heim zum Haus:** Zum Spieler kommen ist lustiger (Dani), und so führt er seine Leute ohne Befehle.
