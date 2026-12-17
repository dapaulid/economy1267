import { TIMING } from "../config";
import type { Unit } from "./units";
import type { World } from "./world";

/**
 * Merkt sich pro Figur, wann sie zuletzt etwas Sinnvolles geschafft hat. Nur Beobachtung:
 * Die Klasse verändert nichts am Spiel.
 *
 * "Fortschritt" heisst: Last, Arbeit, Baustelle (oder deren Lieferstand), Häuser, Förstereien
 * oder Zahl der Weltwunder haben sich geändert. Blosses Laufen zählt nicht, sonst fiele nicht
 * auf, wenn eine Figur ewig denselben Gegenstand hin und her trägt.
 */
export class ProgressWatch {
  private readonly last = new Map<Unit, { signature: string; since: number }>();
  /** Die letzten Positionswechsel jeder Figur (Zeit und Feld), nur so weit zurück, wie man sie braucht. */
  private readonly trails = new Map<Unit, { at: number; moves: { time: number; cell: number }[] }>();

  constructor(private readonly world: World) {}

  /** Nach jedem Spielschritt aufrufen. */
  update(): void {
    const { world } = this;
    for (const unit of world.units) {
      const boss = unit.boss;
      const site = boss.site ? `${boss.site.building}:${boss.site.delivered.length}` : "-";
      const signature = [unit.item, unit.work?.key ?? "", site, boss.points, boss.forests, world.wonders.length].join("|");
      const seen = this.last.get(unit);
      if (!seen || seen.signature !== signature) this.last.set(unit, { signature, since: world.time });

      const cell = unit.row * 100 + unit.col;
      const trail = this.trails.get(unit) ?? { at: cell, moves: [] };
      this.trails.set(unit, trail);
      if (cell !== trail.at) {
        trail.at = cell;
        trail.moves.push({ time: world.time, cell });
      }
      while (trail.moves.length > 0 && trail.moves[0].time < world.time - TIMING.SHUFFLE_WINDOW) trail.moves.shift();
    }
  }

  /**
   * Pendelt die Figur? Sie bewegt sich viel (mehrere Schritte im letzten Zeitfenster), besucht aber
   * nur wenige verschiedene Felder und hat in dieser Zeit nichts geschafft. So sieht ein gegenseitiges
   * Ausweichen aus. Ein langer Weg besucht dagegen viele verschiedene Felder.
   */
  isShuffling(unit: Unit): boolean {
    const trail = this.trails.get(unit);
    if (!trail || trail.moves.length < TIMING.SHUFFLE_MOVES) return false;
    if (this.idleFor(unit) < TIMING.SHUFFLE_WINDOW) return false;
    return new Set(trail.moves.map((m) => m.cell)).size <= TIMING.SHUFFLE_CELLS;
  }

  /** Wie viele Millisekunden Spielzeit die Figur schon ohne Fortschritt ist. */
  idleFor(unit: Unit): number {
    const seen = this.last.get(unit);
    return seen ? this.world.time - seen.since : 0;
  }
}
