// Startet scripts/simulate.ts ohne Browser: esbuild bündelt es in eine
// temporäre Datei, Node führt sie aus. Zusätzliche Argumente werden
// durchgereicht, z.B.  npm run simulate -- 20   (20 Partien)
import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = await mkdtemp(join(tmpdir(), "economy1267-"));
try {
  const outfile = join(dir, "simulate.mjs");
  await build({
    entryPoints: ["scripts/simulate.ts"],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    logLevel: "warning",
  });
  process.argv.splice(1, 1, outfile); // simulate.ts liest seine Argumente ab Index 2
  await import(pathToFileURL(outfile).href);
} finally {
  await rm(dir, { recursive: true, force: true });
}
