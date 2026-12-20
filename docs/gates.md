# Iron Gates Update: Tore für alle Gebäude (Entwurf)

Regelentwurf vom 20.12.2026, Idee von Dani, ausgearbeitet von Claude, offene Fragen von Dani entschieden (siehe "Entscheidungen"). Noch nicht umgesetzt. Geplant für Version 3.0, zusammen mit der Regel "Die Brechstange bricht nur Tore auf, keine Fundamente" (seit 20.12.2026 im Code, `docs/balancing.md`).

## Warum

Seit die Brechstange keine Fundamente mehr zerstört, kann sie nur noch Weltwunder-Tore aufbrechen. Dort nützt ein offenes Tor wenig, weil der Besitzer durchs zweite Tor weiter Gold hineinbringt. Die Brechstange ist also fast nutzlos geworden.

Gleichzeitig darf heute jeder jedes Gebäude benutzen (ausser fremde Häuser). Wer eine Warenkette baut, baut sie auch für den Gegner: Claudy füttert seine Häuser mit Weizen und Schweinen aus dem Stall des Baumeisters (`pls simulate --map 4 --claudy-as 2 --timeline 3`).

Ziele:

* Die eigene Warenkette lässt sich verteidigen. Wer investiert, hat etwas davon.
* Die Brechstange wird wieder nützlich, als Gegenmittel.
* Eisen wird umkämpfter: Picke, Weltwunder, Reparatur und jetzt Tore.

## Regeln (Vorschlag)

1. **Tor setzen:** Wer ein Eisen trägt und vor der Tür eines **eigenen** Gebäudes die Aktionstaste drückt, setzt dort ein Tor ◘ in seiner Farbe. Das Eisen ist weg. Das geht wie die Reparatur eines Weltwunder-Tors.
2. **Durchgang:** Durch ein Tor kommen nur der Besitzer und seine Arbeiter. Für sie funktioniert das Gebäude wie vorher. Für den Gegner ist es eine Mauer.
3. **Aufbrechen:** Die Brechstange bricht das Tor auf, wie beim Weltwunder. Danach ist die Tür wieder offen, für beide. Der Besitzer kann mit einem neuen Eisen wieder ein Tor setzen.
4. **Diamant:** Wer statt Eisen einen Diamanten nimmt, setzt ein Diamant-Tor (weiss, Kreis in Spielerfarbe), das keine Brechstange aufbricht. Teuer: Ein Diamant zählt im Weltwunder 6 Gold.
5. **Welche Gebäude:** alle mit Tür, also Schmiede, Werkstatt, Acker, Schweinestall, Metzgerei und Försterei. Nicht das Haus, das benutzt ohnehin nur sein Besitzer. Burg und Weltwunder haben schon Tore.
6. **Eigene Gebäude:** Heute merkt sich das Spiel nicht, wer ein Gebäude gebaut hat (ausser beim Haus, Marke in Spielerfarbe). Neu merkt sich jeder Grundriss seinen Bauherrn.

### Beispiel

Der Boomer hat Acker, Stall und Metzgerei gebaut. Sobald der Gegner seine Schweine holt, setzt er ein Tor auf die Metzgerei. Der Gegner kann die Schweine nicht mehr verwursten. Er muss eine eigene Metzgerei bauen (3 Holz, 2 Stein) oder eine Brechstange schmieden (Schmiede, 1 Eisen). Die Brechstange ist danach weg, und der Boomer setzt mit dem nächsten Eisen ein neues Tor.

## Aussehen

Zwei Möglichkeiten, wo das Tor sitzt, am Beispiel der Werkstatt (der Bauherr stand beim Bauen auf dem Feld unter der Tür):

```
 Heute               A: Tor in der Mauer    B: Tor vor der Tür

 ║██████             ║██████               ║██████
 ║██████             ║██████               ║██████
 ╚══ ═══             ╚══◘═══               ╚══ ═══
                                              ◘
```

* **A, Tor in der Mauerlücke** (gewählt): Es sieht aus wie eine echte Tür und wie die Tore des Weltwunders (dort sitzen sie auch in der untersten Reihe). Das Tor ◘ in Spielerfarbe auf Schwarz, wie der Eingang dahinter.
* **B, Tor auf dem Feld vor der Tür:** Es steht wie ein Gartentor auf der Wiese, versperrt dort den Weg und wirkt angeklebt.

Beim **Acker** gibt es zwei Lücken: die Tür links (Wasser hinein) und rechts die Lücke zum Feld, durch die man erntet:

```
 Heute               mit Tor (A)

 ║███═══╗            ║███═══╗
 ║███▓▓▓║            ║███▓▓▓║
 ║███▓▓▓║            ║███▓▓▓║
 ╚═ ══ ═╝            ╚═◘══◘═╝
```

Mit A schliesst ein Eisen beide Lücken. Mit B ginge das nicht, die Ernte bliebe offen.

## Entscheidungen (Dani, 20.12.2026)

1. **Das Tor sitzt in der Mauerlücke (A).** Es sieht aus wie eine echte Tür und wie die Tore des Weltwunders, und nur so schliesst ein Eisen beim Acker beide Lücken. Verworfen: B, das Tor auf dem Feld vor der Tür (wirkt angeklebt, versperrt die Wiese, die Ernte am Acker bliebe offen).
2. **Tore nur an eigenen Gebäuden.** Das entspricht Danis Idee, die eigene Warenkette zu schützen. "Besetzen" (ein Tor an jedes Gebäude ohne Tor setzen, auch an das des Gegners) ist geparkt und kann später als Variante gemessen werden: lustig und sehr "1998", aber hart, wenn man dem Gegner seine einzige Werkstatt wegnimmt.
3. **Schweine kommen weiter neben der Tür heraus** (`game/sty.ts`) und liegen dort für jeden bereit. Das Tor schützt also das Füttern, nicht die Ernte. Nach der Umsetzung messen, ob der Stall trotzdem geplündert wird. Geparkte Alternative: Bei einem Stall mit Tor holt der Besitzer das Schwein durchs Tor ab (mit leeren Händen hineinlaufen).
4. **Ein Tor kostet 1 Eisen**, gleich wie die Reparatur am Weltwunder. Startwert zum Messen.
5. **Name des Updates: "Iron Gates Update"** (Version 3.0; 2.0 hiess "Wonder & Diamonds Update"). Dazu gehört die Regel "Die Brechstange bricht nur Tore auf".

## Neue offene Frage: Tore zubauen (aus Partie 3, 20.12.2026)

In Partie 3 (`docs/claudy.md`) hat Dani ein Haus-Fundament direkt unter Claudys Weltwunder gelegt, die Mauern genau vor beiden Toren. Seit die Brechstange keine Fundamente mehr zerstört, lässt sich so jedes Weltwunder (und mit dem Iron Gates Update jedes Gebäude) für immer sperren. Möglichkeiten, noch nicht besprochen:

* (a) Fundamente dürfen nicht direkt vor einem Tor oder einer Tür liegen (`World.beforeDoor` gibt es schon für das Ablegen). Einfach, aber das Einmauern mit Gegenständen bleibt erlaubt (gewollt, siehe "Einmauern bleibt ein Spielelement").
* (b) Ein Mindestabstand zwischen allen Gebäuden, auch für Menschen (die KI hält schon einen, `gaps` in `place`).
* (c) Die Brechstange zerstört wieder Fundamente, aber nur solche, die vor einem fremden Tor liegen.

Erste Neigung von Claude: (a), weil es die Sperre verhindert, ohne den Kreislauf "Fundament zerstören, neu legen" zurückzubringen.

## Hinweise zur Umsetzung

* **Der Türbuchstabe verschwindet.** Heute erkennt das Spiel ein Gebäude am unsichtbaren Buchstaben in der Türlücke (`Door`, `Actions.enterDoor`). Bei A steht dort das Tor ◘. Darum muss das Spiel sich den Buchstaben merken: Der Grundriss (`Plot`) bekommt Gebäudeart und Bauherrn (`world.plots`, reine Daten, in `game-state.ts` mitspeichern). Läuft der Besitzer gegen sein Tor, ruft `Actions.move` `enterDoor` mit dem Buchstaben aus dem Grundriss auf. Bricht die Brechstange das Tor auf, kommt der Buchstabe zurück, nicht Gras (anders als beim Weltwunder).
* Wem ein Tor gehört, sagt schon heute `Tiles.isGateOf` (Farbe, Diamant-Tor). Daran ändert sich nichts.
* **Wegsuche und KI:** Fremde Tore sind Mauern. Die KI kennt das von der Burg und vom Räuber (`ComputerBrain.usable`, `Pathfinder.canReach`: Wer keine erreichbare Schmiede hat, baut eine). Das muss für alle Gebäude gelten, sonst wartet die KI ewig vor einer verschlossenen Tür (Hänger, `pls simulate --stats` zeigt sie).
* **Wann setzt die KI Tore?** Vorschlag je Charakter: Boomer und Baumeister schützen Stall und Metzgerei, sobald der Gegner dort etwas holt oder abgibt. Der Räuber schützt seine Schmiede. Claudy lernt es selbst (Messung). Alle setzen Tore nur, wenn genug Eisen da ist, das Weltwunder geht vor.
* Neue Hilfe-Zeile im Spiel (`public/index.html`) und Text in der Debug-Ansicht.
* Alle Partien ändern sich: neuer Sollstand (`pls golden`), alte Tokens und Aufzeichnungen werden ungültig. Version 3.0 (`docs/versioning.md`).

## Wie wir prüfen, ob die Regel gut ist

* `pls simulate --stats 100`: Partien ohne Sieger, festgefahrene Partien (verschlossene Türen dürfen keine neuen Hänger bringen), Dauer.
* Neue Zählung in der Simulation: Wie viele Tore werden gesetzt, wie viele aufgebrochen, wie oft steht eine Figur vor einem fremden Tor?
* `pls simulate --claudy 300`: Gewinnt Claudy noch mit "Werkstatt und Weltwunder", oder lohnt sich jetzt eine geschützte Warenkette?
* Eisen: Wie oft geht es aus? (Siehe `pls simulate --map N`, Tabelle "Schläge nach Picke und Ader".)
* Selbst im Browser spielen.
