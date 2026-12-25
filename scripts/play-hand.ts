/**
 * Die Hand eines Spielers in `pls play`: macht aus Befehlen ("go 12,40") Tasten und drückt sie.
 *
 * Alles geht durch den `HumanController`, wie bei einem Menschen, und nie schneller als der Computer denkt.
 * Gegen Claudy gibt es eine Hand, im Duell Claude gegen Claude zwei (`play-session.ts`).
 */
import { FIELD, TIMING } from "../src/config";
import { Glyph } from "../src/core/charset";
import type { Cell } from "../src/core/screen";
import { BUILDINGS } from "../src/game/buildings";
import type { Game } from "../src/game/game";
import { Tiles } from "../src/game/tiles";
import type { Player } from "../src/game/units";
import { HumanController } from "../src/ui/human-controller";
import { PLAYER_ONE_KEYS, PLAYER_TWO_KEYS, type PlayerKeys } from "../src/ui/key-bindings";
import type { PlayCommand, Recording } from "../src/ui/recording";
import { cellSymbol } from "./text-view";

/** Ein Zug: so viele Spielschritte liegen mindestens zwischen zwei Tasten, gleich wie zwischen zwei Gedanken von Claudy. */
export const MOVE_TICKS = TIMING.COMPUTER_STEP / TIMING.STEP;
/** So viele Züge wartet ein Befehl, wenn nur andere Figuren im Weg stehen. */
const BLOCKED_MOVES = 9;

const KEYS_OF = [PLAYER_ONE_KEYS, PLAYER_TWO_KEYS] as const;

/** Die Taste eines Spielers für eine Richtung. */
function moveKey(keys: PlayerKeys, dir: readonly [number, number]): string {
  return Object.keys(keys.move).find((code) => keys.move[code][0] === dir[0] && keys.move[code][1] === dir[1])!;
}

/**
 * Die Zeichen des Befehls `keys`, je Spieler: dieselben Buchstaben, aber jeder hat seine eigenen Tasten. Ablegen
 * fehlt bewusst, dafür gibt es `drop`: Als `0` hielt es Rot in Duell 2 für "anhalten" und legte das Siegesgold ab.
 */
const LETTERS = KEYS_OF.map((keys): Readonly<Record<string, string>> => ({
  L: moveKey(keys, [0, -1]), R: moveKey(keys, [0, 1]), U: moveKey(keys, [-1, 0]), D: moveKey(keys, [1, 0]), A: keys.act,
}));

/** Gehört diese Taste Spieler 2? (Alles andere zählt zu Spieler 1.) */
function isSecondPlayersKey(code: string): boolean {
  return code in PLAYER_TWO_KEYS.move || code === PLAYER_TWO_KEYS.act || PLAYER_TWO_KEYS.drop.includes(code) || PLAYER_TWO_KEYS.buildingFor(code) >= 0;
}

/** Fehler in der Eingabe: Die Partie bleibt, wie sie war. */
export class InputError extends Error {}

export interface Field {
  row: number;
  col: number;
}

/** Ein Feld wie "12,40". `context` ist die ganze Eingabe, für die Fehlermeldung. */
export function parseField(text: string, context: string): Field {
  const match = /^(\d+)\s*,\s*(\d+)$/.exec(text.trim());
  if (!match) throw new InputError(`Erwartet zeile,spalte: ${context}`);
  const [row, col] = [Number(match[1]), Number(match[2])];
  if (row < FIELD.top || row > FIELD.bottom || col < FIELD.left || col > FIELD.right) throw new InputError(`Feld ausserhalb des Spielfelds: ${context}`);
  return { row, col };
}

/** Übersetzt eine Eingabe wie "go 12,40" in einen Befehl für diesen Spieler. */
export function parseCommand(text: string, player: 0 | 1): PlayCommand {
  const [word, ...rest] = text.trim().split(/\s+/);
  const arg = rest.join(" ");
  const alone = (): void => {
    if (arg) throw new InputError(`"${word}" braucht keine Angabe: ${text}`);
  };
  switch (word) {
    case "keys": {
      const codes = [...arg.toUpperCase().replaceAll(" ", "")].map((key) => LETTERS[player][key]);
      if (!codes.length || codes.includes(undefined as never)) throw new InputError(`keys erwartet Zeichen aus L R U D A: ${text}. Ablegen: drop, nichts tun: wait ZÜGE`);
      return { kind: "keys", codes };
    }
    case "go":
    case "work": {
      const { row, col } = parseField(arg, text);
      return word === "go" ? { kind: "go", row, col, blockedSince: null } : { kind: "work", row, col, blockedSince: null, acted: false };
    }
    case "wait": {
      const moves = Number(arg);
      if (!Number.isInteger(moves) || moves < 1) throw new InputError(`wait erwartet eine Anzahl Züge: ${text}`);
      return { kind: "wait", ticks: moves * MOVE_TICKS };
    }
    case "build": {
      const building = BUILDINGS.findIndex((b) => b.name.toLowerCase() === arg.toLowerCase());
      if (building < 0) throw new InputError(`Unbekanntes Gebäude: ${text}. Es gibt: ${BUILDINGS.map((b) => b.name).join(", ")}`);
      return { kind: "build", building };
    }
    case "drop":
      alone();
      return { kind: "drop" };
    default:
      throw new InputError(`Unbekannter Befehl: ${text}. Es gibt: keys, go, work, drop, build, wait, continue`);
  }
}

/** Was ein Schritt eines Befehls ergab. */
export type Status = { state: "busy" } | { state: "done" | "failed"; text: string };
const BUSY: Status = { state: "busy" };
const done = (text: string): Status => ({ state: "done", text });
const failed = (text: string): Status => ({ state: "failed", text });

/** Was auf dem Feld ist, ohne Figuren und ohne die Schlag-Animation. */
export function lookAt(game: Game, row: number, col: number): Cell | undefined {
  const { world } = game;
  const unit = world.units.find((u) => u.row === row && u.col === col);
  if (unit) return unit.under ?? { ch: Glyph.SPACE, fg: 0, bg: 2, lock: false };
  return world.units.find((u) => u.work?.row === row && u.work.col === col)?.work?.cell ?? world.screen.get(row, col);
}

export class Hand {
  private readonly controller: HumanController;
  private readonly keys: PlayerKeys;
  /** Schritt der letzten eigenen Taste. */
  private lastKey = -Infinity;

  constructor(
    private readonly game: Game,
    private readonly me: Player,
    private readonly recording: Recording,
  ) {
    this.keys = KEYS_OF[me.index];
    this.controller = new HumanController(game, me, this.keys);
    for (const [step, code] of recording.keys) if (isSecondPlayersKey(code) === (me.index === 1)) this.lastKey = step;
  }

  /** Bringt einen Befehl an dieser Stelle der Spielzeit weiter: höchstens eine Taste, oder nichts. */
  advance(command: PlayCommand): Status {
    const { me } = this;
    if (command.kind === "wait") return command.ticks > 0 ? BUSY : done("Zeit um");
    if (command.kind === "work" && command.acted) return me.work ? BUSY : done(`fertig, dort jetzt ${this.at(command.row, command.col)}`);
    if (command.kind === "go" && me.row === command.row && me.col === command.col) return done("angekommen");
    if (!this.ready) return BUSY;

    switch (command.kind) {
      case "keys":
        this.press(command.codes.shift()!);
        return command.codes.length ? BUSY : done(`gedrückt, bei ${me.row},${me.col}`);
      case "drop": {
        const item = me.item;
        if (!item) return failed("Hände sind leer");
        this.press(this.keys.drop[0]);
        return me.item ? failed("kein freies Feld zum Ablegen") : done(`${item} abgelegt`);
      }
      case "build": {
        const old = me.site;
        this.press(`${this.me.index ? "F" : "Digit"}${command.building + 1}`);
        if (me.site === old) return failed(old ? "Es gibt schon eine andere Baustelle" : "passt hier nicht");
        return done(me.site ? "Fundament liegt" : "Baustelle abgebrochen");
      }
      case "go":
        return this.go(command);
      case "work":
        return this.work(command);
    }
  }

  private go(command: PlayCommand & { kind: "go" }): Status {
    const { me } = this;
    const path = this.approach(command);
    if ("state" in path) return path;
    const item = me.item;
    this.step(path.dir);
    if (path.steps > 1) return BUSY;
    // Der letzte Schritt: betreten, aufheben, oder gegen eine Tür oder ein Tor laufen
    const there = me.row === command.row && me.col === command.col;
    if (me.item !== item) return done(`Last ${item ?? "nichts"} → ${me.item ?? "nichts"}`);
    return there ? done("angekommen") : failed(`dagegen gelaufen, nichts passiert (dort ist ${this.at(command.row, command.col)})`);
  }

  private work(command: PlayCommand & { kind: "work" }): Status {
    const { me, game } = this;
    const path = this.approach(command);
    if ("state" in path) return path;
    const facing = me.dir[0] === path.dir[0] && me.dir[1] === path.dir[1];
    if (path.steps > 1) {
      this.step(path.dir);
      return BUSY;
    }
    if (!facing) {
      // Hindrehen heisst dagegen laufen. Wo man hineinlaufen würde, geht das nicht
      const cell = game.world.screen.get(command.row, command.col)!;
      const enters = (cell.ch === Glyph.SPACE && !cell.lock) || (Tiles.itemAt(cell) && !me.item) || Tiles.isGateOf(cell, me.color);
      if (enters) return failed("Hindrehen ginge nur durch Hineinlaufen: in gerader Linie darauf zugehen, dann keys A");
      this.step(path.dir);
      return BUSY;
    }
    const before = { item: me.item, look: this.at(command.row, command.col), given: me.site?.delivered.length };
    this.press(this.keys.act);
    command.acted = true;
    if (me.work) return BUSY;
    const look = this.at(command.row, command.col);
    if (me.item === before.item && look === before.look && me.site?.delivered.length === before.given) return failed(`nichts passiert (dort ist ${look})`);
    return done(me.item === before.item ? `dort jetzt ${look}` : `Last ${before.item ?? "nichts"} → ${me.item ?? "nichts"}`);
  }

  /** Der Weg zum Ziel, oder der Status, wenn es gerade (warten) oder gar nicht (Fehler) geht. */
  private approach(command: PlayCommand & { kind: "go" | "work" }): { dir: readonly [number, number]; steps: number } | Status {
    const { game, me } = this;
    const { row, col } = command;
    const occupied = game.world.units.some((u) => u !== me && u.row === row && u.col === col);
    const path = game.pathfinder.route(me, row, col);
    if (path && !(path.steps === 1 && occupied)) {
      command.blockedSince = null;
      return path;
    }
    if (!path && !game.pathfinder.route(me, row, col, true)) return failed("kein Weg dorthin");
    command.blockedSince ??= game.ticks;
    return game.ticks - command.blockedSince > BLOCKED_MOVES * MOVE_TICKS ? failed("eine Figur steht im Weg") : BUSY;
  }

  // ---- Tasten --------------------------------------------------------------------------------------

  /** Darf jetzt eine Taste kommen? Nicht während einer Arbeit (sie ginge verloren) und nicht schneller als Claudy. */
  private get ready(): boolean {
    return !this.me.work && this.game.ticks - this.lastKey >= MOVE_TICKS;
  }

  private press(code: string): void {
    this.lastKey = this.game.ticks;
    this.recording.keys.push([this.game.ticks, code]);
    this.controller.handleKey(code);
  }

  private step(dir: readonly [number, number]): void {
    this.press(moveKey(this.keys, dir));
  }

  private at(row: number, col: number): string {
    const cell = lookAt(this.game, row, col);
    if (!cell) return "nichts";
    const item = Tiles.itemAt(cell);
    return item ?? (cell.ch === Glyph.SPACE && !cell.lock ? "Gras" : `"${cellSymbol(cell)}"`);
  }
}

/** Ein Befehl in Worten, so wie man ihn eingibt (bei angefangenen der Rest). */
export function describe(command: PlayCommand): string {
  switch (command.kind) {
    case "keys":
      return `keys ${command.codes.map((code) => LETTERS.flatMap(Object.entries).find(([, own]) => own === code)?.[0]).join("")}`.trim();
    case "go":
    case "work":
      return `${command.kind} ${command.row},${command.col}`;
    case "build":
      return `build ${BUILDINGS[command.building].name}`;
    case "wait":
      return `wait ${Math.ceil(command.ticks / MOVE_TICKS)}`;
    case "drop":
      return "drop";
  }
}
