/**
 * Die Gebäudetypen als reine Daten: Kosten, Grundriss und Aussehen.
 *
 * Neue Gebäude lassen sich hier ergänzen. Ihre Funktion steckt in
 * Actions.enterDoor (über den Türbuchstaben) bzw. in Builder.finish (Förster, Wunder).
 */

/** Farbe eines Bauteils. "owner" steht für die Farbe des Besitzers. */
export type PartColor = number | "owner";

/** Ein Stück Bauplan relativ zum Bauherrn: Zeile, Spalte, Text, Vorder- und Hintergrundfarbe. */
export type Part = readonly [dr: number, dc: number, text: string, fg: PartColor, bg: number];

export interface BuildingSpec {
  name: string;
  wood: number;
  stone: number;
  /** Eisen (nur das Weltwunder; seine Tore sind aus Eisen). */
  iron: number;
  /**
   * Grundriss relativ zum Bauherrn. Der Bauherr steht unterhalb des Eingangs,
   * darum sind die Zeilen negativ (-1 = die Zeile direkt über ihm).
   */
  area: { top: number; bottom: number; left: number; right: number };
  /** Zusätzliche Felder ausserhalb des Rechtecks, die frei sein müssen (z.B. Schornstein). */
  extraCells: readonly (readonly [dr: number, dc: number])[];
  parts: readonly Part[];
  /** Buchstabe des unsichtbaren Eingangs. null = sichtbares Tor (◘), nur für den Besitzer. */
  door: string | null;
  /**
   * Spalten der Tore relativ zum Bauherrn (nur bei `door: null`), in der untersten Gebäudezeile.
   * Fehlt sie, gibt es ein Tor genau am Bauplatz (Burg).
   */
  gates?: readonly number[];
}

/** Index der Gebäude in BUILDINGS. Bautaste = Index + 1. */
export const B = {
  SMITHY: 0, CASTLE: 1, FARM: 2, STY: 3, BUTCHER: 4,
  HOUSE: 5, FORESTER: 6, WORKSHOP: 7, WONDER: 8,
} as const;

/** Türbuchstaben, an denen das Spiel die Gebäudeart erkennt. */
export const Door = {
  SMITHY: "S", FARM: "f", STY: "s", BUTCHER: "m",
  HOUSE: "w", FORESTER: "v", WORKSHOP: "p",
} as const;

/** Senkrechte Mauerstücke in einer Spalte. */
const wall = (rows: number[], col: number, fg: number, bg: number): Part[] =>
  rows.map((r) => [r, col, "║", fg, bg] as const);

/** Derselbe Text in mehreren Zeilen. */
const rowsOf = (rows: number[], col: number, text: string, fg: number, bg: number): Part[] =>
  rows.map((r) => [r, col, text, fg, bg] as const);

export const BUILDINGS: readonly BuildingSpec[] = [
  { // Schmiede: Eisen -> Brechstange
    name: "Schmiede", wood: 2, stone: 3, iron: 0, door: Door.SMITHY, extraCells: [],
    area: { top: -3, bottom: -1, left: -3, right: 3 },
    parts: [
      [-1, -3, "╚══ ═══", 8, 6], ...wall([-2, -3], -3, 8, 6),
      [-2, -2, "██ƒ███", 7, 6], [-3, -2, "████▀█", 7, 0],
    ],
  },
  { // Burg: Türme und Mauern mit Tor, das nur der Besitzer passiert.
    // Das Aussehen stammt aus dem alten Spiel ISLAND.BAS (Routine "schloss").
    name: "Burg", wood: 0, stone: 10, iron: 0, door: null, extraCells: [],
    area: { top: -5, bottom: -1, left: -6, right: 6 },
    parts: [
      // Türme oben und unten (rot), Mauer dazwischen (grau). Das Tor (Mitte, unten) setzt Builder.finish.
      [-5, -6, "▄██▄", 4, 2], [-5, 3, "▄██▄", 4, 2],
      // Volle Blöcke mit schwarzem Grund: Grau auf Grün hielte das Spiel für Felsen (und man schlüge Stein aus der Burg)
      [-4, -5, "██", 8, 0], [-4, -3, "═══════", 8, 2], [-4, 4, "██", 8, 0],
      [-3, -5, "║", 8, 2], [-3, 5, "║", 8, 2],
      [-2, -6, "▄██▄", 4, 2], [-2, 3, "▄██▄", 4, 2],
      [-1, -5, "██", 8, 0], [-1, -3, "═══", 8, 2], [-1, 1, "═══", 8, 2], [-1, 4, "██", 8, 0],
    ],
  },
  { // Acker: dreimal giessen, dann Weizen ernten
    name: "Acker", wood: 2, stone: 1, iron: 0, door: Door.FARM, extraCells: [],
    area: { top: -4, bottom: -1, left: -2, right: 5 },
    parts: [
      [-1, -2, "╚═ ═", 6, 7], [-1, 2, "═ ═╝", 6, 2],
      ...wall([-2, -3, -4], -2, 6, 7), ...rowsOf([-2, -3, -4], -1, "███", 4, 7),
      ...wall([-2, -3], 5, 6, 2), [-4, 2, "═══╗", 6, 2],
    ],
  },
  { // Schweinestall: Weizen -> Schwein
    name: "Schweinestall", wood: 3, stone: 1, iron: 0, door: Door.STY, extraCells: [],
    area: { top: -4, bottom: -1, left: -2, right: 5 },
    parts: [
      [-1, -2, "╚═ ═", 8, 7], [-1, 2, "═══╝", 6, 2], // Zaun ganz geschlossen: Schweine kommen nur durch die Tür heraus
      ...wall([-2, -3, -4], -2, 8, 7), ...rowsOf([-2, -3], -1, "███", 4, 7),
      ...wall([-2, -3], 5, 6, 2), [-4, -1, "█▀████", 4, 0], [-4, 5, "║", 6, 2],
    ],
  },
  { // Metzgerei: Schwein -> Wurst
    name: "Metzgerei", wood: 3, stone: 2, iron: 0, door: Door.BUTCHER, extraCells: [[-4, 2]],
    area: { top: -3, bottom: -1, left: -3, right: 3 },
    parts: [
      [-1, -3, "╚══ ═══", 0, 7], ...wall([-2, -3], -3, 0, 7),
      [-2, -2, "██████", 4, 7], [-2, 0, "\u0001", 12, 4],
      [-3, -2, "████▄█", 4, 0], [-4, 2, "▄", 0, 2],
    ],
  },
  { // Haus: eine Wurst ergibt einen Arbeiter
    name: "Haus", wood: 3, stone: 2, iron: 0, door: Door.HOUSE, extraCells: [],
    area: { top: -3, bottom: -1, left: -2, right: 2 },
    parts: [
      [-1, -2, "╚═ ┴╝", 8, 6], [-2, -2, "║███║", 8, 6],
      [-2, 1, "█", "owner", 0], // Besitzer-Marke; nach der Fütterung weiss
      [-3, -2, "║███║", 8, 6], [-3, -1, "▀", 8, 0],
    ],
  },
  { // Försterei: Wasser -> Setzling
    name: "Försterei", wood: 0, stone: 3, iron: 0, door: Door.FORESTER, extraCells: [],
    area: { top: -4, bottom: -1, left: -3, right: 5 },
    parts: [
      [-1, -3, "╚══ ═", 0, 6], [-1, 2, "═ ═╝", 0, 2],
      ...wall([-2, -3, -4], -3, 0, 6), ...rowsOf([-2, -3], -2, "████", 6, 0),
      ...wall([-2, -3], 5, 0, 2), [-4, -2, "██▀█", 6, 0], [-4, 2, "═══╗", 0, 2],
    ],
  },
  { // Werkstatt: Holz -> Picke
    name: "Werkstatt", wood: 2, stone: 1, iron: 0, door: Door.WORKSHOP, extraCells: [],
    area: { top: -3, bottom: -1, left: -3, right: 3 },
    parts: [
      [-1, -3, "╚══ ═══", 6, 7], ...wall([-2, -3], -3, 6, 7),
      ...rowsOf([-2, -3], -2, "██████", 8, 0),
    ],
  },
  { // Weltwunder: Ziel des Spiels. Säulen mit Stufen und rotem Dach (Entwurf mit Dani, docs/wonder-diamonds.md).
    // Die Goldplätze (braune Rauten, wenn leer) stehen in `GOLD_SLOTS` (wonder.ts) und zeichnet `Wonder.paint`.
    // Volle Blöcke nie auf grünem Grund, sonst hielte das Spiel sie für Fels (die roten ▄ am Dachrand wie bei der Burg).
    name: "Weltwunder", wood: 10, stone: 10, iron: 2, door: null, extraCells: [], gates: [-2, 2],
    area: { top: -5, bottom: -1, left: -4, right: 4 },
    parts: [
      [-4, -2, "▄", 4, 2], [-4, -1, "███", 4, 4], [-4, 2, "▄", 4, 2], // Dach oben (Spitze zeichnet paint)
      [-3, -4, "▄", 4, 2], [-3, -3, "███████", 4, 4], [-3, 4, "▄", 4, 2], // Dach unten
      [-2, -4, "║║║║║║║║║", 8, 7], // Säulengang
      [-1, -4, "▀▀▀▀▀▀▀▀▀", 8, 7], // Stufen (die Tore setzt Builder.finish)
    ],
  },
];
