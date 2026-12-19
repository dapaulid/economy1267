/**
 * Farben und Zeichen des DOS-Textmodus.
 *
 * Das Spiel erkennt seine Spielwelt an Zeichen + Farbe. Die "magischen Zahlen"
 * des QBasic-Originals (z.B. 46 = gelbes Gold auf grünem Grund) tragen hier Namen.
 */

/** VGA-Farben (die im Spiel benutzten). */
export const Color = {
  BLACK: 0, BLUE: 1, GREEN: 2, RED: 4, BROWN: 6, GRAY: 7, DARK_GRAY: 8,
  LIGHT_GREEN: 10, LIGHT_RED: 12, YELLOW: 14, WHITE: 15,
} as const;

/** CP437-Zeichencodes. Die Kommentare zeigen, wie das Zeichen aussieht. */
export const Glyph = {
  SPACE: 32,
  HAPPY_FACE: 1, // ☺  Arbeiter
  SMILEY: 2, // ☻  Spieler und Schwein
  ORE: 4, // ♦  Eisen und Gold
  TREE: 6, // ♠
  GATE: 8, // ◘  Tor von Burg und Weltwunder
  SUN: 15, // ☼  letzter Goldplatz des Weltwunders
  WOOD: 19, // ‼
  WHEAT: 35, // #
  FENCE_CORNER: 43, // +
  FENCE_H: 45, // -
  SAUSAGE: 99, // c
  FENCE_V: 124, // |
  STROKE_V: 179, // │  Schlag-Animation beim Arbeiten (senkrecht)
  STROKE_H: 196, // ─  Schlag-Animation beim Arbeiten (waagrecht)
  WATER: 173, // ¡
  PICKAXE: 194, // ┬
  CROWBAR: 159, // ƒ
  FIELD_SOWN: 176, // ░  Acker: frisch gegossen
  FIELD_GROWING: 177, // ▒  Acker: wächst
  FIELD_RIPE: 178, // ▓  Acker: erntereif
  BLOCK_FULL: 219, // █  Fels
  BLOCK_LOWER: 220, // ▄
  BLOCK_UPPER: 223, // ▀
  SAPLING: 231, // τ
  STONE: 254, // ■
} as const;
