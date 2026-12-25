/**
 * Eine Partie, die Claude Aufruf für Aufruf spielt (`pls play`, Entwurf in docs/play.md): gegen Claudy,
 * oder im Duell gegen einen anderen Claude in einer zweiten Sitzung.
 *
 * Der ganze Zustand steckt in der Aufzeichnung: Jeder Aufruf spielt sie nach, macht weiter und speichert.
 * Befehle werden zu Tasten (`Hand`). Die Klasse kennt bewusst keine Taktik: Ob der Gegner gefährlich nahe
 * ist, muss Claude selbst sehen. Darum hält ein Lauf nur an, wenn die Befehle eines Spielers fertig sind,
 * einer nicht geht, die Zeit bis zu seinem nächsten Blick um ist oder die Partie entschieden ist.
 *
 * Im Duell rechnet das Spiel nur, solange beide entschieden haben (`PlaySeat.until`). Schneller zu antworten
 * bringt darum nichts, und die Partie hängt nur von den Entscheidungen ab, nicht davon, wer wann aufrief.
 */
import { NullSound } from "../src/audio/sound";
import { COLS, FIELD, TIMING } from "../src/config";
import { Glyph } from "../src/core/charset";
import { BUILDINGS } from "../src/game/buildings";
import type { Game } from "../src/game/game";
import { stateHash } from "../src/game/state-hash";
import { Tiles } from "../src/game/tiles";
import type { Player, Unit } from "../src/game/units";
import { WONDER_GOLD } from "../src/game/wonder";
import { RECORDING_CHECK_EVERY, Replay, type PlayInfo, type PlaySeat, type Recording } from "../src/ui/recording";
import { GAME_VERSION } from "../src/version";
import { Hand, InputError, MOVE_TICKS, describe, lookAt, parseCommand } from "./play-hand";
import { cellSymbol, ranges } from "./text-view";

const newSeat = (queue: PlaySeat["queue"] = []): PlaySeat => ({ queue, until: null, report: [], seen: "", entry: -1 });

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

/** Ein Duell: beide Spieler sind Claude, jeder in seiner Sitzung. */
export function newDuel(map: number, ai: number): Recording {
  const recording = newRecording(map, ai, "match");
  return { ...recording, kind: "twoPlayers", claudy: null, humans: [true, true], play: { ...recording.play!, duel: [newSeat(), newSeat()] } };
}

export class PlaySession {
  readonly game: Game;
  readonly play: PlayInfo;
  private readonly me: Player;
  private readonly hands: Hand[];
  /** Die Plätze der Spieler, die Claude spielt: einer gegen Claudy, zwei im Duell. */
  private readonly seats: PlaySeat[];

  /** `index`: welcher Spieler schaut und entscheidet (0 oder 1, gegen Claudy immer 0). */
  constructor(readonly recording: Recording, private readonly index: 0 | 1 = 0) {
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
    this.seats = this.play.duel ?? [newSeat(this.play.queue)];
    this.hands = this.seats.map((_, i) => new Hand(this.game, this.game.world.players[i], recording));
    this.me = this.game.world.players[index];
    if (!this.seat.seen) this.seat.seen = this.still().join("");
    this.finish();
  }

  get over(): boolean {
    return this.game.winner !== null || this.play.resigned;
  }

  /** Ist dieser Spieler am Zug? Im Duell sonst: Seine Befehle laufen noch, und das Spiel wartet auf den Gegner. */
  get due(): boolean {
    return this.seat.until === null;
  }

  /** Was die letzten Befehle dieses Spielers ergaben. */
  get report(): readonly string[] {
    return this.seat.report;
  }

  /** Aufgeben geht jederzeit, im Duell auch, während der Gegner überlegt (vielleicht kommt er nie zurück). */
  resign(note?: string): void {
    if (this.over) throw new InputError("Die Partie ist schon zu Ende.");
    this.play.resigned = true;
    for (const seat of this.seats) {
      if (seat.until !== null) this.settle(seat, "Abgebrochen");
      seat.queue = [];
    }
    this.log("--resign", "aufgegeben", note);
    this.finish();
  }

  /**
   * Nimmt Eingaben an, die höchstens `lookIn` Züge laufen. "continue" macht mit den angefangenen Befehlen
   * weiter (weitere Eingaben kommen hintenan), alles andere ersetzt sie. Rechnet, so weit es geht, und liefert,
   * was geschah. Im Duell ist das leer, solange der Gegner noch entscheiden muss (`due`).
   */
  run(inputs: readonly string[], lookIn: number, note?: string): readonly string[] {
    const { seat, game } = this;
    if (this.over) throw new InputError("Die Partie ist zu Ende.");
    if (!this.due) throw new InputError("Deine vorigen Befehle laufen noch, das Spiel wartet auf den Gegner. Ohne neue Befehle aufrufen, um zu warten.");
    if (!Number.isInteger(lookIn) || lookIn < 1) throw new InputError("--look-in erwartet eine Anzahl Züge (mindestens 1).");
    const resume = inputs[0]?.trim() === "continue";
    const fresh = inputs.slice(resume ? 1 : 0).map((input) => parseCommand(input, this.index)); // erst alles prüfen, dann etwas ändern
    if (resume && !seat.queue.length) throw new InputError("continue: Es läuft kein Befehl mehr.");

    seat.queue = [...(resume ? seat.queue : []), ...fresh];
    seat.until = game.ticks + lookIn * MOVE_TICKS;
    seat.report = [];
    seat.seen = this.still().join("");
    seat.entry = this.log(inputs.join(" | "), "", note);
    this.advance();
    this.finish();
    return seat.report;
  }

  // ---- Zeit ---------------------------------------------------------------------------------------

  private get seat(): PlaySeat {
    return this.seats[this.index];
  }

  /** Rechnet, bis ein Spieler am Zug ist. */
  private advance(): void {
    const { game, seats } = this;
    while (seats.every((seat) => seat.until !== null)) {
      // Im Duell beginnt abwechselnd der eine und der andere, sonst bekäme beim selben Schritt immer Spieler 1 das Feld
      const first = seats.length > 1 ? game.ticks % 2 : 0;
      for (let i = 0; i < seats.length; i++) this.act((first + i) % seats.length);
      // Das letzte Gold ist drin, aber den Sieger stellt das Spiel erst im nächsten Schritt fest: den noch rechnen,
      // sonst meldete dieser Aufruf den Sieg nicht, und in der Aufzeichnung fehlte der Sieger
      const decided = game.world.wonders.some((wonder) => wonder.complete);
      if (!decided && seats.some((seat) => seat.until === null)) return;
      this.tick();
      if (game.winner) {
        for (const seat of seats) {
          seat.queue = [];
          this.settle(seat, "Die Partie ist entschieden.");
        }
      }
    }
  }

  /** Bringt die Befehle eines Spielers bei diesem Schritt weiter. */
  private act(index: number): void {
    const seat = this.seats[index];
    const { queue } = seat;
    while (queue.length) {
      const command = queue[0];
      const status = this.hands[index].advance(command);
      if (status.state === "busy") {
        if (this.game.ticks < seat.until!) return;
        const moves = (seat.until! - this.play.log[seat.entry].step) / MOVE_TICKS;
        return this.settle(seat, `Blick nach ${moves} Zügen. Läuft noch: ${queue.map(describe).join(" | ")}`);
      }
      seat.report.push(`${describe(command)}: ${status.text}`);
      queue.shift();
      if (status.state === "failed") {
        if (queue.length) seat.report.push(`Weggelassen: ${queue.map(describe).join(" | ")}`);
        queue.length = 0;
      }
    }
    this.settle(seat);
  }

  /** Die Befehle dieses Spielers sind vorbei, er ist am Zug. */
  private settle(seat: PlaySeat, last?: string): void {
    if (last) seat.report.push(last);
    seat.until = null;
    this.play.log[seat.entry].result = seat.report.join("; ");
  }

  private tick(): void {
    const { game, recording } = this;
    game.update(TIMING.STEP);
    if (game.world.time % RECORDING_CHECK_EVERY === 0) recording.checks.push(stateHash(game));
    for (const { queue } of this.seats) if (queue[0]?.kind === "wait") queue[0].ticks--;
  }

  private finish(): void {
    const { game } = this;
    if (!this.play.duel) this.play.queue = this.seat.queue;
    this.recording.end = { step: game.ticks, chk: stateHash(game), winner: game.winner?.index ?? null };
  }

  /** Schreibt ins Protokoll und liefert die Stelle des Eintrags. */
  private log(input: string, result: string, note?: string): number {
    const player = this.play.duel ? { player: this.index } : {};
    return this.play.log.push({ step: this.game.ticks, input, result, ...(note ? { note } : {}), ...player }) - 1;
  }

  private get resignedBy(): number {
    return this.play.log.find(({ input }) => input === "--resign")?.player ?? 0;
  }

  // ---- Ansicht: nur, was auch ein Mensch sieht oder Claudy weiss --------------------------------------

  private still(): string[] {
    const cells: string[] = [];
    for (let row = FIELD.top; row <= FIELD.bottom; row++) for (let col = 1; col <= COLS; col++) cells.push(cellSymbol(lookAt(this.game, row, col)!));
    return cells;
  }

  /** Felder, die sich seit dem letzten Blick geändert haben. Nachbarn mit derselben Änderung zusammen: 6,73-79 leer→▣ */
  changes(): string[] {
    const now = this.still();
    const before = [...this.seat.seen];
    const show = (s: string): string => (s === " " ? "leer" : s);
    const lines: string[] = [];
    for (let row = FIELD.top; row <= FIELD.bottom; row++) {
      const changed = new Map<string, number[]>();
      for (let col = 1; col <= COLS; col++) {
        const i = (row - FIELD.top) * COLS + col - 1;
        if (now[i] === before[i]) continue;
        const what = `${show(before[i])}→${show(now[i])}`;
        changed.set(what, [...(changed.get(what) ?? []), col]);
      }
      for (const [what, cols] of changed) for (const range of ranges(cols)) lines.push(`${row},${range} ${what}`);
    }
    return lines;
  }

  /** Wie weit es von hier zu einem Feld ist, ohne dass Zeit vergeht. Mit vollen Händen sind Gegenstände ein Hindernis. */
  distance(row: number, col: number): string {
    const { pathfinder } = this.game;
    const path = pathfinder.route(this.me, row, col);
    if (path) return `${path.steps} ${path.steps === 1 ? "Zug" : "Züge"}`;
    return pathfinder.route(this.me, row, col, true) ? "eine Figur steht im Weg" : "kein Weg dorthin";
  }

  /** Der Stand in Worten, aus Sicht des eigenen Spielers. Ohne versteckte Diamanten, unbekannte Adern und die Absicht des Gegners. */
  status(): string[] {
    const { game } = this;
    const { world } = game;
    const clock = `${Math.floor(world.time / 60_000)}:${String(Math.floor((world.time / 1000) % 60)).padStart(2, "0")}`;
    const outcome = game.winner ? `, Sieger: Spieler ${game.winner.index + 1}` : this.play.resigned ? `, Spieler ${this.resignedBy + 1} hat aufgegeben` : "";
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
          const cell = lookAt(this.game, g.row, g.col)!;
          return `${g.row},${g.col} ${cell.ch !== Glyph.GATE ? "kaputt" : Tiles.isDiamondGate(cell) ? "Diamant" : "heil"}`;
        });
        parts.push(`Weltwunder ${wonder.value}/${WONDER_GOLD}${wonder.diamond ? " mit Diamant" : ""}, Tore ${gates.join(" und ")}`);
      }
      lines.push(`${`${player === this.me ? "Ich" : this.play.duel ? "Gegner" : "Claudy"} (${player.index + 1})`.padEnd(10)} ${player.row},${player.col}: ${parts.join("; ")}`);
    }
    const workers = world.workers.map((w) => `${"ab"[w.boss.index]} ${w.row},${w.col} ${w.item ?? "leer"}`);
    if (workers.length) lines.push(`Arbeiter: ${workers.join("; ")}`);
    const veins = this.knownVeins();
    if (veins.length) lines.push(`Bekannte Adern: ${veins.join("; ")}`);
    if (this.seat.queue.length) lines.push(`Läuft noch (continue): ${this.seat.queue.map(describe).join(" | ")}`);
    return lines;
  }

  /** Angeschlagene Adern: Das wissen beide Spieler, auch Claudy (`isKnownVein`). */
  private knownVeins(): string[] {
    const { world } = this.game;
    const fields = new Map<number, string[]>();
    for (let row = FIELD.top; row <= FIELD.bottom; row++) {
      const inRow = new Map<number, number[]>();
      for (let col = FIELD.left; col <= FIELD.right; col++) {
        const vein = world.veinAt(row, col);
        if (vein && world.discovered.has(vein.id) && Tiles.isRock(lookAt(this.game, row, col)!)) inRow.set(vein.id, [...(inRow.get(vein.id) ?? []), col]);
      }
      for (const [id, cols] of inRow) fields.set(id, [...(fields.get(id) ?? []), ...ranges(cols).map((range) => `${row},${range}`)]);
    }
    return [...fields].map(([id, cells]) => `${world.discovered.get(id)} ${cells.join(" ")}`);
  }
}
