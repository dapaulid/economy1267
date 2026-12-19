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
 *   npm run simulate -- --claudy 100       Turnier: Claudy auf den Spielfeldern 1 bis 100, je einmal als Spieler 1 und 2
 *                                          (`--details`: jede Partie, die Claudy nicht gewinnt, mit Weltwunder und Absichten)
 *   npm run simulate -- --map 7 --claudy-as 1   Spielfeld 7 mit Claudy als Spieler 1 (oder 2), mit Token am Ende
 *   npm run simulate -- --state "v=1&type=demo&map=19&ai=152459&step=9254&chk=..."
 *                                          bis zur Stelle des Tokens (aus der Debug-Ansicht), prüft die Prüfsumme
 *   npm run simulate -- --replay datei.json   Aufzeichnung einer Partie mit Menschen nachspielen ("Aufzeichnung speichern"
 *                                          in der Debug-Ansicht), prüft die Prüfsummen und zeigt den Stand am Ende
 */
import { readFileSync } from "node:fs";
import { NullSound } from "../src/audio/sound";
import { Replay, parseRecording } from "../src/ui/recording";
import { MAX_MINUTES, STEP_MS, defaultAiSeed, newMatch } from "./harness";
import type { Game } from "../src/game/game";
import { Tiles } from "../src/game/tiles";
import { DIAMONDS } from "../src/game/world-generator";
import { stateHash } from "../src/game/state-hash";
import { formatToken, parseToken } from "../src/game/state-token";
import { isMainThread, runParallel, serve } from "./parallel";
import { GAME_VERSION, versionHint } from "../src/version";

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

/** Spielt bis zum Sieg oder Zeitablauf und gibt die Partie zurück. `claudy`: dieser Spieler (0 oder 1) ist Claudy. */
/** Wann (Spielminute) jeder Spieler sein Weltwunder fertig hatte, null ohne. Gemerkt von `play`, für die Statistik. */
const wonderTimes = new WeakMap<Game, (number | null)[]>();

function play(map: number, ai?: number, claudy: 0 | 1 | null = null): Game {
  const game = newMatch(map, ai, false, claudy);
  const built: (number | null)[] = [null, null];
  while (!game.winner && game.world.time < MAX_MINUTES * 60_000) {
    game.update(STEP_MS);
    for (const wonder of game.world.wonders) built[wonder.owner.index] ??= game.world.time / 60_000;
  }
  wonderTimes.set(game, built);
  return game;
}

function summary(game: Game, map: number): string {
  const { world } = game;
  const names = world.players.map((p) => p.brain?.label ?? "Mensch").join(" vs ");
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
  /** Je Spieler: Spielminute, in der sein Weltwunder fertig war (null: nie), und Arbeiter am Ende. */
  wonderAt: (number | null)[];
  workersOf: number[];
  /** Was aus den Diamanten wurde (Wonder & Diamonds Update): gefunden, im Weltwunder, im Weltwunder des Siegers, als Tor. */
  diamonds: { found: number; inWonder: number; winner: number; gates: number };
  /** Stand der Weltwunder und was die Spieler tun (für `--details`). */
  note: string;
}

/** Eine Zeile zum Stand einer Partie: Weltwunder (Gold, Tore) und die Absicht der Spieler. */
function note(game: Game): string {
  const { world } = game;
  const wonders = world.wonders.map((w) => `Wunder ${w.owner.index + 1}: ${w.intact ? "heil" : "Tor kaputt"}, ${w.value} Gold${w.diamond ? " mit Diamant" : ""}`);
  const intents = world.players.map((p) => `${p.index + 1}: ${p.brain?.intent ?? "-"}`);
  return `${wonders.join("; ") || "kein Weltwunder"} | ${intents.join(" | ")}`;
}

/** Was aus den Diamanten der Partie wurde. */
function diamondsOf(game: Game): Result["diamonds"] {
  const { world } = game;
  const inWonder = world.wonders.filter((w) => w.diamond);
  const gates = world.wonders.flatMap((w) => w.gates).filter((g) => Tiles.isDiamondGate(world.screen.get(g.row, g.col)!)).length;
  return {
    found: DIAMONDS - world.diamonds.size,
    inWonder: inWonder.length,
    winner: inWonder.filter((w) => w.owner === game.winner).length,
    gates,
  };
}

/** Eine Turnierpartie: Claudy gegen den Charakter, den der Zufall auf diesem Spielfeld der anderen Seite gibt. */
interface Duel {
  map: number;
  /** Claudys Seite (0 oder 1). */
  side: 0 | 1;
  opponent: string;
  /** "win", "loss" oder "draw" (kein Sieger nach 30 min), aus Claudys Sicht. */
  outcome: "win" | "loss" | "draw";
  minutes: number;
  note: string;
}

const jobs = {
  /** `arg` = Spielfeld * 2 + Claudys Seite */
  duel: (arg: number): Duel => {
    const map = Math.floor(arg / 2);
    const side = (arg % 2) as 0 | 1;
    const game = play(map, undefined, side);
    const opponent = (game.world.players[1 - side].brain?.label ?? "?").replace("COMPUTER: ", "");
    const outcome = !game.winner ? "draw" : game.winner.index === side ? "win" : "loss";
    return { map, side, opponent, outcome, minutes: game.world.time / 60_000, note: note(game) };
  },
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
      wonderAt: wonderTimes.get(game) ?? [null, null],
      workersOf: game.world.players.map((p) => game.world.workers.filter((w) => w.boss === p).length),
      diamonds: diamondsOf(game),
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
  const tournament = option("claudy");
  const state = text("state");
  const single = option("map");
  const replayFile = text("replay");
  if (replayFile !== undefined) {
    const parsed = parseRecording(readFileSync(replayFile, "utf8"));
    if (!parsed.ok) {
      console.error(`${replayFile}: ${parsed.error}`);
      process.exit(1);
    }
    const replay = new Replay(parsed.recording, new NullSound());
    replay.runToEnd();
    const { game, recording } = replay;
    const humans = recording.humans.map((human, i) => (human ? `Spieler ${i + 1} = Mensch` : "")).filter(Boolean).join(", ");
    console.log(`${summary(game, recording.map)} (${humans}, ${recording.keys.length} Tasten)`);
    details(game);
    if (replay.mismatch) {
      console.log(`⚠ Weicht ab ab Minute ${replay.mismatch.minute} (erwartet ${replay.mismatch.expected}, ist ${replay.mismatch.actual}): Das Spiel wurde seit der Aufzeichnung verändert.${versionHint(recording.game)}`);
      process.exitCode = 1;
    } else if (!replay.endMatches) {
      console.log(`⚠ Prüfsumme am Ende weicht ab (erwartet ${recording.end.chk} bei Schritt ${recording.end.step}, ist ${stateHash(game)} bei Schritt ${game.ticks}).${versionHint(recording.game)}`);
      process.exitCode = 1;
    } else {
      console.log(`✓ Identisch nachgespielt (${recording.checks.length} Minuten-Prüfsummen und das Ende stimmen).`);
    }
  } else if (state !== undefined) {
    const parsed = parseToken(state);
    if (!parsed.ok) {
      console.error(parsed.error);
      process.exit(1);
    }
    const { token } = parsed;
    const game = newMatch(token.map, token.ai, token.cheat ?? false, token.claudy ? ((token.claudy - 1) as 0 | 1) : null);
    while (game.ticks < token.step && !game.winner) game.update(STEP_MS);
    console.log(`${summary(game, token.map)} (Schritt ${game.ticks}, ${minutes(game.world.time)} min)`);
    details(game);
    const actual = stateHash(game);
    if (!token.chk) console.log(`Prüfsumme: ${actual} (das Token enthält keine)`);
    else if (token.chk === actual && game.ticks === token.step) console.log(`✓ Prüfsumme stimmt (${actual}): identische Partie.`);
    else {
      console.log(`⚠ Prüfsumme weicht ab: erwartet ${token.chk}, ist ${actual} bei Schritt ${game.ticks}.${versionHint(token.game)}`);
      process.exitCode = 1;
    }
  } else if (tournament !== undefined) {
    const args = range(tournament).flatMap((map) => [map * 2, map * 2 + 1]);
    duelReport(await runParallel<Duel>("duel", args));
  } else if (stats !== undefined) {
    report(await runParallel<Result>("result", range(stats)), false);
  } else if (single !== undefined) {
    const ai = option("ai") ?? defaultAiSeed(single);
    const claudyAs = option("claudy-as");
    const claudy = claudyAs === 1 || claudyAs === 2 ? ((claudyAs - 1) as 0 | 1) : null;
    const game = play(single, ai, claudy);
    console.log(summary(game, single));
    details(game);
    // Zum Anschauen im Browser oder mit --state: dieselbe Stelle als Token (Ende der Partie)
    const claudyPart = claudy === null ? {} : { claudy: (claudy + 1) as 1 | 2 };
    console.log(`Token: ${formatToken({ game: GAME_VERSION, map: single, ai, step: game.ticks, chk: stateHash(game), ...claudyPart })}`);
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
  const sum = (key: keyof Result["diamonds"]): number => results.reduce((n, r) => n + r.diamonds[key], 0);
  console.log(`  Diamanten:          gefunden ${sum("found")} von ${DIAMONDS * results.length}, im Weltwunder ${sum("inWonder")} (beim Sieger ${sum("winner")}), als Diamant-Tor ${sum("gates")}`);
  const kinds = [...new Set(results.flatMap((r) => r.names))].sort();
  const kindWidth = Math.max(9, ...kinds.map((k) => k.length));
  console.log(`  ${"Charakter".padEnd(kindWidth)}  Partien  Siege  Weltwunder gebaut (im Mittel nach)  Arbeiter`);
  for (const kind of kinds) {
    const sides = results.flatMap((r) => r.names.map((_, i) => ({ r, i })).filter(({ i }) => r.names[i] === kind));
    const wins = decided.filter((r) => r.names[r.winner!] === kind).length;
    const built = sides.map(({ r, i }) => r.wonderAt[i]).filter((t): t is number => t !== null);
    const builtText = `${String(built.length).padStart(4)} (${built.length ? `${mean(built).toFixed(1)} min` : "-"})`;
    const workers = mean(sides.map(({ r, i }) => r.workersOf[i])).toFixed(1);
    console.log(`  ${kind.padEnd(kindWidth)}  ${String(sides.length).padStart(7)}  ${String(wins).padStart(5)}  ${builtText.padEnd(33)}  ${workers.padStart(8)}`);
  }
}

/** Ergebnis des Turniers: Claudy gegen jeden Charakter, als Spieler 1 und als Spieler 2. */
function duelReport(duels: Duel[]): void {
  const pct = (k: number, n: number) => (n ? `${Math.round((100 * k) / n)} %` : "-");
  const line = (label: string, list: Duel[]) => {
    const win = list.filter((d) => d.outcome === "win").length;
    const loss = list.filter((d) => d.outcome === "loss").length;
    const draw = list.length - win - loss;
    const decided = win + loss;
    console.log(`  ${label.padEnd(16)} ${String(list.length).padStart(7)} ${String(win).padStart(7)} ${String(loss).padStart(9)} ${String(draw).padStart(6)}   ${pct(win, decided).padStart(5)}`);
  };
  if (args.includes("--details")) {
    for (const d of duels.filter((d) => d.outcome !== "win")) {
      console.log(`  Feld ${String(d.map).padStart(3)}, Claudy = Spieler ${d.side + 1} gegen ${d.opponent}: ${d.outcome === "loss" ? "verloren" : "kein Sieger"} nach ${d.minutes.toFixed(1)} min | ${d.note}`);
    }
    console.log("");
  }
  console.log(`Turnier: Claudy auf ${duels.length / 2} Spielfeldern, je als Spieler 1 und 2 (${duels.length} Partien)`);
  console.log(`  ${"Gegner".padEnd(16)} Partien  Siege  Niederl.  offen   Siegquote (ohne offene)`);
  const opponents = [...new Set(duels.map((d) => d.opponent))].sort();
  for (const opponent of opponents) line(opponent, duels.filter((d) => d.opponent === opponent));
  line("als Spieler 1", duels.filter((d) => d.side === 0));
  line("als Spieler 2", duels.filter((d) => d.side === 1));
  line("alle", duels);
  const won = duels.filter((d) => d.outcome === "win").map((d) => d.minutes);
  if (won.length) console.log(`  Claudys Siege dauern im Mittel ${(won.reduce((a, b) => a + b, 0) / won.length).toFixed(1)} min`);
}
