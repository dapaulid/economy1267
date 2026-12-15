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
    }
  }

  /** Wie viele Millisekunden Spielzeit die Figur schon ohne Fortschritt ist. */
  idleFor(unit: Unit): number {
    const seen = this.last.get(unit);
    return seen ? this.world.time - seen.since : 0;
  }
}
