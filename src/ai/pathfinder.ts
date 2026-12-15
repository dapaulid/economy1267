import { Glyph } from "../core/charset";
import type { CellMatch } from "../core/screen";
import type { Actions } from "../game/actions";
import type { Unit } from "../game/units";
import type { World } from "../game/world";
import { FIELD } from "../config";

/** Die vier Richtungen. Die Reihenfolge entscheidet, welchen Weg die Suche bei Gleichstand wählt. */
export const DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
];

/** Was geschieht, sobald die Figur neben dem Ziel angekommen ist? */
type Arrival =
  | { kind: "enter" } // ins Ziel laufen: aufheben oder Gebäude betreten
  | { kind: "work" } // zum Ziel drehen und die Aktionstaste drücken
  | { kind: "callback"; run: (row: number, col: number) => void };

/**
 * Wegsuche für Computerspieler und Arbeiter.
 *
 * Das ist die Antwort auf die Frage, wie man einer Figur beibringt, selbständig
 * zu laufen: eine Breitensuche (BFS). Sie startet bei der Figur, schaut reihum in
 * alle vier Richtungen und merkt sich bei jedem erreichten Feld, welchen ersten
 * Schritt man dafür gehen musste. Das erste Feld, das zum Ziel passt, gewinnt, und
 * die Figur geht genau diesen ersten Schritt. Beim nächsten Gedanken wiederholt sich
 * das, bis sie neben dem Ziel steht.
 */
export class Pathfinder {
  constructor(
    private readonly world: World,
    private readonly actions: Actions,
  ) {}

  /** Läuft zum nächsten passenden Feld und betritt es (Gegenstand aufheben, Tür benutzen). */
  approach(unit: Unit, match: CellMatch): boolean {
    return this.search(unit, match, { kind: "enter" });
  }

  /** Läuft neben das nächste passende Feld und bearbeitet es (Baum fällen, Stein hauen ...). */
  work(unit: Unit, match: CellMatch): boolean {
    return this.search(unit, match, { kind: "work" });
  }

  /** Läuft neben das nächste passende Feld und ruft dort `run` auf. */
  thenDo(unit: Unit, match: CellMatch, run: (row: number, col: number) => void): boolean {
    return this.search(unit, match, { kind: "callback", run });
  }

  /**
   * Breitensuche. Begehbar sind nur freie Felder. Das Ziel selbst darf ein
   * Hindernis sein (Baum, Tür, Gegenstand), es wird nur daneben angesteuert.
   * Liefert false, wenn es nichts Passendes gibt oder es nicht erreichbar ist.
   */
  private search(unit: Unit, match: CellMatch, arrival: Arrival): boolean {
    const { screen } = this.world;
    const seen = new Set<number>();
    const queue: { row: number; col: number; first: readonly [number, number] | null }[] = [
      { row: unit.row, col: unit.col, first: null },
    ];

    for (const { row, col, first } of queue) {
      for (const dir of DIRECTIONS) {
        const y = row + dir[0];
        const x = col + dir[1];
        if (y < FIELD.top || y > FIELD.bottom || x < FIELD.left || x > FIELD.right) continue;
        const cell = screen.get(y, x);
        if (!cell) continue;

        if (match(cell, y, x)) {
          if (first) {
            this.actions.move(unit, first[0], first[1]); // noch nicht da: ersten Schritt gehen
          } else if (arrival.kind === "callback") {
            unit.dir = [dir[0], dir[1]];
            arrival.run(y, x);
          } else {
            this.actions.move(unit, dir[0], dir[1]); // zum Ziel drehen, ggf. betreten
            if (arrival.kind === "work") this.actions.act(unit);
          }
          return true;
        }
        const key = y * 100 + x;
        if (cell.ch === Glyph.SPACE && !cell.lock && !seen.has(key)) {
          seen.add(key);
          queue.push({ row: y, col: x, first: first ?? dir });
        }
      }
    }
    return false;
  }
}
