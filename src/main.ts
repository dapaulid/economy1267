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
document.getElementById("debug-copy")?.addEventListener("click", (event) => {
  void navigator.clipboard.writeText(debugOutput?.textContent ?? "");
  (event.currentTarget as HTMLElement).blur();
});

const app = new App(new Renderer(canvas), new SquareWaveSound(), {
  showHelp: () => {
    selectTab("help");
    document.querySelector("h2")?.scrollIntoView({ behavior: "smooth" });
  },
});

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
