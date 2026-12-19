import { Color, Glyph } from "../core/charset";
import type { Cell } from "../core/screen";

/** Gegenstände, die eine Figur tragen oder die am Boden liegen können. */
export type ItemName =
  | "Holz" | "Stein" | "Eisen" | "Gold" | "Brechstange"
  | "Wasser" | "Weizen" | "Schwein" | "Wurst" | "Picke"
  | "Diamant" | "Diamant-Picke" | "Diamant-Brechstange" | "Eisen-Picke";

/** Was eine Figur trägt. Der Setzling liegt nie am Boden: Ablegen pflanzt ihn. */
export type HeldItem = ItemName | "Setzling";

/** Aussehen der Gegenstände am Boden (immer auf grünem Hintergrund). */
export const ITEMS: Readonly<Record<ItemName, { ch: number; fg: number }>> = {
  Holz: { ch: Glyph.WOOD, fg: Color.BROWN },
  Stein: { ch: Glyph.STONE, fg: Color.DARK_GRAY },
  Eisen: { ch: Glyph.ORE, fg: Color.RED },
  Gold: { ch: Glyph.ORE, fg: Color.YELLOW },
  Brechstange: { ch: Glyph.CROWBAR, fg: Color.DARK_GRAY },
  Wasser: { ch: Glyph.WATER, fg: Color.BLUE },
  Weizen: { ch: Glyph.WHEAT, fg: Color.YELLOW },
  Schwein: { ch: Glyph.SMILEY, fg: Color.LIGHT_RED },
  Wurst: { ch: Glyph.SAUSAGE, fg: Color.BROWN },
  Picke: { ch: Glyph.PICKAXE, fg: Color.DARK_GRAY },
  // Diamant und seine Werkzeuge sind weiss (Wonder & Diamonds Update). Die Werkzeuge gehen nie kaputt.
  Diamant: { ch: Glyph.ORE, fg: Color.WHITE },
  "Diamant-Picke": { ch: Glyph.PICKAXE, fg: Color.WHITE },
  "Diamant-Brechstange": { ch: Glyph.CROWBAR, fg: Color.WHITE },
  // Eisen-Picke (Danis Idee, nach Minecraft): rot wie das Eisen, hält mehrere Schläge
  "Eisen-Picke": { ch: Glyph.PICKAXE, fg: Color.RED },
};

/**
 * Bei jedem Schlag bricht die Eisen-Picke mit dieser Wahrscheinlichkeit (im Mittel 5 Schläge). Zufall statt
 * Zähler: So braucht eine liegende Picke keinen eigenen Zustand, und so hätte es auch in QBasic gestanden
 * (im Original gab ein Bergschlag `INT(RND * 4)`). Holz wird dadurch knapp weniger schnell: Ein Gold kostet
 * mit der Holz-Picke im Mittel 2 Holz, mit der Eisen-Picke etwa 0,8.
 */
export const IRON_PICK_BREAK = 0.2;

/** Werkzeuge, die einen Berg anschlagen (die Picke hält einen Schlag, die Eisen-Picke im Mittel 5, die Diamant-Picke immer). */
export const isPick = (item: HeldItem | null): boolean => item === "Picke" || item === "Eisen-Picke" || item === "Diamant-Picke";
/** Liegende Picken, die die KI aufhebt (die beste zuerst). */
export const PICKS: readonly ItemName[] = ["Diamant-Picke", "Eisen-Picke", "Picke"];
/** Werkzeuge, die Tore aufbrechen und Fundamente zerstören (die Diamant-Brechstange immer wieder). */
export const isCrowbar = (item: HeldItem | null): boolean => item === "Brechstange" || item === "Diamant-Brechstange";

const ITEM_NAMES = Object.keys(ITEMS) as ItemName[];
/**
 * Gegenstand nach Zeichen und Vordergrundfarbe (Index `ch * 16 + fg`). Die KI fragt das tausendfach
 * pro Sekunde, darum eine Tabelle statt einer Suche. Bei gleichem Aussehen gewinnt der erste Eintrag.
 */
const ITEM_BY_LOOK: (ItemName | undefined)[] = [];
for (const name of ITEM_NAMES) {
  const index = ITEMS[name].ch * 16 + ITEMS[name].fg;
  ITEM_BY_LOOK[index] ??= name;
}
export const ROCK_GLYPHS: readonly number[] = [Glyph.BLOCK_FULL, Glyph.BLOCK_UPPER, Glyph.BLOCK_LOWER];

/**
 * Erkennungsfunktionen für Zellen. Hier steht, woran man ein Ding auf dem Bildschirm
 * erkennt (Zeichen + Farbe), genau wie die "magischen Zahlen" im QBasic-Original.
 */
export const Tiles = {
  /** Gegenstand am Boden (nicht in einem gesperrten Fundament). */
  itemAt(cell: Cell): ItemName | undefined {
    if (cell.lock || cell.bg !== Color.GREEN) return undefined;
    return ITEM_BY_LOOK[cell.ch * 16 + cell.fg];
  },

  /** Natürlicher Baum (Gebäudeteile haben einen anderen Hintergrund). */
  isTree(cell: Cell): boolean {
    return cell.ch === Glyph.TREE && cell.bg === Color.GREEN;
  },

  /** Fels. Mit `fg`: grau (Stein), braun (Erz/Gold) oder blau (Teich). */
  isRock(cell: Cell, fg?: number): boolean {
    return (
      cell.bg === Color.GREEN &&
      ROCK_GLYPHS.includes(cell.ch) &&
      (fg === undefined || cell.fg === fg)
    );
  },

  /**
   * Diamant-Tor des Weltwunders: weisses Tor, der Kreis darin (der Hintergrund des Zeichens ◘) in der
   * Farbe des Besitzers. Keine Brechstange bricht es auf.
   */
  isDiamondGate(cell: Cell): boolean {
    return cell.ch === Glyph.GATE && cell.fg === Color.WHITE;
  },

  /** Tor (Burg oder Weltwunder) des Spielers mit dieser Farbe: normal in seiner Farbe, als Diamant-Tor der Kreis. */
  isGateOf(cell: Cell, color: number): boolean {
    return cell.ch === Glyph.GATE && (Tiles.isDiamondGate(cell) ? cell.bg === color : cell.fg === color);
  },

  /** Ist die Zelle irgendein unsichtbarer Eingang (schwarzer Buchstabe auf Schwarz)? */
  isDoorCell(cell: Cell): boolean {
    return cell.fg === Color.BLACK && cell.bg === Color.BLACK;
  },

  /** Unsichtbarer Eingang mit genau diesem Buchstaben. */
  isDoor(cell: Cell, letter: string): boolean {
    return Tiles.isDoorCell(cell) && cell.ch === letter.charCodeAt(0);
  },
};
