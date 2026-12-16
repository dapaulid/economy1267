import { TIMING } from "../config";
import { pick } from "../util/random";
import { Tiles } from "./tiles";
import type { World } from "./world";

/**
 * Ein fertiger Schweinestall. Gemerkt wird nur, wo er steht und wann das nächste Schwein
 * einen Schritt macht oder herauskommt. Die Schweine selbst sind wie alles andere Zeichen
 * auf dem Bildschirm (☻ hellrot im Gehege).
 */
export interface Sty {
  /** Zeile und Spalte des Eingangs (der unsichtbare Türbuchstabe). */
  row: number;
  col: number;
  /** Wann das nächste Schwein im Gehege einen Schritt macht (Spielzeit). */
  nextStep: number;
  /** Wann das nächste Schwein herauskommt, oder null, solange noch zu wenige im Gehege sind. */
  nextRelease: number | null;
}

const STEPS: readonly (readonly [number, number])[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** Das Gehege ist die Fläche rechts der Tür: zwei Zeilen über dem Eingang, drei Spalten (die vierte ist der Zaun). */
export function penCells(sty: Sty): [number, number][] {
  const cells: [number, number][] = [];
  for (let y = sty.row - 2; y < sty.row; y++) for (let x = sty.col + 2; x < sty.col + 5; x++) cells.push([y, x]);
  return cells;
}

/** Neben dem Eingang, wo ein fertiges Schwein erscheint. Das Feld direkt vor der Tür bleibt frei, sonst käme niemand hinein. */
function exits(sty: Sty): [number, number][] {
  return [[sty.row + 1, sty.col + 1], [sty.row + 1, sty.col - 1], [sty.row + 2, sty.col]];
}

/** Meldet einen neuen Stall an. */
export function registerSty(world: World, row: number, col: number): void {
  world.sties.push({ row, col, nextStep: world.time + TIMING.PIG_STEP, nextRelease: null });
}

/**
 * Lässt das Leben im Stall weitergehen: Die Schweine im Gehege laufen umher, und sobald sich
 * genug angesammelt haben, kommt von Zeit zu Zeit eins heraus (es ist ein Gegenstand wie vorher, nur eben nicht mehr im Zaun zu holen).
 * Wird bei jedem Spielschritt aufgerufen. Der Zufall kommt aus `world.random`.
 */
export function tickSties(world: World): void {
  const { screen } = world;
  for (const sty of world.sties) {
    const pigs = penCells(sty).filter(([y, x]) => {
      const cell = screen.get(y, x);
      return cell !== undefined && Tiles.itemAt(cell) === "Schwein";
    });

    // Erst wenn sich genug Schweine angesammelt haben, wird eines "fertig" (nach zufälliger Zeit)
    if (pigs.length < TIMING.PIGS_NEEDED) {
      sty.nextRelease = null;
    } else if (sty.nextRelease === null) {
      const span = TIMING.PIG_RIPEN_MAX - TIMING.PIG_RIPEN_MIN;
      sty.nextRelease = world.time + TIMING.PIG_RIPEN_MIN + Math.floor(world.random() * span);
    }

    if (world.time >= sty.nextStep) {
      sty.nextStep = world.time + TIMING.PIG_STEP;
      if (pigs.length > 0) {
        const [y, x] = pick(pigs, world.random);
        const [dy, dx] = pick(STEPS, world.random);
        const inside = penCells(sty).some(([cy, cx]) => cy === y + dy && cx === x + dx);
        if (inside && world.free(y + dy, x + dx)) {
          screen.grass(y, x);
          world.putItem(y + dy, x + dx, "Schwein");
        }
      }
    }

    if (sty.nextRelease !== null && world.time >= sty.nextRelease) {
      const out = exits(sty).find(([y, x]) => world.free(y, x));
      if (out) {
        // Ein Schwein aus dem Gehege holen (das erste, das da steht) und neben die Tür stellen
        const [y, x] = pigs[0];
        screen.grass(y, x);
        world.putItem(out[0], out[1], "Schwein");
        sty.nextRelease = null; // im nächsten Schritt neu ausgewürfelt, falls noch genug Schweine da sind
      }
    }
  }
}
