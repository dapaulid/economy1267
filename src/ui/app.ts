import { TIMING } from "../config";
import { Color } from "../core/charset";
import { Screen } from "../core/screen";
import { SwitchableSound, type Sound } from "../audio/sound";
import { Game } from "../game/game";
import { loadGame, saveGame, type GameState } from "../game/game-state";
import { stateHash } from "../game/state-hash";
import type { StateToken } from "../game/state-token";
import type { Player } from "../game/units";
import type { ScreenView } from "../render/renderer";
import { Rng } from "../util/rng";
import { FilmPlayer, type Film } from "./film";
import { HumanController } from "./human-controller";
import { Hud } from "./hud";
import { PLAYER_ONE_KEYS, PLAYER_TWO_KEYS, isGameKey } from "./key-bindings";
import { Menu, type GameKind } from "./menu";
import { Recorder, type Recording } from "./recording";
import { GAME_VERSION } from "../version";

/** Abstand der Zwischenstände für den Zeitstrahl (Spielzeit). Zurückspringen rechnet höchstens so viel nach. */
export const KEYFRAME_EVERY = 10_000;

/**
 * Die Betriebsarten der Anwendung:
 *
 *   menu  <-->  game  <-->  pause
 *     ^           |
 *     |           v
 *     +--------  win   (Demo: startet nach ein paar Sekunden von selbst neu)
 *
 * Ein Film (`App.film`) läuft in denselben Betriebsarten, nur ohne Spiel (`game` ist dann null).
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
  /** Der Film, der gerade läuft (Bilder statt Spiel), sonst null. */
  film: FilmPlayer | null = null;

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
   * dieselbe Partie in der Simulation (pls simulate --map N --ai WERT).
   */
  aiSeed = 0;
  /** Zeitraffer: Wie viel schneller als in Echtzeit die Spielzeit läuft (1, 4, 16 ...). */
  speed = 1;
  /** Zeit, die noch nicht für einen ganzen Spielschritt gereicht hat (Millisekunden). */
  private pending = 0;
  private lastTimestamp: number | null = null;
  /** Wie lange das Siegbild schon steht (für den Neustart im Demo-Modus). */
  private winTime = 0;
  /** Spielzeit, bis zu der gerade ohne Echtzeit vorgespult wird (Millisekunden), sonst null. */
  private seekTarget: number | null = null;
  /** Spielzeit, bei der das Vorspulen begann (für die Fortschrittsanzeige). */
  private seekFrom = 0;
  /**
   * Wie viel Rechenzeit das Vorspulen pro Bild höchstens braucht (Millisekunden). Der Rest folgt im
   * nächsten Bild, so bleibt die Seite bedienbar. Tests setzen Infinity.
   */
  seekBudgetMs = 25;
  /** Prüfsumme, die nach dem nächsten Sprung zutreffen soll (aus einem Token), sonst null. */
  private expected: { step: number; chk: string; game?: string } | null = null;
  /** Ergebnis der letzten Token-Prüfung: stimmt der Zustand mit der Prüfsumme des Tokens überein? */
  lastCheck: { ok: boolean; expected: string; actual: string; step: number; game?: string } | null = null;
  /** Die späteste Spielzeit, die in dieser Partie erreicht wurde (Millisekunden). Das Ende des Zeitstrahls. */
  furthestMs = 0;
  /**
   * Zwischenstände der laufenden Demo, alle `KEYFRAME_EVERY` Spielzeit einer (Index = Zeit / Abstand).
   * Beim Springen wird der letzte Stand vor dem Ziel geladen und nur der Rest nachgerechnet, statt
   * jedes Mal bei null zu beginnen. Je Stand ca. 10 KB, für 30 Minuten also ca. 2 MB.
   */
  private keyframes: GameState[] = [];
  /**
   * Hält das Spiel an, ohne Pause-Anzeige: solange jemand den Zeitstrahl festhält. Sprünge werden noch
   * ausgeführt, aber danach läuft die Zeit erst weiter, wenn er wieder losgelassen wird.
   */
  holding = false;
  /**
   * Aufzeichnung der laufenden oder zuletzt gespielten Partie mit Menschen (Demos brauchen keine, sie
   * haben ein Token). Bleibt nach dem Zurück ins Menü erhalten, bis die nächste Partie beginnt.
   */
  private recorder: Recorder | null = null;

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
    return this.film?.screen ?? this.game?.world.screen ?? this.menuScreen;
  }

  /** Die Stelle, an der Partie oder Film gerade sind (Millisekunden Spielzeit). */
  get timeMs(): number {
    return this.film?.time ?? this.game?.world.time ?? 0;
  }

  /** Das Ende des Zeitstrahls: beim Film seine Länge, sonst die späteste bisher erreichte Zeit. */
  get endMs(): number {
    return this.film?.length ?? Math.max(this.furthestMs, this.timeMs);
  }

  /** Kann man auf dem Zeitstrahl springen? */
  get seekable(): boolean {
    return this.film !== null || (this.game !== null && this.kind === "demo");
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
    if (this.film) {
      if (this.mode === "game" && !this.holding) this.film.advance(dt * this.speed);
      this.film.draw(this.mode === "pause");
      return;
    }
    if (this.game && this.seekTarget !== null) {
      this.runSeek();
      return;
    }
    switch (this.mode) {
      case "game":
        if (!this.holding) this.advanceGame(dt);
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

  /** Ein Spielschritt. Alle Spielschritte der App laufen hier durch (wegen der Zwischenstände). */
  private step(game: Game): void {
    game.update(TIMING.STEP);
    this.keep(game);
    if (this.recorder?.game === game) this.recorder.afterStep();
  }

  /** Merkt sich in einer Demo alle `KEYFRAME_EVERY` einen Zwischenstand (nur einmal je Stelle). */
  private keep(game: Game): void {
    if (this.kind !== "demo" || game.world.time % KEYFRAME_EVERY !== 0) return;
    this.keyframes[game.world.time / KEYFRAME_EVERY] ??= saveGame(game);
  }

  private advanceGame(dt: number): void {
    const game = this.game;
    if (!game) return;
    // Die Spielzeit läuft in festen Schritten, unabhängig von der Bilddauer (siehe TIMING.STEP).
    this.gate.muted = this.speed > 1;
    this.pending += dt * this.speed;
    while (this.pending >= TIMING.STEP && !game.winner) {
      this.step(game);
      this.pending -= TIMING.STEP;
    }
    this.furthestMs = Math.max(this.furthestMs, game.world.time);
    this.hud.draw(game.world.screen, game);
    if (game.winner) this.showWinner(game.winner);
  }

  // ---- Vorspulen und Zeitstrahl (nur Demo) ------------------------------------------

  /** Wie weit das Vorspulen ist (0 bis 1), oder null, wenn gerade nicht vorgespult wird. */
  get seekProgress(): number | null {
    if (!this.game || this.seekTarget === null) return null;
    const span = this.seekTarget - this.seekFrom;
    return span <= 0 ? 1 : Math.min(1, (this.game.world.time - this.seekFrom) / span);
  }

  /** Rechnet in einer Portion weiter bis zur Zielzeit, ohne Echtzeit und ohne Ton. */
  private runSeek(): void {
    const game = this.game;
    const target = this.seekTarget;
    if (!game || target === null) return;
    this.gate.muted = true;
    const started = performance.now();
    while (game.world.time < target && !game.winner) {
      this.step(game);
      // Die Uhr nur alle 64 Schritte lesen, sie ist teurer als ein Spielschritt
      if ((game.ticks & 63) === 0 && performance.now() - started > this.seekBudgetMs) break;
    }
    this.furthestMs = Math.max(this.furthestMs, game.world.time);
    this.hud.draw(game.world.screen, game);
    if (game.world.time >= target || game.winner) {
      this.seekTarget = null;
      this.pending = 0;
      this.verifyToken();
      if (this.mode === "pause") this.drawPauseBanner();
      else if (game.winner) this.showWinner(game.winner);
    }
  }

  /**
   * Springt in der laufenden Demo zu dieser Spielzeit. Gibt es einen Zwischenstand vor dem Ziel, der
   * weiter ist als die aktuelle Zeit (oder geht es rückwärts), wird er geladen. Der Rest wird
   * nachgerechnet, in Portionen pro Bild (`runSeek`). Pause bleibt Pause.
   */
  seek(ms: number): void {
    if (this.film) return this.film.seek(ms);
    const game = this.game;
    if (!game || this.kind !== "demo") return;
    const target = Math.max(0, Math.floor(ms / TIMING.STEP) * TIMING.STEP);
    const paused = this.mode === "pause";
    this.expected = null;
    this.lastCheck = null;
    const keyframe = this.keyframeBefore(target);
    if (target < game.world.time || (keyframe && keyframe.time > game.world.time)) {
      if (!keyframe) throw new Error("Zwischenstand bei 0 fehlt"); // wird beim Start angelegt
      this.game = loadGame(keyframe, this.gate);
      this.pending = 0;
      this.winTime = 0;
      this.mode = "game";
    } else if (game.winner) {
      return; // die Partie ist zu Ende, vorwärts gibt es nichts mehr
    }
    this.seekFrom = this.game!.world.time;
    this.seekTarget = target;
    if (paused) this.pause();
  }

  /** Der späteste Zwischenstand an oder vor dieser Spielzeit. */
  private keyframeBefore(ms: number): GameState | undefined {
    for (let i = Math.min(Math.floor(ms / KEYFRAME_EVERY), this.keyframes.length - 1); i >= 0; i--) {
      if (this.keyframes[i]) return this.keyframes[i];
    }
    return undefined;
  }

  /** Die Aufzeichnung der laufenden oder zuletzt gespielten Partie mit Menschen, oder null. */
  get recording(): Recording | null {
    return this.recorder?.file() ?? null;
  }

  /** Das Token der laufenden Demo-Partie an dieser Stelle, oder null (kein Spiel oder keine Demo). */
  get token(): StateToken | null {
    const game = this.game;
    if (!game || this.kind !== "demo") return null;
    const claudy = game.options.claudy;
    return {
      game: GAME_VERSION, map: game.options.seed, ai: this.aiSeed, step: game.ticks, chk: stateHash(game), cheat: game.options.cheat1998,
      ...(claudy === 0 || claudy === 1 ? { claudy: (claudy + 1) as 1 | 2 } : {}),
    };
  }

  /**
   * Geht zu der Stelle eines Tokens: Gehört sie zur laufenden Partie, wird nur die Zeit verstellt,
   * sonst startet die Partie neu. Enthält das Token eine Prüfsumme, steht das Ergebnis der Prüfung
   * nach dem Erreichen der Stelle in `lastCheck`.
   */
  jumpTo(token: StateToken): void {
    const cheat = token.cheat ?? false;
    const claudy = token.claudy ? ((token.claudy - 1) as 0 | 1) : null;
    const game = this.game;
    const same = game && this.kind === "demo" && game.options.seed === token.map >>> 0 && this.aiSeed === token.ai >>> 0 && game.options.cheat1998 === cheat && (game.options.claudy ?? null) === claudy;
    const ms = token.step * TIMING.STEP;
    if (same) this.seek(ms);
    else this.startReplay(token.map, token.ai, ms, cheat, claudy);
    this.expected = token.chk ? { step: token.step, chk: token.chk, game: token.game } : null;
    if (this.seekTarget === null) this.verifyToken(); // schon am Ziel, kein Vorspulen nötig
  }

  /** Vergleicht den aktuellen Zustand mit der Prüfsumme, die ein Token versprochen hat. */
  private verifyToken(): void {
    const game = this.game;
    const want = this.expected;
    this.expected = null;
    if (!game || !want) return;
    const actual = stateHash(game);
    this.lastCheck = { ok: game.ticks === want.step && actual === want.chk, expected: want.chk, actual, step: game.ticks, game: want.game };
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
      if (this.recorder?.game === this.game) this.recorder.key(code);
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
   * `skipMs` spult die Partie zuerst vor (in Portionen pro Bild, ohne Ton), um die Stelle zu erreichen.
   */
  startReplay(seed: number, aiSeed: number, skipMs = 0, cheat1998 = false, claudy: 0 | 1 | null = null): void {
    this.kind = "demo";
    this.startGame({ seed: seed >>> 0, aiSeed: aiSeed >>> 0, cheat1998, claudy });
    this.seekFrom = 0;
    this.seekTarget = skipMs > 0 ? Math.floor(skipMs / TIMING.STEP) * TIMING.STEP : null;
  }

  /** Spielt einen Film ab. Eine laufende Partie ist damit beendet (ihre Aufzeichnung bleibt). */
  playFilm(film: Film): void {
    this.backToMenu();
    this.seekTarget = null;
    this.expected = null;
    this.lastCheck = null;
    this.film = new FilmPlayer(film);
    this.mode = "game";
  }

  /** Stellt den Zeitraffer ein (1 = Echtzeit). */
  setSpeed(speed: number): void {
    this.speed = speed;
  }

  private startGame(fixed?: { seed: number; aiSeed: number; cheat1998: boolean; claudy?: 0 | 1 | null }): void {
    const seed = fixed?.seed ?? (this.menu.seedNumber || Date.now()) >>> 0;
    const computerControlled: [boolean, boolean] =
      this.kind === "twoPlayers" ? [false, false] : this.kind === "demo" ? [true, true] : [false, true];
    // Gegen Claudy: Spieler 2 ist Claudy statt eines zufälligen Charakters (die Zufallsaufrufe bleiben gleich)
    const claudy = fixed ? (fixed.claudy ?? null) : this.kind === "vsClaudy" ? 1 : null;
    this.aiSeed = fixed?.aiSeed ?? Math.floor(Math.random() * 0x100000000);
    this.speed = 1;
    this.pending = 0;
    this.seekTarget = null;
    this.furthestMs = 0;
    this.expected = null;
    this.lastCheck = null;
    const random = new Rng(this.aiSeed).asRandom();
    const game = new Game({ seed, computerControlled, cheat1998: fixed?.cheat1998 ?? this.menu.cheat1998, random, claudy }, this.gate);
    this.game = game;
    this.film = null;
    this.keyframes = [];
    this.keep(game); // Zwischenstand bei 0: von dort aus ist jede Stelle erreichbar
    this.recorder = this.kind === "demo" ? null : new Recorder(game, this.kind, this.aiSeed);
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
    if (this.mode !== "game") return;
    this.mode = "pause";
    this.drawPauseBanner();
  }

  private drawPauseBanner(): void {
    if (!this.game) return;
    const { screen } = this.game.world;
    screen.text(21, 1, " ".repeat(80), Color.GRAY);
    screen.text(21, 22, "** PAUSE **   P: weiter   Q: Menü", Color.YELLOW);
  }

  private backToMenu(): void {
    this.menu.cancel();
    this.game = null;
    this.film = null;
    this.controllers = [];
    this.mode = "menu";
  }

  private showWinner(winner: Player): void {
    const { screen } = this.game!.world;
    const computerWon = this.kind !== "twoPlayers" && this.kind !== "demo" && winner.index === 1;
    const name = this.kind === "vsClaudy" ? "Claudy" : "Der Computer";
    const message = computerWon ? `  ${name} gewinnt!`.padEnd(25) : `  Spieler ${winner.index + 1} gewinnt!  `;
    screen.text(10, 24, message, Color.WHITE, winner.color);
    screen.text(11, 24, "  Esc: zurück zum Menü   ", Color.WHITE, winner.color);
    this.winTime = 0;
    this.mode = "win";
  }
}
