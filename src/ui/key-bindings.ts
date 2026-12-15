/**
 * Tastenbelegung. Tasten werden über `KeyboardEvent.code` erkannt, also nach ihrer
 * Position auf der Tastatur und unabhängig vom Tastaturlayout (Schweizer Layout etc.).
 */

/** Richtung (Zeile, Spalte). */
export type Direction = readonly [number, number];

/** Die Tasten eines Spielers. */
export interface PlayerKeys {
  /** Laufen. */
  readonly move: Readonly<Record<string, Direction>>;
  /** Aktionstaste: Baum fällen, Material abliefern, Tür aufbrechen ... */
  readonly act: string;
  /** Gegenstand ablegen. */
  readonly drop: readonly string[];
  /** Welches Gebäude gehört zu dieser Taste? -1 = keines. */
  buildingFor(code: string): number;
}

/** Ziffer (0-9) einer Ziffern- oder Zahlenblocktaste, sonst undefined. */
export function digitOf(code: string): number | undefined {
  const match = /^(?:Digit|Numpad)(\d)$/.exec(code);
  return match ? Number(match[1]) : undefined;
}

/** Nummer 1-9 einer Funktionstaste F1-F9, sonst undefined. */
function functionKeyOf(code: string): number | undefined {
  const match = /^F([1-9])$/.exec(code);
  return match ? Number(match[1]) : undefined;
}

/** Spieler 1: Pfeiltasten, Leertaste, Ziffern 1-9 zum Bauen, 0 zum Ablegen. */
export const PLAYER_ONE_KEYS: PlayerKeys = {
  move: {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  },
  act: "Space",
  drop: ["Digit0", "Numpad0"],
  buildingFor(code) {
    const digit = digitOf(code);
    return digit !== undefined && digit > 0 ? digit - 1 : -1;
  },
};

/** Die untere Buchstabenreihe als Ersatz für F1-F9 (Laptops, auf denen F-Tasten andere Aufgaben haben). */
const LOW_ROW = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period"];

/** Spieler 2: ESDF wie WASD, W zum Handeln, R zum Ablegen, F1-F9 oder untere Reihe zum Bauen. */
export const PLAYER_TWO_KEYS: PlayerKeys = {
  move: {
    KeyE: [-1, 0],
    KeyD: [1, 0],
    KeyS: [0, -1],
    KeyF: [0, 1],
  },
  act: "KeyW",
  drop: ["KeyR"],
  buildingFor(code) {
    const fKey = functionKeyOf(code);
    return fKey !== undefined ? fKey - 1 : LOW_ROW.indexOf(code);
  },
};

/** Tasten des Spiels. Der Browser soll dafür nicht scrollen oder Funktionen auslösen. */
export function isGameKey(code: string): boolean {
  return (
    code in PLAYER_ONE_KEYS.move ||
    code in PLAYER_TWO_KEYS.move ||
    code === "Space" ||
    digitOf(code) !== undefined ||
    functionKeyOf(code) !== undefined ||
    LOW_ROW.includes(code)
  );
}
