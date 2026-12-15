import { SquareWaveSound } from "./audio/sound";
import { Renderer } from "./render/renderer";
import { App } from "./ui/app";
import { debugText } from "./ui/debug";

/**
 * Einstiegspunkt im Browser: verbindet die App mit Canvas, Tastatur und Zeittakt.
 */
const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("Kein <canvas> auf der Seite");

// ---- Reiter "Hilfe" und "Debug" unter dem Spielfeld -----------------------------
const tabs = [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")];
const debugPanel = document.getElementById("panel-debug");
const debugOutput = document.getElementById("debug");

function selectTab(name: string): void {
  for (const tab of tabs) {
    const selected = tab.dataset.tab === name;
    tab.setAttribute("aria-selected", String(selected));
    document.getElementById(`panel-${tab.dataset.tab}`)!.hidden = !selected;
  }
}
for (const tab of tabs) {
  tab.addEventListener("click", () => {
    selectTab(tab.dataset.tab!);
    tab.blur(); // sonst bekäme die Schaltfläche die Leertaste, die das Spiel braucht
  });
}
function copy(text: string, event: Event): void {
  void navigator.clipboard.writeText(text);
  (event.currentTarget as HTMLElement).blur();
}
document.getElementById("debug-copy")?.addEventListener("click", (event) => copy(debugOutput?.textContent ?? "", event));
document.getElementById("debug-link")?.addEventListener("click", (event) => {
  const game = app.game;
  if (!game) return;
  // Seite ohne Suchteil und Anker, so geht es auch bei file:// und auf GitHub Pages
  const page = location.href.split(/[?#]/)[0];
  const seconds = Math.floor(game.world.time / 1000);
  copy(`${page}?map=${game.options.seed}&ai=${app.aiSeed}&t=${seconds}`, event);
});
const speedButtons = [...document.querySelectorAll<HTMLButtonElement>("button.speed")];
for (const button of speedButtons) {
  button.addEventListener("click", () => {
    app.setSpeed(Number(button.dataset.speed));
    for (const other of speedButtons) other.setAttribute("aria-pressed", String(other === button));
    button.blur();
  });
}

const app = new App(new Renderer(canvas), new SquareWaveSound(), {
  showHelp: () => {
    selectTab("help");
    document.querySelector("h2")?.scrollIntoView({ behavior: "smooth" });
  },
});

// Link aus der Debug-Ansicht: ?map=7&ai=4711&t=900 startet diese Demo-Partie und spult 900 s vor
const query = new URLSearchParams(location.search);
if (query.has("map") && query.has("ai")) {
  app.startReplay(Number(query.get("map")), Number(query.get("ai")), Number(query.get("t")) || 0);
  selectTab("debug");
}

addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (app.handleKey(event.code)) event.preventDefault();
});
addEventListener("blur", () => app.handleBlur());

/** Die Debug-Ansicht wird nur gezeichnet, wenn sie sichtbar ist, und höchstens viermal pro Sekunde. */
let lastDebug = -Infinity;
const loop = (timestamp: number): void => {
  app.frame(timestamp);
  if (debugOutput && debugPanel && !debugPanel.hidden && timestamp - lastDebug >= 250) {
    lastDebug = timestamp;
    debugOutput.textContent = debugText(app);
  }
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
