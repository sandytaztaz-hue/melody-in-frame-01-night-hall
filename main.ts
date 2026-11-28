// melody-in-frame-01-night-hall — "ENCORE IN THE DARK HALL"
// A live concert moment: Melody No. 512 played on a grand piano in a dark hall.
// Node 22, standard library only. Writes entry.png (1024x1024) to
// MAKEFUN_OUTPUT_DIR when set, otherwise /output. Fully deterministic.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const GOLD = [255, 205, 110];
const GOLD_DEEP = [214, 158, 62];
const GOLD_DIM = [120, 82, 24];
const CREAM = [245, 235, 210];
const PAPER = [207, 196, 168];
const INK = [3, 4, 10];

// ---------------------------------------------------------------- buffer
const buf = new Uint8Array(W * H * 3);

function put(x, y, r, g, b) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = r; buf[i + 1] = g; buf[i + 2] = b;
}

function blend(x, y, r, g, b, a) {
  // a: 0..1 — blend colour over the pixel already there
  if (a <= 0) return;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  if (a >= 1) { put(x, y, r, g, b); return; }
  const i = (y * W + x) * 3;
  buf[i] = Math.round(buf[i] * (1 - a) + r * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + g * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + b * a);
}

function fillRect(x0, y0, x1, y1, c, a) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) blend(x, y, c[0], c[1], c[2], a);
}

function fillCircle(cx, cy, r, c, a) {
  const r2 = r * r;
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) blend(x, y, c[0], c[1], c[2], a);
    }
}

function glowCircle(cx, cy, r, c, peak) {
  // soft radial glow: brightest at centre, fading to nothing at r
  for (let d = r; d >= 1; d--) {
    const t = 1 - d / r;
    fillCircle(cx, cy, d, c, peak * t * t);
  }
}

function ring(cx, cy, r, thick, c, a) {
  for (let k = 0; k < thick; k++) {
    const rr = r - k;
    const steps = Math.max(64, rr * 6);
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2;
      blend(Math.round(cx + Math.cos(ang) * rr), Math.round(cy + Math.sin(ang) * rr), c[0], c[1], c[2], a);
    }
  }
}

function thickLine(x0, y0, x1, y1, w, c, a) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const steps = Math.ceil(len);
  const r = w / 2;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    fillCircle(Math.round(x0 + dx * t), Math.round(y0 + dy * t), r, c, a);
  }
}

function fillTriangle(ax, ay, bx, by, cx, cy, c, a) {
  const minY = Math.max(0, Math.min(ay, by, cy));
  const maxY = Math.min(H - 1, Math.max(ay, by, cy));
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    const edges = [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]];
    for (const [x0, y0, x1, y1] of edges) {
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
    }
    if (xs.length < 2) continue;
    const x0 = Math.max(0, Math.floor(Math.min(...xs)));
    const x1 = Math.min(W - 1, Math.ceil(Math.max(...xs)));
    for (let x = x0; x <= x1; x++) blend(x, y, c[0], c[1], c[2], a);
  }
}

function fillQuad(p, c, a) {
  // p: [[x,y],[x,y],[x,y],[x,y]] — convex quad, split into two triangles
  fillTriangle(p[0][0], p[0][1], p[1][0], p[1][1], p[2][0], p[2][1], c, a);
  fillTriangle(p[0][0], p[0][1], p[2][0], p[2][1], p[3][0], p[3][1], c, a);
}

function fillPoly(pts, c, a) {
  // scanline fill for any simple polygon (any number of points)
  let minY = H - 1, maxY = 0;
  for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  minY = Math.max(0, minY); maxY = Math.min(H - 1, maxY);
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
    }
    if (xs.length < 2) continue;
    const x0 = Math.max(0, Math.floor(Math.min(...xs)));
    const x1 = Math.min(W - 1, Math.ceil(Math.max(...xs)));
    for (let x = x0; x <= x1; x++) blend(x, y, c[0], c[1], c[2], a);
  }
}

// ---------------------------------------------------------------- background
// midnight-blue-black hall, vertical gradient
const STOPS = [
  [0, 4, 6, 13],
  [300, 10, 16, 32],
  [660, 13, 21, 38],
  [1024, 5, 7, 14],
];
for (let y = 0; y < H; y++) {
  let s0 = STOPS[0], s1 = STOPS[STOPS.length - 1];
  for (let k = 0; k < STOPS.length - 1; k++) {
    if (y >= STOPS[k][0] && y <= STOPS[k + 1][0]) { s0 = STOPS[k]; s1 = STOPS[k + 1]; break; }
  }
  const t = s1[0] === s0[0] ? 0 : (y - s0[0]) / (s1[0] - s0[0]);
  const r = Math.round(s0[1] + (s1[1] - s0[1]) * t);
  const g = Math.round(s0[2] + (s1[2] - s0[2]) * t);
  const b = Math.round(s0[3] + (s1[3] - s0[3]) * t);
  for (let x = 0; x < W; x++) put(x, y, r, g, b);
}

// faint ceiling arches (top band only, darker blue arcs)
for (const [cy, r] of [[-260, 470], [-260, 540]]) {
  ring(512, cy, r, 7, [16, 26, 46], 0.45);
}
// side arch hints
ring(60, -40, 260, 6, [13, 21, 38], 0.4);
ring(964, -40, 260, 6, [13, 21, 38], 0.4);

// ---------------------------------------------------------------- light
// warm glow behind the marquee number
glowCircle(512, 155, 235, GOLD, 0.30);

// spotlight beams from the top corners, ending above the staff
fillTriangle(40, 0, 250, 0, 470, 330, GOLD, 0.10);
fillTriangle(120, 0, 190, 0, 470, 330, GOLD, 0.08);
fillTriangle(774, 0, 984, 0, 554, 330, GOLD, 0.10);
fillTriangle(834, 0, 904, 0, 554, 330, GOLD, 0.08);

// soft pool of warm light over the piano (stage left, clear of the staff)
glowCircle(155, 610, 200, GOLD, 0.13);

// ---------------------------------------------------------------- letterforms
// 5x7 pixel letterforms, drawn as clean filled blocks — no font files.
const FONT = {
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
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
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function textWidth(str, scale, gap) {
  if (str.length === 0) return 0;
  return str.length * 5 * scale + (str.length - 1) * gap;
}

function drawText(str, x, y, scale, c, a, gap) {
  // x,y: top-left of the text block
  const g = gap === undefined ? scale : gap;
  let cx = x;
  for (const ch of str) {
    const glyph = FONT[ch];
    if (!glyph) { cx += 5 * scale + g; continue; }
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") {
          fillRect(cx + col * scale, y + row * scale, cx + col * scale + scale - 1, y + row * scale + scale - 1, c, a);
        }
      }
    }
    cx += 5 * scale + g;
  }
}

function drawTextCentered(str, cx, y, scale, c, a, gap) {
  const g = gap === undefined ? scale : gap;
  const w = textWidth(str, scale, g);
  drawText(str, Math.round(cx - w / 2), y, scale, c, a, g);
}

// ---------------------------------------------------------------- marquee (top band)
// "MELODY NO." above the number
drawTextCentered("MELODY NO.", 512, 34, 3, CREAM, 1);
// the giant glowing 512 — the single largest element on the page
for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, 3]]) {
  drawTextCentered("512", 512 + dx, 66 + dy, 26, GOLD_DIM, 0.55, 26);
}
drawTextCentered("512", 512, 66, 26, GOLD, 1, 26);
// pass line below the number
drawTextCentered("PRELUDE PASS #512 - AGENT 9DASAND72", 512, 266, 3, CREAM, 1);

// ---------------------------------------------------------------- grand piano (stage left, silhouette)
// body — full 7-point silhouette via the polygon fill
fillPoly([[64, 652], [252, 652], [252, 596], [216, 566], [150, 556], [96, 566], [64, 592]], INK, 1);
// gold rim light along the top edge of the body
thickLine(96, 566, 150, 556, 3, GOLD_DEEP, 0.9);
thickLine(150, 556, 216, 566, 3, GOLD_DEEP, 0.9);
// open lid, catching the light — a solid raised panel with a gold rim
fillPoly([[148, 558], [200, 472], [216, 480], [164, 562]], [9, 8, 5], 1);
thickLine(200, 472, 216, 480, 3, GOLD_DEEP, 0.9);
thickLine(148, 558, 200, 472, 3, GOLD_DEEP, 0.9);
thickLine(178, 512, 196, 556, 3, GOLD_DEEP, 0.7); // lid prop
// legs
fillRect(78, 652, 88, 700, INK, 1);
fillRect(232, 652, 242, 700, INK, 1);
// keys catching the spotlight
for (let k = 0; k < 10; k++) {
  fillRect(78 + k * 16, 612, 78 + k * 16 + 13, 636, CREAM, 0.92);
}
for (const bx of [92, 108, 140, 156, 172, 204, 220]) {
  fillRect(bx, 612, bx + 8, 626, INK, 1);
}

// ---------------------------------------------------------------- the staff (light ribbon)
// five straight, parallel, horizontal glowing lines, x 230..920
const STAFF_X0 = 230, STAFF_X1 = 920;
const STAFF_Y = [400, 425, 450, 475, 500]; // bottom to top: E4 G4 B4 D5 F5
// melody data: note, y, beat label, quarter?
const NOTES = [
  { name: "A5", y: 350, beat: "0.5 BEAT", quarter: false }, // ledger line above
  { name: "C5", y: 438, beat: "0.5 BEAT", quarter: false }, // third space
  { name: "E5", y: 413, beat: "1 BEAT", quarter: true },    // top space, quarter
  { name: "E4", y: 500, beat: "0.5 BEAT", quarter: false }, // bottom line
  { name: "E4", y: 500, beat: "0.5 BEAT", quarter: false },
  { name: "G4", y: 475, beat: "0.5 BEAT", quarter: false }, // second line
  { name: "G4", y: 475, beat: "0.5 BEAT", quarter: false },
  { name: "D4", y: 513, beat: "0.5 BEAT", quarter: false }, // just below bottom line
];
const NOTE_X = NOTES.map((_, i) => 258 + i * 92);

// light trails rising from each note + soft halos — drawn BEFORE the lines
// so the staff stays crisp on top of them
for (let i = 0; i < NOTES.length; i++) {
  const nx = NOTE_X[i], ny = NOTES[i].y;
  glowCircle(nx, ny, 34, GOLD, 0.22);
  for (let s = 0; s < 30; s++) {
    const a = 0.30 * (1 - s / 30);
    fillRect(nx - 2, ny - 10 - s, nx + 2, ny - 10 - s, GOLD, a);
  }
}
// the ribbon itself
for (const y of STAFF_Y) {
  fillRect(STAFF_X0, y - 3, STAFF_X1, y + 3, GOLD, 0.25);
  fillRect(STAFF_X0, y - 1, STAFF_X1, y + 1, GOLD, 1);
}
// A5 ledger dash through the first orb
fillRect(NOTE_X[0] - 24, 348, NOTE_X[0] + 24, 352, GOLD, 0.9);
fillRect(NOTE_X[0] - 24, 349, NOTE_X[0] + 24, 351, GOLD, 1);

// glowing orbs on the ribbon
for (let i = 0; i < NOTES.length; i++) {
  const nx = NOTE_X[i], ny = NOTES[i].y;
  if (NOTES[i].quarter) {
    ring(nx, ny, 25, 4, GOLD, 0.95);       // glowing ring: the quarter note
    fillCircle(nx, ny, 18, GOLD, 1);
    fillCircle(nx, ny, 9, [255, 236, 180], 1);
  } else {
    fillCircle(nx, ny, 13, GOLD, 1);
    fillCircle(nx, ny, 6, [255, 236, 180], 1);
  }
}

// labels: note name big, beat beneath — each directly under its own note
for (let i = 0; i < NOTES.length; i++) {
  const nx = NOTE_X[i];
  drawTextCentered(NOTES[i].name, nx, 545, 5, CREAM, 1);
  drawTextCentered(NOTES[i].beat, nx, 596, 2, CREAM, 1, 0);
}

// ---------------------------------------------------------------- music stand (stage right, low and quiet)
thickLine(978, 660, 978, 606, 4, [12, 10, 6], 1);
fillQuad([[952, 552], [1002, 540], [1010, 598], [960, 610]], PAPER, 0.95);
thickLine(952, 552, 1002, 540, 2, GOLD_DEEP, 0.6);
thickLine(960, 610, 1010, 598, 2, GOLD_DEEP, 0.6);
thickLine(978, 660, 958, 690, 3, [12, 10, 6], 1);
thickLine(978, 660, 998, 690, 3, [12, 10, 6], 1);

// ---------------------------------------------------------------- stage floor edge
fillRect(0, 700, 1023, 702, GOLD_DEEP, 0.5);
for (let y = 703; y < 712; y++) fillRect(0, y, 1023, y, [14, 20, 34], 0.5);

// ---------------------------------------------------------------- audience (bottom band)
// rows of dark heads and shoulders at varied heights; one leaning forward,
// a couple of raised hands, one faint phone screen
const BACK = [
  [90, 748, 21], [180, 738, 20], [268, 752, 22], [360, 740, 20], [452, 750, 21],
  [544, 738, 20], [636, 752, 22], [728, 742, 20], [820, 750, 21], [912, 740, 20], [985, 752, 20],
];
const FRONT = [
  [60, 852, 28], [170, 872, 30], [300, 858, 27], [420, 878, 30],
  [540, 856, 28], [660, 874, 30], [780, 858, 27], [900, 876, 30], [985, 856, 27],
];
function person(cx, cy, r, lean) {
  const off = lean || 0;
  // shoulders
  fillCircle(cx + off, cy + r + 34, r + 16, INK, 1);
  fillRect(cx - r - 16 + off, cy + r + 10, cx + r + 16 + off, cy + r + 52, INK, 1);
  // head with a faint gold rim on the stage side
  fillCircle(cx + off, cy, r, INK, 1);
  ring(cx + off, cy, r, 2, GOLD_DEEP, 0.35);
}
for (const [x, y, r] of BACK) person(x, y, r, 0);
person(300, 858, 27, 14); // leaning forward, mid-moment
for (const [x, y, r] of FRONT) {
  if (x === 300) continue; // already drawn leaning
  person(x, y, r, 0);
}
// raised hands — mid-dark arms edged in gold so they read against the dark hall
thickLine(360, 800, 352, 716, 15, GOLD_DEEP, 0.55);
thickLine(360, 800, 352, 716, 11, [26, 30, 44], 1);
fillCircle(352, 712, 9, [26, 30, 44], 1);
ring(352, 712, 9, 2, GOLD_DEEP, 0.6);
thickLine(700, 806, 712, 724, 15, GOLD_DEEP, 0.55);
thickLine(700, 806, 712, 724, 11, [26, 30, 44], 1);
fillCircle(712, 720, 9, [26, 30, 44], 1);
ring(712, 720, 9, 2, GOLD_DEEP, 0.6);
// one phone screen glowing faintly
glowCircle(845, 800, 26, [170, 200, 255], 0.25);
fillRect(836, 786, 854, 814, [190, 215, 245], 0.85);
fillRect(838, 788, 852, 812, [120, 160, 210], 0.9);

// ---------------------------------------------------------------- footer
drawTextCentered("SYMPHONY PRELUDE - BNB CHAIN", 512, 978, 3, CREAM, 1);

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0; // filter: none
  Buffer.from(buf.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;  // bit depth
ihdr[9] = 2;  // colour type RGB
ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

// ---------------------------------------------------------------- write out
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) {
  const p = path.join(outDir, f);
  fs.rmSync(p, { recursive: true, force: true });
}
fs.writeFileSync(path.join(outDir, "entry.png"), png);
console.log("wrote " + path.join(outDir, "entry.png") + " (" + png.length + " bytes)");
