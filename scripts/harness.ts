/**
 * Gemeinsame Hilfen für Simulation und Regressionstest: Eine Computer-gegen-Computer-Partie
 * mit festem Zufall spielen. Dieselbe Spielfeld-Nummer ergibt so jedes Mal dieselbe Partie.
 */
import { NullSound } from "../src/audio/sound";
import { COLS, ROWS, TIMING } from "../src/config";
import type { Screen } from "../src/core/screen";
import { Game } from "../src/game/game";
import { Rng } from "../src/util/rng";

/** Zeitschritt pro Update in Millisekunden (wie ein Browser-Bild bei 50 Bildern pro Sekunde). */
export const STEP_MS = TIMING.STEP;
/** Längste Partie in Minuten Spielzeit. */
export const MAX_MINUTES = 30;

/** Standard-Startwert des KI-Zufalls einer Partie: getrennt von der Spielfeld-Nummer, aber daraus abgeleitet. */
export const defaultAiSeed = (map: number): number => map * 7919 + 1998;

/**
 * Eine neue Computer-gegen-Computer-Partie mit nachspielbarem Zufall. Spielfeld-Nummer und
 * KI-Startwert zusammen bestimmen die Partie, so wie sie die Debug-Ansicht im Browser anzeigt.
 */
export function newMatch(map: number, aiSeed: number = defaultAiSeed(map), cheat1998 = false, claudy: 0 | 1 | null = null): Game {
  const random = new Rng(aiSeed).asRandom();
  return new Game({ seed: map, computerControlled: [true, true], cheat1998, random, claudy }, new NullSound());
}

/** Prüfsumme (FNV-1a) des ganzen Bildschirms: Zeichen, Farben und Sperre jeder Zelle. */
export function checksum(screen: Screen): string {
  let hash = 0x811c9dc5;
  const mix = (value: number): void => {
    hash = Math.imul(hash ^ value, 0x01000193) >>> 0;
  };
  for (let row = 1; row <= ROWS; row++) {
    for (let col = 1; col <= COLS; col++) {
      const cell = screen.get(row, col);
      if (!cell) continue;
      mix(cell.ch);
      mix(cell.fg);
      mix(cell.bg);
      mix(cell.lock ? 1 : 0);
    }
  }
  return hash.toString(16).padStart(8, "0");
}

/** Ergebnis einer gespielten Partie. */
export interface MatchResult {
  /** Wer gewonnen hat (0 oder 1), oder null bei Zeitablauf. */
  winner: number | null;
  /** Spielzeit am Ende in Millisekunden. */
  endTime: number;
  workers: number;
  names: string;
  /** Bildschirm-Prüfsummen, eine pro Spielminute (und die letzte am Ende). */
  checkpoints: string[];
}

/** Spielt eine Partie bis zum Sieg oder bis MAX_MINUTES vergangen sind. */
export function playMatch(map: number, aiSeed?: number): MatchResult {
  const game = newMatch(map, aiSeed);
  const checkpoints: string[] = [];
  let nextCheckpoint = 60_000;
  while (!game.winner && game.world.time < MAX_MINUTES * 60_000) {
    game.update(STEP_MS);
    if (game.world.time >= nextCheckpoint) {
      checkpoints.push(checksum(game.world.screen));
      nextCheckpoint += 60_000;
    }
  }
  checkpoints.push(checksum(game.world.screen));
  return {
    winner: game.winner?.index ?? null,
    endTime: game.world.time,
    workers: game.world.workers.length,
    names: game.world.players.map((p) => p.brain?.label ?? "?").join(" vs "),
    checkpoints,
  };
}
