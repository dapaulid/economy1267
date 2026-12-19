import type { ItemName } from "./tiles";

/** Baumaterial, das auf einer Baustelle abgeliefert wird. */
export type Material = "Holz" | "Stein" | "Eisen";

/** Reihenfolge, in der Material gesucht und angezeigt wird. */
export const MATERIALS: readonly Material[] = ["Holz", "Stein", "Eisen"];

/** Ist der Gegenstand ein Baumaterial? */
export function isMaterial(item: string): item is Material {
  return (MATERIALS as readonly string[]).includes(item);
}

/** Rechteck auf dem Spielfeld (inklusive der Grenzen). */
export interface Plot {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Eine Fundamentzelle als [Zeile, Spalte]. */
export type CellPos = readonly [row: number, col: number];

/**
 * Eine Baustelle: ein eingezäuntes, gesperrtes Fundament, auf dem das gelieferte
 * Material sichtbar abgelegt wird, bis das Gebäude fertig ist.
 */
export class ConstructionSite {
  /** Bisher gelieferte Materialien in der Reihenfolge der Ablage. */
  readonly delivered: Material[] = [];

  constructor(
    /** Gebäudetyp (Index in BUILDINGS). */
    readonly building: number,
    /** Position des späteren Eingangs. */
    readonly row: number,
    readonly col: number,
    /** Fundamentzellen in der Reihenfolge, in der sie mit Material belegt werden. */
    readonly cells: readonly CellPos[],
    readonly plot: Plot,
    /** Noch fehlendes Material. */
    readonly needs: Record<Material, number>,
  ) {}

  /** Gehört die Zelle zum Fundament? */
  contains(row: number, col: number): boolean {
    return this.cells.some(([r, c]) => r === row && c === col);
  }

  /** Braucht die Baustelle noch etwas von diesem Gegenstand? */
  accepts(item: ItemName | string): boolean {
    return isMaterial(item) && this.needs[item] > 0;
  }

  /** Die nächste Zelle, auf die ein gelieferter Gegenstand gelegt wird. */
  get nextCell(): CellPos | undefined {
    return this.cells[this.delivered.length];
  }

  /** Ist alles geliefert? */
  get complete(): boolean {
    return MATERIALS.every((m) => this.needs[m] === 0);
  }
}
