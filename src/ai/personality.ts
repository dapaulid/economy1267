import { B, Door } from "../game/buildings";

/**
 * Charakter eines Computerspielers. Pro Partie bekommt jeder Computer einen
 * zufälligen, so spielt er nicht immer gleich.
 */
export interface Personality {
  readonly name: string;
  /** So viele Häuser versorgt er, bevor er das Weltwunder angeht ("Boomen"). */
  readonly houses: number;
  /**
   * Nach so vielen versorgten Häusern baut er das Weltwunder, auch wenn er noch weiter boomt. Danach schürfen
   * seine Arbeiter Gold, während er selbst weiter Häuser versorgt (Version 2.0: Gold bringen auch Arbeiter).
   */
  readonly wonderAfter: number;
  /** Räuber: nutzt die Gebäude des Gegners mit und zerstört dessen Fundamente. */
  readonly raider: boolean;
}

export const PERSONALITIES: readonly Personality[] = [
  { name: "Boomer", houses: 4, wonderAfter: 2, raider: false },
  { name: "Baumeister", houses: 1, wonderAfter: 1, raider: false },
  { name: "Räuber", houses: 1, wonderAfter: 1, raider: true },
];

/** Ein Schritt der Bauabfolge: Sobald es keine Tür mit diesem Buchstaben gibt, wird das Gebäude gebaut. */
export type BuildStep = readonly [door: string, building: number];

/** Die Produktionskette. Jeder Computer mischt die Reihenfolge, damit Partien abwechslungsreich sind. */
export const PRODUCTION_STEPS: readonly BuildStep[] = [
  [Door.FARM, B.FARM],
  [Door.STY, B.STY],
  [Door.BUTCHER, B.BUTCHER],
  [Door.HOUSE, B.HOUSE],
  [Door.WORKSHOP, B.WORKSHOP],
];
