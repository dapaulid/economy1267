/**
 * Regressionstest: Spielt feste Partien (Computer gegen Computer, fester Zufall) und
 * vergleicht Ergebnis und Bildschirm-Prüfsummen mit dem gespeicherten Stand in
 * test/golden.json. Jede Abweichung heisst: Das Spielverhalten hat sich geändert.
 *
 *   npm test                  vergleichen (Fehlercode 1 bei Abweichung)
 *   npm test -- --update      aktuellen Stand als neuen Sollstand speichern
 *
 * Bei einem reinen Refactoring darf sich nichts ändern. Ändert man Spielregeln oder KI
 * bewusst, prüft man das Ergebnis (npm run simulate) und speichert es mit --update.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { playMatch, type MatchResult } from "./harness";
import { isMainThread, runParallel, serve } from "./parallel";

const GOLDEN = "test/golden.json";
const MAPS = [1, 2, 3, 4, 5, 6, 7, 8];

type Golden = Record<string, MatchResult>;

const jobs = { match: (map: number) => playMatch(map) };
if (!isMainThread) serve(jobs);
else await main();

async function main(): Promise<void> {
  const results = await runParallel<MatchResult>("match", MAPS);
  const current: Golden = {};
  MAPS.forEach((map, i) => (current[map] = results[i]));

  if (process.argv.includes("--update")) {
    mkdirSync(dirname(GOLDEN), { recursive: true });
    writeFileSync(GOLDEN, JSON.stringify(current, null, 1) + "\n");
    console.log(`${GOLDEN} gespeichert (${MAPS.length} Spielfelder).`);
  } else {
    let expected: Golden;
    try {
      expected = JSON.parse(readFileSync(GOLDEN, "utf8"));
    } catch {
      console.error(`${GOLDEN} fehlt. Zuerst: npm test -- --update`);
      process.exit(1);
    }
    let failures = 0;
    for (const map of MAPS) {
      const want = expected[map];
      const got = current[map];
      const same = want && JSON.stringify(want) === JSON.stringify(got);
      if (same) continue;
      failures++;
      const first = want ? got.checkpoints.findIndex((c, i) => c !== want.checkpoints[i]) : 0;
      const minute = first < 0 ? "?" : String(first + 1);
      console.error(`Spielfeld ${map}: Abweichung, erstmals in Spielminute ${minute}.`);
      if (want) {
        console.error(`  Soll: Sieger ${want.winner}, Zeit ${want.endTime}, Arbeiter ${want.workers}`);
        console.error(`  Ist:  Sieger ${got.winner}, Zeit ${got.endTime}, Arbeiter ${got.workers}`);
      }
    }
    if (failures) {
      console.error(`${failures} von ${MAPS.length} Spielfeldern weichen ab. Gewollt? Dann: npm test -- --update`);
      process.exit(1);
    }
    console.log(`Regressionstest bestanden (${MAPS.length} Spielfelder).`);
  }
}
