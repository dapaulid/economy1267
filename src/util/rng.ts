import type { Random } from "./random";

/**
 * Kleiner Pseudozufallsgenerator mit Startwert (mulberry32).
 *
 * Gleicher Startwert ergibt immer dieselbe Karte. Das ist die "Spielfeld-Nummer"
 * im Menü. Der Computerspieler benutzt im Browser bewusst `Math.random` (siehe `Random`), damit er variiert.
 */
export class Rng {
  /** Der ganze Zustand des Generators. Wer ihn speichert und wieder setzt, bekommt dieselbe Zahlenfolge. */
  state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Zufallszahl von 0 (inklusive) bis 1 (exklusive), wie `Math.random`. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Zufällige Ganzzahl von 0 bis n-1. */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }

  /** Dieselbe Zahlenfolge als Funktion, passend für `Random`. */
  asRandom(): Random {
    return Object.assign(() => this.next(), { rng: this });
  }
}
