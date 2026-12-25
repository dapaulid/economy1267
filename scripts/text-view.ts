/**
 * Das Spielfeld als Text mit eindeutigen Zeichen, ohne Farben. `pls view` und `pls play` benutzen
 * dieselbe Darstellung, damit Dani und Claude vom selben Bild reden.
 *
 * Fast jedes Zeichen steht für genau eine Sache (`LEGEND`). Die Farbe trägt im Spiel Bedeutung (grauer
 * Fels, brauner Berg und blauer Teich sind dasselbe Zeichen), deshalb bekommen sie hier verschiedene
 * Zeichen derselben Form.
 */
import { Color, Glyph } from "../src/core/charset";
import type { Cell } from "../src/core/screen";
import type { Game } from "../src/game/game";
import { Tiles, type ItemName } from "../src/game/tiles";
import type { Unit } from "../src/game/units";
import { cp437ToUnicode } from "../src/util/cp437";

/** Ausschnitt: oben, links, unten, rechts (Zeilen und Spalten, einschliesslich). */
export type Area = readonly [top: number, left: number, bottom: number, right: number];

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

/** Das Zeichen einer Zelle, ohne Rücksicht darauf, ob eine Figur darauf steht. */
export function cellSymbol(cell: Cell): string {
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

/** Der Ausschnitt mit Zeilen- und Spaltennummern. */
export function textView(game: Game, [top, left, bottom, right]: Area): string[] {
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
      const unit = units.get(row * 100 + col);
      line += !cell ? " " : unit ? unitSymbol(unit) : cellSymbol(cell);
    }
    lines.push(`${String(row).padStart(2)}|${line}|`);
  }
  return lines;
}

/** Wie eine Zelle in der Feldliste heisst. null: steht nicht darin (Gras, Wände, Fundamente). */
function cellName(cell: Cell): string | null {
  if (cell.lock) return null;
  if (Tiles.isTree(cell)) return "Baum";
  if (Tiles.isRock(cell, Color.DARK_GRAY)) return "Fels";
  if (Tiles.isRock(cell, Color.BROWN)) return "Berg";
  if (Tiles.isRock(cell, Color.BLUE)) return "Teich";
  if (cell.ch === Glyph.GATE) return "Tor";
  if (Tiles.isDoorCell(cell) && cell.ch !== Glyph.SPACE) return `Tür ${String.fromCharCode(cell.ch)}`;
  return Tiles.itemAt(cell) ?? null;
}

/** Fasst benachbarte Spalten zusammen: 4, 15-18, 20 */
export function ranges(cols: readonly number[]): string[] {
  const runs: [number, number][] = [];
  for (const col of cols) {
    const last = runs.at(-1);
    if (last && last[1] === col - 1) last[1] = col;
    else runs.push([col, col]);
  }
  return runs.map(([from, to]) => (from === to ? String(from) : `${from}-${to}`));
}

/**
 * Was in jeder Zeile steht, mit seinen Spalten, statt des Bildes: Im Bild verzählt sich Claude leicht.
 * `look` liefert die Zelle, die gezeigt werden soll (`pls play` schaut unter die Figuren).
 */
export function cellList(look: (row: number, col: number) => Cell | undefined, [top, left, bottom, right]: Area): string[] {
  const lines: string[] = [];
  for (let row = top; row <= bottom; row++) {
    const found = new Map<string, number[]>();
    for (let col = left; col <= right; col++) {
      const cell = look(row, col);
      const name = cell ? cellName(cell) : null;
      if (name) found.set(name, [...(found.get(name) ?? []), col]);
    }
    if (found.size) lines.push(`${String(row).padStart(2)}| ${[...found].map(([name, cols]) => `${name} ${ranges(cols).join(" ")}`).join(" | ")}`);
  }
  return lines;
}

export const LEGEND: readonly string[] = [
  "Legende:  1 2 Spieler (blau, rot)   a b Arbeiter von 1, 2   ♠ Baum   τ Setzling   ░▒▥ Acker (frisch, wächst, reif)   ◘ Tor   ▣ Fundament",
  "          █▀▄ Fels (Stein)   ▲▴ Berg (Erz, Gold)   ≈~ Teich   ‼ Holz   ▪ Stein   ¡ Wasser   ┬ Picke   ╤ Eisen-Picke   ƒ Brechstange   ♦ Eisen   ◊ Gold",
  "          ◆ Diamant   ⊤ Diamant-Picke   ℱ Diamant-Brechstange   ◙ Diamant-Tor",
  "          # Weizen   § Schwein   c Wurst   Buchstaben = Türen: S Schmiede, f Acker, s Stall, m Metzgerei, w Haus, v Försterei, p Werkstatt",
  "          Leer = Gras. Gebäude: ▓▔▁ Wand, ╔═╗║ Rahmen; Zäune wie im Spiel (+ - |). ☻ im Gehege = Schwein. Weltwunder: ◊ Gold, ◆ Diamant (ganzes Dach), ○ leerer Goldplatz, ☺ hungriger und ☻ satter Gast.",
];
