import { Color, Glyph } from "../core/charset";
import type { Screen } from "../core/screen";
import { COLS, FIELD } from "../config";
import { Rng } from "../util/rng";

/** Metall, das ein brauner Berg führt. */
export type Metal = "Gold" | "Eisen";

/** Eine Erzader. Jeder braune Berg führt entweder Gold oder Eisen. */
export interface Vein {
  /** Nummer des Bergs. */
  id: number;
  metal: Metal;
}

/** Schlüssel einer Zelle in der Adern-Tabelle. */
export const veinKey = (row: number, col: number): number => row * 100 + col;

/** Zeichnet Rahmen und leeres Grün (wie die Prozedur "Rahmen" im Original). */
export function drawFrame(screen: Screen): void {
  screen.text(1, 1, "╔" + "═".repeat(COLS - 2) + "╗", Color.DARK_GRAY, Color.BROWN);
  screen.text(20, 1, "╚" + "═".repeat(COLS - 2) + "╝", Color.DARK_GRAY, Color.BROWN);
  for (let r = FIELD.top; r <= FIELD.bottom; r++) {
    screen.text(r, 1, "║", Color.DARK_GRAY, Color.BROWN);
    screen.text(r, COLS, "║", Color.DARK_GRAY, Color.BROWN);
    for (let c = FIELD.left; c <= FIELD.right; c++) screen.grass(r, c);
  }
}

/**
 * Erzeugt eine zufällige Karte (Wald, Felsen, Berge, Teich) aus einer Spielfeld-Nummer.
 * Gibt die versteckten Erzadern zurück. Dem Berg sieht man sein Metall nicht an.
 */
export function generateTerrain(screen: Screen, seed: number): Map<number, Vein> {
  const rng = new Rng(seed);
  const veins = new Map<number, Vein>();
  screen.clear();
  drawFrame(screen);

  // 100 Bäume
  for (let i = 0; i < 100; i++) {
    const row = rng.int(18) + 2;
    const col = rng.int(78) + 2;
    screen.put(row, col, Glyph.TREE, Color.LIGHT_GREEN, Color.GREEN);
  }

  // je 10 graue Felsen (Stein) und braune Berge (Erz oder Gold)
  const mountains: [fg: number, top: string, bottom: string][] = [
    [Color.DARK_GRAY, "▄▄ ▄▄", "▀████▀▀"],
    [Color.BROWN, "▄▄██▄", "▀██▀▀█▀"],
  ];
  for (const [fg, top, bottom] of mountains) {
    for (let id = 0; id < 10; id++) {
      const row = rng.int(16) + 3;
      const col = rng.int(72) + 3;
      screen.text(row, col, top, fg, Color.GREEN);
      screen.text(row + 1, col - 1, bottom, fg, Color.GREEN);
      if (fg === Color.BROWN) {
        // Gerade Nummern führen Eisen, ungerade Gold. Jede nicht leere Zelle im
        // Umkreis des Bergs gehört zu seiner Ader.
        for (let y = row; y < row + 2; y++) {
          for (let x = col - 1; x < col + 7; x++) {
            if (screen.get(y, x)?.ch !== Glyph.SPACE) {
              veins.set(veinKey(y, x), { id, metal: id % 2 ? "Gold" : "Eisen" });
            }
          }
        }
      }
    }
  }

  // ein Teich am rechten Rand
  const row = rng.int(16) + 3;
  const col = rng.int(12) + 62;
  screen.text(row, col, "▄██▄█▀▄", Color.BLUE, Color.GREEN);
  screen.text(row + 1, col + 1, "▀▀▀", Color.BLUE, Color.GREEN);

  return veins;
}

/** So viele Diamanten sind auf jeder Karte versteckt (docs/wonder-diamonds.md). */
export const DIAMONDS = 2;

/**
 * Wählt die Felder der versteckten Diamanten: verschiedene Felder brauner Berge. Ein eigener Zufall aus
 * der Spielfeld-Nummer, nach dem Gelände: So bleiben die Karten gleich, und der Zufall der Partie
 * (`world.random`) wird nicht angetastet. Gleiche Spielfeld-Nummer, gleiche Diamanten.
 */
export function hideDiamonds(screen: Screen, veins: ReadonlyMap<number, Vein>, seed: number): number[] {
  const rng = new Rng(seed * 31 + 7);
  // Nur Felder, die am Ende noch Berg sind (der Teich kann einen Berg überdecken)
  const cells = [...veins.keys()].filter((key) => {
    const cell = screen.get(Math.floor(key / 100), key % 100);
    return cell?.fg === Color.BROWN && cell.ch !== Glyph.SPACE;
  });
  const chosen: number[] = [];
  while (chosen.length < DIAMONDS && cells.length > 0) chosen.push(cells.splice(rng.int(cells.length), 1)[0]);
  return chosen;
}
