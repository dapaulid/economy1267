import { FIELD } from "../config";
import type { Game } from "./game";

/**
 * Prüfsumme (FNV-1a, 8 Hexziffern) über den Spielzustand: Spielzeit, das ganze Spielfeld
 * (Zeichen, Farben, Sperre) und von jeder Figur Position, Blickrichtung, Last und laufende Arbeit,
 * dazu Häuser, Förstereien, Burg und Lieferstand der Baustellen.
 *
 * Nicht dabei: die Statuszeilen unter dem Spielfeld, die Texte der Debug-Ansicht (Absicht) und
 * alles, was die Anzeige betrifft. Zwei Partien mit gleicher Prüfsumme sind für das Spiel gleich.
 */
export function stateHash(game: Game): string {
  const { world } = game;
  let hash = 0x811c9dc5;
  const mix = (value: number): void => {
    hash = Math.imul(hash ^ (value | 0), 0x01000193) >>> 0;
  };
  const mixText = (text: string): void => {
    for (let i = 0; i < text.length; i++) mix(text.charCodeAt(i));
    mix(0); // Trenner, damit "ab"+"c" nicht wie "a"+"bc" aussieht
  };

  mix(world.time);
  for (let row = FIELD.top; row <= FIELD.bottom; row++) {
    for (let col = FIELD.left; col <= FIELD.right; col++) {
      const cell = world.screen.get(row, col);
      if (!cell) continue;
      mix(cell.ch);
      mix(cell.fg);
      mix(cell.bg);
      mix(cell.lock ? 1 : 0);
    }
  }
  for (const unit of world.units) {
    mix(unit.row);
    mix(unit.col);
    mix(unit.dir[0]);
    mix(unit.dir[1]);
    mixText(unit.item ?? "");
    mixText(unit.work?.key ?? "");
    mix(unit.work?.progress ?? -1);
  }
  for (const sty of world.sties) {
    mix(sty.nextStep);
    mix(sty.nextRelease ?? -1);
  }
  for (const player of world.players) {
    mix(player.points);
    mix(player.forests);
    mix(player.castle ? 1 : 0);
    mix(player.site ? player.site.building : -1);
    mix(player.site ? player.site.delivered.length : -1);
  }
  return hash.toString(16).padStart(8, "0");
}
