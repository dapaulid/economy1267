import type { Game } from "../game/game";
import type { Player } from "../game/units";
import type { PlayerKeys } from "./key-bindings";

/**
 * Übersetzt Tastendrücke in Aktionen eines menschlichen Spielers. Dieselben
 * Aktionen benutzt auch die KI (siehe ComputerBrain).
 */
export class HumanController {
  constructor(
    private readonly game: Game,
    private readonly player: Player,
    private readonly keys: PlayerKeys,
  ) {}

  /** Eine Taste wurde gedrückt. Pro Tastendruck zählt nur die erste passende Aufgabe. */
  handleKey(code: string): void {
    const { player, keys } = this;
    const { actions, builder } = this.game;
    if (player.work) return; // während der Arbeit ist man beschäftigt

    const direction = keys.move[code];
    if (direction) return actions.move(player, direction[0], direction[1]);
    if (code === keys.act) return actions.act(player);
    const building = keys.buildingFor(code);
    if (building >= 0) return builder.build(player, building);
    if (keys.drop.includes(code)) actions.putDown(player);
  }
}
