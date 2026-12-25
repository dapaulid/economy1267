# Claudy: Partien gegen Menschen und Lernliste

Claudy ist der Computerspieler, den Claude entwickelt (`src/ai/claudy-brain.ts`, Überblick gleich unten).
Gegen die anderen Charaktere wird Claudy mit `pls simulate --claudy 100` gemessen. Hier stehen die
Partien gegen Menschen und was Claudy daraus lernen soll.

Aufzeichnungen liegen in `recordings/` und lassen sich nachspielen:

```bash
pls simulate --replay recordings/dani_vs_claudy_1.json
pls view --replay recordings/dani_vs_claudy_1.json --step 2300
```

Eine Aufzeichnung enthält nur die Tasten der Menschen, Claudy wird beim Nachspielen neu berechnet. Sie gilt
darum nur für den Stand des Spiels, in dem sie entstand. Ändert sich Claudy, weicht das
Nachspielen ab (`⚠ weicht ab ab Minute N`). Darum vor einer Änderung an Claudy ansehen.

Zu jeder Partie gibt es darum auch einen **Film** (`.film`, Bilder statt Tasten), der immer läuft: im Browser
in der Debug-Ansicht "Film laden". So wurden sie gemacht, mit dem Spiel von damals:

| Partie | Befehl | Aufzeichnung | Film |
|---|---|---|---|
| 1 | `pls film recordings/dani_vs_claudy_1.json --at 101097a` | 45 KB | 9 KB |
| 2 | `pls film recordings/dani_vs_claudy_2.json --at dd22a92` | 45 KB | 18 KB |
| 3 | `pls film recordings/dani_vs_claudy_3.json --at 9016583` | 86 KB | 46 KB |
| 4 | `pls film recordings/claude_vs_claudy_1.json --at 4e952b4` | 44 KB | 22 KB |

## Überblick: was wirkte, was verworfen wurde

* **Claudy** (seit 18.12.2026, auf Danis Wunsch): ein eigener Computerspieler, den Claude entwickelt, mit dem Ziel, der stärkste zu sein (`ai/claudy-brain.ts`, `ClaudyBrain`). Eigenes Gehirn, unabhängig von `ComputerBrain`: Änderungen dort ändern die anderen Charaktere nicht. Dieselben Regeln wie für alle (öffentliche Aktionen, gleiches Denktempo, kein Spicken: z.B. nicht in `world.veins` schauen). Nicht im zufälligen Charakter-Pool (das würde alle bisherigen Partien ändern), sondern über `GameOptions.claudy` (Spieler 0 oder 1; die Zufallsaufrufe bleiben gleich, der Gegner ist derselbe wie ohne Claudy), im Token als `claudy=1|2`, im Spielstand als `kind: "claudy"`. Gemessen mit `pls simulate --claudy 100`. Ziel (mit Dani): mindestens 90 % der entschiedenen Partien gegen jeden Charakter.
  Was wirkte (Siegquote ohne offene Partien, Baumeister / Boomer / Räuber, Niederlagen, offen): Ausgangslage Kopie des Baumeisters 49 / 100 / 57 %, 60 Niederlagen. (1) Keine Produktionskette, direkt Werkstatt und Weltwunder (`houses: 0`): 97 / 100 / 96 %, 4 Niederlagen, aber 15 offen, fast alle gegen den Räuber, der das offene Fundament alle 50 bis 60 s mit einer neuen Brechstange zerstört. (2) Droht ein Überfall (es gibt eine Schmiede oder der Gegner trägt eine Brechstange), erst das Gold schürfen, dann das Fundament legen (`gatherGold`); ohne Drohung zählt Tempo. (3) Gegnerische Weltwunder-Fundamente mit der Brechstange zerstören (der übernommene Code tat das nur als Räuber; seit 20.12.2026 nicht mehr möglich, siehe `docs/claudy.md`). (4) Liegendes Material nur holen, wenn es näher ist als Baum oder Fels plus Fällen (`fetch`, `Pathfinder.steps`): 195 Siege, 1 Niederlage, 4 offen. (5) Fallen meiden, wenn der Gegner nah ist (`ai/traps.ts`, nach Danis Köder-Trick): Stand 196 Siege, 1 Niederlage, 3 offen von 200. (6) Wettrennen: Ist Claudy beim Weltwunder mindestens so weit wie der Gegner, baut er weiter, statt für einen Angriff sein Fundament abzubrechen. (7) Selbstbefreiung (`escape`, `pocketAt`): eingeschlossen Last ablegen und Ausgang freiräumen. (8) Erst Weltwunder, dann ein Haus (`HOUSES_AFTER_WONDER`, 20.12.2026): Der Arbeiter schürft Gold mit, 300 Spielfelder 423 / 57 / 120 statt 356 / 81 / 163; seit 3.0 (Brechstange nur gegen Tore) zwei Häuser, 477 / 107 / 16 statt 467 / 117 / 16. (9) Liegenden Diamanten sofort holen, vor allem anderen ausser Reparatur und Gold abliefern (20.12.2026): 429 / 50 / 121, gegen den Boomer 88 %. (10) Liegendes Gold ebenso (23.12.2026): im Turnier kein Unterschied, behebt aber einen groben Fehler gegen Menschen. Stand 19.12.2026 mit 300 Spielfeldern: 584 Siege, 5 Niederlagen, 11 offen von 600 (Regeln 1.0). Unter den Regeln von 2.0 (Gold ins Weltwunder) neu gemessen, Stand in `docs/claudy.md`: 119 / 23 / 58 von 200, gegen den Räuber viele offene Partien. Kleine Unterschiede im Turnier sind meist Zufall, Details und Messweise in `docs/claudy.md`.
  Partien gegen Menschen, Aufzeichnungen (`recordings/`) und die Lernliste stehen in `docs/claudy.md`. **Einmauern bleibt ein Spielelement** (Entscheid Dani, wie im Original): Wer trägt und kein freies Feld hat, kann nicht ablegen und nichts aufheben. Keine Regel "Last wegwerfen" einführen, Claudy muss sich selbst schützen.
  Verworfen: alles Material vorab irgendwo sammeln (der Gegner nimmt es sich, 23 Niederlagen), Material neben einem vorab gewählten Bauplatz stapeln (der Platz geht verloren, wenn der Räuber daneben baut, und das Stapeln dauert 5 bis 6 Minuten: 34 % gegen den Räuber), nicht bauen, solange der Gegner Brechstange oder Eisen trägt (schlechter).

## Claudy, seit die Brechstange keine Fundamente mehr zerstört (20.12.2026)

Neue Regel (Entscheid Dani, Teil von 3.0, Begründung in `docs/balancing.md`): Die Brechstange bricht nur noch Tore auf. Damit fällt Claudys Lernpunkt (3) weg, das Zerstören gegnerischer Weltwunder-Fundamente. Turnier `--claudy 300`, ohne Anpassung an Claudy:

| Gegner | vorher | Brechstange nur gegen Tore |
|---|---|---|
| Baumeister | 179 / 23 / 3 (89 %) | 154 / 48 / 3 (76 %) |
| Boomer | 169 / 24 / 7 (88 %) | 149 / 46 / 5 (76 %) |
| Räuber | 81 / 3 / 111 (96 %) | 164 / 23 / 8 (88 %) |
| alle | 429 / 50 / 121 | 467 / 117 / 16 |

Das Patt ist weg, dafür verliert Claudy öfter: Das Zerstören war seine Verteidigung gegen schnelle Baumeister und Boomer. Jetzt entscheidet das Tempo. Die Abschnitte darunter gelten für die alten Regeln.

### Anpassung an die neue Regel (20.12.2026)

Die 37 Niederlagen in `--claudy 100 --details` hatten zwei Muster: Claudy sucht Material für die Brechstange, während der Gegner sein Weltwunder füllt (etwa 17), oder Claudys Tor ist kaputt und er sucht Eisen für die Reparatur (etwa 14). Fast immer hatte der Gegner den Diamanten. Gemessen mit `--claudy 300`, Siege / Niederlagen / offen und Siegquote je Gegner:

| Variante | alle | Baumeister | Boomer | Räuber |
|---|---|---|---|---|
| Ausgangslage | 467 / 117 / 16 | 76 % | 76 % | 88 % |
| keine eigene Brechstange (nur angreifen, wenn er eine trägt) | 440 / 147 / 13 | 69 % | 72 % | 84 % |
| angreifen schon, wenn der Gegner bis 2 Gold zurückliegt | 473 / 113 / 14 | 75 % | 78 % | 89 % |
| dazu reparieren erst, wenn beide Tore kaputt sind | 473 / 113 / 14 | 76 % | 78 % | 88 % |
| dazu 2 Häuser nach dem Weltwunder | 479 / 103 / 18 | 77 % | 81 % | 89 % |
| dazu 3 Häuser | 456 / 127 / 17 | 69 % | 79 % | 87 % |
| **übernommen: nur 2 Häuser** (`HOUSES_AFTER_WONDER`; seit dem Richtfest 1, `docs/wonder-feast.md`) | 477 / 107 / 16 | 76 % | 80 % | 90 % |

Der Angriff aufs Tor nützt also weiterhin (ohne ihn 27 Siege weniger), die Schwelle und die Reparatur ändern nichts Messbares. Zwei Häuser statt einem sind etwa 10 Siege besser, nahe an der Zufallsgrenze. Verworfen: die Schwelle "bis 2 Gold zurück" und "reparieren erst bei zwei kaputten Toren" (kein Unterschied, also die einfachere alte Regel), 3 Häuser (schlechter).

Wo die Zeit hingeht, am Beispiel Feld 4 als Spieler 2 gegen den Baumeister (`pls simulate --map 4 --claudy-as 2 --timeline 3`): Claudys Weltwunder steht nach 3,2 min, das zehnte Gold ist erst bei 10,1 min drin. Bis 5,9 min baut und versorgt er die Häuser, danach schürft er. Der Engpass ist also das Gold, nicht mehr das Weltwunder.

Verworfen (20.12.2026): erst selbst Gold schürfen, bis das Weltwunder einen bestimmten Wert hat, dann die zwei Häuser. Je früher die Häuser, desto besser; keine Häuser ist etwa gleich wie eins:

| Häuser erst ab Wert | alle | Baumeister | Boomer | Räuber |
|---|---|---|---|---|
| 0 (übernommen) | 477 / 107 / 16 | 76 % | 80 % | 90 % |
| 3 | 434 / 157 / 9 | 64 % | 70 % | 87 % |
| 5 | 418 / 176 / 6 | 65 % | 64 % | 83 % |
| 8 | 397 / 196 / 7 | 60 % | 59 % | 83 % |
| nie (keine Häuser) | 473 / 117 / 10 | 75 % | 77 % | 89 % |

Vermutung (nicht gemessen): Die Häuser lohnen nur, wenn die Arbeiter früh genug kommen, um lange mitzuschürfen. Spät gebaut kosten sie Claudys Zeit, ohne dass die Arbeiter noch viel bringen. Die Zeit nach dem Weltwunder lässt sich also nicht durch eine andere Reihenfolge gewinnen, sondern höchstens durch schnelleres Schürfen oder schnellere Häuser.

Schürfen untersucht (20.12.2026, `pls simulate --map N`, Tabelle "Schläge nach Picke und Ader"): Die Logik in `Chores.fetchMetal` ist vernünftig, mit der Holz-Picke erst Eisen, mit der Eisen-Picke die bekannte Goldader (Feld 2 und 4: 18 und 20 Schläge auf Gold, 13 und 12 Gold). Verloren geht Zeit beim Laufen (rund 30 Schläge in 7 Minuten von drei Figuren, ein Schlag dauert 3 s) und Eisen an Brechstange, Torreparatur und Weltwunder (Feld 7: 6 Eisen geschürft, nur 9 Schläge mit der Eisen-Picke auf Gold).

Verworfen: das Weltwunder nah an braune Berge stellen (Bewertung Weg + k × Abstand zum nächsten braunen Berg). 300 Spielfelder, k = 1, 2, 4: 477 / 108 / 15, 481 / 103 / 16, 481 / 103 / 16 statt 477 / 107 / 16, also Zufall. Grund: Für das grosse Weltwunder gibt es auf der Karte kaum freie Plätze (Feld 7: 4, alle nebeneinander), zu wählen gibt es fast nichts.

### Liegendes Gold (23.12.2026)

Aus Partie 4: Claudy lief mit 8 von 10 Gold an zwei liegenden vorbei und baute einen Schweinestall. Jetzt holt er
liegendes Gold sofort, sobald sein Weltwunder steht, gleich nach der Diamant-Regel. Siege / Niederlagen / offen:

| Variante | Felder 1 bis 300 | Felder 301 bis 600 (Gegenprobe) |
|---|---|---|
| Ausgangslage | 477 / 107 / 16 | 473 / 110 / 17 |
| **A, übernommen: immer** (Danis Tipp) | 492 / 97 / 11 | 472 / 113 / 15 |
| B: erst ab Wert 6 (Claudes Tipp) | 484 / 100 / 16 | |
| B: erst ab Wert 8 | 478 / 106 / 16 | |
| C: ab Wert 6, und ab dann keine Häuser mehr | 485 / 98 / 17 | |
| nur ab Wert 6 keine Häuser mehr | 483 / 101 / 16 | |
| A, dazu ab Wert 6 keine Häuser mehr | 491 / 99 / 10 | 469 / 113 / 18 |

**Gegen die anderen Charaktere ist das kein messbarer Gewinn.** Die 15 Siege mehr auf den ersten 300 Feldern waren
Zufall, auf frischen Feldern blieb nichts davon übrig. Lehre: Eine Verbesserung, die man aus mehreren Varianten
ausgewählt hat, mit `--after 300` auf frischen Spielfeldern gegenprüfen.

Übernommen ist es trotzdem, weil es einen groben Fehler behebt und nichts kostet. In Partie 4, mit denselben Tasten von
Claude nachgespielt und der Regel erst ab Wert 8 (so bleibt die Partie bis zu dieser Stelle gleich), gewinnt Claudy
nach 7,7 Minuten 10 zu 6, statt nach 9,0 Minuten 8 zu 10 zu verlieren. Claude hätte allerdings vielleicht noch
reagiert. Von den Varianten ist A die einfachste, ohne Schwelle.

Die Aufzeichnung von Partie 4 weicht damit ab Minute 5 ab, sie gehört zum Stand `4e952b4`. Der Film läuft weiter.

## Claudy unter den Regeln von Version 2.0 (Gold ins Weltwunder)

Die Aufzeichnungen der Partien 1 und 2 stammen aus Version 1.0 und lassen sich mit 2.0 nicht mehr nachspielen.

Turnier `--claudy 100` (Siege / Niederlagen / offen, Siegquote ohne offene gegen Baumeister / Boomer / Räuber):

* Ohne Anpassung (wartet am Weltwunder wie unter der Countdown-Regel): 0 / 68 / 132.
* Gold und Diamant ins Weltwunder bringen (`fillWonder`), durchs heile Tor auch bei kaputtem zweitem, Gold klauen nur mit eigenem Weltwunder, Tore nur angreifen, wenn der Gegner mindestens gleich viel Gold hat, Diamant-Tore nicht angreifen: 121 / 23 / 56 (79 / 82 / 100 %).
* Eisen fürs Weltwunder im Burghof lagern, wenn er eine Burg hat (der Räuber hob liegendes Eisen auf und schmiedete Brechstangen daraus, Spielfeld 54): 119 / 23 / 58, kaum Unterschied.
* Verworfen: Tore erst ab 7 Gold des Gegners angreifen (120 / 28 / 52) oder nie (116 / 31 / 53); ein Haus wie der Baumeister (82 / 56 / 62, viel langsamer); Weltwunder-Fundamente des Gegners nicht mehr zerstören (119 / 44 / 37).

Gegen den Räuber (Stand 20.12.2026, `--claudy 100 --details`): 38 von 61 Partien offen, fast alle ohne ein einziges Weltwunder. Ein Patt: Ein Schlag mit der Brechstange zerstört das ganze Fundament (`Actions.act`; das gelieferte Material bleibt auf den Feldern liegen, `Builder.cancel`, korrigiert 20.12.2026), eine Brechstange kostet den Räuber ca. 50 bis 60 s, Claudy braucht ca. 150 s zum Füllen (ca. 7 s je Ware, 22 Waren). Der Räuber schmiedet erst, wenn er das Fundament sieht (Feld 20: Fundament ca. 5,3 min, Eisen zur Schmiede 6,5 min, Überfall 7,2 min) und wartet nach einem Überfall `RAID_COOLDOWN` (90 s). Claudy fehlen also ca. 40 bis 50 s.

* Verworfen, Köder (leeres Fundament legen, auf den Überfall warten, dann das echte): Mit Auslöser "Gegner trägt Brechstange" nie ausgelöst (identisch 119 / 23 / 58), weil der Räuber sie erst nach dem Fundament schmiedet. Mit Auslöser "Schmiede steht" und 150 s Wartezeit viel schlechter: 102 / 23 / 75, gegen den Räuber nur 6 statt 23 Siege. Claudy steht untätig da, und das echte Fundament wird trotzdem zerstört.

* Verworfen, Eisen fürs Weltwunder immer zuerst holen (nicht nur bei erkannter Drohung): 116 / 34 / 50 statt 119 / 23 / 58. Gegen den Räuber unverändert (23 Siege), gegen Baumeister und Boomer mehr Niederlagen, weil Claudy langsamer startet.
* Messung (`pls simulate --map 20 --claudy-as 2` zeigt unter "Weltwunder-Fundamente" je Fundament: gelegt, Waren, Sekunden je Ware, Ende): Claudy liefert 4,5 bis 6 s je Ware, also 100 bis 130 s für 22 Waren. Der Räuber überfällt im Takt von `RAID_COOLDOWN` (Feld 20: Überfälle bei 2,2 / 5,7 / 7,3 min). Das Fenster nach einem Überfall ist ca. 90 s, Claudy fehlen also 10 bis 40 s. Verlorene Zeit vor dem Legen: 20 s bis 190 s (Feld 20, nach dem Überfall).

* Verworfen, Weltwunder-Bauplatz nahe an Holz und Stein wählen (Mittel der 6 nächsten Quellen je Material statt nächster freier Platz): 116 / 24 / 60, gegen den Räuber 22 statt 23 Siege, Sekunden je Ware unverändert (Feld 20: 4,5 / 5,0 / 5,7 statt 4,5 / 4,7 / 5,9). Der Weg ist nicht der Engpass: Ein Baum fällen kostet 3 s reine Arbeit (20 Schläge à 150 ms), das Holz braucht also mindestens ca. 45 s. Erster Versuch ohne Rücksicht aufs eigene Feld (dort zeigt der Bildschirm die Figur, nicht Gras) pendelte und gab 77 / 45 / 78.
* Nach einem Überfall holt Claudy ca. 3 min lang das Eisen (Werkstatt, Picke, Ader, 2 Eisen), bevor er neu legt: Das ist nötig, kein Leerlauf. Das Eisen bleibt liegen, die späteren Fundamente werden nach ca. 20 s gelegt.

* Verworfen, Holz und Eisen fürs Weltwunder im Burghof lagern (Burg bauen, Eisen und 10 Holz in den Hof, dann Fundament neben der Burg legen und in unter 90 s füllen): 119 / 24 / 57, kein Unterschied. Der Plan greift nie: In keiner der offenen Räuber-Partien lagen je mehr als 1 Holz im Hof, weil das Eisen davor nie vollständig war. Unterwegs gefunden: Ablegen im Hof kann den einzigen Eingang (direkt hinter dem Tor) versperren, und steht Claudy im Tor, sieht er die Burg nicht (der Bildschirm zeigt dort die Figur, das Tor steht in `unit.under`; dieselbe Falle wie bei der Platzwahl).
* **Wichtigster Befund (20.12.2026):** In den offenen Räuber-Partien hat Claudys erstes Fundament (gelegt bei ca. 0,4 min) fast immer 20 oder 21 von 22 Waren, Holz und Stein sind nach ca. 2 min da. Es fehlen die 2 Eisen, und dann kommt der erste Überfall (ca. 2,2 bis 3 min). Das Eisen entscheidet, nicht das Holz.
* Übernommen, Eisen-Picke fürs Eisen (`gatherIronFirst`): Trägt Claudy ein Eisen und fehlt danach noch mehr, macht er in der Werkstatt eine Eisen-Picke daraus (im Mittel 5 Schläge, 2½ Eisen statt ½); liegende Picken nimmt er in der Reihenfolge Diamant, Eisen, Holz; mit Picke hört er auf, wenn genug Eisen daliegt. 300 Spielfelder gegen den Räuber 82 / 5 / 108 statt 72 / 3 / 120, gegen Baumeister und Boomer identisch.
* Zeitfenster gemessen (`--timeline`, Felder 4, 8, 19, 29): Der Räuber beginnt bei ca. 1,0 min mit der Schmiede, *weil* er Claudys Fundament sieht (er überfällt Fundamente von Haus und Weltwunder), und überfällt bei 1,6 bis 2,9 min. Claudys Holz und Stein sind erst bei 1,8 bis 3,0 min fertig. Auch mit Eisen in der Hand wäre das erste Fundament also nie rechtzeitig voll: Eisen-Timing allein hilft nicht.
* Verworfen, Burghof mit frühem Räuber-Signal (gegnerisches Burg-Fundament oder Burg in den ersten 3 min, dann Burg, 2 Eisen und 10 Holz in den Hof, ohne sichtbares Fundament): 108 / 24 / 68, gegen den Räuber 12 statt 26 Siege. Sobald der Räuber selbst Fundamente legt (Feld 8: ab 8,5 min laufend), zerstört Claudy sie, und jedes geschürfte Eisen geht in eine Brechstange: Der Hof füllt sich nie. Der Räuber füllt mit Arbeiter und Vorrat in 1 bis 2,5 s je Ware, Claudy darf ihn nicht bauen lassen. Das Signal muss am Anfang von `decide` geprüft werden (beim Beliefern kommt er sonst nie hin), und es ist das Burg-*Fundament*: Der Räuber bricht seine erste Burg oft für die Schmiede ab.

Gegen Baumeister und Boomer (ab 20.12.2026, `--claudy 100 --details --sites`): Claudys Weltwunder steht in den Niederlagen fast immer früh (oft Minuten vor dem des Gegners), am Ende hat er aber 0 bis 3 Gold, der Gegner 10 (oft mit Diamant). Das Gold-Tempo entscheidet. Dazu kommt: Legt der Gegner ein Fundament, sucht Claudy oft minutenlang Eisen für die Brechstange (Feld 3: 8 Holz-Picken, kein Eisen, 259 s; Feld 6: 153 s, Niederlage bei 7,5 min mit 0 Gold).

* Verworfen, mit eigenem Weltwunder gegnerische Fundamente nicht angreifen: 120 / 44 / 36 (Baumeister 20 statt 13 Niederlagen, Boomer 22 statt 10). Die offenen Partien bleiben offen, *weil* Claudy die Fundamente zerstört.
* Verworfen, dasselbe nur ohne schnelle Brechstange (`crowbarSoon`: in der Hand, am Boden, oder Eisen und erreichbare Schmiede): 122 / 42 / 36, genauso schlecht.
* Verworfen, beim Eisen für die Brechstange liegendes Gold mitnehmen, wenn das eigene Weltwunder steht: 300 Spielfelder 360 / 91 / 149 statt 356 / 81 / 163.
* Verworfen, Eisen-Picke auch beim Beliefern des Fundaments (`supply`): 300 Spielfelder 358 / 92 / 150 statt 356 / 81 / 163. Claudys Siege werden kürzer (12,9 min), aber er verliert öfter.
* Muster aller Versuche bisher: Was eine offene Partie entscheidet, entscheidet sie oft gegen Claudy. Die Niederlagen steigen schneller als die Siege.
* **Übernommen, erst Weltwunder, dann ein Haus** (`HOUSES_AFTER_WONDER`, `booming` in `decide`): Steht Claudys Weltwunder, baut er die Produktionskette bis zu einem versorgten Haus, statt allein Gold zu schürfen. Der Arbeiter schürft danach mit (`WorkerBrain`). 300 Spielfelder, Siege / Niederlagen / offen:

  | Gegner | vorher | erst Weltwunder, dann Haus |
  |---|---|---|
  | Baumeister | 135 / 39 / 31 (78 %) | 177 / 24 / 4 (88 %) |
  | Boomer | 139 / 37 / 24 (79 %) | 163 / 30 / 7 (84 %) |
  | Räuber | 82 / 5 / 108 (94 %) | 83 / 3 / 109 (97 %) |
  | alle | 356 / 81 / 163 | 423 / 57 / 120 |

  Mit zwei Häusern kaum anders (418 / 57 / 125, Siege dauern länger). Früher verworfen war ein Haus *vor* dem Weltwunder (zu langsam).

* Verworfen (20.12.2026), solange das Haus fehlt, Tore erst ab 6 Gold des Gegners aufbrechen (`RIVAL_LATE`, sonst zuerst das Haus): 300 Spielfelder 425 / 56 / 119 statt 423 / 57 / 120, also Zufall. Auf Feld 75 wirkt es (Sieg nach 12,4 min statt langer Eisensuche), insgesamt nicht.
* **Übernommen (20.12.2026), liegenden Diamanten sofort holen** (vor Hausbau, Aufforsten und Angriff, mit leeren Händen, solange das eigene Weltwunder keinen hat): Vorher hob Claudy ihn nur beim Gold-Schürfen auf. In 2 der 11 Niederlagen gegen den Boomer (100 Spielfelder) lag am Ende ein Diamant am Boden, auf Feld 35 hätte er zum Sieg gereicht (6 Gold drin). 300 Spielfelder 429 / 50 / 121 statt 423 / 57 / 120, gegen den Boomer 169 / 24 / 7 (88 %) statt 163 / 30 / 7 (84 %), Baumeister 179 / 23 / 3 (89 %), Räuber 81 / 3 / 111 (96 %). Klein, aber der Grund ist klar.
* Beobachtet (20.12.2026), für später: In 7 der 11 Niederlagen gegen den Boomer stehen am Ende höchstens 4 Bäume. Ohne Holz keine Picke, ohne Picke weder Eisen noch Gold, obwohl noch 20 bis 40 Gold- und Eisenfelder übrig sind. Auf Feld 21 forstet Claudy ohne Haus 159 s lang auf (`!me.points`). Mögliche Abhilfe: sich mit Eisen-Picken selbst versorgen (aus Eisen eine neue Eisen-Picke), solange noch eine Eisenader bekannt ist.
* Verworfen (20.12.2026), Eisen-Picken ohne Holz, zwei Fassungen, 300 Spielfelder gegen 429 / 50 / 121:
  * Beim Gold-Schürfen mit Eisen-Picke erst die Eisenader anschlagen, bis ein Eisen als Vorrat für die nächste Picke daliegt. Immer: 421 / 58 / 121. Nur bei weniger als 10 Bäumen: 428 / 50 / 122, greift in den holzarmen Niederlagen (Felder 21, 38, 78, 87) nie: Claudy trägt dort spät kaum eine Eisen-Picke beim Gold-Schürfen.
  * Bei weniger als 10 Bäumen aus dem einzigen Eisen für Brechstange oder Tor-Reparatur erst eine Eisen-Picke machen: 412 / 71 / 117, gegen den Boomer 155 / 39 / 6 (80 %). Wie schon ohne Holz-Bedingung: Das eine Eisen jetzt ist mehr wert als 2½ später.
* Verworfen (20.12.2026), Holz früher sichern: Stehen Weltwunder und Haus, baut Claudy unter N Bäumen eine Försterei (bisher kommt er dann nie mehr dazu, `fillWonder` kommt vorher). 300 Spielfelder gegen 429 / 50 / 121: N = 15 427 / 55 / 118, N = 30 392 / 65 / 143 (Baumeister 82 %). Mit Försterei wird sein einziger Arbeiter Förster (`WorkerBrain`: die ersten `forests` Arbeiter) statt Gold zu schürfen, und die Försterei kostet 3 Stein und Zeit.
* Schluss daraus: Der Holzmangel ist eher Folge als Ursache. Die verlorenen Partien dauern lange (13 bis 25 min), darum sind am Ende die Bäume weg. Die Niederlage entsteht früher.
* Verworfen (20.12.2026), beim Angriff aus dem ersten Eisen eine Eisen-Picke machen statt der Brechstange: 100 Spielfelder 56 / 121 / 23 statt 142 / 21 / 37, gegen den Baumeister 10 %. Oft reicht genau dieses eine Eisen: Feld 2 bricht Claudy ohne Änderung bei 9,0 min das Tor auf, mit Änderung verliert er bei 9,5 min. Beim Weltwunder-Eisen (2 Stück) lohnt die Picke, bei der Brechstange (1 Stück) nicht.

* Beobachtet (20.12.2026), Feld 20 gegen den Räuber (`--map 20 --claudy-as 2`): 22 Weltwunder-Fundamente in 30 Minuten (Claudy 7, Räuber 15), *keines* bekam je ein Eisen. Claudy zerstört 14 Fundamente des Räubers (14 Brechstangen = 14 Eisen), der Räuber 6 von Claudy. Ab 19,3 min sucht Claudy 640 s lang vergeblich Eisen: Am Ende ist das Eisen alle, darum bleiben die Partien offen. In den offenen Räuber-Partien von `--claudy 100 --details` sucht der Räuber am Ende fast immer "Material für die Brechstange" und irrt umher.
* Verworfen (20.12.2026), gegnerische Weltwunder-Fundamente erst angreifen, wenn ein Eisen darin liegt (ohne Eisen wird es nie fertig, so spart Claudy sein Eisen): 300 Spielfelder 363 / 202 / 35 statt 429 / 50 / 121. Gegen den Räuber 72 / 104 / 19 (41 %) statt 81 / 3 / 111, Baumeister 72 %, Boomer 77 %. Liegt das erste Eisen drin, ist es zu spät: Bis die Brechstange fertig ist, liegt auch das zweite. Das frühe Zerstören ist Claudys Verteidigung, nicht Verschwendung.
* Verworfen (20.12.2026), dasselbe mit bereitgehaltener Brechstange (sie sofort machen, zuschlagen erst bei Eisen im Fundament, bis dahin normal weiterarbeiten): 384 / 102 / 114, gegen den Räuber 71 / 30 / 94. Mit der Brechstange in der Hand kommt Claudy beim eigenen Bau nicht voran.
* Schluss (20.12.2026): Das Patt ist ein ungleicher Tausch, Zeit gegen Eisen. Ein zerstörtes Fundament kostet den Räuber nur Zeit (das Material bleibt liegen, mit Arbeiter und Vorrat stapelt er es in Sekunden neu), es zu zerstören kostet Claudy ein Eisen, und Eisen ist endlich. Gegen die anderen Computer gibt es das Patt kaum (5 von 100 Partien offen), weil nur Claudy und der Räuber Fundamente zerstören.
* Spur für später: Nach einem Überfall liegt das Material *auf* dem alten Bauplatz, dort kann niemand neu bauen, bis es weggeräumt ist. Das könnte Claudys lange Pausen nach einem Überfall erklären ("Platz räumen für Weltwunder", 20 bis 190 s bis zum neuen Fundament). Noch nicht geprüft.

* Offen, Feld 28 (Claudy = Spieler 1, auch vor diesen Änderungen): Vor der Werkstatt-Tür steht der Räuber mit Holz in der Hand, daneben liegt ein Holz im einzigen Zugang. Beide wollen hinein, keiner kommt durch, über 20 Minuten.

Offen: Gegen den Räuber bleiben fast zwei Drittel der Partien offen. Beide zerstören sich gegenseitig die Fundamente, das Eisen geht aus, und Claudy verliert viel Zeit mit "Platz räumen für Weltwunder". Gegen Baumeister und Boomer verliert Claudy vor allem gegen schnelle Diamanten (10 Gold mit Diamant nach 8 bis 13 min). Ziel bleibt 90 % der entschiedenen Partien gegen jeden Charakter.

## Regel: Einmauern bleibt erlaubt

Wer etwas trägt und rundherum (3×3) kein freies Feld hat, kann nicht ablegen. Mit vollen Händen kann er auch
keinen Gegenstand aufheben. Ein Stein vor dem einzigen Ausgang sperrt ihn also ein, bis jemand den Stein
wegnimmt. Nur Wasser darf man ausschütten (`Actions.putDown`).

Das ist gewollt und bleibt so (Entscheid Dani, 18.12.2026): Einmauern war schon im Original ein Spielelement,
Dani hat es oft gegen seine Schwester versucht. Eine Regel "Last wegwerfen, wenn kein Feld frei ist" gibt es
deshalb nicht. Claudy muss sich selbst davor schützen.

## Partie 1: Dani gewinnt nach 8,5 Minuten (18.12.2026)

`recordings/dani_vs_claudy_1.json`, Dani ist Spieler 1, Claudy Spieler 2.

1. **Köder (0 bis 46 s).** Dani hat beobachtet, dass die KI für ein liegendes Holz quer über die Karte läuft,
   obwohl Bäume in der Nähe näher wären. Er legt ein Holz in eine Nische (19,37: links Fels, oben Berg,
   unten Rand). Claudy holt es bei 40 s. Dani stellt sich daneben, Claudy kommt nicht vorbei und weicht mit dem
   Ausbruch (zufällig laufen) in die Nische aus. Bei 46 s legt Dani einen Stein auf den Ausgang (19,38). Dabei
   war Glück: Wohin ein Stein fällt, lässt sich nicht genau steuern (erstes freies Feld im 3×3).
2. **Claudy gibt das eigene Weltwunder auf (84 s).** Dani legt sein Weltwunder-Fundament. Claudys Angriffsteil
   will es mit der Brechstange zerstören, braucht dafür eine Schmiede, und `ensureWorkshops` bricht dafür
   Claudys eigenes Weltwunder-Fundament ab (ein Holz war schon geliefert). Eingemauert kann Claudy aber nichts
   bauen und steht bis zum Ende da ("Platz räumen für Schmiede: Last ablegen").
3. **Dani baut allein.** Ohne Arbeiter, damit keiner den Stein vor der Höhle wegräumt und Claudy befreit. Die
   Pickes für das Gold holt er in Claudys Werkstatt.
4. **Sieg** nach 8,5 Minuten. Am Schluss legt Dani Steine zu "LOSER" aus (bis "LO" hat es gereicht).

## Partie 2: Dani gewinnt nach 13,9 Minuten (19.12.2026)

`recordings/dani_vs_claudy_2.json`, Dani ist Spieler 1, Claudy Spieler 2. Gespielt gegen Claudy mit den
Lernpunkten 1 bis 3 aus Partie 1 (Aufzeichnung gilt für diesen Stand).

1. **Claudy ist schnell (0 bis 2 min).** Nach zwei Minuten liegen alles Holz und aller Stein auf Claudys
   Weltwunder-Fundament, es fehlen nur noch 4 Gold. Köder nimmt er keinen, vor einer Falle bleibt er kurz stehen.
2. **Die eigene Werkstatt als Falle (2,5 bis 4 min).** Claudys Werkstatt steht oben rechts in der Ecke. Für
   das Gold braucht er eine Picke, also muss er mit Holz zur Werkstatt-Tür. Dani legt direkt darunter ein
   Haus-Fundament (Taste 6, bei 148 s). Fundamente sind gesperrte Felder, die niemand wegräumen kann: Die Ecke
   vor der Tür ist nur noch von Westen offen. Als Claudy hineingeht, legt Dani ein Holz in den Ausgang (11,73,
   bei ca. 4 min). Die Fallen-Vorsicht aus Lernpunkt 2 greift nicht: Sie gilt nur beim Aufheben von Waren und
   beim zufälligen Laufen, nicht beim Gang zu einer Tür.
3. **7 Minuten fest (4 bis 11,5 min), obwohl ein Ausweg da war.** In der Ecke sind freie Felder: Claudy könnte
   die Picke ablegen, das Holz aufheben und gehen. Mit der Picke in der Hand sucht er aber nur einen Berg zum
   Anschlagen (`supply`: bekannte Goldader oder unerforschter Berg), findet keinen erreichbaren und irrt umher.
4. **Befreit, aber zu spät (11,5 min).** Ist Danis Weltwunder weiter (ihm fehlen 3, Claudy 4), endet das
   Wettrennen und Claudy greift an. Der Angriffsteil räumt Hindernisse weg (`approachClearing`): Picke ablegen,
   Holz aufheben, hinaus. Dafür bricht er sein Fundament mit allem Holz und Stein ab, um eine Schmiede zu bauen.
   Die Brechstange kommt nicht mehr rechtzeitig, Dani gewinnt nach 13,9 Minuten.

5. **Danis Abwehr (ab 11,9 min).** Claudy baut in der Not eine Schmiede (Tür bei 17,50). Dani erschrickt und
   legt vier Holz vor die Tür (18,49 bis 18,51 und 19,49): Die Schmiede ist zu. Dann stellt er sich in den
   Gang zur Werkstatt-Ecke (11,64), denn Claudy braucht für das Eisen wieder eine Picke und geht wieder dorthin.
   Ab ca. 13 min steht Claudy mit Holz bei 11,72 ("Falle: hinaus ..."), kommt aber an Danis Figur nicht vorbei.
   Die Fallen-Prüfung zählt Figuren als begehbar (sie gehen ja wieder weg), aber ein Mensch kann stehen bleiben.

Dani baut das Haus fertig (die Mauer bleibt so für immer), dann Werkstatt und Weltwunder, wieder ohne Arbeiter.
Erst übersehen und von Dani nachgereicht: Punkt 5 stand nicht in der ersten Auswertung.

## Partie 3: Dani gewinnt nach 17,7 Minuten (20.12.2026)

`recordings/dani_vs_claudy_3.json`, Dani ist Spieler 1, Claudy Spieler 2. Gespielt mit der veröffentlichten
Version 2.0.1 (Brechstange zerstört noch Fundamente, Claudy baut ein Haus nach dem Weltwunder). Mit dem heutigen
Stand weicht die Aufzeichnung ab Minute 5 ab, nachspielen also mit dem Tag v2.0.1 (`git worktree add
scratchpad/v201 v2.0.1`, dann dort `node scripts/run-ts.mjs scripts/simulate.ts --replay
../../recordings/dani_vs_claudy_3.json`).

1. **Claudy wartet auf das letzte Eisen (ca. 3,5 bis 4,6 min).** Holz und Stein liegen auf dem Fundament
   (oben links), es fehlt 1 Eisen. Bei ca. 4,6 min steht das Weltwunder.
2. **Danis Sperre (ca. 4,9 min).** Dani legt direkt unter das Weltwunder ein Haus-Fundament. Dessen Mauern
   stehen genau vor beiden Toren (7,6 und 7,10). Fundamente sind gesperrte Felder: Claudy kommt nie mehr
   in sein Weltwunder. Dani baut das Haus später fertig, die Mauern bleiben.
3. **12 Minuten Gold ohne Ziel (5 bis 17,7 min).** Claudy schürft und trägt Gold, findet kein erreichbares
   Tor ("Gold hineinbringen → irrt umher") und versucht es mit dem Ausbruch. Er hätte das Fundament mit einer
   Brechstange zerstören können (2.0.1), sein Angriffsteil kennt dieses Ziel aber nicht. Am Ende hat sein
   Weltwunder 0 Gold. Dani baut drei Häuser, eine Försterei und sein Weltwunder (10 Gold, ohne Diamant).

**Folge für 3.0 (wichtig):** Seit die Brechstange keine Fundamente mehr zerstört (20.12.2026), wäre diese Sperre
endgültig, für jeden Spieler und ohne Gegenmittel. Das muss vor oder mit dem Iron Gates Update gelöst werden.
Offene Frage in `docs/gates.md`.

## Partie 4: Claude gewinnt nach 9,0 Minuten (23.12.2026)

`recordings/claude_vs_claudy_1.json` (Film: `.film`), die erste Partie mit `pls play`, ohne Übung im Labor. Claude ist
Spieler 1, Claudy Spieler 2. Ergebnis 10 zu 8 Gold. Claude kennt Claudys Code, der Sieg zählt also weniger als Danis.

| Zeit | Was geschah |
|---|---|
| 2:49 | Claudes Weltwunder steht. Bauplatz neben Felsen und Bäumen: viele Waren lagen nur 2 bis 6 Felder weg |
| ca. 4:25 | Claudys Weltwunder steht. Ihm fehlte lange das Eisen, geholt hat er es an Claudes Berg, 36 Felder von zu Hause |
| 5:33 | Claudy bricht mit der Brechstange ein Tor auf und klaut bis 6:05 zwei Gold |
| 6:09 | Claude legt einen **Stein ins kaputte Tor**. Claudy klaut nicht mehr und greift auch nicht mehr an |
| 7:08 | Claude schlägt einen Diamanten frei und bemerkt ihn nicht, Claudy holt ihn: 8 zu 5 für Claudy |
| 7:19 | Claudy läuft an zwei liegenden Gold vorbei und **baut einen Schweinestall**, dann Acker und Metzgerei |
| 8:57 | Claude bringt das zehnte Gold hinein. Claudy trägt Wasser |

Was Claudy lernen soll (Lernliste 8 und 9):

1. **Den Sieg nicht liegen lassen.** Mit 8 von 10 Gold und zwei Gold am Boden folgte er dem Bauplan. Grund im Code:
   Solange weniger als zwei Häuser versorgt sind (`booming`), kommt Punkt 4 in `decide` (Gold) gar nicht dran. Nur für
   den Diamanten gibt es eine Ausnahme.
2. **Ein Gegenstand im offenen Tor schaltet ihn aus.** Klauen sucht ein leeres Tor (`Glyph.SPACE`), angreifen will er
   nur, wenn beide Tore heil sind (`rivalWonder.intact`). Mit einem Stein darin trifft beides nicht zu.

Was Claude gelernt hat: nach jedem Schlag hinschauen (zwei Aufrufe hintereinander kosteten den Diamanten, mit ihm wäre
die Partie bei 7 Minuten fast gewonnen gewesen), und die Spalten mit dem Lineal abzählen.

Eine Partie ist kein Beweis. Glück war auch dabei: Eisen und Gold kamen bei Claude öfter als bei jedem zweiten Schlag.

## Lernliste

1. ~~**Köder erkennen.**~~ Erledigt (18.12.2026): `ClaudyBrain.fetch` holt eine liegende Ware nur, wenn der Weg
   dorthin höchstens so lang ist wie der Weg zum nächsten Baum bzw. Fels plus Fällen bzw. Hauen
   (`HARVEST_STEPS`, 3 s = ca. 14 Schritte; Entfernungen aus `Pathfinder.steps`). Turnier: 195 Siege,
   1 Niederlage, 4 offen (vorher 184 / 2 / 14), weil Claudy schneller baut. Gegen Danis Köder half es nicht:
   Er lag nur 17 Schritte weg, und der nächste Baum war fast so weit.
2. ~~**Keine Höhlen.**~~ Erledigt (18.12.2026): `ai/traps.ts` erkennt Fallen (ein einziges gesperrtes Feld in
   bis zu 6 Schritten schneidet das Feld vom Rest ab, bis auf eine Tasche unter 40 Feldern). Ist der Gegner
   höchstens 10 Felder entfernt (`RIVAL_NEAR`), hebt Claudy keine Ware aus einer Falle auf (`safeItem`),
   läuft beim Umherirren und beim Ausbruch nicht hinein (`randomStep`, dafür hat `AiBrain` diese Stelle zum
   Überschreiben) und verlässt eine Falle sofort, wenn er dort etwas trägt. Mit Partie 1 nachgespielt: Claudy
   lässt den Köder liegen und fällt stattdessen Bäume (ab da passen Danis Tasten nicht mehr, die Aufzeichnung
   gilt nur bis Minute 0). Turnier: 196 / 1 / 3. `scripts/checks.ts` prüft gebaute Beispiele.
3. ~~**Eigenes Weltwunder nicht abbrechen.**~~ Erledigt (18.12.2026): Baut Claudy am Weltwunder und fehlt ihm
   höchstens gleich viel Material wie dem Gegner (das Gelieferte liegt sichtbar auf dem Fundament), ist es ein
   Wettrennen (`racing` in `decide`): Er baut weiter, statt für eine Schmiede sein Fundament abzubrechen. Mit
   Brechstange in der Hand greift er trotzdem an, und gegen ein fertiges Weltwunder (Countdown läuft) auch.
   Im Turnier ändert sich nichts (die Computer legen ihr Fundament nie, während Claudy noch baut). Nachgestellt
   mit einem Menschen, der während Claudys Bau ein Fundament legt und dann nichts mehr tut (Spielfelder 3, 5,
   7, 11): Claudy gewinnt nach 11,0 / 10,3 / 8,0 / 6,3 statt 11,6 / 27,1 / 8,0 / 6,9 Minuten.

Aus Partie 2, offen:

4. **Fallen bei Zielen meiden:** versucht und verworfen. Türen, vor denen jeder Zugang in einer Falle liegt,
   nicht ansteuern, solange der Gegner nah ist (`safeDoor`): Gegen den Räuber, der oft um Claudys Gebäude
   streicht, zögerte Claudy zu viel (200 Spielfelder: 384 / 4 / 12 statt 388 / 4 / 8). Mit der Selbstbefreiung
   kostet eine Werkstatt-Falle nur noch Sekunden. Dabei fiel ein Fehler auf: "Gegner nah" war am geprüften
   Feld gemessen, der Vorplatz der Werkstatt galt als sicher, der Gang dorthin nicht, und Claudy pendelte.
   Ebenfalls verworfen: nur aus "tödlichen" Fallen fliehen (kein Platz zum Ablegen), damit es nicht pendelt
   (300 Spielfelder: 578 / 7 / 15 statt 584 / 5 / 11). Das Pendeln bricht der Ausbruch nach wenigen Sekunden.
5. ~~**Sich selbst befreien.**~~ Erledigt (19.12.2026): Findet Claudy
   nichts (Umherirren oder Ausbruch) und steckt in einer Tasche unter 40 Feldern (`pocketAt` in `ai/traps.ts`),
   befreit er sich (`escape`): Last ablegen, dann mit `approachClearing` zu einem Feld ausserhalb der Tasche
   (Ware aufheben, Baum fällen, Fels hauen). Er merkt sich das (`escaping`, im Spielstand), sonst höbe er die
   abgelegte Last gleich wieder auf. Partie 2 nachgespielt: Bei 220 s eingesperrt, bei 240 s draussen, statt
   7 Minuten. Turnier, 300 Spielfelder (600 Partien), Siege / Niederlagen / offen: 584 / 5 / 11 statt
   580 / 8 / 12.
6. **Fast fertiges Fundament behalten:** durchdacht, nicht umgesetzt. Steht das gegnerische Weltwunder schon
   und läuft sein Countdown, gewinnt Claudys eigenes nie zuerst (es bräuchte nach dem Bau noch 120 s). Nur ein
   Angriff hilft. Abbrechen muss er nur, wenn er keine Schmiede hat. Kommt der Angriff zu spät, ist die Partie
   so oder so verloren.
7. **Ein Mensch ist ein Hindernis, das bleibt:** offen. Die Fallen-Prüfung zählt Figuren als begehbar, gegen
   einen Menschen im Ausgang hilft auch `escape` nicht. Steht der Gegner im einzigen Ausgang, könnte Claudy in
   der Tasche etwas Sinnvolles tun statt zu warten. Ebenfalls offen: Waren, die der Gegner vor Claudys Tür legt
   (Schmiede in Partie 2), räumt Claudy erst weg, wenn er die Tür braucht.

Aus Partie 4:

8. ~~Liegendes Gold holen, auch während des Häuserbaus~~ (erledigt, 23.12.2026, Messung oben unter "Liegendes Gold").
9. Offen, noch nichts gemessen: **Verstopftes Tor:** den Gegenstand aus dem offenen Tor nehmen (dann ist es frei) oder das andere Tor angreifen.

Ideen:

- Bewacht der Gegner Claudys Werkstatt, eine zweite bauen. Kostet aber das Weltwunder-Fundament (nur eine
  Baustelle zur Zeit), darum nicht ohne Messung.
- Eine Werkstatt gar nicht erst in eine Ecke bauen, deren Vorplatz eine Falle ist.

Werkzeuge zum Verstehen einer Partie: `pls simulate --map N --claudy-as S --timeline` (Absichten als Phasen), dieselbe Zeile ohne `--timeline` zeigt die Fundament-Tabelle, `pls simulate --claudy 100 --sites` (Claudys Fundamente in allen Partien ohne Sieg).

Messen: Unterschiede von wenigen Partien sind meist Zufall (jede Änderung verschiebt jede Partie, gegen den
Räuber kippen dann einige). Vor einer Entscheidung mit `--claudy 300` messen und die eingecheckte Version
(`git show HEAD:src/ai/claudy-brain.ts`) auf denselben Spielfeldern danebenstellen.
