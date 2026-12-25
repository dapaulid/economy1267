import { Color, Glyph } from "../core/charset";
import type { Cell, CellMatch } from "../core/screen";
import type { Actions } from "../game/actions";
import type { Unit } from "../game/units";
import type { World } from "../game/world";
import { FIELD } from "../config";
import { Tiles } from "../game/tiles";

/** Die vier Richtungen. Die Reihenfolge entscheidet, welchen Weg die Suche bei Gleichstand wählt. */
export const DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
];

/**
 * So kurz muss die letzte Suche her sein, damit eine Figur bei ihrem Zielfeld bleibt.
 * Länger als ein paar Gedanken (Tür betreten, Arbeit) hat sie ihr Vorhaben gewechselt.
 */
const HOLD_WINDOW = 2000;

/** Das Zielfeld, das eine Figur zuletzt angesteuert hat, und wann. */
export interface Target {
  row: number;
  col: number;
  time: number;
}

/** Felder der Breitensuche werden als `Zeile * STRIDE + Spalte` nummeriert. */
const STRIDE = 100;
const BOARD = 30 * STRIDE;
/** Arbeitsspeicher der Suche, einmal angelegt (die Suche ruft sich nie selbst auf). */
const visited = new Uint32Array(BOARD);
const queueCell = new Int32Array(BOARD);
const queueFirst = new Int8Array(BOARD);
/** Wie viele Schritte das Feld in der Warteschlange vom Start entfernt ist (für `steps`). */
const queueDepth = new Int16Array(BOARD);
let stamp = 0;

/** Was eine Figur beim Räumen wegschaffen kann: Gegenstände, Bäume, grauer Fels. */
const removable = (cell: Cell): boolean =>
  Tiles.itemAt(cell) !== undefined || Tiles.isTree(cell) || Tiles.isRock(cell, Color.DARK_GRAY);

/** Was eine Wegsuche über die Figur wissen muss: wo sie steht und welche Tore ihr gehören. */
type PathStart = Pick<Unit, "row" | "col" | "color">;

/** Was geschieht, sobald die Figur neben dem Ziel angekommen ist? */
type Arrival =
  | { kind: "enter" } // ins Ziel laufen: aufheben oder Gebäude betreten
  | { kind: "work" } // zum Ziel drehen und die Aktionstaste drücken
  | { kind: "callback"; run: (row: number, col: number) => void };

/**
 * Wegsuche für Computerspieler und Arbeiter.
 *
 * Das ist die Antwort auf die Frage, wie man einer Figur beibringt, selbständig
 * zu laufen: eine Breitensuche (BFS). Sie startet bei der Figur, schaut reihum in
 * alle vier Richtungen und merkt sich bei jedem erreichten Feld, welchen ersten
 * Schritt man dafür gehen musste. Das erste Feld, das zum Ziel passt, gewinnt, und
 * die Figur geht genau diesen ersten Schritt. Beim nächsten Gedanken wiederholt sich
 * das, bis sie neben dem Ziel steht.
 */
export class Pathfinder {
  /**
   * Das zuletzt angesteuerte Zielfeld jeder Figur. Ohne dieses Gedächtnis wählt jeder Gedanke
   * das gerade nächste Ziel neu. Steht dann eine andere Figur im Weg, wechselt es, und zwei
   * Figuren, die sich begegnen, weichen sich ewig gegenseitig aus.
   */
  private readonly targets = new Map<Unit, Target>();

  constructor(
    private readonly world: World,
    private readonly actions: Actions,
  ) {}

  /** Das Gedächtnis als Daten: pro Figur (Reihenfolge von `units`) das zuletzt angesteuerte Zielfeld. */
  save(units: readonly Unit[]): (Target | null)[] {
    return units.map((unit) => {
      const target = this.targets.get(unit);
      return target ? { ...target } : null;
    });
  }

  /** Setzt das Gedächtnis aus gespeicherten Daten (`units` in derselben Reihenfolge wie beim Speichern). */
  load(units: readonly Unit[], targets: readonly (Target | null)[]): void {
    this.targets.clear();
    units.forEach((unit, i) => {
      const target = targets[i];
      if (target) this.targets.set(unit, { ...target });
    });
  }

  /** Läuft zum nächsten passenden Feld und betritt es (Gegenstand aufheben, Tür benutzen). */
  approach(unit: Unit, match: CellMatch): boolean {
    return this.search(unit, match, { kind: "enter" });
  }

  /** Läuft neben das nächste passende Feld und bearbeitet es (Baum fällen, Stein hauen ...). */
  work(unit: Unit, match: CellMatch): boolean {
    return this.search(unit, match, { kind: "work" });
  }

  /** Läuft neben das nächste passende Feld und ruft dort `run` auf. */
  thenDo(unit: Unit, match: CellMatch, run: (row: number, col: number) => void): boolean {
    return this.search(unit, match, { kind: "callback", run });
  }

  /**
   * Wie `approach`, räumt aber auf dem Weg weg, was ihn versperrt. Das geht in zwei Schritten: Liegt
   * nur deshalb etwas im Weg, weil ein Gegenstand liegt (vor einer Tür gibt es oft nur ein Feld), ein Baum
   * steht oder grauer Fels ein Stück einschliesst, läuft die Figur dorthin. Einen Gegenstand hebt sie auf
   * (hat sie die Hände voll, legt sie erst ihre Last ab), Baum und Fels bearbeitet sie, bis dort ein
   * Gegenstand liegt. Dann ist es der Fall davor. Berge mit Erz und der Teich bleiben ein Hindernis.
   */
  approachClearing(unit: Unit, match: CellMatch): boolean {
    return this.approach(unit, match) || this.clearTowards(unit, match);
  }

  /** Wie `work`, räumt aber wie `approachClearing` weg, was den Weg zum Ziel versperrt. */
  workClearing(unit: Unit, match: CellMatch): boolean {
    return this.work(unit, match) || this.clearTowards(unit, match);
  }

  /** Ein Schritt auf dem Weg zum Ziel durch Räumbares (siehe `approachClearing`). False: auch so unerreichbar. */
  private clearTowards(unit: Unit, match: CellMatch): boolean {
    const hit = this.find(unit, match, false, true);
    if (!hit?.first) return false;
    const next = this.world.screen.get(unit.row + hit.first[0], unit.col + hit.first[1]);
    if (next && Tiles.itemAt(next) && unit.item) {
      this.actions.putDown(unit, true);
    } else {
      this.actions.move(unit, hit.first[0], hit.first[1]);
      if (next && (Tiles.isTree(next) || Tiles.isRock(next, Color.DARK_GRAY))) this.actions.act(unit);
    }
    return true;
  }

  /**
   * Wie viele Schritte bis zum nächsten passenden Feld (1 = es liegt direkt daneben), oder null, wenn es
   * keines gibt oder es nicht erreichbar ist. Zum Abwägen, was näher ist: z.B. ein liegendes Holz oder ein
   * Baum, den man erst fällen muss.
   */
  steps(unit: Unit, match: CellMatch): number | null {
    return this.find(unit, match, false)?.steps ?? null;
  }

  /**
   * Der Weg zu genau diesem Feld, ohne etwas zu tun: die Richtung des nächsten Schritts und wie viele Schritte
   * es sind (1 = es liegt direkt daneben). Null, wenn es nicht erreichbar ist. Für `pls play`, das selbst läuft.
   * Mit `throughFigures` zählen andere Figuren nicht als Hindernis. Als `unit` genügt ein gedachter Start.
   */
  route(unit: PathStart, row: number, col: number, throughFigures = false): { dir: readonly [number, number]; steps: number } | null {
    const hit = this.find(unit, (_cell, y, x) => y === row && x === col, throughFigures);
    return hit && { dir: hit.first ?? hit.dir, steps: hit.steps };
  }

  /** Gibt es einen freien Weg zu einem passenden Feld (ohne etwas wegzuräumen)? */
  reachable(unit: Unit, match: CellMatch): boolean {
    return this.find(unit, match, false) !== null;
  }

  /** Kommt die Figur irgendwann zu einem passenden Feld, notfalls nach dem Wegräumen von Hindernissen? */
  canReach(unit: Unit, match: CellMatch): boolean {
    return this.find(unit, match, false, true) !== null;
  }

  /**
   * Dasselbe wie eine Suche, die nichts findet, nur ohne zu suchen: Wer schon weiss, dass es kein
   * passendes Feld gibt, spart sich die Breitensuche. Das gemerkte Zielfeld wird wie dort vergessen.
   */
  nothingToFind(unit: Unit): false {
    this.targets.delete(unit);
    return false;
  }

  /**
   * Gibt es zum Ziel nur deshalb keinen Weg, weil gerade andere Figuren im Weg stehen?
   * Dann ist das Hindernis vorübergehend: warten oder ausweichen lohnt sich, aufgeben nicht.
   * Falsch heisst: Es gibt den Weg (dann braucht man die Frage nicht) oder gar keinen.
   */
  blockedByFigure(unit: Unit, match: CellMatch): boolean {
    return this.find(unit, match, false) === null && this.find(unit, match, true) !== null;
  }

  /** Breitensuche mit anschliessender Handlung: den ersten Schritt gehen oder am Ziel arbeiten. */
  private search(unit: Unit, match: CellMatch, arrival: Arrival): boolean {
    const hit = this.findHolding(unit, match);
    if (!hit) {
      this.targets.delete(unit);
      return false;
    }
    this.targets.set(unit, { row: hit.row, col: hit.col, time: this.world.time });
    const { dir, first, row, col } = hit;
    if (first) {
      this.actions.move(unit, first[0], first[1]); // noch nicht da: ersten Schritt gehen
    } else if (arrival.kind === "callback") {
      unit.dir = [dir[0], dir[1]];
      arrival.run(row, col);
    } else {
      this.actions.move(unit, dir[0], dir[1]); // zum Ziel drehen, ggf. betreten
      if (arrival.kind === "work") this.actions.act(unit);
    }
    return true;
  }

  /**
   * Zuerst das bisherige Zielfeld, falls es noch passt und erreichbar ist. Sonst das nächste.
   * So bleibt eine Figur bei ihrem Ziel, auch wenn eine andere Figur kurz einen anderen
   * Weg oder ein anderes Ziel näher erscheinen lässt.
   */
  private findHolding(unit: Unit, match: CellMatch): ReturnType<Pathfinder["find"]> {
    const prev = this.targets.get(unit);
    if (prev && this.world.time - prev.time <= HOLD_WINDOW) {
      const cell = this.world.screen.get(prev.row, prev.col);
      if (cell && match(cell, prev.row, prev.col)) {
        const same = this.find(unit, (_c, y, x) => y === prev.row && x === prev.col, false);
        if (same) return same;
      }
    }
    return this.find(unit, match, false);
  }

  /**
   * Breitensuche, die nichts verändert. Begehbar sind nur freie Felder und eigene Tore (mit
   * `throughFigures` auch solche, auf denen eine andere Figur steht). Das Ziel selbst
   * darf ein Hindernis sein (Baum, Tür, Gegenstand), es wird nur daneben angesteuert.
   * Liefert das gefundene Ziel samt erstem Schritt, oder null, wenn es nichts
   * Passendes gibt oder es nicht erreichbar ist.
   */
  private find(
    unit: PathStart,
    match: CellMatch,
    throughFigures: boolean,
    throughItems = false,
  ): { dir: readonly [number, number]; first: readonly [number, number] | null; row: number; col: number; steps: number } | null {
    const { screen } = this.world;
    // Gibt es auf dem ganzen Bildschirm nichts, was passen könnte, findet die Suche sicher nichts. Das
    // ist häufig (z.B. "nächstes Gold", wenn keines liegt) und kostete fast die Hälfte der Suchzeit.
    if (match.looks && screen.absent(match.looks)) return null;
    const figures = new Set<number>();
    if (throughFigures) for (const other of this.world.units) if (other !== unit) figures.add(other.row * STRIDE + other.col);

    // Die Suche läuft tausendfach pro Sekunde. Darum feste Felder statt Set und Objekte je Feld:
    // `visited` merkt sich mit einer Laufnummer (stamp), welche Felder in dieser Suche schon angesehen wurden.
    // Das Startfeld wird nicht markiert (wie früher): Es wird angesehen, wenn ein Nachbar es erreicht.
    stamp++;
    let head = 0;
    let tail = 0;
    queueCell[tail] = unit.row * STRIDE + unit.col;
    queueDepth[tail] = 0;
    queueFirst[tail++] = -1;

    while (head < tail) {
      const at = queueCell[head];
      const depth = queueDepth[head];
      const first = queueFirst[head++];
      const row = Math.floor(at / STRIDE);
      const col = at - row * STRIDE;
      for (let d = 0; d < DIRECTIONS.length; d++) {
        const dir = DIRECTIONS[d];
        const y = row + dir[0];
        const x = col + dir[1];
        if (y < FIELD.top || y > FIELD.bottom || x < FIELD.left || x > FIELD.right) continue;
        // Jedes Feld nur einmal ansehen. Ein Feld grenzt an bis zu vier besuchte Felder, und die Antwort
        // ist jedes Mal dieselbe: Die Prüfung (`match`) liest nur, und während der Suche ändert sich nichts.
        // Hätte es gepasst, wäre die Suche schon beim ersten Ansehen fertig gewesen.
        const key = y * STRIDE + x;
        if (visited[key] === stamp) continue;
        visited[key] = stamp;
        const cell = screen.get(y, x);
        if (!cell) continue;

        if (match(cell, y, x)) return { dir, first: first < 0 ? null : DIRECTIONS[first], row: y, col: x, steps: depth + 1 };
        // Durch eigene Tore (Burg) darf man gehen: Dort lagert der Besitzer geklautes Gold, der Gegner kommt nicht hin
        const ownGate = Tiles.isGateOf(cell, unit.color);
        const walkable = (cell.ch === Glyph.SPACE && !cell.lock) || ownGate || figures.has(key) || (throughItems && removable(cell));
        if (walkable) {
          queueCell[tail] = key;
          queueDepth[tail] = depth + 1;
          queueFirst[tail++] = first < 0 ? d : first;
        }
      }
    }
    return null;
  }
}
