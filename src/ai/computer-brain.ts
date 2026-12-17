import { TIMING } from "../config";
import { Color } from "../core/charset";
import type { Cell, CellMatch } from "../core/screen";
import { Tiles, type ItemName } from "../game/tiles";
import { B, BUILDINGS, Door } from "../game/buildings";
import type { Game } from "../game/game";
import type { Player } from "../game/units";
import type { Wonder } from "../game/wonder";
import { pick } from "../util/random";
import { DIRECTIONS } from "./pathfinder";
import { AiBrain } from "./ai-brain";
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
/** So viel Wasser darf am Boden liegen, bevor der Computer keines mehr für den Acker holt (sonst ist der Teichrand voll und niemand kann mehr ablegen). */
const WATER_STOCK = 4;
/** Mit so viel Holz oder Stein am Boden ist der Computer zufrieden und sammelt nicht weiter. */
const STOCK_LIMIT = 6;

/**
 * Ein Vorhaben, an dem die KI festhält, statt in jedem Gedanken neu zu entscheiden.
 * Reine Daten, damit man es später speichern kann. Bisher gibt es nur das Liefern.
 */
interface Goal {
  kind: "Liefern";
  item: string;
  /** Seit wann der Weg zum Ziel versperrt ist (Spielzeit), oder null, wenn er frei ist. */
  blockedSince: number | null;
}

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
export class ComputerBrain extends AiBrain {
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
  /** Das Vorhaben, an dem er gerade festhält. */
  private goal: Goal | null = null;
  /** Waren, die er aufgegeben hat zu liefern, mit dem Zeitpunkt, bis zu dem er sie meidet. */
  private readonly avoid = new Map<string, number>();

  constructor(
    game: Game,
    private readonly me: Player,
    private readonly personality: Personality,
    private readonly buildOrder: readonly BuildStep[],
  ) {
    super(game, me);
    this.label = `COMPUTER: ${personality.name}`;
    this.raidAt = game.world.time + TIMING.RAID_START;
    this.patienceUntil = game.world.time + TIMING.PATIENCE;
  }

  onRaid(): void {
    this.raidAt = this.game.world.time + TIMING.RAID_COOLDOWN;
  }

  protected decide(): void {
    const { world, pathfinder, actions, builder, chores } = this.game;
    const me = this.me;
    const held = me.item;
    const site = me.site;
    const rival = world.opponentOf(me);
    const ownWonder = world.wonderOf(me);
    const rivalWonder = world.wonderOf(rival);
    const booming = me.points < this.personality.houses;
    const trees = () => world.tally().trees;
    const lying = (item: ItemName) => world.tally().items[item];
    this.intent = "nichts zu tun";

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
      this.intent = "Wald aufforsten";
      if (!chores.forestry(me)) this.wander();
      return;
    }

    // 3. Baustelle beliefern. Gibt es kein Holz mehr, wird sie abgebrochen (die Försterei braucht keins).
    if (site) {
      const stuck = site.building !== B.FORESTER && site.needs.Holz > 0 && !me.forests &&
        held !== "Holz" && trees() === 0 && lying("Holz") === 0;
      if (stuck) {
        this.intent = "Baustelle abbrechen (kein Holz mehr)";
        return builder.cancel(me);
      }
      this.intent = `Baustelle beliefern: ${BUILDINGS[site.building].name}`;
      if (!chores.supply(me, site)) this.wander();
      return;
    }

    // 4. Eigenes Weltwunder: nur noch das Tor reparieren, falls es aufgebrochen wurde
    if (ownWonder) {
      if (ownWonder.held) {
        this.intent = "Weltwunder: Tor halten (wartet)";
        return;
      }
      if (held === "Stein") {
        this.intent = "Weltwunder: Tor reparieren";
        const moved = pathfinder.thenDo(
          me,
          (_cell, y, x) => y === ownWonder.row && x === ownWonder.col,
          () => actions.act(me),
        );
        if (!moved) this.wander();
      } else if (held) {
        this.intent = "Weltwunder: Last ablegen";
        actions.putDown(me, true);
      } else {
        this.intent = "Weltwunder: Stein für das Tor besorgen";
        if (!pathfinder.approach(me, isItem("Stein")) && !pathfinder.work(me, isStoneRock)) this.wander();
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
    if (!held) this.goal = null;
    if (destination && booming) {
      this.intent = `Ware tragen: ${held}`;
      if (pathfinder.approachClearing(me, destination)) {
        this.goal = { kind: "Liefern", item: held!, blockedSince: null };
        return;
      }
      // Kein Weg. Stehen nur andere Figuren im Weg, ist das vorübergehend: Wer eine Ware trägt,
      // wartet eine Weile, statt sie abzulegen. Sonst legt er sie hin, hebt sie wieder auf, und so fort.
      if (pathfinder.blockedByFigure(me, destination)) {
        const goal = this.goal?.item === held ? this.goal : (this.goal = { kind: "Liefern", item: held!, blockedSince: null });
        goal.blockedSince ??= world.time;
        if (world.time - goal.blockedSince < TIMING.DELIVERY_PATIENCE) {
          this.intent = `Ware tragen: ${held} (wartet, Weg versperrt)`;
          return;
        }
      }
      // Wirklich unerreichbar oder zu lange versperrt: aufgeben und diese Ware eine Weile meiden
      this.avoid.set(held!, world.time + TIMING.GIVE_UP_PAUSE);
      this.goal = null;
      this.intent = "nichts zu tun";
    }

    // Was als Nächstes gebaut wird. Ein Räuber wartet erst ab, ob der Gegner die Produktionsgebäude baut.
    const steps = (booming ? this.buildOrder : [[Door.WORKSHOP, B.WORKSHOP] as BuildStep]).filter(
      ([door]) => door === Door.HOUSE || !this.personality.raider || world.time > this.patienceUntil,
    );
    const next = steps.find(([door]) => (door === Door.HOUSE ? !this.hasOwnHouse() : !this.has(door)));
    let wanted: number | undefined = !me.forests && trees() < WOOD_PANIC ? B.FORESTER : next?.[1];

    if (wanted === undefined && this.personality.raider && !me.castle) wanted = B.CASTLE;

    // 6. Genug Häuser: Überschuss in einer Burg lagern (nur bei viel Platz), sonst Wald oder Weltwunder
    if (wanted === undefined && !booming) {
      this.intent = "Burg als Lager bauen";
      if (!me.castle && lying("Holz") + lying("Stein") >= SURPLUS_FOR_CASTLE && this.place(B.CASTLE, [2])) {
        if (me.site) me.castle = true;
        return;
      }
      wanted = trees() < WOOD_RESERVE && !me.forests ? B.FORESTER : B.WONDER;
    }

    if (wanted !== undefined) {
      this.intent = `Bauen: ${BUILDINGS[wanted].name}`;
      if (!this.place(wanted, [2, 1]) && !this.clearSpaceFor(wanted)) this.wander();
      return;
    }

    // 7. Nichts zu bauen: Waren transportieren und Vorrat halten
    if (held) {
      this.intent = "Vorrat: Last ablegen";
      return actions.putDown(me, true);
    }
    // Aufheben nur, wenn man die Ware auch ausliefert (das geschieht nur, solange er noch "boomt"),
    // sonst legt er sie gleich wieder ab und hebt sie erneut auf.
    const sinks: readonly (readonly [ItemName, boolean])[] = [
      ["Wurst", booming && this.hasOwnHouse()],
      ["Schwein", booming && this.has(Door.BUTCHER)],
      ["Weizen", booming && this.has(Door.STY)],
      ["Wasser", booming && this.has(Door.FARM)],
    ];
    for (const [item, needed] of sinks) {
      if (needed && !this.avoiding(item) && pathfinder.approach(me, isItem(item))) {
        this.intent = `Vorrat: ${item} einsammeln`;
        return;
      }
    }
    if (this.has(Door.STY) && pathfinder.work(me, isRipeWheat)) {
      this.intent = "Vorrat: Weizen ernten";
      return;
    }
    if (this.has(Door.FARM) && lying("Wasser") < WATER_STOCK && pathfinder.work(me, isPond)) {
      this.intent = "Vorrat: Wasser für den Acker holen";
      return;
    }
    const stock = [
      ["Holz", isTree],
      ["Stein", isStoneRock],
    ] as const;
    for (const [item, source] of stock) {
      if (lying(item) < STOCK_LIMIT && pathfinder.work(me, source)) {
        this.intent = `Vorrat: ${item} sammeln`;
        return;
      }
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
        this.intent = "Angriff: Tor des Weltwunders aufbrechen";
        const hit = pathfinder.thenDo(me, (_c, y, x) => y === target.row && x === target.col, () => actions.act(me));
        if (!hit) this.wander();
      } else if (this.personality.raider && raidSite) {
        this.intent = "Angriff: gegnerisches Fundament zerstören";
        const hit = pathfinder.thenDo(me, (_c, y, x) => raidSite.contains(y, x), () => actions.act(me));
        if (!hit) this.wander();
      } else {
        this.intent = "Angriff: Brechstange bereit, wartet auf ein Ziel";
      }
      return;
    }

    // Werkstätten zuerst: ohne Schmiede keine Brechstange, ohne Werkstatt keine Picke für das Eisen
    for (const [door, building] of [[Door.SMITHY, B.SMITHY], [Door.WORKSHOP, B.WORKSHOP]] as const) {
      if (this.usable(door)) continue;
      this.intent = `Angriff: ${BUILDINGS[building].name} bauen`;
      if (me.site && me.site.building !== building) builder.cancel(me);
      if (me.site) {
        if (!chores.supply(me, me.site)) this.wander();
      } else if (!this.place(building, [2, 1]) && !this.clearSpaceFor(building)) {
        this.wander();
      }
      return;
    }

    const wander = () => this.wander();
    this.intent = "Angriff: Material für die Brechstange suchen";
    if (held === "Eisen") {
      this.intent = "Angriff: Eisen zur Schmiede tragen";
      if (!pathfinder.approachClearing(me, isDoor(Door.SMITHY))) wander();
    } else if (held === "Picke") {
      this.intent = "Angriff: Eisenader anschlagen";
      const found =
        pathfinder.work(me, isKnownVein(world, "Eisen")) || pathfinder.work(me, isUnknownVein(world));
      if (!found) wander();
    } else if (held === "Holz") {
      this.intent = "Angriff: Holz zur Werkstatt tragen";
      if (!pathfinder.approachClearing(me, isDoor(Door.WORKSHOP))) wander();
    } else if (held) {
      this.intent = "Angriff: Last ablegen";
      actions.putDown(me, true);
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
      const spot = placement.spotGrid(building, gap);
      if (spot(me.row, me.col)) {
        builder.build(me, building);
        ok = true;
        break;
      }
      const free: CellMatch = (cell, y, x) => cell.ch === 32 && !cell.lock && spot(y, x);
      // Oft gibt es nirgends einen Platz (vor allem für das grosse Weltwunder). Ein Blick über den ganzen
      // Bildschirm ist viel billiger als eine Breitensuche, die erst nach allen erreichbaren Feldern aufgibt.
      if (!world.screen.some(free)) {
        pathfinder.nothingToFind(me);
        continue;
      }
      if (pathfinder.approach(me, free)) {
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
      const costOf = placement.costGrid(building);
      for (let row = 3; row < 20; row++) {
        for (let col = 2; col < 80; col++) {
          if (this.rejected.has(building * 1e4 + row * 100 + col)) continue;
          const cost = costOf(row, col);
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
    const name = BUILDINGS[building].name;

    const { top, left, right } = placement.reach(building);
    const inside = (y: number, x: number) =>
      y >= zone.row + top && y <= zone.row && x >= zone.col + left && x <= zone.col + right;

    if (me.item) {
      this.intent = `Platz räumen für ${name}: Last ablegen`;
      // Erst die Hände leeren: auf dem nächsten freien Feld ausserhalb des Bauplatzes ablegen.
      // Die Wegsuche wählt das nächste passende Feld bei jedem Schritt selbst und verkürzt so
      // den Weg stetig. (Ein vorab gewähltes Ziel mit `world.near` wechselte von Feld zu Feld
      // und liess die Figur ewig zwischen zwei Positionen pendeln.)
      const dumped = pathfinder.thenDo(me, (_c, y, x) => world.free(y, x) && !inside(y, x) && !world.beforeDoor(y, x), (y, x) => {
        if (me.item) world.drop(y, x, me.item);
        me.item = null;
      });
      if (!dumped) actions.putDown(me, true);
      return true;
    }

    const removable = (cell: Cell): boolean =>
      Tiles.itemAt(cell) !== undefined || Tiles.isTree(cell) || Tiles.isRock(cell, Color.DARK_GRAY);
    this.intent = `Platz räumen für ${name}: Hindernis entfernen`;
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

  /**
   * Gibt es ein Gebäude mit diesem Eingang, das er benutzen kann? Es darf jemand anderem gehören, aber
   * er muss hinkommen. Eine Werkstatt in einer Tasche aus Erzbergen hilft ihm nichts: Er baut dann selbst.
   */
  private usable(doorLetter: string): boolean {
    return this.has(doorLetter) && this.game.pathfinder.canReach(this.me, isDoor(doorLetter));
  }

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

  /** Meidet er diese Ware gerade, weil er sie zuletzt nicht ausliefern konnte? */
  private avoiding(item: string): boolean {
    return (this.avoid.get(item) ?? 0) > this.game.world.time;
  }

  /** Ein zufälliger Schritt, wenn nichts anderes geht. */
  private wander(): void {
    this.intent += " → irrt umher (nichts Passendes gefunden)";
    const [dr, dc] = pick(DIRECTIONS, this.game.world.random);
    this.game.actions.move(this.me, dr, dc);
  }
}
