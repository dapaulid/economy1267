import { Color, Glyph } from "../core/charset";
import { Screen, type CellMatch } from "../core/screen";
import { ITEMS, ROCK_GLYPHS, Tiles, type ItemName } from "../game/tiles";
import type { World } from "../game/world";
import type { Metal } from "../game/world-generator";

/**
 * Kleine Bausteine, mit denen die KI beschreibt, was sie auf dem Bildschirm sucht.
 * Sie werden an die Wegsuche (Pathfinder) und an Screen.count/some übergeben.
 * `looks` nennt die Aussehen, die eine passende Zelle haben kann (siehe `CellMatch`): Fehlen sie alle,
 * spart sich die Wegsuche das Absuchen des Spielfelds. Wer eine Prüfung ändert, muss `looks` mitändern
 * (`scripts/checks.ts` prüft es).
 */

/** Hängt die möglichen Aussehen an eine Prüfung. */
const withLooks = (match: CellMatch, looks: readonly number[]): CellMatch => Object.assign(match, { looks });
/** Ein Zeichen in jeder Vordergrundfarbe, auf diesem Hintergrund (ohne Angabe: auf jedem). */
const anyColor = (ch: number, bg?: number): number[] =>
  Array.from({ length: 16 * 8 }, (_, i) => Screen.look(ch, i >> 3, i & 7)).filter((look) => bg === undefined || (look & 7) === bg);
/** Fels in einer Farbe (alle Felsformen, auf Gras). */
const rock = (fg: number): number[] => ROCK_GLYPHS.map((ch) => Screen.look(ch, fg, Color.GREEN));
/** Eine Prüfung pro Buchstabe oder Gegenstand, einmal angelegt (die KI fragt tausendfach danach). */
const doors = new Map<string, CellMatch>();
const items = new Map<ItemName, CellMatch>();

/** Eingang eines Gebäudes mit diesem Buchstaben (siehe Door in Buildings.ts). */
export const isDoor = (letter: string): CellMatch => {
  let match = doors.get(letter);
  if (!match) {
    // Das Aussehen einer Tür ist genau festgelegt: Ist es da, gibt es die Tür (`ComputerBrain.has`).
    match = withLooks((cell) => Tiles.isDoor(cell, letter), [Screen.look(letter.charCodeAt(0), Color.BLACK, Color.BLACK)]);
    doors.set(letter, match);
  }
  return match;
};

/** Ein bestimmter Gegenstand am Boden. */
export const isItem = (item: ItemName): CellMatch => {
  let match = items.get(item);
  if (!match) {
    match = withLooks((cell) => Tiles.itemAt(cell) === item, [Screen.look(ITEMS[item].ch, ITEMS[item].fg, Color.GREEN)]);
    items.set(item, match);
  }
  return match;
};

export const isTree: CellMatch = withLooks((cell) => Tiles.isTree(cell), anyColor(Glyph.TREE, Color.GREEN));

/** Grauer Fels: liefert Stein. */
export const isStoneRock: CellMatch = withLooks((cell) => Tiles.isRock(cell, Color.DARK_GRAY), rock(Color.DARK_GRAY));

/** Brauner Berg: liefert mit Picke Eisen oder Gold. */
export const isOreMountain: CellMatch = withLooks((cell) => Tiles.isRock(cell, Color.BROWN), rock(Color.BROWN));

/** Brauner Berg, dessen Ader schon als dieses Metall bekannt ist (jemand hat ihn angeschlagen). */
export const isKnownVein = (world: World, metal: Metal): CellMatch =>
  withLooks((cell, row, col) => isOreMountain(cell, row, col) && world.knownMetalAt(row, col) === metal, rock(Color.BROWN));

/** Brauner Berg, dessen Ader noch niemand kennt. Man sieht ihm sein Metall nicht an. */
export const isUnknownVein = (world: World): CellMatch =>
  withLooks((cell, row, col) => isOreMountain(cell, row, col) && world.knownMetalAt(row, col) === undefined, rock(Color.BROWN));

/** Der Teich. */
export const isPond: CellMatch = withLooks((cell) => Tiles.isRock(cell, Color.BLUE), rock(Color.BLUE));

/** Erntereifer Weizen auf dem Acker. */
export const isRipeWheat: CellMatch = withLooks((cell) => cell.ch === Glyph.FIELD_RIPE, anyColor(Glyph.FIELD_RIPE));
