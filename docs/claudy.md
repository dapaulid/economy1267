# Claudy: Partien gegen Menschen und Lernliste

Claudy ist der Computerspieler, den Claude entwickelt (`src/ai/claudy-brain.ts`, Überblick in `CLAUDE.md`).
Gegen die anderen Charaktere wird Claudy mit `npm run simulate -- --claudy 100` gemessen. Hier stehen die
Partien gegen Menschen und was Claudy daraus lernen soll.

Aufzeichnungen liegen in `recordings/` und lassen sich nachspielen:

```bash
npm run simulate -- --replay recordings/dani_vs_claudy_1.json
npm run view -- --replay recordings/dani_vs_claudy_1.json --step 2300
```

Eine Aufzeichnung gilt nur für den Stand des Spiels, in dem sie entstand. Ändert sich Claudy, weicht das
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

Offen, in dieser Reihenfolge:

1. **Köder erkennen.** Ein liegendes Holz nur holen, wenn der Weg dorthin kürzer ist als der Weg zum nächsten
   Baum plus das Fällen. Heute zählt nur "wo liegt eines".
2. **Keine Höhlen.** Nichts aus einer Sackgasse holen und keine Sackgasse betreten, wenn der Gegner in der Nähe
   ist. Das gilt auch für den Ausbruch, der Claudy in Partie 1 erst in die Nische geführt hat.
3. **Eigenes Weltwunder nicht abbrechen,** nur weil der Gegner ein Fundament legt. Ist Claudy weiter, lieber
   fertig bauen.
