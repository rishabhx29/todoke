#!/usr/bin/env node
/* gen-logo.mjs — the Todoke mark at 1024.
 *
 * Two squares, one step. A paper square, and the same square again in
 * coral, down and to the right. The file left one place and landed in
 * the next. Ink squircle behind both.
 *
 *   node tools/gen-logo.mjs
 * writes app-icon.png (the master `tauri icon` consumes).
 */
import fs from "node:fs";
import zlib from "node:zlib";

const CORAL = [0xf7, 0x6f, 0x53];
const PAPER = [0xf5, 0xf5, 0xf7];
const INK = [0x1c, 0x1c, 0x1e];

const sdRoundRect = (px, py, cx, cy, hw, hh, r) => {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  const ax = Math.max(dx, 0), ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - r;
};

function render(size, paint) {
  const s = size / 1024;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(size * 4 + 1);
    row[0] = 0;
    for (let x = 0; x < size; x++) {
      const hit = paint((x + 0.5) / s, (y + 0.5) / s) ?? [0, 0, 0, 0];
      const o = 1 + x * 4;
      row[o] = hit[0]; row[o + 1] = hit[1]; row[o + 2] = hit[2]; row[o + 3] = hit[3];
    }
    rows.push(row);
  }
  return Buffer.concat(rows);
}

const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function png(size, pixels, file) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(pixels, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]));
  console.log(`wrote ${file} (${size}x${size})`);
}

/* Centers (440, 440) and (584, 584), half-size 188, corner 64. Front paints last. */
function mark(x, y) {
  if (sdRoundRect(x, y, 512, 512, 512, 512, 220) > 0) return null;
  const front = sdRoundRect(x, y, 584, 584, 188, 188, 64) <= 0;
  const back = sdRoundRect(x, y, 440, 440, 188, 188, 64) <= 0;
  if (front) return [...CORAL, 255];
  if (back) return [...PAPER, 255];
  return [...INK, 255];
}

png(1024, render(1024, mark), "app-icon.png");
