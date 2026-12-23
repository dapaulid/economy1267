import { isItem, isTree } from "../ai/predicates";
import { TIMING } from "../config";
import type { Unit } from "../game/units";
import { formatToken } from "../game/state-token";
import { WONDER_GOLD } from "../game/wonder";
import type { App } from "./app";
import type { FilmPlayer } from "./film";
import { APP_VERSION, versionHint } from "../version";

/** So lange (Spielzeit) ohne Fortschritt gilt eine Figur als festgefahren. */
const IDLE_WARNING_MS = 180_000;

const COLOR_NAMES = ["blau", "rot"];
const ARROWS: Record<string, string> = { "-1,0": "↑", "1,0": "↓", "0,-1": "←", "0,1": "→" };

/** Minuten:Sekunden.Zehntel, z.B. 12:34.5 */
function clock(ms: number): string {
  const tenths = Math.floor(ms / 100);
  const seconds = Math.floor(tenths / 10) % 60;
  return `${Math.floor(tenths / 600)}:${String(seconds).padStart(2, "0")}.${tenths % 10}`;
}

/** So viele Gedanken pro Spieler zeigt die Tabelle zu einem Film. Mehr liest beim Zuschauen niemand. */
const FILM_THOUGHTS = 3;

/** Die Tabelle zu einem Film: ein Spieler pro Spalte, zuoberst was er gerade denkt, darunter was er vorher dachte. */
export interface ThoughtTable {
  names: readonly [string, string];
  /** Zeilen mit je einer Zelle pro Spieler, null: (noch) kein Gedanke. */
  rows: ({ time: string; text: string } | null)[][];
}

export function filmThoughts(player: FilmPlayer): ThoughtTable {
  const recent = ([0, 1] as const).map((i) => player.recentNotes(i, FILM_THOUGHTS));
  const minutes = (ms: number): string => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
  const [one, two] = player.film.names.map((name) => name.replace("COMPUTER: ", ""));
  return {
    names: [one, two],
    rows: Array.from({ length: FILM_THOUGHTS }, (_, row) =>
      recent.map((notes) => (notes[row] ? { time: minutes(notes[row].step * TIMING.STEP), text: notes[row].note! } : null))),
  };
}

/** Zu einem Film: wer spielt. Die Gedanken stehen in einer eigenen Tabelle (`filmThoughts`). */
function filmText(player: FilmPlayer, speed: number): string {
  const { film } = player;
  return [
    `Film: ${film.names[0]} (blau) gegen ${film.names[1]} (rot)   Spielfeld: ${film.map}   Version: ${film.game ?? "vor 1.0"}`,
    `Spielzeit: ${clock(player.time)} von ${clock(player.length)}   Tempo: ×${speed}`,
  ].join("\n");
}

/**
 * Der Text der Debug-Ansicht: Zustand der laufenden Partie in Worten. Er enthält alles, was man
 * braucht, um eine Beobachtung im Browser in der Simulation nachzuspielen (Spielfeld und KI-Startwert).
 */
export function debugText(app: App): string {
  if (app.film) return filmText(app.film, app.speed);
  const game = app.game;
  const lines = [`Version: ${APP_VERSION}   Modus: ${app.mode}   Spielart: ${app.kind}`];
  if (!game) return [...lines, "Kein Spiel gestartet."].join("\n");

  const { world } = game;
  lines.push(
    `Spielfeld: ${game.options.seed}   KI-Startwert: ${app.aiSeed}`,
    `Spielzeit: ${clock(world.time)}   Schritte: ${game.ticks}   Tempo: ×${app.speed}` +
      (app.seekProgress !== null ? `   (spult vor: ${Math.round(app.seekProgress * 100)} %)` : ""),
    `Bäume: ${world.screen.count(isTree)}   Holz am Boden: ${world.screen.count(isItem("Holz"))}   ` +
      `Stein am Boden: ${world.screen.count(isItem("Stein"))}   Weltwunder: ${world.wonders.length}`,
    "",
  );
  const token = app.token;
  if (token) {
    lines.push(`Zustand: ${formatToken(token)}`, `Nachspielen: pls simulate --state "${formatToken(token)}"`);
  } else {
    lines.push("Zustand: (ein Token gibt es nur für Demo-Partien)");
  }
  const check = app.lastCheck;
  if (check) {
    lines.push(
      check.ok
        ? "Token-Prüfung: ✓ identisch"
        : `Token-Prüfung: ⚠ weicht ab (erwartet ${check.expected}, ist ${check.actual} bei Schritt ${check.step}).${versionHint(check.game)}`,
    );
  }
  lines.push("");

  const describe = (unit: Unit, name: string): string[] => {
    const idle = game.progress.idleFor(unit);
    const warning = idle >= IDLE_WARNING_MS ? "   ⚠ FESTGEFAHREN?" : "";
    const arrow = ARROWS[unit.dir.join(",")] ?? "?";
    return [
      `${name}   Position ${unit.row},${unit.col} ${arrow}   Last: ${unit.item ?? "-"}   Arbeit: ${unit.work ? "ja" : "-"}`,
      `    Absicht: ${unit.brain?.intent ?? (unit.brain ? "-" : "(Mensch)")}`,
      `    Ohne Fortschritt seit: ${clock(idle)}${warning}`,
    ];
  };

  for (const player of world.players) {
    const site = player.site;
    const needs = site ? `${site.needs.Holz} Holz, ${site.needs.Stein} Stein, ${site.needs.Eisen} Eisen` : "-";
    lines.push(
      ...describe(player, `Spieler ${player.index + 1} (${COLOR_NAMES[player.index]}) ${player.brain?.label ?? "MENSCH"}`),
      `    Häuser versorgt: ${player.points}   Förstereien: ${player.forests}   Burg: ${player.castle ? "ja" : "nein"}   Baustelle: ${site ? "ja" : "-"}  (fehlt: ${needs})`,
    );
    for (const [i, worker] of world.workers.filter((w) => w.owner === player).entries()) {
      lines.push(...describe(worker, `  Arbeiter ${i + 1}`));
    }
    lines.push("");
  }

  for (const wonder of world.wonders) {
    const gates = wonder.intact ? "Tore heil" : "Tor zerstört";
    lines.push(`Weltwunder von Spieler ${wonder.owner.index + 1}: ${wonder.value} von ${WONDER_GOLD} Gold${wonder.diamond ? " (Diamant im Dach)" : ""}, ${gates}`);
  }
  return lines.join("\n").trimEnd();
}
