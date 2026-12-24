import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "icons");
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const inRoundRect = (x, y, rx, ry, rw, rh, r) => {
  const dx = x - clamp(x, rx + r, rx + rw - r);
  const dy = y - clamp(y, ry + r, ry + rh - r);
  return dx * dx + dy * dy <= r * r;
};

function renderIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const [tR, tG, tB] = hex("#161b26");
  const [bR, bG, bB] = hex("#0b0f17");
  const gridStep = Math.max(8, Math.round(size / 8));

  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const r = Math.round(tR + (bR - tR) * t);
    const g = Math.round(tG + (bG - tG) * t);
    const b = Math.round(tB + (bB - tB) * t);
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const gMix = (x % gridStep === 0 || y % gridStep === 0) ? 10 : 0;
      rgba[i] = Math.min(255, r + gMix);
      rgba[i + 1] = Math.min(255, g + gMix + (gMix ? 2 : 0));
      rgba[i + 2] = Math.min(255, b + gMix + (gMix ? 5 : 0));
      rgba[i + 3] = 255;
    }
  }

  const boardSize = size * (maskable ? 0.56 : 0.72);
  const cell = boardSize / 4;
  const gap = Math.max(1, cell * 0.08);
  const ox = (size - boardSize) / 2;
  const oy = (size - boardSize) / 2;

  const blocks = [
    [1, 0, "#a855f7"], [0, 1, "#a855f7"], [1, 1, "#a855f7"], [2, 1, "#a855f7"],
    [0, 2, "#4ade80"], [1, 2, "#4ade80"],
    [0, 3, "#00e5ff"], [1, 3, "#00e5ff"], [2, 3, "#00e5ff"],
    [3, 1, "#fb923c"], [3, 2, "#fb923c"], [3, 3, "#fb923c"]
  ];

  for (const [col, row, color] of blocks) {
    const [cr, cg, cb] = hex(color);
    const bx = ox + col * cell + gap / 2;
    const by = oy + row * cell + gap / 2;
    const bw = cell - gap;
    const bh = cell - gap;
    const rad = Math.max(2, bw * 0.16);
    const bev = Math.max(2, bw * 0.14);
    for (let y = Math.floor(by); y <= Math.ceil(by + bh); y++) {
      for (let x = Math.floor(bx); x <= Math.ceil(bx + bw); x++) {
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        if (!inRoundRect(x, y, bx, by, bw, bh, rad)) continue;
        const lx = x - bx, ly = y - by;
        let r = cr, g = cg, b = cb;
        if (ly < bev || lx < bev) {
          r = Math.round(r * 0.65 + 89);
          g = Math.round(g * 0.65 + 89);
          b = Math.round(b * 0.65 + 89);
        } else if (ly > bh - bev || lx > bw - bev) {
          r = Math.round(r * 0.62);
          g = Math.round(g * 0.62);
          b = Math.round(b * 0.62);
        }
        const i = (y * size + x) * 4;
        rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255;
      }
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(OUT_DIR, { recursive: true });
for (const [file, size, maskable] of [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, false]
]) {
  const png = renderIcon(size, maskable);
  writeFileSync(join(OUT_DIR, file), png);
  console.log(`Generated ${file} (${size}x${size}, ${png.length} bytes)`);
}
