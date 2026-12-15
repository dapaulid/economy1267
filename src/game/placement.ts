import { Color, Glyph } from "../core/charset";
import { BUILDINGS } from "./buildings";
import { Tiles } from "./tiles";
import type { World } from "./world";

/**
 * Geometrie des Bauens: Wo darf ein Gebäude stehen, wie viel Abstand hat es
 * und wie viel müsste man wegräumen, um Platz zu schaffen?
 *
 * "Bauherr bei (row, col)" heisst immer: Die Figur steht eine Zeile unterhalb
 * des geplanten Eingangs, das Gebäude erhebt sich oberhalb von ihr.
 */
export class Placement {
  constructor(private readonly world: World) {}

  /** Wie weit ragt ein Gebäude nach oben und zur Seite, inklusive Zusatzfeldern (Schornstein)? */
  reach(building: number): { top: number; left: number; right: number } {
    const { area, extraCells } = BUILDINGS[building];
    return {
      top: Math.min(area.top, ...extraCells.map(([dr]) => dr)),
      left: area.left,
      right: area.right,
    };
  }

  /** Ist der Grundriss samt Zusatzfeldern frei, wenn der Bauherr bei (row, col) steht? */
  fits(building: number, row: number, col: number): boolean {
    const { area, extraCells } = BUILDINGS[building];
    for (let y = row + area.top; y <= row + area.bottom; y++) {
      for (let x = col + area.left; x <= col + area.right; x++) {
        if (!this.world.free(y, x)) return false;
      }
    }
    return extraCells.every(([dr, dc]) => this.world.free(row + dr, col + dc));
  }

  /**
   * Hat der Bauplatz genug Abstand? `gap` freie Felder zu allen anderen Gebäuden,
   * und die Reihe vor dem Eingang bleibt frei (sonst käme niemand hinein).
   */
  roomy(building: number, row: number, col: number, gap: number): boolean {
    const { area } = BUILDINGS[building];
    for (let x = col + area.left; x <= col + area.right; x++) {
      if (x !== col && !this.world.free(row, x)) return false;
    }
    return this.world.plots.every(
      (p) =>
        row + area.top > p.bottom + gap || row + area.bottom < p.top - gap ||
        col + area.left > p.right + gap || col + area.right < p.left - gap,
    );
  }

  /**
   * Aufräumaufwand für einen Bauplatz: die Zahl der Hindernisse (Bäume, graue
   * Felsen, herumliegendes Material), die sich wegräumen lassen.
   * -1 heisst: unmöglich (Gebäude, Wasser, Berg, Fundament oder Spielfeldrand).
   */
  cost(building: number, row: number, col: number): number {
    const { left, right, top } = this.reach(building);
    const first = row + top;
    if (first < 2 || row > 19 || col + left < 2 || col + right > 79) return -1;

    const tooClose = this.world.plots.some(
      (p) =>
        !(first > p.bottom + 1 || row - 1 < p.top - 1 ||
          col + left > p.right + 1 || col + right < p.left - 1),
    );
    if (tooClose) return -1;

    let obstacles = 0;
    for (let y = first; y <= row; y++) {
      for (let x = col + left; x <= col + right; x++) {
        const cell = this.world.screen.get(y, x);
        if (!cell || cell.lock) return -1;
        const removable = Tiles.itemAt(cell) !== undefined || Tiles.isTree(cell) || Tiles.isRock(cell, Color.DARK_GRAY);
        const passable = cell.ch === Glyph.SPACE || cell.ch === Glyph.HAPPY_FACE || cell.ch === Glyph.SMILEY;
        if (removable) obstacles++;
        else if (!passable) return -1;
      }
    }
    return obstacles;
  }
}
