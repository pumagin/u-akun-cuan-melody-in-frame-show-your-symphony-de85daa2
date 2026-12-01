// A small 5x7 bitmap font, drawn from scratch for this entry.
// Every glyph is seven rows of five pixels; "#" is ink, "." is empty.
// The font covers A-Z, 0-9 and the punctuation the entry's text needs.
// Text is rendered by scaling the bitmap, which gives the chunky,
// legible look of the framed score. No external font is loaded.

export type Rgb = readonly [number, number, number];

// The canvas interface the font draws onto: any raster that can set a pixel.
export interface WritableCanvas {
  readonly width: number;
  readonly height: number;
  setPixel(x: number, y: number, color: Rgb): void;
  fillRect(x: number, y: number, w: number, h: number, color: Rgb): void;
}

const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

const GLYPH_WIDTH = 5;
const GLYPH_HEIGHT = 7;

// Width of one glyph cell at the given scale, including its spacing.
export function glyphAdvance(scale: number): number {
  return (GLYPH_WIDTH + 1) * scale;
}

// Pixel width of a whole string at the given scale.
export function textWidth(text: string, scale: number): number {
  if (text.length === 0) {
    return 0;
  }
  let width = 0;
  for (const ch of text) {
    width += ch === "—" ? 4 * scale : glyphAdvance(scale);
  }
  return width - scale;
}

export function textHeight(scale: number): number {
  return GLYPH_HEIGHT * scale;
}

// Draw one glyph cell. An em dash is drawn as a solid bar; a bullet is a
// solid block; every other character comes from the bitmap table.
function drawGlyph(
  canvas: WritableCanvas,
  ch: string,
  x: number,
  y: number,
  scale: number,
  color: Rgb,
): void {
  if (ch === "—") {
    const barH = Math.max(1, Math.round(scale * 0.8));
    canvas.fillRect(x, y + Math.floor((textHeight(scale) - barH) / 2), 4 * scale, barH, color);
    return;
  }
  if (ch === "•") {
    const side = Math.max(1, Math.round(scale * 1.2));
    canvas.fillRect(
      x + Math.floor((glyphAdvance(scale) - side) / 2),
      y + Math.floor((textHeight(scale) - side) / 2),
      side,
      side,
      color,
    );
    return;
  }
  const glyph = GLYPHS[ch];
  if (glyph === undefined) {
    return;
  }
  for (let row = 0; row < GLYPH_HEIGHT; row += 1) {
    const bits = glyph[row];
    for (let col = 0; col < GLYPH_WIDTH; col += 1) {
      if (bits[col] === "1") {
        canvas.fillRect(x + col * scale, y + row * scale, scale, scale, color);
      }
    }
  }
}

// Draw text starting at (x, y); returns the x position just past the text.
export function drawText(
  canvas: WritableCanvas,
  text: string,
  x: number,
  y: number,
  scale: number,
  color: Rgb,
): number {
  let cursor = x;
  for (const ch of text) {
    drawGlyph(canvas, ch, cursor, y, scale, color);
    cursor += ch === "—" ? 4 * scale : glyphAdvance(scale);
  }
  return cursor;
}

// Draw text centred on cx (the string's centre sits at cx).
export function drawTextCentred(
  canvas: WritableCanvas,
  text: string,
  cx: number,
  y: number,
  scale: number,
  color: Rgb,
): void {
  const width = textWidth(text, scale);
  drawText(canvas, text, Math.round(cx - width / 2), y, scale, color);
}
