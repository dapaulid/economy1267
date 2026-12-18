import { TIMING } from "../config";
import type { Game } from "../game/game";
import type { Brain, Unit } from "../game/units";

/** Gedächtnis eines KI-Gehirns als reine Daten (zum Speichern, siehe `game-state.ts`). */
export interface AiBrainState {
  intent: string;
  breakoutUntil: number;
}
import { pick } from "../util/random";
import { DIRECTIONS } from "./pathfinder";

/**
 * Gemeinsame Basis der Gehirne von Computerspieler und Arbeiter.
 *
 * Sie kümmert sich um das, was für alle gilt: den Ausbruch aus einem Hänger. Kommt eine Figur
 * nicht voran (typisch: zwei Figuren weichen sich gegenseitig aus, und jede Regel allein hilft
 * nicht), läuft sie kurz zufällig. Der Zufall bricht die Symmetrie. Was sie sonst tut, entscheidet
 * die Unterklasse in `decide()`.
 *
 * Erkannt wird der Hänger auf zwei Arten (beide über die `ProgressWatch`):
 * - Pendeln: Die Figur bewegt sich viel, besucht aber nur wenige verschiedene Felder.
 * - Lange ohne Fortschritt: Rückfall, falls sie stillsteht oder in einem grösseren Kreis läuft.
 */
export abstract class AiBrain implements Brain {
  abstract readonly interval: number;
  /** Was er beim letzten Gedanken vorhatte (für die Debug-Ansicht). */
  intent = "";

  /** Bis dahin läuft die Figur zufällig. Danach beginnt die Schonfrist. */
  private breakoutUntil = 0;

  constructor(
    protected readonly game: Game,
    private readonly unit: Unit,
  ) {}

  think(): void {
    if (this.breakOut()) return;
    this.decide();
  }

  /** Das Gedächtnis als Daten. */
  save(): AiBrainState {
    return { intent: this.intent, breakoutUntil: this.breakoutUntil };
  }

  /** Setzt das Gedächtnis aus gespeicherten Daten. */
  load(state: AiBrainState): void {
    this.intent = state.intent;
    this.breakoutUntil = state.breakoutUntil;
  }

  /** Was die Figur in diesem Gedanken tut. Setzt `intent`. */
  protected abstract decide(): void;

  /** Ein zufälliger Schritt beim Ausbruch. Claudy überschreibt ihn, um nicht in eine Falle zu laufen. */
  protected randomStep(): void {
    const { world, actions } = this.game;
    actions.move(this.unit, ...pick(DIRECTIONS, world.random));
  }

  /** Läuft sie gerade zufällig, oder soll sie damit anfangen? Dann ist dieser Gedanke verbraucht. */
  private breakOut(): boolean {
    const { world, progress } = this.game;
    const { unit } = this;
    if (world.time < this.breakoutUntil) {
      this.intent = "Ausbruch: zufällig laufen (kam nicht voran)";
      this.randomStep();
      return true;
    }
    const since = world.time - this.breakoutUntil;
    const shuffling = since > TIMING.SHUFFLE_COOLDOWN && progress.isShuffling(unit);
    const idle = since > TIMING.STUCK_AFTER && progress.idleFor(unit) > TIMING.STUCK_AFTER;
    if (shuffling || idle) {
      this.breakoutUntil = world.time + TIMING.BREAKOUT;
      this.intent = shuffling ? "Ausbruch: pendelt zwischen wenigen Feldern" : "Ausbruch: lange ohne Fortschritt";
      return true;
    }
    return false;
  }
}
