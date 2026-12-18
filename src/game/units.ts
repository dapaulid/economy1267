import { Color, Glyph } from "../core/charset";
import type { Cell } from "../core/screen";
import type { ConstructionSite } from "./construction-site";
import type { HeldItem, ItemName } from "./tiles";

/**
 * Das "Gehirn" einer Figur. Es wird in festen Abständen aufgerufen und
 * steuert die Figur mit denselben Aktionen wie ein Mensch an der Tastatur.
 */
export interface Brain {
  /** Abstand zwischen zwei Schritten in Millisekunden Spielzeit. */
  readonly interval: number;
  /** Anzeigename in der Statuszeile (nur bei Computerspielern). */
  readonly label?: string;
  /** Was das Gehirn beim letzten Gedanken vorhatte, in Worten (für die Debug-Ansicht). */
  readonly intent?: string;
  think(): void;
  /** Wird gemeldet, wenn ein Überfall mit der Brechstange gelungen ist. */
  onRaid?(): void;
}

/**
 * Was am Ende einer Arbeit herauskommt. Bewusst Daten statt einer Funktion, damit sich eine laufende
 * Arbeit speichern lässt (`Actions.finishWork` führt es aus).
 */
export type WorkOutcome =
  | { kind: "yield"; item: ItemName } // Ertrag am Ziel ablegen: Holz (Baum), Weizen (Acker), Stein (grauer Fels)
  | { kind: "mine" } // Berg angeschlagen: Stein oder das Metall der Ader
  | { kind: "water" }; // Wasser geschöpft: die Figur trägt es

/** Eine laufende Arbeit: Baum fällen, Stein hauen, Wasser schöpfen ... */
export interface Work {
  /** "Zeile,Spalte" des Ziels, damit nicht zwei Figuren dasselbe bearbeiten. */
  key: string;
  row: number;
  col: number;
  /** Ursprüngliche Zelle, die bei der Schlag-Animation wiederhergestellt wird. */
  cell: Cell;
  /** Anzahl Arbeitstakte bis zum Ergebnis. */
  ticks: number;
  /** Was passiert, wenn die Arbeit fertig ist. Wasser schöpfen hat Ton statt Schlag-Animation. */
  outcome: WorkOutcome;
  progress: number;
  /** Spielzeit des nächsten Takts. */
  nextAt: number;
}

/** Basisklasse aller Figuren auf dem Spielfeld. */
export abstract class Unit {
  row = 0;
  col = 0;
  /** Blickrichtung (Zeile, Spalte). Aktionen wirken auf das Feld davor. */
  dir: [number, number] = [0, 1];
  item: HeldItem | null = null;
  /** Zelle unter der Figur, z.B. das Tor, durch das sie gerade läuft. */
  under: Cell | null = null;
  work: Work | null = null;
  /** Bis zu dieser Spielzeit ist die Figur "im Gebäude" und unsichtbar. */
  hideUntil = 0;
  /** Spielzeit des nächsten Gedankens. */
  nextThink = 0;
  brain: Brain | null = null;

  /** Zeichen auf dem Bildschirm. */
  abstract readonly glyph: number;
  /** Der Spieler, dem die Figur gehört (bei einem Spieler: er selbst). */
  abstract get boss(): Player;

  constructor(readonly color: number) {}
}

/** Ein Spieler, ob Mensch oder Computer. */
/** Ein Bauplatz, den der Spieler sucht und der erst freigeräumt werden muss. Reine Daten. */
export interface SpaceWanted {
  building: number;
  row: number;
  col: number;
  /** Spielzeit, zu der der Spieler das zuletzt gebraucht hat. Ist es länger her, ist die Zone überholt. */
  asked: number;
}

export class Player extends Unit {
  readonly glyph = Glyph.SMILEY;
  /** Versorgte Häuser, entspricht der Zahl der Arbeiter. */
  points = 0;
  /** Anzahl Förstereien. So viele Arbeiter arbeiten als Förster. */
  forests = 0;
  /** Hat der Spieler schon eine Burg angefangen? */
  castle = false;
  site: ConstructionSite | null = null;
  /** Der Bauplatz, der gerade freigeräumt werden soll (setzt der Computerspieler, Arbeiter helfen). */
  spaceWanted: SpaceWanted | null = null;

  constructor(readonly index: number, color: number, row: number, col: number, dir: [number, number]) {
    super(color);
    this.row = row;
    this.col = col;
    this.dir = dir;
  }

  get boss(): Player {
    return this;
  }
}

/** Ein Arbeiter. Er besorgt selbständig Rohstoffe für seinen Spieler. */
export class Worker extends Unit {
  readonly glyph = Glyph.HAPPY_FACE;

  constructor(readonly owner: Player, row: number, col: number) {
    super(owner.color);
    this.row = row;
    this.col = col;
  }

  get boss(): Player {
    return this.owner;
  }
}

/** Startaufstellung: Spieler 1 oben links (blau), Spieler 2 unten rechts (rot). */
export const START_POSITIONS: readonly { row: number; col: number; color: number; dir: [number, number] }[] = [
  { row: 2, col: 2, color: Color.BLUE, dir: [0, 1] },
  { row: 19, col: 79, color: Color.RED, dir: [0, -1] },
];
