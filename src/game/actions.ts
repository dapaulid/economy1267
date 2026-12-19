import { Color, Glyph } from "../core/charset";
import type { Cell } from "../core/screen";
import { FIELD, TIMING, WORK_TICKS } from "../config";
import { Door } from "./buildings";
import type { Builder } from "./builder";
import { IRON_PICK_BREAK, ITEMS, Tiles, isCrowbar, isPick, type HeldItem, type ItemName } from "./tiles";
import { isMaterial } from "./construction-site";
import type { Unit, Work, WorkOutcome } from "./units";
import type { World } from "./world";

/** Ereignisse, auf die das Spiel von aussen reagiert. */
export interface ActionHooks {
  /** Eine Figur hat ein Haus mit Wurst versorgt: Es zieht ein neuer Arbeiter ein. */
  houseFed(unit: Unit): void;
}

/**
 * Die Dinge, die eine Figur tun kann: laufen, ein Gebäude betreten, etwas
 * bearbeiten (Aktionstaste), ablegen. Menschen und Computer benutzen dieselben Aktionen.
 */
export class Actions {
  constructor(
    private readonly world: World,
    private readonly builder: Builder,
    private readonly hooks: ActionHooks,
  ) {}

  // ---- Laufen ---------------------------------------------------------------

  /**
   * Ein Schritt in Richtung (dr, dc). Die Figur dreht sich immer zuerst.
   * Das Feld davor kann frei sein (laufen), ein Gegenstand (aufheben, wenn die Hände
   * leer sind), ein eigenes Tor (durchgehen, Gold ins Weltwunder), ein aufgebrochenes Tor des Gegners
   * (Gold klauen) oder ein Eingang (Gebäude benutzen).
   */
  move(unit: Unit, dr: number, dc: number): void {
    const { screen } = this.world;
    unit.dir = [dr, dc];
    const row = unit.row + dr;
    const col = unit.col + dc;
    const cell = screen.get(row, col);
    if (!cell || row < FIELD.top || row > FIELD.bottom || col < FIELD.left || col > FIELD.right) return;

    // Durch ein aufgebrochenes Tor eines gegnerischen Weltwunders holt der Spieler (nicht seine Arbeiter)
    // mit leeren Händen ein Gold heraus, das zuletzt eingebrachte. Er bleibt draussen stehen.
    const wonder = this.world.wonderAt(row, col);
    if (wonder && wonder.owner !== unit.boss && unit === unit.boss && wonder.gold > 0 && cell.ch === Glyph.SPACE && !unit.item) {
      wonder.gold--;
      wonder.paint(screen);
      unit.item = "Gold";
      for (let i = 0; i < 4; i++) this.world.sound.beep(900 - i * 150, 0.05, i * 0.06);
      return;
    }

    const item = Tiles.itemAt(cell);
    if ((cell.ch === Glyph.SPACE && !cell.lock) || (item && !unit.item)) {
      if (item) unit.item = item;
      this.stepTo(unit, row, col, null);
    } else if (Tiles.isGateOf(cell, unit.color)) {
      // Mit Gold ins eigene Weltwunder: Es füllt einen Goldplatz. Ein Diamant füllt das Dach (nur einer).
      // Sonst durchgehen und das Tor merken.
      if (wonder && !wonder.complete && this.exchange(unit, "Gold", null)) {
        wonder.addGold();
        wonder.paint(this.world.screen);
        return;
      }
      if (wonder && !wonder.diamond && this.exchange(unit, "Diamant", null)) {
        wonder.addDiamond();
        wonder.paint(this.world.screen);
        for (let i = 0; i < 6; i++) this.world.sound.beep(800 + i * 200, 0.06, i * 0.07);
        return;
      }
      this.stepTo(unit, row, col, cell);
    } else if (Tiles.isDoorCell(cell)) {
      this.enterDoor(unit, String.fromCharCode(cell.ch), row, col);
    }
  }

  /** Setzt die Figur auf ein neues Feld. `under` ist die Zelle, die unter ihr bleibt (Tor), sonst null. */
  private stepTo(unit: Unit, row: number, col: number, under: Cell | null): void {
    this.world.leave(unit);
    unit.under = under;
    unit.row = row;
    unit.col = col;
    this.world.screen.put(row, col, unit.glyph, unit.color, Color.GREEN);
  }

  // ---- Gebäude betreten -------------------------------------------------------

  /** Tauscht den getragenen Gegenstand. Die Figur verschwindet kurz im Gebäude. */
  private exchange(unit: Unit, need: HeldItem, give: HeldItem | null): boolean {
    if (unit.item !== need) return false;
    unit.item = give;
    unit.hideUntil = this.world.time + TIMING.DOOR_HIDE;
    this.world.sound.beep(600);
    return true;
  }

  /** Die Figur läuft gegen einen Eingang: Je nach Gebäude verwandelt sich ihr Gegenstand. */
  private enterDoor(unit: Unit, letter: string, row: number, col: number): void {
    const { screen } = this.world;
    // Innenfläche von Acker und Schweinestall, relativ zum Eingang
    const interior: [number, number][] = [];
    for (let y = row - 2; y < row; y++) for (let x = col + 2; x < col + 6; x++) interior.push([y, x]);

    switch (letter) {
      case Door.SMITHY:
        if (!this.exchange(unit, "Eisen", "Brechstange")) this.exchange(unit, "Diamant", "Diamant-Brechstange");
        break;
      case Door.WORKSHOP:
        if (!this.exchange(unit, "Holz", "Picke") && !this.exchange(unit, "Eisen", "Eisen-Picke")) this.exchange(unit, "Diamant", "Diamant-Picke");
        break;
      case Door.BUTCHER:
        this.exchange(unit, "Schwein", "Wurst");
        break;
      case Door.FORESTER:
        this.exchange(unit, "Wasser", "Setzling");
        break;
      case Door.FARM:
        // Jedes Wasser lässt den Acker eine Stufe reifen: leer -> ░ -> ▒ -> ▓ (erntereif)
        if (this.exchange(unit, "Wasser", null)) {
          const next: Record<number, number> = {
            [Glyph.SPACE]: Glyph.FIELD_SOWN,
            [Glyph.FIELD_SOWN]: Glyph.FIELD_GROWING,
            [Glyph.FIELD_GROWING]: Glyph.FIELD_RIPE,
          };
          for (const [y, x] of interior) {
            const stage = next[screen.get(y, x)?.ch ?? -1];
            if (stage) screen.put(y, x, stage, Color.YELLOW, Color.GREEN);
          }
        }
        break;
      case Door.STY: {
        // Weizen wird zu einem Schwein auf einem freien Stallfeld
        const spot = interior.find(([y, x]) => this.world.free(y, x));
        if (spot && this.exchange(unit, "Weizen", null)) {
          screen.put(spot[0], spot[1], Glyph.SMILEY, Color.LIGHT_RED, Color.GREEN);
        }
        break;
      }
      case Door.HOUSE: {
        // Nur das Haus des eigenen Spielers, das noch keine Wurst hatte (farbige Marke)
        const mark = screen.get(row - 1, col + 1);
        if (mark?.fg === unit.color && this.exchange(unit, "Wurst", null)) {
          screen.put(row - 1, col + 1, Glyph.FENCE_CORNER, Color.WHITE, unit.color);
          unit.boss.points++;
          this.hooks.houseFed(unit);
        }
        break;
      }
    }
  }

  // ---- Aktionstaste -------------------------------------------------------------

  /** Läuft gerade jemand anderes an genau diesem Feld mit einer Arbeit? */
  private isBeingWorkedOn(unit: Unit, row: number, col: number): boolean {
    const key = `${row},${col}`;
    return this.world.units.some((u) => u !== unit && u.work?.key === key);
  }

  /**
   * Aktionstaste: wirkt auf das Feld, das vor der Figur liegt.
   * Bäume fällen, Stein hauen, Berg bearbeiten, Wasser schöpfen, ernten,
   * Tore aufbrechen oder reparieren und Material auf dem Fundament abliefern.
   */
  act(unit: Unit): void {
    const { world } = this;
    const { screen } = world;
    const row = unit.row + unit.dir[0];
    const col = unit.col + unit.dir[1];
    const cell = screen.get(row, col);
    if (!cell || unit.work || this.isBeingWorkedOn(unit, row, col)) return;

    const boss = unit.boss;
    const foe = world.opponentOf(boss);

    // Brechstange gegen ein gegnerisches Fundament (die Diamant-Brechstange bleibt ganz)
    if (isCrowbar(unit.item) && foe.site?.contains(row, col)) {
      this.builder.cancel(foe);
      if (unit.item === "Brechstange") unit.item = null;
      unit.brain?.onRaid?.();
      return;
    }

    // Ein aufgebrochenes Tor des eigenen Weltwunders mit einem Eisen reparieren (derselbe Rohstoff wie
    // die Brechstange: Wer die bessere Eisenwirtschaft hat, gewinnt die Materialschlacht). Mit einem
    // Diamanten wird es ein Diamant-Tor (weiss mit Kreis in Spielerfarbe), das keine Brechstange mehr aufbricht.
    const wonder = world.wonderAt(row, col);
    if (wonder && wonder.owner === boss && (unit.item === "Eisen" || unit.item === "Diamant") && cell.ch === Glyph.SPACE) {
      if (unit.item === "Diamant") screen.put(row, col, Glyph.GATE, Color.WHITE, unit.color);
      else screen.put(row, col, Glyph.GATE, unit.color, Color.GREEN);
      unit.item = null;
      return;
    }

    if (Tiles.isTree(cell)) {
      this.startWork(unit, row, col, WORK_TICKS.HEAVY, { kind: "yield", item: "Holz" });
    } else if (cell.ch === Glyph.FIELD_RIPE) {
      this.startWork(unit, row, col, WORK_TICKS.HEAVY, { kind: "yield", item: "Weizen" });
    } else if (Tiles.isRock(cell, Color.DARK_GRAY)) {
      this.startWork(unit, row, col, WORK_TICKS.HEAVY, { kind: "yield", item: "Stein" });
    } else if (Tiles.isRock(cell, Color.BROWN) && isPick(unit.item)) {
      // Die Picke hält nur einen Schlag, die Eisen-Picke bricht mit 1 zu 5, die Diamant-Picke nie
      if (unit.item === "Picke" || (unit.item === "Eisen-Picke" && world.random() < IRON_PICK_BREAK)) unit.item = null;
      this.startWork(unit, row, col, WORK_TICKS.HEAVY, { kind: "mine" });
    } else if (Tiles.isRock(cell, Color.BLUE) && !unit.item) {
      this.startWork(unit, row, col, WORK_TICKS.WATER, { kind: "water" });
    } else if (cell.ch === Glyph.GATE && isCrowbar(unit.item) && !Tiles.isDiamondGate(cell)) {
      screen.grass(row, col);
      if (unit.item === "Brechstange") unit.item = null;
      for (let i = 0; i < 8; i++) world.sound.beep(100 + i * 30, 0.05, i * 0.05);
    } else if (boss.site?.contains(row, col)) {
      this.deliver(unit, row, col);
    }
  }

  /**
   * Ergebnis eines Schlags auf einen braunen Berg: je zur Hälfte Stein oder das Metall seiner Ader. Im Feld
   * eines versteckten Diamanten liegt danach der Diamant.
   */
  private mine(row: number, col: number): void {
    const { world } = this;
    if (world.takeDiamond(row, col)) {
      world.putItem(row, col, "Diamant");
      for (let i = 0; i < 6; i++) world.sound.beep(1200 + (i % 2) * 400, 0.05, i * 0.06);
      return;
    }
    const vein = world.veinAt(row, col);
    const item: ItemName = vein && world.random() < 0.5 ? vein.metal : "Stein";
    if (vein && item !== "Stein") world.discovered.set(vein.id, vein.metal);
    world.putItem(row, col, item);
  }

  /** Liefert den getragenen Gegenstand auf dem Fundament ab. Ist alles da, wird fertig gebaut. */
  private deliver(unit: Unit, row: number, col: number): void {
    const { world } = this;
    const boss = unit.boss;
    const site = boss.site;
    const material = unit.item;
    if (!site || !site.contains(row, col) || !material || !isMaterial(material) || !site.accepts(material)) return;

    const next = site.nextCell;
    if (next) {
      world.screen.put(next[0], next[1], ITEMS[material].ch, ITEMS[material].fg, Color.GREEN);
      world.screen.lock(next[0], next[1]);
    }
    site.delivered.push(material);
    site.needs[material]--;
    unit.item = null;
    world.sound.beep(200, 0.3);
    if (site.complete) this.builder.finish(boss);
  }

  // ---- Arbeit ---------------------------------------------------------------------

  private startWork(unit: Unit, row: number, col: number, ticks: number, outcome: WorkOutcome): void {
    const cell = this.world.screen.get(row, col);
    if (!cell) return;
    unit.work = { key: `${row},${col}`, row, col, cell, ticks, outcome, progress: 0, nextAt: 0 };
  }

  /** Das Ergebnis einer fertigen Arbeit. */
  private finishWork(unit: Unit, work: Work): void {
    const { outcome } = work;
    switch (outcome.kind) {
      case "yield":
        this.world.putItem(work.row, work.col, outcome.item);
        break;
      case "mine":
        this.mine(work.row, work.col);
        break;
      case "water":
        unit.item = "Wasser";
        break;
    }
  }

  /** Lässt die laufende Arbeit einer Figur einen Takt weiterlaufen. */
  advanceWork(unit: Unit): void {
    const { world } = this;
    const work = unit.work;
    if (!work || world.time < work.nextAt) return;
    work.nextAt = world.time + TIMING.WORK_TICK;
    work.progress++;

    if (work.progress >= work.ticks) {
      unit.work = null;
      this.finishWork(unit, work);
    } else if (work.outcome.kind === "water") {
      world.sound.beep(500 + work.progress * 50, 0.05);
    } else if (work.progress % 2) {
      // Schlag-Animation: das Ziel blinkt als Strich
      world.sound.beep(200, 0.05);
      const stroke = unit.dir[0] ? Glyph.STROKE_V : Glyph.STROKE_H;
      world.screen.put(work.row, work.col, stroke, Color.DARK_GRAY, Color.GREEN);
    } else {
      world.screen.restore(work.row, work.col, work.cell);
    }
  }

  // ---- Ablegen ----------------------------------------------------------------------

  /**
   * Legt den getragenen Gegenstand ab. Ein Setzling wird gepflanzt.
   * Mit `keepDoorsClear` legt die Figur nichts vor einen Eingang. Das tut die KI, damit sie sich (und dem
   * Gegner) nicht selbst Türen zustellt. Ein Mensch darf hinlegen, wo er will (Tür des Gegners versperren).
   */
  putDown(unit: Unit, keepDoorsClear = false): void {
    const { world } = this;
    if (unit.item === "Setzling") {
      const row = unit.row + unit.dir[0];
      const col = unit.col + unit.dir[1];
      const at = world.free(row, col) ? ([row, col] as const) : world.near(unit.row, unit.col);
      if (at) {
        world.plant(at[0], at[1]);
        unit.item = null;
      }
      return;
    }
    // Auf das erste freie Feld in der Umgebung (3x3), von links oben beginnend
    for (let y = -1; y < 2; y++) {
      for (let x = -1; x < 2; x++) {
        const row = unit.row + y;
        const col = unit.col + x;
        if (unit.item && world.free(row, col) && !(keepDoorsClear && world.beforeDoor(row, col))) {
          world.drop(row, col, unit.item);
          unit.item = null;
          world.sound.beep(200);
        }
      }
    }
    // Kein Feld frei (z.B. in einer Sackgasse am Teich, in der nur ein anderer Gegenstand liegt):
    // Wasser schüttet man aus. Sonst käme die Figur nie wieder weg. Wasser gibt es ja unbegrenzt.
    if (unit.item === "Wasser") {
      unit.item = null;
      world.sound.beep(120);
    }
  }
}
