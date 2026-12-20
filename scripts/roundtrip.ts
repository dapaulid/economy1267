/**
 * Rundlauf-Test für Spielstände: An vielen Stellen der 8 Testpartien wird gespeichert (als JSON-Text, wie
 * in einer Datei), in eine neue Partie geladen, und beide laufen 10 Spielsekunden nebeneinander weiter.
 * Danach müssen die Spielstände Zeichen für Zeichen gleich sein. Fehlt im Spielstand etwas, das das Spiel
 * beeinflusst (vergessenes Feld, KI-Gedächtnis, Zufall), laufen die Partien auseinander, und die Meldung
 * nennt die erste Stelle im Spielstand, die sich unterscheidet.
 *
 * Alle 10 s eine neue Kopie, weil manches nur selten eine Rolle spielt (z.B. ob gerade jemand in einem
 * Gebäude steckt): Mit nur vier Stellen pro Partie fiel ein vergessenes `hideUntil` nicht auf.
 *
 *   pls test      (läuft dort mit, die Partien parallel)
 */
import { NullSound } from "../src/audio/sound";
import { loadGame, saveGame } from "../src/game/game-state";
import { stateHash } from "../src/game/state-hash";
import { newMatch } from "./harness";
import { isMainThread, runParallel, serve } from "./parallel";

const MAPS = [1, 2, 3, 4, 5, 6, 7, 8];
/** Dazu zwei Partien mit Claudy (eigenes Gehirn, eigenes Gedächtnis): Spielfeld 5 als Spieler 1, Spielfeld 2 als Spieler 2. */
const CLAUDY_MATCHES: readonly [map: number, side: 0 | 1][] = [[5, 0], [2, 1]];
/** So lange läuft jede Kopie neben dem Original her. */
const SPAN = 10_000;
/** Bis zu dieser Spielzeit wird geprüft. */
const UNTIL = 10 * 60_000;

interface Result {
  compared: number;
  problem: string | null;
}

/** Erster Pfad, an dem sich zwei JSON-Werte unterscheiden (z.B. "workers.2.row"), oder null. */
function firstDifference(a: unknown, b: unknown, path = ""): string | null {
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return a === b ? null : `${path || "(ganz)"}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`;
  }
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const found = firstDifference((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], path ? `${path}.${key}` : key);
    if (found) return found;
  }
  return null;
}

/** `arg`: Spielfeld, oder für Claudy-Partien 1000 + Nummer in `CLAUDY_MATCHES`. */
function check(arg: number): Result {
  const claudy = arg >= 1000 ? CLAUDY_MATCHES[arg - 1000] : null;
  const map = claudy ? claudy[0] : arg;
  const game = newMatch(map, undefined, false, claudy ? claudy[1] : null);
  let compared = 0;
  while (game.world.time < UNTIL && !game.winner) {
    const at = game.world.time / 1000;
    const text = JSON.stringify(saveGame(game));
    const loaded = loadGame(JSON.parse(text), new NullSound());
    const again = JSON.stringify(saveGame(loaded));
    if (again !== text) {
      return { compared, problem: `Spielfeld ${map} bei ${at} s, gleich nach dem Laden: ${firstDifference(JSON.parse(again), JSON.parse(text))}` };
    }
    for (let step = 0; step < SPAN / 20; step++) {
      game.update(20);
      loaded.update(20);
    }
    compared++;
    const original = saveGame(game);
    const copy = saveGame(loaded);
    if (JSON.stringify(copy) !== JSON.stringify(original) || stateHash(loaded) !== stateHash(game)) {
      return { compared, problem: `Spielfeld ${map}, geladen bei ${at} s, ${SPAN / 1000} s später: ${firstDifference(copy, original)}` };
    }
  }
  return { compared, problem: null };
}

const jobs = { check };
if (!isMainThread) serve(jobs);
else {
  const results = await runParallel<Result>("check", [...MAPS, ...CLAUDY_MATCHES.map((_, i) => 1000 + i)]);
  const problems = results.flatMap((r) => (r.problem ? [r.problem] : []));
  const compared = results.reduce((sum, r) => sum + r.compared, 0);
  for (const problem of problems) console.log(`  ${problem}`);
  if (problems.length > 0) {
    console.log(`Rundlauf-Test FEHLGESCHLAGEN: Spielstand speichern und laden ergibt nicht dieselbe Partie.`);
    process.exitCode = 1;
  } else {
    console.log(`Rundlauf-Test bestanden: ${compared} Stellen gespeichert, geladen und je ${SPAN / 1000} s weitergespielt (${MAPS.length} Spielfelder und ${CLAUDY_MATCHES.length} Partien mit Claudy).`);
  }
}
