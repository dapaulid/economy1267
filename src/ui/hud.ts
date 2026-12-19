import { Color } from "../core/charset";
import type { Screen } from "../core/screen";
import { HUD_ROWS } from "../config";
import type { Game } from "../game/game";
import { WONDER_GOLD } from "../game/wonder";

/**
 * Die Statusanzeige unter dem Spielfeld: pro Spieler Name, Last, Arbeiter und
 * Baustelle, dazu das Gold im Weltwunder.
 */
export class Hud {
  draw(screen: Screen, game: Game): void {
    const { world } = game;
    screen.clearRows(HUD_ROWS.first, HUD_ROWS.last);

    for (const player of world.players) {
      const x = 3 + 40 * player.index; // linke Hälfte: Spieler 1, rechte Hälfte: Spieler 2
      screen.text(22, x, player.brain?.label ?? `SPIELER ${player.index + 1}`, Color.BROWN);
      screen.text(23, x, `Last   : ${player.item ?? "(Nichts)"}`, Color.DARK_GRAY);
      screen.text(24, x, `Arbeiter: ${player.points}`, Color.DARK_GRAY);
      const site = player.site;
      if (site) {
        const { Holz, Stein, Eisen } = site.needs;
        const iron = Eisen ? `, ${Eisen} Eisen` : "";
        screen.text(25, x, `Baustelle: ${Holz} Holz, ${Stein} Stein${iron}`, Color.DARK_GRAY);
      }
    }

    for (const wonder of world.wonders) {
      const gold = `${wonder.value}/${WONDER_GOLD} Gold${wonder.diamond ? " mit Diamant" : ""}`;
      const message = wonder.intact ? `WELTWUNDER: ${gold}` : `WELTWUNDER: Tor zerstört! (${gold})`;
      screen.text(HUD_ROWS.first, 3 + 40 * wonder.owner.index, message, Color.YELLOW);
    }
  }
}
