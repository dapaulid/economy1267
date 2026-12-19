/**
 * Das Token einer Stelle in einer Demo-Partie, als Query-String in einer Zeile:
 *
 *   v=1&type=demo&map=19&ai=152459&step=9254&chk=7c3f0a1e
 *
 * - v     Formatversion (aktuell 1)
 * - type  Art des Tokens: demo = Rezept einer Computer-gegen-Computer-Partie
 * - game  Version des Spiels, mit der das Token entstand (GAME_VERSION), darf fehlen
 * - map   Spielfeld-Nummer (bestimmt die Karte)
 * - ai    KI-Startwert (bestimmt den Zufall der Computerspieler)
 * - step  Anzahl Spielschritte (zu je TIMING.STEP Millisekunden) seit dem Start
 * - chk   Prüfsumme des Zustands an dieser Stelle (siehe stateHash), 8 Hexziffern, darf fehlen
 * - cheat 1, wenn der geheime 1998-Modus an war (sonst weglassen)
 * - claudy 1 oder 2: dieser Spieler ist Claudy (sonst weglassen, dann spielen zwei der üblichen Charaktere)
 *
 * Dasselbe Token ist der Suchteil eines Links (index.html?v=1&type=demo&...), die Zeile
 * "Zustand: ..." der Debug-Ansicht und das Argument von `npm run simulate -- --state "..."`.
 * Ein Spielstand (Datei, siehe später) ist bewusst kein Token, er wäre zu lang.
 */
export interface StateToken {
  /** Version des Spiels, mit der das Token entstand. */
  game?: string;
  map: number;
  ai: number;
  step: number;
  chk?: string;
  cheat?: boolean;
  /** Spieler 1 oder 2 ist Claudy. */
  claudy?: 1 | 2;
}

export const TOKEN_VERSION = 1;

const MAX_SEED = 0xffffffff;
const MAX_STEP = 10_000_000; // ca. 55 Stunden Spielzeit, mehr ist ein Tippfehler

/** Das Token als Text. */
export function formatToken(token: StateToken): string {
  const parts = [`v=${TOKEN_VERSION}`, "type=demo"];
  if (token.game) parts.push(`game=${token.game}`);
  parts.push(`map=${token.map}`, `ai=${token.ai}`, `step=${token.step}`);
  if (token.chk) parts.push(`chk=${token.chk}`);
  if (token.cheat) parts.push("cheat=1");
  if (token.claudy) parts.push(`claudy=${token.claudy}`);
  return parts.join("&");
}

/** Link, der die Stelle im Browser wieder öffnet. `page` ist die Adresse ohne Suchteil. */
export function tokenLink(page: string, token: StateToken): string {
  return `${page}?${formatToken(token)}`;
}

export type ParseResult = { ok: true; token: StateToken } | { ok: false; error: string };

const fail = (error: string): ParseResult => ({ ok: false, error });

/** Ganze Zahl aus einem Feld, oder eine Fehlermeldung. */
function integer(params: URLSearchParams, name: string, max: number): number | string {
  const text = params.get(name);
  if (text === null) return `Feld ${name} fehlt.`;
  if (!/^\d+$/.test(text) || Number(text) > max) return `Feld ${name} ist keine gültige Zahl (0 bis ${max}).`;
  return Number(text);
}

/**
 * Liest ein Token aus eingefügtem Text. Es gilt eine einzige Regel: Das Token beginnt bei `v=` (am
 * Anfang, nach einem Leerzeichen, einem `?` oder einem Anführungszeichen) und endet am nächsten
 * Leerzeichen. So funktionieren das reine Token, ein ganzer Link und die Zeile "Zustand: ..."
 * ohne Sonderfälle.
 */
export function parseToken(text: string): ParseResult {
  const found = /(?:^|[?\s"'])(v=[^\s#"']*)/.exec(text);
  if (!found) return fail("Kein Token gefunden. Es beginnt mit v=1&type=demo&...");
  const params = new URLSearchParams(found[1]);

  const version = params.get("v");
  if (version !== String(TOKEN_VERSION)) {
    return fail(Number(version) > TOKEN_VERSION ? `Token der Version ${version}: dieses Spiel kennt nur v=${TOKEN_VERSION}.` : `Unbekannte Version v=${version}.`);
  }
  const type = params.get("type") ?? "demo";
  if (type !== "demo") return fail(`type=${type} wird nicht unterstützt (nur demo).`);

  const map = integer(params, "map", MAX_SEED);
  const ai = integer(params, "ai", MAX_SEED);
  const step = integer(params, "step", MAX_STEP);
  for (const value of [map, ai, step]) if (typeof value === "string") return fail(value);

  const token: StateToken = { map: map as number, ai: ai as number, step: step as number };
  const game = params.get("game");
  if (game !== null) {
    if (!/^\d+(\.\d+)*$/.test(game)) return fail("Feld game muss eine Versionsnummer sein (z.B. 1.0).");
    token.game = game;
  }
  const chk = params.get("chk");
  if (chk !== null) {
    if (!/^[0-9a-f]{8}$/.test(chk)) return fail("Feld chk muss aus 8 Hexziffern bestehen.");
    token.chk = chk;
  }
  if (params.get("cheat") === "1") token.cheat = true;
  const claudy = params.get("claudy");
  if (claudy === "1" || claudy === "2") token.claudy = Number(claudy) as 1 | 2;
  else if (claudy !== null) return fail("Feld claudy muss 1 oder 2 sein.");
  return { ok: true, token };
}
