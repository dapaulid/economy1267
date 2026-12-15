/**
 * Zeichensatz-Übersetzung.
 *
 * QBasic arbeitete mit dem DOS-Zeichensatz "Codepage 437" (CP437). Im Quelltext
 * schreiben wir die Sonderzeichen als normale Unicode-Zeichen und übersetzen sie
 * hier in den passenden CP437-Code, der später im Bitmap-Font nachgeschlagen wird.
 */
const SPECIAL: Readonly<Record<string, number>> = {
  "╔": 201, "╗": 187, "╚": 200, "╝": 188, "═": 205, "║": 186,
  "█": 219, "▀": 223, "▄": 220, "┴": 193, "ƒ": 159,
  "ü": 129, "ö": 148, "ä": 132,
};

/** Liefert den CP437-Code eines einzelnen Zeichens (ASCII bleibt unverändert). */
export function cp437(ch: string): number {
  return SPECIAL[ch] ?? ch.charCodeAt(0);
}
