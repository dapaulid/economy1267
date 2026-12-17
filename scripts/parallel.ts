/**
 * Rechnet viele Partien gleichzeitig auf allen Prozessorkernen.
 *
 * Jede Partie ist unabhängig (eigener fester Zufall), darum kommt dasselbe heraus wie bei
 * einem Lauf nach dem anderen, nur viel schneller. Ein Skript, das davon Gebrauch macht,
 * wird in jedem Arbeiter-Thread nochmals geladen. Darum steht sein Hauptteil hinter
 * `if (isMainThread)`, und im anderen Fall ruft es `serve(jobs)` auf:
 *
 *   const jobs = { match: (map: number) => playMatch(map) };
 *   if (!isMainThread) serve(jobs);
 *   else main();   // dort: const results = await runParallel<MatchResult>("match", maps);
 */
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort } from "node:worker_threads";

export { isMainThread };

/** Aufgaben, die ein Arbeiter kennt: Name -> Funktion (bekommt z.B. die Spielfeld-Nummer). */
export type Jobs = Record<string, (arg: number) => unknown>;

interface Request {
  id: number;
  job: string;
  arg: number;
}

interface Response {
  id: number;
  result?: unknown;
  error?: string;
}

/** Im Arbeiter-Thread: führt eintreffende Aufträge aus und schickt die Ergebnisse zurück. */
export function serve(jobs: Jobs): void {
  const port = parentPort;
  if (!port) return;
  port.on("message", ({ id, job, arg }: Request) => {
    try {
      port.postMessage({ id, result: jobs[job](arg) } satisfies Response);
    } catch (error) {
      port.postMessage({ id, error: error instanceof Error ? (error.stack ?? error.message) : String(error) } satisfies Response);
    }
  });
}

/** Rechnet `job` für jedes Argument (ein Arbeiter nimmt sich immer das nächste). Ergebnisse in Reihenfolge von `args`. */
export function runParallel<R>(job: string, args: readonly number[]): Promise<R[]> {
  const results: R[] = new Array(args.length);
  if (args.length === 0) return Promise.resolve(results);
  const wanted = Number(process.env.SIM_THREADS) || cpus().length; // SIM_THREADS=4 begrenzt die Zahl der Threads
  const threads = Math.min(args.length, Math.max(1, wanted));
  const file = fileURLToPath(import.meta.url);

  return new Promise<R[]>((resolve, reject) => {
    let next = 0;
    let done = 0;
    const workers: Worker[] = [];
    const stop = () => workers.forEach((w) => void w.terminate());

    for (let t = 0; t < threads; t++) {
      const worker = new Worker(file);
      workers.push(worker);
      const give = () => {
        if (next < args.length) worker.postMessage({ id: next, job, arg: args[next++] } satisfies Request);
      };
      worker.on("message", (response: Response) => {
        if (response.error !== undefined) {
          stop();
          return reject(new Error(response.error));
        }
        results[response.id] = response.result as R;
        if (++done === args.length) {
          stop();
          return resolve(results);
        }
        give();
      });
      worker.on("error", (error) => {
        stop();
        reject(error);
      });
      give();
    }
  });
}
