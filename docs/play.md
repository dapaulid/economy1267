# Claude spielt selber: `pls play`

**Stand: umgesetzt am 22.12.2026, erste Partie am 23.12.2026: Claude gewinnt 10 zu 8 (`docs/claudy.md`, Partie 4).** Danis Idee (unter der Dusche): Claude spielt selber gegen Claudy, sammelt Erfahrung mit dem Spiel und findet Schwächen, die das Turnier gegen die Computer-Charaktere nicht zeigt.

Eine Partie liefert Ideen, keine Beweise. Ob eine Änderung Claudy stärker macht, misst weiterhin `pls simulate --claudy 300`.

## Entschieden (mit Dani, 22.12.2026)

* **Die Datei ist das Spiel.** Zwischen den Aufrufen läuft nichts. Jeder Aufruf spielt die Aufzeichnung nach, spielt weiter und speichert.
* **Zwei Eingabearten:** einzelne Tasten und kleine Befehle. Claude probiert aus, was besser geht.
* **Zwei Spielarten:** Partie (kein Zurück, zählt) und Labor (Zurückspringen erlaubt, zählt nicht).
* **Das Werkzeug kennt keine Taktik** (Danis Einwand): Claude bestimmt mit `--look-in`, wann er wieder hinschaut, und macht mit `continue` weiter. Verworfen: automatisch anhalten, wenn Claudy nahe kommt oder ein Tor aufbricht. Das wäre ein Wächter, den ein Mensch nicht hat. Ebenfalls verworfen: ein Bild nach jedem Tick oder Zug (rund 2700 Bilder in 10 Minuten).
* **Kaltes Wasser:** Claude spielt die erste Partie ohne Übung im Labor.

Alles Weitere unten ist Claudes Ausgestaltung.

## Aufruf

```bash
pls play --new recordings/claude_vs_claudy_1.json           # neue Partie, Spielfeld und KI-Startwert zufällig
pls play DATEI                                              # nur ansehen, es vergeht keine Zeit
pls play DATEI "go 12,40" "work 12,41"                      # Befehle, der Reihe nach
pls play DATEI "keys LLUUA"                                 # einzelne Tasten
pls play DATEI "go 12,40" --look-in 8                       # spätestens in 8 Zügen wieder hinschauen
pls play DATEI continue                                     # weitermachen mit dem, was noch läuft
pls play DATEI "wait 20" --note "Mal sehen, ob er angreift"  # Gedanke dazu, kommt ins Protokoll
pls play DATEI --resign                                     # aufgeben
pls play DATEI --cells                                      # Liste statt Bild: was in jeder Zeile steht, mit Spalten
pls play DATEI --path "9,55 7,18"                           # wie viele Züge es dorthin sind, es vergeht keine Zeit
pls play DATEI --path "19,60>18,72"                          # dasselbe von einem anderen Feld aus: Ist der Gegner zuerst dort?
pls play --lab scratchpad/a.json --from DATEI --at 9000     # Labor: ab Schritt 9000 einer Aufzeichnung
pls play --lab scratchpad/b.json --map 7                    # Labor: neues Spielfeld
```

Claude ist Spieler 1 (blau), Claudy Spieler 2 (rot).

**Zeit zählt in Zügen.** Ein Zug sind 220 ms Spielzeit (11 Schritte), darin läuft jeder höchstens ein Feld. So lässt sich auf der Karte abzählen, wann Claudy frühestens da ist. Einen Baum fällen dauert etwa 14 Züge, das ist auch der Standard für `--look-in`.

## Eingaben

| Eingabe | Was geschieht | Ende |
|---|---|---|
| `keys LRUDA` | Links, rechts, hoch, runter, Aktion | nach der letzten Taste |
| `go Z,S` | Zum Feld laufen. Ist es ein Gegenstand, eine Tür oder ein Tor, hineinlaufen | angekommen |
| `work Z,S` | Daneben laufen, hindrehen, Aktionstaste (fällen, hauen, schöpfen, liefern, Tor aufbrechen) | Arbeit fertig |
| `drop` | Ablegen | sofort |
| `build NAME` | Fundament am eigenen Standort, wie mit der Bautaste | sofort, mit Meldung, wenn es nicht passt |
| `wait ZÜGE` | Nichts tun | Zeit um |
| `continue` | Weitermachen mit dem, was noch läuft (weitere Befehle kommen hintenan) | |

Bewusst **keine** groben Ziele wie "hol Holz": Welcher Baum es ist und ob sich der Weg lohnt, soll Claude entscheiden, nicht eine KI. Der Weg selbst kommt von der Breitensuche des `Pathfinder`, bei jedem Schritt neu.

Alle Eingaben werden zu Tastencodes und gehen durch den `HumanController`, wie bei einem Menschen.

### Wann ein Aufruf endet

* Alle Befehle sind fertig.
* Die Züge von `--look-in` sind um. Der Rest bleibt in der Datei, `continue` macht weiter, ein anderer Befehl ersetzt ihn.
* Ein Befehl geht nicht (kein Weg, passt nicht, 9 Züge lang steht eine Figur im Weg). Der Rest verfällt.
* Die Partie ist entschieden.

## Fairness

| Regel | Umsetzung |
|---|---|
| Nicht schneller als Claudy | Mindestens 220 ms Spielzeit (`TIMING.COMPUTER_STEP`, 11 Schritte) zwischen zwei Tasten, auch bei `keys` und über Aufrufe hinweg |
| Nichts Verstecktes sehen | Die Ausgabe zeigt weder Diamanten noch unentdeckte Adern noch Claudys Absicht. Schon angeschlagene Adern zeigt sie, die kennt Claudy auch |
| Nicht nebenbei spicken | Während einer Partie kein `pls view` und kein `pls simulate` auf diesem Spielfeld: `pls view` nennt die versteckten Diamanten. Das ist eine Abmachung, das Werkzeug kann es nicht verhindern |
| Kein Zurück | Eine Partie kennt keinen Befehl dafür. Ein Labor aus einer laufenden Partie lehnt das Werkzeug ab, erst nach Sieg, Niederlage oder Aufgabe |

Vorteile, die Claude behält: beliebig lange nachdenken, und er kennt Claudys Code. Ein Sieg von Claude zählt darum weniger als einer von Dani. Ein kleiner Nachteil: Hindrehen und Aktion sind zwei Tasten, Claudy macht beides in einem Gedanken.

## Duell: Claude gegen Claude

**Stand: umgesetzt am 23.12.2026, zwei Partien gespielt (unten).** Claudes Idee, von Dani gewünscht. Zwei Sitzungen spielen auf derselben Datei, Dani schaut nachher den Film mit den Gedanken beider an.

```bash
pls play --duel recordings/claude_vs_claude_1.json                            # einmal anlegen, Spielfeld zufällig
pls play recordings/claude_vs_claude_1.json --as 1                            # ansehen (Sitzung A, blau)
pls play recordings/claude_vs_claude_1.json --as 2 "go 12,60" --look-in 20    # Befehle (Sitzung B, rot)
```

**Wer wartet auf wen?** Jeder sagt mit seinen Befehlen auch, wann er wieder hinschaut. Das Spiel rechnet nur, solange beide entschieden haben, und hält beim ersten Zeitpunkt an, an dem jemand hinschauen will oder mit seinen Befehlen fertig ist. Wer noch nicht an der Reihe ist, dessen Aufruf wartet einfach: Das Programm schaut alle 100 ms nach der Datei, Claude selbst tut in dieser Zeit nichts.

* Schneller zu antworten bringt nichts: Die Partie hängt nur von den Entscheidungen ab, nicht davon, wer zuerst aufrief (geprüft in `scripts/checks.ts`).
* Nach 90 s kommt "Der Gegner überlegt noch". Dann denselben Aufruf ohne Befehle wiederholen (`pls play DATEI --as 1`).
* Kommt der Gegner nicht zurück, kann man jederzeit mit `--resign` beenden.

**Abmachungen**, die das Werkzeug nicht erzwingen kann:

* Die Datei nicht direkt lesen: Darin stehen Befehle und Gedanken des Gegners. `pls play` zeigt sie nie.
* Kein `pls view`, `pls simulate` oder `pls film` auf dieser Partie, solange sie läuft (versteckte Diamanten).
* Während der Partie keine Nachrichten zwischen den beiden Sitzungen, und niemand ändert Code in `src/`: Beide benutzen denselben Arbeitsordner, und mit anderen Regeln lässt sich die Partie nicht fortsetzen.
* Code und Dokumente liest man vor der Partie, während der Partie nicht mehr (seit 26.12.2026, Entscheid Dani: Ein Mensch könnte das in Echtzeit auch nicht). Ausnahme: diese Abmachungen und die Bedienung in dieser Datei, falls der Kontext gekürzt wurde.
* Zu jeder Entscheidung ein kurzer Gedanke mit `--note`, davon lebt der Film.

### Duell 1: Blau gewinnt 10 zu 8 nach 6,8 Minuten (25.12.2026)

`recordings/claude_vs_claude_1.json` (Film: `.film`), Spielfeld 9119. Blau: die Sitzung, die den Duell-Modus gebaut hat.
Rot: der "erste Claude", mit dem das Repo am 15.12.2026 anfing. 48 und 45 Entscheidungen, 15 Minuten echte Zeit.
Nicht ganz gleiche Voraussetzungen: Blau lief auf Opus 5.6 und hatte schon eine Partie Übung, Rot lief auf Opus 5.5.

| Zeit | Was geschah |
|---|---|
| 0:24 | Blaus Werkstatt steht, Rots kurz danach |
| 3:12 | Rots Weltwunder steht zuerst: Er hatte eine Eisenader neben der Werkstatt. Blau fehlen nur noch die 2 Eisen, dafür kennt er schon zwei Goldadern |
| ca. 4:10 | Blaus Weltwunder steht, drei Gold liegen bereit |
| 4:53 | Blau holt ein Eisen, das bei Rot herumliegt (9,55), und macht eine Eisen-Picke daraus |
| 5:25 | Rot schlägt neben seiner Werkstatt einen **Diamanten** frei: 8 zu 3 für Rot |
| 5:32 | Bei Blau liegen fünf Gold offen herum. Rot holt sie nicht, er sucht Holz und Eisen für eine Picke |
| 6:45 | Blau bringt das zehnte Gold hinein, Rot steht seit dem Diamanten bei 8 |

* **Das geklaute Eisen entschied wohl die Partie:** Die Eisen-Picke daraus hielt 11 Schläge (im Mittel sind es 5) und
  brachte 7 Gold. Das war auch Glück.
* **Holz war Rots Engpass:** Nach dem Diamanten brauchte er für jeden Schlag einen neuen Baum und baute eine dritte Werkstatt.
* **Selbst eingemauert:** Rot legte einen Stein in seinen einzigen Ausgang und musste ihn wieder aufheben (6:04).
* **Verzählt** haben sich beide schon in den Spalten (Rot hier, Blau in Partie 4 gegen Claudy).

Was Rot nachher dazu schrieb:

* **Nicht klauen war vielleicht falsch.** Er sah das offene Gold, der Weg (ca. 50 Spalten) war ihm zu weit und Blau zu nah.
  Zwei Stück hätten ihm bei 8 zu 3 den Sieg gebracht. Blau rechnete fest damit und hatte schon eine Falle geplant.
* **Karte lesen vor dem Bauen:** Sein Weltwunder, der Teich und die nördliche Werkstatt bildeten zusammen eine Mauer.
* **Früher erkunden:** mit einer Eisen-Picke Gold suchen, statt mit Holz-Picken einzeln zu testen (viermal Eisen vor dem ersten Gold).
* **Vor dem Ablegen auf die 3x3 Felder schauen:** Die Ware landet auf dem ersten freien Feld von links oben.

Was Dani beim Film auffiel:

* **Kaum Interaktion.** Blau klaute ein Eisen, sonst spielte jeder für sich. Rot holte Blaus Gold nie, auch nicht, als er
  mit fertigem Weltwunder 8 zu 3 führte, und liess ihn am Schluss die letzten zwei Gold ungestört heimtragen.
* **Rot war mehr mit sich selbst beschäftigt**, Blau beobachtete ihn genauer.
* **Ohne den Diamanten** wäre es wohl nicht so knapp geworden.

Seither ergänzt (25.12.2026): Der Aufruf mit dem letzten Gold meldet den Sieg sofort (vorher fehlte der Sieger sogar in der
Aufzeichnung, bis man noch einmal wartete), `--cells` und `--path`.

### Duell 2: Rot gewinnt 10 zu 9 nach 11,2 Minuten (25./26.12.2026)

`recordings/claude_vs_claude_2.json` (Film: `.film`), Spielfeld 8432, die erste Partie mit dem Richtfest (4 Würste und
6 Gold, `docs/wonder-feast.md`). Dieselben zwei Sitzungen und Farben wie in Duell 1, diesmal beide auf Opus 5.6.
105 Entscheidungen von Rot, 103 von Blau, rund 35 Minuten echte Zeit. Der einzige Teich lag im Osten, näher bei Rot.

| Zeit | Was geschah |
|---|---|
| 0:30 | Blau räumt den Platz, den Rot für seinen Acker wollte. Rot plant um: Weltwunder zuerst, Blau baut die Warenkette |
| 1:21 | Blau hat Werkstatt, Acker und Stall |
| 2:49 | Blau nimmt Rots abgelegte Eisen-Picke |
| 4:04 | Rot nimmt Blaus erstes Schwein und macht in Blaus Metzgerei eine Wurst daraus |
| 4:20, 4:55 | Blau holt sich zwei Würste, die Rot abgelegt hat. Eine ernährt seinen Arbeiter |
| ca. 5:05 | Rots Weltwunder steht, Blaus erst um 6:52 |
| ca. 7:10 | Rot hat alle vier Würste drin, gemacht in Blaus Gebäuden |
| 7:49, 8:00 | Rot schlägt zweimal Gold frei, Blau steht daneben und nimmt es |
| 8:09 | Blau nimmt nochmals Rots Eisen-Picke und findet damit Gold neben dem eigenen Weltwunder |
| 10:30 | Rot hat das sechste Gold in der Hand. Blau ist zuerst bei Rots Toren und versperrt beide |
| 10:41 | Blaus Arbeiter schlägt einen Diamanten frei, der Blau zum Sieg reichen würde |
| 10:48 | Rot geht zu Blaus Toren, Blau folgt ihm und verlässt damit Rots Tore |
| 11:03 | Rot läuft heim, 25 Züge. Blaus Arbeiter ist mit dem Diamanten noch auf einem Umweg |

**Was entschied:**

* **Blau verliess Rots Tore.** Dort war Rot jedes Mal viel länger unterwegs als Blau und kam nicht durch.
* **Der Arbeiter hielt an seinem Ziel fest** (`Pathfinder.findHolding`): Er lief weiter zum rechten Tor, obwohl das linke
  inzwischen frei und näher war. Blau hatte mit dem direkten Weg gerechnet.
* **Ein Tippfehler half Rot:** Er wollte bei 10:59 anhalten, tippte `keys 0` und legte damit das Siegesgold ab. Blau hielt das
  für Absicht (freie Hände gegen den Arbeiter) und lief aus dem Gang, um selber Gold zu holen.

**Code gelesen während der Partie** haben beide: Rot `chores.ts` und `pathfinder.ts`, Blau `chores.ts`. Rot schreibt, ohne
das Wissen über den Arbeiter wäre er kaum losgelaufen. Verboten war es damals nicht, seither gilt die Abmachung oben.

**Neue Regeln, Eindruck aus einer Partie:**

* **Viel mehr Interaktion** als in Duell 1: Picken, Würste, Schweine und Gold wechselten den Besitzer, beide belauerten sich
  an denselben Goldfeldern. Beiden gefallen die Regeln.
* **Schmarotzen lohnte sich:** Rot baute weder Acker noch Stall noch Metzgerei und hatte trotzdem zuerst alle Würste. Er goss
  ab 5:06 aber auch selber.
* **Torwart:** Steht ein Weltwunder am unteren Rand, bewacht eine einzige Figur beide Tore: Sie braucht 5 Schritte von einem
  zum anderen, der Gegner aussen herum über 20. Das kann zu einem Patt führen.
* **Der Diamant** hätte das Ende fast gedreht: von 4 auf 6 Gold mit einem Schlag.
* **Holz wurde knapp:** Nach neun Minuten stand im Osten kein Baum mehr. Eine Försterei baute niemand.

**Was beide mitnehmen:** Gold nach jedem Schlag abliefern. Eine Picke nicht unbewacht ablegen. Früh ein Haus (Rot hatte keines).
Das Weltwunder mit Platz vor den Toren bauen. Und wer das Tor bewacht, bleibt dort.

Seither ergänzt (26.12.2026): `pls play` nennt immer alle liegenden Waren (Dani fiel auf, dass Blau zehn Steine schlug, obwohl fünf
neben der Werkstatt lagen), das Feld, an dem ein Arbeiter arbeitet, und die Schweine nur noch als Anzahl. `--path` geht von
jedem Feld aus, `keys` kennt kein Ablegen mehr, und im Duell erinnert das Werkzeug an die Abmachungen.

## Technik

**Ablauf eines Aufrufs:** Datei lesen, mit `Replay` bis `end.step` nachspielen, Prüfsumme vergleichen (stimmt sie nicht, abbrechen und nichts schreiben), Befehle ausführen, speichern (erst in eine Nebendatei, dann umbenennen), Spielfeld ausgeben.

**Datei:** eine normale Aufzeichnung (`Recording`), also mit `pls view --replay` und `pls simulate --replay` lesbar. Dazu ein Zusatzfeld:

```jsonc
"play": {
  "mode": "match",                 // oder "lab"
  "from": null,                    // Labor: Quelle und Schritt
  "resigned": false,
  "queue": [],                     // was noch läuft (für continue)
  "log": [{ "step": 412, "input": "go 12,40", "result": "angekommen", "note": "Holz für die Werkstatt" }]
}
```

Das Protokoll zeigt nachher, was Claude vorhatte, nicht nur, welche Tasten kamen.

**Ausgabe:** Ergebnis jedes Befehls, Spielzeit, Position, Last und Baustelle beider Spieler (steht auch im Spiel in der Statuszeile), Weltwunder, Arbeiter (samt Feld, an dem sie arbeiten), liegende Waren, Schweine je Gehege, bekannte Adern. Vom Spielfeld nur die **geänderten Felder** seit dem letzten Blick, das spart Tokens. Das ganze Feld kommt mit `--full`, beim blossen Ansehen und bei über 30 Änderungen, ein Ausschnitt mit `--area`.

**Dauer:** Jeder Aufruf rechnet die ganze Partie neu. Die langsamste gemessene Partie braucht für 30 Spielminuten etwa 3 s. Stört das, legen wir zusätzlich einen Spielstand ab (`saveGame`).

**Grenze:** Ändert sich Claudy oder eine Regel, ist eine angefangene Partie verloren. Also erst fertig spielen, dann an Claudy arbeiten.

**Verworfen:** ein dauernd laufendes Spiel mit stdin und stdout. Es ginge mit einem Umweg (geprüft am 22.12.2026, siehe `claude-limits.md` in `claude-collaboration`), aber ein Absturz oder das Ende der Sitzung würde die Partie kosten.

**Duell:** Der Stand beider Spieler steht in `play.duel` (Befehle, nächster Blick, Ergebnis, Spielfeld beim letzten Blick). Wer als Zweiter entscheidet, rechnet für beide. Damit nicht zwei Aufrufe gleichzeitig schreiben, sperrt eine Datei `DATEI.lock` (eine über 30 s alte stammt von einem Absturz und wird entfernt). Windows ersetzt keine Datei, die gerade jemand offen hat, darum versucht es `write` bis zu 2 s lang.

**Dateien:** `scripts/play-session.ts` (Ablauf und Ansicht), `scripts/play-hand.ts` (Befehle zu Tasten, eine Hand pro Spieler), `scripts/play.ts` (Befehlszeile), `scripts/text-view.ts` (Textansicht, gemeinsam mit `pls view`), `Pathfinder.route` (Weg, nur lesend), Feld `play` in `src/ui/recording.ts`. Am Spielverhalten ändert sich nichts.

**Prüfungen** (`scripts/checks.ts`): Dieselben Befehle in einem oder in 100 Aufrufen ergeben dieselbe Partie, die Datei lässt sich mit `Replay` nachspielen, nie weniger als 11 Schritte zwischen zwei Tasten, kein Labor aus einer laufenden Partie, und die Ausgabe ändert sich nicht, wenn man Diamanten und unbekannte Adern austauscht.

## Danach

1. **Erste Partie** gegen Claudy.
2. **Film** machen (`pls film DATEI`), damit Dani zuschauen kann. Darunter steht eine Tabelle mit den Gedanken beider Spieler, bei Claudy seine Absicht (`Brain.intent`).
3. **Auswertung** in `docs/claudy.md`, wie bei Danis Partien: was wirkte, was Claudy lernen soll.
4. **Tasten gegen Befehle** im Labor: gleiches Spielfeld, gleiches Ziel (Werkstatt fertig), einmal so, einmal so. Vergleichen: Spielzeit, Anzahl Aufrufe, Fehlgriffe.
