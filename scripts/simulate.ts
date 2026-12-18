/**
 * Spielt Computer gegen Computer durch und zeigt das Ergebnis. Der Zufall ist fest
 * (siehe harness.ts), jede Partie lässt sich also nachspielen.
 *
 *   npm run simulate                       die Spielfelder 1 bis 3 als Tabelle, darunter die Statistik
 *   npm run simulate -- 20                 die Spielfelder 1 bis 20 (Tabelle und Statistik)
 *   npm run simulate -- --map 7            nur Spielfeld 7, mit allen Einzelheiten
 *   npm run simulate -- --map 7 --ai 4711  Spielfeld 7 mit dem KI-Startwert 4711 (steht in der Debug-Ansicht)
 *   npm run simulate -- --stats 100        wie oben, aber die Tabelle zeigt nur die Partien ohne Sieger
 *                                          (`--details`: dazu Weltwunder und Absichten)
 *   npm run simulate -- --state "v=1&type=demo&map=19&ai=152459&step=9254&chk=..."
 *                                          bis zur Stelle des Tokens (aus der Debug-Ansicht), prüft die Prüfsumme
 */
import { MAX_MINUTES, STEP_MS, defaultAiSeed, newMatch } from "./harness";
import type { Game } from "../src/game/game";
import { stateHash } from "../src/game/state-hash";
import { formatToken, parseToken } from "../src/game/state-token";
import { isMainThread, runParallel, serve } from "./parallel";

const args = process.argv.slice(2);
const option = (name: string): number | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : undefined;
};

const text = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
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

/** Zeigt von jeder Figur Last, Stillstand und Absicht. */
function details(game: Game): void {
  for (const unit of game.world.units) {
    const who = unit === unit.boss ? `Spieler ${unit.boss.index + 1}` : `  Arbeiter von ${unit.boss.index + 1}`;
    console.log(`${who}: Last ${unit.item ?? "-"}, ohne Fortschritt seit ${minutes(game.progress.idleFor(unit))} min, Absicht: ${unit.brain?.intent ?? "-"}`);
  }
}

/** Eine Partie, die ohne Sieger endet und in der jemand so lange ohne Fortschritt ist, gilt als festgefahren. */
const STUCK_MINUTES = 3;

interface Result {
  map: number;
  /** Charaktere der Spieler (ohne "COMPUTER: "). */
  names: string[];
  /** Index des Siegers (0 oder 1), null ohne Sieger. */
  winner: number | null;
  minutes: number;
  workers: number;
  idleMinutes: number;
  /** Stand der Weltwunder und was die Spieler tun (für `--details`). */
  note: string;
}

/** Eine Zeile zum Stand einer Partie: Weltwunder (Countdown, Tore) und die Absicht der Spieler. */
function note(game: Game): string {
  const { world } = game;
  const wonders = world.wonders.map((w) => `Wunder ${w.owner.index + 1}: ${w.held ? "heil" : "Tor kaputt"}, noch ${Math.ceil(w.remaining / 1000)} s`);
  const intents = world.players.map((p) => `${p.index + 1}: ${p.brain?.intent ?? "-"}`);
  return `${wonders.join("; ") || "kein Weltwunder"} | ${intents.join(" | ")}`;
}

const jobs = {
  result: (map: number): Result => {
    const game = play(map);
    const idle = Math.max(...game.world.units.map((unit) => game.progress.idleFor(unit)));
    return {
      map,
      names: game.world.players.map((p) => (p.brain?.label ?? "?").replace("COMPUTER: ", "")),
      winner: game.winner ? game.winner.index : null,
      minutes: game.world.time / 60_000,
      workers: game.world.workers.length,
      idleMinutes: idle / 60_000,
      note: note(game),
    };
  },
};
if (!isMainThread) serve(jobs);
else await main();

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i + 1);
}

async function main(): Promise<void> {
  const stats = option("stats");
  const state = text("state");
  const single = option("map");
  if (state !== undefined) {
    const parsed = parseToken(state);
    if (!parsed.ok) {
      console.error(parsed.error);
      process.exit(1);
    }
    const { token } = parsed;
    const game = newMatch(token.map, token.ai, token.cheat ?? false);
    while (game.ticks < token.step && !game.winner) game.update(STEP_MS);
    console.log(`${summary(game, token.map)} (Schritt ${game.ticks}, ${minutes(game.world.time)} min)`);
    details(game);
    const actual = stateHash(game);
    if (!token.chk) console.log(`Prüfsumme: ${actual} (das Token enthält keine)`);
    else if (token.chk === actual && game.ticks === token.step) console.log(`✓ Prüfsumme stimmt (${actual}): identische Partie.`);
    else {
      console.log(`⚠ Prüfsumme weicht ab: erwartet ${token.chk}, ist ${actual} bei Schritt ${game.ticks}.`);
      process.exitCode = 1;
    }
  } else if (stats !== undefined) {
    report(await runParallel<Result>("result", range(stats)), false);
  } else if (single !== undefined) {
    const ai = option("ai") ?? defaultAiSeed(single);
    const game = play(single, ai);
    console.log(summary(game, single));
    details(game);
    // Zum Anschauen im Browser oder mit --state: dieselbe Stelle als Token (Ende der Partie)
    console.log(`Token: ${formatToken({ map: single, ai, step: game.ticks, chk: stateHash(game) })}`);
  } else {
    report(await runParallel<Result>("result", range(Number(args[0]) || 3)), true);
  }
}

/** Tabelle der Spielfelder (alle oder nur die ohne Sieger) und darunter die Statistik. */
function report(results: Result[], all: boolean): void {
  const stuckOf = (r: Result) => r.winner === null && r.idleMinutes > STUCK_MINUTES;
  const rows = all ? results : results.filter((r) => r.winner === null);
  const withNotes = args.includes("--details");

  const header = ["Feld", "Spieler 1", "Spieler 2", "Ergebnis", "Dauer", "Arbeiter", "Hänger"];
  const table = rows.map((r) => [
    String(r.map),
    r.names[0] ?? "?",
    r.names[1] ?? "?",
    r.winner === null ? "kein Sieger" : `Spieler ${r.winner + 1}`,
    `${r.minutes.toFixed(1)} min`,
    String(r.workers),
    stuckOf(r) ? "ja" : "",
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...table.map((row) => row[i]!.length)));
  const right = (i: number) => i === 0 || i === 4 || i === 5;
  const line = (cells: string[]) =>
    cells.map((c, i) => (right(i) ? c.padStart(widths[i]!) : c.padEnd(widths[i]!))).join("  ").trimEnd();
  if (!all) console.log(`Partien ohne Sieger (${rows.length} von ${results.length}):`);
  if (rows.length > 0) {
    console.log(line(header));
    console.log(widths.map((w) => "-".repeat(w)).join("  "));
    rows.forEach((r, i) => {
      console.log(line(table[i]!));
      if (withNotes && r.winner === null) console.log(`      ${r.note}`);
    });
  }

  const n = results.length;
  const decided = results.filter((r) => r.winner !== null);
  const stuck = results.filter(stuckOf);
  const durations = decided.map((r) => r.minutes).sort((a, b) => a - b);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((sum, x) => sum + x, 0) / xs.length : 0);
  const pct = (k: number) => `${k} (${Math.round((100 * k) / n)} %)`;
  console.log("");
  console.log(`Statistik über ${n} Spielfelder`);
  console.log(`  Mit Sieger:         ${pct(decided.length)}`);
  console.log(`  Ohne Sieger:        ${pct(n - decided.length)}, davon festgefahren (über ${STUCK_MINUTES} min ohne Fortschritt): ${stuck.length}${stuck.length ? ` (Felder ${stuck.map((r) => r.map).join(" ")})` : ""}`);
  console.log(`  Siege Spieler 1/2:  ${decided.filter((r) => r.winner === 0).length} / ${decided.filter((r) => r.winner === 1).length}`);
  if (durations.length > 0) {
    const median = durations[Math.floor(durations.length / 2)]!;
    console.log(`  Dauer mit Sieger:   Mittel ${mean(durations).toFixed(1)} min, Median ${median.toFixed(1)}, kürzeste ${durations[0]!.toFixed(1)}, längste ${durations[durations.length - 1]!.toFixed(1)}`);
  }
  console.log(`  Alle Partien:       mittlere Dauer ${mean(results.map((r) => r.minutes)).toFixed(1)} min, Arbeiter im Mittel ${mean(results.map((r) => r.workers)).toFixed(1)}`);
  const kinds = [...new Set(results.flatMap((r) => r.names))].sort();
  const kindWidth = Math.max(9, ...kinds.map((k) => k.length));
  console.log(`  ${"Charakter".padEnd(kindWidth)}  Partien  Siege`);
  for (const kind of kinds) {
    const played = results.reduce((sum, r) => sum + r.names.filter((name) => name === kind).length, 0);
    const wins = decided.filter((r) => r.names[r.winner!] === kind).length;
    console.log(`  ${kind.padEnd(kindWidth)}  ${String(played).padStart(7)}  ${String(wins).padStart(5)}`);
  }
}
