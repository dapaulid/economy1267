import { TIMING } from "../config";
import type { Unit } from "./units";
import type { World } from "./world";

/** Woran man Fortschritt erkennt, dazu seit wann alles gleich ist. */
export interface Snapshot {
  item: string;
  work: string;
  /** Gebäude der Baustelle des Chefs, -1 ohne Baustelle. */
  site: number;
  /** Gelieferte Teile der Baustelle, -1 ohne Baustelle. */
  delivered: number;
  points: number;
  forests: number;
  wonders: number;
  since: number;
}

/** Was sich die Beobachtung zu einer Figur merkt, als reine Daten (zum Speichern). */
export interface ProgressState {
  last: Snapshot | null;
  trail: { at: number; moves: { time: number; cell: number }[] } | null;
}

/**
 * Merkt sich pro Figur, wann sie zuletzt etwas Sinnvolles geschafft hat. Nur Beobachtung:
 * Die Klasse verändert nichts am Spiel.
 *
 * "Fortschritt" heisst: Last, Arbeit, Baustelle (oder deren Lieferstand), Häuser, Förstereien
 * oder Zahl der Weltwunder haben sich geändert. Blosses Laufen zählt nicht, sonst fiele nicht
 * auf, wenn eine Figur ewig denselben Gegenstand hin und her trägt.
 */
export class ProgressWatch {
  private readonly last = new Map<Unit, Snapshot>();
  /** Die letzten Positionswechsel jeder Figur (Zeit und Feld), nur so weit zurück, wie man sie braucht. */
  private readonly trails = new Map<Unit, { at: number; moves: { time: number; cell: number }[] }>();

  constructor(private readonly world: World) {}

  /** Das Gedächtnis als Daten, pro Figur (Reihenfolge von `world.units`). */
  save(): ProgressState[] {
    return this.world.units.map((unit) => {
      const last = this.last.get(unit);
      const trail = this.trails.get(unit);
      return {
        last: last ? { ...last } : null,
        trail: trail ? { at: trail.at, moves: trail.moves.map((m) => ({ ...m })) } : null,
      };
    });
  }

  /** Setzt das Gedächtnis aus gespeicherten Daten. */
  load(states: readonly ProgressState[]): void {
    this.last.clear();
    this.trails.clear();
    this.world.units.forEach((unit, i) => {
      const state = states[i];
      if (state?.last) this.last.set(unit, { ...state.last });
      if (state?.trail) this.trails.set(unit, { at: state.trail.at, moves: state.trail.moves.map((m) => ({ ...m })) });
    });
  }

  /** Nach jedem Spielschritt aufrufen. */
  update(): void {
    const { world } = this;
    for (const unit of world.units) {
      // Feld für Feld vergleichen und den Eintrag weiterverwenden: Das läuft in jedem Spielschritt für
      // jede Figur. (Früher wurde dafür jedes Mal ein Text zusammengesetzt und verglichen.)
      const boss = unit.boss;
      const item = unit.item ?? "";
      const work = unit.work?.key ?? "";
      const site = boss.site ? boss.site.building : -1;
      const delivered = boss.site ? boss.site.delivered.length : -1;
      const wonders = world.wonders.reduce((n, w) => n + 1 + w.value, 0); // ein neues Weltwunder, oder Wurst, Gold, Diamant darin
      const seen = this.last.get(unit);
      if (!seen) {
        this.last.set(unit, { item, work, site, delivered, points: boss.points, forests: boss.forests, wonders, since: world.time });
      } else if (
        seen.item !== item || seen.work !== work || seen.site !== site || seen.delivered !== delivered ||
        seen.points !== boss.points || seen.forests !== boss.forests || seen.wonders !== wonders
      ) {
        seen.item = item;
        seen.work = work;
        seen.site = site;
        seen.delivered = delivered;
        seen.points = boss.points;
        seen.forests = boss.forests;
        seen.wonders = wonders;
        seen.since = world.time;
      }

      const cell = unit.row * 100 + unit.col;
      let trail = this.trails.get(unit);
      if (!trail) this.trails.set(unit, (trail = { at: cell, moves: [] }));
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
