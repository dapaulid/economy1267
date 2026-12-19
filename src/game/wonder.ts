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

/**
 * Ab diesem Platz beginnt das Dach. Ein Diamant füllt das ganze Dach weiss (Sonne mit) und zählt so viel
 * wie die Plätze dort (6 Gold): Diamant und 4 Gold im Säulengang gewinnen (Dani, docs/wonder-diamonds.md).
 */
export const ROOF_FROM = 4;
export const DIAMOND_WORTH = GOLD_SLOTS.length - ROOF_FROM;

/** Hintergrund eines Goldplatzes: hellgrau im Säulengang, rot im Dach. */
const slotBackground = (dr: number): number => (dr === -1 ? Color.GRAY : Color.RED);

/**
 * Ein fertiges Weltwunder. Wer 10 Gold hineingebracht hat (`WONDER_GOLD`), gewinnt. Gold bringt man
 * durch ein heiles Tor hinein (Spieler und Arbeiter des Besitzers). Es hat zwei Tore, damit sich der
 * Zugang nicht mit einer einzigen Figur oder einem Gegenstand versperren lässt. Mit der Brechstange
 * lässt sich ein Tor aufbrechen, der Besitzer repariert es mit einem Eisen. Ein Diamant füllt das Dach
 * (`DIAMOND_WORTH`) und lässt sich nicht klauen.
 */
export class Wonder {
  /** Sind alle Tore heil? (`Game.checkWonders` prüft das in jedem Schritt.) */
  intact = true;
  /** So viel Gold steckt schon im Weltwunder (mit Diamant höchstens die Plätze unter dem Dach). */
  gold = 0;
  /** Steckt ein Diamant im Dach? */
  diamond = false;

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

  /** Wert in Gold: das Gold plus, falls eingebaut, der Diamant. */
  get value(): number {
    return this.gold + (this.diamond ? DIAMOND_WORTH : 0);
  }

  /** Alle Goldplätze gefüllt? */
  get complete(): boolean {
    return this.value >= WONDER_GOLD;
  }

  /** Ein Gold in den nächsten freien Platz. */
  addGold(): void {
    this.gold++;
  }

  /** Der Diamant füllt das Dach. Gold, das schon im Dach lag, verschwindet (Dani: "verschwinden passt"). */
  addDiamond(): void {
    this.diamond = true;
    this.gold = Math.min(this.gold, ROOF_FROM);
  }

  /** Zeichnet die Goldplätze: Gold gelb, leer braun, mit Diamant das ganze Dach weiss. */
  paint(screen: Screen): void {
    GOLD_SLOTS.forEach(([dr, dc], i) => {
      const glyph = i === GOLD_SLOTS.length - 1 ? Glyph.SUN : Glyph.ORE;
      const fg = this.diamond && i >= ROOF_FROM ? Color.WHITE : i < this.gold ? Color.YELLOW : Color.BROWN;
      screen.put(this.row + dr, this.col + dc, glyph, fg, slotBackground(dr));
    });
  }
}
