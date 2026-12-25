import { TIMING } from "../config";
import { Glyph } from "../core/charset";
import type { CellMatch } from "../core/screen";
import { PICKS, Tiles, isPick, type ItemName } from "../game/tiles";
import { B, BUILDINGS, Door } from "../game/buildings";
import type { Game } from "../game/game";
import type { Player } from "../game/units";
import type { Wonder } from "../game/wonder";
import { pick } from "../util/random";
import { DIRECTIONS } from "./pathfinder";
import { AiBrain, type AiBrainState } from "./ai-brain";
import type { BuildStep, Personality } from "./personality";
import { isDoor, isItem, isKnownVein, isPond, isRipeWheat, isStoneRock, isTree, isUnknownVein } from "./predicates";

/** Unter so vielen Bäumen auf der Karte kümmert sich der Computer zuerst um die Försterei. */
const WOOD_PANIC = 15;
/** Unter so vielen Bäumen pflanzt ein vorhandener Förster-Computer statt zu bauen. */
const WOOD_LOW = 10;
/** Ohne eigenes Weltwunder greift er erst an, wenn das gegnerische so viel Gold hat (kurz vor dem Sieg). */
const RIVAL_CLOSE = 6;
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
export interface Goal {
  kind: "Liefern";
  item: string;
  /** Seit wann der Weg zum Ziel versperrt ist (Spielzeit), oder null, wenn er frei ist. */
  blockedSince: number | null;
}

/** Gedächtnis eines Computerspielers als reine Daten (zum Speichern, siehe `game-state.ts`). */
export interface ComputerBrainState extends AiBrainState {
  personality: string;
  buildOrder: BuildStep[];
  patienceUntil: number;
  rejected: number[];
  clearingFor: { item: string; since: number } | null;
  goal: Goal | null;
  avoid: [string, number][];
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
 * 5. Die Produktionskette aufbauen und mit Waren versorgen, bis genug Häuser stehen und die Gäste
 *    im eigenen Weltwunder satt sind (Richtfest, docs/wonder-feast.md).
 * 6. Danach Burg, Werkstatt und Weltwunder.
 * 7. Hat er nichts zu tun, Rohstoffe vorrätig halten.
 */
export class ComputerBrain extends AiBrain {
  readonly interval = TIMING.COMPUTER_STEP;
  readonly label: string;

  /** Bis dahin wartet ein Räuber, ob der Gegner die Produktionsgebäude für ihn baut. */
  private patienceUntil: number;
  /** Bauplätze, die sich als nicht freiräumbar erwiesen haben. */
  private readonly rejected = new Set<number>();
  /**
   * Hat er eine Ware abgelegt, um ein Hindernis auf dem Weg wegzuräumen (mit vollen Händen kann man
   * nichts aufheben), merkt er sich, welche. Bis der Weg frei ist, hebt er sie nicht wieder auf, sonst
   * trägt er sie hin und her und das Hindernis bleibt liegen. Mit Zeit, damit es nicht ewig dauert.
   */
  private clearingFor: { item: string; since: number } | null = null;
  /** Das Vorhaben, an dem er gerade festhält. */
  private goal: Goal | null = null;
  /** Waren, die er aufgegeben hat zu liefern, mit dem Zeitpunkt, bis zu dem er sie meidet. */
  private readonly avoid = new Map<string, number>();

  constructor(
    game: Game,
    private readonly me: Player,
    readonly personality: Personality,
    readonly buildOrder: readonly BuildStep[],
  ) {
    super(game, me);
    this.label = `COMPUTER: ${personality.name}`;
    this.patienceUntil = game.world.time + TIMING.PATIENCE;
  }

  override save(): ComputerBrainState {
    return {
      ...super.save(),
      personality: this.personality.name,
      buildOrder: this.buildOrder.map(([door, building]) => [door, building] as BuildStep),
      patienceUntil: this.patienceUntil,
      rejected: [...this.rejected],
      clearingFor: this.clearingFor && { ...this.clearingFor },
      goal: this.goal && { ...this.goal },
      avoid: [...this.avoid],
    };
  }

  override load(state: ComputerBrainState): void {
    super.load(state);
    this.patienceUntil = state.patienceUntil;
    this.rejected.clear();
    for (const key of state.rejected) this.rejected.add(key);
    this.clearingFor = state.clearingFor && { ...state.clearingFor };
    this.goal = state.goal && { ...state.goal };
    this.avoid.clear();
    for (const [item, until] of state.avoid) this.avoid.set(item, until);
  }

  protected decide(): void {
    const { world, pathfinder, builder, chores } = this.game;
    const me = this.me;
    const held = me.item;
    const site = me.site;
    const rival = world.opponentOf(me);
    const ownWonder = world.wonderOf(me);
    const rivalWonder = world.wonderOf(rival);
    const booming = this.wantsWorkers();
    // Würste braucht er für seine Häuser und für die Gäste im Weltwunder
    const farming = booming || (ownWonder?.needsSausages ?? false);
    const trees = () => world.tally().trees;
    const lying = (item: ItemName) => world.tally().items[item];
    this.intent = "nichts zu tun";

    // 0. Ist ein Tor des eigenen Weltwunders kaputt, kann der Gegner Gold klauen: erst reparieren. Getragenes
    // Gold kommt aber zuerst durchs andere, heile Tor hinein (vorher legte er es zum Eisensuchen ab, mitten
    // ins Feld, wo der Gegner es aufhob).
    const deliverable = ownWonder !== undefined && ownWonder.accepts(held) && (held !== "Wurst" || this.feedsWonder());
    const broken = ownWonder !== undefined && !ownWonder.intact;
    const repairable = broken && this.canRepair();
    if (ownWonder && repairable && !(deliverable && this.hasIntactGate(ownWonder))) return this.repairGate(ownWonder);

    // Gold (auch geklautes), ein Diamant und die Würste fürs Richtfest gehören ins eigene Weltwunder
    if (ownWonder && deliverable) return this.fillWonder(ownWonder);
    // Gold ohne Platz im Weltwunder kommt in Sicherheit in die eigene Burg
    if (held === "Gold" && this.stashGold()) return;

    // Ein Tor des gegnerischen Weltwunders ist offen: Gold herausholen (das kann nur der Spieler selbst). Nur wer
    // die Beute behalten kann (eigenes Weltwunder oder Burg): Sonst legt er sie vor dem Tor ab, der Gegner holt
    // sie zurück, und wer dabei vor dem Tor steht, sperrt den Besitzer von der Reparatur aus.
    const canKeep = (ownWonder?.needsGold ?? false) || this.canStash();
    if (rivalWonder && !rivalWonder.intact && rivalWonder.gold > 0 && !held && canKeep) {
      this.intent = "Angriff: Gold aus dem offenen Tor klauen";
      const gate: CellMatch = (cell, y, x) => cell.ch === Glyph.SPACE && rivalWonder.hasGateAt(y, x);
      if (pathfinder.approach(me, gate)) return;
    }

    // 1. Angriff. Ein aufgebrochenes Tor nützt nur, wer dort Gold klaut und behält: Durchs zweite Tor bringt der
    // Gegner weiter Gold hinein. Wer selbst ein Weltwunder hat, greift an, solange der Gegner mindestens gleich
    // weit ist. Wer keines hat, baut lieber sein eigenes und greift nur an, wenn der Gegner kurz vor dem Sieg
    // steht und er die Beute in einer Burg behalten kann. (Vorher griff er ohne eigenes Weltwunder immer an
    // und baute nie eins: Der Boomer, fast immer langsamer, gewann so keine Partie.)
    const behind = rivalWonder !== undefined &&
      (ownWonder ? rivalWonder.value >= ownWonder.value : canKeep && rivalWonder.value >= RIVAL_CLOSE);
    // Zwei Diamant-Tore bricht keine Brechstange auf: Dann lohnt kein Angriff aufs Weltwunder
    const breakable = rivalWonder !== undefined && this.breakableGate(rivalWonder);
    // Fundamente zerstört die Brechstange seit 3.0 nicht mehr (wie im Original, nur Tore).
    // Gibt es kein Eisen mehr, sucht er auch keines für eine Brechstange.
    if (rivalWonder?.intact && rivalWonder.gold > 0 && breakable && behind && !(broken && !repairable)) return this.prepareAttack(rivalWonder);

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

    // 4. Eigenes Weltwunder: Sind die Gäste satt, fehlt nur noch Gold (kaputte Tore hat Punkt 0 schon repariert).
    // Vorher kümmert er sich um die Würste (Punkt 5), das Gold holen seine Arbeiter.
    if (ownWonder && !farming) return this.fillWonder(ownWonder);
    // Boomer: Weltwunder schon nach den ersten Häusern, damit die Arbeiter früh Gold schürfen
    if (!ownWonder && booming && me.points >= this.personality.wonderAfter && !me.site) {
      this.intent = `Bauen: ${BUILDINGS[B.WONDER].name}`;
      if (this.place(B.WONDER, [2, 1]) || this.clearSpaceFor(B.WONDER)) return;
    }

    // Räuber legt sich schon vorher eine Brechstange bereit
    if (
      this.personality.raider && !ownWonder && me.points && held !== "Brechstange" &&
      this.has(Door.SMITHY) && this.has(Door.WORKSHOP) && lying("Brechstange") === 0
    ) {
      return this.prepareAttack(undefined);
    }

    // 5. Waren dorthin tragen, wo sie gebraucht werden (nur solange er Würste braucht)
    const destination = this.destinationFor(held);
    if (!held) this.goal = null;
    if (destination && farming) {
      this.intent = `Ware tragen: ${held}`;
      if (pathfinder.approachClearing(me, destination)) {
        if (me.item) {
          this.goal = { kind: "Liefern", item: held!, blockedSince: null };
        } else {
          // Er hat die Ware abgelegt, um ein Hindernis wegzuräumen
          this.clearingFor = { item: held!, since: world.time };
          this.intent = `Weg räumen: ${held} abgelegt`;
        }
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

    // Weg zu einem Ziel freiräumen (die Ware liegt dafür am Boden, siehe `clearingFor`)
    if (this.clearingFor && !held) {
      const { item, since } = this.clearingFor;
      const target = this.destinationFor(item);
      if (!target || pathfinder.reachable(me, target) || world.time - since > TIMING.GIVE_UP_PAUSE) {
        this.clearingFor = null;
      } else if (pathfinder.approachClearing(me, target)) {
        this.intent = `Weg räumen für ${item}`;
        return;
      } else {
        this.clearingFor = null;
      }
    }

    // Was als Nächstes gebaut wird. Ein Räuber wartet erst ab, ob der Gegner die Produktionsgebäude baut.
    // Ein Haus nur für Arbeiter, fürs Richtfest genügt die Kette bis zur Metzgerei.
    const steps = (farming ? this.buildOrder.filter(([door]) => booming || door !== Door.HOUSE) : [[Door.WORKSHOP, B.WORKSHOP] as BuildStep]).filter(
      ([door]) => door === Door.HOUSE || !this.personality.raider || world.time > this.patienceUntil,
    );
    const next = steps.find(([door]) => (door === Door.HOUSE ? !this.hasOwnHouse() : !this.has(door)));
    let wanted: number | undefined = !me.forests && trees() < WOOD_PANIC ? B.FORESTER : next?.[1];

    if (wanted === undefined && this.personality.raider && !me.castle) wanted = B.CASTLE;

    // 6. Genug Häuser: Überschuss in einer Burg lagern (nur bei viel Platz), sonst Wald oder Weltwunder
    if (wanted === undefined && !booming && !ownWonder) {
      this.intent = "Burg als Lager bauen";
      if (!me.castle && lying("Holz") + lying("Stein") >= SURPLUS_FOR_CASTLE && this.place(B.CASTLE, [2])) {
        if (me.site) me.castle = true;
        return;
      }
      wanted = trees() < WOOD_RESERVE && !me.forests ? B.FORESTER : B.WONDER;
    }

    if (wanted !== undefined) {
      this.intent = `Bauen: ${BUILDINGS[wanted].name}`;
      if (this.place(wanted, [2, 1]) || this.clearSpaceFor(wanted)) return;
      // Kein Platz für ein Gebäude der Kette: wenigstens weiter Gold schürfen
      if (ownWonder?.needsGold) return this.fillWonder(ownWonder);
      return this.wander();
    }

    // 7. Nichts zu bauen: Waren transportieren und Vorrat halten
    // Mit Schürfzeug in der Hand erst noch Gold holen, statt es abzulegen und wieder aufzuheben
    const mining = isPick(held) || held === "Holz" || held === "Eisen";
    if (mining && ownWonder?.needsGold) return this.fillWonder(ownWonder);
    if (held) {
      this.intent = "Vorrat: Last ablegen";
      return chores.dumpLoad(me);
    }
    // Aufheben nur, wenn man die Ware auch ausliefert (das geschieht nur, solange er Würste braucht),
    // sonst legt er sie gleich wieder ab und hebt sie erneut auf.
    const sinks: readonly (readonly [ItemName, boolean])[] = [
      ["Wurst", this.feedsWonder() || (booming && this.hasOwnHouse())],
      ["Schwein", farming && this.has(Door.BUTCHER)],
      ["Weizen", farming && this.has(Door.STY)],
      ["Wasser", farming && this.has(Door.FARM)],
    ];
    for (const [item, needed] of sinks) {
      if (needed && !this.avoiding(item) && pathfinder.approachClearing(me, isItem(item))) {
        this.intent = `Vorrat: ${item} einsammeln`;
        return;
      }
    }
    if (this.has(Door.STY) && pathfinder.work(me, isRipeWheat)) {
      this.intent = "Vorrat: Weizen ernten";
      return;
    }
    if (this.has(Door.FARM) && lying("Wasser") < WATER_STOCK && pathfinder.workClearing(me, isPond)) {
      this.intent = "Vorrat: Wasser für den Acker holen";
      return;
    }
    if (ownWonder?.needsGold) return this.fillWonder(ownWonder);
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

  /** Ein Tor des eigenen Weltwunders ist aufgebrochen: Eisen besorgen und es reparieren. */
  private repairGate(wonder: Wonder): void {
    const { world, pathfinder, actions, chores } = this.game;
    const me = this.me;
    // Liegt etwas im aufgebrochenen Tor (ein Mensch kann es hineinlegen), zuerst wegräumen: mit vollen Händen
    // kann man es nicht aufheben, also die eigene Last vorher ablegen
    const blocked: CellMatch = (cell, y, x) => wonder.hasGateAt(y, x) && Tiles.itemAt(cell) !== undefined;
    if (world.screen.some(blocked)) {
      this.intent = "Weltwunder: Tor freiräumen";
      if (me.item) chores.dumpLoad(me);
      else if (!pathfinder.approach(me, blocked)) this.wander();
      return;
    }
    // Ein Diamant macht das Tor unzerstörbar (Diamant-Tor)
    if (me.item === "Eisen" || me.item === "Diamant") {
      this.intent = me.item === "Diamant" ? "Weltwunder: Diamant-Tor einsetzen" : "Weltwunder: Tor reparieren";
      const moved = pathfinder.thenDo(
        me,
        (cell, y, x) => wonder.hasGateAt(y, x) && cell.ch !== Glyph.GATE,
        () => actions.act(me),
      );
      if (!moved) this.wander();
    } else {
      // Eisen für die Reparatur: Werkstatt, Picke, Eisenader, wie für die Brechstange (nur ohne Schmiede).
      // Ist nirgends mehr Eisen zu holen, bleibt das Tor offen: dann weiter Gold durchs heile Tor bringen,
      // statt bis zum Ende umherzuirren (5 von 13 Partien ohne Sieger endeten so).
      this.intent = "Weltwunder: Eisen für das Tor besorgen";
      if (this.ensureWorkshops(false) || this.gatherIron(false)) return;
      if (this.hasIntactGate(wonder) && wonder.needsGold) return this.fillWonder(wonder);
      this.wander();
    }
  }

  /**
   * Das eigene Weltwunder steht: Gold schürfen (Werkstatt, Picke, Goldader) und durch ein Tor hineinbringen.
   * Einen Diamanten bringt er auch hinein, falls noch keiner drin ist.
   */
  private fillWonder(wonder: Wonder): void {
    const { pathfinder, chores } = this.game;
    const me = this.me;
    const wantsDiamond = !wonder.diamond;
    if (wonder.accepts(me.item)) {
      this.intent = `Weltwunder: ${me.item} hineinbringen`;
      if (!pathfinder.approachClearing(me, this.wonderGate)) this.wander();
      return;
    }
    if (this.ensureWorkshops(false)) return;
    this.intent = "Weltwunder: Gold schürfen";
    if (me.item && !isPick(me.item) && me.item !== "Holz" && me.item !== "Eisen") return chores.dumpLoad(me);
    if (!me.item && wantsDiamond && pathfinder.approach(me, isItem("Diamant"))) {
      this.intent = "Weltwunder: Diamant holen";
      return;
    }
    if (!chores.fetchMetal(me, "Gold")) this.wander();
  }

  /** Hat das Weltwunder noch ein Tor, das eine Brechstange aufbricht (heil und kein Diamant-Tor)? */
  private breakableGate(wonder: Wonder): boolean {
    const { screen } = this.game.world;
    return wonder.gates.some((g) => {
      const cell = screen.get(g.row, g.col);
      return cell !== undefined && cell.ch === Glyph.GATE && !Tiles.isDiamondGate(cell);
    });
  }

  /**
   * Bringt getragenes Gold in den Hof der eigenen Burg: Durch ihr Tor kommt nur der Besitzer, dort nimmt es
   * niemand weg. Er tritt ins Tor und legt es von dort in den Hof (die drei Felder dahinter). Gibt false
   * zurück, wenn er keine erreichbare Burg mit Platz im Hof hat.
   */
  private stashGold(): boolean {
    const { world, pathfinder, actions } = this.game;
    const me = this.me;
    const inGate = me.under?.ch === Glyph.GATE && !world.wonderAt(me.row, me.col);
    if (inGate && this.yardHasRoom(me.row, me.col)) {
      this.intent = "Gold in der Burg ablegen";
      actions.putDown(me, true);
      return true;
    }
    if (!pathfinder.approach(me, this.castleWithRoom)) return false;
    this.intent = "Gold in die eigene Burg bringen";
    return true;
  }

  /** Das Tor seiner eigenen Burg (ein Tor in seiner Farbe, das nicht zum Weltwunder gehört), mit Platz im Hof. */
  private readonly castleWithRoom: CellMatch = (cell, row, col) =>
    cell.ch === Glyph.GATE && cell.fg === this.me.color && !this.game.world.wonderAt(row, col) && this.yardHasRoom(row, col);

  /** Ist hinter diesem Burgtor (die drei Felder darüber, im Hof) noch ein Feld frei? */
  private yardHasRoom(row: number, col: number): boolean {
    const { world } = this.game;
    return [-1, 0, 1].some((dc) => world.free(row - 1, col + dc));
  }

  /** Kann er geklautes Gold in seiner Burg lagern (erreichbar, Platz im Hof)? */
  private canStash(): boolean {
    return this.game.pathfinder.canReach(this.me, this.castleWithRoom);
  }

  // ---- Angriff ---------------------------------------------------------------

  /**
   * Besorgt eine Brechstange (Schmiede und Werkstatt bauen, Eisen schürfen, Picke und
   * Brechstange herstellen) und setzt sie dann gegen das Tor eines gegnerischen Weltwunders ein.
   */
  private prepareAttack(target: Wonder | undefined): void {
    const { pathfinder, actions } = this.game;
    const me = this.me;
    const held = me.item;

    if (held === "Brechstange") {
      if (target?.intact) {
        this.intent = "Angriff: Tor des Weltwunders aufbrechen";
        // Das nächste heile Tor (die Wegsuche nimmt von beiden das nähere, das erreichbar ist)
        const hit = pathfinder.thenDo(
          me,
          (c, y, x) => c.ch === Glyph.GATE && !Tiles.isDiamondGate(c) && target.hasGateAt(y, x),
          () => actions.act(me),
        );
        if (!hit) this.wander();
      } else {
        this.intent = "Angriff: Brechstange bereit, wartet auf ein Ziel";
      }
      return;
    }

    if (this.ensureWorkshops(true)) return;

    if (held === "Eisen") {
      this.intent = "Angriff: Eisen zur Schmiede tragen";
      if (!pathfinder.approachClearing(me, isDoor(Door.SMITHY))) this.wander();
      return;
    }
    this.intent = "Angriff: Material für die Brechstange suchen";
    if (!this.gatherIron(true)) this.wander();
  }

  /**
   * Baut die Werkstatt (Picke für das Eisen) und, wenn `smithy`, die Schmiede (Brechstange), falls er
   * keine erreichbare hat. Gibt true zurück, solange er damit beschäftigt ist.
   */
  private ensureWorkshops(smithy: boolean): boolean {
    const { builder, chores } = this.game;
    const me = this.me;
    const needed = smithy ? ([[Door.SMITHY, B.SMITHY], [Door.WORKSHOP, B.WORKSHOP]] as const) : ([[Door.WORKSHOP, B.WORKSHOP]] as const);
    for (const [door, building] of needed) {
      if (this.usable(door)) continue;
      this.intent = `Angriff: ${BUILDINGS[building].name} bauen`;
      if (me.site && me.site.building !== building) builder.cancel(me);
      if (me.site) {
        if (!chores.supply(me, me.site)) this.wander();
      } else if (!this.place(building, [2, 1]) && !this.clearSpaceFor(building)) {
        this.wander();
      }
      return true;
    }
    return false;
  }

  /**
   * Besorgt Eisen: Holz sammeln, in der Werkstatt zur Picke machen, damit eine Eisenader anschlagen.
   * Macht einen Schritt (Eisen selbst liefert der Aufrufer ab: Schmiede oder Tor). Die Absicht setzt der Aufrufer.
   * Eine liegende Brechstange hebt nur auf, wer sie braucht (`forAttack`), sonst trägt er sie ewig hin und her.
   * Gibt false zurück, wenn es nichts dafür zu tun gibt (kein Berg, kein Holz): Der Aufrufer entscheidet dann.
   */
  private gatherIron(forAttack: boolean): boolean {
    const { world, pathfinder, chores } = this.game;
    const me = this.me;
    const held = me.item;
    if (isPick(held)) return pathfinder.work(me, isKnownVein(world, "Eisen")) || pathfinder.work(me, isUnknownVein(world));
    if (held === "Holz") return pathfinder.approachClearing(me, isDoor(Door.WORKSHOP));
    if (held) {
      chores.dumpLoad(me);
      return true;
    }
    const items: readonly ItemName[] = forAttack ? ["Brechstange", "Eisen", ...PICKS, "Holz"] : ["Eisen", ...PICKS, "Holz"];
    return items.some((item) => pathfinder.approach(me, isItem(item))) || pathfinder.work(me, isTree);
  }

  /** Hat das eigene Weltwunder noch ein heiles Tor (zum Hineinbringen)? */
  private hasIntactGate(wonder: Wonder): boolean {
    const { screen } = this.game.world;
    return wonder.gates.some((g) => screen.get(g.row, g.col)?.ch === Glyph.GATE);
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
    const { world, placement, chores } = this.game;
    const me = this.me;

    let zone = me.spaceWanted;
    if (!zone || zone.building !== building || placement.cost(building, zone.row, zone.col) < 0) {
      zone = me.spaceWanted = null;
      let best = Infinity;
      const costOf = placement.costGrid(building);
      for (let row = 3; row < 20; row++) {
        for (let col = 2; col < 80; col++) {
          if (this.rejected.has(building * 1e4 + row * 100 + col)) continue;
          const cost = costOf(row, col);
          const score = cost * 10 + Math.abs(row - me.row) + Math.abs(col - me.col);
          if (cost > 0 && score < best) {
            best = score;
            zone = { building, row, col, asked: world.time };
          }
        }
      }
      me.spaceWanted = zone;
    }
    if (!zone) return false;
    zone.asked = world.time; // Arbeiter helfen nur, solange der Spieler den Platz wirklich sucht
    const name = BUILDINGS[building].name;

    const done = chores.clearZone(me, zone);
    if (done) {
      this.intent = `Platz räumen für ${name}: ${done}`;
      return true;
    }

    // Nichts mehr zu räumen und trotzdem kein Platz: diesen Bauplatz nicht nochmals versuchen
    this.rejected.add(building * 1e4 + zone.row * 100 + zone.col);
    me.spaceWanted = null;
    return false;
  }

  /** Will er noch Häuser versorgen ("boomen")? */
  private wantsWorkers(): boolean {
    return this.me.points < this.personality.houses;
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
    // Gleich wie `screen.some(isDoor(doorLetter))`, aber ohne den Bildschirm abzusuchen: Eine Tür hat genau ein Aussehen.
    return !this.game.world.screen.absent(isDoor(doorLetter).looks!);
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
        if (this.feedsWonder()) return this.wonderGate;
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

  /**
   * Kommt die nächste Wurst ins eigene Weltwunder? Steht es, gehen die Gäste vor weiteren Häusern. Umgekehrt
   * gewann der Boomer nur 10 statt 26 von 67 Partien (docs/wonder-feast.md).
   */
  private feedsWonder(): boolean {
    const wonder = this.game.world.wonderOf(this.me);
    return wonder !== undefined && wonder.needsSausages;
  }

  /** Ein heiles Tor des eigenen Weltwunders. */
  private readonly wonderGate: CellMatch = (cell, row, col) =>
    cell.ch === Glyph.GATE && (this.game.world.wonderOf(this.me)?.hasGateAt(row, col) ?? false);

  /** Gibt es noch Eisen für ein kaputtes Tor (in der Hand, am Boden oder vielleicht in einem Berg)? */
  private canRepair(): boolean {
    const { world } = this.game;
    return this.me.item === "Eisen" || this.me.item === "Diamant" || world.tally().items.Eisen > 0 ||
      world.screen.some(isKnownVein(world, "Eisen")) || world.screen.some(isUnknownVein(world));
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
