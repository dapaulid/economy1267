// Baut das Spiel zu EINER einzelnen Datei: build/index.html.
//
// esbuild bündelt src/main.ts samt allen Modulen zu einem Skript, das in die
// Vorlage public/index.html eingesetzt wird. Die Datei läuft per Doppelklick
// (file://) und lässt sich 1:1 auf GitHub Pages legen.
//
//   npm run build   einmal bauen (minimiert)
//   npm run dev     bei jeder Änderung in src/ oder public/ neu bauen
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { watch } from "node:fs";

const MARKER = "<!--GAME_SCRIPT-->";

async function bundle(minify) {
  const result = await build({
    entryPoints: ["src/main.ts"],
    bundle: true,
    format: "iife",
    target: "es2022",
    minify,
    write: false,
    legalComments: "none",
  });
  // "</script>" im Bündel würde das Skript-Element vorzeitig schliessen.
  const js = result.outputFiles[0].text.replaceAll("</script>", "<\\/script>");
  const template = await readFile("public/index.html", "utf8");
  if (!template.includes(MARKER)) throw new Error(`Marker ${MARKER} fehlt in public/index.html`);
  const html = template.replace(MARKER, () => `<script>\n${js}</script>`);
  await mkdir("build", { recursive: true });
  await writeFile("build/index.html", html);
  console.log(`build/index.html geschrieben (${(html.length / 1024).toFixed(1)} KB)`);
}

const watching = process.argv.includes("--watch");
await bundle(!watching);

if (watching) {
  console.log("Beobachte src/ und public/ ... (Strg+C beendet)");
  let timer;
  for (const dir of ["src", "public"]) {
    watch(dir, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => bundle(false).catch((e) => console.error(e.message)), 100);
    });
  }
}
