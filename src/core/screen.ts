import { COLS, ROWS } from "../config";
import { cp437 } from "../util/cp437";
import { Color, Glyph } from "./charset";

/**
 * Eine Bildschirmzelle: ein Zeichen mit Vorder- und Hintergrundfarbe.
 *
 * Wie im Original ist der Bildschirm zugleich der Spielstand: Ob an einer
 * Stelle ein Baum, ein Stein oder ein Gebäude steht, erkennt das Spiel am Zeichen
 * und seiner Farbe (so, wie QBasic es mit SCREEN(zeile, spalte) abfragte).
 */
export interface Cell {
  /** CP437-Zeichencode (0-255). */
  ch: number;
  /** Vordergrundfarbe 0-15. */
  fg: number;
  /** Hintergrundfarbe 0-7 (VGA kennt im Textmodus nur 8 Hintergrundfarben). */
  bg: number;
  /** Gesperrt: Fundamente sind unbegehbar, ihr Inhalt lässt sich nicht aufheben. */
  lock: boolean;
}

/**
 * Prüffunktion für eine Zelle samt Position. Wird u.a. von der Wegsuche benutzt.
 * `looks` (freiwillig): Eine passende Zelle hat sicher eines dieser Aussehen (`Screen.look`). Gibt es
 * keines davon auf dem Bildschirm, passt nichts, und wer suchen wollte, kann es lassen (`Screen.absent`).
 */
export type CellMatch = ((cell: Cell, row: number, col: number) => boolean) & { looks?: readonly number[] };

/**
 * Wer mitzählen will, was auf dem Bildschirm steht, lässt sich jede Änderung melden, statt immer
 * wieder alles neu zu zählen. Der Bildschirm selbst kennt keine Spielregeln, er sagt nur, was vorher
 * und was nachher in der Zelle stand.
 */
export interface ScreenWatcher {
  changed(before: Cell, after: Cell): void;
  /** Der ganze Bildschirm ist leer. */
  cleared(): void;
}

const blank = (): Cell => ({ ch: Glyph.SPACE, fg: Color.GRAY, bg: Color.BLACK, lock: false });

/**
 * Der 80x25-Textbildschirm.
 *
 * Zeilen und Spalten zählen ab 1. Index 0 existiert nur als unsichtbarer Rand,
 * damit Abfragen knapp neben dem Bildschirm keine Fehler auslösen.
 */
export class Screen {
  private rows: Cell[][] = [];
  /**
   * Zählt mit, wie oft sich der Bildschirm geändert hat. Wer etwas Teures über den ganzen Bildschirm
   * ausrechnet (z.B. wie viele Bäume es gibt), kann es merken, bis sich die Zahl ändert.
   */
  version = 0;
  /** Bekommt jede Änderung gemeldet (siehe `ScreenWatcher`). */
  watcher: ScreenWatcher | null = null;
  /**
   * Wie viele Zellen jedes Aussehen haben (Index `Screen.look`), nachgeführt bei jeder Änderung. So weiss
   * die Wegsuche sofort, dass es z.B. kein Gold gibt, statt das ganze Spielfeld abzusuchen.
   */
  private readonly looks = new Int32Array(256 * 16 * 8);

  /** Aussehen einer Zelle als Zahl: Zeichen, Vorder- und Hintergrundfarbe. */
  static look(ch: number, fg: number, bg: number): number {
    return (ch * 16 + fg) * 8 + bg;
  }

  /** Hat keine einzige Zelle eines dieser Aussehen? */
  absent(looks: readonly number[]): boolean {
    for (const look of looks) if (this.looks[look] > 0) return false;
    return true;
  }

  constructor() {
    this.clear();
  }

  /** Leert den ganzen Bildschirm. */
  clear(): void {
    this.version++;
    this.rows = Array.from({ length: ROWS + 1 }, () => Array.from({ length: COLS + 1 }, blank));
    this.looks.fill(0);
    const empty = blank();
    this.looks[Screen.look(empty.ch, empty.fg, empty.bg)] = (ROWS + 1) * (COLS + 1);
    this.watcher?.cleared();
  }

  /** Liest eine Zelle. Ausserhalb des Bildschirms: undefined. */
  get(row: number, col: number): Cell | undefined {
    return this.rows[row]?.[col];
  }

  /** Setzt ein Zeichen. Ausserhalb des Bildschirms passiert nichts. */
  put(row: number, col: number, ch: number, fg: number, bg: number): void {
    if (row >= 1 && row <= ROWS && col >= 1 && col <= COLS) {
      this.version++;
      const before = this.rows[row][col];
      const after = { ch, fg, bg: bg % 8, lock: false };
      this.rows[row][col] = after;
      this.looks[Screen.look(before.ch, before.fg, before.bg)]--;
      this.looks[Screen.look(ch, fg, after.bg)]++;
      this.watcher?.changed(before, after);
    }
  }

  /** Schreibt Text. Unicode-Zeichen werden nach CP437 übersetzt. */
  text(row: number, col: number, s: string, fg: number, bg: number = Color.BLACK): void {
    [...s].forEach((ch, i) => this.put(row, col + i, cp437(ch), fg, bg));
  }

  /** Leeres Gras: der "freie" Zustand eines Spielfeldfelds. */
  grass(row: number, col: number): void {
    this.put(row, col, Glyph.SPACE, Color.BLACK, Color.GREEN);
  }

  /** Stellt eine zuvor gemerkte Zelle wieder her (z.B. das Tor unter einer Figur). */
  restore(row: number, col: number, cell: Cell): void {
    this.version++;
    const before = this.rows[row][col];
    this.rows[row][col] = cell;
    this.looks[Screen.look(before.ch, before.fg, before.bg)]--;
    this.looks[Screen.look(cell.ch, cell.fg, cell.bg)]++;
    this.watcher?.changed(before, cell);
  }

  /** Markiert eine Zelle als gesperrt (Fundament). */
  lock(row: number, col: number): void {
    const cell = this.get(row, col);
    if (cell) {
      this.version++;
      const before = this.watcher ? { ...cell } : cell;
      cell.lock = true;
      this.watcher?.changed(before, cell);
    }
  }

  /** Leert die Zeilen von..bis (inklusive) auf schwarzen Grund. */
  clearRows(from: number, to: number): void {
    for (let r = from; r <= to; r++) {
      for (let c = 1; c <= COLS; c++) this.put(r, c, Glyph.SPACE, Color.GRAY, Color.BLACK);
    }
  }

  /** Gibt es irgendwo eine passende Zelle? */
  some(match: CellMatch): boolean {
    if (match.looks && this.absent(match.looks)) return false;
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLS; c++) if (match(this.rows[r][c], r, c)) return true;
    }
    return false;
  }

  /** Wie viele Zellen passen? */
  count(match: CellMatch): number {
    if (match.looks && this.absent(match.looks)) return 0;
    let n = 0;
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLS; c++) if (match(this.rows[r][c], r, c)) n++;
    }
    return n;
  }
}
