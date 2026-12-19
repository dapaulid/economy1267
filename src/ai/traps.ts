import { FIELD } from "../config";
import { Glyph } from "../core/charset";
import type { World } from "../game/world";

/**
 * Erkennt Fallen: Felder, aus denen ein einzelner Stein (oder eine Figur) einen nicht mehr herauslässt.
 *
 * Wer etwas trägt, kann nichts aufheben, und ablegen geht nur auf ein freies Feld daneben. Steht man in
 * einer Nische und jemand legt einen Stein in den Ausgang, kommt man nie mehr heraus. Das ist eine
 * erlaubte Taktik (Entscheid Dani, docs/claudy.md), also muss sich die KI selbst davor hüten.
 *
 * Ein Feld ist eine Falle, wenn ein einziges gesperrtes Feld in der Nähe es vom Rest der Karte abschneidet,
 * bis auf eine kleine Tasche (weniger als `POCKET` Felder). Wie gross "der Rest" ist, zählt nicht: Ab
 * `POCKET` Feldern gibt es genug Platz zum Ablegen und Ausweichen.
 */

/** Ab so vielen erreichbaren Feldern ist man nicht eingesperrt. */
const POCKET = 40;
/** Nur Sperren so nah am Feld zählen (in Schritten): Der Gegner muss sie ja schnell legen können. */
const CUT_DEPTH = 6;

const STRIDE = 100;
const BOARD = 30 * STRIDE;
const seen = new Uint32Array(BOARD);
const queue = new Int32Array(BOARD);
const depthOf = new Int8Array(BOARD);
let stamp = 0;

/** Begehbar für die Frage "komme ich hier heraus?": frei oder von einer Figur besetzt (die geht wieder weg). */
function passable(world: World, row: number, col: number): boolean {
  if (row < FIELD.top || row > FIELD.bottom || col < FIELD.left || col > FIELD.right) return false;
  const cell = world.screen.get(row, col);
  if (!cell || cell.lock) return false;
  return cell.ch === Glyph.SPACE || cell.ch === Glyph.HAPPY_FACE || cell.ch === Glyph.SMILEY;
}

const STEPS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

/**
 * Wie viele Felder sind von (row, col) aus erreichbar, ohne über `cut` zu gehen? Zählt höchstens bis
 * `POCKET`. Das Startfeld zählt immer als begehbar (dort liegt z.B. die Ware, die man holen will).
 * Mit `cuts` sammelt es zugleich die Felder bis `CUT_DEPTH` Schritte, die als Sperre in Frage kommen.
 */
function region(world: World, row: number, col: number, cut: number, cuts?: number[]): number {
  stamp++;
  let head = 0;
  let tail = 0;
  const start = row * STRIDE + col;
  seen[start] = stamp;
  queue[tail] = start;
  depthOf[tail++] = 0;
  while (head < tail && tail < POCKET) {
    const at = queue[head];
    const depth = depthOf[head++];
    const y0 = Math.floor(at / STRIDE);
    const x0 = at - y0 * STRIDE;
    for (const [dy, dx] of STEPS) {
      const y = y0 + dy;
      const x = x0 + dx;
      const key = y * STRIDE + x;
      if (key === cut || seen[key] === stamp || !passable(world, y, x)) continue;
      seen[key] = stamp;
      if (cuts && depth + 1 <= CUT_DEPTH) cuts.push(key);
      queue[tail] = key;
      depthOf[tail++] = depth + 1;
    }
  }
  return tail;
}

/** Sperrt ein einziges Feld in der Nähe (row, col) in einer kleinen Tasche ein? */
export function isTrap(world: World, row: number, col: number): boolean {
  const cuts: number[] = [];
  if (region(world, row, col, -1, cuts) < POCKET) return true; // schon jetzt eng umschlossen
  return cuts.some((cut) => region(world, row, col, cut) < POCKET);
}

/**
 * Die Tasche, in der (row, col) eingeschlossen ist: alle von dort erreichbaren Felder, wenn es weniger als
 * `POCKET` sind, sonst null (nicht eingeschlossen). Felder als `Zeile * 100 + Spalte`.
 */
export function pocketAt(world: World, row: number, col: number): Set<number> | null {
  const size = region(world, row, col, -1);
  if (size >= POCKET) return null;
  const cells = new Set<number>();
  for (let i = 0; i < size; i++) cells.add(queue[i]);
  return cells;
}
