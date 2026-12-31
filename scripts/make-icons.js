// Draws the Relearn icon (a circular arrow on a rounded square) and writes
// the PNG and ICO files the app and installer need. No dependencies.
// Run with: npm run icons
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const BG = [47, 111, 94];
const FG = [255, 255, 255];
const SAMPLES = 4; // per axis, for anti-aliasing

// Shape tests in unit coordinates, y pointing up, centre (0.5, 0.5).
function inRoundedSquare(x, y) {
  const m = 0.04, r = 0.22;
  const cx = Math.min(Math.max(x, m + r), 1 - m - r);
  const cy = Math.min(Math.max(y, m + r), 1 - m - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

const RING = 0.25, HALF_WIDTH = 0.055, GAP = 45; // degrees each side of 0°
const toRad = (d) => (d * Math.PI) / 180;

function inArc(x, y) {
  const dx = x - 0.5, dy = y - 0.5;
  const r = Math.hypot(dx, dy);
  if (Math.abs(r - RING) > HALF_WIDTH) return false;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI; // -180..180
  return angle > GAP || angle < -GAP + 10;
}

// Arrowhead at the arc's end at +GAP degrees, pointing clockwise (down).
const end = toRad(GAP);
const along = [Math.sin(end), -Math.cos(end)]; // clockwise tangent
const out = [Math.cos(end), Math.sin(end)];
const base = [0.5 + RING * out[0], 0.5 + RING * out[1]];
const HEAD = 0.13, LENGTH = 0.15;
const tri = [
  [base[0] + out[0] * HEAD, base[1] + out[1] * HEAD],
  [base[0] - out[0] * HEAD, base[1] - out[1] * HEAD],
  [base[0] + along[0] * LENGTH, base[1] + along[1] * LENGTH],
];

function inTriangle(x, y) {
  const s = (a, b) => (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (y - b[1]);
  const d1 = s(tri[0], tri[1]), d2 = s(tri[1], tri[2]), d3 = s(tri[2], tri[0]);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

function draw(size) {
  const px = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let bg = 0, fg = 0;
      for (let sj = 0; sj < SAMPLES; sj++) {
        for (let si = 0; si < SAMPLES; si++) {
          const x = (i + (si + 0.5) / SAMPLES) / size;
          const y = 1 - (j + (sj + 0.5) / SAMPLES) / size;
          if (!inRoundedSquare(x, y)) continue;
          if (inArc(x, y) || inTriangle(x, y)) fg++;
          else bg++;
        }
      }
      const total = SAMPLES * SAMPLES;
      const alpha = (bg + fg) / total;
      const o = (j * size + i) * 4;
      if (alpha > 0) {
        const f = fg / (bg + fg);
        for (let c = 0; c < 3; c++) px[o + c] = Math.round(BG[c] * (1 - f) + FG[c] * f);
      }
      px[o + 3] = Math.round(alpha * 255);
    }
  }
  return px;
}

function png(size) {
  const px = draw(size);
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let j = 0; j < size; j++) px.copy(rows, j * (size * 4 + 1) + 1, j * size * 4, (j + 1) * size * 4);
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function ico(sizes) {
  const images = sizes.map(png);
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((size, k) => {
    const e = 6 + 16 * k;
    header[e] = size >= 256 ? 0 : size;
    header[e + 1] = size >= 256 ? 0 : size;
    header.writeUInt16LE(1, e + 4); // planes
    header.writeUInt16LE(32, e + 6); // bits per pixel
    header.writeUInt32LE(images[k].length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += images[k].length;
  });
  return Buffer.concat([header, ...images]);
}

mkdirSync('src/assets', { recursive: true });
mkdirSync('build', { recursive: true });
writeFileSync('src/assets/icon.png', png(256));
writeFileSync('src/assets/tray.png', png(16));
writeFileSync('src/assets/tray@2x.png', png(32));
writeFileSync('build/icon.png', png(512));
writeFileSync('build/icon.ico', ico([16, 24, 32, 48, 64, 128, 256]));
console.log('Icons written to src/assets and build.');
