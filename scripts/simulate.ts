/**
 * Spielt Computer gegen Computer durch und zeigt das Ergebnis. Der Zufall ist fest
 * (siehe harness.ts), jede Partie lässt sich also nachspielen.
 * Aufruf: npm run simulate [Anzahl Spielfelder]   (Standard: 3)
 */
import { playMatch } from "./harness";

const maps = Number(process.argv[2]) || 3;

for (let map = 1; map <= maps; map++) {
  const r = playMatch(map);
  const result = r.winner === null ? "kein Sieger" : `Spieler ${r.winner + 1} gewinnt`;
  console.log(`Spielfeld ${map}: ${r.names}: ${result} nach ${(r.endTime / 60_000).toFixed(1)} min, Arbeiter ${r.workers}`);
}
