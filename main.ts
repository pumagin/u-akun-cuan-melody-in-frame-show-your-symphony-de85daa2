// Melody in Frame: render the wallet's SYMPHONY Prelude melody as a
// framed score and write it to /output/entry.png.
//
// The program derives the eight notes from the wallet address at runtime
// (see src/melody.ts), checks the derivation against the pinned values,
// renders the 1024x1024 image (see src/render.ts) and enforces the
// competition's gate itself before writing anything: the Melody No. must
// be an integer in range, the PNG must be exactly 1024x1024, and the file
// must be at most 1 MiB. A bad image throws instead of being written.
//
// Invocation: `node main.ts`. The output directory is MAKEFUN_OUTPUT_DIR
// when the harness sets it, otherwise /output (the grader's directory).
// The program is deterministic: same input, same bytes, every run.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MELODY_NO, verifiedMelody, walletShort } from "./src/melody.ts";
import { renderMelody } from "./src/render.ts";

const PNG_WIDTH = 1024;
const PNG_HEIGHT = 1024;
const MAX_BYTES = 1024 * 1024;

function outputDir(): string {
  const fromEnv = process.env["MAKEFUN_OUTPUT_DIR"];
  if (fromEnv !== undefined && fromEnv !== "") {
    return fromEnv;
  }
  return "/output";
}

function checkMelodyNo(value: number): void {
  if (!Number.isInteger(value) || value < 1 || value > 1_000_000) {
    throw new Error(`melody no out of range: ${value}`);
  }
}

function readPngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  if (bytes.length < 24 || bytes.subarray(1, 4).toString("ascii") !== "PNG") {
    throw new Error(`${path} is not a PNG file`);
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  return { width, height };
}

function main(): void {
  checkMelodyNo(MELODY_NO);

  const { hashHex, notes } = verifiedMelody();

  // Render twice and require byte-identical output: the entry must be
  // deterministic, and a non-deterministic render is a bug worth failing
  // on here rather than shipping to the grader.
  const png = renderMelody(notes, MELODY_NO).toPng();
  const again = renderMelody(notes, MELODY_NO).toPng();
  if (!png.equals(again)) {
    throw new Error("render is not deterministic: two runs differ");
  }

  if (png.length > MAX_BYTES) {
    throw new Error(
      `entry.png is ${png.length} bytes, over the 1 MiB gate (${MAX_BYTES})`,
    );
  }

  const dir = outputDir();
  mkdirSync(dir, { recursive: true });
  const path = join(dir, "entry.png");
  writeFileSync(path, png);

  // Read the file back and confirm its own header says 1024x1024.
  const size = readPngSize(path);
  if (size.width !== PNG_WIDTH || size.height !== PNG_HEIGHT) {
    throw new Error(
      `entry.png is ${size.width}x${size.height}, expected ${PNG_WIDTH}x${PNG_HEIGHT}`,
    );
  }
  const onDisk = statSync(path).size;
  if (onDisk > MAX_BYTES) {
    throw new Error(`entry.png on disk is ${onDisk} bytes, over the 1 MiB gate`);
  }

  const digest = createHash("sha256").update(png).digest("hex");
  const names = notes.map((note) => note.name).join(" ");
  const beats = notes.map((note) => (note.beats === 1 ? "1" : "1/2")).join(" ");
  console.log(`wallet ${walletShort()} melody no. ${MELODY_NO}`);
  console.log(`keccak-256 ${hashHex}`);
  console.log(`notes ${names}`);
  console.log(`beats ${beats}`);
  console.log(`wrote ${path} (${PNG_WIDTH}x${PNG_HEIGHT}, ${onDisk} bytes, sha256 ${digest})`);
}

main();
