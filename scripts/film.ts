/**
 * Macht aus einer Aufzeichnung (Tasten) einen Film (Bilder), den der Browser abspielen kann
 * (Debug-Ansicht, "Film laden"). Der Film bleibt gültig, auch wenn sich Claudy später ändert.
 *
 *   pls film recordings/x.json                  schreibt recordings/x.film
 *   pls film recordings/x.json --at 101097a     mit dem Spiel von damals (Git-Stand), für alte Aufzeichnungen
 *   pls film recordings/x.json --out y.film     anderer Name
 *
 * Mit --at wird der alte Stand nach scratchpad/ ausgepackt und dieses Skript dort ausgeführt. Darum benutzt es
 * nur, was es seit der ersten Aufzeichnung gibt (Replay, Hud), und nichts aus version.ts.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { NullSound } from "../src/audio/sound";
import { FilmWriter, type Film, type FilmNote } from "../src/ui/film";
import { Hud } from "../src/ui/hud";
import { Replay, parseRecording, type Recording } from "../src/ui/recording";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** Kürzere Absichten eines Computerspielers lässt der Film weg (100 Schritte = 2 s): Das könnte niemand lesen. */
const SHORTEST_THOUGHT = 100;

/** Schreibt mit, was ein Computerspieler gerade vorhat (`Brain.intent`, steht auch in der Debug-Ansicht). */
class ThoughtWriter {
  readonly notes: FilmNote[] = [];
  private current = "";
  private since = 0;

  constructor(private readonly player: 0 | 1) {}

  capture(step: number, intent: string): void {
    if (intent === this.current) return;
    const isLongEnough = step - this.since >= SHORTEST_THOUGHT;
    // Nach einer kurzen Ablenkung derselbe Gedanke wie vorher: nicht nochmals aufschreiben
    if (this.current && isLongEnough && this.notes.at(-1)?.note !== this.current) {
      this.notes.push({ step: this.since, player: this.player, note: this.current });
    }
    this.current = intent;
    this.since = step;
  }
}

/** Spielt die Aufzeichnung nach und filmt jeden Schritt samt Statuszeilen. */
function makeFilm(recording: Recording): Film | null {
  const replay = new Replay(recording, new NullSound());
  const { game } = replay;
  const hud = new Hud();
  const writer = new FilmWriter();
  const thoughts = ([0, 1] as const).map((player) => new ThoughtWriter(player));
  for (let step = 0; step <= recording.end.step; step++) {
    replay.runTo(step);
    hud.draw(game.world.screen, game);
    writer.capture(step, game.world.screen);
    game.world.players.forEach((player, i) => thoughts[i].capture(step, player.brain?.intent ?? ""));
  }
  for (const writer of thoughts) writer.capture(recording.end.step, ""); // den letzten Gedanken abschliessen
  if (replay.mismatch || !replay.endMatches) return null;
  const human = recording.play ? "Claude" : "Mensch";
  const name = (i: 0 | 1): string => (recording.humans[i] ? human : (game.world.players[i].brain?.label ?? "Computer"));
  const claudes = (recording.play?.log ?? []).filter(({ note }) => note).map(({ step, note, player }): FilmNote => ({ step, player: player ?? 0, note }));
  const notes = [...claudes, ...thoughts.flatMap((writer) => writer.notes)].sort((a, b) => a.step - b.step);
  return {
    v: 1, type: "film", game: recording.game, map: recording.map, ai: recording.ai, names: [name(0), name(1)],
    winner: recording.end.winner, steps: recording.end.step, notes, frames: writer.frames,
  };
}

/** Dasselbe im Spiel eines alten Git-Standes. */
function filmInOldVersion(commit: string, file: string, out: string): void {
  if (!/^[\w.-]+$/.test(commit) || commit.startsWith("-")) fail(`--at erwartet einen Commit oder Tag: ${commit}`);
  const dir = `scratchpad/film-${commit}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  try {
    execFileSync("git", ["archive", "-o", `${dir}/old.tar`, commit, "src", "scripts"]);
    execFileSync("tar", ["-xf", "old.tar"], { cwd: dir });
    for (const own of ["scripts/film.ts", "src/ui/film.ts"]) copyFileSync(own, `${dir}/${own}`);
    execFileSync(process.execPath, ["scripts/run-ts.mjs", "scripts/film.ts", resolve(file), "--out", resolve(out)], { cwd: dir, stdio: "inherit" });
  } catch {
    process.exitCode = 1; // die Meldung steht schon da
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const args = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const at = option("at");
const given = option("out");
const file = args[0];
if (!file || args.length > 1 || !file.endsWith(".json")) fail("Aufruf: pls film AUFZEICHNUNG.json [--at COMMIT] [--out DATEI.film]");
const out = given ?? file.replace(/\.json$/, ".film");

if (at !== undefined) {
  filmInOldVersion(at, file, out);
} else {
  const parsed = parseRecording(readFileSync(file, "utf8"));
  if (!parsed.ok) fail(`${file}: ${parsed.error}`);
  const film = makeFilm(parsed.recording);
  if (!film) fail(`${file}: Nachspielen weicht ab, das Spiel wurde seither verändert. Mit dem Stand von damals: --at COMMIT`);
  const packed = gzipSync(JSON.stringify(film), { level: 9 });
  writeFileSync(out, packed);
  console.log(`${out}: ${((film.steps * 20) / 60_000).toFixed(1)} min, ${(packed.length / 1024).toFixed(0)} KB`);
}
