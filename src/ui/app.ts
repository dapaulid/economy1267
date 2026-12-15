import { TIMING } from "../config";
import { Color } from "../core/charset";
import { Screen } from "../core/screen";
import { SwitchableSound, type Sound } from "../audio/sound";
import { Game } from "../game/game";
import type { Player } from "../game/units";
import type { ScreenView } from "../render/renderer";
import { Rng } from "../util/rng";
import { HumanController } from "./human-controller";
import { Hud } from "./hud";
import { PLAYER_ONE_KEYS, PLAYER_TWO_KEYS, isGameKey } from "./key-bindings";
import { Menu, type GameKind } from "./menu";

/**
 * Die Betriebsarten der Anwendung:
 *
 *   menu  <-->  game  <-->  pause
 *     ^           |
 *     |           v
 *     +--------  win   (Demo: startet nach ein paar Sekunden von selbst neu)
 *
 * Die Eingabe der Spielfeld-Nummer ist Teil des Menüs (siehe Menu).
 */
export type Mode = "menu" | "game" | "pause" | "win";

/** Hinweise des Hauses an die Umgebung (Browser), die die App nicht selbst erledigt. */
export interface AppHooks {
  /** Der Menüpunkt "Hilfe" wurde gewählt. */
  showHelp(): void;
}

/**
 * Verbindet alles: nimmt Tastendrücke und Zeittakt entgegen, steuert Menü und
 * Partie und gibt den Bildschirm an die Anzeige.
 *
 * Die App kennt weder Canvas noch DOM-Ereignisse direkt. main.ts verdrahtet sie.
 * So lässt sie sich auch ohne Browser testen.
 */
export class App {
  mode: Mode = "menu";
  game: Game | null = null;

  private readonly menu: Menu;
  /** Schaltet den Ton beim Vorspulen und im Zeitraffer ab. */
  private readonly gate: SwitchableSound;
  private readonly hud = new Hud();
  private readonly menuScreen = new Screen();
  private controllers: HumanController[] = [];
  /** Welche Spielart gerade läuft oder zuletzt gewählt wurde. */
  kind: GameKind = "twoPlayers";
  /**
   * Startwert des KI-Zufalls der laufenden Partie. Er wird bei jedem Start neu gewürfelt, aber
   * gemerkt und in der Debug-Ansicht angezeigt: Spielfeld-Nummer plus dieser Wert ergeben
   * dieselbe Partie in der Simulation (npm run simulate -- --map N --ai WERT).
   */
  aiSeed = 0;
  /** Zeitraffer: Wie viel schneller als in Echtzeit die Spielzeit läuft (1, 4, 16 ...). */
  speed = 1;
  /** Zeit, die noch nicht für einen ganzen Spielschritt gereicht hat (Millisekunden). */
  private pending = 0;
  private lastTimestamp: number | null = null;
  /** Wie lange das Siegbild schon steht (für den Neustart im Demo-Modus). */
  private winTime = 0;

  constructor(
    private readonly view: ScreenView,
    sound: Sound,
    private readonly hooks: AppHooks,
  ) {
    this.gate = new SwitchableSound(sound);
    this.menu = new Menu(this.gate);
  }

  /** Der Bildschirm, der gerade angezeigt wird. */
  get screen(): Screen {
    return this.game?.world.screen ?? this.menuScreen;
  }

  // ---- Zeittakt -----------------------------------------------------------

  /** Ein Bild. `timestamp` in Millisekunden (wie requestAnimationFrame es liefert). */
  frame(timestamp: number): void {
    const dt = this.lastTimestamp === null ? 0 : Math.min(timestamp - this.lastTimestamp, TIMING.MAX_FRAME);
    this.lastTimestamp = timestamp;
    this.advance(dt);
    this.view.render(this.screen);
  }

  /** Lässt `dt` Millisekunden vergehen und zeichnet die Statusanzeige. */
  advance(dt: number): void {
    switch (this.mode) {
      case "game":
        this.advanceGame(dt);
        break;
      case "menu":
        this.menu.draw(this.menuScreen);
        break;
      case "win":
        this.winTime += dt;
        if (this.kind === "demo" && this.winTime > TIMING.DEMO_RESTART) this.startGame();
        break;
      case "pause":
        break; // das Bild steht still
    }
  }

  private advanceGame(dt: number): void {
    const game = this.game;
    if (!game) return;
    // Die Spielzeit läuft in festen Schritten, unabhängig von der Bilddauer (siehe TIMING.STEP).
    this.gate.muted = this.speed > 1;
    this.pending += dt * this.speed;
    while (this.pending >= TIMING.STEP && !game.winner) {
      game.update(TIMING.STEP);
      this.pending -= TIMING.STEP;
    }
    this.hud.draw(game.world.screen, game);
    if (game.winner) this.showWinner(game.winner);
  }

  // ---- Eingabe ------------------------------------------------------------

  /** Eine Taste wurde gedrückt. Gibt true zurück, wenn der Browser sie nicht selbst verarbeiten soll. */
  handleKey(code: string): boolean {
    const consumed = isGameKey(code) || (this.mode === "menu" && code === "Tab");

    if (this.mode === "game" && (code === "KeyP" || code === "Escape")) {
      this.pause();
    } else if (this.mode === "pause") {
      if (code === "KeyP" || code === "Escape") this.mode = "game";
      if (code === "KeyQ") this.backToMenu();
    } else if (code === "Escape") {
      this.backToMenu();
    } else if (this.mode === "menu") {
      this.handleMenuKey(code);
    } else if (this.mode === "game") {
      for (const controller of this.controllers) controller.handleKey(code);
    }
    return consumed;
  }

  private handleMenuKey(code: string): void {
    const command = this.menu.press(code);
    if (command?.type === "start") {
      this.kind = command.kind;
      this.startGame();
    } else if (command?.type === "help") {
      this.hooks.showHelp();
    }
  }

  /** Das Fenster hat den Fokus verloren: lieber pausieren. */
  handleBlur(): void {
    this.pause();
  }

  // ---- Betriebsartwechsel -------------------------------------------------------

  /**
   * Startet eine Demo mit vorgegebenen Werten, z.B. aus einem Link der Debug-Ansicht.
   * `skipSeconds` spult die Partie zuerst ohne Bild und Ton vor, um die Stelle zu erreichen.
   */
  startReplay(seed: number, aiSeed: number, skipSeconds = 0): void {
    this.kind = "demo";
    this.startGame({ seed: seed >>> 0, aiSeed: aiSeed >>> 0, cheat1998: false });
    const game = this.game;
    if (!game) return;
    this.gate.muted = true;
    for (let t = 0; t < skipSeconds * 1000 && !game.winner; t += TIMING.STEP) game.update(TIMING.STEP);
  }

  /** Stellt den Zeitraffer ein (1 = Echtzeit). */
  setSpeed(speed: number): void {
    this.speed = speed;
  }

  private startGame(fixed?: { seed: number; aiSeed: number; cheat1998: boolean }): void {
    const seed = fixed?.seed ?? (this.menu.seedNumber || Date.now()) >>> 0;
    const computerControlled: [boolean, boolean] =
      this.kind === "twoPlayers" ? [false, false] : this.kind === "vsComputer" ? [false, true] : [true, true];
    this.aiSeed = fixed?.aiSeed ?? Math.floor(Math.random() * 0x100000000);
    this.speed = 1;
    this.pending = 0;
    const random = new Rng(this.aiSeed).asRandom();
    const game = new Game({ seed, computerControlled, cheat1998: fixed?.cheat1998 ?? this.menu.cheat1998, random }, this.gate);
    this.game = game;
    this.controllers = [];
    const keys = [PLAYER_ONE_KEYS, PLAYER_TWO_KEYS];
    for (const player of game.world.players) {
      if (!computerControlled[player.index]) {
        this.controllers.push(new HumanController(game, player, keys[player.index]));
      }
    }
    this.winTime = 0;
    this.mode = "game";
  }

  private pause(): void {
    if (this.mode !== "game" || !this.game) return;
    this.mode = "pause";
    const { screen } = this.game.world;
    screen.text(21, 1, " ".repeat(80), Color.GRAY);
    screen.text(21, 22, "** PAUSE **   P: weiter   Q: Menü", Color.YELLOW);
  }

  private backToMenu(): void {
    this.menu.cancel();
    this.game = null;
    this.controllers = [];
    this.mode = "menu";
  }

  private showWinner(winner: Player): void {
    const { screen } = this.game!.world;
    const againstComputer = this.kind === "vsComputer" && winner.index === 1;
    const message = againstComputer ? "  Der Computer gewinnt!  " : `  Spieler ${winner.index + 1} gewinnt!  `;
    screen.text(10, 24, message, Color.WHITE, winner.color);
    screen.text(11, 24, "  Esc: zurück zum Menü   ", Color.WHITE, winner.color);
    this.winTime = 0;
    this.mode = "win";
  }
}
