/**
 * Claude spielt selber gegen Claudy, Aufruf für Aufruf (Regeln und Begründungen: docs/play.md).
 *
 *   pls play --new DATEI [--map N] [--ai A]          neue Partie (ohne Angabe: zufällig)
 *   pls play DATEI                                   nur ansehen, es vergeht keine Zeit
 *   pls play DATEI "go 12,40" "work 12,41"           Befehle, der Reihe nach
 *   pls play DATEI continue                          weitermachen mit dem, was noch läuft
 *   pls play DATEI --resign                          aufgeben
 *   pls play --lab DATEI --from DATEI --at SCHRITT   Labor ab einer Stelle einer beendeten Partie
 *   pls play --lab DATEI --map N                     Labor auf einem neuen Spielfeld
 *
 * Befehle: keys LRUDA0, go Z,S, work Z,S, drop, build NAME, wait ZÜGE, continue
 * Optionen:
 *   --look-in N    spätestens in N Zügen wieder hinschauen (ein Zug = 220 ms, höchstens ein Feld; Standard 14)
 *   --note "..."   was Claude dabei denkt, kommt ins Protokoll der Datei
 *   --full         das ganze Spielfeld zeigen statt nur der Änderungen
 *   --area z,s,z,s einen Ausschnitt zeigen
 *   --legend       die Zeichen erklären
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { COLS, FIELD } from "../src/config";
import { parseRecording, type Recording } from "../src/ui/recording";
import { InputError, PlaySession, branch, newRecording } from "./play-session";
import { LEGEND, textView, type Area } from "./text-view";

/** Ein Zug sind 220 ms. 14 Züge sind etwa 3 s, so lange dauert auch ein Baum. */
const DEFAULT_LOOK_IN = 14;
/** Bei so vielen geänderten Feldern ist das ganze Bild übersichtlicher als eine Liste. */
const MANY_CHANGES = 30;

const WITH_VALUE = ["new", "lab", "from", "at", "map", "ai", "look-in", "note", "area"];
const FLAGS = ["full", "legend", "resign"];

function parseArgs(args: readonly string[]): { words: string[]; options: Map<string, string> } {
  const words: string[] = [];
  const options = new Map<string, string>();
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith("--")) {
      words.push(args[i]);
      continue;
    }
    const name = args[i].slice(2);
    if (FLAGS.includes(name)) options.set(name, "");
    else if (WITH_VALUE.includes(name) && args[i + 1] !== undefined) options.set(name, args[++i]);
    else throw new InputError(`Unbekannte Option oder fehlender Wert: ${args[i]}`);
  }
  return { words, options };
}

function read(file: string): Recording {
  if (!existsSync(file)) throw new InputError(`${file} gibt es nicht. Neue Partie: pls play --new ${file}`);
  const parsed = parseRecording(readFileSync(file, "utf8"));
  if (!parsed.ok) throw new InputError(`${file}: ${parsed.error}`);
  return parsed.recording;
}

/** Erst daneben schreiben, dann umbenennen: Ein Absturz beim Schreiben kostet so nicht die Partie. */
function write(file: string, recording: Recording): void {
  writeFileSync(`${file}.tmp`, JSON.stringify(recording));
  renameSync(`${file}.tmp`, file);
}

function whole(options: ReadonlyMap<string, string>, name: string): number | undefined {
  const text = options.get(name);
  if (text === undefined) return undefined;
  if (!/^\d+$/.test(text)) throw new InputError(`--${name} erwartet eine ganze Zahl.`);
  return Number(text);
}

function parseArea(text: string | undefined): Area | undefined {
  if (text === undefined) return undefined;
  const parts = text.split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) throw new InputError("--area erwartet vier Zahlen: zeile,spalte,zeile,spalte");
  const [top, left, bottom, right] = parts;
  return [Math.max(1, top), Math.max(1, left), Math.min(FIELD.bottom + 1, bottom), Math.min(COLS, right)];
}

function main(): void {
  const { words, options } = parseArgs(process.argv.slice(2));
  const area = parseArea(options.get("area"));
  const lookIn = whole(options, "look-in") ?? DEFAULT_LOOK_IN;
  const note = options.get("note");
  const created = options.get("new") ?? options.get("lab");
  let file: string;
  let recording: Recording;
  if (created !== undefined) {
    if (existsSync(created)) throw new InputError(`${created} gibt es schon.`);
    file = created;
    const from = options.get("from");
    if (from !== undefined) {
      if (options.has("new")) throw new InputError("--from geht nur mit --lab.");
      const source = read(from);
      recording = branch(source, from, whole(options, "at") ?? source.end.step);
    } else {
      const random = (limit: number): number => Math.floor(Math.random() * limit);
      recording = newRecording(whole(options, "map") ?? 1 + random(9999), whole(options, "ai") ?? random(0x100000000), options.has("new") ? "match" : "lab");
    }
  } else {
    const first = words.shift();
    if (first === undefined) throw new InputError('Aufruf: pls play DATEI ["go 12,40" ...]   oder   pls play --new DATEI');
    file = first;
    recording = read(file);
  }

  const session = new PlaySession(recording);
  if (options.has("resign")) session.resign(note);
  const results = words.length ? session.run(words, lookIn, note) : [];
  if (created !== undefined || words.length || options.has("resign")) write(file, recording);

  for (const line of results) console.log(`> ${line}`);
  console.log(session.status().join("\n"));
  const changes = session.changes();
  const full = options.has("full") || (!area && (!words.length || changes.length > MANY_CHANGES));
  if (full || area) console.log(textView(session.game, area ?? [1, 1, FIELD.bottom + 1, COLS]).join("\n"));
  if (!full && changes.length) console.log(`Geändert: ${changes.join("  ")}`);
  if (options.has("legend") || created !== undefined) console.log(LEGEND.join("\n"));
}

try {
  main();
} catch (error) {
  if (!(error instanceof InputError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
