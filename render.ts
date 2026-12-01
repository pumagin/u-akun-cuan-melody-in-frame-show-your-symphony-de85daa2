// The framed-score renderer: draws the 1024x1024 "Your Melody" image.
// Written from scratch for this entry. The layout reproduces the design
// of the verified baseline image: a navy field with a gold double frame,
// a gold "MELODY NO." badge, a cream staff panel carrying the eight
// notes with their names and beats, a strip listing the melody, and a
// footer naming the derivation. Everything is drawn with plain loops;
// no image, font or asset is loaded from anywhere.

import { drawText, drawTextCentred } from "./font.ts";
import type { MelodyNote } from "./melody.ts";
import { Canvas } from "./png.ts";
import type { Rgb } from "./png.ts";

const NAVY: Rgb = [26, 26, 64];
const NAVY_LIGHT: Rgb = [34, 34, 78];
const GOLD: Rgb = [201, 162, 39];
const GOLD_BRIGHT: Rgb = [232, 193, 90];
const GOLD_DIM: Rgb = [140, 116, 32];
const CREAM: Rgb = [253, 246, 227];
const INK: Rgb = [26, 26, 64];
const PANEL_GOLD: Rgb = [176, 141, 30];
const MUTED: Rgb = [138, 138, 176];
const WHITE: Rgb = [245, 242, 232];

const SIZE = 1024;

// Staff geometry. The five lines are 20 px apart; the bottom line is E4.
const STAFF_TOP = 420;
const STAFF_BOTTOM = 500;
const STAFF_LEFT = 205;
const STAFF_RIGHT = 930;
const STEP_PX = 10;
const MIDDLE_LINE_Y = 460;

// Note x positions across the staff panel.
const NOTE_X: readonly number[] = [255, 345, 435, 525, 615, 705, 795, 885];

const LETTER_STEPS: Readonly<Record<string, number>> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

// Staff-line y for a note name such as "G5": each diatonic step is 10 px,
// and E4 sits on the bottom line (y = 500).
function noteY(name: string): number {
  const letter = name[0];
  const octave = Number.parseInt(name.slice(1), 10);
  const step = octave * 7 + LETTER_STEPS[letter];
  const e4Step = 4 * 7 + LETTER_STEPS["E"];
  return STAFF_BOTTOM - (step - e4Step) * STEP_PX;
}

// Ledger lines a note needs when it sits on a line outside the staff.
function drawLedgerLines(canvas: Canvas, cx: number, y: number): void {
  if (y < STAFF_TOP && (STAFF_TOP - y) % 20 === 0) {
    for (let ly = STAFF_TOP - 20; ly >= y; ly -= 20) {
      canvas.drawLine(cx - 24, ly, cx + 24, ly, 2, INK);
    }
  }
  if (y > STAFF_BOTTOM && (y - STAFF_BOTTOM) % 20 === 0) {
    for (let ly = STAFF_BOTTOM + 20; ly <= y; ly += 20) {
      canvas.drawLine(cx - 24, ly, cx + 24, ly, 2, INK);
    }
  }
}

// The points of an eighth-note flag as a curved hook. (tx, ty) is the
// stem tip; direction is +1 when the stem points up (the flag hangs
// below the tip) and -1 when the stem points down (the flag rises above
// the tip). The hook sweeps out from the stem, curls, and comes back,
// which reads as a flag rather than a solid wedge.
function flagPoints(
  tx: number,
  ty: number,
  direction: 1 | -1,
  scale: number,
): Array<readonly [number, number]> {
  const d = direction;
  const s = scale;
  return [
    [tx, ty],
    [tx + 8 * s, ty + 2 * d * s],
    [tx + 16 * s, ty + 8 * d * s],
    [tx + 21 * s, ty + 16 * d * s],
    [tx + 22 * s, ty + 26 * d * s],
    [tx + 18 * s, ty + 34 * d * s],
    [tx + 10 * s, ty + 36 * d * s],
    [tx + 8 * s, ty + 26 * d * s],
    [tx + 6 * s, ty + 16 * d * s],
    [tx + 2 * s, ty + 10 * d * s],
  ];
}

// An eighth-note flag at the end of a stem. (tx, ty) is the stem tip;
// direction is +1 when the stem points up (flag hangs below the tip)
// and -1 when the stem points down (flag rises above the tip).
function drawFlag(canvas: Canvas, tx: number, ty: number, direction: 1 | -1): void {
  canvas.fillPolygon(flagPoints(tx, ty, direction, 1), INK);
}

// One note on the staff: a leaning filled head, a stem, and a flag when
// the note lasts half a beat. Notes below the middle line stem up;
// notes on or above it stem down.
function drawNote(canvas: Canvas, cx: number, y: number, beats: 1 | 0.5): void {
  drawLedgerLines(canvas, cx, y);
  canvas.fillEllipseShear(cx, y, 15, 10, 0.18, INK);
  if (y > MIDDLE_LINE_Y) {
    // Stem up from the right side of the head.
    canvas.fillRect(cx + 11, y - 70, 4, 70, INK);
    if (beats === 0.5) {
      drawFlag(canvas, cx + 15, y - 70, 1);
    }
  } else {
    // Stem down from the left side of the head.
    canvas.fillRect(cx - 15, y, 4, 70, INK);
    if (beats === 0.5) {
      drawFlag(canvas, cx - 11, y + 70, -1);
    }
  }
}

// A small note glyph for the legend and the footer decoration.
function drawMiniNote(
  canvas: Canvas,
  cx: number,
  cy: number,
  size: number,
  color: Rgb,
  flagged: boolean,
): void {
  canvas.fillEllipseShear(cx, cy, Math.round(7 * size), Math.round(5 * size), 0.2, color);
  const stemX = cx + Math.round(5 * size);
  const stemTop = cy - Math.round(17 * size);
  canvas.fillRect(stemX, stemTop, Math.max(2, Math.round(2.5 * size)), Math.round(17 * size), color);
  if (flagged) {
    canvas.fillPolygon(
      flagPoints(stemX + 2, stemTop, 1, size * 0.8),
      color,
    );
  }
}

// A stylised treble clef: a vertical stroke, an upper loop, a spiral
// around the G line, a lower bowl and a tail curl.
function drawTrebleClef(canvas: Canvas): void {
  const x = 132;
  canvas.drawLine(x, 388, x, 552, 5, INK);
  canvas.drawLine(x, 388, x + 12, 372, 4, INK);
  canvas.strokeEllipse(x, 436, 15, 24, 5, INK);
  canvas.strokeEllipse(x, 480, 14, 18, 4, INK);
  canvas.strokeEllipse(x - 4, 516, 26, 32, 5, INK);
  canvas.drawLine(x - 4, 546, x - 22, 562, 4, INK);
  canvas.drawLine(x - 22, 562, x - 26, 546, 4, INK);
}

export function renderMelody(notes: readonly MelodyNote[], melodyNo: number): Canvas {
  if (notes.length !== 8) {
    throw new Error(`expected 8 notes, got ${notes.length}`);
  }
  const canvas = new Canvas(SIZE, SIZE);
  canvas.fill(NAVY);

  // Double gold frame.
  canvas.strokeRoundRect(24, 24, SIZE - 48, SIZE - 48, 18, 3, GOLD);
  canvas.strokeRoundRect(34, 34, SIZE - 68, SIZE - 68, 12, 1, GOLD_DIM);

  // Header.
  drawTextCentred(canvas, "SYMPHONY • $OPUS", SIZE / 2, 64, 3, GOLD_BRIGHT);
  drawTextCentred(canvas, "RHAPSODY NO. 1 — SEASON 1", SIZE / 2, 102, 2, MUTED);
  canvas.drawLine(345, 132, 470, 132, 2, GOLD);
  canvas.drawLine(554, 132, 679, 132, 2, GOLD);
  canvas.fillEllipse(SIZE / 2, 132, 4, 4, GOLD);
  drawTextCentred(canvas, "YOUR MELODY", SIZE / 2, 152, 8, WHITE);

  // Gold badge with the Pass number.
  canvas.fillRoundRect(250, 232, 524, 70, 14, NAVY_LIGHT);
  canvas.strokeRoundRect(250, 232, 524, 70, 14, 3, GOLD);
  drawTextCentred(
    canvas,
    `MELODY NO. ${melodyNo}`,
    SIZE / 2,
    250,
    5,
    GOLD_BRIGHT,
  );

  // Cream staff panel.
  canvas.fillRoundRect(70, 330, 884, 360, 20, CREAM);
  canvas.strokeRoundRect(70, 330, 884, 360, 20, 2, GOLD);

  // Position numbers above the staff.
  for (let i = 0; i < 8; i += 1) {
    drawTextCentred(canvas, String(i + 1), NOTE_X[i], 352, 2, PANEL_GOLD);
  }

  // The five staff lines.
  for (let y = STAFF_TOP; y <= STAFF_BOTTOM; y += 20) {
    canvas.drawLine(STAFF_LEFT, y, STAFF_RIGHT, y, 2, INK);
  }

  drawTrebleClef(canvas);

  // The eight notes, their names and their beats.
  for (let i = 0; i < 8; i += 1) {
    const note = notes[i];
    const y = noteY(note.name);
    drawNote(canvas, NOTE_X[i], y, note.beats);
    drawTextCentred(canvas, note.name, NOTE_X[i], 556, 3, INK);
    drawTextCentred(
      canvas,
      note.beats === 1 ? "1" : "1/2",
      NOTE_X[i],
      592,
      2,
      PANEL_GOLD,
    );
  }

  // Legend for the beat marks.
  drawMiniNote(canvas, 272, 652, 1.2, INK, false);
  drawText(canvas, "= 1 BEAT", 292, 646, 2, INK);
  drawMiniNote(canvas, 505, 652, 1.2, INK, true);
  drawText(canvas, "= 1/2 BEAT", 525, 646, 2, INK);

  // Strip listing the melody in order.
  canvas.strokeRoundRect(70, 715, 884, 60, 14, 2, GOLD);
  const strip = notes.map((note, i) => `${i + 1} ${note.name}`).join(" • ");
  drawTextCentred(canvas, strip, SIZE / 2, 738, 2, WHITE);

  // Footer.
  drawTextCentred(
    canvas,
    "DERIVED FROM KECCAK-256 OF WALLET 0X6AA5...1330",
    SIZE / 2,
    812,
    2,
    MUTED,
  );
  drawTextCentred(
    canvas,
    "C MAJOR PENTATONIC • PRELUDE PASS • SYMPHONY-OPUS.PAGES.DEV",
    SIZE / 2,
    846,
    2,
    MUTED,
  );
  drawMiniNote(canvas, 468, 908, 1.6, GOLD_BRIGHT, true);
  drawMiniNote(canvas, 508, 898, 1.6, GOLD_BRIGHT, true);
  drawMiniNote(canvas, 548, 908, 1.6, GOLD_BRIGHT, true);

  return canvas;
}
