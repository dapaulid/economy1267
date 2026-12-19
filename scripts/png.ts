/**
 * Zeichnet den Bildschirm des Spiels als PNG, mit derselben VGA-Schrift und denselben Farben
 * wie der Browser. Für Bilder in der Dokumentation und im Chat (`npm run view -- ... --png datei.png`),
 * damit Dani jedes Bild selbst nachmachen kann.
 *
 * Kommt ohne Zusatzpaket aus: PNG ist ein einfaches Format (Kopf, mit zlib gepackte Pixel, Prüfsummen),
 * und zlib bringt Node mit.
 */
import { deflateSync } from "node:zlib";
import { COLS, ROWS } from "../src/config";
import type { Screen } from "../src/core/screen";
import { FONT_BASE64 } from "../src/render/font-data";

/** Die 16 VGA-Farben (wie im Renderer des Browsers) als Rot, Grün, Blau. */
export const VGA: readonly (readonly number[])[] = [
  "000", "00a", "0a0", "0aa", "a00", "a0a", "a50", "aaa",
  "555", "55f", "5f5", "5ff", "f55", "f5f", "ff5", "fff",
].map((hex) => [...hex].map((d) => parseInt(d, 16) * 17));

/** Ein Zeichen ist 8 Pixel breit und 16 hoch, wie im VGA-Textmodus. */
const GLYPH_W = 8;
const GLYPH_H = 16;

const font = Buffer.from(FONT_BASE64, "base64");

/** Der ganze Bildschirm (80×25) als PNG, jedes Pixel `scale`-fach (Standard 2: 1280×800). */
export function screenToPng(screen: Screen, scale = 2): Buffer {
  const width = COLS * GLYPH_W * scale;
  const height = ROWS * GLYPH_H * scale;
  // Jede Bildzeile beginnt mit einem Filter-Byte (0 = ungefiltert), dann Rot, Grün, Blau je Pixel
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let row = 1; row <= ROWS; row++) {
    for (let col = 1; col <= COLS; col++) {
      const cell = screen.get(row, col);
      if (!cell) continue;
      for (let y = 0; y < GLYPH_H; y++) {
        const bits = font[cell.ch * GLYPH_H + y];
        for (let x = 0; x < GLYPH_W; x++) {
          const color = VGA[(bits >> (7 - x)) & 1 ? cell.fg : cell.bg];
          for (let sy = 0; sy < scale; sy++) {
            const py = ((row - 1) * GLYPH_H + y) * scale + sy;
            for (let sx = 0; sx < scale; sx++) {
              const px = ((col - 1) * GLYPH_W + x) * scale + sx;
              raw.set(color, py * stride + 1 + px * 3);
            }
          }
        }
      }
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 Bit je Farbe
  header[9] = 2; // Farbtyp RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), // PNG-Kennung
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Ein PNG-Block: Länge, Typ, Daten, CRC-32 über Typ und Daten. */
function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Buffer): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
