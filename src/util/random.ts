/**
 * Eine Zufallsquelle: liefert Zahlen von 0 (inklusive) bis 1 (exklusive), genau wie `Math.random`.
 *
 * Das Spiel ruft den Zufall nie direkt auf, sondern bekommt eine solche Quelle übergeben.
 * Im Browser ist das `Math.random` (jede Partie ist anders). Tests und die Simulation
 * übergeben eine Quelle mit festem Startwert (siehe `Rng.next`), damit Partien nachspielbar sind.
 */
export type Random = () => number;

/**
 * Mischt eine Liste zufällig und liefert eine Kopie (das Original bleibt unverändert).
 *
 * Achtung: `sort` mit zufälligem Vergleich mischt nicht gleichmässig. Das ist beabsichtigt
 * unverändert geblieben, denn eine andere Mischung würde die Partien aller Spielfelder ändern.
 */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  return [...items].sort(() => random() - 0.5);
}

/** Zufälliges Element einer nicht leeren Liste. */
export function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)];
}
