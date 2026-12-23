/**
 * Spielt Computer gegen Computer durch und zeigt das Ergebnis. Der Zufall ist fest
 * (siehe harness.ts), jede Partie lässt sich also nachspielen.
 *
 *   pls simulate                       die Spielfelder 1 bis 3 als Tabelle, darunter die Statistik
 *   pls simulate 20                 die Spielfelder 1 bis 20 (Tabelle und Statistik)
 *   pls simulate --map 7            nur Spielfeld 7, mit allen Einzelheiten (auch Weltwunder-Fundamente und
 *                                          Schürfen je Minute: Schläge, Gold, Eisen, Diamant, Wert des Weltwunders)
 *   pls simulate --map 7 --ai 4711  Spielfeld 7 mit dem KI-Startwert 4711 (steht in der Debug-Ansicht)
 *   pls simulate --stats 100        wie oben, aber die Tabelle zeigt nur die Partien ohne Sieger
 *                                          (`--details`: dazu Weltwunder und Absichten)
 *   pls simulate --claudy 100       Turnier: Claudy auf den Spielfeldern 1 bis 100, je einmal als Spieler 1 und 2
 *                                          (`--details`: jede Partie, die Claudy nicht gewinnt, mit Weltwunder und Absichten)
 *                                          (`--sites`: dazu Claudys Weltwunder-Fundamente in diesen Partien)
 *                                          (`--after 300`: erst nach Spielfeld 300 anfangen, für die Gegenprobe
 *                                          einer Verbesserung auf frischen Spielfeldern)
 *   pls simulate --map 7 --claudy-as 1   Spielfeld 7 mit Claudy als Spieler 1 (oder 2), mit Token am Ende
 *   pls simulate --map 7 --timeline [10] dazu die Absichten jedes Spielers als Phasen (kürzere als 10 s weggelassen)
 *   pls simulate --state "v=1&type=demo&map=19&ai=152459&step=9254&chk=..."
 *                                          bis zur Stelle des Tokens (aus der Debug-Ansicht), prüft die Prüfsumme
 *   pls simulate --replay datei.json   Aufzeichnung einer Partie mit Menschen nachspielen ("Aufzeichnung speichern"
 *                                          in der Debug-Ansicht), prüft die Prüfsummen und zeigt den Stand am Ende
 */
import { readFileSync } from "node:fs";
import { NullSound } from "../src/audio/sound";
import { Replay, parseRecording } from "../src/ui/recording";
import { MAX_MINUTES, STEP_MS, defaultAiSeed, newMatch } from "./harness";
import type { Game } from "../src/game/game";
import { Tiles } from "../src/game/tiles";
import type { Unit, Work } from "../src/game/units";
import { Color } from "../src/core/charset";
import type { ConstructionSite } from "../src/game/construction-site";
import { B } from "../src/game/buildings";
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

/** Turnier erst nach diesem Spielfeld anfangen (`--after`). */
const after = option("after") ?? 0;

const text = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const minutes = (ms: number): string => (ms / 60_000).toFixed(1);

/** Spielt bis zum Sieg oder Zeitablauf und gibt die Partie zurück. `claudy`: dieser Spieler (0 oder 1) ist Claudy. */
/** Wann (Spielminute) jeder Spieler sein Weltwunder fertig hatte, null ohne. Gemerkt von `play`, für die Statistik. */
const wonderTimes = new WeakMap<Game, (number | null)[]>();

/** Lebenslauf eines Weltwunder-Fundaments: wann gelegt, wann welche Ware ankam, wie es endete. */
interface SiteLife {
  player: number;
  laid: number;
  /** Zeitpunkt jeder Lieferung (Spielzeit in ms) mit der Ware. */
  deliveries: { at: number; item: string }[];
  /** Ende (Spielzeit in ms) und ob das Weltwunder dabei fertig wurde, sonst zerstört oder abgebrochen. */
  end?: { at: number; built: boolean };
}
const siteLives = new WeakMap<Game, SiteLife[]>();

/** Eine Phase, in der ein Spieler dieselbe Absicht hatte (Zahlen wie "fehlt 2" weggelassen). */
interface Phase {
  player: number;
  start: number;
  intent: string;
}
const phasesOf = new WeakMap<Game, Phase[]>();

/**
 * Ein Schlag auf einen braunen Berg und was er brachte, dem Spieler zugerechnet, dessen Figur schlug (Arbeiter
 * zählen für ihren Chef). Für `--map`: zeigt, wie schnell ein Spieler Gold fördert.
 */
interface Strike {
  player: number;
  at: number;
  item: string;
  /** Womit geschlagen wurde (was die Figur vor dem Schlag trug). */
  pick: string;
  /** Was die Figur vor dem Schlag über die Ader wusste: "Gold", "Eisen" oder "unbekannt". */
  target: string;
}
const strikesOf = new WeakMap<Game, Strike[]>();
/** Wert des Weltwunders (Gold, Diamant zählt 6) jedes Spielers am Ende jeder Spielminute, null ohne. */
const wonderValuesOf = new WeakMap<Game, (number | null)[][]>();
/** Absicht ohne wechselnde Zahlen, damit "Eisen schürfen (fehlt 2)" und "(fehlt 1)" eine Phase bleiben. */
const plainIntent = (intent: string): string => intent.replace(/ \(fehlt \d+\)/g, "");

function play(map: number, ai?: number, claudy: 0 | 1 | null = null): Game {
  const game = newMatch(map, ai, false, claudy);
  const built: (number | null)[] = [null, null];
  const lives: SiteLife[] = [];
  const open: (SiteLife | null)[] = [null, null];
  const seen: (ConstructionSite | null)[] = [null, null];
  const phases: Phase[] = [];
  const current: (Phase | null)[] = [null, null];
  const strikes: Strike[] = [];
  const values: (number | null)[][] = [];
  const valueNow = () => game.world.players.map((p) => game.world.wonderOf(p)?.value ?? null);
  // Vor jedem Schritt: was jede Figur trägt (die Holz-Picke ist mit dem Schlag weg, `Actions.act`), und was
  // man beim Beginn eines Schlags über die Ader wusste
  const heldBefore = new Map<Unit, string | null>();
  const started = new Map<Work, { pick: string; target: string }>();
  while (!game.winner && game.world.time < MAX_MINUTES * 60_000) {
    // Laufende Schläge auf Berge merken: Endet die Arbeit, liegt das Ergebnis auf dem Bergfeld (`Actions.mine`)
    const mining = new Map<Unit, { work: Work; item: string | null }>();
    for (const unit of game.world.units) {
      const work = unit.work;
      if (work?.outcome.kind !== "mine") continue;
      mining.set(unit, { work, item: unit.item });
      if (!started.has(work)) {
        // Der Schlag begann im letzten Schritt: `heldBefore` ist von davor
        started.set(work, { pick: heldBefore.get(unit) ?? "?", target: game.world.knownMetalAt(work.row, work.col) ?? "unbekannt" });
      }
    }
    for (const unit of game.world.units) heldBefore.set(unit, unit.item);
    const minute = Math.floor(game.world.time / 60_000);
    game.update(STEP_MS);
    for (const [unit, { work, item }] of mining) {
      if (unit.work === work) continue;
      const cell = game.world.screen.get(work.row, work.col);
      const lying = cell && Tiles.itemAt(cell);
      // Schon aufgehoben (im selben Schritt): dann hält die Figur es in der Hand
      const result = lying ?? (unit.item !== item ? unit.item : null);
      if (cell && Tiles.isRock(cell, Color.BROWN)) continue; // abgebrochen, der Berg steht noch
      const start = started.get(work) ?? { pick: "?", target: "?" };
      started.delete(work);
      strikes.push({ player: unit.boss.index, at: game.world.time, item: result ?? "?", ...start });
    }
    if (Math.floor(game.world.time / 60_000) > minute) values.push(valueNow());
    // Absichten der Spieler als Phasen (für `--timeline`)
    for (const player of game.world.players) {
      const intent = plainIntent(player.brain?.intent ?? "-");
      const i = player.index as 0 | 1;
      if (current[i]?.intent !== intent) phases.push((current[i] = { player: i, start: game.world.time, intent }));
    }
    for (const wonder of game.world.wonders) built[wonder.owner.index] ??= game.world.time / 60_000;
    // Weltwunder-Fundamente beobachten (für `--map`)
    for (const player of game.world.players) {
      const site = player.site?.building === B.WONDER ? player.site : null;
      const i = player.index as 0 | 1;
      if (seen[i] !== site) {
        const life = open[i];
        if (life) life.end = { at: game.world.time, built: game.world.wonders.some((w) => w.owner === player) };
        open[i] = null;
        seen[i] = site;
        if (site) lives.push((open[i] = { player: i, laid: game.world.time, deliveries: [] }));
      }
      const life = open[i];
      if (site && life) for (let n = life.deliveries.length; n < site.delivered.length; n++) life.deliveries.push({ at: game.world.time, item: site.delivered[n]! });
    }
  }
  wonderTimes.set(game, built);
  siteLives.set(game, lives);
  phasesOf.set(game, phases);
  if (game.world.time % 60_000 !== 0) values.push(valueNow()); // angefangene letzte Minute
  strikesOf.set(game, strikes);
  wonderValuesOf.set(game, values);
  return game;
}

/**
 * Schürfen je Spielminute und Spieler (mit seinen Arbeitern): Schläge auf braune Berge, was sie brachten, und der
 * Wert des Weltwunders am Ende der Minute. Zeigt, wer wann wie schnell Gold fördert.
 */
function goldReport(game: Game): void {
  const strikes = strikesOf.get(game) ?? [];
  const values = wonderValuesOf.get(game) ?? [];
  const players = game.world.players;
  const count = (player: number, minute: number | null, item?: string) =>
    strikes.filter((s) => s.player === player && (minute === null || Math.floor(s.at / 60_000) === minute) && (!item || s.item === item)).length;
  const cells = (player: number, minute: number | null): string[] => {
    const value = minute === null ? values.at(-1)?.[player] : values[minute]?.[player];
    const zero = (n: number) => (n ? String(n) : ".");
    return [zero(count(player, minute)), zero(count(player, minute, "Gold")), zero(count(player, minute, "Eisen")),
      zero(count(player, minute, "Diamant")), value === null || value === undefined ? "-" : String(value)];
  };
  const columns = ["Schläge", "Gold", "Eisen", "Dia.", "Wunder"];
  const widths = columns.map((c) => Math.max(c.length, 2));
  const group = (row: string[]) => row.map((cell, c) => cell.padStart(widths[c]!)).join("  ");
  const groupWidth = group(columns).length;
  const names = players.map((p) => `Sp. ${p.index + 1} ${(p.brain?.label ?? "Mensch").replace("COMPUTER: ", "")}`.padEnd(groupWidth).slice(0, groupWidth));
  const header = () => {
    console.log(`  ${"".padStart(3)}  │ ${names.join(" │ ")}`);
    console.log(`  ${"min".padStart(3)}  │ ${players.map(() => group(columns)).join(" │ ")}`);
    console.log(`  ${"─".repeat(5)}┼${players.map(() => "─".repeat(groupWidth + 2)).join("┼")}`);
  };
  console.log("Schürfen je Minute (Schläge auf braune Berge, Spieler mit Arbeitern; Wunder = Gold, Diamant zählt 6):");
  values.forEach((_v, minute) => {
    if (minute % 10 === 0) header();
    console.log(`  ${String(minute + 1).padStart(3)}  │ ${players.map((p) => group(cells(p.index, minute))).join(" │ ")}`);
  });
  console.log(`  ${"─".repeat(5)}┼${players.map(() => "─".repeat(groupWidth + 2)).join("┼")}`);
  console.log(`  ${"alle".padStart(3)} │ ${players.map((p) => group(cells(p.index, null))).join(" │ ")}`);

  // Dieselben Schläge nach Picke und dem, was man vorher über die Ader wusste: zeigt, wo Schläge verloren gehen
  const kinds = new Map<string, Strike[]>();
  for (const s of strikes) {
    const key = `${s.player}|${s.pick}|${s.target}`;
    kinds.set(key, [...(kinds.get(key) ?? []), s]);
  }
  const rows = [...kinds].sort(([a], [b]) => a.localeCompare(b)).map(([key, list]) => {
    const [player, pick, target] = key.split("|");
    const n = (item: string) => String(list.filter((s) => s.item === item).length);
    const who = (players[Number(player)]?.brain?.label ?? "Mensch").replace("COMPUTER: ", "");
    return [`${Number(player) + 1} ${who}`, pick!, target!, String(list.length), n("Gold"), n("Eisen"), n("Stein"), n("Diamant")];
  });
  const head = ["Spieler", "Picke", "Ader vorher", "Schläge", "Gold", "Eisen", "Stein", "Dia."];
  const w = head.map((h, c) => Math.max(h.length, ...rows.map((r) => r[c]!.length)));
  const line = (r: string[]) => "  " + r.map((cell, c) => (c < 3 ? cell.padEnd(w[c]!) : cell.padStart(w[c]!))).join("  ");
  console.log("Schläge nach Picke und Ader:");
  console.log(line(head));
  for (const r of rows) console.log(line(r));
}

/** Zeigt für jedes Weltwunder-Fundament, wie viele Waren in welcher Zeit ankamen und wie es endete. */
function siteReport(game: Game): void {
  const lives = siteLives.get(game) ?? [];
  if (lives.length === 0) return;
  const rows = lives.map((life, i) => {
    const who = game.world.players[life.player]?.brain?.label?.replace("COMPUTER: ", "") ?? "Mensch";
    const end = life.end ? `${minutes(life.end.at)}  ${life.end.built ? "fertig" : "zerstört"}` : "-  offen";
    const count = (item: string) => life.deliveries.filter((d) => d.item === item).length;
    const last = life.deliveries.at(-1);
    const seconds = last ? (last.at - life.laid) / 1000 : 0;
    // Zeit seit dem Ende des vorigen Fundaments desselben Spielers (zeigt, wie schnell er danach wieder legt)
    const before = lives.slice(0, i).reverse().find((l) => l.player === life.player)?.end;
    const gap = before ? ((life.laid - before.at) / 1000).toFixed(0) : "-";
    return [who, String(life.player + 1), minutes(life.laid), gap, `${count("Holz")}/${count("Stein")}/${count("Eisen")}`, last ? `${seconds.toFixed(0)}` : "-", last ? (seconds / life.deliveries.length).toFixed(1) : "-", end];
  });
  const header = ["Wer", "Sp.", "gelegt min", "nach Ende s", "Holz/Stein/Eisen", "s bis letzte", "s je Ware", "Ende min"];
  const widths = header.map((h, c) => Math.max(h.length, ...rows.map((r) => r[c]!.length)));
  console.log("Weltwunder-Fundamente:");
  for (const row of [header, ...rows]) console.log("  " + row.map((cell, c) => cell.padEnd(widths[c]!)).join("  ").trimEnd());
}

/**
 * Die Absichten jedes Spielers über die ganze Partie: Phasen ab `minSeconds` Dauer, kürzere weggelassen (gleiche
 * Absichten davor und danach werden dann eine Phase). Zeigt, womit ein Spieler seine Zeit verbringt.
 */
function timelineReport(game: Game, minSeconds: number): void {
  const all = phasesOf.get(game) ?? [];
  for (const player of game.world.players) {
    const own = all.filter((p) => p.player === player.index);
    const ends = own.map((_p, k) => own[k + 1]?.start ?? game.world.time);
    const shown: { start: number; end: number; intent: string }[] = [];
    own.forEach((p, k) => {
      if ((ends[k]! - p.start) / 1000 < minSeconds) return;
      const last = shown.at(-1);
      if (last?.intent === p.intent) last.end = ends[k]!;
      else shown.push({ start: p.start, end: ends[k]!, intent: p.intent });
    });
    const who = player.brain?.label?.replace("COMPUTER: ", "") ?? "Mensch";
    console.log(`Absichten Spieler ${player.index + 1} (${who}), Phasen ab ${minSeconds} s:`);
    console.log("    min  Dauer s  Absicht");
    for (const p of shown) console.log(`  ${minutes(p.start).padStart(5)}  ${((p.end - p.start) / 1000).toFixed(0).padStart(7)}  ${p.intent}`);
  }
}

/**
 * Claudys Weltwunder-Fundamente in Kurzform: "gelegt min:gelieferte Waren/22" oder "gelegt min:fertig" (die letzte
 * Lieferung macht das Fundament im selben Schritt zum Gebäude, `play` sieht sie nicht mehr).
 */
function sitesShort(game: Game, side: number): string {
  const lives = (siteLives.get(game) ?? []).filter((l) => l.player === side);
  return lives.map((l) => (l.end?.built ? `${minutes(l.laid)}:fertig` : `${minutes(l.laid)}:${l.deliveries.length}/22`)).join("  ") || "keins";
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
  /** Claudys Weltwunder-Fundamente (`sitesShort`), für `--sites`. */
  sites: string;
  /** Waren auf Claudys erstem Fundament, bevor es endete (null: keins gelegt). */
  firstSite: number | null;
}

const jobs = {
  /** `arg` = Spielfeld * 2 + Claudys Seite */
  duel: (arg: number): Duel => {
    const map = Math.floor(arg / 2);
    const side = (arg % 2) as 0 | 1;
    const game = play(map, undefined, side);
    const opponent = (game.world.players[1 - side].brain?.label ?? "?").replace("COMPUTER: ", "");
    const outcome = !game.winner ? "draw" : game.winner.index === side ? "win" : "loss";
    const first = (siteLives.get(game) ?? []).find((l) => l.player === side);
    return { map, side, opponent, outcome, minutes: game.world.time / 60_000, note: note(game), sites: sitesShort(game, side), firstSite: first ? first.deliveries.length : null };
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
    const args = range(tournament).map((n) => n + after).flatMap((map) => [map * 2, map * 2 + 1]);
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
    siteReport(game);
    goldReport(game);
    if (args.includes("--timeline")) timelineReport(game, option("timeline") || 10);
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
  if (args.includes("--sites")) {
    // Claudys Weltwunder-Fundamente in jeder Partie, die er nicht gewinnt: Wann gelegt, wie weit gefüllt
    console.log("Claudys Weltwunder-Fundamente in den Partien ohne Sieg (gelegt min:gelieferte Waren/22):");
    const lost = duels.filter((d) => d.outcome !== "win");
    for (const d of lost) {
      const result = d.outcome === "loss" ? "verloren   " : "kein Sieger";
      console.log(`  Feld ${String(d.map).padStart(3)}  Sp ${d.side + 1}  ${d.opponent.padEnd(10)}  ${result}  ${d.sites}`);
    }
    for (const opponent of [...new Set(lost.map((d) => d.opponent))].sort()) {
      const firsts = lost.filter((d) => d.opponent === opponent && d.firstSite !== null).map((d) => d.firstSite!);
      if (firsts.length) console.log(`  gegen ${opponent}: erstes Fundament im Mittel ${(firsts.reduce((a, b) => a + b, 0) / firsts.length).toFixed(1)} von 22 Waren (${firsts.length} Partien)`);
    }
    console.log("");
  }
  console.log(`Turnier: Claudy auf ${duels.length / 2} Spielfeldern${after ? ` nach Spielfeld ${after}` : ""}, je als Spieler 1 und 2 (${duels.length} Partien)`);
  console.log(`  ${"Gegner".padEnd(16)} Partien  Siege  Niederl.  offen   Siegquote (ohne offene)`);
  const opponents = [...new Set(duels.map((d) => d.opponent))].sort();
  for (const opponent of opponents) line(opponent, duels.filter((d) => d.opponent === opponent));
  line("als Spieler 1", duels.filter((d) => d.side === 0));
  line("als Spieler 2", duels.filter((d) => d.side === 1));
  line("alle", duels);
  const won = duels.filter((d) => d.outcome === "win").map((d) => d.minutes);
  if (won.length) console.log(`  Claudys Siege dauern im Mittel ${(won.reduce((a, b) => a + b, 0) / won.length).toFixed(1)} min`);
}
