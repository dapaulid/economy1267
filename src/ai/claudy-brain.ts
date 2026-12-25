import { TIMING, WORK_TICKS } from "../config";
import { Glyph } from "../core/charset";
import type { Cell, CellMatch } from "../core/screen";
import { PICKS, Tiles, isPick, type ItemName } from "../game/tiles";
import { MATERIALS, type ConstructionSite } from "../game/construction-site";
import { B, BUILDINGS, Door } from "../game/buildings";
import type { Game } from "../game/game";
import type { Player } from "../game/units";
import type { Wonder } from "../game/wonder";
import { pick } from "../util/random";
import { DIRECTIONS } from "./pathfinder";
import { isTrap, pocketAt } from "./traps";
import { AiBrain, type AiBrainState } from "./ai-brain";
import type { BuildStep, Personality } from "./personality";
import { isDoor, isItem, isKnownVein, isPond, isRipeWheat, isStoneRock, isTree, isUnknownVein } from "./predicates";

/**
 * So nah (Felder, waagrecht plus senkrecht) muss der Gegner sein, damit Claudy Fallen meidet: Er muss ja
 * hinkommen, um den Ausgang zu verschliessen. Weiter weg wäre die Vorsicht nur ein Umweg.
 */
const RIVAL_NEAR = 10;
/**
 * Erst wenn das gegnerische Weltwunder so viel Gold hat (und mindestens so viel wie seins), bricht Claudy ein
 * Tor auf: Vorher ist jedes eigene Gold mehr wert als eine Brechstange (der Gegner bringt durchs zweite Tor
 * weiter Gold hinein, und seine Arbeiter schürfen, während Claudy schmiedet).
 */
const RIVAL_CLOSE = 0;
/**
 * Was Fällen oder Hauen kostet, in Schritten gerechnet (20 Schläge à 150 ms = 3 s, ein Schritt 220 ms):
 * So viel weiter darf ein liegendes Holz oder ein Stein sein und ist trotzdem schneller geholt.
 */
const HARVEST_STEPS = Math.round((WORK_TICKS.HEAVY * TIMING.WORK_TICK) / TIMING.COMPUTER_STEP);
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
 * So viele Häuser baut Claudy, wenn sein Weltwunder steht (für Arbeiter, die Gold schürfen). Seit dem Richtfest
 * ist 1 so gut wie keines, 2 und 3 sind schlechter (docs/wonder-feast.md).
 */
const HOUSES_AFTER_WONDER = 1;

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

/** Claudys Gedächtnis als reine Daten (zum Speichern, siehe `game-state.ts`). */
export interface ClaudyBrainState extends AiBrainState {
  personality: string;
  buildOrder: BuildStep[];
  patienceUntil: number;
  rejected: number[];
  clearingFor: { item: string; since: number } | null;
  goal: Goal | null;
  avoid: [string, number][];
  escaping: boolean;
}

/**
 * Claudys Charakter, kein Räuber. `houses` bleibt 0: Claudy baut sein Haus erst, wenn sein Weltwunder steht
 * (`HOUSES_AFTER_WONDER`, `booming` in `decide`).
 */
const CLAUDY: Personality = { name: "Claudy", houses: 0, wonderAfter: 0, raider: false };

/**
 * Claudy: der Computerspieler, den Claude entwickelt, mit dem Ziel, der stärkste im Spiel zu sein.
 *
 * Ein eigenes Gehirn, unabhängig von `ComputerBrain` (Boomer, Baumeister, Räuber): Änderungen hier
 * verändern die anderen Charaktere nicht. Es gelten dieselben Regeln wie für alle: nur die öffentlichen
 * Aktionen, dasselbe Denktempo, und Claudy sieht nur, was auf dem Bildschirm steht (z.B. nicht, welches
 * Metall in einem Berg steckt, solange niemand ihn angeschlagen hat).
 *
 * Ausgangslage (18.12.2026): eine Kopie von `ComputerBrain` mit dem Charakter des Baumeisters, der bis
 * dahin am häufigsten gewann. Was sich seitdem geändert hat und warum, steht in docs/claudy.md.
 *
 * Die Entscheidungen in think(), von oben nach unten:
 * 0. Kaputtes Tor des eigenen Weltwunders reparieren.
 * 1. Angreifen (Brechstange besorgen und Tore aufbrechen), falls nötig.
 * 2. Försterei: ist das Holz knapp, wieder aufforsten.
 * 3. Eine angefangene Baustelle beliefern.
 * 4. Das eigene Weltwunder pflegen (Gold schürfen), sobald ein Haus versorgt ist.
 * 5. Steht das Weltwunder, die Produktionskette bis zu einem versorgten Haus aufbauen (Arbeiter schürft Gold mit).
 * 6. Vorher Werkstatt und Weltwunder.
 * 7. Hat er nichts zu tun, Rohstoffe vorrätig halten.
 */
export class ClaudyBrain extends AiBrain {
  readonly interval = TIMING.COMPUTER_STEP;
  readonly label: string;
  /** Claudys Charakter. Die Felder sind dieselben wie bei den anderen, damit der übernommene Code läuft. */
  readonly personality: Personality = CLAUDY;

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
  /**
   * Er ist eingeschlossen und befreit sich gerade (`escape`). Ohne dieses Gedächtnis würde er die Last, die
   * er dafür abgelegt hat, beim nächsten Gedanken gleich wieder aufheben.
   */
  private escaping = false;

  constructor(
    game: Game,
    private readonly me: Player,
    readonly buildOrder: readonly BuildStep[],
  ) {
    super(game, me);
    this.label = `COMPUTER: ${CLAUDY.name}`;
    this.patienceUntil = game.world.time + TIMING.PATIENCE;
  }

  override save(): ClaudyBrainState {
    return {
      ...super.save(),
      personality: this.personality.name,
      buildOrder: this.buildOrder.map(([door, building]) => [door, building] as BuildStep),
      patienceUntil: this.patienceUntil,
      rejected: [...this.rejected],
      clearingFor: this.clearingFor && { ...this.clearingFor },
      goal: this.goal && { ...this.goal },
      avoid: [...this.avoid],
      escaping: this.escaping,
    };
  }

  override load(state: ClaudyBrainState): void {
    super.load(state);
    this.patienceUntil = state.patienceUntil;
    this.rejected.clear();
    for (const key of state.rejected) this.rejected.add(key);
    this.clearingFor = state.clearingFor && { ...state.clearingFor };
    this.goal = state.goal && { ...state.goal };
    this.avoid.clear();
    for (const [item, until] of state.avoid) this.avoid.set(item, until);
    this.escaping = state.escaping;
  }

  protected decide(): void {
    const { world, pathfinder, builder, chores } = this.game;
    const me = this.me;
    const held = me.item;
    const site = me.site;
    const rival = world.opponentOf(me);
    const ownWonder = world.wonderOf(me);
    const rivalWonder = world.wonderOf(rival);
    // Erst das Weltwunder, dann ein Haus: Der Arbeiter schürft danach Gold mit. Vor dem Weltwunder kostete ein Haus
    // zu viel Tempo ("ein Haus wie der Baumeister", docs/claudy.md), danach ist der Vorsprung da und Gold zählt.
    const booming = this.wantsWorkers();
    // Würste braucht er für seine Häuser und für die Gäste im Weltwunder (Richtfest, docs/wonder-feast.md)
    const farming = booming || (ownWonder?.needsSausages ?? false);
    const trees = () => world.tally().trees;
    const lying = (item: ItemName) => world.tally().items[item];
    this.intent = "nichts zu tun";

    // Mit Last in einer Falle, und der Gegner ist nah: hinaus, bevor er den Ausgang verschliesst. Das kann mit
    // einem Ziel in der Falle kollidieren (Partie 2: Gang zur Werkstatt, Claudy pendelt hinein und hinaus), bis
    // der Ausbruch das Pendeln bricht. Beides war im Turnier schlechter: Türen in Fallen meiden (200 Spielfelder,
    // Siege / Niederlagen / offen: 384 / 4 / 12 statt 388 / 4 / 8) und nur aus "tödlichen" Fallen fliehen, in denen
    // kein Platz zum Ablegen bleibt (300 Spielfelder: 578 / 7 / 15 statt 584 / 5 / 11). Siehe docs/claudy.md.
    if (held && this.risky(me.row, me.col)) {
      this.intent = "Falle: hinaus, bevor der Gegner den Ausgang verschliesst";
      if (pathfinder.approach(me, this.safeGround)) return;
    }

    // Eingeschlossen und schon dabei, sich zu befreien: weitermachen, bis er draussen ist
    if (this.escaping) {
      if (this.escape()) return;
      this.escaping = false;
    }

    // 0. Ist ein Tor des eigenen Weltwunders kaputt, kann der Gegner Gold klauen: erst reparieren. Getragenes
    // Gold (oder einen Diamanten) bringt er aber zuerst durchs heile Tor hinein.
    const deliverable = ownWonder !== undefined && ownWonder.accepts(held) && (held !== "Wurst" || this.feedsWonder());
    const broken = ownWonder !== undefined && !ownWonder.intact;
    const repairable = broken && this.canRepair();
    if (ownWonder && repairable && !(deliverable && this.hasIntactGate(ownWonder))) return this.repairGate(ownWonder);

    // Gold, Diamant und die Würste fürs Richtfest gehören ins eigene Weltwunder
    if (ownWonder && deliverable) return this.fillWonder(ownWonder);

    // Ein liegender Diamant zählt 6 Gold: sofort holen, egal was Claudy gerade vorhat. Vorher holte er ihn nur
    // beim Gold-Schürfen, nie beim Hausbau, Aufforsten oder Angriff (Feld 35: Diamant lag, 6 Gold drin, verloren)
    if (ownWonder?.needsGold && !held && lying("Diamant") > 0) {
      this.intent = "Weltwunder: Diamant holen";
      if (pathfinder.approach(me, isItem("Diamant"))) return;
    }

    // Liegendes Gold ebenso, auch mitten im Hausbau. Gegen die anderen Charaktere bringt das nichts Messbares, aber
    // gegen Claude lief er mit 8 von 10 Gold an zwei liegenden vorbei und baute einen Schweinestall (Partie 4)
    if (ownWonder?.needsGold && !held && lying("Gold") > 0) {
      this.intent = "Weltwunder: liegendes Gold holen";
      if (pathfinder.approach(me, isItem("Gold"))) return;
    }

    // Ein Tor des gegnerischen Weltwunders ist offen: Gold herausholen, aber nur, wenn er es behalten kann
    // (eigenes Weltwunder). Ohne das legte die KI die Beute vor dem Tor ab und sperrte den Besitzer aus.
    if (rivalWonder && !rivalWonder.intact && rivalWonder.gold > 0 && !held && ownWonder?.needsGold) {
      this.intent = "Angriff: Gold aus dem offenen Tor klauen";
      const gate: CellMatch = (cell, y, x) => cell.ch === Glyph.SPACE && rivalWonder.hasGateAt(y, x);
      if (pathfinder.approach(me, gate)) return;
    }

    // 1. Angriff. Ausser im Wettrennen: Baut Claudy selbst am Weltwunder und fehlt ihm höchstens gleich viel
    // wie dem Gegner (das gelieferte Material liegt sichtbar auf dem Fundament), baut er weiter. Für den
    // Angriff bräuchte er eine Schmiede, und die kostet ihn sein Fundament (eine Baustelle zur Zeit). So hat
    // er in Danis Partie 1 sein Weltwunder aufgegeben (docs/claudy.md). Mit Brechstange greift er trotzdem an.
    const missing = (s: ConstructionSite): number => MATERIALS.reduce((sum, m) => sum + s.needs[m], 0);
    const racing =
      site?.building === B.WONDER && rival.site?.building === B.WONDER && !rivalWonder &&
      held !== "Brechstange" && missing(site) <= missing(rival.site);
    // Ein offenes Tor nützt nur, wer dort klaut und die Beute behält (eigenes Weltwunder): Durchs zweite Tor bringt
    // der Gegner weiter Gold hinein. Darum Tore nur angreifen, wenn der Gegner mindestens gleich weit ist.
    // Fundamente zerstört die Brechstange seit 3.0 nicht mehr (wie im Original, nur Tore).
    const rivalAhead = rivalWonder !== undefined && ownWonder !== undefined && rivalWonder.value >= ownWonder.value &&
      rivalWonder.value >= RIVAL_CLOSE;
    const attack = rivalWonder?.intact && rivalWonder.gold > 0 && rivalAhead && this.breakableGate(rivalWonder);
    // Gibt es kein Eisen mehr, sucht er auch keines für eine Brechstange.
    if (attack && !racing && !(broken && !repairable)) {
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
      this.intent = `${racing ? "Wettrennen, " : ""}Baustelle beliefern: ${BUILDINGS[site.building].name}`;
      if (!this.supply(site)) this.wander();
      return;
    }

    // 4. Eigenes Weltwunder: Sind die Gäste satt, fehlt nur noch Gold (kaputte Tore hat Punkt 0 schon repariert)
    if (ownWonder && !farming) return this.fillWonder(ownWonder);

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

    // Droht ein Überfall (es gibt eine Schmiede oder der Gegner trägt eine Brechstange), erst das Gold fürs
    // Weltwunder schürfen, dann das Fundament legen: Gold dauert am längsten (Holz zur Werkstatt, Picke,
    // Goldader, nur jeder zweite Schlag), und ein offenes Fundament zerstört der Gegner mit der Brechstange.
    // Ohne Drohung zählt Tempo mehr: Wer sein Weltwunder zuerst hat, gewinnt meistens.
    const threat = this.has(Door.SMITHY) || rival.item === "Brechstange";
    if (wanted === B.WONDER && threat && this.gatherIronFirst()) return;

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
      if (needed && !this.avoiding(item) && pathfinder.approachClearing(me, this.safeItem(item))) {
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

  /**
   * Schürft das Eisen fürs Weltwunder, bevor das Fundament gelegt wird (es bleibt am Boden liegen, wo der
   * Berg war). Gibt false zurück, wenn genug Eisen daliegt oder sich keines beschaffen lässt.
   */
  private gatherIronFirst(): boolean {
    const { world, pathfinder, chores } = this.game;
    const me = this.me;
    const held = me.item;
    // Hat er eine Burg, zählt nur das Eisen im Burghof: Liegendes Eisen hob der Räuber auf und schmiedete
    // daraus Brechstangen (Spielfeld 54). Ohne Burg bleibt es, wo der Berg war.
    const castle = this.castleGates().length > 0;
    const stored = castle ? this.yardItems("Eisen") : world.tally().items.Eisen;
    const missing = BUILDINGS[B.WONDER].iron - stored - (held === "Eisen" ? 1 : 0);
    if (missing <= 0 || !this.has(Door.WORKSHOP)) return false;
    this.intent = `Eisen fürs Weltwunder schürfen (fehlt ${missing})`;
    // Fehlt danach noch mehr, wird aus dem Eisen eine Eisen-Picke: Sie bricht nur mit 1 zu 5 (`IRON_PICK_BREAK`),
    // gibt also im Mittel 5 Schläge und 2½ Eisen. Eine Holz-Picke hält einen Schlag (½ Eisen).
    if (held === "Eisen" && world.tally().items["Eisen-Picke"] === 0 && this.usable(Door.WORKSHOP)) {
      this.intent += ", erst eine Eisen-Picke";
      return pathfinder.approachClearing(me, isDoor(Door.WORKSHOP));
    }
    if (held === "Eisen" && castle && this.stash()) return true;
    // Liegendes Eisen (nicht schon im Hof) aufheben, um es in die Burg zu bringen
    if (!held && castle) {
      const yard = this.yardCells();
      const loose: CellMatch = (cell, row, col) => this.safeItem("Eisen")(cell, row, col) && !yard.has(row * 100 + col);
      if (pathfinder.approach(me, Object.assign(loose, { looks: isItem("Eisen").looks }))) return true;
    }
    // Mit Picke nur, solange nicht genug Eisen daliegt (die Eisen-Picke hält oft noch, wenn es reicht)
    const enough = world.tally().items.Eisen >= BUILDINGS[B.WONDER].iron;
    if (isPick(held) && !enough) return pathfinder.work(me, isKnownVein(world, "Eisen")) || pathfinder.work(me, isUnknownVein(world));
    if (held === "Holz" && world.tally().items.Picke === 0) return pathfinder.approachClearing(me, isDoor(Door.WORKSHOP));
    if (held) {
      chores.dumpLoad(me);
      return true;
    }
    return PICKS.some((pick) => pathfinder.approach(me, this.safeItem(pick))) || this.fetch("Holz");
  }

  /**
   * Holz oder Stein besorgen: eine liegende Ware aufheben oder einen Baum fällen bzw. Fels hauen, je
   * nachdem, was schneller geht. Die anderen Charaktere nehmen immer zuerst die liegende Ware, auch am
   * anderen Ende der Karte. Dani hat das ausgenutzt: ein Holz als Köder in eine Höhle legen und den Ausgang
   * mit einem Stein verschliessen (docs/claudy.md, Partie 1).
   */
  private fetch(item: "Holz" | "Stein"): boolean {
    const { pathfinder } = this.game;
    const me = this.me;
    const source = item === "Holz" ? isTree : isStoneRock;
    const lyingAt = pathfinder.steps(me, this.safeItem(item));
    const sourceAt = pathfinder.steps(me, source);
    if (lyingAt !== null && (sourceAt === null || lyingAt <= sourceAt + HARVEST_STEPS)) return pathfinder.approach(me, this.safeItem(item));
    return pathfinder.work(me, source) || pathfinder.approach(me, this.safeItem(item));
  }

  /**
   * Wie `Chores.supply` (Material besorgen und abliefern, fehlt Holz, nimmt er Stein und umgekehrt), aber
   * mit `fetch`: Claudy wägt ab, ob liegendes Material oder Baum und Fels näher sind. Eine eigene Kopie,
   * damit sich die anderen Charaktere nicht ändern.
   */
  private supply(site: ConstructionSite): boolean {
    const { world, pathfinder, chores } = this.game;
    const me = this.me;
    const held = me.item;
    const needs = MATERIALS.filter((m) => site.needs[m] > 0);
    // Eisen gibt es nur mit Picke, und die baut die Werkstatt
    const wantsIron = needs.includes("Eisen") && this.has(Door.WORKSHOP);

    if (held && site.accepts(held)) return pathfinder.work(me, (_cell, y, x) => site.contains(y, x));
    if (wantsIron && isPick(held)) {
      return pathfinder.work(me, isKnownVein(world, "Eisen")) || pathfinder.work(me, isUnknownVein(world));
    }
    if (wantsIron && held === "Holz") return pathfinder.approachClearing(me, isDoor(Door.WORKSHOP));
    if (held) {
      chores.dumpLoad(me);
      return true;
    }
    return needs.some((material) => {
      if (material === "Eisen") {
        return wantsIron && (pathfinder.approach(me, this.safeItem("Eisen")) || pathfinder.approach(me, this.safeItem("Picke")) || this.fetch("Holz"));
      }
      return this.fetch(material);
    });
  }

  /** Ein Tor des eigenen Weltwunders ist aufgebrochen: Eisen besorgen und es reparieren. */
  private repairGate(wonder: Wonder): void {
    const { pathfinder, actions } = this.game;
    const me = this.me;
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
      // Gibt es keins mehr, bleibt das Tor offen, und er bringt weiter Gold durchs heile.
      this.intent = "Weltwunder: Eisen für das Tor besorgen";
      if (this.ensureWorkshops(false) || this.gatherIron(false)) return;
      if (this.hasIntactGate(wonder) && wonder.needsGold) return this.fillWonder(wonder);
      this.wander();
    }
  }

  /**
   * Das eigene Weltwunder steht: Gold schürfen (Werkstatt, Picke oder Eisen-Picke, Goldader) und durch ein Tor
   * hineinbringen, ebenso einen Diamanten (zählt wie 6 Gold), solange keiner drin ist.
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
    if (!me.item && wantsDiamond && pathfinder.approach(me, this.safeItem("Diamant"))) {
      this.intent = "Weltwunder: Diamant holen";
      return;
    }
    if (!chores.fetchMetal(me, "Gold")) this.wander();
  }

  /**
   * Bringt die Last in den Hof der eigenen Burg: Durch ihr Tor kommt nur der Besitzer. Er tritt ins Tor und legt
   * sie von dort in den Hof. Gibt false zurück ohne erreichbare Burg mit Platz im Hof.
   */
  private stash(): boolean {
    const { world, pathfinder, actions } = this.game;
    const me = this.me;
    const inGate = me.under?.ch === Glyph.GATE && !world.wonderAt(me.row, me.col);
    if (inGate && this.yardHasRoom(me.row, me.col)) {
      this.intent = `${me.item} in der Burg ablegen`;
      actions.putDown(me, true);
      return true;
    }
    if (!pathfinder.approach(me, this.castleWithRoom)) return false;
    this.intent = `${me.item} in die eigene Burg bringen`;
    return true;
  }

  /** Die Tore seiner Burgen (Tore in seiner Farbe, die nicht zum Weltwunder gehören). */
  private castleGates(): [number, number][] {
    const { world } = this.game;
    const gates: [number, number][] = [];
    world.screen.some((cell, row, col) => {
      if (cell.ch === Glyph.GATE && cell.fg === this.me.color && !world.wonderAt(row, col)) gates.push([row, col]);
      return false;
    });
    return gates;
  }

  /** Die Felder im Hof seiner Burgen (die drei hinter jedem Tor), als `row * 100 + col`. */
  private yardCells(): Set<number> {
    const cells = new Set<number>();
    for (const [row, col] of this.castleGates()) for (const dc of [-1, 0, 1]) cells.add((row - 1) * 100 + col + dc);
    return cells;
  }

  /** So viele dieser Waren liegen im Hof seiner Burgen. */
  private yardItems(item: ItemName): number {
    const { screen } = this.game.world;
    let n = 0;
    for (const key of this.yardCells()) {
      const cell = screen.get(Math.floor(key / 100), key % 100);
      if (cell && Tiles.itemAt(cell) === item) n++;
    }
    return n;
  }

  /** Das Tor seiner eigenen Burg mit Platz im Hof. */
  private readonly castleWithRoom: CellMatch = (cell, row, col) =>
    cell.ch === Glyph.GATE && cell.fg === this.me.color && !this.game.world.wonderAt(row, col) && this.yardHasRoom(row, col);

  /** Ist hinter diesem Burgtor (die drei Felder darüber, im Hof) noch ein Feld frei? */
  private yardHasRoom(row: number, col: number): boolean {
    const { world } = this.game;
    return [-1, 0, 1].some((dc) => world.free(row - 1, col + dc));
  }

  /** Hat das Weltwunder noch ein heiles Tor (zum Hineinbringen)? */
  private hasIntactGate(wonder: Wonder): boolean {
    const { screen } = this.game.world;
    return wonder.gates.some((g) => screen.get(g.row, g.col)?.ch === Glyph.GATE);
  }

  /** Hat das Weltwunder noch ein Tor, das eine Brechstange aufbricht (heil und kein Diamant-Tor)? */
  private breakableGate(wonder: Wonder): boolean {
    const { screen } = this.game.world;
    return wonder.gates.some((g) => {
      const cell = screen.get(g.row, g.col);
      return cell !== undefined && cell.ch === Glyph.GATE && !Tiles.isDiamondGate(cell);
    });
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
        const hit = pathfinder.thenDo(me, (c, y, x) => c.ch === Glyph.GATE && !Tiles.isDiamondGate(c) && target.hasGateAt(y, x), () => actions.act(me));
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
    const { builder } = this.game;
    const me = this.me;
    const needed = smithy ? ([[Door.SMITHY, B.SMITHY], [Door.WORKSHOP, B.WORKSHOP]] as const) : ([[Door.WORKSHOP, B.WORKSHOP]] as const);
    for (const [door, building] of needed) {
      if (this.usable(door)) continue;
      this.intent = `Angriff: ${BUILDINGS[building].name} bauen`;
      if (me.site && me.site.building !== building) builder.cancel(me);
      if (me.site) {
        if (!this.supply(me.site)) this.wander();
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
    const items: readonly ItemName[] = forAttack ? ["Brechstange", "Eisen", ...PICKS] : ["Eisen", ...PICKS];
    return items.some((item) => pathfinder.approach(me, this.safeItem(item))) || this.fetch("Holz");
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

  // ---- Wahrnehmung -------------------------------------------------------------------

  /**
   * Gibt es ein Gebäude mit diesem Eingang, das er benutzen kann? Es darf jemand anderem gehören, aber
   * er muss hinkommen. Eine Werkstatt in einer Tasche aus Erzbergen hilft ihm nichts: Er baut dann selbst.
   */
  private usable(doorLetter: string): boolean {
    return this.has(doorLetter) && this.game.pathfinder.canReach(this.me, isDoor(doorLetter));
  }

  /** Will er noch Häuser versorgen? Erst wenn sein Weltwunder steht. */
  private wantsWorkers(): boolean {
    return this.game.world.wonderOf(this.me) !== undefined && this.me.points < HOUSES_AFTER_WONDER;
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
   * Kommt die nächste Wurst ins eigene Weltwunder? Ein wartendes eigenes Haus geht vor, solange er noch Arbeiter
   * will: Der Arbeiter schürft dann schon mit, während die Würste fürs Richtfest entstehen.
   */
  private feedsWonder(): boolean {
    const wonder = this.game.world.wonderOf(this.me);
    return wonder !== undefined && wonder.needsSausages && !(this.wantsWorkers() && this.hasOwnHouse());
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
    this.randomStep();
  }

  /**
   * Ein zufälliger Schritt (Umherirren und Ausbruch), aber nicht in eine Falle, solange der Gegner nah ist.
   * In Partie 1 hat Dani Claudy den Weg versperrt, und der Ausbruch führte Claudy in die Nische
   * (docs/claudy.md). Der Zufall wird immer gleich oft gezogen, ob Claudy dann geht oder stehen bleibt.
   */
  protected override randomStep(): void {
    // Findet er nichts, weil er eingeschlossen ist, sucht er nicht weiter, sondern befreit sich
    if (this.escape()) {
      this.escaping = true;
      return;
    }
    const me = this.me;
    const [dr, dc] = pick(DIRECTIONS, this.game.world.random);
    if (this.risky(me.row + dr, me.col + dc) && !this.risky(me.row, me.col)) {
      this.intent += " (bleibt stehen: Falle)";
      return;
    }
    this.game.actions.move(me, dr, dc);
  }

  // ---- Fallen ---------------------------------------------------------------------------

  /** Ist das Feld eine Falle (`ai/traps.ts`), und ist der Gegner nah genug, um sie zuzumachen? */
  private risky(row: number, col: number): boolean {
    const { world } = this.game;
    const rival = world.opponentOf(this.me);
    return Math.abs(rival.row - row) + Math.abs(rival.col - col) <= RIVAL_NEAR && isTrap(world, row, col);
  }

  /**
   * Eine liegende Ware, aber keine in einer Falle, solange der Gegner nah ist. Wer sie aufhebt, hat volle
   * Hände und kann einen Stein im Ausgang nicht mehr wegnehmen: So hat Dani Claudy mit einem Holz geködert.
   */
  private safeItem(item: ItemName): CellMatch {
    const plain = isItem(item);
    return Object.assign((cell: Cell, row: number, col: number) => plain(cell, row, col) && !this.risky(row, col), { looks: plain.looks });
  }

  /**
   * Befreit sich, wenn er in einer kleinen Tasche eingeschlossen ist (`pocketAt`): Last ablegen (mit vollen
   * Händen kann man nichts aufheben) und dann den Weg nach draussen freiräumen (Ware aufheben, Baum fällen,
   * Fels hauen). In Partie 2 stand Claudy 7 Minuten mit einer Picke in einer Ecke mit freien Feldern, statt
   * sie abzulegen und das Holz im Ausgang wegzunehmen. Gibt false zurück, wenn er nicht eingeschlossen ist.
   * Gegen eine Figur im Ausgang hilft das nicht (Figuren zählen als begehbar, sie gehen ja meistens weg).
   */
  private escape(): boolean {
    const { world, pathfinder, chores } = this.game;
    const me = this.me;
    const pocket = pocketAt(world, me.row, me.col);
    if (!pocket) return false;
    if (me.item) {
      this.intent = `Eingeschlossen: ${me.item} ablegen, um den Ausgang zu räumen`;
      chores.dumpLoad(me);
      return true;
    }
    this.intent = "Eingeschlossen: Ausgang freiräumen";
    const outside: CellMatch = (cell, row, col) => cell.ch === Glyph.SPACE && !cell.lock && !pocket.has(row * 100 + col);
    if (pathfinder.approachClearing(me, outside)) return true;
    this.intent = "Eingeschlossen: kein Ausweg";
    return false;
  }

  /** Ein freies Feld ausserhalb jeder Falle (zum Hinauslaufen). */
  private readonly safeGround: CellMatch = (cell, row, col) =>
    cell.ch === Glyph.SPACE && !cell.lock && !this.risky(row, col);
}
