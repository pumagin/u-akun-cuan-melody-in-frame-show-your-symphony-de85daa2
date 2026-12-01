// A tiny RGB raster canvas plus a dependency-free PNG encoder.
// Written from scratch for this entry: the encoder uses Node's zlib for
// deflate and a hand-rolled CRC-32; the canvas draws with plain loops.

import { deflateSync } from "node:zlib";

export type Rgb = readonly [number, number, number];

// CRC-32 (IEEE 802.3, polynomial 0xEDB88320), built once on first use.
let crcTable: Uint32Array | null = null;

function crc32Table(): Uint32Array {
  if (crcTable !== null) {
    return crcTable;
  }
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  crcTable = table;
  return table;
}

function crc32(bytes: Uint8Array): number {
  const table = crc32Table();
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  out.set(data, 8);
  const crcInput = Buffer.concat([Buffer.from(type, "ascii"), Buffer.from(data)]);
  out.writeUInt32BE(crc32(crcInput), 8 + data.length);
  return out;
}

export class Canvas {
  readonly width: number;
  readonly height: number;
  private readonly data: Uint8Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 3);
  }

  setPixel(x: number, y: number, color: Rgb): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) {
      return;
    }
    const at = (iy * this.width + ix) * 3;
    this.data[at] = color[0];
    this.data[at + 1] = color[1];
    this.data[at + 2] = color[2];
  }

  fill(color: Rgb): void {
    for (let i = 0; i < this.width * this.height; i += 1) {
      this.data[i * 3] = color[0];
      this.data[i * 3 + 1] = color[1];
      this.data[i * 3 + 2] = color[2];
    }
  }

  fillRect(x: number, y: number, w: number, h: number, color: Rgb): void {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let yy = y0; yy < y1; yy += 1) {
      for (let xx = x0; xx < x1; xx += 1) {
        const at = (yy * this.width + xx) * 3;
        this.data[at] = color[0];
        this.data[at + 1] = color[1];
        this.data[at + 2] = color[2];
      }
    }
  }

  // A line of the given thickness, drawn as a row of square brush stamps.
  drawLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    thickness: number,
    color: Rgb,
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
    const half = Math.floor(thickness / 2);
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const cx = Math.round(x0 + dx * t);
      const cy = Math.round(y0 + dy * t);
      this.fillRect(cx - half, cy - half, thickness, thickness, color);
    }
  }

  fillEllipse(cx: number, cy: number, rx: number, ry: number, color: Rgb): void {
    this.fillEllipseShear(cx, cy, rx, ry, 0, color);
  }

  // A filled ellipse whose rows slide sideways as y grows, which is how a
  // notehead leans. A shear of 0 draws a plain ellipse.
  fillEllipseShear(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    shear: number,
    color: Rgb,
  ): void {
    for (let yy = -ry; yy <= ry; yy += 1) {
      const t = yy / ry;
      const halfW = rx * Math.sqrt(Math.max(0, 1 - t * t));
      const rowCx = cx + yy * shear;
      this.fillRect(
        Math.round(rowCx - halfW),
        Math.round(cy + yy),
        Math.round(halfW * 2),
        1,
        color,
      );
    }
  }

  // An ellipse outline of the given thickness, sampled along its rim.
  strokeEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    thickness: number,
    color: Rgb,
  ): void {
    const steps = Math.max(48, Math.round(2 * Math.PI * Math.max(rx, ry)));
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * 2 * Math.PI;
      this.fillRect(
        Math.round(cx + rx * Math.cos(a)) - Math.floor(thickness / 2),
        Math.round(cy + ry * Math.sin(a)) - Math.floor(thickness / 2),
        thickness,
        thickness,
        color,
      );
    }
  }

  // A filled polygon (scanline fill); the point list is closed implicitly.
  fillPolygon(points: ReadonlyArray<readonly [number, number]>, color: Rgb): void {
    if (points.length < 3) {
      return;
    }
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of points) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    for (let y = Math.ceil(minY); y <= Math.floor(maxY); y += 1) {
      const crossings: number[] = [];
      for (let i = 0; i < points.length; i += 1) {
        const [x0, y0] = points[i];
        const [x1, y1] = points[(i + 1) % points.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          const t = (y - y0) / (y1 - y0);
          crossings.push(x0 + t * (x1 - x0));
        }
      }
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        this.fillRect(Math.round(crossings[i]), y, Math.round(crossings[i + 1] - crossings[i]), 1, color);
      }
    }
  }

  private inRoundRect(x: number, y: number, rx: number, ry: number, w: number, h: number, r: number): boolean {
    const cx = Math.min(Math.max(x, rx + r), rx + w - r);
    const cy = Math.min(Math.max(y, ry + r), ry + h - r);
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  }

  fillRoundRect(x: number, y: number, w: number, h: number, r: number, color: Rgb): void {
    for (let yy = Math.round(y); yy < Math.round(y + h); yy += 1) {
      for (let xx = Math.round(x); xx < Math.round(x + w); xx += 1) {
        if (this.inRoundRect(xx + 0.5, yy + 0.5, x, y, w, h, r)) {
          this.setPixel(xx, yy, color);
        }
      }
    }
  }

  // A rounded-rectangle outline: four straight sides plus quarter arcs.
  strokeRoundRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    thickness: number,
    color: Rgb,
  ): void {
    this.fillRect(x + r, y, w - 2 * r, thickness, color);
    this.fillRect(x + r, y + h - thickness, w - 2 * r, thickness, color);
    this.fillRect(x, y + r, thickness, h - 2 * r, color);
    this.fillRect(x + w - thickness, y + r, thickness, h - 2 * r, color);
    const corners: Array<readonly [number, number, number, number]> = [
      [x + r, y + r, Math.PI, Math.PI * 1.5],
      [x + w - r, y + r, Math.PI * 1.5, Math.PI * 2],
      [x + w - r, y + h - r, 0, Math.PI * 0.5],
      [x + r, y + h - r, Math.PI * 0.5, Math.PI],
    ];
    for (const [cx, cy, a0, a1] of corners) {
      const steps = Math.max(12, Math.round(r));
      for (let i = 0; i <= steps; i += 1) {
        const a = a0 + ((a1 - a0) * i) / steps;
        this.fillRect(
          Math.round(cx + r * Math.cos(a)) - Math.floor(thickness / 2),
          Math.round(cy + r * Math.sin(a)) - Math.floor(thickness / 2),
          thickness,
          thickness,
          color,
        );
      }
    }
  }

  // Encode the raster as a PNG (8-bit RGB, filter 0 on every scanline).
  toPng(): Buffer {
    const raw = Buffer.alloc(this.height * (1 + this.width * 3));
    for (let y = 0; y < this.height; y += 1) {
      raw[y * (1 + this.width * 3)] = 0;
      raw.set(
        this.data.subarray(y * this.width * 3, (y + 1) * this.width * 3),
        y * (1 + this.width * 3) + 1,
      );
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // colour type: truecolour RGB
    ihdr[10] = 0; // compression
    ihdr[11] = 0; // filter
    ihdr[12] = 0; // interlace
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const compressed = deflateSync(raw, { level: 9 });
    return Buffer.concat([
      signature,
      chunk("IHDR", ihdr),
      chunk("IDAT", compressed),
      chunk("IEND", Buffer.alloc(0)),
    ]);
  }
}
