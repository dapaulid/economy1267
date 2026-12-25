/**
 * Schnelle Prüfungen der Debug-Werkzeuge: Token-Format, Prüfsumme und Springen in der App.
 * Läuft vor dem Regressionstest (pls test), dauert wenige Sekunden.
 */
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { NullSound } from "../src/audio/sound";
import { Color, Glyph } from "../src/core/charset";
import { B, BUILDINGS } from "../src/game/buildings";
import { GOLD_SLOTS, GUEST_SLOTS, WONDER_GOLD, WONDER_SAUSAGES } from "../src/game/wonder";
import { Worker, type Unit } from "../src/game/units";
import { Placement } from "../src/game/placement";
import { ITEMS, Tiles, type ItemName } from "../src/game/tiles";
import { cp437 } from "../src/util/cp437";
import { formatToken, parseToken, tokenLink } from "../src/game/state-token";
import { stateHash } from "../src/game/state-hash";
import { App, KEYFRAME_EVERY } from "../src/ui/app";
import { Replay, parseRecording, type Recording } from "../src/ui/recording";
import { Rng } from "../src/util/rng";
import { Screen, type CellMatch } from "../src/core/screen";
import { Door } from "../src/game/buildings";
import * as P from "../src/ai/predicates";
import { newMatch } from "./harness";
import { VGA, screenToPng } from "./png";
import { isTrap } from "../src/ai/traps";
import { MOVE_TICKS, parseCommand } from "./play-hand";
import { PlaySession, branch, newDuel, newRecording } from "./play-session";
import { cellList, textView } from "./text-view";
import { FilmPlayer, FilmWriter, parseFilm, type Film } from "../src/ui/film";
import { APP_VERSION, GAME_VERSION, versionHint } from "../src/version";

let failures = 0;
function check(name: string, ok: boolean): void {
  if (!ok) failures++;
  console.log(`${ok ? "ok    " : "FEHLER"} ${name}`);
}

const parsed = (text: string) => parseToken(text);
const mkApp = (): App => {
  const app = new App({ render() {} }, new NullSound(), { showHelp() {} });
  app.seekBudgetMs = Infinity;
  return app;
};
const settle = (app: App): void => {
  for (let i = 0; app.seekProgress !== null && i < 100_000; i++) app.advance(16.7);
};
/** Prüfsumme, die die Simulation an dieser Stelle liefert. */
function reference(map: number, ai: number, step: number, cheat = false): string {
  const game = newMatch(map, ai, cheat);
  while (game.ticks < step) game.update(20);
  return stateHash(game);
}

// ---- Gebäude dürfen nicht wie Natur aussehen -----------------------------------------------
// Das Spiel erkennt Felsen, Bäume und Gegenstände an Zeichen und Farbe. Ein Gebäudeteil, das so
// aussieht (z.B. graues █ auf Grün), würde abgebaut, gefällt oder aufgehoben.
for (const building of BUILDINGS) {
  const lookalikes: string[] = [];
  for (const [dr, dc, text, fg, bg] of building.parts) {
    for (const [i, char] of [...text].entries()) {
      if (char === " ") continue;
      for (const color of fg === "owner" ? [Color.BLUE, Color.RED] : [fg]) {
        const cell = { ch: cp437(char), fg: color, bg, lock: false };
        const nature =
          Tiles.isRock(cell, Color.DARK_GRAY) || Tiles.isRock(cell, Color.BROWN) || Tiles.isRock(cell, Color.BLUE) ||
          Tiles.isTree(cell) || Tiles.itemAt(cell) !== undefined;
        if (nature) lookalikes.push(`(${dr},${dc + i}) "${char}"`);
      }
    }
  }
  check(`${building.name}: kein Teil sieht aus wie Fels, Baum oder Gegenstand${lookalikes.length ? ": " + lookalikes.join(" ") : ""}`, lookalikes.length === 0);
}

// ---- Weltwunder: Würste und Gold einbringen ---------------------------------------------------------------
// Ein Weltwunder bauen, Gold und Würste durch das Tor bringen: Der Goldplatz wird gelb, der Gast satt. Kein Platz
// sieht aus wie eine liegende Ware, und mit 4 Würsten und 6 Gold gewinnt der Besitzer.
{
  const game = newMatch(1);
  const { world, builder, placement, actions } = game;
  const me = world.players[0];
  let spot: [number, number] | null = null;
  for (let row = 8; row < 19 && !spot; row++) for (let col = 6; col < 75 && !spot; col++) if (placement.fits(B.WONDER, row, col)) spot = [row, col];
  [me.row, me.col] = spot!;
  builder.build(me, B.WONDER);
  builder.finish(me);
  const wonder = world.wonderOf(me)!;
  const slotLooks = GOLD_SLOTS.map(([dr, dc]) => world.screen.get(wonder.row + dr, wonder.col + dc)!);
  check("Weltwunder: 6 leere Goldplätze, keiner sieht aus wie liegendes Gold", slotLooks.length === 6 && slotLooks.every((c) => c.fg === Color.BROWN && Tiles.itemAt(c) === undefined));
  const guest = (i: number) => world.screen.get(wonder.row + GUEST_SLOTS[i]![0], wonder.col + GUEST_SLOTS[i]![1])!;
  check("Weltwunder: 4 hungrige Gäste (hohl, grau)", GUEST_SLOTS.length === 4 && GUEST_SLOTS.every((_, i) => guest(i).ch === Glyph.HAPPY_FACE && guest(i).fg === Color.DARK_GRAY));
  // Unter das linke Tor stellen und mit Gold hineinlaufen
  const gate = wonder.gates[0];
  [me.row, me.col] = [gate.row + 1, gate.col];
  me.item = "Gold";
  actions.move(me, -1, 0);
  const first = world.screen.get(wonder.row + GOLD_SLOTS[0][0], wonder.col + GOLD_SLOTS[0][1])!;
  check("Weltwunder: Gold durchs Tor füllt den ersten Platz gelb, die Figur bleibt draussen", wonder.gold === 1 && me.item === null && first.fg === Color.YELLOW && Tiles.itemAt(first) === undefined && me.row === gate.row + 1);
  me.item = "Holz";
  actions.move(me, -1, 0);
  check("Weltwunder: mit anderem Material geht man ins Tor, es zählt nicht", wonder.gold === 1 && me.row === gate.row);
  actions.move(me, 1, 0); // wieder hinaus, das Tor ist danach wieder da
  me.item = "Wurst";
  actions.move(me, -1, 0);
  check("Weltwunder: eine Wurst macht einen Gast satt (voll, braun), sieht nicht aus wie eine Ware", wonder.sausages === 1 && wonder.gold === 1 && me.item === null && guest(0).ch === Glyph.SMILEY && guest(0).fg === Color.BROWN && Tiles.itemAt(guest(0)) === undefined && guest(1).ch === Glyph.HAPPY_FACE);
  wonder.gold = WONDER_GOLD - 1;
  me.item = "Gold";
  actions.move(me, -1, 0);
  me.item = "Gold";
  actions.move(me, -1, 0);
  const goldRefused = me.item === "Gold" && me.row === gate.row && wonder.gold === WONDER_GOLD;
  actions.move(me, 1, 0);
  check("Weltwunder: volles Dach nimmt kein Gold mehr und gewinnt allein nicht", goldRefused && !wonder.complete);
  wonder.sausages = WONDER_SAUSAGES;
  wonder.gold = 0;
  me.item = "Wurst";
  actions.move(me, -1, 0);
  const sausageRefused = me.item === "Wurst" && me.row === gate.row && wonder.sausages === WONDER_SAUSAGES;
  actions.move(me, 1, 0);
  check("Weltwunder: satte Gäste nehmen keine Wurst mehr und gewinnen allein nicht", sausageRefused && !wonder.complete);
  wonder.sausages = WONDER_SAUSAGES - 1;
  wonder.gold = WONDER_GOLD;
  me.item = "Wurst";
  actions.move(me, -1, 0);
  game.update(20);
  check("Weltwunder: 4 Würste und 6 Gold gewinnen", wonder.complete && game.winner === me);
}

// ---- Weltwunder: Gold klauen ---------------------------------------------------------------------
// Durch ein aufgebrochenes Tor holt der gegnerische Spieler mit leeren Händen das zuletzt eingebrachte Gold.
// Seine Arbeiter dürfen das nicht, und durch ein heiles Tor geht es nicht.
{
  const game = newMatch(1);
  const { world, builder, placement, actions } = game;
  const [owner, thief] = world.players;
  let spot: [number, number] | null = null;
  for (let row = 8; row < 19 && !spot; row++) for (let col = 6; col < 75 && !spot; col++) if (placement.fits(B.WONDER, row, col)) spot = [row, col];
  [owner.row, owner.col] = spot!;
  builder.build(owner, B.WONDER);
  builder.finish(owner);
  const wonder = world.wonderOf(owner)!;
  wonder.gold = 3;
  wonder.sausages = 2;
  wonder.paint(world.screen);
  const gate = wonder.gates[0];
  const below = (unit: Unit): void => {
    [unit.row, unit.col] = [gate.row + 1, gate.col];
  };
  below(thief);
  actions.move(thief, -1, 0);
  check("Klauen: durch ein heiles Tor geht es nicht", wonder.gold === 3 && thief.item === null);
  world.screen.grass(gate.row, gate.col); // Tor aufgebrochen
  below(thief);
  actions.move(thief, -1, 0);
  const third = world.screen.get(wonder.row + GOLD_SLOTS[2][0], wonder.col + GOLD_SLOTS[2][1])!;
  check("Klauen: der Spieler holt das zuletzt eingebrachte Gold, der Platz wird wieder braun", wonder.gold === 2 && thief.item === "Gold" && third.fg === Color.BROWN && thief.row === gate.row + 1);
  actions.move(thief, -1, 0);
  check("Klauen: mit vollen Händen geht es nicht", wonder.gold === 2);
  wonder.gold = 0;
  thief.item = null;
  actions.move(thief, -1, 0);
  check("Klauen: ohne Gold im Dach gibt es nichts, die Würste sind gegessen", wonder.sausages === 2 && thief.item === null);
  wonder.gold = 2;
  thief.row = 1; // aus dem Weg
  const worker = new Worker(thief, gate.row + 1, gate.col);
  actions.move(worker, -1, 0);
  check("Klauen: ein Arbeiter darf nicht (er geht nur ins leere Tor)", wonder.gold === 2 && worker.item === null);
}

// ---- Diamanten ------------------------------------------------------------------------------------
// Zwei versteckte Diamanten pro Karte, in braunen Bergen, immer dieselben für dieselbe Spielfeld-Nummer.
// Gefunden ergeben sie Diamant-Picke, Diamant-Brechstange, Diamant-Tor oder ein weisses Dach im Weltwunder.
{
  let hidden = true;
  for (let map = 1; map <= 30; map++) {
    const { world } = newMatch(map);
    const again = newMatch(map).world;
    const keys = [...world.diamonds];
    hidden &&= keys.length === 2 && keys.every((key) => {
      const cell = world.screen.get(Math.floor(key / 100), key % 100)!;
      return Tiles.isRock(cell, Color.BROWN) && again.diamonds.has(key);
    });
  }
  check("Diamanten: 2 je Karte, in braunen Bergen, gleich bei gleicher Spielfeld-Nummer (30 Karten)", hidden);
}
{
  const game = newMatch(1);
  const { world, actions, builder, placement } = game;
  const [owner, thief] = world.players;
  // Mit der Diamant-Picke den Diamanten anschlagen: Er liegt danach im Bergfeld, die Picke bleibt
  const key = [...world.diamonds][0];
  const [row, col] = [Math.floor(key / 100), key % 100];
  [thief.row, thief.col, thief.dir] = [row + 1, col, [-1, 0]];
  thief.item = "Diamant-Picke";
  actions.act(thief);
  for (let i = 0; i < 1000 && thief.work; i++) {
    world.time += 1000;
    actions.advanceWork(thief);
  }
  check("Diamanten: Schlag auf das Feld legt den Diamanten frei, die Diamant-Picke bleibt ganz", Tiles.itemAt(world.screen.get(row, col)!) === "Diamant" && thief.item === "Diamant-Picke" && world.diamonds.size === 1);

  // Werkstatt und Schmiede verwandeln ihn (Eingänge sind schwarze Buchstaben auf Schwarz)
  const door = (letter: string): void => {
    world.screen.put(5, 40, letter.charCodeAt(0), Color.BLACK, Color.BLACK);
    [thief.row, thief.col] = [6, 40];
    thief.item = "Diamant";
    actions.move(thief, -1, 0);
  };
  const held = (): string | null => thief.item;
  door(Door.WORKSHOP);
  const pick = held();
  door(Door.SMITHY);
  check("Diamanten: Werkstatt macht die Diamant-Picke, Schmiede die Diamant-Brechstange", pick === "Diamant-Picke" && held() === "Diamant-Brechstange");
  world.screen.grass(5, 40);
  thief.row = 1;

  // Weltwunder des Besitzers
  let spot: [number, number] | null = null;
  for (let r = 8; r < 19 && !spot; r++) for (let c = 6; c < 75 && !spot; c++) if (placement.fits(B.WONDER, r, c)) spot = [r, c];
  [owner.row, owner.col] = spot!;
  builder.build(owner, B.WONDER);
  builder.finish(owner);
  const wonder = world.wonderOf(owner)!;
  const [left, right] = wonder.gates;
  const slot = (i: number) => world.screen.get(wonder.row + GOLD_SLOTS[i][0], wonder.col + GOLD_SLOTS[i][1])!;

  // Die Diamant-Brechstange bricht ein normales Tor auf und bleibt ganz
  [thief.row, thief.col, thief.dir] = [left.row + 1, left.col, [-1, 0]];
  actions.act(thief);
  check("Diamanten: Diamant-Brechstange bricht ein Tor auf und bleibt ganz", world.screen.get(left.row, left.col)!.ch === Glyph.SPACE && held() === "Diamant-Brechstange");
  // Der Besitzer setzt einen Diamanten ein: Diamant-Tor, das keine Brechstange mehr aufbricht
  thief.row = 1;
  [owner.row, owner.col, owner.dir] = [left.row + 1, left.col, [-1, 0]];
  owner.item = "Diamant";
  actions.act(owner);
  owner.row = 1;
  [thief.row, thief.col] = [left.row + 1, left.col];
  actions.act(thief);
  thief.item = "Brechstange";
  actions.act(thief);
  const diamondGate = world.screen.get(left.row, left.col)!;
  check("Diamanten: Diamant-Tor (weiss, Kreis in Spielerfarbe), weder Diamant-Brechstange noch Brechstange brechen es auf", Tiles.isDiamondGate(diamondGate) && Tiles.isGateOf(diamondGate, owner.color) && !Tiles.isGateOf(diamondGate, thief.color) && held() === "Brechstange");
  thief.row = 1;

  // Diamant ins Weltwunder: das ganze Dach weiss, zählt wie 6 Gold, Gold im Dach verschwindet, die Gäste bleiben
  wonder.gold = 5;
  wonder.sausages = 2;
  wonder.paint(world.screen);
  [owner.row, owner.col] = [right.row + 1, right.col];
  owner.item = "Diamant";
  actions.move(owner, -1, 0);
  const roofWhite = GOLD_SLOTS.every((_, i) => slot(i).fg === Color.WHITE);
  check("Diamanten: im Weltwunder ist das Dach weiss, das Gold verschwindet (2 Würste + Diamant = 2 + 6)", wonder.diamond && wonder.gold === 0 && wonder.sausages === 2 && wonder.value === 2 + WONDER_GOLD && !wonder.needsGold && roofWhite && owner.item === null);
  // Ein zweiter Diamant zählt nicht, klauen lässt sich nichts, 2 Würste mehr gewinnen
  owner.item = "Diamant";
  actions.move(owner, -1, 0);
  const second = owner.item === "Diamant" && owner.row === right.row; // ging ins Tor, statt einzuwerfen
  actions.move(owner, 1, 0);
  world.screen.grass(right.row, right.col); // Tor aufgebrochen
  owner.item = null;
  owner.row = 1;
  [thief.row, thief.col] = [right.row + 1, right.col];
  thief.item = null;
  actions.move(thief, -1, 0);
  actions.move(thief, 0, 0);
  check("Diamanten: ein zweiter Diamant zählt nicht, und Klauen geht nicht", second && wonder.diamond && wonder.value === 2 + WONDER_GOLD && thief.item === null && slot(0).fg === Color.WHITE);
  thief.row = 1;
  world.screen.put(right.row, right.col, Glyph.GATE, owner.color, Color.GREEN);
  for (let i = 0; i < 2; i++) {
    [owner.row, owner.col] = [right.row + 1, right.col];
    owner.item = "Wurst";
    actions.move(owner, -1, 0);
  }
  game.update(20);
  check("Diamanten: Diamant und 4 Würste gewinnen", wonder.complete && game.winner === owner);
}

// ---- Eisen-Picke --------------------------------------------------------------------------------
// Werkstatt macht aus Eisen eine Eisen-Picke (rot). Sie bricht bei jedem Schlag mit 1 zu 5, hält also meist mehrere.
{
  const game = newMatch(2);
  const { world, actions } = game;
  const me = world.players[0];
  world.screen.put(5, 40, Door.WORKSHOP.charCodeAt(0), Color.BLACK, Color.BLACK);
  [me.row, me.col] = [6, 40];
  me.item = "Eisen";
  actions.move(me, -1, 0);
  const made = (me.item as string | null) === "Eisen-Picke";
  let hits = 0;
  let breaks = 0;
  for (let i = 0; i < 500; i++) {
    me.item = "Eisen-Picke";
    world.screen.put(10, 40, Glyph.BLOCK_FULL, Color.BROWN, Color.GREEN);
    [me.row, me.col, me.dir, me.work] = [11, 40, [-1, 0], null];
    actions.act(me);
    hits++;
    if (me.item === null) breaks++;
  }
  check(`Eisen-Picke: aus Eisen in der Werkstatt, bricht bei ${breaks} von ${hits} Schlägen (erwartet etwa 1 zu 5)`, made && breaks > hits * 0.13 && breaks < hits * 0.27 && ITEMS["Eisen-Picke"].fg === Color.RED);
}

// ---- Schnelle Platzsuche = langsame Platzsuche ------------------------------------------------
// costGrid und spotGrid sind nur Beschleuniger. Sie müssen an jedem Feld dasselbe liefern wie die
// einfachen Versionen cost und fits/roomy. Verglichen wird an jedem Feld, in mehreren Spielständen.
{
  let compared = 0;
  let differences = 0;
  for (const map of [2, 5, 11]) {
    const game = newMatch(map);
    const placement = new Placement(game.world);
    for (const minute of [1, 4, 8]) {
      while (game.world.time < minute * 60_000 && !game.winner) game.update(20);
      game.world.ghost = game.world.players[0]; // wie in der KI: das eigene Feld zählt als frei
      for (let building = 0; building < BUILDINGS.length; building++) {
        const cost = placement.costGrid(building);
        const spot = placement.spotGrid(building, 2);
        for (let row = 1; row <= 21; row++) {
          for (let col = 1; col <= 80; col++) {
            compared++;
            if (cost(row, col) !== placement.cost(building, row, col)) differences++;
            if (spot(row, col) !== (placement.fits(building, row, col) && placement.roomy(building, row, col, 2))) differences++;
          }
        }
      }
      game.world.ghost = null;
    }
  }
  check(`Platzsuche: schnelle und einfache Version stimmen überein (${compared} Felder verglichen)`, differences === 0 && compared > 0);
}

// ---- Mitgezählte Zählung = frische Zählung --------------------------------------------
{
  let differences = 0;
  let compared = 0;
  const game = newMatch(7);
  const { world } = game;
  for (let step = 0; step < 20_000; step++) {
    game.update(20);
    if (step % 50 !== 0) continue;
    const tally = world.tally();
    compared++;
    if (tally.trees !== world.screen.count(Tiles.isTree)) differences++;
    for (const item of Object.keys(ITEMS) as ItemName[]) {
      if (tally.items[item] !== world.screen.count((cell) => Tiles.itemAt(cell) === item)) differences++;
    }
  }
  check(`Zählung: mitgezählte und frische Werte stimmen überein (${compared} Stellen verglichen)`, differences === 0 && compared > 0);
}

// ---- Aussehen der Prüfungen (looks) ---------------------------------------------------------
// Die Wegsuche überspringt eine Suche, wenn keines der Aussehen einer Prüfung auf dem Bildschirm ist.
// Das stimmt nur, wenn (1) die mitgezählten Aussehen stimmen und (2) jede passende Zelle wirklich eines
// der genannten Aussehen hat. Beides wird hier an vielen Stellen mehrerer Partien nachgezählt.
{
  let differences = 0;
  let compared = 0;
  for (const map of [3, 7, 11]) {
    const game = newMatch(map);
    const { world } = game;
    const matches: CellMatch[] = [
      ...Object.values(Door).map((letter) => P.isDoor(letter)),
      ...(Object.keys(ITEMS) as ItemName[]).map((item) => P.isItem(item)),
      P.isTree, P.isStoneRock, P.isOreMountain, P.isPond, P.isRipeWheat,
      P.isKnownVein(world, "Eisen"), P.isKnownVein(world, "Gold"), P.isUnknownVein(world),
    ];
    for (let step = 0; step < 30_000; step++) {
      game.update(20);
      if (step % 500 !== 0) continue;
      compared++;
      const fresh = new Map<number, number>();
      world.screen.count((cell) => {
        const look = Screen.look(cell.ch, cell.fg, cell.bg);
        fresh.set(look, (fresh.get(look) ?? 0) + 1);
        return false;
      });
      for (let look = 0; look < 256 * 16 * 8; look++) {
        if (world.screen.absent([look]) !== !fresh.get(look)) differences++;
      }
      // Eine Tür ist da, genau wenn ihr Aussehen da ist (darauf verlässt sich `ComputerBrain.has`)
      for (const letter of Object.values(Door)) {
        if (world.screen.absent(P.isDoor(letter).looks!) !== !world.screen.some((cell) => Tiles.isDoor(cell, letter))) differences++;
      }
      for (const match of matches) {
        const looks = new Set(match.looks ?? []);
        world.screen.count((cell, row, col) => {
          if (match(cell, row, col) && !looks.has(Screen.look(cell.ch, cell.fg, cell.bg))) differences++;
          return false;
        });
      }
    }
  }
  check(`Aussehen: mitgezählt = frisch gezählt, jede passende Zelle hat ein genanntes Aussehen (${compared} Stellen)`, differences === 0 && compared > 0);
}

// ---- Token: Schreiben und Lesen --------------------------------------------------------
const sample = { map: 19, ai: 152459, step: 9254, chk: "7c3f0a1e" };
check("formatToken: feste Reihenfolge, type=demo", formatToken(sample) === "v=1&type=demo&map=19&ai=152459&step=9254&chk=7c3f0a1e");
check("formatToken: cheat nur wenn an", formatToken({ ...sample, cheat: true }).endsWith("&cheat=1") && !formatToken({ ...sample, cheat: false }).includes("cheat"));
check("Rundreise", JSON.stringify(parsed(formatToken(sample))) === JSON.stringify({ ok: true, token: sample }));
check("Rundreise mit cheat", JSON.stringify(parsed(formatToken({ ...sample, cheat: true }))) === JSON.stringify({ ok: true, token: { ...sample, cheat: true } }));
check("ohne chk und type", JSON.stringify(parsed("v=1&map=1&ai=2&step=3")) === JSON.stringify({ ok: true, token: { map: 1, ai: 2, step: 3 } }));
check("v muss am Anfang des Tokens stehen", parsed("step=3&ai=2&map=1&v=1").ok === false); // v muss vorn stehen (Beginn des Tokens)
check("Token in einem Link", JSON.stringify(parsed(tokenLink("file:///C:/x/index.html", sample))) === JSON.stringify({ ok: true, token: sample }));
check("Token in der Zeile 'Zustand:'", parsed(`Zustand: ${formatToken(sample)}`).ok === true);
check("Token mit Anführungszeichen", parsed(`"${formatToken(sample)}"`).ok === true);
// Version des Spiels im Token (game=): steht nach type, darf fehlen
const withGame = { game: GAME_VERSION, ...sample };
check("formatToken mit game", formatToken(withGame) === `v=1&type=demo&game=${GAME_VERSION}&map=19&ai=152459&step=9254&chk=7c3f0a1e`);
const readGame = parsed(formatToken(withGame));
check("Rundreise mit game", readGame.ok && readGame.token.game === GAME_VERSION && readGame.token.chk === sample.chk && readGame.token.step === sample.step);
check("Ablehnung: game ist keine Versionsnummer", parsed("v=1&game=abc&map=1&ai=2&step=3").ok === false);
check("versionHint: andere Version nennt den Stand, gleiche und fehlende nicht", versionHint("0.9").includes("v0.9") && !versionHint(GAME_VERSION).includes("v" + GAME_VERSION) && versionHint(undefined) === "");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
check(`Version: package.json ${pkg.version} passt zu APP_VERSION ${APP_VERSION}`, pkg.version === APP_VERSION);
check(`Version: GAME_VERSION ${GAME_VERSION} ist MAJOR.MINOR von APP_VERSION`, APP_VERSION.startsWith(GAME_VERSION + ".") && GAME_VERSION.split(".").length === 2);
// Die oberste Überschrift im CHANGELOG ist das nächste Release (pls release liest sie). Steht dort
// eine Version, muss sie zu APP_VERSION passen, sonst taggt pls eine andere Version als die im Spiel.
const nextRelease = /^## +(\S+)/m.exec(readFileSync("CHANGELOG.md", "utf8"))?.[1] ?? "";
check(`Version: CHANGELOG.md beginnt mit Unreleased oder ${APP_VERSION} (ist ${nextRelease})`, nextRelease === "Unreleased" || nextRelease === APP_VERSION);
check("Ablehnung: Version 2", parsed("v=2&map=1&ai=2&step=3").ok === false);
check("Ablehnung: type=save", parsed("v=1&type=save&map=1&ai=2&step=3").ok === false);
check("Ablehnung: Feld fehlt", parsed("v=1&map=1&ai=2").ok === false);
check("Ablehnung: keine Zahl", parsed("v=1&map=x&ai=2&step=3").ok === false && parsed("v=1&map=-1&ai=2&step=3").ok === false);
check("Ablehnung: zu grosse Zahl", parsed("v=1&map=99999999999&ai=2&step=3").ok === false);
check("Ablehnung: chk kaputt", parsed("v=1&map=1&ai=2&step=3&chk=xyz").ok === false);
check("Ablehnung: kein Token", parsed("hallo").ok === false);

// ---- Prüfsumme --------------------------------------------------------------------------
check("Prüfsumme: gleiche Partie, gleicher Wert", reference(7, 4711, 800) === reference(7, 4711, 800));
check("Prüfsumme: anderer Schritt, anderer Wert", reference(7, 4711, 800) !== reference(7, 4711, 801));
check("Prüfsumme: anderer KI-Startwert, anderer Wert", reference(7, 4711, 800) !== reference(7, 4712, 800));
check("Prüfsumme: 1998-Modus macht einen Unterschied (nach dem Hausbau)", reference(7, 4711, 6000, true) !== reference(7, 4711, 6000, false));

// ---- Beispiel-Tokens in Seite und Dokumentation ---------------------------------------------
// Ein Beispiel mit chk, das nicht mehr stimmt (weil sich das Spiel geändert hat), wäre irreführend. Tokens
// einer älteren Version (game=1.0) stimmen nur mit jenem Stand, hier wird nur geprüft, dass sie lesbar sind.
for (const file of ["public/index.html", "README.md", "docs/commands.md", "docs/tokens.md"]) {
  const content = readFileSync(file, "utf8").replaceAll("&amp;", "&");
  const examples = content.match(/v=1&type=demo&(?:game=[\d.]+&)?map=\d[^\s`"'<>]*/g) ?? [];
  check(`${file}: enthält ein Beispiel-Token`, examples.length > 0);
  for (const example of new Set(examples)) {
    const result = parseToken(example);
    const current = result.ok && (result.token.game ?? GAME_VERSION) === GAME_VERSION;
    const ok = result.ok && (!current || !result.token.chk || reference(result.token.map, result.token.ai, result.token.step, result.token.cheat) === result.token.chk);
    check(`${file}: Beispiel gültig und chk aktuell (${current ? "" : "ältere Version, nur gelesen: "}${example})`, ok);
  }
}

// ---- Springen in der App ----------------------------------------------------------------
{
  const app = mkApp();
  const chk = reference(19, 152459, 1500);
  app.jumpTo({ map: 19, ai: 152459, step: 1500, chk });
  settle(app);
  check("Sprung auf neue Partie: Prüfsumme stimmt", app.lastCheck?.ok === true && app.game?.ticks === 1500);
  check("Token der laufenden Partie passt zur Simulation", app.token?.chk === chk && app.token?.step === 1500);

  app.jumpTo({ map: 19, ai: 152459, step: 600, chk: reference(19, 152459, 600) });
  settle(app);
  check("Sprung zurück in derselben Partie: Prüfsumme stimmt", app.lastCheck?.ok === true && app.game?.ticks === 600);

  app.jumpTo({ map: 19, ai: 152459, step: 900, chk: "deadbeef" });
  settle(app);
  check("falsche Prüfsumme wird gemeldet", app.lastCheck?.ok === false && app.lastCheck.actual === reference(19, 152459, 900));

  app.jumpTo({ map: 19, ai: 152459, step: 900 });
  settle(app);
  check("ohne chk gibt es keine Prüfung", app.lastCheck === null);

  app.jumpTo({ map: 7, ai: 4711, step: 5000, chk: reference(7, 4711, 5000, true), cheat: true });
  settle(app);
  check("Token mit cheat=1 startet den 1998-Modus nach", app.lastCheck?.ok === true && app.game?.options.cheat1998 === true);

  const again = app.token!;
  app.seek(0);
  settle(app);
  app.jumpTo(again);
  settle(app);
  check("Rundreise: eigenes Token führt zur selben Stelle zurück", app.token?.chk === again.chk);
}

// ---- Zeitstrahl mit Zwischenständen ----------------------------------------------------------
// Springen lädt den letzten Zwischenstand vor dem Ziel, statt bei null zu beginnen. Gleich nach dem Aufruf
// (vor dem Nachrechnen) steht die Partie darum höchstens einen Abstand vor dem Ziel.
{
  const app = mkApp();
  app.jumpTo({ map: 3, ai: 4711, step: 30_000 }); // 10 Minuten
  settle(app);
  const loadedNear = (target: number) => app.game!.world.time <= target && app.game!.world.time > target - KEYFRAME_EVERY;
  app.seek(123_450);
  check("Zurückspringen beginnt beim Zwischenstand davor, nicht bei null", loadedNear(123_440));
  settle(app);
  check("... und landet genau dort, mit derselben Prüfsumme wie die Simulation", app.game?.ticks === 6172 && app.token?.chk === reference(3, 4711, 6172));
  app.seek(500_000);
  check("Vorwärtsspringen über bekannte Stellen lädt ebenfalls einen Zwischenstand", loadedNear(500_000));
  settle(app);
  check("... mit derselben Prüfsumme wie die Simulation", app.game?.ticks === 25_000 && app.token?.chk === reference(3, 4711, 25_000));
}

// ---- Fallen (ai/traps.ts) -------------------------------------------------------------------
// Gebaute Beispiele: Rasen von Zeile 3 bis 17, Spalte 20 bis 60, dazu eine Mauer aus Fels in Zeile 10
// mit einem Durchgang bei Spalte 40, und eine Nische (wie in Danis Partie: drei Seiten zu).
{
  const game = newMatch(3);
  const { world } = game;
  const { screen } = world;
  for (let row = 3; row <= 17; row++) for (let col = 20; col <= 60; col++) screen.put(row, col, Glyph.SPACE, Color.GREEN, Color.GREEN);
  const rock = (row: number, col: number) => screen.put(row, col, 219, Color.DARK_GRAY, Color.GREEN);
  for (let col = 20; col <= 60; col++) if (col !== 40) rock(10, col);
  rock(15, 29); rock(15, 31); rock(16, 30); // Nische bei 15,30, offen nach oben
  check("Falle: Nische mit einem Ausgang", isTrap(world, 15, 30));
  check("keine Falle: offener Rasen", !isTrap(world, 5, 45));
  check("keine Falle: Durchgang zwischen zwei grossen Flächen", !isTrap(world, 10, 40));
  check("keine Falle: Feld direkt vor der Nische (ein Stein dort sperrt nur die Nische ab)", !isTrap(world, 14, 30));
}

// ---- Aufzeichnung einer Partie mit Menschen -------------------------------------------------
// Im Menü "Gegen Claudy" wählen, 2 Minuten mit zufälligen Tasten und unregelmässigen Bildern spielen
// (dazwischen Pause), dann muss das Nachspielen genau dieselbe Partie ergeben.
{
  const app = mkApp();
  for (const code of ["ArrowDown", "ArrowDown", "Enter"]) app.handleKey(code);
  check("Menü: 'Gegen Claudy' startet eine Partie mit Claudy als Spieler 2", app.kind === "vsClaudy" && app.game?.options.claudy === 1 && app.game.options.computerControlled.join() === "false,true");
  const rng = new Rng(1267);
  const KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Digit1", "Digit2", "Digit8", "Digit9", "Digit0", "KeyX"];
  while (app.game!.world.time < 120_000 && !app.game!.winner) {
    app.advance(5 + rng.next() * 40);
    if (rng.next() < 0.3) app.handleKey(KEYS[Math.floor(rng.next() * KEYS.length)]);
    if (rng.next() < 0.002) {
      app.handleKey("KeyP");
      app.advance(100); // in der Pause läuft nichts
      app.handleKey("KeyP");
    }
  }
  const recording = app.recording!;
  const read = parseRecording(JSON.stringify(recording));
  check("Aufzeichnung trägt die Version des Spiels", recording.game === GAME_VERSION);
check(`Aufzeichnung: ${recording.keys.length} Tasten, ${recording.checks.length} Minuten-Prüfsummen, als JSON lesbar`, read.ok && recording.keys.length > 100 && recording.checks.length === 2);
  const replay = new Replay(recording, new NullSound());
  replay.runToEnd();
  check("Nachspielen ergibt dieselbe Partie (jede Minute und am Ende)", replay.mismatch === null && replay.endMatches);
  // Gegenprobe: Fehlen Tasten (alle nach links), merkt es das Nachspielen
  const broken: Recording = { ...recording, keys: recording.keys.filter(([, code]) => code !== "ArrowLeft") };
  const wrong = new Replay(broken, new NullSound());
  wrong.runToEnd();
  check("... und merkt, wenn Tasten fehlen", wrong.mismatch !== null || !wrong.endMatches);
}

// ---- Claude spielt selber (pls play, docs/play.md) ------------------------------------------------
console.log("\nClaude spielt selber (pls play)");
{
  // Spielfeld 7: zum Baum 4,12 laufen, fällen, aufheben, tragen, ablegen, Fundament legen, Tasten, warten
  const inputs = ["work 4,12", "go 4,12", "go 10,10", "drop", "go 17,28", "build Werkstatt", "go 2,10", "keys RRDLU", "wait 200"];
  const start = (): Recording => newRecording(7, 5, "match");
  const reload = (r: Recording): Recording => JSON.parse(JSON.stringify(r)) as Recording;

  const whole = new PlaySession(start());
  const results = whole.run(inputs, 10_000);
  check("alle Befehle gelingen", results.length === inputs.length && whole.play.queue.length === 0);
  check("Holz gefällt und abgelegt, Fundament liegt", results[1].includes("nichts → Holz") && results[3].includes("Holz abgelegt") && results[5].includes("Fundament liegt"));

  // Dasselbe in kleinen Stücken, jedes Mal frisch aus der Datei geladen
  let file = start();
  let calls = 0;
  for (let more = true; more; calls++) {
    const session = new PlaySession(reload(file));
    session.run(calls ? ["continue"] : inputs, 3);
    file = session.recording;
    more = session.play.queue.length > 0;
  }
  check(`in ${calls} Aufrufen dieselbe Partie wie in einem`, calls > 50 && file.end.chk === whole.recording.end.chk && file.keys.join() === whole.recording.keys.join());

  const replay = new Replay(reload(file), new NullSound());
  replay.runToEnd();
  check("die Datei ist eine normale Aufzeichnung", parseRecording(JSON.stringify(file)).ok && file.checks.length > 0 && replay.mismatch === null && replay.endMatches);
  const dropped = new PlaySession(start());
  dropped.run(inputs.slice(0, 4), 10_000);
  check("abgelegtes Holz steht unter \"Am Boden\"", dropped.status().includes("Am Boden: Holz 9,9"));
  check("nie schneller als Claudy", file.keys.every(([step], i) => i === 0 || step - file.keys[i - 1][0] >= MOVE_TICKS));

  const throws = (run: () => unknown): boolean => {
    try {
      run();
      return false;
    } catch {
      return true;
    }
  };
  check("keys kennt kein Ablegen, damit niemand aus Versehen Gold fallen lässt", throws(() => parseCommand("keys 0", 0)));
  check("kein Labor aus einer laufenden Partie, nach dem Aufgeben schon", throws(() => branch(file, "x", 100)) && ((): boolean => {
    const session = new PlaySession(reload(file));
    session.resign();
    const lab = new PlaySession(branch(session.recording, "x", 1000));
    return lab.game.ticks === 1000 && lab.run(["wait 1"], 5).length === 1;
  })());

  // Nichts Verstecktes: Mit anderen Diamanten, Adern und ohne Claudys Absicht sieht die Ausgabe gleich aus
  const session = new PlaySession(reload(file));
  const seen = (): string => [...session.status(), ...session.changes(), ...textView(session.game, [1, 1, 20, 80])].join("\n");
  const output = seen();
  const { world } = session.game;
  const intent = world.players[1].brain?.intent ?? "";
  world.diamonds.clear();
  for (const vein of world.veins.values()) if (!world.discovered.has(vein.id)) (vein as { metal: string }).metal = "Gold";
  check("Ausgabe verrät weder Diamanten noch unbekannte Adern noch Claudys Absicht", output === seen() && intent !== "" && !output.includes(intent));
}

// ---- Duell Claude gegen Claude (pls play --duel) --------------------------------------------------
console.log("\nDuell Claude gegen Claude");
{
  const reload = (r: Recording): Recording => JSON.parse(JSON.stringify(r)) as Recording;
  // Spieler 2 ist auf Spielfeld 7 anfangs eingeschlossen, darum bleiben seine Ziele in der Ecke unten rechts.
  // Wie zwei Sitzungen: Jeder lädt die Datei, wenn er am Zug ist, und entscheidet dann. `eager` ruft jeweils zuerst auf
  const plans = [["work 4,12", "go 4,12", "go 10,10", "drop", "wait 300"], ["go 18,70", "keys DRR", "go 16,79", "wait 300"]];
  const lookIns = [7, 12];
  const duel = (eager: 0 | 1): Recording => {
    let file = newDuel(7, 5);
    const started = [false, false];
    for (let calls = 0; calls < 60; calls++) {
      const order = [eager, 1 - eager] as (0 | 1)[];
      const index = order.find((i) => file.play!.duel![i].until === null)!;
      const session = new PlaySession(reload(file), index);
      const resume = started[index] && file.play!.duel![index].queue.length > 0;
      session.run(resume ? ["continue"] : started[index] ? ["wait 9"] : plans[index], lookIns[index], `Gedanke ${index}`);
      started[index] = true;
      file = session.recording;
    }
    return file;
  };
  const [one, two] = [duel(0), duel(1)];
  // Der letzte Aufruf kann verschieden weit reichen, darum die Tasten bis zum früheren Ende
  const until = Math.min(one.end.step, two.end.step);
  const keysOf = (r: Recording): string => r.keys.filter(([step]) => step < until).join();
  check("wer zuerst antwortet, spielt keine Rolle", until > 1000 && keysOf(one) === keysOf(two));
  const replay = new Replay(reload(one), new NullSound());
  replay.runToEnd();
  const moved = replay.game.world.players;
  check("die Datei lässt sich nachspielen, beide Figuren sind gelaufen", replay.endMatches && one.keys.some(([, k]) => k === "ArrowLeft" || k === "ArrowDown") && one.keys.some(([, k]) => k === "KeyS") && moved[1].row === 16 && moved[1].col === 79);

  const waiting = new PlaySession(newDuel(7, 5), 0);
  waiting.run(["go 10,10"], 14, "geheimer Plan");
  let refused = false;
  try {
    waiting.run(["go 10,11"], 14);
  } catch {
    refused = true;
  }
  check("das Spiel wartet, bis beide entschieden haben", !waiting.due && waiting.game.ticks === 0 && refused);
  const rival = new PlaySession(reload(waiting.recording), 1);
  const shown = [...rival.status(), ...rival.report, ...rival.changes()].join("\n");
  check("der Gegner sieht weder Befehle noch Gedanken", rival.due && !shown.includes("10,10") && !shown.includes("geheimer Plan"));
  rival.resign();
  check("Aufgeben beendet das Duell für beide", new PlaySession(reload(rival.recording), 0).over && new PlaySession(reload(rival.recording), 0).due && rival.status()[0].includes("Spieler 2 hat aufgegeben"));
}

// Das letzte Gold: Den Sieger stellt das Spiel erst einen Schritt später fest. Der Aufruf muss ihn trotzdem schon melden.
for (const duel of [false, true]) {
  const recording = duel ? newDuel(1, 5) : newRecording(1, 5, "match");
  if (duel) {
    // Der Gegner hat schon entschieden: Er wartet lange
    recording.play!.log.push({ step: 0, input: "wait 500", result: "", player: 1 });
    recording.play!.duel![1] = { queue: [{ kind: "wait", ticks: 500 * MOVE_TICKS }], until: 500 * MOVE_TICKS, report: [], seen: "", entry: 0 };
  }
  const session = new PlaySession(recording);
  const { world, builder, placement } = session.game;
  const me = world.players[0];
  for (let row = 8; row < 19 && !world.wonderOf(me); row++) {
    for (let col = 6; col < 75 && !world.wonderOf(me); col++) {
      if (!placement.fits(B.WONDER, row, col)) continue;
      [me.row, me.col] = [row, col];
      builder.build(me, B.WONDER);
      builder.finish(me);
    }
  }
  const wonder = world.wonderOf(me)!;
  const [gate] = wonder.gates;
  wonder.sausages = WONDER_SAUSAGES;
  wonder.gold = WONDER_GOLD - 1;
  me.item = "Gold";
  [me.row, me.col] = [gate.row + 1, gate.col];
  const report = session.run(["keys U"], 5);
  check(`das letzte Gold meldet den Sieg im selben Aufruf (${duel ? "Duell" : "gegen Claudy"})`, report.at(-1) === "Die Partie ist entschieden." && recording.end.winner === 0 && session.over && session.due);
}

// Feldliste und Weglänge
{
  const session = new PlaySession(newRecording(7, 5, "match"));
  const { game } = session;
  // Aus der Liste zurückgerechnet müssen genau die Bäume herauskommen, die auf dem Bildschirm stehen
  const listed = cellList((row, col) => game.world.screen.get(row, col), [2, 2, 19, 79]).flatMap((line) => {
    const [row, ...groups] = line.split("| ");
    const trees = groups.map((group) => group.trim()).find((group) => group.startsWith("Baum "));
    return (trees?.split(" ").slice(1) ?? []).flatMap((part) => {
      const [from, to = from] = part.split("-").map(Number);
      return Array.from({ length: to - from + 1 }, (_, i) => `${Number(row)},${from + i}`);
    });
  });
  const trees: string[] = [];
  for (let row = 2; row <= 19; row++) for (let col = 2; col <= 79; col++) if (Tiles.isTree(game.world.screen.get(row, col)!)) trees.push(`${row},${col}`);
  check("die Feldliste nennt genau die Bäume auf dem Spielfeld", trees.length > 10 && listed.join(" ") === trees.join(" "));

  const announced = parseInt(session.distance(10, 10), 10);
  const fromStart = session.distance(10, 10, { row: game.world.players[0].row, col: game.world.players[0].col });
  check("die Weglänge von einem anderen Feld aus stimmt", parseInt(fromStart, 10) === announced && session.distance(10, 10, { row: 10, col: 9 }) === "1 Zug");
  const quiet = game.ticks === 0 && session.recording.keys.length === 0;
  session.run(["go 10,10"], 1000);
  check("die Weglänge stimmt mit den gelaufenen Zügen überein und kostet keine Zeit", quiet && announced > 0 && session.recording.keys.length === announced);
}

// Schweine im Gehege: nur die Anzahl, ihr Herumlaufen ist keine Änderung. Beim Arbeiter steht, woran er arbeitet
{
  const session = new PlaySession(newRecording(7, 5, "match"));
  const { world, builder, placement } = session.game;
  const me = world.players[0];
  for (let row = 8; row < 19 && !world.sties.length; row++) {
    for (let col = 6; col < 73 && !world.sties.length; col++) {
      if (!placement.fits(B.STY, row, col)) continue;
      [me.row, me.col] = [row, col];
      builder.build(me, B.STY);
      builder.finish(me);
    }
  }
  const [sty] = world.sties;
  session.run(["wait 1"], 1);
  const before = session.changes().length;
  world.putItem(sty.row - 1, sty.col + 2, "Schwein");
  world.putItem(sty.row + 1, sty.col + 1, "Schwein");
  const status = session.status().join("\n");
  check("ein Schwein im Gehege zählt nur, eines davor liegt am Boden", status.includes(`Im Gehege: 1 Schwein (Stall ${sty.row},${sty.col})`) && status.includes(`Schwein ${sty.row + 1},${sty.col + 1}`) && session.changes().length === before + 1);

  const worker = new Worker(me, 10, 10);
  world.workers.push(worker);
  worker.work = { key: "10,11", row: 10, col: 11, cell: world.screen.get(10, 11)!, ticks: 20, outcome: { kind: "mine" }, progress: 0, nextAt: 0 };
  check("beim Arbeiter steht, woran er arbeitet", session.status().some((line) => line.startsWith("Arbeiter: a 10,10 leer, arbeitet an 10,11")));
}

// ---- Filme (pls film, src/ui/film.ts) -------------------------------------------------------------
console.log("\nFilm");
{
  const snapshot = (screen: Screen): string => {
    const cells: string[] = [];
    for (let row = 1; row <= 25; row++) for (let col = 1; col <= 80; col++) cells.push(`${screen.get(row, col)!.ch}/${screen.get(row, col)!.fg}/${screen.get(row, col)!.bg}`);
    return cells.join();
  };
  const game = newMatch(3);
  const writer = new FilmWriter();
  const truth: string[] = [];
  writer.capture(0, game.world.screen);
  truth.push(snapshot(game.world.screen));
  while (game.ticks < 6000) {
    game.update(20);
    writer.capture(game.ticks, game.world.screen);
    truth.push(snapshot(game.world.screen));
  }
  const film: Film = { v: 1, type: "film", map: 3, ai: 1, names: ["A", "B"], winner: 0, steps: 6000, notes: [{ step: 50, note: "alt, ohne Spieler" }, { step: 100, player: 1, note: "rot" }, { step: 120 }], frames: writer.frames };
  const read = parseFilm(JSON.stringify(film));
  const player = new FilmPlayer(film);
  const matches = (step: number): boolean => {
    player.seek(step * 20);
    player.draw(false);
    return snapshot(player.screen) === truth[step];
  };
  check("Film zeigt vorwärts, rückwärts und beim Springen dasselbe Bild wie die Partie", read.ok && [0, 1, 500, 499, 5999, 3, 2500, 0, 4000].every(matches));
  const thoughts = (): string => ([0, 1] as const).map((i) => player.recentNotes(i, 3).map((n) => n.note).join()).join("|");
  check("Gedanken stehen beim richtigen Spieler und erst ab ihrer Stelle", thoughts() === "alt, ohne Spieler|rot" && (player.seek(1980), thoughts() === "alt, ohne Spieler|") && (player.seek(980), thoughts() === "|"));
  check("abgeschnittener Film und Aufzeichnung werden abgelehnt", !parseFilm(JSON.stringify({ ...film, frames: film.frames.slice(0, -1) })).ok && !parseFilm('{"type":"recording"}').ok);

  const app = mkApp();
  app.playFilm(film);
  app.advance(1000);
  app.seek(app.timeMs + 10_000);
  app.advance(0);
  check("App: abspielen und springen", app.timeMs === 11_000 && app.endMs === 120_000 && app.seekable && snapshot(app.screen) === truth[550]);
  app.handleKey("KeyP");
  app.advance(1000);
  check("App: Pause hält den Film an", app.mode === "pause" && app.timeMs === 11_000);
  app.handleKey("KeyP");
  app.advance(0);
  check("App: nach der Pause ist der Hinweis weg", snapshot(app.screen) === truth[550]);
  app.seek(1e9);
  app.advance(1000);
  check("App: am Ende bleibt der Film stehen und zeigt den Sieger", app.timeMs === 120_000 && app.mode === "game" && String.fromCharCode(...Array.from({ length: 17 }, (_, i) => app.screen.get(10, 26 + i)!.ch)) === "Spieler 1 gewinnt");
  app.handleKey("KeyP");
  app.handleKey("KeyQ");
  check("App: Q führt zum Menü", app.film === null && (app.mode as string) === "menu");
}

console.log("\nBild (pls view --png)");
{
  const game = newMatch(1);
  const png = screenToPng(game.world.screen);
  check("PNG-Kennung", png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
  check("1280×800 Pixel (80×25 Zeichen zu 8×16, doppelt)", png.readUInt32BE(16) === 1280 && png.readUInt32BE(20) === 800);
  // Pixel zurücklesen: Jedes Pixel ist Vorder- oder Hintergrundfarbe seines Zeichens
  const idatAt = png.indexOf("IDAT");
  const raw = inflateSync(png.subarray(idatAt + 4, idatAt + 4 + png.readUInt32BE(idatAt - 4)));
  const stride = 1280 * 3 + 1;
  const pixelOk = (row: number, col: number): boolean => {
    const cell = game.world.screen.get(row, col)!;
    const at = ((row - 1) * 16 + 7) * 2 * stride + 1 + ((col - 1) * 8 + 3) * 2 * 3;
    const rgb = [...raw.subarray(at, at + 3)];
    return [cell.fg, cell.bg].some((c) => VGA[c].every((v, i) => v === rgb[i]));
  };
  check("Pixel haben die Farben ihrer Zeichen", raw.length === stride * 800 && pixelOk(1, 1) && pixelOk(10, 40) && pixelOk(20, 80));
}

if (failures) {
  console.error(`${failures} Prüfung(en) fehlgeschlagen.`);
  process.exit(1);
}
console.log("Alle Prüfungen bestanden.");
