/**
 * Kleiner Pseudozufallsgenerator mit Startwert (mulberry32).
 *
 * Gleicher Startwert ergibt immer dieselbe Karte. Das ist die "Spielfeld-Nummer"
 * im Menü. Der Computerspieler benutzt bewusst Math.random, damit er variiert.
 */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Zufällige Ganzzahl von 0 bis n-1. */
  int(n: number): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  }
}
