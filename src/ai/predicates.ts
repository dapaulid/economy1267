import { Color, Glyph } from "../core/charset";
import type { CellMatch } from "../core/screen";
import { Tiles, type ItemName } from "../game/tiles";
import type { World } from "../game/world";
import type { Metal } from "../game/world-generator";

/**
 * Kleine Bausteine, mit denen die KI beschreibt, was sie auf dem Bildschirm sucht.
 * Sie werden an die Wegsuche (Pathfinder) und an Screen.count/some übergeben.
 */

/** Eingang eines Gebäudes mit diesem Buchstaben (siehe Door in Buildings.ts). */
export const isDoor = (letter: string): CellMatch => (cell) => Tiles.isDoor(cell, letter);

/** Ein bestimmter Gegenstand am Boden. */
export const isItem = (item: ItemName): CellMatch => (cell) => Tiles.itemAt(cell) === item;

export const isTree: CellMatch = (cell) => Tiles.isTree(cell);

/** Grauer Fels: liefert Stein. */
export const isStoneRock: CellMatch = (cell) => Tiles.isRock(cell, Color.DARK_GRAY);

/** Brauner Berg: liefert mit Picke Eisen oder Gold. */
export const isOreMountain: CellMatch = (cell) => Tiles.isRock(cell, Color.BROWN);

/** Brauner Berg, dessen Ader schon als dieses Metall bekannt ist (jemand hat ihn angeschlagen). */
export const isKnownVein = (world: World, metal: Metal): CellMatch => (cell, row, col) =>
  isOreMountain(cell, row, col) && world.knownMetalAt(row, col) === metal;

/** Brauner Berg, dessen Ader noch niemand kennt. Man sieht ihm sein Metall nicht an. */
export const isUnknownVein = (world: World): CellMatch => (cell, row, col) =>
  isOreMountain(cell, row, col) && world.knownMetalAt(row, col) === undefined;

/** Der Teich. */
export const isPond: CellMatch = (cell) => Tiles.isRock(cell, Color.BLUE);

/** Erntereifer Weizen auf dem Acker. */
export const isRipeWheat: CellMatch = (cell) => cell.ch === Glyph.FIELD_RIPE;
