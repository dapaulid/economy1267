/**
 * Claude spielt selber gegen Claudy oder einen anderen Claude, Aufruf für Aufruf (Regeln und Begründungen: docs/play.md).
 *
 *   pls play --new DATEI [--map N] [--ai A]          neue Partie (ohne Angabe: zufällig)
 *   pls play DATEI                                   nur ansehen, es vergeht keine Zeit
 *   pls play DATEI "go 12,40" "work 12,41"           Befehle, der Reihe nach
 *   pls play DATEI continue                          weitermachen mit dem, was noch läuft
 *   pls play DATEI --resign                          aufgeben
 *   pls play --lab DATEI --from DATEI --at SCHRITT   Labor ab einer Stelle einer beendeten Partie
 *   pls play --lab DATEI --map N                     Labor auf einem neuen Spielfeld
 *   pls play --duel DATEI [--map N]                  Duell Claude gegen Claude, in zwei Sitzungen
 *   pls play DATEI --as 1 "go 12,40"                 im Duell: als Spieler 1. Kommt zurück, wenn er wieder am Zug ist
 *
 * Befehle: keys LRUDA, go Z,S, work Z,S, drop, build NAME, wait ZÜGE, continue
 * Optionen:
 *   --look-in N    spätestens in N Zügen wieder hinschauen (ein Zug = 220 ms, höchstens ein Feld; Standard 14)
 *   --note "..."   was Claude dabei denkt, kommt ins Protokoll der Datei
 *   --full         das ganze Spielfeld zeigen statt nur der Änderungen
 *   --area z,s,z,s einen Ausschnitt zeigen
 *   --cells        statt des Bildes eine Liste: was in jeder Zeile steht, mit Spalten (auch mit --area)
 *   --path "z,s z,s"  wie viele Züge es bis zu diesen Feldern sind, ohne dass Zeit vergeht. "z,s>z,s": von einem Feld zum anderen
 *   --legend       die Zeichen erklären
 */
import { closeSync, existsSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { COLS, FIELD } from "../src/config";
import { parseRecording, type Recording } from "../src/ui/recording";
import { InputError, lookAt, parseField, type Field } from "./play-hand";
import { PlaySession, branch, newDuel, newRecording } from "./play-session";
import { LEGEND, cellList, textView, type Area } from "./text-view";

/** Ein Zug sind 220 ms. 14 Züge sind etwa 3 s, so lange dauert auch ein Baum. */
const DEFAULT_LOOK_IN = 14;
/** Bei so vielen geänderten Feldern ist das ganze Bild übersichtlicher als eine Liste. */
const MANY_CHANGES = 30;
/** So lange wartet ein Aufruf im Duell auf den Gegner. Claudes Shell bricht nach 120 s ab, dazu etwas Reserve. */
const WAIT_MS = 90_000;
/** So oft schaut ein wartender Aufruf nach der Datei. */
const POLL_MS = 100;
/** Eine so alte Sperre stammt von einem abgestürzten Aufruf: Gehalten wird sie höchstens einige Sekunden. */
const STALE_LOCK_MS = 30_000;
/** So oft und in diesem Abstand versucht es ein Aufruf nochmals, wenn Windows die Datei gerade festhält (zusammen 2 s). */
const WRITE_ATTEMPTS = 100;
const WRITE_RETRY_MS = 20;
const LOCK_RETRY_MS = 20;

/** Erinnert im Duell daran: Wird Claudes Kontext gekürzt, vergisst er die Abmachungen sonst. */
const DUEL_REMINDER = "Abmachungen fürs Duell: docs/play.md (kein Code, kein view/simulate/film, Datei nicht lesen, keine Nachrichten, immer --note)";

const WITH_VALUE = ["new", "lab", "from", "at", "map", "ai", "look-in", "note", "area", "duel", "as", "path"];
const FLAGS = ["full", "legend", "resign", "cells"];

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
  for (let attempt = 1; ; attempt++) {
    try {
      return renameSync(`${file}.tmp`, file);
    } catch (error) {
      // Windows ersetzt keine Datei, die gerade jemand offen hat (der wartende Gegner, ein Virenscanner): nochmals
      if (!isBusy(error) || attempt >= WRITE_ATTEMPTS) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, WRITE_RETRY_MS);
    }
  }
}

/** Meldet Windows, dass die Datei gerade von jemand anderem benutzt oder gelöscht wird? */
function isBusy(error: unknown): boolean {
  return ["EPERM", "EACCES", "EBUSY"].includes((error as NodeJS.ErrnoException).code ?? "");
}

/** Wann die Datei zuletzt geändert wurde. undefined, wenn es sie nicht gibt oder sie gerade ersetzt wird. */
function modifiedAt(file: string): number | undefined {
  try {
    return statSync(file, { throwIfNoEntry: false })?.mtimeMs;
  } catch (error) {
    if (isBusy(error)) return undefined;
    throw error;
  }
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

/** Ziele von --path: "9,55 7,18", oder mit eigenem Start "19,60>18,72". */
function parsePaths(text: string | undefined): { from?: Field; to: Field }[] {
  if (text === undefined) return [];
  const context = `--path "${text}"`;
  return text.trim().split(/\s+/).map((part) => {
    const fields = part.split(">").map((field) => parseField(field, context));
    if (fields.length > 2) throw new InputError(`Erwartet ein Ziel oder start>ziel: ${context}`);
    return fields.length === 2 ? { from: fields[0], to: fields[1] } : { to: fields[0] };
  });
}

/**
 * Führt etwas aus, während kein anderer Aufruf die Datei anfasst: Im Duell schreiben zwei Sitzungen hinein.
 * Die Sperre ist eine Datei daneben, die nur einer anlegen kann.
 */
async function locked<T>(file: string, action: () => T): Promise<T> {
  const lock = `${file}.lock`;
  for (;;) {
    try {
      closeSync(openSync(lock, "wx"));
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST" && !isBusy(error)) throw error;
    }
    const since = modifiedAt(lock);
    if (since !== undefined && Date.now() - since > STALE_LOCK_MS) rmSync(lock, { force: true }); // ein Aufruf ist abgestürzt
    else await sleep(LOCK_RETRY_MS);
  }
  try {
    return action();
  } finally {
    rmSync(lock, { force: true, maxRetries: WRITE_ATTEMPTS, retryDelay: WRITE_RETRY_MS });
  }
}

/** Duell: wartet, bis dieser Spieler am Zug ist. null, wenn der Gegner zu lange überlegt. */
async function waitForTurn(file: string, index: 0 | 1): Promise<PlaySession | null> {
  const deadline = Date.now() + WAIT_MS;
  let seen = 0;
  while (Date.now() < deadline) {
    const changed = modifiedAt(file) ?? seen;
    if (changed !== seen) {
      seen = changed;
      const recording = await locked(file, () => read(file));
      if (recording.play?.duel?.[index].until === null) return new PlaySession(recording, index);
    }
    await sleep(POLL_MS);
  }
  return null;
}

/** Legt eine neue Partie, ein Labor oder ein Duell an. */
function create(options: ReadonlyMap<string, string>, file: string): Recording {
  if (existsSync(file)) throw new InputError(`${file} gibt es schon.`);
  const from = options.get("from");
  if (from !== undefined) {
    if (!options.has("lab")) throw new InputError("--from geht nur mit --lab.");
    const source = read(from);
    return branch(source, from, whole(options, "at") ?? source.end.step);
  }
  const random = (limit: number): number => Math.floor(Math.random() * limit);
  const map = whole(options, "map") ?? 1 + random(9999);
  const ai = whole(options, "ai") ?? random(0x100000000);
  return options.has("duel") ? newDuel(map, ai) : newRecording(map, ai, options.has("new") ? "match" : "lab");
}

/** Welcher Spieler ruft auf? Im Duell sagt es --as, gegen Claudy ist Claude immer Spieler 1. */
function seatOf(recording: Recording, options: ReadonlyMap<string, string>): 0 | 1 {
  const as = options.get("as");
  if (!recording.play?.duel) {
    if (as !== undefined) throw new InputError("--as gibt es nur im Duell.");
    return 0;
  }
  if (as !== "1" && as !== "2") throw new InputError("Im Duell gehört zu jedem Aufruf --as 1 oder --as 2.");
  return as === "1" ? 0 : 1;
}

async function main(): Promise<void> {
  const { words, options } = parseArgs(process.argv.slice(2));
  const area = parseArea(options.get("area"));
  const lookIn = whole(options, "look-in") ?? DEFAULT_LOOK_IN;
  const note = options.get("note");
  const targets = parsePaths(options.get("path"));
  const created = options.get("new") ?? options.get("lab") ?? options.get("duel");
  const file = created ?? words.shift();
  if (file === undefined) throw new InputError('Aufruf: pls play DATEI ["go 12,40" ...]   oder   pls play --new DATEI');

  if (options.has("duel")) {
    write(file, create(options, file));
    console.log(`Duell angelegt. Jede Sitzung ruft auf: pls play ${file} --as 1   beziehungsweise   --as 2`);
    return;
  }
  let session: PlaySession | null = await locked(file, () => {
    const recording = created === undefined ? read(file) : create(options, file);
    const loaded = new PlaySession(recording, seatOf(recording, options));
    if (options.has("resign")) loaded.resign(note);
    else if (words.length) loaded.run(words, lookIn, note);
    if (created !== undefined || words.length || options.has("resign")) write(file, recording);
    return loaded;
  });
  if (!session.due) session = await waitForTurn(file, seatOf(session.recording, options));
  if (!session) {
    console.log(`Der Gegner überlegt noch. Weiter warten: pls play ${file} --as ${options.get("as")}`);
    return;
  }

  for (const line of session.report) console.log(`> ${line}`);
  console.log(session.status().join("\n"));
  for (const { from, to } of targets) {
    console.log(`Weg ${from ? `von ${from.row},${from.col} ` : ""}nach ${to.row},${to.col}: ${session.distance(to.row, to.col, from)}`);
  }
  const changes = session.changes();
  const cells = options.has("cells");
  const { game } = session;
  if (cells) console.log(cellList((row, col) => lookAt(game, row, col), area ?? [FIELD.top, FIELD.left, FIELD.bottom, FIELD.right]).join("\n"));
  // Wer nur nach einem Weg oder der Liste fragt, braucht das Bild nicht
  const full = options.has("full") || (!area && !cells && !targets.length && (!session.report.length || changes.length > MANY_CHANGES));
  if (full || (area && !cells)) console.log(textView(game, area ?? [1, 1, FIELD.bottom + 1, COLS]).join("\n"));
  if (!full && changes.length) console.log(`Geändert: ${changes.join("  ")}`);
  if (session.play.duel && !session.over && full) console.log(DUEL_REMINDER);
  if (options.has("legend") || created !== undefined) console.log(LEGEND.join("\n"));
}

main().catch((error: unknown) => {
  if (!(error instanceof InputError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
});
