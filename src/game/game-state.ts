import type { AiBrainState } from "../ai/ai-brain";
import { ClaudyBrain, type ClaudyBrainState } from "../ai/claudy-brain";
import { ComputerBrain, type ComputerBrainState } from "../ai/computer-brain";
import type { Target } from "../ai/pathfinder";
import { PERSONALITIES } from "../ai/personality";
import { WorkerBrain } from "../ai/worker-brain";
import type { Sound } from "../audio/sound";
import { COLS, ROWS } from "../config";
import type { Cell, Screen } from "../core/screen";
import { Rng } from "../util/rng";
import { ConstructionSite, type CellPos, type Material, type Plot } from "./construction-site";
import { Game } from "./game";
import type { ProgressState } from "./progress";
import type { Sapling } from "./world";
import type { Sty } from "./sty";
import type { HeldItem } from "./tiles";
import { Worker, type SpaceWanted, type Unit, type WorkOutcome } from "./units";
import { Wonder, type GatePos } from "./wonder";
import type { Metal } from "./world-generator";

/**
 * Ein Spielstand als reine Daten: nur Zahlen, Texte, Listen und Objekte ohne Methoden, damit er sich als
 * JSON speichern lässt. `saveGame` macht ihn aus einer laufenden Partie, `loadGame` macht daraus wieder
 * eine, die genau gleich weiterläuft (gleicher Zufall, gleiches KI-Gedächtnis).
 *
 * Verweise zwischen Objekten (wem gehört ein Arbeiter, welches Weltwunder hat wer) stehen hier als
 * Nummern: Figuren nach ihrer Stelle in `world.units` (erst die Spieler, dann die Arbeiter), Grundrisse
 * nach ihrer Stelle in `world.plots`. Im laufenden Spiel bleiben es echte Verweise, übersetzt wird nur hier.
 *
 * Nicht gespeichert wird, was sich aus der Spielfeld-Nummer ergibt (Erzadern) oder nur Zwischenspeicher
 * ist (Zählungen des Bildschirms, Wegsuche). Wer neuen Zustand einführt, muss ihn hier ergänzen. Der
 * Rundlauf-Test in `scripts/checks.ts` fällt auf, wenn etwas fehlt, das das Spiel beeinflusst.
 */
export interface GameState {
  /** Version des Formats. Ändert sich der Aufbau, wird sie erhöht. */
  v: 1;
  options: { seed: number; computerControlled: [boolean, boolean]; cheat1998: boolean; claudy: 0 | 1 | null };
  /** Zustand des Zufallsgenerators, null wenn die Partie `Math.random` benutzt (dann nicht nachspielbar). */
  random: number | null;
  time: number;
  ticks: number;
  /** Nummer des Siegers, null solange es keinen gibt. */
  winner: number | null;
  screen: ScreenState;
  plots: Plot[];
  players: PlayerState[];
  workers: WorkerState[];
  saplings: Sapling[];
  wonders: WonderState[];
  sties: Sty[];
  /** Angeschlagene Adern: Bergnummer und Metall. */
  discovered: [number, Metal][];
  /** Felder der noch versteckten Diamanten (`veinKey`). */
  diamonds: number[];
  /** Zuletzt angesteuertes Zielfeld jeder Figur (Reihenfolge wie `world.units`). */
  targets: (Target | null)[];
  /** Fortschrittsbeobachtung jeder Figur (Reihenfolge wie `world.units`). */
  progress: ProgressState[];
}

/** Eine Zelle: Zeichen, Vordergrund, Hintergrund, gesperrt (1) oder nicht (0). */
export type CellState = [ch: number, fg: number, bg: number, lock: 0 | 1];

/**
 * Der ganze Bildschirm (25 x 80), Zeile für Zeile. `palette` enthält jede vorkommende Zelle einmal,
 * `runs` abwechselnd die Nummer in der Palette und wie oft sie hintereinander vorkommt (Lauflänge).
 * Gras, Wald und Gebäudeteile wiederholen sich stark, so bleiben es ein paar hundert Zahlen.
 */
export interface ScreenState {
  palette: CellState[];
  runs: number[];
}

export interface WorkState {
  row: number;
  col: number;
  cell: CellState;
  ticks: number;
  outcome: WorkOutcome;
  progress: number;
  nextAt: number;
}

interface UnitState {
  row: number;
  col: number;
  dir: [number, number];
  item: HeldItem | null;
  under: CellState | null;
  work: WorkState | null;
  hideUntil: number;
  nextThink: number;
}

export interface SiteState {
  building: number;
  row: number;
  col: number;
  cells: CellPos[];
  /** Nummer des Grundrisses in `plots`. */
  plot: number;
  needs: Record<Material, number>;
  delivered: Material[];
}

export interface PlayerState extends UnitState {
  points: number;
  forests: number;
  castle: boolean;
  site: SiteState | null;
  spaceWanted: SpaceWanted | null;
  /** Gedächtnis des Computerspielers (welches Gehirn: `kind`), null bei einem Menschen. */
  brain: ({ kind: "computer" } & ComputerBrainState) | ({ kind: "claudy" } & ClaudyBrainState) | null;
}

export interface WorkerState extends UnitState {
  /** Nummer des Spielers, dem der Arbeiter gehört. */
  owner: number;
  brain: AiBrainState;
}

export interface WonderState {
  owner: number;
  gates: GatePos[];
  row: number;
  col: number;
  /** So viele Gäste sind satt (Würste). */
  sausages: number;
  gold: number;
  /** Diamant im Dach? */
  diamond: boolean;
  intact: boolean;
}

// ---- Speichern ---------------------------------------------------------------------

/** Macht aus einer laufenden Partie einen Spielstand. Die Partie bleibt unverändert. */
export function saveGame(game: Game): GameState {
  const { world } = game;
  const plotIndex = (plot: Plot): number => {
    const i = world.plots.indexOf(plot);
    if (i < 0) throw new Error("Baustelle ohne Grundriss in world.plots");
    return i;
  };
  return {
    v: 1,
    options: {
      seed: game.options.seed,
      computerControlled: [...game.options.computerControlled],
      cheat1998: game.options.cheat1998,
      claudy: game.options.claudy ?? null,
    },
    random: world.random.rng?.state ?? null,
    time: world.time,
    ticks: game.ticks,
    winner: game.winner ? game.winner.index : null,
    screen: saveScreen(world.screen),
    plots: world.plots.map((p) => ({ ...p })),
    players: world.players.map((player) => ({
      ...saveUnit(player),
      points: player.points,
      forests: player.forests,
      castle: player.castle,
      site: player.site && {
        building: player.site.building,
        row: player.site.row,
        col: player.site.col,
        cells: player.site.cells.map(([r, c]) => [r, c] as CellPos),
        plot: plotIndex(player.site.plot),
        needs: { ...player.site.needs },
        delivered: [...player.site.delivered],
      },
      spaceWanted: player.spaceWanted && { ...player.spaceWanted },
      brain:
        player.brain instanceof ClaudyBrain ? { kind: "claudy", ...player.brain.save() }
        : player.brain instanceof ComputerBrain ? { kind: "computer", ...player.brain.save() }
        : null,
    })),
    workers: world.workers.map((worker) => ({
      ...saveUnit(worker),
      owner: worker.owner.index,
      brain: (worker.brain as WorkerBrain).save(),
    })),
    saplings: world.saplings.map((s) => ({ ...s })),
    wonders: world.wonders.map((w) => ({
      owner: w.owner.index,
      gates: w.gates.map((g) => ({ ...g })),
      row: w.row,
      col: w.col,
      sausages: w.sausages,
      gold: w.gold,
      diamond: w.diamond,
      intact: w.intact,
    })),
    sties: world.sties.map((s) => ({ ...s })),
    discovered: [...world.discovered],
    diamonds: [...world.diamonds],
    targets: game.pathfinder.save(world.units),
    progress: game.progress.save(),
  };
}

function saveUnit(unit: Unit): UnitState {
  const { work } = unit;
  return {
    row: unit.row,
    col: unit.col,
    dir: [unit.dir[0], unit.dir[1]],
    item: unit.item,
    under: unit.under && saveCell(unit.under),
    work: work && {
      row: work.row,
      col: work.col,
      cell: saveCell(work.cell),
      ticks: work.ticks,
      outcome: { ...work.outcome },
      progress: work.progress,
      nextAt: work.nextAt,
    },
    hideUntil: unit.hideUntil,
    nextThink: unit.nextThink,
  };
}

const saveCell = (cell: Cell): CellState => [cell.ch, cell.fg, cell.bg, cell.lock ? 1 : 0];

function saveScreen(screen: Screen): ScreenState {
  const palette: CellState[] = [];
  const index = new Map<string, number>();
  const runs: number[] = [];
  for (let row = 1; row <= ROWS; row++) {
    for (let col = 1; col <= COLS; col++) {
      const cell = saveCell(screen.get(row, col)!);
      const key = cell.join(",");
      let i = index.get(key);
      if (i === undefined) {
        i = palette.length;
        palette.push(cell);
        index.set(key, i);
      }
      if (runs.length > 0 && runs[runs.length - 2] === i) runs[runs.length - 1]++;
      else runs.push(i, 1);
    }
  }
  return { palette, runs };
}

// ---- Laden -------------------------------------------------------------------------

/**
 * Macht aus einem Spielstand eine Partie, die genau so weiterläuft wie die gespeicherte.
 *
 * Erst wird eine neue Partie mit derselben Spielfeld-Nummer angelegt (das erzeugt Gelände und Erzadern,
 * die nicht im Spielstand stehen), dann wird ihr ganzer Zustand mit dem gespeicherten überschrieben.
 */
export function loadGame(state: GameState, sound: Sound): Game {
  if (state.v !== 1) throw new Error(`Unbekannte Version des Spielstands: ${String(state.v)}`);
  const rng = state.random === null ? null : new Rng(0);
  const game = new Game(
    {
      seed: state.options.seed,
      computerControlled: [...state.options.computerControlled],
      cheat1998: state.options.cheat1998,
      claudy: state.options.claudy,
      random: rng ? rng.asRandom() : undefined,
    },
    sound,
  );
  const { world } = game;

  loadScreen(world.screen, state.screen);
  world.time = state.time;
  game.ticks = state.ticks;

  world.plots.length = 0;
  world.plots.push(...state.plots.map((p) => ({ ...p })));

  state.players.forEach((saved, i) => {
    const player = world.players[i];
    loadUnit(player, saved);
    player.points = saved.points;
    player.forests = saved.forests;
    player.castle = saved.castle;
    player.spaceWanted = saved.spaceWanted && { ...saved.spaceWanted };
    const site = saved.site;
    player.site = null;
    if (site) {
      player.site = new ConstructionSite(
        site.building,
        site.row,
        site.col,
        site.cells.map(([r, c]) => [r, c] as CellPos),
        world.plots[site.plot],
        { ...site.needs },
      );
      player.site.delivered.push(...site.delivered);
    }
    player.brain = null;
    const savedBrain = saved.brain;
    if (savedBrain?.kind === "claudy") {
      const brain = new ClaudyBrain(game, player, savedBrain.buildOrder);
      brain.load(savedBrain);
      player.brain = brain;
    } else if (savedBrain?.kind === "computer") {
      const personality = PERSONALITIES.find((p) => p.name === savedBrain.personality);
      if (!personality) throw new Error(`Unbekannter Charakter: ${savedBrain.personality}`);
      const brain = new ComputerBrain(game, player, personality, savedBrain.buildOrder);
      brain.load(savedBrain);
      player.brain = brain;
    }
  });

  world.workers.length = 0;
  for (const saved of state.workers) {
    const worker = new Worker(world.players[saved.owner], saved.row, saved.col);
    loadUnit(worker, saved);
    const brain = new WorkerBrain(game, worker);
    brain.load(saved.brain);
    worker.brain = brain;
    world.workers.push(worker);
  }

  world.saplings.length = 0;
  world.saplings.push(...state.saplings.map((s) => ({ ...s })));
  world.wonders.length = 0;
  for (const saved of state.wonders) {
    const wonder = new Wonder(world.players[saved.owner], saved.gates.map((g) => ({ ...g })), saved.row, saved.col);
    wonder.sausages = saved.sausages; // Gäste und Goldplätze stehen schon auf dem gespeicherten Bildschirm
    wonder.gold = saved.gold;
    wonder.diamond = saved.diamond;
    wonder.intact = saved.intact;
    world.wonders.push(wonder);
  }
  world.sties.length = 0;
  world.sties.push(...state.sties.map((s) => ({ ...s })));
  world.discovered.clear();
  for (const [id, metal] of state.discovered) world.discovered.set(id, metal);
  world.diamonds.clear();
  for (const key of state.diamonds) world.diamonds.add(key);

  game.winner = state.winner === null ? null : world.players[state.winner];
  game.pathfinder.load(world.units, state.targets);
  game.progress.load(state.progress);
  // Zuletzt: Beim Anlegen der Partie wurden Zufallszahlen verbraucht (Charaktere, Bauabfolge)
  if (rng && state.random !== null) rng.state = state.random;
  return game;
}

function loadUnit(unit: Unit, saved: UnitState): void {
  unit.row = saved.row;
  unit.col = saved.col;
  unit.dir = [saved.dir[0], saved.dir[1]];
  unit.item = saved.item;
  unit.under = saved.under && loadCell(saved.under);
  const work = saved.work;
  unit.work = work && {
    key: `${work.row},${work.col}`,
    row: work.row,
    col: work.col,
    cell: loadCell(work.cell),
    ticks: work.ticks,
    outcome: { ...work.outcome },
    progress: work.progress,
    nextAt: work.nextAt,
  };
  unit.hideUntil = saved.hideUntil;
  unit.nextThink = saved.nextThink;
}

const loadCell = ([ch, fg, bg, lock]: CellState): Cell => ({ ch, fg, bg, lock: lock === 1 });

/** Schreibt den ganzen Bildschirm über `put`/`lock`, damit die Zählungen (`World.tally`, `Screen.absent`) stimmen. */
function loadScreen(screen: Screen, state: ScreenState): void {
  let row = 1;
  let col = 1;
  for (let i = 0; i < state.runs.length; i += 2) {
    const [ch, fg, bg, lock] = state.palette[state.runs[i]];
    for (let n = 0; n < state.runs[i + 1]; n++) {
      screen.put(row, col, ch, fg, bg);
      if (lock) screen.lock(row, col);
      if (++col > COLS) {
        col = 1;
        row++;
      }
    }
  }
}
