import type { Sound } from "../audio/sound";
import { TIMING } from "../config";
import { Game } from "../game/game";
import { stateHash } from "../game/state-hash";
import { Rng } from "../util/rng";
import { GAME_VERSION } from "../version";
import { HumanController } from "./human-controller";
import { PLAYER_ONE_KEYS, PLAYER_TWO_KEYS } from "./key-bindings";
import type { GameKind } from "./menu";

/** Alle so viel Spielzeit hält die Aufzeichnung eine Prüfsumme fest. */
export const RECORDING_CHECK_EVERY = 60_000;

/**
 * Aufzeichnung einer Partie mit Menschen, als Datei (JSON).
 *
 * Ein Token reicht dafür nicht: Menschen drücken ihre Tasten zu beliebigen Zeiten. Weil das Spiel
 * aber in festen Schritten läuft (`TIMING.STEP`), gehört jeder Tastendruck zu genau einem Schritt.
 * Spielfeld, KI-Startwert und die Liste "nach Schritt N kam Taste X" ergeben darum wieder genau
 * dieselbe Partie (`Replay`). Für 20 Minuten sind das einige tausend Tasten, ca. 30 KB.
 */
export interface Recording {
  v: 1;
  type: "recording";
  /** Version des Spiels, mit der aufgezeichnet wurde (fehlt bei Aufzeichnungen vor 1.0). */
  game?: string;
  /** Spielart aus dem Menü (nur zur Auskunft). */
  kind: GameKind;
  map: number;
  ai: number;
  cheat: boolean;
  /** Welcher Spieler Claudy ist (0 oder 1), sonst null. */
  claudy: 0 | 1 | null;
  /** Welche Spieler Menschen sind (Index = Spieler). */
  humans: [boolean, boolean];
  /** [Schritt, Taste]: Die Taste kam, nachdem so viele Schritte gerechnet waren. Aufsteigend. */
  keys: [number, string][];
  /** `stateHash` nach jeder vollen Spielminute (Index 0 = nach Minute 1). Zeigt, ob das Nachspielen stimmt. */
  checks: string[];
  /** Stand beim Speichern: Schritt, Prüfsumme (nach den Tasten dieses Schritts), Sieger. */
  end: { step: number; chk: string; winner: number | null };
  /** Nur bei Partien, die Claude mit `pls play` spielt (docs/play.md). Zum Nachspielen nicht nötig. */
  play?: PlayInfo;
}

/** Ein Befehl von `pls play`, als Daten: Was noch läuft, steht zwischen zwei Aufrufen in der Datei. */
export type PlayCommand =
  | { kind: "keys"; codes: string[] }
  | { kind: "go"; row: number; col: number; blockedSince: number | null }
  | { kind: "work"; row: number; col: number; blockedSince: number | null; acted: boolean }
  | { kind: "drop" }
  | { kind: "build"; building: number }
  | { kind: "wait"; ticks: number };

/** Zusatzangaben einer mit `pls play` gespielten Partie. */
export interface PlayInfo {
  /** Partie (zählt, kein Zurück) oder Labor (Ausprobieren ab einer beliebigen Stelle). */
  mode: "match" | "lab";
  /** Labor: woraus es entstand. */
  from: { file: string; step: number } | null;
  resigned: boolean;
  /** Angefangene und noch wartende Befehle. `continue` macht damit weiter. */
  queue: PlayCommand[];
  /** Pro Aufruf: ab welchem Schritt, welche Eingabe, was daraus wurde und was Claude dabei dachte. Duell: und wer (0 oder 1). */
  log: { step: number; input: string; result: string; note?: string; player?: 0 | 1 }[];
  /** Nur im Duell Claude gegen Claude: der Stand beider Spieler (dann bleibt `queue` leer). */
  duel?: [PlaySeat, PlaySeat];
}

/** Ein Platz am Spielbrett: was dieser Spieler zuletzt entschieden hat und was seither geschah. */
export interface PlaySeat {
  /** Angefangene und noch wartende Befehle. */
  queue: PlayCommand[];
  /** Spätestens bei diesem Schritt will er wieder hinschauen. null: Er ist am Zug, das Spiel wartet auf ihn. */
  until: number | null;
  /** Was seine letzten Befehle ergaben. */
  report: string[];
  /** Das Spielfeld bei seinem letzten Blick, ein Zeichen pro Feld (für "Geändert"). */
  seen: string;
  /** Sein laufender Eintrag in `log` (-1: noch keiner). */
  entry: number;
}

/** Zeichnet eine Partie auf, solange sie läuft. Die App meldet jeden Schritt und jede Taste. */
export class Recorder {
  private readonly keys: [number, string][] = [];
  private readonly checks: string[] = [];
  /**
   * Das Ende, festgehalten gleich nach dem Siegschritt. Später ginge es nicht mehr: Die App schreibt den
   * Siegertext mitten ins Spielfeld, und der würde die Prüfsumme verändern (die Partie beim Nachspielen nicht).
   */
  private ended: Recording["end"] | null = null;

  constructor(
    readonly game: Game,
    private readonly kind: GameKind,
    private readonly ai: number,
  ) {}

  /** Eine Taste, die an die menschlichen Spieler ging. */
  key(code: string): void {
    this.keys.push([this.game.ticks, code]);
  }

  /** Nach jedem Spielschritt: zur vollen Minute eine Prüfsumme. */
  afterStep(): void {
    if (this.game.world.time % RECORDING_CHECK_EVERY === 0) this.checks.push(stateHash(this.game));
    if (this.game.winner && !this.ended) this.ended = this.end();
  }

  private end(): Recording["end"] {
    const { game } = this;
    return { step: game.ticks, chk: stateHash(game), winner: game.winner?.index ?? null };
  }

  /** Die Aufzeichnung bis hierher. */
  file(): Recording {
    const { game } = this;
    const { options } = game;
    return {
      v: 1,
      type: "recording",
      game: GAME_VERSION,
      kind: this.kind,
      map: options.seed,
      ai: this.ai,
      cheat: options.cheat1998,
      claudy: options.claudy ?? null,
      humans: [!options.computerControlled[0], !options.computerControlled[1]],
      keys: [...this.keys],
      checks: [...this.checks],
      end: this.ended ?? this.end(),
    };
  }
}

/** Liest eine Aufzeichnung aus JSON und prüft das Nötigste. */
export function parseRecording(text: string): { ok: true; recording: Recording } | { ok: false; error: string } {
  let data: Partial<Recording>;
  try {
    data = JSON.parse(text) as Partial<Recording>;
  } catch {
    return { ok: false, error: "Keine JSON-Datei." };
  }
  if (data.type !== "recording") return { ok: false, error: "Keine Aufzeichnung (type ist nicht \"recording\")." };
  if (data.v !== 1) return { ok: false, error: `Unbekannte Version ${String(data.v)}.` };
  const fine = typeof data.map === "number" && typeof data.ai === "number" && Array.isArray(data.keys) && Array.isArray(data.humans) && Array.isArray(data.checks) && !!data.end;
  return fine ? { ok: true, recording: data as Recording } : { ok: false, error: "Aufzeichnung unvollständig." };
}

/**
 * Spielt eine Aufzeichnung nach: dieselbe Partie, die Tasten der Menschen zum selben Schritt.
 * Die Computer rechnen selbst, wie im Original (gleicher Zufall).
 */
export class Replay {
  readonly game: Game;
  private readonly controllers: HumanController[] = [];
  /** Nächste noch nicht gedrückte Taste. */
  private next = 0;
  /** Die erste volle Minute, deren Prüfsumme nicht stimmt, sonst null. */
  mismatch: { minute: number; expected: string; actual: string } | null = null;

  constructor(
    readonly recording: Recording,
    sound: Sound,
  ) {
    const { map, ai, cheat, claudy, humans } = recording;
    const random = new Rng(ai).asRandom();
    this.game = new Game({ seed: map, computerControlled: [!humans[0], !humans[1]], cheat1998: cheat, random, claudy }, sound);
    const keys = [PLAYER_ONE_KEYS, PLAYER_TWO_KEYS];
    for (const player of this.game.world.players) {
      if (humans[player.index]) this.controllers.push(new HumanController(this.game, player, keys[player.index]));
    }
  }

  /**
   * Rechnet bis zu diesem Schritt (höchstens bis zum Ende der Aufzeichnung) und drückt danach die
   * Tasten, die an dieser Stelle kamen. So stimmt am Ende die Prüfsumme `end.chk`.
   */
  runTo(step: number): void {
    const { game } = this;
    const last = Math.min(step, this.recording.end.step);
    while (game.ticks < last && !game.winner) {
      this.press();
      game.update(TIMING.STEP);
      if (game.world.time % RECORDING_CHECK_EVERY === 0) this.verifyMinute();
    }
    this.press();
  }

  /** Bis zum Ende der Aufzeichnung. */
  runToEnd(): void {
    this.runTo(this.recording.end.step);
  }

  /** Stimmt der Stand mit dem Ende der Aufzeichnung überein? Nur sinnvoll nach `runToEnd`. */
  get endMatches(): boolean {
    const { end } = this.recording;
    return this.game.ticks === end.step && stateHash(this.game) === end.chk;
  }

  /** Alle Tasten, die bis zum aktuellen Schritt kamen. Wie in der App gehen sie an alle Menschen. */
  private press(): void {
    const { keys } = this.recording;
    while (this.next < keys.length && keys[this.next][0] <= this.game.ticks) {
      for (const controller of this.controllers) controller.handleKey(keys[this.next][1]);
      this.next++;
    }
  }

  private verifyMinute(): void {
    const minute = this.game.world.time / RECORDING_CHECK_EVERY;
    const expected = this.recording.checks[minute - 1];
    if (this.mismatch || expected === undefined) return;
    const actual = stateHash(this.game);
    if (actual !== expected) this.mismatch = { minute, expected, actual };
  }
}
