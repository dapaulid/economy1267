# Claudy: Partien gegen Menschen und Lernliste

Claudy ist der Computerspieler, den Claude entwickelt (`src/ai/claudy-brain.ts`, Überblick in `CLAUDE.md`).
Gegen die anderen Charaktere wird Claudy mit `npm run simulate -- --claudy 100` gemessen. Hier stehen die
Partien gegen Menschen und was Claudy daraus lernen soll.

Aufzeichnungen liegen in `recordings/` und lassen sich nachspielen:

```bash
npm run simulate -- --replay recordings/dani_vs_claudy_1.json
npm run view -- --replay recordings/dani_vs_claudy_1.json --step 2300
```

Eine Aufzeichnung enthält nur die Tasten der Menschen, Claudy wird beim Nachspielen neu berechnet. Sie gilt
darum nur für den Stand des Spiels, in dem sie entstand. Ändert sich Claudy, weicht das
Nachspielen ab (`⚠ weicht ab ab Minute N`). Darum vor einer Änderung an Claudy ansehen.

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

4. **Fallen auch bei Zielen meiden,** nicht nur bei Waren: Liegt ein Ziel (z.B. die eigene Werkstatt-Tür) in
   einer Falle und der Gegner ist nah, nicht hineingehen, sondern warten oder später holen.
5. **Sich selbst befreien.** Findet Claudy mit Last nichts Erreichbares, legt er sie ab und räumt den Weg frei
   (wie im Angriffsteil). Das hätte ihn in Partie 2 nach Sekunden statt nach 7 Minuten befreit.
6. Zu prüfen: das fast fertige Fundament nicht abbrechen, wenn der Angriff ohnehin zu spät käme.
7. **Ein Mensch ist ein Hindernis, das bleibt.** Die Fallen-Prüfung zählt Figuren als begehbar. Steht der Gegner
   selbst im einzigen Ausgang, ist das auch eine Falle. Und vor der eigenen Tür liegende Waren des Gegners
   (Schmiede in Partie 2) sollte Claudy wegräumen, bevor er sie braucht.
