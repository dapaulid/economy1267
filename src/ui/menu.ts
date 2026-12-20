import type { Sound } from "../audio/sound";
import { Color } from "../core/charset";
import type { Screen } from "../core/screen";
import { generateTerrain } from "../game/world-generator";
import { digitOf } from "./key-bindings";
import { APP_VERSION } from "../version";

/** Die Spielarten, die das Menü starten kann. */
export type GameKind = "twoPlayers" | "vsComputer" | "vsClaudy" | "demo";

/** Was das Menü der App mitteilt, nachdem es eine Taste verarbeitet hat. */
export type MenuCommand =
  | { type: "start"; kind: GameKind }
  | { type: "help" };

// "Gegen Claudy" ist der schwerste Gegner (ai/claudy-brain.ts), "Gegen den PC" ein zufälliger Charakter.
const ITEMS = ["  2 Spieler   ", " Gegen den PC ", " Gegen Claudy ", "     Demo     ", "  Spielfeld   ", "    Hilfe     "];
const KINDS: readonly (GameKind | null)[] = ["twoPlayers", "vsComputer", "vsClaudy", "demo", null, null];
const SEED_ITEM = 4;
const HELP_ITEM = 5;
/** Karte im Hintergrund, solange keine Spielfeld-Nummer gewählt ist. */
const DEFAULT_SEED = 1998;

/**
 * Das Hauptmenü. Hinter den Einträgen liegt eine Vorschau der gewählten Karte,
 * die bei jedem Bild neu erzeugt wird (wie im Original).
 *
 * Geheimtipp aus dem Original: Wer im Menü "1998" tippt, schaltet einen Bonus
 * für Spieler 2 ein oder aus (er baut sein Haus für 1 Holz und 1 Stein).
 */
export class Menu {
  /** Gewählter Eintrag. */
  private selected = 0;
  /** Zuletzt getippte Ziffern (für die Spielfeld-Eingabe und den 1998-Code). */
  private typed = "";
  /** Gewählte Spielfeld-Nummer, leer = Zufall. */
  private seed = "";
  /** Wird gerade eine Spielfeld-Nummer eingegeben? */
  private enteringSeed = false;
  /** Geheimer 1998-Modus. */
  cheat1998 = false;

  constructor(private readonly sound: Sound) {}

  /** Die gewählte Spielfeld-Nummer; 0, wenn keine gewählt wurde. */
  get seedNumber(): number {
    return Number(this.seed) || 0;
  }

  /** Bricht die Eingabe der Spielfeld-Nummer ab. */
  cancel(): void {
    this.enteringSeed = false;
  }

  /** Eine Taste im Menü. Gibt zurück, wenn die App reagieren muss. */
  press(code: string): MenuCommand | undefined {
    const digit = digitOf(code);
    return this.enteringSeed ? this.pressInSeedPrompt(digit) : this.pressInMenu(code, digit);
  }

  private pressInSeedPrompt(digit: number | undefined): undefined {
    if (digit === undefined) return;
    this.typed += digit;
    if (this.typed.length === 4) {
      this.seed = this.typed;
      this.enteringSeed = false;
      this.selected = 0;
      this.sound.beep(500, 0.3);
    }
  }

  private pressInMenu(code: string, digit: number | undefined): MenuCommand | undefined {
    if (digit !== undefined) {
      this.typed = (this.typed + digit).slice(-4);
      if (this.typed === "1998") {
        this.cheat1998 = !this.cheat1998;
        this.sound.beep(this.cheat1998 ? 900 : 200, 0.3);
      }
    }
    if (code === "ArrowUp") this.selected = (this.selected + ITEMS.length - 1) % ITEMS.length;
    if (code === "ArrowDown" || code === "Tab") this.selected = (this.selected + 1) % ITEMS.length;

    if (code === "Enter" || code === "Space") {
      const kind = KINDS[this.selected];
      if (kind) return { type: "start", kind };
      if (this.selected === SEED_ITEM) {
        this.typed = "";
        this.enteringSeed = true;
      } else if (this.selected === HELP_ITEM) {
        return { type: "help" };
      }
    }
    return undefined;
  }

  /** Zeichnet Kartenvorschau, Titel und Einträge. */
  draw(screen: Screen): void {
    generateTerrain(screen, this.seedNumber || DEFAULT_SEED);
    screen.text(5, 20, " *  * THE ECONOMY OF THE YEAR 1267 *  * ", Color.DARK_GRAY, Color.GRAY);
    // Rechtsbündig unter dem Titel (der endet in Spalte 60), egal wie lang die Version ist.
    const version = ` v${APP_VERSION} `;
    screen.text(6, 60 - version.length, version, Color.DARK_GRAY, Color.GRAY);
    ITEMS.forEach((item, i) => {
      screen.text(9 + i, 35, item, Color.WHITE, i === this.selected ? Color.BLUE : Color.GREEN);
    });
    if (this.enteringSeed) {
      screen.text(16, 30, ` Spielfeld: ${this.typed.padEnd(4, "_")} `, Color.WHITE, Color.GREEN);
    }
  }
}
