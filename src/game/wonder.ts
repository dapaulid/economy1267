import { Color, Glyph } from "../core/charset";
import type { Screen } from "../core/screen";
import type { Player } from "./units";

/** Ein Tor des Weltwunders (Feld). */
export interface GatePos {
  row: number;
  col: number;
}

/** So viel Gold braucht ein Weltwunder, bis sein Besitzer gewinnt. */
export const WONDER_GOLD = 10;

/**
 * Die Goldplätze relativ zum Bauplatz (Zeile der Tore, Mitte), in der Reihenfolge, in der sie
 * gefüllt werden: zuerst die 4 im Säulengang über den Toren, dann das Dach von unten nach oben und
 * von aussen nach innen, die Spitze, und zuletzt die Sonne in der Mitte des Dachs (Entwurf mit Dani,
 * siehe docs/wonder-diamonds.md). Versetzt mit Abstand, damit man auf einen Blick sieht, wie viel fehlt.
 */
export const GOLD_SLOTS: readonly (readonly [dr: number, dc: number])[] = [
  [-1, -3], [-1, 3], [-1, -1], [-1, 1], // Säulengang
  [-2, -2], [-2, 2], // Dach, untere Reihe aussen
  [-3, -1], [-3, 1], // Dach, obere Reihe
  [-4, 0], // Spitze
  [-2, 0], // Sonne
];

/** Hintergrund eines Goldplatzes: hellgrau im Säulengang, rot im Dach. */
const slotBackground = (dr: number): number => (dr === -1 ? Color.GRAY : Color.RED);

/**
 * Ein fertiges Weltwunder. Wer 10 Gold hineingebracht hat (`WONDER_GOLD`), gewinnt. Gold bringt man
 * durch ein heiles Tor hinein (Spieler und Arbeiter des Besitzers). Es hat zwei Tore, damit sich der
 * Zugang nicht mit einer einzigen Figur oder einem Gegenstand versperren lässt. Mit der Brechstange
 * lässt sich ein Tor aufbrechen, der Besitzer repariert es mit einem Eisen.
 */
export class Wonder {
  /** Sind alle Tore heil? (`Game.checkWonders` prüft das in jedem Schritt.) */
  intact = true;
  /** So viel Gold steckt schon im Weltwunder. */
  gold = 0;

  constructor(
    readonly owner: Player,
    readonly gates: readonly GatePos[],
    /** Bauplatz: die Zeile der Tore und die Mitte. */
    readonly row: number,
    readonly col: number,
  ) {}

  /** Steht (oder stand) an diesem Feld eines der Tore? */
  hasGateAt(row: number, col: number): boolean {
    return this.gates.some((g) => g.row === row && g.col === col);
  }

  /** Alle Goldplätze gefüllt? */
  get complete(): boolean {
    return this.gold >= WONDER_GOLD;
  }

  /** Zeichnet die Goldplätze: gefüllte gelb, leere braun. */
  paint(screen: Screen): void {
    GOLD_SLOTS.forEach(([dr, dc], i) => {
      const glyph = i === GOLD_SLOTS.length - 1 ? Glyph.SUN : Glyph.ORE;
      screen.put(this.row + dr, this.col + dc, glyph, i < this.gold ? Color.YELLOW : Color.BROWN, slotBackground(dr));
    });
  }
}
