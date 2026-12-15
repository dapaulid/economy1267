import type { Player } from "./units";

/**
 * Ein fertiges Weltwunder. Wer sein Tor zwei Minuten lang unversehrt hält, gewinnt.
 * Mit der Brechstange lässt sich das Tor aufbrechen, das stoppt den Countdown.
 */
export class Wonder {
  constructor(
    readonly owner: Player,
    /** Position des Tors. */
    readonly row: number,
    readonly col: number,
    /** Spielzeit, zu der der Besitzer gewinnt. 0 = Tor zerstört, Countdown gestoppt. */
    public endsAt: number,
  ) {}

  /** Läuft der Countdown? */
  get held(): boolean {
    return this.endsAt > 0;
  }

  /** Das Tor wurde aufgebrochen. */
  breakGate(): void {
    this.endsAt = 0;
  }
}
