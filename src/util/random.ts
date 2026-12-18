/**
 * Eine Zufallsquelle: liefert Zahlen von 0 (inklusive) bis 1 (exklusive), genau wie `Math.random`.
 *
 * Das Spiel ruft den Zufall nie direkt auf, sondern bekommt eine solche Quelle übergeben.
 * Im Browser ist das `Math.random` (jede Partie ist anders). Tests und die Simulation
 * übergeben eine Quelle mit festem Startwert (siehe `Rng.next`), damit Partien nachspielbar sind.
 */
export type Random = (() => number) & {
  /** Der Generator dahinter, falls er seinen Zustand herausgibt (zum Speichern, siehe `Rng.asRandom`). `Math.random` hat keinen. */
  readonly rng?: { state: number };
};

/**
 * Mischt eine Liste zufällig (Fisher-Yates) und liefert eine Kopie (das Original bleibt unverändert).
 *
 * Bewusst von Hand und nicht mit `sort(() => random() - 0.5)`: Bei einem zufälligen Vergleich legt
 * der Sprachstandard nicht fest, wie oft und in welcher Reihenfolge die Engine ihn aufruft. Node und
 * die Browser verbrauchen dann verschieden viele Zufallszahlen, und eine Partie mit gleichem
 * Startwert verläuft nicht mehr gleich. Hier ist der Verbrauch fest: n-1 Zahlen für n Elemente.
 */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Zufälliges Element einer nicht leeren Liste. */
export function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)];
}
