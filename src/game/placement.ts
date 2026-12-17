import { FIELD } from "../config";
import { Color, Glyph } from "../core/charset";
import type { Cell } from "../core/screen";
import { BUILDINGS, Door } from "./buildings";
import { Tiles } from "./tiles";
import type { World } from "./world";

/**
 * Geometrie des Bauens: Wo darf ein Gebäude stehen, wie viel Abstand hat es
 * und wie viel müsste man wegräumen, um Platz zu schaffen?
 *
 * "Bauherr bei (row, col)" heisst immer: Die Figur steht eine Zeile unterhalb
 * des geplanten Eingangs, das Gebäude erhebt sich oberhalb von ihr.
 */
/**
 * Wie teuer ist ein Berg-Feld im Vergleich zu einem Baum? Ein Berg braucht je Feld eine Picke (Holz,
 * Weg zur Werkstatt, ein Schlag), ein Baum nur einen Schlag. Darum wählt die KI einen Platz mit Bergen
 * nur, wenn es keinen billigeren gibt.
 */
export const MOUNTAIN_COST = 10;

export class Placement {
  constructor(private readonly world: World) {}

  /** Die Reichweiten stehen fest (Gebäudedaten), die Platzsuche fragt sie tausendfach. */
  private readonly reaches = new Map<number, { top: number; left: number; right: number }>();

  private workshopSeen: { version: number; yes: boolean } | null = null;

  /** Steht irgendwo eine Werkstatt? Nur dann lassen sich Berge abbauen (die Picke gibt es nur dort). */
  private hasWorkshop(): boolean {
    const { screen } = this.world;
    if (this.workshopSeen?.version !== screen.version) {
      this.workshopSeen = { version: screen.version, yes: screen.some((cell) => Tiles.isDoor(cell, Door.WORKSHOP)) };
    }
    return this.workshopSeen.yes;
  }

  /**
   * Was kostet es, dieses Feld freizuräumen? 0: nichts im Weg, -1: geht nicht (Gebäude, Teich,
   * Fundament), sonst die Zahl der Schläge, mit Gewicht (Berg: `MOUNTAIN_COST`).
   */
  private clearing(cell: Cell | undefined, mountains: boolean): number {
    if (!cell || cell.lock) return -1;
    if (Tiles.itemAt(cell) !== undefined || Tiles.isTree(cell) || Tiles.isRock(cell, Color.DARK_GRAY)) return 1;
    if (mountains && Tiles.isRock(cell, Color.BROWN)) return MOUNTAIN_COST;
    return cell.ch === Glyph.SPACE || cell.ch === Glyph.HAPPY_FACE || cell.ch === Glyph.SMILEY ? 0 : -1;
  }

  /** Wie weit ragt ein Gebäude nach oben und zur Seite, inklusive Zusatzfeldern (Schornstein)? */
  reach(building: number): { top: number; left: number; right: number } {
    let reach = this.reaches.get(building);
    if (!reach) {
      const { area, extraCells } = BUILDINGS[building];
      reach = {
        top: Math.min(area.top, ...extraCells.map(([dr]) => dr)),
        left: area.left,
        right: area.right,
      };
      this.reaches.set(building, reach);
    }
    return reach;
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
   * `fits` und `roomy` für viele Bauplätze hintereinander (die KI probiert jedes erreichbare freie Feld).
   * Einmal wird jedes Feld auf "frei" geprüft, mit einer Summentabelle ist dann jeder Bauplatz nur noch
   * eine Handvoll Nachschlagevorgänge. Liefert für jeden Bauplatz genau dasselbe wie
   * `fits(...) && roomy(...)`. Zu rufen, nachdem `world.ghost` gesetzt ist.
   */
  spotGrid(building: number, gap: number): (row: number, col: number) => boolean {
    const { world } = this;
    const { area, extraCells } = BUILDINGS[building];
    const width = FIELD.right - FIELD.left + 2;
    const free = new Int32Array((FIELD.bottom - FIELD.top + 2) * width); // Summe der freien Felder
    for (let y = FIELD.top; y <= FIELD.bottom; y++) {
      for (let x = FIELD.left; x <= FIELD.right; x++) {
        const i = (y - FIELD.top + 1) * width + (x - FIELD.left + 1);
        free[i] = (world.free(y, x) ? 1 : 0) + free[i - 1] + free[i - width] - free[i - width - 1];
      }
    }
    const freeIn = (y1: number, x1: number, y2: number, x2: number): number => {
      const top = y1 - FIELD.top;
      const left = x1 - FIELD.left;
      const bottom = y2 - FIELD.top + 1;
      const right = x2 - FIELD.left + 1;
      return free[bottom * width + right] - free[top * width + right] - free[bottom * width + left] + free[top * width + left];
    };

    return (row, col) => {
      const y1 = row + area.top;
      const y2 = row + area.bottom;
      const x1 = col + area.left;
      const x2 = col + area.right;
      // fits: der ganze Grundriss liegt im Spielfeld und ist frei
      if (y1 < FIELD.top || y2 > FIELD.bottom || x1 < FIELD.left || x2 > FIELD.right) return false;
      if (freeIn(y1, x1, y2, x2) !== (y2 - y1 + 1) * (x2 - x1 + 1)) return false;
      for (const [dr, dc] of extraCells) if (!world.free(row + dr, col + dc)) return false;
      // roomy: die Reihe vor dem Eingang ist frei (ausser dem Eingang selbst) ...
      if (row < FIELD.top || row > FIELD.bottom) return false;
      if (freeIn(row, x1, row, x2) - (world.free(row, col) ? 1 : 0) !== x2 - x1) return false;
      // ... und rundum bleibt Abstand zu anderen Gebäuden
      return world.plots.every(
        (p) =>
          row + area.top > p.bottom + gap || row + area.bottom < p.top - gap ||
          col + area.left > p.right + gap || col + area.right < p.left - gap,
      );
    };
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
   * Dasselbe wie `cost`, aber für viele Bauplätze hintereinander (die Platzsuche der KI probiert jeden
   * einzelnen). Einmal wird jedes Feld eingeordnet (gesperrt oder frei oder wegräumbar), mit
   * Summentabellen kostet dann jeder Bauplatz nur vier Nachschlagevorgänge statt 45 Zellprüfungen.
   * Liefert für jeden Bauplatz genau dasselbe Ergebnis wie `cost`.
   */
  costGrid(building: number): (row: number, col: number) => number {
    const { screen } = this.world;
    const width = 82;
    const blocked = new Int32Array(22 * width); // Summe der gesperrten Felder oben links bis (y, x)
    const obstacles = new Int32Array(22 * width); // Summe der wegräumbaren Felder
    const mountains = this.hasWorkshop();
    for (let y = 1; y <= 20; y++) {
      for (let x = 1; x <= 80; x++) {
        const effort = this.clearing(screen.get(y, x), mountains);
        const isBlocked = effort < 0 ? 1 : 0;
        const isObstacle = effort > 0 ? effort : 0;
        const i = y * width + x;
        blocked[i] = isBlocked + blocked[i - 1] + blocked[i - width] - blocked[i - width - 1];
        obstacles[i] = isObstacle + obstacles[i - 1] + obstacles[i - width] - obstacles[i - width - 1];
      }
    }
    const { left, right, top } = this.reach(building);
    const sum = (table: Int32Array, y1: number, x1: number, y2: number, x2: number): number =>
      table[y2 * width + x2] - table[(y1 - 1) * width + x2] - table[y2 * width + x1 - 1] + table[(y1 - 1) * width + x1 - 1];

    return (row, col) => {
      const first = row + top;
      if (first < 2 || row > 19 || col + left < 2 || col + right > 79) return -1;
      const tooClose = this.world.plots.some(
        (p) =>
          !(first > p.bottom + 1 || row - 1 < p.top - 1 ||
            col + left > p.right + 1 || col + right < p.left - 1),
      );
      if (tooClose) return -1;
      if (sum(blocked, first, col + left, row, col + right) > 0) return -1;
      return sum(obstacles, first, col + left, row, col + right);
    };
  }

  /**
   * Aufräumaufwand für einen Bauplatz: die Hindernisse, die sich wegräumen lassen (Bäume, graue
   * Felsen, herumliegendes Material je 1, Berge je `MOUNTAIN_COST`, aber nur, wenn es eine Werkstatt gibt).
   * -1 heisst: unmöglich (Gebäude, Wasser, Fundament oder Spielfeldrand, ohne Werkstatt auch Berg).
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

    const mountains = this.hasWorkshop();
    let obstacles = 0;
    for (let y = first; y <= row; y++) {
      for (let x = col + left; x <= col + right; x++) {
        const effort = this.clearing(this.world.screen.get(y, x), mountains);
        if (effort < 0) return -1;
        obstacles += effort;
      }
    }
    return obstacles;
  }
}
