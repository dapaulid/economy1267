/**
 * Misst, wie schnell die Simulation rechnet: pro Spielfeld die Zeit je Spielschritt, nacheinander
 * auf einem Kern (parallel würden sich die Kerne gegenseitig bremsen und die Zahlen verfälschen).
 *
 *   npm run bench                  Spielfelder 19 (lang, ohne Sieger), 1, 2, 3
 *   npm run bench -- 5 8 19        eigene Spielfelder
 *
 * Wer etwas beschleunigen will, misst vorher und nachher und prüft mit `npm test`, dass sich am
 * Ergebnis nichts geändert hat. Für ein Profil: node --cpu-prof scripts/run-ts.mjs scripts/bench.ts 19
 */
import { MAX_MINUTES, STEP_MS, newMatch } from "./harness";

const maps = process.argv.slice(2).map(Number).filter(Boolean);
if (maps.length === 0) maps.push(19, 1, 2, 3);

let totalMs = 0;
let totalSteps = 0;
for (const map of maps) {
  const start = performance.now();
  const game = newMatch(map);
  while (!game.winner && game.world.time < MAX_MINUTES * 60_000) game.update(STEP_MS);
  const ms = performance.now() - start;
  totalMs += ms;
  totalSteps += game.ticks;
  const result = game.winner ? `Sieger nach ${(game.world.time / 60_000).toFixed(1)} min` : "kein Sieger";
  console.log(`Spielfeld ${String(map).padStart(2)}: ${game.ticks} Schritte in ${(ms / 1000).toFixed(1)} s = ${((ms / game.ticks) * 1000).toFixed(0)} µs pro Schritt (${result})`);
}
console.log(`Zusammen: ${totalSteps} Schritte in ${(totalMs / 1000).toFixed(1)} s = ${((totalMs / totalSteps) * 1000).toFixed(0)} µs pro Schritt`);
