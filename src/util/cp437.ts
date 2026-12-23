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
  "ü": 129, "ö": 148, "ä": 132, "☻": 2,
};

/** Liefert den CP437-Code eines einzelnen Zeichens (ASCII bleibt unverändert). */
export function cp437(ch: string): number {
  return SPECIAL[ch] ?? ch.charCodeAt(0);
}

/**
 * Die Gegenrichtung: Welches Unicode-Zeichen zeigt ein CP437-Code? Für die Konsole (`scripts/view.ts`),
 * der Browser zeichnet die Zeichen aus dem Bitmap-Font. Die Zeichen 1 bis 31 sind im DOS-Zeichensatz
 * Bildchen (☺ ☻ ♥ ...), keine Steuerzeichen.
 */
const CP437_UNICODE =
  " ☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼" +
  " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~⌂" +
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐" +
  "└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²▪ ";

/** Zeichen 254 ist im DOS-Font ein kleines Quadrat; ■ ist in den meisten Konsolenschriften viel grösser, darum ▪. */
export function cp437ToUnicode(code: number): string {
  return CP437_UNICODE[code] ?? "?";
}
