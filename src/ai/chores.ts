import { MATERIALS, type ConstructionSite } from "../game/construction-site";
import { Door } from "../game/buildings";
import type { Game } from "../game/game";
import type { Unit } from "../game/units";
import { isDoor, isItem, isKnownVein, isPond, isStoneRock, isTree, isUnknownVein } from "./predicates";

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
    const { world, pathfinder, actions } = this.game;
    const held = unit.item;
    const needs = MATERIALS.filter((m) => site.needs[m] > 0);
    // Gold gibt es nur mit Picke, und die baut die Werkstatt
    const wantsGold = needs.includes("Gold") && world.screen.count(isDoor(Door.WORKSHOP)) > 0;

    if (held && site.accepts(held)) return pathfinder.work(unit, (_cell, y, x) => site.contains(y, x));

    if (wantsGold && held === "Picke") {
      // erst die bekannte Goldader, sonst einen noch unerforschten Berg anschlagen
      return pathfinder.work(unit, isKnownVein(world, "Gold")) || pathfinder.work(unit, isUnknownVein(world));
    }
    if (wantsGold && held === "Holz") return pathfinder.approachClearing(unit, isDoor(Door.WORKSHOP));
    if (held) {
      actions.putDown(unit, true);
      return true;
    }

    return needs.some((material) => {
      if (material === "Gold") {
        return (
          wantsGold &&
          (pathfinder.approach(unit, isItem("Gold")) ||
            pathfinder.approach(unit, isItem("Picke")) ||
            pathfinder.approach(unit, isItem("Holz")) ||
            pathfinder.work(unit, isTree))
        );
      }
      return (
        pathfinder.approach(unit, isItem(material)) ||
        pathfinder.work(unit, material === "Holz" ? isTree : isStoneRock)
      );
    });
  }

  /** Försterarbeit: Wasser holen, in der Försterei zum Setzling machen, pflanzen. */
  forestry(unit: Unit): boolean {
    const { world, pathfinder, actions } = this.game;
    if (unit.item === "Setzling") {
      return pathfinder.thenDo(
        unit,
        (_cell, y, x) => world.isSoil(y, x),
        (y, x) => {
          world.plant(y, x);
          unit.item = null;
        },
      );
    }
    if (unit.item === "Wasser") return pathfinder.approachClearing(unit, isDoor(Door.FORESTER));
    if (unit.item) {
      actions.putDown(unit, true);
      return true;
    }
    return pathfinder.work(unit, isPond);
  }
}
