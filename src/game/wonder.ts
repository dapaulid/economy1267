import type { Player } from "./units";

/** Ein Tor des Weltwunders (Feld). */
export interface GatePos {
  row: number;
  col: number;
}

/**
 * Ein fertiges Weltwunder. Es hat zwei Tore: Wer sie insgesamt zwei Minuten lang unversehrt hält,
 * gewinnt. Mit der Brechstange lässt sich ein Tor aufbrechen, das hält den Countdown an, bis der
 * Besitzer es mit einem Eisen repariert hat. Der Countdown läuft danach weiter, er beginnt nicht von
 * vorn. Zwei Tore, damit sich der Zugang nicht mit einer einzigen Figur oder einem Gegenstand
 * versperren lässt.
 */
export class Wonder {
  /** Sind alle Tore heil? Nur dann läuft der Countdown. */
  intact = true;

  constructor(
    readonly owner: Player,
    readonly gates: readonly GatePos[],
    /** Wie viele Millisekunden das Tor noch unversehrt gehalten werden muss, bis der Besitzer gewinnt. */
    public remaining: number,
  ) {}

  /** Läuft der Countdown? */
  get held(): boolean {
    return this.intact;
  }

  /** Steht (oder stand) an diesem Feld eines der Tore? */
  hasGateAt(row: number, col: number): boolean {
    return this.gates.some((g) => g.row === row && g.col === col);
  }
}
