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
