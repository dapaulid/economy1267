import { TIMING } from "../config";
import { Color } from "../core/charset";
import type { Cell } from "../core/screen";
import { Tiles, type ItemName } from "../game/tiles";
import { B, Door } from "../game/buildings";
import type { Game } from "../game/game";
import type { Brain, Player } from "../game/units";
import type { Wonder } from "../game/wonder";
import { pick } from "../util/random";
import { DIRECTIONS } from "./pathfinder";
import type { BuildStep, Personality } from "./personality";
import { isDoor, isItem, isKnownVein, isPond, isRipeWheat, isStoneRock, isTree, isUnknownVein } from "./predicates";

/** Gebäude, auf die der Räuber es abgesehen hat: Häuser (Arbeiter) und das Weltwunder. */
const RAID_TARGETS: readonly number[] = [B.HOUSE, B.WONDER];
/** Unter so vielen Bäumen auf der Karte kümmert sich der Computer zuerst um die Försterei. */
const WOOD_PANIC = 15;
/** Unter so vielen Bäumen pflanzt ein vorhandener Förster-Computer statt zu bauen. */
const WOOD_LOW = 10;
/** Ohne Förstereien baut der Computer eine, wenn nach der Produktionskette so wenig Wald übrig ist. */
const WOOD_RESERVE = 30;
/** Ab so viel herumliegendem Holz und Stein lohnt sich eine Burg als Lager. */
const SURPLUS_FOR_CASTLE = 8;
/** Mit so viel Holz oder Stein am Boden ist der Computer zufrieden und sammelt nicht weiter. */
const STOCK_LIMIT = 6;

/** Ein Bauplatz, der erst freigeräumt werden muss. */
interface Zone {
  building: number;
  row: number;
  col: number;
}

/**
 * Der Computerspieler. Er benutzt dieselben Aktionen wie ein Mensch und entscheidet
 * bei jedem Gedanken genau einen Schritt. Die Reihenfolge der Entscheidungen in
 * think() ist seine Strategie, von oben nach unten:
 *
 * 1. Angreifen (Brechstange besorgen und Tore aufbrechen), falls nötig.
 * 2. Försterei: ist das Holz knapp, wieder aufforsten.
 * 3. Eine angefangene Baustelle beliefern.
 * 4. Das eigene Weltwunder pflegen (Tor reparieren).
 * 5. Die Produktionskette aufbauen und mit Waren versorgen, bis genug Häuser stehen.
 * 6. Danach Burg, Werkstatt und Weltwunder.
 * 7. Hat er nichts zu tun, Rohstoffe vorrätig halten.
 */
export class ComputerBrain implements Brain {
  readonly interval = TIMING.COMPUTER_STEP;
  readonly label: string;

  /** Frühester Zeitpunkt des nächsten Überfalls (nur für Räuber). */
  private raidAt: number;
  /** Bis dahin wartet ein Räuber, ob der Gegner die Produktionsgebäude für ihn baut. */
  private readonly patienceUntil: number;
  /** Bauplatz, den er gerade freiräumt. */
  private zone: Zone | null = null;
  /** Bauplätze, die sich als nicht freiräumbar erwiesen haben. */
  private readonly rejected = new Set<number>();

  constructor(
    private readonly game: Game,
    private readonly me: Player,
    private readonly personality: Personality,
    private readonly buildOrder: readonly BuildStep[],
  ) {
    this.label = `COMPUTER: ${personality.name}`;
    this.raidAt = game.world.time + TIMING.RAID_START;
    this.patienceUntil = game.world.time + TIMING.PATIENCE;
  }

  onRaid(): void {
    this.raidAt = this.game.world.time + TIMING.RAID_COOLDOWN;
  }

  think(): void {
    const { world, pathfinder, actions, builder, chores } = this.game;
    const me = this.me;
    const held = me.item;
    const site = me.site;
    const rival = world.opponentOf(me);
    const ownWonder = world.wonderOf(me);
    const rivalWonder = world.wonderOf(rival);
    const booming = me.points < this.personality.houses;
    const trees = () => world.screen.count(isTree);
    const lying = (item: ItemName) => world.screen.count(isItem(item));

    // 1. Angriff
    const rivalBuildsTarget = rival.site !== null && RAID_TARGETS.includes(rival.site.building);
    if (
      rivalWonder?.held ||
      rival.site?.building === B.WONDER ||
      (this.personality.raider && rivalBuildsTarget && world.time > this.raidAt)
    ) {
      return this.prepareAttack(rivalWonder);
    }

    // 2. Wald aufforsten
    if (me.forests && !me.points && (held === "Setzling" || trees() < WOOD_LOW)) {
      if (!chores.forestry(me)) this.wander();
      return;
    }

    // 3. Baustelle beliefern. Gibt es kein Holz mehr, wird sie abgebrochen (die Försterei braucht keins).
    if (site) {
      const stuck = site.building !== B.FORESTER && site.needs.Holz > 0 && !me.forests &&
        held !== "Holz" && trees() === 0 && lying("Holz") === 0;
      if (stuck) return builder.cancel(me);
      if (!chores.supply(me, site)) this.wander();
      return;
    }

    // 4. Eigenes Weltwunder: nur noch das Tor reparieren, falls es aufgebrochen wurde
    if (ownWonder) {
      if (ownWonder.held) return;
      if (held === "Stein") {
        const moved = pathfinder.thenDo(
          me,
          (_cell, y, x) => y === ownWonder.row && x === ownWonder.col,
          () => actions.act(me),
        );
        if (!moved) this.wander();
      } else if (held) {
        actions.putDown(me);
      } else if (!pathfinder.approach(me, isItem("Stein")) && !pathfinder.work(me, isStoneRock)) {
        this.wander();
      }
      return;
    }

    // Räuber legt sich schon vorher eine Brechstange bereit
    if (
      this.personality.raider && me.points && held !== "Brechstange" &&
      this.has(Door.SMITHY) && this.has(Door.WORKSHOP) && lying("Brechstange") === 0
    ) {
      return this.prepareAttack(undefined);
    }

    // 5. Waren dorthin tragen, wo sie gebraucht werden (nur solange er noch "boomt")
    const destination = this.destinationFor(held);
    if (destination && booming && pathfinder.approach(me, destination)) return;

    // Was als Nächstes gebaut wird. Ein Räuber wartet erst ab, ob der Gegner die Produktionsgebäude baut.
    const steps = (booming ? this.buildOrder : [[Door.WORKSHOP, B.WORKSHOP] as BuildStep]).filter(
      ([door]) => door === Door.HOUSE || !this.personality.raider || world.time > this.patienceUntil,
    );
    const next = steps.find(([door]) => (door === Door.HOUSE ? !this.hasOwnHouse() : !this.has(door)));
    let wanted: number | undefined = !me.forests && trees() < WOOD_PANIC ? B.FORESTER : next?.[1];

    if (wanted === undefined && this.personality.raider && !me.castle) wanted = B.CASTLE;

    // 6. Genug Häuser: Überschuss in einer Burg lagern (nur bei viel Platz), sonst Wald oder Weltwunder
    if (wanted === undefined && !booming) {
      if (!me.castle && lying("Holz") + lying("Stein") >= SURPLUS_FOR_CASTLE && this.place(B.CASTLE, [2])) {
        if (me.site) me.castle = true;
        return;
      }
      wanted = trees() < WOOD_RESERVE && !me.forests ? B.FORESTER : B.WONDER;
    }

    if (wanted !== undefined) {
      if (!this.place(wanted, [2, 1]) && !this.clearSpaceFor(wanted)) this.wander();
      return;
    }

    // 7. Nichts zu bauen: Waren transportieren und Vorrat halten
    if (held) return actions.putDown(me);
    const sinks: readonly (readonly [ItemName, boolean])[] = [
      ["Wurst", this.hasOwnHouse()],
      ["Schwein", this.has(Door.BUTCHER)],
      ["Weizen", this.has(Door.STY)],
    ];
    for (const [item, needed] of sinks) if (needed && pathfinder.approach(me, isItem(item))) return;
    if (
      (this.has(Door.STY) && pathfinder.work(me, isRipeWheat)) ||
      (this.has(Door.FARM) && pathfinder.work(me, isPond))
    ) {
      return;
    }
    const stock = [
      ["Holz", isTree],
      ["Stein", isStoneRock],
    ] as const;
    for (const [item, source] of stock) {
      if (lying(item) < STOCK_LIMIT && pathfinder.work(me, source)) return;
    }
  }

  // ---- Angriff ---------------------------------------------------------------

  /**
   * Besorgt eine Brechstange (Schmiede und Werkstatt bauen, Eisen schürfen, Picke und
   * Brechstange herstellen) und setzt sie dann gegen das Tor eines gegnerischen Weltwunders
   * oder (als Räuber) gegen gegnerische Fundamente ein.
   */
  private prepareAttack(target: Wonder | undefined): void {
    const { world, pathfinder, actions, builder, chores } = this.game;
    const me = this.me;
    const held = me.item;
    const rival = world.opponentOf(me);

    if (held === "Brechstange") {
      const raidSite = rival.site && RAID_TARGETS.includes(rival.site.building) ? rival.site : null;
      if (target?.held) {
        const hit = pathfinder.thenDo(me, (_c, y, x) => y === target.row && x === target.col, () => actions.act(me));
        if (!hit) this.wander();
      } else if (this.personality.raider && raidSite) {
        const hit = pathfinder.thenDo(me, (_c, y, x) => raidSite.contains(y, x), () => actions.act(me));
        if (!hit) this.wander();
      }
      return;
    }

    // Werkstätten zuerst: ohne Schmiede keine Brechstange, ohne Werkstatt keine Picke für das Eisen
    for (const [door, building] of [[Door.SMITHY, B.SMITHY], [Door.WORKSHOP, B.WORKSHOP]] as const) {
      if (this.has(door)) continue;
      if (me.site && me.site.building !== building) builder.cancel(me);
      if (me.site) {
        if (!chores.supply(me, me.site)) this.wander();
      } else if (!this.place(building, [2, 1]) && !this.clearSpaceFor(building)) {
        this.wander();
      }
      return;
    }

    const wander = () => this.wander();
    if (held === "Eisen") {
      if (!pathfinder.approach(me, isDoor(Door.SMITHY))) wander();
    } else if (held === "Picke") {
      const found =
        pathfinder.work(me, isKnownVein(world, "Eisen")) || pathfinder.work(me, isUnknownVein(world));
      if (!found) wander();
    } else if (held === "Holz") {
      if (!pathfinder.approach(me, isDoor(Door.WORKSHOP))) wander();
    } else if (held) {
      actions.putDown(me);
    } else {
      const items: readonly ItemName[] = ["Brechstange", "Eisen", "Picke", "Holz"];
      const found = items.some((item) => pathfinder.approach(me, isItem(item))) || pathfinder.work(me, isTree);
      if (!found) wander();
    }
  }

  // ---- Bauen und Platz schaffen ----------------------------------------------------

  /**
   * Sucht einen Bauplatz mit `gap` freien Feldern Abstand (nacheinander mit jedem Wert aus
   * `gaps`, enger nur wenn es anders nicht geht) und baut dort oder läuft hin.
   * Gibt true zurück, wenn er gebaut hat oder unterwegs zu einem Platz ist.
   */
  private place(building: number, gaps: readonly number[]): boolean {
    const { world, placement, builder, pathfinder } = this.game;
    const me = this.me;
    world.ghost = me; // das eigene Feld zählt als frei
    let ok = false;
    for (const gap of gaps) {
      const spot = (y: number, x: number) => placement.fits(building, y, x) && placement.roomy(building, y, x, gap);
      if (spot(me.row, me.col)) {
        builder.build(me, building);
        ok = true;
        break;
      }
      if (pathfinder.approach(me, (cell, y, x) => cell.ch === 32 && !cell.lock && spot(y, x))) {
        ok = true;
        break;
      }
    }
    world.ghost = null;
    return ok;
  }

  /**
   * Findet keinen freien Bauplatz, räumt der Computer einen frei: Bäume fällen,
   * grauen Fels abbauen und Material wegtragen. Gewählt wird der Platz mit dem
   * geringsten Aufwand in der Nähe. Gibt true zurück, solange es etwas zu räumen gibt.
   */
  private clearSpaceFor(building: number): boolean {
    const { world, placement, pathfinder, actions } = this.game;
    const me = this.me;

    if (!this.zone || this.zone.building !== building || placement.cost(building, this.zone.row, this.zone.col) < 0) {
      this.zone = null;
      let best = Infinity;
      for (let row = 3; row < 20; row++) {
        for (let col = 2; col < 80; col++) {
          if (this.rejected.has(building * 1e4 + row * 100 + col)) continue;
          const cost = placement.cost(building, row, col);
          const score = cost * 10 + Math.abs(row - me.row) + Math.abs(col - me.col);
          if (cost > 0 && score < best) {
            best = score;
            this.zone = { building, row, col };
          }
        }
      }
    }
    const zone = this.zone;
    if (!zone) return false;

    const { top, left, right } = placement.reach(building);
    const inside = (y: number, x: number) =>
      y >= zone.row + top && y <= zone.row && x >= zone.col + left && x <= zone.col + right;

    if (me.item) {
      // Erst die Hände leeren: ausserhalb des Bauplatzes ablegen
      const at = world.near(me.row, me.col, inside);
      const dumped =
        at &&
        pathfinder.thenDo(me, (_c, y, x) => y === at[0] && x === at[1], (y, x) => {
          if (me.item) world.drop(y, x, me.item);
          me.item = null;
        });
      if (!dumped) actions.putDown(me);
      return true;
    }

    const removable = (cell: Cell): boolean =>
      Tiles.itemAt(cell) !== undefined || Tiles.isTree(cell) || Tiles.isRock(cell, Color.DARK_GRAY);
    const cleared = pathfinder.thenDo(
      me,
      (cell, y, x) => inside(y, x) && removable(cell),
      (y, x) => {
        const cell = world.screen.get(y, x);
        if (cell && Tiles.itemAt(cell)) actions.move(me, y - me.row, x - me.col); // Material aufheben
        else actions.act(me); // Baum fällen oder Fels abbauen
      },
    );
    if (cleared) return true;

    // Nichts mehr zu räumen und trotzdem kein Platz: diesen Bauplatz nicht nochmals versuchen
    this.rejected.add(building * 1e4 + zone.row * 100 + zone.col);
    this.zone = null;
    return false;
  }

  // ---- Wahrnehmung -------------------------------------------------------------------

  /** Gibt es irgendwo (egal wem) ein Gebäude mit diesem Eingang? */
  private has(doorLetter: string): boolean {
    return this.game.world.screen.some(isDoor(doorLetter));
  }

  /** Gibt es ein eigenes Haus? Es trägt eine Marke in der Farbe des Besitzers. */
  private hasOwnHouse(): boolean {
    const { screen } = this.game.world;
    return screen.some(
      (cell, row, col) => isDoor(Door.HOUSE)(cell, row, col) && screen.get(row - 1, col + 1)?.fg === this.me.color,
    );
  }

  /** Wohin trägt man diesen Gegenstand? Der Eingang des passenden Gebäudes. */
  private destinationFor(item: string | null): ReturnType<typeof isDoor> | undefined {
    const { screen } = this.game.world;
    switch (item) {
      case "Wurst":
        return (cell, row, col) =>
          isDoor(Door.HOUSE)(cell, row, col) && screen.get(row - 1, col + 1)?.fg === this.me.color;
      case "Schwein":
        return isDoor(Door.BUTCHER);
      case "Weizen":
        return isDoor(Door.STY);
      case "Wasser":
        return isDoor(Door.FARM);
      default:
        return undefined;
    }
  }

  /** Ein zufälliger Schritt, wenn nichts anderes geht. */
  private wander(): void {
    const [dr, dc] = pick(DIRECTIONS, this.game.world.random);
    this.game.actions.move(this.me, dr, dc);
  }
}
