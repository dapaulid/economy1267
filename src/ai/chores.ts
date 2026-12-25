import { MATERIALS, type ConstructionSite } from "../game/construction-site";
import { Door } from "../game/buildings";
import type { Game } from "../game/game";
import { Color, Glyph } from "../core/charset";
import type { Cell, CellMatch } from "../core/screen";
import { PICKS, Tiles, isPick } from "../game/tiles";
import type { Player, SpaceWanted, Unit } from "../game/units";
import type { Metal } from "../game/world-generator";
import type { Wonder } from "../game/wonder";
import { isDoor, isItem, isKnownVein, isPond, isStoneRock, isTree, isUnknownVein } from "./predicates";

/** So kurz muss es her sein, dass ein Spieler einen Bauplatz gebraucht hat, damit Arbeiter ihn noch räumen. */
const ZONE_FRESH = 5_000;

/**
 * Aufgaben, die Computerspieler und Arbeiter gemeinsam beherrschen:
 * Material zur Baustelle bringen und Wald pflanzen.
 *
 * Jede Methode macht höchstens einen Schritt pro Aufruf und meldet zurück, ob es
 * etwas zu tun gab (true) oder die Figur nichts Passendes finden konnte (false).
 */
export class Chores {
  constructor(private readonly game: Game) {}

  /**
   * Besorgt das Material, das die Baustelle noch braucht, und liefert es ab.
   * Fehlt Holz, nimmt die Figur Stein, und umgekehrt. So wird sie nie untätig,
   * solange irgendetwas Benötigtes beschaffbar ist.
   */
  supply(unit: Unit, site: ConstructionSite): boolean {
    const { pathfinder } = this.game;
    const held = unit.item;
    const needs = MATERIALS.filter((m) => site.needs[m] > 0);
    // Eisen gibt es nur mit Picke, und die baut die Werkstatt
    const wantsIron = needs.includes("Eisen") && this.hasWorkshop();

    if (held && site.accepts(held)) return pathfinder.work(unit, (_cell, y, x) => site.contains(y, x));
    if (wantsIron && (isPick(held) || held === "Holz")) return this.fetchMetal(unit, "Eisen");
    if (held) {
      this.dumpLoad(unit);
      return true;
    }

    return needs.some((material) => {
      if (material === "Eisen") return wantsIron && this.fetchMetal(unit, "Eisen");
      return (
        pathfinder.approach(unit, isItem(material)) ||
        pathfinder.work(unit, material === "Holz" ? isTree : isStoneRock)
      );
    });
  }

  /** Steht irgendwo eine Werkstatt (Picken)? */
  hasWorkshop(): boolean {
    return !this.game.world.screen.absent(isDoor(Door.WORKSHOP).looks!);
  }

  /**
   * Ein Schritt, um ein Metall zu besorgen: Liegt eines, aufheben. Sonst eine Picke (liegende oder aus Holz
   * in der Werkstatt) und damit erst die bekannte Ader, sonst einen unerforschten Berg anschlagen. Das Metall
   * liefert der Aufrufer ab. Trägt die Figur etwas anderes, tut sie nichts (false).
   */
  fetchMetal(unit: Unit, metal: Metal): boolean {
    const { world, pathfinder } = this.game;
    const held = unit.item;
    // Mit der Holz-Picke (ein Schlag) lohnt für Gold erst eine Eisenader: Aus dem Eisen wird eine Eisen-Picke,
    // die im Mittel 5 Schläge hält (2½ Gold statt ½)
    if (held === "Picke" && metal === "Gold" && pathfinder.work(unit, isKnownVein(world, "Eisen"))) return true;
    if (isPick(held)) return pathfinder.work(unit, isKnownVein(world, metal)) || pathfinder.work(unit, isUnknownVein(world));
    if (held === "Holz") return pathfinder.approachClearing(unit, isDoor(Door.WORKSHOP));
    // Wer Gold sucht und Eisen trägt, macht daraus eine Eisen-Picke (hält im Mittel 5 Schläge statt einen)
    if (held === "Eisen" && metal === "Gold") return pathfinder.approachClearing(unit, isDoor(Door.WORKSHOP));
    if (held) return false;
    return (
      pathfinder.approach(unit, isItem(metal)) ||
      PICKS.some((pick) => pathfinder.approach(unit, isItem(pick))) ||
      (metal === "Gold" && pathfinder.approach(unit, isItem("Eisen"))) ||
      pathfinder.approach(unit, isItem("Holz")) ||
      pathfinder.work(unit, isTree)
    );
  }

  /**
   * Ein Schritt fürs Dach des eigenen Weltwunders (solange es Gold braucht): Gold (oder einen Diamanten, solange keiner drin ist) durch ein heiles
   * Tor hineinbringen, sonst Gold besorgen (`fetchMetal`). Gibt false zurück, wenn es nichts zu tun gibt.
   */
  bringGold(unit: Unit, wonder: Wonder): boolean {
    const { pathfinder } = this.game;
    const deliverable = unit.item === "Gold" || (unit.item === "Diamant" && !wonder.diamond);
    if (!deliverable) {
      if (!unit.item && !wonder.diamond && pathfinder.approach(unit, isItem("Diamant"))) return true;
      return this.fetchMetal(unit, "Gold");
    }
    const gate: CellMatch = (cell, y, x) => cell.ch === Glyph.GATE && wonder.hasGateAt(y, x);
    return pathfinder.approachClearing(unit, gate);
  }

  /**
   * Der Bauplatz, den der Spieler gerade freiräumen möchte, oder null. Er gilt nur, solange der Spieler
   * ihn wirklich sucht: Hat er ihn länger nicht gebraucht, räumt niemand mehr dort.
   */
  zoneOf(player: Player): SpaceWanted | null {
    const zone = player.spaceWanted;
    return zone && this.game.world.time - zone.asked <= ZONE_FRESH ? zone : null;
  }

  /**
   * Legt die Last auf dem nächsten offenen Gelände ab (nicht im Gang, nicht vor einer Tür), laufend
   * ein Stück, wenn es sein muss. Findet sich nichts, legt die Figur sie neben sich ab.
   */
  dumpLoad(unit: Unit, avoid: (row: number, col: number) => boolean = () => false): void {
    const { world, pathfinder, actions } = this.game;
    const dumped = pathfinder.thenDo(
      unit,
      (_c, y, x) => world.free(y, x) && world.isOpen(y, x) && !world.beforeDoor(y, x) && !avoid(y, x),
      (y, x) => {
        if (unit.item) world.drop(y, x, unit.item);
        unit.item = null;
      },
    );
    if (!dumped) actions.putDown(unit, true);
  }

  /** Liegt das Feld im Grundriss des Bauplatzes (samt Rand)? */
  inZone(zone: SpaceWanted, row: number, col: number): boolean {
    const { top, left, right } = this.game.placement.reach(zone.building);
    return row >= zone.row + top && row <= zone.row && col >= zone.col + left && col <= zone.col + right;
  }

  /** Steht im Bauplatz noch ein Berg? */
  private mountainIn(zone: SpaceWanted): boolean {
    const { top, left, right } = this.game.placement.reach(zone.building);
    for (let y = zone.row + top; y <= zone.row; y++) {
      for (let x = zone.col + left; x <= zone.col + right; x++) {
        const cell = this.game.world.screen.get(y, x);
        if (cell && Tiles.isRock(cell, Color.BROWN)) return true;
      }
    }
    return false;
  }

  /**
   * Räumt einen Bauplatz frei und macht dabei einen Schritt: Erst die Hände leeren (ausserhalb des
   * Bauplatzes und nicht vor einer Tür ablegen), dann Gegenstände aufheben, Bäume fällen und grauen Fels
   * abbauen. Steht ein Berg im Bauplatz, braucht es für jedes Feld eine Picke: Holz besorgen, in der
   * Werkstatt eintauschen und mit der Picke das Feld anschlagen.
   * Gibt zurück, was die Figur tut (für die Anzeige), oder null, wenn dort nichts mehr zu räumen ist.
   *
   * Die Wegsuche wählt das nächste passende Feld bei jedem Schritt selbst und verkürzt so den Weg
   * stetig. (Ein vorab gewähltes Ziel mit `world.near` wechselte von Feld zu Feld und liess die
   * Figur ewig zwischen zwei Positionen pendeln.)
   */
  clearZone(unit: Unit, zone: SpaceWanted): string | null {
    const { world, pathfinder, actions } = this.game;
    const inside = (y: number, x: number) => this.inZone(zone, y, x);
    const mountain = this.mountainIn(zone);

    if (mountain && isPick(unit.item)) {
      if (pathfinder.work(unit, (cell, y, x) => inside(y, x) && Tiles.isRock(cell, Color.BROWN))) return "Berg abbauen";
    }
    // Holz gegen eine Picke tauschen, aber nur, wenn nicht schon eine Picke herumliegt (sonst entstehen zu viele)
    const pickeLying = world.tally().items.Picke > 0;
    if (mountain && unit.item === "Holz" && !pickeLying && pathfinder.approachClearing(unit, isDoor(Door.WORKSHOP))) {
      return "Holz zur Werkstatt tragen (Picke für den Berg)";
    }

    if (unit.item) {
      this.dumpLoad(unit, inside);
      return "Last ablegen";
    }

    const removable = (cell: Cell): boolean =>
      Tiles.itemAt(cell) !== undefined || Tiles.isTree(cell) || Tiles.isRock(cell, Color.DARK_GRAY);
    const cleared = pathfinder.thenDo(
      unit,
      (cell, y, x) => inside(y, x) && removable(cell),
      (y, x) => {
        const cell = world.screen.get(y, x);
        if (cell && Tiles.itemAt(cell)) actions.move(unit, y - unit.row, x - unit.col); // Material aufheben
        else actions.act(unit); // Baum fällen oder Fels abbauen
      },
    );
    if (cleared) return "Hindernis entfernen";

    // Nur noch Berge: eine herumliegende Picke aufheben, sonst Holz für eine neue besorgen
    if (mountain && PICKS.some((pick) => pathfinder.approach(unit, isItem(pick)))) return "Picke aufheben";
    if (mountain && (pathfinder.approach(unit, isItem("Holz")) || pathfinder.work(unit, isTree))) return "Holz für eine Picke besorgen";
    return null;
  }

  /** Försterarbeit: Wasser holen, in der Försterei zum Setzling machen, pflanzen. */
  forestry(unit: Unit): boolean {
    const { world, pathfinder } = this.game;
    if (unit.item === "Setzling") {
      const zone = this.zoneOf(unit.boss); // dort, wo gerade Platz geschaffen wird, wächst kein neuer Wald
      return pathfinder.thenDo(
        unit,
        (_cell, y, x) => world.isSoil(y, x) && !(zone && this.inZone(zone, y, x)),
        (y, x) => {
          world.plant(y, x);
          unit.item = null;
        },
      );
    }
    if (unit.item === "Wasser") return pathfinder.approachClearing(unit, isDoor(Door.FORESTER));
    if (unit.item) {
      this.dumpLoad(unit);
      return true;
    }
    return pathfinder.workClearing(unit, isPond);
  }
}
