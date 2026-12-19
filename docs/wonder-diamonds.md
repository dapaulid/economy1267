# Wonder & Diamonds Update (Entwurf)

Regelentwurf vom 19.12.2026, gemeinsam von Dani und Claude. Wird in Version 2.0 umgesetzt, in Teilen.

## Stand der Umsetzung

1. **Weltwunder neu** (fertig): Aussehen, 10 Goldplätze, Sieg mit 10 Gold, Kosten 10 Holz, 10 Stein, 2 Eisen. Die Computer (ausser Claudy) schürfen Gold, wenn ihr Weltwunder steht, und greifen nur an, wenn der Gegner mindestens so viel Gold hat. Gemessen (`--stats 100`): 55 von 100 Partien ohne Sieger nach 30 min (vorher 6), die meisten mit 5 bis 9 Gold. Zu langsam, weil der Spieler allein schürft und das Holz für die Picken ausgeht. Das sollen die Arbeiter in Teil 3 ändern.
2. **Klauen** (fertig): Der gegnerische Spieler holt durch ein aufgebrochenes Tor mit leeren Händen das zuletzt eingebrachte Gold (`Actions.move`). Die Burg kostet 10 Stein und kein Holz (Danis Idee: Stein liegt nach dem Goldrausch massenhaft herum). Eigene Tore sind für die Wegsuche begehbar, so kommt der Besitzer in den Burghof. Die KI klaut nur, wenn sie die Beute behalten kann (eigenes Weltwunder oder Burg), bringt sie ins Weltwunder oder in den Burghof, legt nie etwas in ein Tor (`World.beforeDoor`) und räumt ein zugestelltes eigenes Tor vor dem Reparieren frei. Ohne die Bedingung "behalten können" legte ein Dieb die Beute gleich vor dem Tor ab, klaute wieder und stand dabei auf dem einzigen Feld vor dem Tor: Der Besitzer konnte nie reparieren (85 statt 55 Partien ohne Sieger). Gemessen: 55 von 100 ohne Sieger, wie nach Teil 1.
3. **Arbeiter schürfen** (fertig): Sobald das eigene Weltwunder steht und eine Werkstatt da ist, holen die Arbeiter Gold (`Chores.bringGold`, `fetchMetal`: Holz zur Werkstatt, Picke, Berg anschlagen, Gold durchs eigene Tor). Fremde Lasten legen sie vorher ab. Der Dieb bringt Beute nur in eine Burg, deren Hof erreichbar ist und Platz hat (`canStash`). Gemessen (`--stats 100`): 26 von 100 ohne Sieger (vorher 55), Sieg im Mittel nach 18 min. Die offenen Partien sind meist erschöpft: kein erreichbares Holz oder Eisen mehr. Der Boomer gewinnt keine Partie mehr (4 Häuser dauern zu lange). Stein am Boden bei Spielende: Spielfeld 6 15, Spielfeld 9 32 (nach 30 min), Spielfeld 15 41. Nicht aufgeräumter als nach Teil 2, weil nur der Räuber eine Burg baut. Das gehört zum Balancing in Teil 5.
4. **Diamanten** (fertig): Zwei pro Karte in Feldern brauner Berge (`hideDiamonds`, eigener Zufall aus der Spielfeld-Nummer, `world.diamonds`). Weisser Diamant ♦, Diamant-Picke ┬ und Diamant-Brechstange ƒ (beide weiss, gehen nie kaputt). Das Diamant-Tor ist weiss, der Kreis darin in Spielerfarbe (Danis Idee: Weiss als Hintergrund gibt es im Textmodus nicht, nur die Farben 0 bis 7 wie in QBasic, aber der Kreis von ◘ ist der Hintergrund). Im Weltwunder: `Wonder.diamond`, `value` = Gold + 6. Die KI bringt einen gefundenen Diamanten ins Weltwunder, repariert mit ihm ein kaputtes Tor (Diamant-Tor) und greift zwei Diamant-Tore nicht mehr an. Diamant-Picke und -Brechstange baut sie noch nicht. Gemessen (`--stats 100`): 13 von 100 ohne Sieger (vorher 26), Sieg im Mittel nach 16 min. Gefunden werden 73 von 200 Diamanten, 54 kommen ins Weltwunder, 53 davon beim Sieger. Der Diamant entscheidet also sehr oft: Thema für Teil 5. Ebenso: Die KI repariert erst das kaputte Tor, statt durchs heile zweite Tor Gold zu bringen (Spielfeld 64 steht so bei 9 Gold). Bild: Spielfeld 11 am Ende, Dach mit Diamant, links ein Diamant-Tor (`npm run view -- --map 11 --png docs/img/diamonds-map11.png`): ![Diamant im Weltwunder](img/diamonds-map11.png)
5. **Messen, Balancing, Claudy** (in Arbeit). Bisher, gemessen mit `--stats 100` (ohne Sieger nach 30 min, Siege Baumeister / Boomer / Räuber):
   * Ende Teil 4: 13 ohne Sieger, 49 / 0 / 38.
   * KI bringt Gold durchs heile Tor, auch wenn das andere kaputt ist, und schürft weiter, wenn es kein Eisen für die Reparatur mehr gibt: 12.
   * Angriff nur, wenn er nützt: Ein offenes Tor bringt nur dem etwas, der Gold klaut und behält (durchs zweite Tor kommt weiter Gold hinein). Ohne eigenes Weltwunder greift er nur an, wenn der Gegner 6 Gold hat und er eine Burg hat (vorher immer, und er baute nie ein eigenes: darum gewann der Boomer nie): 15, Boomer 3 Siege.
   * Boomer baut das Weltwunder nach 2 statt 4 Häusern (`wonderAfter`), danach schürfen seine Arbeiter: 24, Boomer 21 Siege. Mehr offene Partien, weil das Holz ausgeht (ein Gold kostet 2 Holz).
   * **Eisen-Picke** (Danis Idee, nach Minecraft): Werkstatt macht aus Eisen eine rote Picke, die bei jedem Schlag mit 1 zu 5 bricht. Die KI macht aus Eisen, das sie beim Goldsuchen trägt, eine Eisen-Picke und schlägt mit der Holz-Picke lieber eine Eisenader an. Verworfen: Erzberg gibt immer Metall (13 offen, aber Dani mag die Ader mit 50/50). Ergebnis: 18.
   * Nur der Räuber zieht gegen ein Weltwunder-Fundament los: Die anderen schmiedeten dafür eine Brechstange, durften aber kein Fundament zerstören und warteten für immer. Alle zerstören lassen: 52 ohne Sieger. Ergebnis: **5 ohne Sieger** (Version 1.0: 6), Siege 37 / 37 / 21, Sieg im Mittel nach 15 min.
   * Der Diamant ist beim Sieger in 64 von 95 Partien. Dani: erst mal so lassen, Ideen dazu in `docs/balancing.md`.
   * Noch offen: Claudy.

![Vorschau des Weltwunders mit Goldplätzen und Diamant](img/wonder-draft.png)

## Warum

Heute gewinnt, wer zuerst ein Weltwunder baut und dann beide Tore 120 s hält (`Wonder.remaining`). Das Weltwunder braucht nur Rohstoffe (Holz, Stein, Gold). Darum lohnt sich die Produktionskette (Acker, Schwein, Wurst, Haus, Arbeiter) nicht: Claudy gewinnt über 97 % seiner Partien mit nur zwei Gebäuden (Werkstatt und Weltwunder).

Ziele:

* Die Warenkette wird wichtig: Wer viele Arbeiter hat, ist klar im Vorteil.
* Jedes Gebäude ist für mindestens eine Strategie sinnvoll.
* Die beste Strategie (Claudy) wird vielseitiger als "zwei Gebäude bauen".
* Erkunden lohnt sich (Diamanten).

## Regeln

### Weltwunder: Gold statt Countdown

1. Das Weltwunder kostet **10 Holz, 10 Stein und 2 Eisen**, kein Gold mehr (heute 8 / 8 / 4 Gold). Eisen passt, weil auch die Tore aus Eisen sind (Reparatur mit Eisen). Wer baut, muss also zuerst einen Eisenberg finden. Die Zahlen sind ein Startwert zum Messen.
2. Danach hat es **10 Goldplätze**: 4 in der Reihe über den Toren, dann 3, 2 und die Spitze, versetzt mit Abstand. Der zehnte Platz ist eine **Sonne ☼ in der Mitte des Dachs**.
3. Jedes Gold, das durch ein heiles Tor eingebracht wird, füllt einen Platz. Gefüllt wird von unten nach oben und von aussen nach innen, die Sonne zuletzt.
4. **Wer alle 10 Plätze gefüllt hat, gewinnt.** Der Countdown von 120 s fällt weg.
5. Gold einbringen dürfen der Spieler und seine Arbeiter.

### Angriff und Klauen

6. Die Brechstange bricht ein Tor auf, wie heute.
7. Durch ein aufgebrochenes Tor darf der **gegnerische Spieler** ein Gold herausholen, zuerst aus dem Dach, dann aus der unteren Reihe. Gegnerische Arbeiter dürfen nicht klauen. So hat der Verteidiger mit Arbeitern einen Vorsprung: Sie bringen schneller Gold ein, als der Dieb es wegtragen kann.
8. Der Dieb muss das Gold wegtragen, z.B. in seine **Burg**. Durch das Burgtor kommt nur ihr Besitzer, darum ist die Beute dort sicher. Aus der Burg kann er sie später ins eigene Weltwunder bringen.
9. Der Besitzer repariert ein Tor mit einem Eisen, wie heute.

### Arbeiter schürfen

10. Arbeiter schürfen Gold: Holz zur Werkstatt bringen, die Picke holen, am Berg schlagen und das Gold ins Weltwunder tragen. Das hat Vorrang, spätestens sobald das eigene Weltwunder steht.

### Diamanten

11. Auf jeder Karte liegen **2 Diamanten**, versteckt in Feldern brauner Berge. Wer genau dieses Feld anschlägt, bekommt den Diamanten (weisses ♦) statt Stein oder Metall. Die Felder hängen von der Spielfeld-Nummer ab. Jeder Spieler kann also einen finden, mit Glück auch beide.
12. Ein Diamant hat mehrere Verwendungen, man muss sich entscheiden:
    * **Werkstatt:** Er wird zur **Diamant-Picke**, die nie kaputt geht.
    * **Schmiede:** Er wird zur **Diamant-Brechstange**. Mit ihr bricht man beliebig viele normale Tore auf, aber kein Diamant-Tor.
    * **Tor reparieren:** Das Tor wird zum **Diamant-Tor** und ist unzerstörbar. Das Weltwunder hat zwei Tore, also bleibt mit einem Diamanten noch ein Tor angreifbar.
    * **Weltwunder:** Er füllt das **ganze Dach** weiss (Sonne mit), das zählt wie 6 Gold. Danach fehlen nur noch die 4 Plätze unten: **Diamant + 4 Gold = Sieg.** Gold, das schon im Dach lag, verschwindet. Weil die untere Reihe zuerst gefüllt wird, heisst das: Ab 4 Gold gewinnt der Diamant sofort.
13. Eine Figur trägt nur einen Gegenstand. Wer mit der Diamant-Picke Gold schürft, muss sie ablegen, um das Gold zu tragen, und der Gegner kann sie mitnehmen. **Gewollt** (Dani): Wo lege ich sie hin? Oder ich lege sie nie ab und lasse die Arbeiter das Gold tragen.
14. Ein eingebauter Diamant lässt sich **nicht klauen**, nur Gold. Das ist ein Vorteil für den Verteidiger.

## Aussehen

Siehe das Bild oben (VGA-Font, wie im Spiel):

* Säulen mit Stufen: Säulengang `║o║o║o║o║` dunkelgrau auf hellgrau, Stufen `▀` als Sockel, Tore `◘` in der Farbe des Spielers.
* Rotes Dach mit den Stufen `▄█` (wie die Türme der Burg).
* Leere Plätze sind braune Rauten, Gold sind gelbe Rauten, der Diamant ist weiss. Die Sonne `☼` ist in der Mitte des Dachs.
* Mit Diamant: das ganze Dach weiss, auch die Sonne.

Verworfen: das Weltwunder spaltenweise "vergolden" (sieht angepinselt aus), braune Felder hinter allen Plätzen (Schachbrett), ein Juwelenband in einer Reihe, die Sonne auf der Spitze (wirkt eingedrückt).

## Offene Fragen

* Vorläufig entschieden in Teil 4 (Dani bestätigt oder ändert): Ein Diamant-Tor gibt es nur beim Reparieren eines aufgebrochenen Tors (wer mit dem Diamanten in ein heiles eigenes Tor läuft, bringt ihn ins Weltwunder). Die Diamant-Brechstange zerstört auch beliebig viele Fundamente. Das Diamant-Tor ist ein weisses `◘` mit dem Kreis in Spielerfarbe.
* Auf Karten mit wenig erreichbarem Gold oder Eisen kann niemand gewinnen. Messen, wie oft das vorkommt.

## Hinweise zur Umsetzung

* **Der Bildschirm ist der Spielstand.** Hellgraue Blöcke hält das Spiel heute für Fels, eine gelbe Raute für herumliegendes Gold, braune Blöcke für einen Erzberg. Die Prüfungen in `Tiles` müssen gesperrte Zellen (`lock`, Fundamente) überspringen, sonst schlägt man Stein aus dem Weltwunder oder hebt sein Gold auf.
* Die Diamanten kommen aus dem Gelände-Zufall der Karte (`Rng` mit der Spielfeld-Nummer), nicht aus `world.random`, damit die Reihenfolge der Zufallsaufrufe der Partie gleich bleibt. Am besten mit einem eigenen `Rng` nach dem Gelände, damit die Karten selbst gleich bleiben.
* Neuer Zustand in `game-state.ts`: Goldplätze und Diamant je Weltwunder, Diamant-Tore, Lage der Diamanten, gefundene Diamanten, Diamant-Werkzeuge. `Wonder.remaining` fällt weg.
* Alle Computer-Charaktere (Boomer, Baumeister, Räuber) und Claudy brauchen die neuen Regeln: Gold einbringen, klauen, in die Burg bringen, Diamanten verwenden. Die Arbeiter (`WorkerBrain`, `Chores`) lernen schürfen.
* Alle Partien ändern sich: neuer Sollstand für den Regressionstest (`npm run golden`), alte Tokens und Aufzeichnungen werden ungültig.

## Wie wir prüfen, ob die Regeln gut sind

* `npm run simulate -- --stats 100`: Wie viele Partien bleiben ohne Sieger, wie lange dauert eine Partie?
* Claudy-Varianten gegeneinander spielen lassen (Raser ohne Häuser, Wirtschaft mit Häusern, Räuber). Gewinnt keine Variante fast immer, ist die Regel gut. Gewinnt eine fast immer, haben wir wieder eine einzige beste Strategie und drehen an den Zahlen (Anzahl Gold, Wert des Diamanten).
* Messen, wie oft der Diamant die Partie entscheidet.
* Selbst im Browser spielen.
