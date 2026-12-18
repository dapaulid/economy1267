import { Chores } from "../ai/chores";
import { ClaudyBrain } from "../ai/claudy-brain";
import { ComputerBrain } from "../ai/computer-brain";
import { PERSONALITIES, PRODUCTION_STEPS } from "../ai/personality";
import { Pathfinder } from "../ai/pathfinder";
import { WorkerBrain } from "../ai/worker-brain";
import type { Sound } from "../audio/sound";
import { Color, Glyph } from "../core/charset";
import { shuffle, type Random } from "../util/random";
import { Actions, type ActionHooks } from "./actions";
import { Builder } from "./builder";
import { Placement } from "./placement";
import { ProgressWatch } from "./progress";
import { tickSties } from "./sty";
import { Player, START_POSITIONS, Worker, type Unit } from "./units";
import { World } from "./world";

/** Was beim Start einer Partie festgelegt wird. */
export interface GameOptions {
  /** Spielfeld-Nummer. Dieselbe Nummer ergibt dieselbe Karte. */
  seed: number;
  /** Wer wird vom Computer gesteuert? (Spieler 1, Spieler 2) */
  computerControlled: readonly [boolean, boolean];
  /** Geheimer "1998-Modus": Spieler 2 baut sein Haus fast umsonst. */
  cheat1998: boolean;
  /** Zufallsquelle für alles, was nicht aus der Spielfeld-Nummer kommt. Standard: `Math.random`. */
  random?: Random;
  /** Dieser Spieler (0 oder 1) wird von Claudy gesteuert statt von einem der Charaktere, falls er computergesteuert ist. */
  claudy?: 0 | 1 | null;
}

/**
 * Eine Partie. Die Klasse setzt die Teile zusammen (Welt, Bauen, Aktionen, Wegsuche,
 * KI) und treibt sie an: Mit update(dt) vergeht Spielzeit.
 *
 * Die Spielzeit läuft nur in update(). Pause heisst deshalb schlicht: update()
 * nicht aufrufen. Nichts muss verschoben werden, und Tests können beliebig
 * schnell durchlaufen.
 */
export class Game implements ActionHooks {
  readonly world: World;
  readonly placement: Placement;
  readonly builder: Builder;
  readonly actions: Actions;
  readonly pathfinder: Pathfinder;
  readonly chores: Chores;
  readonly progress: ProgressWatch;

  /** Anzahl der Spielschritte (update-Aufrufe) seit dem Start. Nur zur Anzeige. */
  ticks = 0;

  /** Der Gewinner, sobald es einen gibt. Danach vergeht keine Spielzeit mehr. */
  winner: Player | null = null;

  constructor(
    readonly options: GameOptions,
    sound: Sound,
  ) {
    this.world = new World(sound, options.random ?? Math.random);
    this.placement = new Placement(this.world);
    this.builder = new Builder(this.world, this.placement, { cheat1998: options.cheat1998 });
    this.actions = new Actions(this.world, this.builder, this);
    this.pathfinder = new Pathfinder(this.world, this.actions);
    this.chores = new Chores(this);
    this.progress = new ProgressWatch(this.world);

    this.world.generate(options.seed);
    this.createPlayers();
  }

  /** Spieler auf die Startfelder stellen. Computerspieler bekommen Charakter und Bauplan. */
  private createPlayers(): void {
    const { world } = this;
    for (const start of START_POSITIONS) {
      const player = new Player(world.players.length, start.color, start.row, start.col, [...start.dir]);
      world.players.push(player);
      world.screen.put(player.row, player.col, Glyph.SMILEY, player.color, Color.GREEN);
    }

    // Reihenfolge der Zufallsaufrufe ist Teil des Spielverhaltens: erst die Charaktere,
    // dann pro Spieler (auch für Menschen) die Bauabfolge.
    const personalities = shuffle(PERSONALITIES, world.random);
    for (const player of world.players) {
      const order = shuffle(PRODUCTION_STEPS, world.random);
      if (!this.options.computerControlled[player.index]) continue;
      // Claudy bekommt trotzdem ihren Teil des Zufalls (oben), so bleibt der Gegner derselbe wie ohne sie
      player.brain = this.options.claudy === player.index
        ? new ClaudyBrain(this, player, order)
        : new ComputerBrain(this, player, personalities[player.index], order);
    }
  }

  // ---- Zeit ---------------------------------------------------------------

  /** Lässt `dt` Millisekunden Spielzeit vergehen. */
  update(dt: number): void {
    if (this.winner) return;
    const { world } = this;
    this.ticks++;
    world.time += dt;

    this.growSaplings();
    tickSties(world);
    this.checkWonders(dt);
    for (const unit of world.units) this.actions.advanceWork(unit);

    if (!this.winner) {
      // Absichtlich `for...of` auf der lebenden Liste: Ein neu eingezogener Arbeiter denkt sofort mit.
      for (const worker of world.workers) this.think(worker);
      for (const player of world.players) this.think(player);
    }
    this.refreshPlayerGlyphs();
    this.progress.update();
  }

  /** Ruft das Gehirn einer Figur auf, wenn sie dran und nicht beschäftigt ist. */
  private think(unit: Unit): void {
    const brain = unit.brain;
    if (!brain || this.winner || unit.work || this.world.time < unit.nextThink) return;
    unit.nextThink = this.world.time + brain.interval;
    brain.think();
  }

  /** Setzlinge werden nach einer Weile zu Bäumen. */
  private growSaplings(): void {
    const { world } = this;
    for (let i = world.saplings.length - 1; i >= 0; i--) {
      const sapling = world.saplings[i];
      if (world.time < sapling.readyAt) continue;
      const cell = world.screen.get(sapling.row, sapling.col);
      if (cell?.ch === Glyph.SAPLING) {
        world.screen.put(sapling.row, sapling.col, Glyph.TREE, Color.LIGHT_GREEN, Color.GREEN);
      }
      world.saplings.splice(i, 1);
    }
  }

  /**
   * Prüft die Weltwunder: Ist ein Tor weg (aufgebrochen), steht der Countdown still, bis alle wieder
   * heil sind. Er läuft dann weiter, beginnt nicht von vorn. Wer ihn zu Ende laufen lässt, gewinnt.
   */
  private checkWonders(dt: number): void {
    const { world } = this;
    for (const wonder of world.wonders) {
      // Ein Tor gilt auch als heil, solange jemand darin steht (unter der Figur liegt das Tor noch)
      wonder.intact = wonder.gates.every((g) => {
        const cell = world.screen.get(g.row, g.col);
        return cell?.ch === Glyph.GATE || world.units.some((u) => u.row === g.row && u.col === g.col && u.under);
      });
      if (!wonder.intact) continue;
      wonder.remaining -= dt;
      if (wonder.remaining <= 0) {
        this.winner = wonder.owner;
        return;
      }
    }
  }

  /** Das Zeichen des Spielers neu zeichnen: sichtbar, ausser er ist gerade in einem Gebäude. */
  private refreshPlayerGlyphs(): void {
    const { world } = this;
    for (const p of world.players) {
      const cell = world.screen.get(p.row, p.col);
      if (cell && (cell.ch === Glyph.SMILEY || cell.ch === Glyph.SPACE)) {
        world.screen.put(p.row, p.col, p.hideUntil > world.time ? Glyph.SPACE : Glyph.SMILEY, p.color, Color.GREEN);
      }
    }
  }

  // ---- Ereignisse ---------------------------------------------------------

  /** Ein Haus hat eine Wurst bekommen: Ein Arbeiter zieht ein. */
  houseFed(unit: Unit): void {
    const { world } = this;
    const boss = unit.boss;
    const at = world.near(unit.row, unit.col);
    if (!at) return;
    const worker = new Worker(boss, at[0], at[1]);
    worker.brain = new WorkerBrain(this, worker);
    world.workers.push(worker);
    world.screen.put(at[0], at[1], Glyph.HAPPY_FACE, boss.color, Color.GREEN);
    world.sound.beep(800, 0.2);
    world.sound.beep(1000, 0.3, 0.2);
  }
}
