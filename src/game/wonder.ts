import { Color, Glyph } from "../core/charset";
import type { Screen } from "../core/screen";
import type { HeldItem } from "./tiles";
import type { Player } from "./units";

/** Ein Tor des Weltwunders (Feld). */
export interface GatePos {
  row: number;
  col: number;
}

type Slot = readonly [dr: number, dc: number];

/**
 * Die Gäste des Richtfests im Säulengang über den Toren, relativ zum Bauplatz (Zeile der Tore, Mitte), in der
 * Reihenfolge, in der sie satt werden: von aussen nach innen. Jeder will eine Wurst (docs/wonder-feast.md).
 */
export const GUEST_SLOTS: readonly Slot[] = [[-1, -3], [-1, 3], [-1, -1], [-1, 1]];

/**
 * Die Goldplätze im Dach, in der Reihenfolge, in der sie gefüllt werden: von unten nach oben und von aussen
 * nach innen, die Spitze, und zuletzt die Sonne in der Mitte (Entwurf mit Dani, docs/wonder-diamonds.md).
 * Versetzt mit Abstand, damit man auf einen Blick sieht, wie viel fehlt.
 */
export const GOLD_SLOTS: readonly Slot[] = [
  [-2, -2], [-2, 2], // untere Reihe aussen
  [-3, -1], [-3, 1], // obere Reihe
  [-4, 0], // Spitze
  [-2, 0], // Sonne
];

/** So viele Würste und so viel Gold braucht ein Weltwunder, bis sein Besitzer gewinnt. */
export const WONDER_SAUSAGES = GUEST_SLOTS.length;
export const WONDER_GOLD = GOLD_SLOTS.length;

/**
 * Ein fertiges Weltwunder. Wer 4 Würste und 6 Gold hineingebracht hat, gewinnt, die Reihenfolge ist frei.
 * Beides bringt man durch ein heiles Tor hinein (Spieler und Arbeiter des Besitzers). Es hat zwei Tore, damit
 * sich der Zugang nicht mit einer einzigen Figur oder einem Gegenstand versperren lässt. Mit der Brechstange
 * lässt sich ein Tor aufbrechen und Gold klauen, der Besitzer repariert es mit einem Eisen. Würste lassen sich
 * nicht klauen, sie sind gegessen. Ein Diamant füllt das ganze Dach und lässt sich auch nicht klauen.
 */
export class Wonder {
  /** Sind alle Tore heil? (`Game.checkWonders` prüft das in jedem Schritt.) */
  intact = true;
  /** So viele Gäste sind satt. */
  sausages = 0;
  /** So viel Gold steckt schon im Dach (mit Diamant keines). */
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

  get needsSausages(): boolean {
    return this.sausages < WONDER_SAUSAGES;
  }

  get needsGold(): boolean {
    return !this.diamond && this.gold < WONDER_GOLD;
  }

  /** So viele der 10 Plätze sind gefüllt (ein Diamant füllt alle im Dach). */
  get value(): number {
    return this.sausages + (this.diamond ? WONDER_GOLD : this.gold);
  }

  /** Alle Gäste satt und das ganze Dach vergoldet? */
  get complete(): boolean {
    return !this.needsSausages && !this.needsGold;
  }

  /** Der Stand in Worten, für Statuszeile und Werkzeuge. */
  get progress(): string {
    const roof = this.diamond ? "Diamant im Dach" : `${this.gold}/${WONDER_GOLD} Gold`;
    return `${this.sausages}/${WONDER_SAUSAGES} Würste, ${roof}`;
  }

  /** Hat es für diesen Gegenstand noch Platz? Einen Diamanten nimmt es auch bei vollem Golddach (er ist sicher). */
  accepts(item: HeldItem | null): boolean {
    switch (item) {
      case "Wurst": return this.needsSausages;
      case "Gold": return this.needsGold;
      case "Diamant": return !this.diamond;
      default: return false;
    }
  }

  /** Bringt einen Gegenstand hinein, für den Platz ist (`accepts`). Ein Diamant ersetzt das Gold im Dach. */
  add(item: HeldItem): void {
    if (item === "Wurst") this.sausages++;
    if (item === "Gold") this.gold++;
    if (item === "Diamant") {
      this.diamond = true;
      this.gold = 0;
    }
  }

  /** Zeichnet Gäste (hungrig: hohl und grau, satt: voll und braun) und Dach (leer braun, Gold gelb, Diamant weiss). */
  paint(screen: Screen): void {
    GUEST_SLOTS.forEach(([dr, dc], i) => {
      const fed = i < this.sausages;
      screen.put(this.row + dr, this.col + dc, fed ? Glyph.SMILEY : Glyph.HAPPY_FACE, fed ? Color.BROWN : Color.DARK_GRAY, Color.GRAY);
    });
    GOLD_SLOTS.forEach(([dr, dc], i) => {
      const glyph = i === GOLD_SLOTS.length - 1 ? Glyph.SUN : Glyph.ORE;
      const fg = this.diamond ? Color.WHITE : i < this.gold ? Color.YELLOW : Color.BROWN;
      screen.put(this.row + dr, this.col + dc, glyph, fg, Color.RED);
    });
  }
}
