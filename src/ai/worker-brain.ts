import { TIMING } from "../config";
import type { Game } from "../game/game";
import type { Worker } from "../game/units";
import { AiBrain } from "./ai-brain";
import { isItem, isStoneRock, isTree } from "./predicates";

/** Ab so vielen Bäumen auf der Karte pflanzen die Förster nicht weiter. */
const FOREST_LIMIT = 80;
/** So viel Holz und Stein legen Arbeiter ohne Baustelle als Vorrat bereit. Kein Kahlschlag. */
const STOCK_LIMIT = 8;

/**
 * Der Arbeiter. Er tut, was seinen Spieler am meisten entlastet:
 *
 * 1. Förster (so viele wie Förstereien): Wasser holen und Setzlinge pflanzen.
 * 2. Gibt es eine Baustelle, Material dorthin liefern.
 * 3. Sonst einen kleinen Vorrat an Holz und Stein anlegen.
 */
export class WorkerBrain extends AiBrain {
  readonly interval = TIMING.WORKER_STEP;

  constructor(
    game: Game,
    private readonly worker: Worker,
  ) {
    super(game, worker);
  }

  protected decide(): void {
    const { world, chores, pathfinder, actions } = this.game;
    const worker = this.worker;
    const owner = worker.owner;

    if (
      this.isForester() &&
      (world.screen.count(isTree) < FOREST_LIMIT || worker.item === "Setzling") &&
      chores.forestry(worker)
    ) {
      this.intent = "Förster: Wald pflanzen";
      return;
    }
    if (owner.site && chores.supply(worker, owner.site)) {
      this.intent = "Baustelle beliefern";
      return;
    }
    if (worker.item) {
      this.intent = "Last ablegen";
      return actions.putDown(worker);
    }

    const stock = [
      ["Holz", isTree],
      ["Stein", isStoneRock],
    ] as const;
    for (const [item, source] of stock) {
      if (world.screen.count(isItem(item)) < STOCK_LIMIT && pathfinder.work(worker, source)) {
        this.intent = `Vorrat: ${item} sammeln`;
        return;
      }
    }
    this.intent = "nichts zu tun";
  }

  /** Die ersten Arbeiter eines Spielers sind Förster, so viele wie er Förstereien hat. */
  private isForester(): boolean {
    const mine = this.game.world.workers.filter((w) => w.owner === this.worker.owner);
    return mine.indexOf(this.worker) < this.worker.owner.forests;
  }
}
