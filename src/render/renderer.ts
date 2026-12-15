import { COLS, ROWS } from "../config";
import type { Screen } from "../core/screen";
import { FONT_BASE64 } from "./font-data";

const GLYPH_W = 8;
const GLYPH_H = 16;

/** Die 16 VGA-Textmodus-Farben als ABGR-Pixelwerte für ein Uint32Array. */
const PALETTE: number[] = [
  "000", "00a", "0a0", "0aa", "a00", "a0a", "a50", "aaa",
  "555", "55f", "5f5", "5ff", "f55", "f5f", "ff5", "fff",
].map((hex) => {
  const [r, g, b] = [...hex].map((d) => parseInt(d, 16) * 17);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
});

/** Alles, was einen Bildschirm anzeigen kann (der Browser-Renderer, oder ein Dummy im Test). */
export interface ScreenView {
  render(screen: Screen): void;
}

/**
 * Zeichnet einen Screen auf ein Canvas, Zeichen für Zeichen mit dem
 * VGA-Bitmap-Font. So sieht das Spiel exakt wie unter DOS aus.
 */
export class Renderer implements ScreenView {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly pixels: Uint32Array;
  private readonly font: Uint8Array;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = COLS * GLYPH_W;
    canvas.height = ROWS * GLYPH_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas wird nicht unterstützt");
    this.ctx = ctx;
    this.image = ctx.createImageData(canvas.width, canvas.height);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.font = Uint8Array.from(atob(FONT_BASE64), (c) => c.charCodeAt(0));
  }

  /** Zeichnet den kompletten Bildschirm neu. */
  render(screen: Screen): void {
    const width = COLS * GLYPH_W;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const cell = screen.get(row + 1, col + 1);
        if (!cell) continue;
        for (let y = 0; y < GLYPH_H; y++) {
          const bits = this.font[cell.ch * GLYPH_H + y];
          for (let x = 0; x < GLYPH_W; x++) {
            const on = bits & (128 >> x);
            this.pixels[(row * GLYPH_H + y) * width + col * GLYPH_W + x] = PALETTE[on ? cell.fg : cell.bg];
          }
        }
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
  }
}
