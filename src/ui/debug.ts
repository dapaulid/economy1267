import { isItem, isTree } from "../ai/predicates";
import type { Unit } from "../game/units";
import type { App } from "./app";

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

/**
 * Der Text der Debug-Ansicht: Zustand der laufenden Partie in Worten. Er enthält alles, was man
 * braucht, um eine Beobachtung im Browser in der Simulation nachzuspielen (Spielfeld und KI-Startwert).
 */
export function debugText(app: App): string {
  const game = app.game;
  const lines = [`Modus: ${app.mode}   Spielart: ${app.kind}`];
  if (!game) return [...lines, "Kein Spiel gestartet."].join("\n");

  const { world } = game;
  lines.push(
    `Spielfeld: ${game.options.seed}   KI-Startwert: ${app.aiSeed}`,
    `Nachspielen (nur Demo): npm run simulate -- --map ${game.options.seed} --ai ${app.aiSeed}`,
    `Spielzeit: ${clock(world.time)}   Schritte: ${game.ticks}   Tempo: ×${app.speed}`,
    `Bäume: ${world.screen.count(isTree)}   Holz am Boden: ${world.screen.count(isItem("Holz"))}   ` +
      `Stein am Boden: ${world.screen.count(isItem("Stein"))}   Weltwunder: ${world.wonders.length}`,
    ...(game.options.cheat1998 ? ["Achtung: 1998-Modus ist an, die Simulation kennt ihn nicht (Nachspielen weicht ab)."] : []),
    "",
  );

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
    const needs = site ? `${site.needs.Holz} Holz, ${site.needs.Stein} Stein, ${site.needs.Gold} Gold` : "-";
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
    const rest = wonder.held ? `${Math.max(0, Math.ceil((wonder.endsAt - world.time) / 1000))} s bis zum Sieg` : "Tor zerstört";
    lines.push(`Weltwunder von Spieler ${wonder.owner.index + 1}: ${rest}`);
  }
  return lines.join("\n").trimEnd();
}
