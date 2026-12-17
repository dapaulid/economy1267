/**
 * Zentrale Konstanten des Spiels.
 *
 * Das Spielfeld ist, wie im QBasic-Original, ein Textbildschirm mit 80 Spalten
 * und 25 Zeilen. Koordinaten sind 1-basiert: (Zeile, Spalte) = (1, 1) ist oben links.
 */

/** Grösse des Textbildschirms. */
export const COLS = 80;
export const ROWS = 25;

/** Begehbarer Bereich innerhalb des Rahmens. Darunter liegt die Statusanzeige. */
export const FIELD = { top: 2, bottom: 19, left: 2, right: 79 } as const;

/** Statusanzeige unter dem Spielfeld (Zeilen von..bis). */
export const HUD_ROWS = { first: 21, last: 25 } as const;

/**
 * Alle Zeiten in Millisekunden Spielzeit.
 * Hier lässt sich das Tempo des Spiels einstellen.
 */
export const TIMING = {
  /** Dauer eines Arbeitstakts (ein Baum braucht 20 Takte, Wasser holen 10). */
  WORK_TICK: 150,
  /** So lange wächst ein Setzling zum Baum. */
  SAPLING_GROW: 30_000,
  /** So lange muss ein Weltwunder gehalten werden, um zu gewinnen. */
  WONDER_HOLD: 120_000,
  /** Abstand zwischen zwei Schritten eines Computerspielers. Grösser = gemütlicher. */
  COMPUTER_STEP: 220,
  /** Abstand zwischen zwei Schritten eines Arbeiters. */
  WORKER_STEP: 400,
  /** So lange verschwindet eine Figur, die ein Gebäude betritt. */
  DOOR_HIDE: 900,
  /** Räuber: Wartezeit bis zum ersten Überfall. */
  RAID_START: 60_000,
  /** Räuber: Pause nach einem erfolgreichen Überfall. */
  RAID_COOLDOWN: 90_000,
  /** Räuber: So lange wartet er, ob der Gegner Produktionsgebäude baut. */
  PATIENCE: 120_000,
  /** So lange wartet ein Träger, wenn nur andere Figuren den Weg zum Ziel versperren, bevor er aufgibt. */
  DELIVERY_PATIENCE: 10_000,
  /** So lange sucht er danach keine Ware dieser Art mehr, damit er nicht gleich wieder dasselbe versucht. */
  GIVE_UP_PAUSE: 30_000,
  /** Schweinestall: So oft macht ein Schwein im Gehege einen Schritt (Spielzeit). */
  PIG_STEP: 600,
  /** Schweinestall: Erst ab so vielen Schweinen im Gehege kommt eines heraus. */
  PIGS_NEEDED: 4,
  /** Schweinestall: Nach so langer Zeit (zufällig zwischen Minimum und Maximum) kommt es heraus. */
  PIG_RIPEN_MIN: 4_000,
  PIG_RIPEN_MAX: 10_000,
  /** Pendeln: In diesem Zeitfenster zählt man die Schritte einer Figur (Spielzeit). */
  SHUFFLE_WINDOW: 6_000,
  /** Pendeln: So viele Schritte im Zeitfenster gehören mindestens dazu ... */
  SHUFFLE_MOVES: 6,
  /** ... bei höchstens so vielen verschiedenen Feldern. */
  SHUFFLE_CELLS: 4,
  /** Pendeln: Nach einem Ausbruch so lange keinen neuen, damit die Zufallsschritte nicht gleich mitzählen. */
  SHUFFLE_COOLDOWN: 6_000,
  /** So lange ohne Fortschritt, bis eine Figur ausbricht (Spielzeit). */
  STUCK_AFTER: 20_000,
  /** So lange läuft sie dann zufällig, um aus einem gegenseitigen Ausweichen herauszukommen. */
  BREAKOUT: 4_000,
  /** Demo-Modus: Pause nach einem Sieg bis zur nächsten Partie. */
  DEMO_RESTART: 8_000,
  /**
   * Fester Zeitschritt der Spielzeit. Die App rechnet immer in Schritten dieser Grösse, egal wie
   * lange ein Bild dauert. So verläuft eine Partie mit gleichem Zufall auf jedem Rechner und
   * in der Simulation gleich, und eine Demo lässt sich nachspielen.
   */
  STEP: 20,
  /** Längster Zeitsprung pro Bild. Schützt vor Sprüngen, wenn der Browser stockt. */
  MAX_FRAME: 250,
} as const;

/** Arbeitstakte für eine Tätigkeit. */
export const WORK_TICKS = {
  /** Baum fällen, Stein hauen, Weizen ernten, Berg bearbeiten. */
  HEAVY: 20,
  /** Wasser schöpfen. */
  WATER: 10,
} as const;
