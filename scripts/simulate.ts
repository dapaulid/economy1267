/**
 * Spielt Computer gegen Computer durch und zeigt das Ergebnis. Der Zufall ist fest
 * (siehe harness.ts), jede Partie lässt sich also nachspielen.
 *
 *   npm run simulate                       die Spielfelder 1 bis 3
 *   npm run simulate -- 20                 die Spielfelder 1 bis 20
 *   npm run simulate -- --map 7            nur Spielfeld 7, mit allen Einzelheiten
 *   npm run simulate -- --map 7 --ai 4711  Spielfeld 7 mit dem KI-Startwert 4711 (steht in der Debug-Ansicht)
 *   npm run simulate -- --stats 60        die Spielfelder 1 bis 60 mit Statistik (wie viele ohne Sieger, wie viele festgefahren)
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

interface Stats {
  map: number;
  won: boolean;
  minutes: number;
  idleMinutes: number;
  /** Bei Partien ohne Sieger: Stand der Weltwunder und was die Spieler tun (für `--details`). */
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
  summary: (map: number) => summary(play(map), map),
  stats: (map: number): Stats => {
    const game = play(map);
    const idle = Math.max(...game.world.units.map((unit) => game.progress.idleFor(unit)));
    return { map, won: !!game.winner, minutes: game.world.time / 60_000, idleMinutes: idle / 60_000, note: note(game) };
  },
};
if (!isMainThread) serve(jobs);
else await main();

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
    const results = await runParallel<Stats>("stats", Array.from({ length: stats }, (_, i) => i + 1));
    const noWinner = results.filter((r) => !r.won);
    const stuck = noWinner.filter((r) => r.idleMinutes > STUCK_MINUTES);
    const mean = results.reduce((sum, r) => sum + r.minutes, 0) / results.length;
    console.log(`Spielfelder ${stats}: ohne Sieger ${noWinner.length}, davon festgefahren (über ${STUCK_MINUTES} min ohne Fortschritt) ${stuck.length}, mittlere Dauer ${mean.toFixed(1)} min`);
    console.log(`festgefahren: ${stuck.map((r) => r.map).join(" ") || "-"}`);
    if (args.includes("--details")) for (const r of noWinner) console.log(`  ${String(r.map).padStart(3)}: ${r.note}`);
  } else if (single !== undefined) {
    const ai = option("ai") ?? defaultAiSeed(single);
    const game = play(single, ai);
    console.log(summary(game, single));
    details(game);
    // Zum Anschauen im Browser oder mit --state: dieselbe Stelle als Token (Ende der Partie)
    console.log(`Token: ${formatToken({ map: single, ai, step: game.ticks, chk: stateHash(game) })}`);
  } else {
    const maps = Number(args[0]) || 3;
    const lines = await runParallel<string>("summary", Array.from({ length: maps }, (_, i) => i + 1));
    lines.forEach((line) => console.log(line));
  }
}
