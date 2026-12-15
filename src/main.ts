import { SquareWaveSound } from "./audio/sound";
import { Renderer } from "./render/renderer";
import { App } from "./ui/app";

/**
 * Einstiegspunkt im Browser: verbindet die App mit Canvas, Tastatur und Zeittakt.
 */
const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("Kein <canvas> auf der Seite");

const app = new App(new Renderer(canvas), new SquareWaveSound(), {
  showHelp: () => document.querySelector("h2")?.scrollIntoView({ behavior: "smooth" }),
});

addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (app.handleKey(event.code)) event.preventDefault();
});
addEventListener("blur", () => app.handleBlur());

const loop = (timestamp: number): void => {
  app.frame(timestamp);
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
