import type { Sound } from "../audio/sound";
import type { Random } from "../util/random";
import { Color, Glyph } from "../core/charset";
import { Screen, type Cell } from "../core/screen";
import { FIELD, TIMING } from "../config";
import type { Plot } from "./construction-site";
import type { Sty } from "./sty";
import { ITEMS, Tiles, type HeldItem, type ItemName } from "./tiles";
import { Player, Unit, Worker } from "./units";
import { Wonder } from "./wonder";
import { generateTerrain, hideDiamonds, veinKey, type Metal, type Vein } from "./world-generator";

/** Ein gepflanzter Setzling, der zu einem Baum heranwächst. */
export interface Sapling {
  row: number;
  col: number;
  /** Spielzeit, zu der er ein Baum wird. */
  readyAt: number;
}

/**
 * Der Zustand einer Partie: Bildschirm (= Karte), Figuren, Baustellen, Wunder, Erzadern.
 *
 * Die Klasse enthält nur Zustand und einfache Abfragen. Was passiert (laufen,
 * arbeiten, bauen), steckt in Actions und Builder.
 */
export class World {
  readonly screen = new Screen();
  readonly players: Player[] = [];
  readonly workers: Worker[] = [];
  /** Grundrisse aller Gebäude und Baustellen. Sie bestimmen, wo noch Platz ist. */
  readonly plots: Plot[] = [];
  readonly saplings: Sapling[] = [];
  readonly wonders: Wonder[] = [];
  /** Die fertigen Schweineställe (Schweine laufen im Gehege umher und kommen heraus). */
  readonly sties: Sty[] = [];
  /** Erzadern der braunen Berge, nach Zelle. */
  veins = new Map<number, Vein>();
  /** Felder der noch versteckten Diamanten (`veinKey`). Ein gefundener verschwindet hier. */
  readonly diamonds = new Set<number>();
  /** Welche Adern schon angeschlagen wurden (Bergnummer -> Metall). Beide Spieler wissen es. */
  readonly discovered = new Map<number, Metal>();
  /** Spielzeit in Millisekunden. Sie läuft nur, solange das Spiel nicht pausiert ist. */
  time = 0;
  /**
   * Figur, die gerade einen Bauplatz sucht. Ihr eigenes Feld zählt dabei als frei,
   * sonst stünde sie sich selbst im Weg und würde zwischen zwei Plätzen pendeln.
   */
  ghost: Unit | null = null;

  constructor(
    readonly sound: Sound,
    /** Zufallsquelle der Partie (Erzfunde, Computerspieler). Das Gelände nutzt sie nicht, es kommt aus der Spielfeld-Nummer. */
    readonly random: Random,
  ) {
    this.watchScreen();
  }

  /** Erzeugt die Karte aus einer Spielfeld-Nummer. */
  generate(seed: number): void {
    this.veins = generateTerrain(this.screen, seed);
    this.diamonds.clear();
    for (const key of hideDiamonds(this.screen, this.veins, seed)) this.diamonds.add(key);
  }

  /** Liegt in diesem Bergfeld ein Diamant? Dann ist er gefunden und nicht mehr versteckt. */
  takeDiamond(row: number, col: number): boolean {
    return this.diamonds.delete(veinKey(row, col));
  }

  /** Alle Figuren: erst die Spieler, dann die Arbeiter. */
  get units(): Unit[] {
    return [...this.players, ...this.workers];
  }

  opponentOf(player: Player): Player {
    return this.players[1 - player.index];
  }

  // ---- Felder ---------------------------------------------------------------

  /** Ist das Feld im Spielfeld und begehbar frei? */
  free(row: number, col: number): boolean {
    if (row < FIELD.top || row > FIELD.bottom || col < FIELD.left || col > FIELD.right) return false;
    const cell = this.screen.get(row, col);
    if (!cell) return false;
    return (cell.ch === Glyph.SPACE && !cell.lock) || (this.ghost?.row === row && this.ghost.col === col);
  }

  /**
   * Liegt das Feld direkt neben einem Eingang oder Tor (oder ist es ein Tor)? Dort darf nichts liegen bleiben, was den Zugang versperrt:
   * Eine Tür hat oft nur ein einziges Feld davor, und ein Gegenstand darauf macht das Gebäude unerreichbar.
   */
  beforeDoor(row: number, col: number): boolean {
    // Ein aufgebrochenes Tor des Weltwunders ist leer, aber mit einem Gegenstand darin lässt es sich nicht reparieren
    if (this.wonderAt(row, col)) return true;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const cell = this.screen.get(row + dr, col + dc);
      if (cell && cell.ch !== Glyph.SPACE && Tiles.isDoorCell(cell)) return true;
    }
    return false;
  }

  /**
   * Ist das Feld offenes Gelände, also fast ringsum frei? In einem engen Gang liegt abgelegtes Material
   * im Weg, und wer einen Gang räumt und das Material gleich daneben ablegt, füllt ihn sofort wieder.
   */
  isOpen(row: number, col: number): boolean {
    let free = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const y = row + dr;
        const x = col + dc;
        const cell = this.screen.get(y, x);
        // Figuren zählen als frei, sonst wäre dasselbe Feld mal offen und mal nicht, je nachdem, wer daneben steht
        const passable = cell && !cell.lock && (cell.ch === Glyph.SPACE || cell.ch === Glyph.HAPPY_FACE || cell.ch === Glyph.SMILEY);
        if (passable && y >= FIELD.top && y <= FIELD.bottom && x >= FIELD.left && x <= FIELD.right) free++;
      }
    }
    return free >= 5;
  }

  /** Das nächste freie Feld (kreisförmig suchend), optional ohne bestimmte Felder. */
  near(row: number, col: number, reject: (r: number, c: number) => boolean = () => false): [number, number] | undefined {
    for (let d = 1; d < 78; d++) {
      for (let y = row - d; y <= row + d; y++) {
        for (let x = col - d; x <= col + d; x++) {
          if (this.free(y, x) && !reject(y, x)) return [y, x];
        }
      }
    }
    return undefined;
  }

  /** Ein Setzling braucht Abstand: nur jedes zweite Feld, ringsum nur Natur. Wege bleiben so frei. */
  isSoil(row: number, col: number): boolean {
    if (row % 2 !== 0 || col % 2 !== 0 || !this.free(row, col)) return false;
    const natural: readonly number[] = [Glyph.SPACE, Glyph.HAPPY_FACE, Glyph.SMILEY, Glyph.TREE, Glyph.SAPLING];
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const cell = this.screen.get(row + a, col + b);
        if (!cell || cell.bg !== Color.GREEN || !natural.includes(cell.ch)) return false;
      }
    }
    return true;
  }

  /** Stellt die Zelle unter einer Figur wieder her (Tor) oder macht das Feld wieder leer. */
  leave(unit: Unit): void {
    if (unit.under) this.screen.restore(unit.row, unit.col, unit.under);
    else this.screen.grass(unit.row, unit.col);
    unit.under = null;
  }

  // ---- Gegenstände und Pflanzen --------------------------------------------

  /** Laufende Zählung für `tally()`, nachgeführt bei jeder Änderung des Bildschirms (`watchScreen`). */
  private readonly tallied = { items: World.noItems(), trees: 0 };

  private static noItems(): Record<ItemName, number> {
    return Object.fromEntries(Object.keys(ITEMS).map((name) => [name, 0])) as Record<ItemName, number>;
  }

  /**
   * Zählt mit, statt neu zu zählen: Jede Änderung einer Zelle nimmt das Alte aus der Zählung und
   * das Neue hinein. Früher wurde nach jeder Änderung alles neu gezählt, und weil jeder Schritt
   * einer Figur den Bildschirm ändert, geschah das fast bei jedem Gedanken (1400 Zellen).
   */
  private watchScreen(): void {
    const tally = this.tallied;
    const add = (cell: Cell, n: number): void => {
      const item = Tiles.itemAt(cell);
      if (item) tally.items[item] += n;
      else if (Tiles.isTree(cell)) tally.trees += n;
    };
    this.screen.watcher = {
      changed(before, after) {
        add(before, -1);
        add(after, 1);
      },
      cleared() {
        tally.items = World.noItems();
        tally.trees = 0;
      },
    };
  }

  /**
   * Wie viele Bäume und wie viele Gegenstände jeder Art liegen am Spielfeld? Die KI fragt das bei jedem
   * Gedanken mehrfach. Die Zahlen sind immer aktuell (`watchScreen`), `scripts/checks.ts` vergleicht
   * sie mit frischem Zählen.
   */
  tally(): { readonly items: Readonly<Record<ItemName, number>>; readonly trees: number } {
    return this.tallied;
  }

  /** Legt einen Gegenstand auf den Boden. */
  putItem(row: number, col: number, item: ItemName): void {
    this.screen.put(row, col, ITEMS[item].ch, ITEMS[item].fg, Color.GREEN);
  }

  /** Legt etwas ab. Ein Setzling wird dabei gepflanzt. */
  drop(row: number, col: number, item: HeldItem): void {
    if (item === "Setzling") this.plant(row, col);
    else this.putItem(row, col, item);
  }

  plant(row: number, col: number): void {
    this.screen.put(row, col, Glyph.SAPLING, Color.BLACK, Color.GREEN);
    this.saplings.push({ row, col, readyAt: this.time + TIMING.SAPLING_GROW });
  }

  // ---- Erz und Wunder --------------------------------------------------------

  veinAt(row: number, col: number): Vein | undefined {
    return this.veins.get(veinKey(row, col));
  }

  /** Das Metall einer Ader, falls schon jemand sie angeschlagen hat. */
  knownMetalAt(row: number, col: number): Metal | undefined {
    const vein = this.veinAt(row, col);
    return vein ? this.discovered.get(vein.id) : undefined;
  }

  wonderAt(row: number, col: number): Wonder | undefined {
    return this.wonders.find((w) => w.hasGateAt(row, col));
  }

  wonderOf(player: Player): Wonder | undefined {
    return this.wonders.find((w) => w.owner === player);
  }
}
