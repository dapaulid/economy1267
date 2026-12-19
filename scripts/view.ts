/**
 * Zeigt eine Stelle einer Computer-gegen-Computer-Partie in der Konsole, damit Dani und Claude
 * dasselbe Bild vor sich haben.
 *
 *   npm run view -- --state "v=1&type=demo&map=49&ai=390029&step=12092&chk=a6d6b391"
 *   npm run view -- --map 49 [--ai 390029] [--step 12092]    (ohne --step: bis zum Ende der Partie)
 *   npm run view -- --replay datei.json [--step 12092]       Aufzeichnung einer Partie mit Menschen (Debug-Ansicht,
 *                                                            "Aufzeichnung speichern"; ohne --step: bis zum Ende)
 *
 * Optionen:
 *   --view game|text|both   game: wie im Spiel (CP437-Zeichen, VGA-Farben), text: eindeutige Zeichen
 *                           ohne Farben (für Menschen ohne Farbe und für Claude). Standard: text.
 *   --area zeile,spalte,zeile,spalte   nur einen Ausschnitt zeigen (Zeilen 1 bis 20, Spalten 1 bis 80)
 *   --png datei.png         zusätzlich ein Bild des ganzen Bildschirms wie im Browser (VGA-Schrift, mit
 *                           Statuszeilen), z.B. für docs/img/ oder den Chat
 *
 * In der Textansicht steht fast jedes Zeichen für genau eine Sache (Legende am Ende). Die Farbe
 * trägt im Spiel Bedeutung (grauer Fels, brauner Berg und blauer Teich sind dasselbe Zeichen),
 * deshalb bekommen sie hier verschiedene Zeichen derselben Form.
 */
import { COLS, FIELD } from "../src/config";
import { Color, Glyph } from "../src/core/charset";
import type { Cell } from "../src/core/screen";
import { readFileSync, writeFileSync } from "node:fs";
import { NullSound } from "../src/audio/sound";
import type { Game } from "../src/game/game";
import { stateHash } from "../src/game/state-hash";
import { formatToken, parseToken } from "../src/game/state-token";
import { Tiles, type ItemName } from "../src/game/tiles";
import type { Unit } from "../src/game/units";
import { Hud } from "../src/ui/hud";
import { Replay, parseRecording } from "../src/ui/recording";
import { cp437ToUnicode } from "../src/util/cp437";
import { MAX_MINUTES, STEP_MS, defaultAiSeed, newMatch } from "./harness";
import { VGA, screenToPng } from "./png";

const args = process.argv.slice(2);
const text = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const number = (name: string): number | undefined => {
  const value = text(name);
  return value === undefined ? undefined : Number(value);
};

// ---- Die Partie ------------------------------------------------------------------------------

let map: number;
let ai: number;
let step: number | undefined;
let expected: string | undefined;
let claudy: 0 | 1 | null = null;
let replay: Replay | null = null;
const state = text("state");
const replayFile = text("replay");
if (replayFile !== undefined) {
  const parsed = parseRecording(readFileSync(replayFile, "utf8"));
  if (!parsed.ok) {
    console.error(`${replayFile}: ${parsed.error}`);
    process.exit(1);
  }
  replay = new Replay(parsed.recording, new NullSound());
  ({ map, ai } = parsed.recording);
  claudy = parsed.recording.claudy;
  step = number("step");
} else if (state !== undefined) {
  const parsed = parseToken(state);
  if (!parsed.ok) {
    console.error(parsed.error);
    process.exit(1);
  }
  ({ map, ai, step } = parsed.token);
  if (parsed.token.claudy) claudy = (parsed.token.claudy - 1) as 0 | 1;
  expected = parsed.token.chk;
} else {
  const given = number("map");
  if (given === undefined) {
    console.error('Aufruf: npm run view -- --state "<Token>"   oder   npm run view -- --map N [--ai A] [--step S]');
    process.exit(1);
  }
  map = given;
  ai = number("ai") ?? defaultAiSeed(map);
  step = number("step");
  const claudyAs = number("claudy-as");
  if (claudyAs === 1 || claudyAs === 2) claudy = (claudyAs - 1) as 0 | 1;
}

let game: Game;
if (replay) {
  game = replay.game;
  replay.runTo(step ?? replay.recording.end.step);
} else {
  game = newMatch(map, ai, false, claudy);
  const limit = step ?? (MAX_MINUTES * 60_000) / STEP_MS;
  while (game.ticks < limit && !game.winner) game.update(STEP_MS);
}

// ---- Ausschnitt ---------------------------------------------------------------------------

let [top, left, bottom, right] = [1, 1, FIELD.bottom + 1, COLS];
const area = text("area");
if (area !== undefined) {
  const parts = area.split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) {
    console.error("--area erwartet vier Zahlen: zeile,spalte,zeile,spalte");
    process.exit(1);
  }
  [top, left, bottom, right] = parts;
}

// ---- Ansicht "game": wie im Spiel ----------------------------------------------------------

const rgb = (kind: 38 | 48, color: number): string => `\u001b[${kind};2;${VGA[color].join(";")}m`;

function gameView(): string[] {
  const { screen } = game.world;
  const lines: string[] = [];
  for (let row = top; row <= Math.max(bottom, top); row++) {
    let line = "";
    let last = "";
    for (let col = left; col <= right; col++) {
      const cell = screen.get(row, col);
      if (!cell) continue;
      const style = rgb(38, cell.fg) + rgb(48, cell.bg);
      if (style !== last) line += style;
      last = style;
      // Was gleich gefärbt ist wie sein Grund, ist im Spiel unsichtbar (Türen: schwarzer Buchstabe auf Schwarz)
      line += cell.fg === cell.bg ? " " : cp437ToUnicode(cell.ch);
    }
    lines.push(`${String(row).padStart(2)} ${line}\u001b[0m`);
  }
  return lines;
}

// ---- Ansicht "text": eindeutige Zeichen -------------------------------------------------

/** Zeichen für Gegenstände, die auf dem Boden liegen. Wo das Spielzeichen eindeutig ist, bleibt es. */
const ITEM_SYMBOL: Readonly<Record<ItemName, string>> = {
  Holz: "‼", Stein: "▪", Wasser: "¡", Picke: "┬", Brechstange: "ƒ", Weizen: "#",
  Schwein: "§", Wurst: "c", Eisen: "♦", Gold: "◊",
  Diamant: "◆", "Diamant-Picke": "⊤", "Diamant-Brechstange": "ℱ", "Eisen-Picke": "╤",
};

/** Fels in drei Formen (voll, oben, unten), je nach Farbe: grau = Stein, braun = Berg, blau = Teich. */
const ROCK_SYMBOL: Readonly<Record<number, readonly [string, string, string]>> = {
  [Color.DARK_GRAY]: ["█", "▀", "▄"],
  [Color.BROWN]: ["▲", "▴", "▴"],
  [Color.BLUE]: ["≈", "~", "~"],
};

const FUNDAMENT = "▣";
/** Gebäudeteile sind im Spiel ebenfalls █▀▄, nur auf anderem Grund: eigene Zeichen, damit sie nicht wie Fels aussehen. */
const WALL_SYMBOL: readonly [string, string, string] = ["▓", "▔", "▁"];
/** Acker: frisch gegossen, wächst, erntereif (▓ gehört den Gebäuden). */
const FIELD_SYMBOL: Readonly<Record<number, string>> = { [Glyph.FIELD_SOWN]: "░", [Glyph.FIELD_GROWING]: "▒", [Glyph.FIELD_RIPE]: "▥" };
const BLOCKS: readonly number[] = [Glyph.BLOCK_FULL, Glyph.BLOCK_UPPER, Glyph.BLOCK_LOWER];

/** Spieler heissen 1 und 2, ihre Arbeiter a und b. */
function unitSymbol(unit: Unit): string {
  const isPlayer = unit === unit.boss;
  return isPlayer ? String(unit.boss.index + 1) : "ab"[unit.boss.index];
}

function textSymbol(cell: Cell, units: ReadonlyMap<number, Unit>, row: number, col: number): string {
  const unit = units.get(row * 100 + col);
  if (unit) return unitSymbol(unit);
  if (cell.lock) return FUNDAMENT;
  if (cell.ch === Glyph.GATE && cell.fg === Color.WHITE) return "◙"; // Diamant-Tor
  if (Tiles.isDoorCell(cell) && cell.ch !== Glyph.SPACE) return String.fromCharCode(cell.ch);
  if (cell.bg === Color.GREEN) {
    if (cell.ch === Glyph.SPACE) return " ";
    const shape = BLOCKS.indexOf(cell.ch);
    const rock = shape >= 0 ? ROCK_SYMBOL[cell.fg] : undefined;
    if (rock) return rock[shape];
    const item = Tiles.itemAt(cell);
    if (item) return ITEM_SYMBOL[item];
    if (FIELD_SYMBOL[cell.ch]) return FIELD_SYMBOL[cell.ch];
  } else if (BLOCKS.includes(cell.ch)) {
    return WALL_SYMBOL[BLOCKS.indexOf(cell.ch)];
  } else if (cell.ch === Glyph.ORE || cell.ch === Glyph.SUN) {
    // Goldplatz im Weltwunder: Gold, Diamant oder leer
    return cell.fg === Color.YELLOW ? "◊" : cell.fg === Color.WHITE ? "◆" : "○";
  }
  return cp437ToUnicode(cell.ch);
}

function textView(): string[] {
  const { screen } = game.world;
  const units = new Map<number, Unit>(game.world.units.map((u) => [u.row * 100 + u.col, u]));
  const width = right - left + 1;
  // Spaltennummern: erst die Zehner, dann die Einer
  const tens = Array.from({ length: width }, (_, i) => ((left + i) % 10 === 0 ? String(Math.floor((left + i) / 10) % 10) : " ")).join("");
  const ones = Array.from({ length: width }, (_, i) => String((left + i) % 10)).join("");
  const lines = [`   ${tens}`, `   ${ones}`];
  for (let row = top; row <= Math.max(bottom, top); row++) {
    let line = "";
    for (let col = left; col <= right; col++) {
      const cell = screen.get(row, col);
      line += cell ? textSymbol(cell, units, row, col) : " ";
    }
    lines.push(`${String(row).padStart(2)}|${line}|`);
  }
  return lines;
}

const LEGEND = [
  "Legende:  1 2 Spieler (blau, rot)   a b Arbeiter von 1, 2   ♠ Baum   τ Setzling   ░▒▥ Acker (frisch, wächst, reif)   ◘ Tor   ▣ Fundament",
  "          █▀▄ Fels (Stein)   ▲▴ Berg (Erz, Gold)   ≈~ Teich   ‼ Holz   ▪ Stein   ¡ Wasser   ┬ Picke   ╤ Eisen-Picke   ƒ Brechstange   ♦ Eisen   ◊ Gold",
  "          ◆ Diamant   ⊤ Diamant-Picke   ℱ Diamant-Brechstange   ◙ Diamant-Tor",
  "          # Weizen   § Schwein   c Wurst   Buchstaben = Türen: S Schmiede, f Acker, s Stall, m Metzgerei, w Haus, v Försterei, p Werkstatt",
  "          Leer = Gras. Gebäude: ▓▔▁ Wand, ╔═╗║ Rahmen; Zäune wie im Spiel (+ - |). ☻ im Gehege = Schwein. Weltwunder: ◊ Gold, ◆ Diamant (ganzes Dach), ○ leerer Goldplatz.",
];

// ---- Figuren und Zustand -----------------------------------------------------------------

function describe(game: Game): string[] {
  const { world } = game;
  const lines: string[] = [];
  const names = ["blau", "rot"];
  for (const unit of world.units) {
    const who = unit === unit.boss ? `Spieler ${unit.boss.index + 1} (${names[unit.boss.index]}) ${unit.brain?.label ?? ""}` : `  Arbeiter von ${unit.boss.index + 1}`;
    const idle = (game.progress.idleFor(unit) / 60_000).toFixed(1);
    lines.push(`${who.padEnd(34)} bei ${unit.row},${unit.col}  Last ${unit.item ?? "-"}  ohne Fortschritt ${idle} min  Absicht: ${unit.brain?.intent ?? "-"}`);
  }
  for (const player of world.players) {
    const parts: string[] = [`Häuser versorgt ${player.points}`, `Förstereien ${player.forests}`, `Burg ${player.castle ? "ja" : "nein"}`];
    if (player.site) {
      const needs = Object.entries(player.site.needs).filter(([, n]) => n > 0).map(([item, n]) => `${n} ${item}`).join(", ");
      parts.push(`Baustelle: ${needs || "alles geliefert"}`);
    }
    if (player.spaceWanted) parts.push(`Platz gesucht: Gebäude ${player.spaceWanted.building} bei ${player.spaceWanted.row},${player.spaceWanted.col}`);
    lines.push(`Spieler ${player.index + 1}: ${parts.join(", ")}`);
  }
  const tally = world.tally();
  const lying = Object.entries(tally.items).filter(([, n]) => n > 0).map(([item, n]) => `${item} ${n}`).join(", ");
  lines.push(`Am Boden: ${lying || "nichts"}   Bäume ${tally.trees}   Weltwunder ${world.wonders.length}`);
  for (const wonder of world.wonders) {
    const gate = (cell: Cell | undefined): string => (!cell || cell.ch !== Glyph.GATE ? "kaputt" : Tiles.isDiamondGate(cell) ? "Diamant" : "heil");
    const gates = wonder.gates.map((g) => `${g.row},${g.col} ${gate(world.screen.get(g.row, g.col))}`).join(", ");
    lines.push(`Weltwunder von Spieler ${wonder.owner.index + 1}: Tore ${gates}; ${wonder.value} Gold${wonder.diamond ? " (Diamant im Dach)" : ""}`);
  }
  const hidden = [...world.diamonds].map((key) => `${Math.floor(key / 100)},${key % 100}`);
  lines.push(`Versteckte Diamanten: ${hidden.join(", ") || "keine mehr"} (nur zum Nachsehen, die KI kennt sie nicht)`);
  // Wie viel Erz noch im Berg steckt: Felder brauner Berge je Metall (jeder Schlag gibt zur Hälfte das Metall)
  const ore = { Gold: 0, Eisen: 0 };
  for (const [key, vein] of world.veins) if (Tiles.isRock(world.screen.get(Math.floor(key / 100), key % 100)!, Color.BROWN)) ore[vein.metal]++;
  lines.push(`Bergfelder übrig: Gold ${ore.Gold}, Eisen ${ore.Eisen} (nur zum Nachsehen)`);
  return lines;
}

// ---- Ausgabe -------------------------------------------------------------------------------

const view = text("view") ?? "text";
if (!["game", "text", "both"].includes(view)) {
  console.error("--view erwartet game, text oder both");
  process.exit(1);
}

const hash = stateHash(game);
const token = formatToken({ map, ai, step: game.ticks, chk: hash, ...(claudy === null ? {} : { claudy: (claudy + 1) as 1 | 2 }) });
console.log(`Spielfeld ${map}, KI-Startwert ${ai}, Schritt ${game.ticks} (${(game.world.time / 60_000).toFixed(1)} min)${game.winner ? `, Sieger: Spieler ${game.winner.index + 1}` : ""}`);
if (replay) {
  const { recording } = replay;
  const who = recording.humans.map((human, i) => `Spieler ${i + 1} ${human ? "Mensch" : game.world.players[i].brain?.label ?? "Computer"}`).join(", ");
  console.log(`Aufzeichnung ${replayFile}: ${who}, aufgezeichnet bis Schritt ${recording.end.step} (${(recording.end.step * STEP_MS / 60_000).toFixed(1)} min)`);
  if (replay.mismatch) console.log(`⚠ Nachspielen weicht ab ab Minute ${replay.mismatch.minute}: Das Spiel wurde seit der Aufzeichnung verändert.`);
  else if (game.ticks === recording.end.step) console.log(replay.endMatches ? "✓ Nachgespielt bis zum Ende, Prüfsumme stimmt" : "⚠ Prüfsumme am Ende weicht ab");
}
if (expected !== undefined) console.log(expected === hash ? `✓ Prüfsumme stimmt (${hash})` : `⚠ Prüfsumme weicht ab: erwartet ${expected}, ist ${hash}`);
console.log("");
if (view === "game" || view === "both") {
  console.log(gameView().join("\n"));
  console.log("");
}
if (view === "text" || view === "both") {
  console.log(textView().join("\n"));
  console.log("");
  console.log(LEGEND.join("\n"));
  console.log("");
}
console.log(describe(game).join("\n"));
console.log("");
if (replay) console.log(`Diese Stelle: npm run view -- --replay ${replayFile} --step ${game.ticks}`);
else console.log(`Token: ${token}`);

const pngFile = text("png");
if (pngFile !== undefined) {
  // Die Statuszeilen zeichnet sonst nur die App. Erst ganz am Schluss, damit Prüfsumme und
  // Beschreibung oben genau dem Spielstand entsprechen (die Statuszeilen gehören nicht dazu).
  new Hud().draw(game.world.screen, game);
  writeFileSync(pngFile, screenToPng(game.world.screen));
  console.log(`Bild: ${pngFile}`);
}
