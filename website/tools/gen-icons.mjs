#!/usr/bin/env node
/* gen-icons.mjs — regenerate the PNG icons (favicon-32, apple-touch-icon)
 * from the Todoke mark: two squares, one step — paper square, same square
 * in coral down-right, on the ink tile (see tools/gen-logo.mjs for the master).
 * Palette + geometry mirror the master scaled 1024 → 64.
 * Pure Node: SDF shapes → raw RGBA → PNG (zlib + CRC). No deps. */
import fs from "node:fs";
import zlib from "node:zlib";

const INK = [0x1c, 0x1c, 0x1e];
const PAPER = [0xf5, 0xf5, 0xf7];
const CORAL = [0xf7, 0x6f, 0x53];

/* ---- SDF helpers (design grid: 64) ---- */
const sdRoundRect = (px, py, cx, cy, hw, hh, r) => {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  const ax = Math.max(dx, 0), ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - r;
};
/* Master squares scaled 1024 → 64: centers (440,440)/(584,584), half 188, corner 64.
 * Front (coral) paints over back (paper). */
const inBack = (px, py) => sdRoundRect(px, py, 27.5, 27.5, 11.75, 11.75, 4) <= 0;
const inFront = (px, py) => sdRoundRect(px, py, 36.5, 36.5, 11.75, 11.75, 4) <= 0;

function render(size) {
  const s = size / 64;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(size * 4 + 1);
    row[0] = 0;
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / s, py = (y + 0.5) / s;
      let rgba = [0, 0, 0, 0];
      if (sdRoundRect(px, py, 32, 32, 32, 32, 13.75) <= 0) {
        rgba = [...INK, 255];
        if (inBack(px, py)) rgba = [...PAPER, 255];
        if (inFront(px, py)) rgba = [...CORAL, 255];
      }
      const o = 1 + x * 4;
      row[o] = rgba[0]; row[o + 1] = rgba[1]; row[o + 2] = rgba[2]; row[o + 3] = rgba[3];
    }
    rows.push(row);
  }
  return Buffer.concat(rows);
}

/* ---- PNG encoder ---- */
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
function png(size, file) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(render(size), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]));
  console.log(`wrote ${file} (${size}x${size})`);
}

png(32, "img/favicon-32.png");
png(180, "img/apple-touch-icon.png");
