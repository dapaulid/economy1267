/** Mischt eine Liste zufällig und liefert eine Kopie (das Original bleibt unverändert). */
export function shuffle<T>(items: readonly T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5);
}

/** Zufälliges Element einer nicht leeren Liste. */
export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
