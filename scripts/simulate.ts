/**
 * Spielt Computer gegen Computer ohne Browser durch und prüft, dass nichts abstürzt.
 * Aufruf: npm run simulate [Anzahl Spielfelder]   (Standard: 3)
 */
import { NullSound } from "../src/audio/sound";
import { Game } from "../src/game/game";

const MAX_MINUTES = 30;
const STEP_MS = 20;
const maps = Number(process.argv[2]) || 3;

for (let seed = 1; seed <= maps; seed++) {
  const game = new Game({ seed, computerControlled: [true, true], cheat1998: false }, new NullSound());
  let minutes = 0;
  while (!game.winner && game.world.time < MAX_MINUTES * 60_000) {
    game.update(STEP_MS);
    minutes = game.world.time / 60_000;
  }
  const names = game.world.players.map((p) => p.brain?.label ?? "?").join(" vs ");
  const result = game.winner ? `Spieler ${game.winner.index + 1} gewinnt` : "kein Sieger";
  console.log(`Spielfeld ${seed}: ${names}: ${result} nach ${minutes.toFixed(1)} min, Arbeiter ${game.world.workers.length}`);
}
