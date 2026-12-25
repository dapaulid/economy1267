// Startet ein TypeScript-Skript ohne Browser: esbuild bündelt es in eine
// temporäre Datei, Node führt sie aus. Weitere Argumente werden durchgereicht:
//   node scripts/run-ts.mjs scripts/simulate.ts 20
// (siehe "simulate" und "test" in package.json)
import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const started = Date.now();
const script = process.argv[2];
if (!script) throw new Error("Aufruf: node scripts/run-ts.mjs <skript.ts> [Argumente]");

// Am Ende Uhrzeit und Dauer: So sieht man ohne Nachfragen, wie spät es ist und wie lange ein Lauf gedauert hat.
// Nicht bei pls play: Claude ruft es in einer Partie Dutzende Male auf, und jede Zeile kostet Tokens.
if (!script.endsWith("/play.ts")) process.on("exit", () => {
  const now = new Date();
  const clock = now.toLocaleTimeString("de-CH", { hour12: false });
  console.log(`[${now.toLocaleDateString("de-CH")} ${clock}, Dauer ${((Date.now() - started) / 1000).toFixed(1)} s]`);
});

const dir = await mkdtemp(join(tmpdir(), "economy1267-"));
try {
  const outfile = join(dir, "script.mjs");
  await build({
    entryPoints: [script],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    logLevel: "warning",
  });
  process.argv.splice(1, 2, outfile); // das Skript liest seine Argumente ab Index 2
  await import(pathToFileURL(outfile).href);
} finally {
  await rm(dir, { recursive: true, force: true });
}
