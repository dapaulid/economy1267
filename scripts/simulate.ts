/**
 * Spielt Computer gegen Computer durch und zeigt das Ergebnis. Der Zufall ist fest
 * (siehe harness.ts), jede Partie lässt sich also nachspielen.
 *
 *   npm run simulate                       die Spielfelder 1 bis 3
 *   npm run simulate -- 20                 die Spielfelder 1 bis 20
 *   npm run simulate -- --map 7            nur Spielfeld 7, mit allen Einzelheiten
 *   npm run simulate -- --map 7 --ai 4711  Spielfeld 7 mit dem KI-Startwert 4711 (steht in der Debug-Ansicht)
 */
import { MAX_MINUTES, STEP_MS, newMatch } from "./harness";
import type { Game } from "../src/game/game";

const args = process.argv.slice(2);
const option = (name: string): number | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : undefined;
};

const minutes = (ms: number): string => (ms / 60_000).toFixed(1);

/** Spielt bis zum Sieg oder Zeitablauf und gibt die Partie zurück. */
function play(map: number, ai?: number): Game {
  const game = newMatch(map, ai);
  while (!game.winner && game.world.time < MAX_MINUTES * 60_000) game.update(STEP_MS);
  return game;
}

function summary(game: Game, map: number): string {
  const { world } = game;
  const names = world.players.map((p) => p.brain?.label ?? "?").join(" vs ");
  const result = game.winner ? `Spieler ${game.winner.index + 1} gewinnt` : "kein Sieger";
  return `Spielfeld ${map}: ${names}: ${result} nach ${minutes(world.time)} min, Arbeiter ${world.workers.length}`;
}

const single = option("map");
if (single !== undefined) {
  const game = play(single, option("ai"));
  console.log(summary(game, single));
  for (const unit of game.world.units) {
    const who = unit === unit.boss ? `Spieler ${unit.boss.index + 1}` : `  Arbeiter von ${unit.boss.index + 1}`;
    console.log(`${who}: Last ${unit.item ?? "-"}, ohne Fortschritt seit ${minutes(game.progress.idleFor(unit))} min, Absicht: ${unit.brain?.intent ?? "-"}`);
  }
} else {
  const maps = Number(args[0]) || 3;
  for (let map = 1; map <= maps; map++) console.log(summary(play(map), map));
}
