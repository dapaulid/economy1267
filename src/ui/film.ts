import { COLS, ROWS, TIMING } from "../config";
import { Color } from "../core/charset";
import { Screen } from "../core/screen";

/**
 * Ein Film: das Bild einer Partie, nicht ihre Tasten.
 *
 * Eine Aufzeichnung (`recording.ts`) enthält nur die Tasten der Menschen, die Computer rechnen beim
 * Nachspielen neu. Ändert sich Claudy, passt sie nicht mehr. Ein Film hält dagegen fest, welche Zeichen sich
 * wann geändert haben. Er läuft darum immer, dafür kann man ihn nur anschauen.
 *
 * Die Datei (`.film`) ist JSON, mit gzip gepackt: 18 Minuten sind roh 300 KB, gepackt knapp 50 KB.
 * Diese Datei benutzt absichtlich nur `config` und `Screen`: `pls film --at` kopiert sie in alte Stände.
 */
export interface Film {
  v: 1;
  type: "film";
  /** Version des Spiels, mit der gespielt wurde (fehlt vor 1.0). */
  game?: string;
  map: number;
  ai: number;
  /** Wer spielte (Spieler 1, Spieler 2). */
  names: [string, string];
  winner: number | null;
  /** Länge in Spielschritten. */
  steps: number;
  /** Was die Spieler dachten, aufsteigend nach Schritt: Claudes Notizen (`pls play`), beim Computer seine Absicht. */
  notes: FilmNote[];
  /**
   * Die Bilder hintereinander, je Bild: Schritte seit dem letzten Bild, Anzahl geänderter Zellen, dann pro Zelle
   * der Abstand zur vorigen geänderten Zelle und ihr Aussehen (`pack`). Das erste Bild hat alle Zellen.
   */
  frames: number[];
}

export interface FilmNote {
  step: number;
  /** Fehlt in Filmen vom 22.12.2026 bei Befehlen ohne Gedanken. */
  note?: string;
  /** Wer das dachte. Fehlt in Filmen vom 22.12.2026: Dort war es immer Spieler 1. */
  player?: 0 | 1;
}

const CELLS = ROWS * COLS;
/** Zeichen, Vorder- und Hintergrundfarbe als eine Zahl. */
const pack = (ch: number, fg: number, bg: number): number => ch | (fg << 8) | (bg << 12);

/** Nimmt einen Film auf: nach jedem Spielschritt `capture` rufen. */
export class FilmWriter {
  readonly frames: number[] = [];
  private readonly shown = new Int32Array(CELLS).fill(-1);
  private last = 0;

  capture(step: number, screen: Screen): void {
    const changed: number[] = [];
    let previous = -1;
    for (let i = 0; i < CELLS; i++) {
      const cell = screen.get(Math.floor(i / COLS) + 1, (i % COLS) + 1)!;
      const look = pack(cell.ch, cell.fg, cell.bg);
      if (this.shown[i] === look) continue;
      this.shown[i] = look;
      changed.push(i - previous, look);
      previous = i;
    }
    if (!changed.length) return;
    this.frames.push(step - this.last, changed.length / 2, ...changed);
    this.last = step;
  }
}

/** Liest einen (schon entpackten) Film und prüft, ob die Bilder in sich stimmen. */
export function parseFilm(text: string): { ok: true; film: Film } | { ok: false; error: string } {
  let data: Partial<Film>;
  try {
    data = JSON.parse(text) as Partial<Film>;
  } catch {
    return { ok: false, error: "Kein Film." };
  }
  if ((data.type as string) === "recording") return { ok: false, error: "Das ist eine Aufzeichnung (Tasten). Zuerst umwandeln: pls film DATEI" };
  if (data.type !== "film") return { ok: false, error: "Kein Film." };
  if (data.v !== 1) return { ok: false, error: `Unbekannte Version ${String(data.v)}.` };
  const { frames } = data;
  if (!Array.isArray(frames) || !frames.every((n) => Number.isInteger(n) && n >= 0) || !Array.isArray(data.names) || !Array.isArray(data.notes) || !Number.isInteger(data.steps)) {
    return { ok: false, error: "Film unvollständig." };
  }
  let at = 0;
  while (at < frames.length) at += 2 + 2 * frames[at + 1];
  return at === frames.length ? { ok: true, film: data as Film } : { ok: false, error: "Film unvollständig." };
}

/** Spielt einen Film ab. Das Bild steht in `screen`. */
export class FilmPlayer {
  readonly screen = new Screen();
  /** Spielzeit in Millisekunden. */
  time = 0;
  private readonly cells = new Int32Array(CELLS);
  /** Stelle des nächsten Bildes in `frames` und sein Schritt. */
  private next = 0;
  private nextStep = 0;

  constructor(readonly film: Film) {
    this.seek(0);
  }

  get length(): number {
    return this.film.steps * TIMING.STEP;
  }

  get ended(): boolean {
    return this.time >= this.length;
  }

  advance(ms: number): void {
    this.seek(this.time + ms);
  }

  /** Geht zu dieser Spielzeit. Zurück heisst: von vorne aufbauen, das sind nur einige zehntausend Zellen. */
  seek(ms: number): void {
    const target = Math.min(Math.max(0, ms), this.length);
    const { frames } = this.film;
    if (target < this.time || this.next === 0) {
      this.next = 0;
      this.nextStep = frames[0] ?? 0;
    }
    this.time = target;
    while (this.next < frames.length && this.nextStep * TIMING.STEP <= target) {
      let at = this.next + 2;
      let cell = -1;
      for (let n = frames[this.next + 1]; n > 0; n--) {
        cell += frames[at++];
        this.cells[cell] = frames[at++];
      }
      this.next = at;
      this.nextStep += frames[at] ?? 0;
    }
  }

  /** Zeichnet das Bild dieser Stelle, am Ende mit dem Sieger, in der Pause mit dem Hinweis dazu. */
  draw(paused: boolean): void {
    const { screen, film } = this;
    this.cells.forEach((look, i) => screen.put(Math.floor(i / COLS) + 1, (i % COLS) + 1, look & 255, (look >> 8) & 15, (look >> 12) & 7));
    if (this.ended && film.winner !== null) {
      screen.text(10, 24, `  Spieler ${film.winner + 1} gewinnt!  `, Color.WHITE, film.winner ? Color.RED : Color.BLUE);
    }
    if (paused) {
      screen.text(21, 1, " ".repeat(COLS), Color.GRAY);
      screen.text(21, 22, "** PAUSE **   P: weiter   Q: Menü", Color.YELLOW);
    }
  }

  /** Die letzten Gedanken eines Spielers bis zu dieser Stelle, der neueste zuerst. */
  recentNotes(player: 0 | 1, count: number): FilmNote[] {
    return this.film.notes.filter((n) => n.note && (n.player ?? 0) === player && n.step * TIMING.STEP <= this.time).slice(-count).reverse();
  }
}
