/**
 * Eine Partie, die Claude Aufruf für Aufruf gegen Claudy spielt (`pls play`, Entwurf in docs/play.md).
 *
 * Der ganze Zustand steckt in der Aufzeichnung: Jeder Aufruf spielt sie nach, macht weiter und speichert.
 * Befehle werden zu Tasten und gehen durch den `HumanController`, wie bei einem Menschen. Die Klasse
 * kennt bewusst keine Taktik: Ob Claudy gefährlich nahe ist, muss Claude selbst sehen. Darum hält ein Lauf
 * nur an, wenn die Befehle fertig sind, einer nicht geht, die Zeit bis zum nächsten Blick um ist
 * oder die Partie entschieden ist.
 */
import { NullSound } from "../src/audio/sound";
import { COLS, FIELD, TIMING } from "../src/config";
import { Glyph } from "../src/core/charset";
import type { Cell } from "../src/core/screen";
import { BUILDINGS } from "../src/game/buildings";
import type { Game } from "../src/game/game";
import { stateHash } from "../src/game/state-hash";
import { Tiles } from "../src/game/tiles";
import type { Player, Unit } from "../src/game/units";
import { WONDER_GOLD } from "../src/game/wonder";
import { HumanController } from "../src/ui/human-controller";
import { PLAYER_ONE_KEYS } from "../src/ui/key-bindings";
import { RECORDING_CHECK_EVERY, Replay, type PlayCommand, type PlayInfo, type Recording } from "../src/ui/recording";
import { GAME_VERSION } from "../src/version";
import { cellSymbol } from "./text-view";

/** Ein Zug: so viele Spielschritte liegen mindestens zwischen zwei Tasten, gleich wie zwischen zwei Gedanken von Claudy. */
export const MOVE_TICKS = TIMING.COMPUTER_STEP / TIMING.STEP;
/** So viele Züge wartet ein Befehl, wenn nur andere Figuren im Weg stehen. */
const BLOCKED_MOVES = 9;

const KEY_OF: Readonly<Record<string, string>> = {
  L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown", A: PLAYER_ONE_KEYS.act, "0": PLAYER_ONE_KEYS.drop[0],
};

/** Fehler in der Eingabe: Die Partie bleibt, wie sie war. */
export class InputError extends Error {}

/** Übersetzt eine Eingabe wie "go 12,40" in einen Befehl. */
export function parseCommand(text: string): PlayCommand {
  const [word, ...rest] = text.trim().split(/\s+/);
  const arg = rest.join(" ");
  const alone = (): void => {
    if (arg) throw new InputError(`"${word}" braucht keine Angabe: ${text}`);
  };
  switch (word) {
    case "keys": {
      const codes = [...arg.toUpperCase().replaceAll(" ", "")].map((key) => KEY_OF[key]);
      if (!codes.length || codes.includes(undefined as never)) throw new InputError(`keys erwartet Zeichen aus L R U D A 0: ${text}`);
      return { kind: "keys", codes };
    }
    case "go":
    case "work": {
      const match = /^(\d+)\s*,\s*(\d+)$/.exec(arg);
      if (!match) throw new InputError(`${word} erwartet zeile,spalte: ${text}`);
      const [row, col] = [Number(match[1]), Number(match[2])];
      if (row < FIELD.top || row > FIELD.bottom || col < FIELD.left || col > FIELD.right) throw new InputError(`Feld ausserhalb des Spielfelds: ${text}`);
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

/** Eine neue Partie: Claude ist Spieler 1, Claudy Spieler 2. */
export function newRecording(map: number, ai: number, mode: PlayInfo["mode"]): Recording {
  return {
    v: 1, type: "recording", game: GAME_VERSION, kind: "vsClaudy", map, ai, cheat: false, claudy: 1, humans: [true, false],
    keys: [], checks: [], end: { step: 0, chk: "", winner: null },
    play: { mode, from: null, resigned: false, queue: [], log: [] },
  };
}

/** Ein Labor, das bei Schritt `at` einer anderen Aufzeichnung beginnt. */
export function branch(source: Recording, file: string, at: number): Recording {
  // In die Zukunft einer laufenden Partie zu schauen wäre Schummeln
  if (source.play?.mode === "match" && source.end.winner === null && !source.play.resigned) {
    throw new InputError("Diese Partie läuft noch. Ein Labor daraus gibt es erst nach Sieg, Niederlage oder Aufgabe.");
  }
  if (source.claudy !== 1 || !source.humans[0] || source.humans[1]) throw new InputError("Ein Labor braucht eine Partie Mensch (Spieler 1) gegen Claudy (Spieler 2).");
  if (!Number.isInteger(at) || at < 0 || at > source.end.step) throw new InputError(`Schritt ${at} liegt nicht in der Aufzeichnung (0 bis ${source.end.step}).`);
  const recording: Recording = {
    ...source,
    keys: source.keys.filter(([step]) => step <= at),
    checks: source.checks.slice(0, Math.floor((at * TIMING.STEP) / RECORDING_CHECK_EVERY)),
    end: { step: at, chk: "", winner: null },
    play: { mode: "lab", from: { file, step: at }, resigned: false, queue: [], log: [] },
  };
  return recording;
}

/** Was ein Schritt eines Befehls ergab. */
type Status = { state: "busy" } | { state: "done" | "failed"; text: string };
const BUSY: Status = { state: "busy" };
const done = (text: string): Status => ({ state: "done", text });
const failed = (text: string): Status => ({ state: "failed", text });

export class PlaySession {
  readonly game: Game;
  readonly play: PlayInfo;
  private readonly controller: HumanController;
  private readonly me: Player;
  /** Das Spielfeld beim letzten Blick (Ende des vorigen Aufrufs), ohne Figuren. */
  private readonly before: string[];

  constructor(readonly recording: Recording) {
    if (!recording.play) throw new InputError("Das ist keine Partie von pls play. Für ein Labor daraus: --lab NEU --from DATEI --at SCHRITT");
    this.play = recording.play;
    const replay = new Replay(recording, new NullSound());
    replay.runToEnd();
    this.game = replay.game;
    // Eine neue Partie und ein neues Labor haben noch keine Prüfsumme am Ende
    const fresh = recording.end.chk === "";
    if (replay.mismatch || (!fresh && !replay.endMatches)) {
      throw new InputError("Nachspielen weicht ab: Claudy oder die Regeln wurden seither verändert. Diese Partie lässt sich nicht fortsetzen.");
    }
    this.me = this.game.world.players[0];
    this.controller = new HumanController(this.game, this.me, PLAYER_ONE_KEYS);
    this.before = this.still();
    this.finish();
  }

  get over(): boolean {
    return this.game.winner !== null || this.play.resigned;
  }

  resign(note?: string): void {
    if (this.over) throw new InputError("Die Partie ist schon zu Ende.");
    this.play.resigned = true;
    this.play.queue = [];
    this.log("--resign", "aufgegeben", note);
  }

  /**
   * Führt Eingaben aus, höchstens `lookIn` Züge lang. "continue" macht mit den angefangenen Befehlen
   * weiter (weitere Eingaben kommen hintenan), alles andere ersetzt sie. Liefert, was geschah.
   */
  run(inputs: readonly string[], lookIn: number, note?: string): string[] {
    if (this.over) throw new InputError("Die Partie ist zu Ende.");
    if (!Number.isInteger(lookIn) || lookIn < 1) throw new InputError("--look-in erwartet eine Anzahl Züge (mindestens 1).");
    const resume = inputs[0]?.trim() === "continue";
    const fresh = inputs.slice(resume ? 1 : 0).map(parseCommand); // erst alles prüfen, dann etwas ändern
    if (resume && !this.play.queue.length) throw new InputError("continue: Es läuft kein Befehl mehr.");
    const queue = [...(resume ? this.play.queue : []), ...fresh];

    const { game } = this;
    const start = game.ticks;
    const results: string[] = [];
    while (queue.length) {
      const command = queue[0];
      const status = this.advance(command);
      if (status.state !== "busy") {
        results.push(`${describe(command)}: ${status.text}`);
        queue.shift();
        if (status.state === "done") continue;
        if (queue.length) results.push(`Weggelassen: ${queue.map(describe).join(" | ")}`);
        queue.length = 0;
        break;
      }
      if (game.ticks - start >= lookIn * MOVE_TICKS) {
        results.push(`Blick nach ${lookIn} Zügen. Läuft noch: ${queue.map(describe).join(" | ")}`);
        break;
      }
      this.tick(command);
      if (game.winner) {
        results.push("Die Partie ist entschieden.");
        queue.length = 0;
      }
    }
    this.play.queue = queue;
    this.finish();
    this.log(inputs.join(" | "), results.join("; "), note, start);
    return results;
  }

  // ---- Zeit und Tasten ----------------------------------------------------------------------------

  private tick(command: PlayCommand): void {
    const { game, recording } = this;
    game.update(TIMING.STEP);
    if (game.world.time % RECORDING_CHECK_EVERY === 0) recording.checks.push(stateHash(game));
    if (command.kind === "wait") command.ticks--;
  }

  /** Darf jetzt eine Taste kommen? Nicht während einer Arbeit (sie ginge verloren) und nicht schneller als Claudy. */
  private get ready(): boolean {
    const last = this.recording.keys.at(-1);
    return !this.me.work && (!last || this.game.ticks - last[0] >= MOVE_TICKS);
  }

  private press(code: string): void {
    this.recording.keys.push([this.game.ticks, code]);
    this.controller.handleKey(code);
  }

  private step(dir: readonly [number, number]): void {
    const { move } = PLAYER_ONE_KEYS;
    this.press(Object.keys(move).find((code) => move[code][0] === dir[0] && move[code][1] === dir[1])!);
  }

  private finish(): void {
    const { game } = this;
    this.recording.end = { step: game.ticks, chk: stateHash(game), winner: game.winner?.index ?? null };
  }

  private log(input: string, result: string, note?: string, step = this.game.ticks): void {
    this.play.log.push({ step, input, result, ...(note ? { note } : {}) });
  }

  // ---- Befehle --------------------------------------------------------------------------------------

  /** Bringt einen Befehl an dieser Stelle der Spielzeit weiter: höchstens eine Taste, oder nichts. */
  private advance(command: PlayCommand): Status {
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
        this.press(KEY_OF["0"]);
        return me.item ? failed("kein freies Feld zum Ablegen") : done(`${item} abgelegt`);
      }
      case "build": {
        const old = me.site;
        this.press(`Digit${command.building + 1}`);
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
    this.press(PLAYER_ONE_KEYS.act);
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

  // ---- Ansicht: nur, was auch ein Mensch sieht oder Claudy weiss --------------------------------------

  /** Was auf dem Feld ist, ohne Figuren und ohne die Schlag-Animation. */
  private look(row: number, col: number): Cell | undefined {
    const { world } = this.game;
    const unit = world.units.find((u) => u.row === row && u.col === col);
    if (unit) return unit.under ?? { ch: Glyph.SPACE, fg: 0, bg: 2, lock: false };
    return world.units.find((u) => u.work?.row === row && u.work.col === col)?.work?.cell ?? world.screen.get(row, col);
  }

  private at(row: number, col: number): string {
    const cell = this.look(row, col);
    if (!cell) return "nichts";
    const item = Tiles.itemAt(cell);
    return item ?? (cell.ch === Glyph.SPACE && !cell.lock ? "Gras" : `"${cellSymbol(cell)}"`);
  }

  private still(): string[] {
    const cells: string[] = [];
    for (let row = FIELD.top; row <= FIELD.bottom; row++) for (let col = 1; col <= COLS; col++) cells.push(cellSymbol(this.look(row, col)!));
    return cells;
  }

  /** Felder, die sich seit dem letzten Blick geändert haben. */
  changes(): string[] {
    const now = this.still();
    return now.flatMap((symbol, i) => {
      if (symbol === this.before[i]) return [];
      const show = (s: string): string => (s === " " ? "leer" : s);
      return [`${FIELD.top + Math.floor(i / COLS)},${(i % COLS) + 1} ${show(this.before[i])}→${show(symbol)}`];
    });
  }

  /** Der Stand in Worten. Ohne versteckte Diamanten, unbekannte Adern und Claudys Absicht. */
  status(): string[] {
    const { game } = this;
    const { world } = game;
    const clock = `${Math.floor(world.time / 60_000)}:${String(Math.floor((world.time / 1000) % 60)).padStart(2, "0")}`;
    const outcome = game.winner ? `, Sieger: Spieler ${game.winner.index + 1}` : this.play.resigned ? ", aufgegeben" : "";
    const lines = [`Zug ${Math.floor(game.ticks / MOVE_TICKS)} (${clock} min), Schritt ${game.ticks}${outcome}`];
    const doing = (unit: Unit): string => (unit.work ? `, arbeitet an ${unit.work.row},${unit.work.col}` : "");
    for (const player of world.players) {
      const parts = [`Last ${player.item ?? "nichts"}${doing(player)}`];
      if (player.points) parts.push(`${player.points} Arbeiter`);
      if (player.site) {
        const needs = Object.entries(player.site.needs).filter(([, n]) => n > 0).map(([item, n]) => `${n} ${item}`);
        parts.push(`Baustelle ${BUILDINGS[player.site.building].name}: fehlt ${needs.join(", ")}`);
      }
      const wonder = world.wonderOf(player);
      if (wonder) {
        const gates = wonder.gates.map((g) => {
          const cell = this.look(g.row, g.col)!;
          return `${g.row},${g.col} ${cell.ch !== Glyph.GATE ? "kaputt" : Tiles.isDiamondGate(cell) ? "Diamant" : "heil"}`;
        });
        parts.push(`Weltwunder ${wonder.value}/${WONDER_GOLD}${wonder.diamond ? " mit Diamant" : ""}, Tore ${gates.join(" und ")}`);
      }
      lines.push(`${player === this.me ? "Ich (1)   " : "Claudy (2)"} ${player.row},${player.col}: ${parts.join("; ")}`);
    }
    const workers = world.workers.map((w) => `${"ab"[w.boss.index]} ${w.row},${w.col} ${w.item ?? "leer"}`);
    if (workers.length) lines.push(`Arbeiter: ${workers.join("; ")}`);
    const veins = this.knownVeins();
    if (veins.length) lines.push(`Bekannte Adern: ${veins.join("; ")}`);
    if (this.play.queue.length) lines.push(`Läuft noch (continue): ${this.play.queue.map(describe).join(" | ")}`);
    return lines;
  }

  /** Angeschlagene Adern: Das wissen beide Spieler, auch Claudy (`isKnownVein`). */
  private knownVeins(): string[] {
    const { world } = this.game;
    const fields = new Map<number, string[]>();
    for (let row = FIELD.top; row <= FIELD.bottom; row++) {
      for (let col = FIELD.left; col <= FIELD.right; col++) {
        const vein = world.veinAt(row, col);
        if (vein && world.discovered.has(vein.id) && Tiles.isRock(this.look(row, col)!)) fields.set(vein.id, [...(fields.get(vein.id) ?? []), `${row},${col}`]);
      }
    }
    return [...fields].map(([id, cells]) => `${world.discovered.get(id)} ${cells.join(" ")}`);
  }
}

/** Ein Befehl in Worten, so wie man ihn eingibt (bei angefangenen der Rest). */
function describe(command: PlayCommand): string {
  switch (command.kind) {
    case "keys":
      return `keys ${command.codes.map((code) => Object.keys(KEY_OF).find((key) => KEY_OF[key] === code)).join("")}`.trim();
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
