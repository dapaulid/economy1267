import { SquareWaveSound } from "./audio/sound";
import { Renderer } from "./render/renderer";
import { App } from "./ui/app";
import { debugText, filmThoughts } from "./ui/debug";
import { formatToken, parseToken, tokenLink } from "./game/state-token";
import { parseRecording, type Recording } from "./ui/recording";
import { parseFilm } from "./ui/film";
import { versionHint } from "./version";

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
/** Kopiert den Text und zeigt auf dem Knopf kurz ein Häkchen, damit man sieht, dass es geklappt hat. */
function copy(text: string, event: Event): void {
  const button = event.currentTarget as HTMLElement;
  button.blur();
  void navigator.clipboard.writeText(text).then(() => {
    button.dataset.label ??= button.textContent ?? "";
    button.textContent = "✓";
    setTimeout(() => (button.textContent = button.dataset.label ?? ""), 1000);
  });
}
document.getElementById("debug-copy")?.addEventListener("click", (event) => copy(debugOutput?.textContent ?? "", event));
document.getElementById("debug-token")?.addEventListener("click", (event) => {
  const token = app.token;
  if (token) copy(formatToken(token), event);
});
document.getElementById("debug-link")?.addEventListener("click", (event) => {
  const token = app.token;
  if (!token) return;
  // Seite ohne Suchteil und Anker, so geht es auch bei file:// und auf GitHub Pages
  copy(tokenLink(location.href.split(/[?#]/)[0], token), event);
});

// Sicherheitsnetz für die Aufzeichnung: Sie liegt sonst nur im Speicher, ein Neuladen der Seite (F5) oder
// Schliessen verlöre sie. Darum steht die letzte Aufzeichnung auch im localStorage des Browsers, erneuert
// alle 10 Sekunden und beim Verlassen der Seite. Der Knopf nimmt sie, wenn die App keine hat.
const RECORDING_KEY = "economy1267.recording";
function stashRecording(): void {
  const recording = app.recording;
  if (!recording) return;
  try {
    localStorage.setItem(RECORDING_KEY, JSON.stringify(recording));
  } catch {
    // localStorage voll oder gesperrt (z.B. privates Fenster): dann bleibt nur der Knopf
  }
}
function stashedRecording(): Recording | null {
  try {
    const text = localStorage.getItem(RECORDING_KEY);
    const parsed = text ? parseRecording(text) : null;
    return parsed?.ok ? parsed.recording : null;
  } catch {
    return null;
  }
}
setInterval(stashRecording, 10_000);
addEventListener("pagehide", stashRecording);

// Aufzeichnung als Datei herunterladen (Partien mit Menschen, siehe ui/recording.ts)
document.getElementById("debug-record")?.addEventListener("click", (event) => {
  (event.currentTarget as HTMLElement).blur();
  const recording = app.recording ?? stashedRecording();
  if (!recording) {
    jumpMessage.textContent = "Keine Aufzeichnung: Nur Partien mit Menschen werden aufgezeichnet (Demos haben ein Token).";
    return;
  }
  const now = new Date();
  const two = (n: number): string => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(recording)], { type: "application/json" }));
  link.download = `economy1267-${recording.kind}-${stamp}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000); // erst wenn der Download sicher begonnen hat
});

// Einen Film laden (pls film, siehe ui/film.ts). Der Knopf öffnet die Dateiauswahl des versteckten Felds.
const filmInput = document.getElementById("film-file") as HTMLInputElement;
document.getElementById("debug-film")?.addEventListener("click", (event) => {
  (event.currentTarget as HTMLElement).blur();
  filmInput.click();
});
filmInput.addEventListener("change", () => {
  const file = filmInput.files?.[0];
  if (file) void loadFilm(file);
});
async function loadFilm(file: File): Promise<void> {
  let text: string;
  try {
    text = await new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))).text();
  } catch {
    text = await file.text(); // nicht gepackt: dann erklärt parseFilm, was es ist
  }
  filmInput.value = ""; // damit dieselbe Datei nochmals gewählt werden kann
  const parsed = parseFilm(text);
  if (parsed.ok) app.playFilm(parsed.film);
  jumpMessage.textContent = parsed.ok ? "" : `${file.name}: ${parsed.error}`;
}

// ---- Zeitstrahl, Pause, Schritt, Springen -----------------------------------------------
const timeline = document.getElementById("timeline") as HTMLInputElement;
const timelineLabel = document.getElementById("timeline-label")!;
let dragging = false;
const mmss = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

// Springt schon beim Ziehen: Dank der Zwischenstände (`App.keyframes`) dauert ein Sprung nur wenige Millisekunden.
// Solange der Zeitstrahl festgehalten wird, steht das Spiel (`App.holding`), es läuft erst nach dem Loslassen weiter.
timeline.addEventListener("pointerdown", () => {
  dragging = true;
  app.holding = true;
});
// Loslassen auch ausserhalb des Reglers (die Maus kann beim Ziehen hinausrutschen)
window.addEventListener("pointerup", () => {
  if (!dragging) return;
  dragging = false;
  app.holding = false;
});
timeline.addEventListener("input", () => {
  timelineLabel.textContent = `${mmss(Number(timeline.value))} / ${mmss(Number(timeline.max))}`;
  app.seek(Number(timeline.value) * 1000);
});
timeline.addEventListener("change", () => timeline.blur());
document.getElementById("debug-pause")?.addEventListener("click", (event) => {
  app.handleKey("KeyP");
  (event.currentTarget as HTMLElement).blur();
});
// Zehn Sekunden zurück oder vor, wie bei einem Player. Pause bleibt Pause (App.seek).
for (const [id, delta] of [["debug-back", -10_000], ["debug-forward", 10_000]] as const) {
  document.getElementById(id)?.addEventListener("click", (event) => {
    app.seek(app.timeMs + delta);
    (event.currentTarget as HTMLElement).blur();
  });
}
const jumpMessage = document.getElementById("jump-message")!;
const jumpInput = document.getElementById("jump-text") as HTMLInputElement;
// Tab im leeren Feld setzt das graue Beispiel (der Platzhalter) als Text ein. Die Seite hat es nur einmal.
jumpInput.addEventListener("keydown", (event) => {
  if (event.key === "Tab" && !event.shiftKey && jumpInput.value === "") {
    event.preventDefault();
    jumpInput.value = jumpInput.placeholder;
  }
});
// Das Formular löst bei Return und beim Knopf dasselbe aus
document.getElementById("jump-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const parsed = parseToken(jumpInput.value);
  if (parsed.ok) {
    app.jumpTo(parsed.token);
    jumpMessage.textContent = `Springe zu Spielfeld ${parsed.token.map}, Schritt ${parsed.token.step} ...`;
  } else {
    jumpMessage.textContent = parsed.error;
  }
  jumpInput.blur();
});

const pauseButton = document.getElementById("debug-pause")!;
/** Wie bei einem Player: ⏸ während das Spiel läuft, ▶ in der Pause. (U+FE0E: als Zeichen, nicht als farbiges Emoji.) */
function refreshPauseButton(): void {
  pauseButton.textContent = app.mode === "pause" ? "▶︎" : "⏸︎";
}

/** Schiebt den Zeitstrahl auf die aktuelle Spielzeit, ausser man hält ihn gerade fest. */
function refreshTimeline(): void {
  timeline.disabled = !app.seekable;
  if ((!app.game && !app.film) || dragging) return;
  const end = Math.floor(app.endMs / 1000);
  timeline.max = String(end);
  timeline.value = String(Math.floor(app.timeMs / 1000));
  timelineLabel.textContent = `${mmss(app.timeMs / 1000)} / ${mmss(end)}`;
}

/** Zeigt unter dem Sprungfeld, ob die Prüfsumme des Tokens gestimmt hat. */
function refreshCheck(): void {
  const check = app.lastCheck;
  if (check) jumpMessage.textContent = check.ok ? "✓ Prüfsumme stimmt: identische Partie." : `⚠ Prüfsumme weicht ab (erwartet ${check.expected}, ist ${check.actual}). Das Spiel wurde seit dem Token verändert, oder das Token stammt aus einer anderen Partie.${versionHint(check.game)}`;
}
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

// Link aus der Debug-Ansicht: ?v=1&type=demo&map=7&ai=4711&step=45000&chk=... öffnet diese Stelle
if (location.search.includes("v=")) {
  const parsed = parseToken(location.search);
  selectTab("debug");
  if (parsed.ok) app.jumpTo(parsed.token);
  else jumpMessage.textContent = parsed.error;
}

addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  // In Eingabefeldern gehören die Tasten dem Feld: Ziffern, Leertaste und Buchstaben sind sonst Spieltasten
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  if (app.handleKey(event.code)) event.preventDefault();
});
addEventListener("blur", () => app.handleBlur());

// Gedanken der Spieler zu einem Film. Die Zellen bleiben stehen, nur der Text wechselt, damit nichts flackert.
const thoughts = document.getElementById("film-thoughts") as HTMLTableElement;
function refreshThoughts(): void {
  thoughts.hidden = app.film === null;
  if (!app.film) return;
  const { names, rows } = filmThoughts(app.film);
  const body = thoughts.tBodies[0];
  while (body.rows.length < rows.length) {
    const row = body.insertRow();
    for (const _ of names) row.insertCell().append(document.createElement("time"), document.createElement("span"));
  }
  names.forEach((name, i) => (thoughts.tHead!.rows[0].cells[i].textContent = name));
  rows.forEach((row, r) => row.forEach((thought, c) => {
    const [time, text] = body.rows[r].cells[c].children;
    time.textContent = thought?.time ?? "";
    text.textContent = thought?.text ?? "";
  }));
}

/** Die Debug-Ansicht wird nur gezeichnet, wenn sie sichtbar ist, und höchstens viermal pro Sekunde. */
let lastDebug = -Infinity;
const loop = (timestamp: number): void => {
  app.frame(timestamp);
  if (debugOutput && debugPanel && !debugPanel.hidden && timestamp - lastDebug >= 250) {
    lastDebug = timestamp;
    debugOutput.textContent = debugText(app);
    refreshThoughts();
    refreshTimeline();
    refreshCheck();
    refreshPauseButton();
  }
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
