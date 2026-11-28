// Encore in the Dark Hall — Melody in Frame R2 fix
// 1024x1024 PNG, Node 22 stdlib only (fs, path, zlib). No network, no fonts, no files read.
// Layout: top marquee 512 / staff ribbon with 8 glowing notes / enlarged grand piano
// on a clear stage floor / audience with real raised hands / footer. ZERO text on artwork.
import * as fs from "fs";
import * as path from "path";
import * as zlib from "zlib";

const W = 1024;
const H = 1024;
const buf = new Uint8Array(W * H * 3);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
function idx(x: number, y: number): number {
  return (y * W + x) * 3;
}
// Blend an RGB colour over the framebuffer at (x,y) with alpha 0..1.
function px(x: number, y: number, r: number, g: number, b: number, a: number): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || xi >= W || yi < 0 || yi >= H || a <= 0) return;
  const i = idx(xi, yi);
  if (a >= 1) { buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; return; }
  buf[i] = Math.round(buf[i] * (1 - a) + r * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + g * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + b * a);
}
function fillRect(x: number, y: number, w: number, h: number, r: number, g: number, b: number, a: number): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) px(xx, yy, r, g, b, a);
}
function fillDisc(cx: number, cy: number, rad: number, r: number, g: number, b: number, a: number): void {
  const x0 = Math.max(0, Math.floor(cx - rad));
  const x1 = Math.min(W - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad));
  const y1 = Math.min(H - 1, Math.ceil(cy + rad));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d = Math.hypot(xx - cx, yy - cy);
    if (d <= rad) px(xx, yy, r, g, b, a);
  }
}
// Soft radial glow: alpha falls off with distance.
function glowDisc(cx: number, cy: number, rad: number, r: number, g: number, b: number, peak: number): void {
  const x0 = Math.max(0, Math.floor(cx - rad));
  const x1 = Math.min(W - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad));
  const y1 = Math.min(H - 1, Math.ceil(cy + rad));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d = Math.hypot(xx - cx, yy - cy) / rad;
    if (d >= 1) continue;
    const a = peak * (1 - d) * (1 - d);
    px(xx, yy, r, g, b, a);
  }
}
function glowEllipse(cx: number, cy: number, rx: number, ry: number, r: number, g: number, b: number, peak: number): void {
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(W - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(H - 1, Math.ceil(cy + ry));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d = Math.hypot((xx - cx) / rx, (yy - cy) / ry);
    if (d >= 1) continue;
    px(xx, yy, r, g, b, peak * (1 - d) * (1 - d));
  }
}
function discOutline(cx: number, cy: number, rad: number, thick: number, r: number, g: number, b: number, a: number): void {
  const x0 = Math.max(0, Math.floor(cx - rad - thick));
  const x1 = Math.min(W - 1, Math.ceil(cx + rad + thick));
  const y0 = Math.max(0, Math.floor(cy - rad - thick));
  const y1 = Math.min(H - 1, Math.ceil(cy + rad + thick));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d = Math.abs(Math.hypot(xx - cx, yy - cy) - rad);
    if (d <= thick / 2) px(xx, yy, r, g, b, a);
  }
}
function arcRim(cx: number, cy: number, rad: number, a0: number, a1: number, r: number, g: number, b: number, a: number): void {
  for (let deg = a0; deg <= a1; deg += 2) {
    const t = (deg * Math.PI) / 180;
    fillDisc(cx + Math.cos(t) * rad, cy + Math.sin(t) * rad, 2, r, g, b, a);
  }
}
function line(x0: number, y0: number, x1: number, y1: number, thick: number, r: number, g: number, b: number, a: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(len));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fillDisc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, thick / 2, r, g, b, a);
  }
}
function pointInPoly(x: number, y: number, pts: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function fillPoly(pts: Array<[number, number]>, r: number, g: number, b: number, a: number): void {
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(W - 1, Math.ceil(x1)); y1 = Math.min(H - 1, Math.ceil(y1));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    if (pointInPoly(xx + 0.5, yy + 0.5, pts)) px(xx, yy, r, g, b, a);
  }
}

// ---------- background: midnight hall ----------
for (let y = 0; y < H; y++) {
  let r: number, g: number, b: number;
  if (y < 300) { const t = y / 300; r = 4 + 5 * t; g = 7 + 7 * t; b = 15 + 13 * t; }
  else if (y < 760) { const t = (y - 300) / 460; r = 9 - 3 * t; g = 14 - 4 * t; b = 28 - 10 * t; }
  else { const t = (y - 760) / 264; r = 6 - 2 * t; g = 10 - 4 * t; b = 18 - 8 * t; }
  for (let x = 0; x < W; x++) { const i = idx(x, y); buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; }
}
// Ceiling: a faint horizontal ceiling line and two slim side pilasters only.
// (Full arch circles were removed — at page scale they read as floating rings.)
line(0, 10, 1024, 10, 2, 30, 42, 70, 0.8);
fillRect(36, 0, 10, 300, 22, 32, 56, 0.7);
fillRect(978, 0, 10, 300, 22, 32, 56, 0.7);
glowEllipse(512, 30, 420, 40, 255, 190, 90, 0.06);
// Soft ceiling glow behind the marquee.
glowEllipse(512, 150, 330, 120, 255, 190, 90, 0.10);
// Spotlight beams from the top corners toward the stage — narrower, steeper,
// so they frame the marquee and land on the stage without crossing the staff.
fillPoly([[28, 0], [180, 0], [440, 610], [350, 610]], 255, 205, 110, 0.05);
fillPoly([[996, 0], [844, 0], [674, 610], [584, 610]], 255, 205, 110, 0.05);
fillPoly([[440, 0], [584, 0], [556, 610], [468, 610]], 255, 220, 140, 0.04);

// ---------- letterforms: 5x7 bitmap font, drawn as filled shapes ----------
const FONT: Record<string, string[]> = {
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
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "\u00b7": ["00000", "00000", "00000", "01100", "01100", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
};
function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}
function drawText(text: string, cx: number, y: number, scale: number, r: number, g: number, b: number, a: number): void {
  const w = textWidth(text, scale);
  let x = Math.round(cx - w / 2);
  for (const ch of text) {
    const glyph = FONT[ch] || FONT[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") fillRect(x + col * scale, y + row * scale, scale, scale, r, g, b, a);
      }
    }
    x += 6 * scale;
  }
}

// ---------- TOP BAND: glowing marquee 512 ----------
glowDisc(512, 138, 190, 255, 185, 80, 0.16);
glowDisc(512, 138, 120, 255, 200, 100, 0.20);
drawText("MELODY NO.", 512, 34, 3, 245, 235, 205, 1);
drawText("512", 512, 66, 18, 255, 190, 80, 0.28);
drawText("512", 512, 66, 18, 255, 214, 110, 1);
drawText("512", 512, 66, 18, 255, 240, 180, 0.55);
drawText("PRELUDE PASS #512 \u00b7 AGENT 9DASAND72", 512, 222, 3, 245, 235, 205, 1);

// ---------- STAFF BAND: ribbon of golden light, 8 notes ----------
// Five straight parallel horizontal lines. Bottom E4=460, G4=435, B4=410, D5=385, F5=360.
const STAFF_X0 = 70;
const STAFF_X1 = 954;
const STAFF_Y = [360, 385, 410, 435, 460];
for (const sy of STAFF_Y) {
  line(STAFF_X0, sy, STAFF_X1, sy, 7, 255, 190, 90, 0.14);
  line(STAFF_X0, sy, STAFF_X1, sy, 3, 255, 208, 110, 0.95);
}
const NOTE_X = [110, 225, 340, 455, 570, 685, 800, 915];
const NOTE_Y = [335, 398, 373, 460, 460, 435, 435, 473];
const NOTE_NAME = ["A5", "C5", "E5", "E4", "E4", "G4", "G4", "D4"];
const NOTE_BEAT = ["0.5 BEAT", "0.5 BEAT", "1 BEAT", "0.5 BEAT", "0.5 BEAT", "0.5 BEAT", "0.5 BEAT", "0.5 BEAT"];
// Ledger line through the A5 orb (short glowing dash above the staff).
line(84, 335, 136, 335, 6, 255, 190, 90, 0.16);
line(84, 335, 136, 335, 3, 255, 208, 110, 0.95);
for (let i = 0; i < 8; i++) {
  const nx = NOTE_X[i];
  const ny = NOTE_Y[i];
  const isQuarter = i === 2; // E5, the only 1-beat note
  const rad = isQuarter ? 22 : 16;
  // Light trail rising from the orb.
  for (let s = 0; s < 10; s++) {
    const ty = ny - rad - s * 5;
    px(nx - 1, ty, 255, 210, 120, 0.35 - s * 0.03);
    px(nx, ty, 255, 220, 140, 0.45 - s * 0.04);
    px(nx + 1, ty, 255, 210, 120, 0.35 - s * 0.03);
  }
  glowDisc(nx, ny, rad + 26, 255, 190, 90, 0.28);
  glowDisc(nx, ny, rad + 12, 255, 205, 110, 0.35);
  if (isQuarter) discOutline(nx, ny, rad + 8, 4, 255, 220, 140, 1);
  fillDisc(nx, ny, rad, 255, 214, 110, 1);
  fillDisc(nx - 4, ny - 5, Math.round(rad * 0.45), 255, 244, 200, 1);
}
// Labels on EMPTY DARK space below the ribbon — never touching a line, a note, or the piano.
// Name row y 498 (scale 3, 21 tall, ends 519); beat row y 528 (scale 2, 14 tall, ends 542).
for (let i = 0; i < 8; i++) {
  drawText(NOTE_NAME[i], NOTE_X[i], 498, 3, 250, 240, 215, 1);
  drawText(NOTE_BEAT[i], NOTE_X[i], 528, 2, 235, 225, 195, 1);
}

// ---------- STAGE FLOOR BAND: enlarged grand piano, fully clear ----------
// Warm spotlight pool on the floor behind / under the piano.
glowEllipse(365, 762, 280, 26, 255, 190, 95, 0.22);
glowEllipse(365, 762, 170, 16, 255, 205, 120, 0.20);
// Stage floor line.
line(60, 762, 964, 762, 3, 120, 95, 55, 0.9);
line(60, 762, 964, 762, 1, 255, 200, 110, 0.35);

// Lid, OPEN and angled up: dark lid with a gold top edge, clear of the labels (labels end 542).
fillPoly([[198, 642], [524, 642], [552, 598], [226, 598]], 14, 14, 18, 1);
line(226, 598, 552, 598, 3, 255, 205, 115, 0.9);
line(198, 642, 226, 598, 3, 90, 80, 70, 1);
// Lid prop stick.
line(500, 640, 528, 606, 4, 120, 105, 85, 1);
// Sheet of music on the piano's own music desk (small white sheet, part of the piano).
fillPoly([[352, 634], [404, 630], [410, 604], [358, 608]], 248, 246, 238, 1);
line(362, 626, 400, 623, 1, 40, 40, 50, 1);
line(363, 619, 401, 616, 1, 40, 40, 50, 1);
line(364, 612, 402, 609, 1, 40, 40, 50, 1);
// Piano body: three-quarter front view, black with a curved right side and a gold rim.
fillPoly([[190, 642], [530, 642], [530, 700], [190, 700]], 10, 10, 13, 1);
fillPoly([[530, 642], [548, 660], [548, 690], [530, 700]], 16, 16, 20, 1);
line(190, 642, 530, 642, 2, 255, 205, 115, 0.55);
fillRect(190, 642, 340, 5, 40, 38, 48, 0.5);
// Keyboard facing the viewer: white keys with clearly visible black keys.
// White-key tops catch the stage light; black keys sit in the standard 2-3-2-3 grouping.
fillRect(196, 700, 328, 32, 244, 242, 232, 1);
fillRect(196, 700, 328, 3, 255, 252, 240, 1);
for (let k = 0; k < 11; k++) {
  const kx = 202 + k * 29;
  line(kx, 700, kx, 732, 1, 120, 118, 110, 1);
}
const BLACK_KEYS = [214, 243, 272, 315, 344, 373, 416, 445, 474, 503];
for (const bx of BLACK_KEYS) {
  fillRect(bx, 700, 13, 19, 8, 8, 10, 1);
  fillRect(bx, 700, 13, 2, 70, 68, 80, 1);
  line(bx + 13, 700, bx + 13, 719, 1, 255, 205, 115, 0.35);
}
// Body front below the keyboard, legs and pedal lyre.
fillRect(190, 732, 340, 6, 10, 10, 13, 1);
fillRect(204, 738, 12, 24, 8, 8, 10, 1);
fillRect(352, 738, 12, 24, 8, 8, 10, 1);
fillRect(508, 738, 12, 24, 8, 8, 10, 1);
fillRect(354, 738, 8, 20, 60, 50, 40, 1);
fillRect(348, 756, 20, 4, 200, 170, 90, 1);
// Bench beside the piano.
fillRect(556, 706, 88, 12, 22, 18, 26, 1);
fillRect(556, 706, 88, 3, 255, 205, 115, 0.35);
fillRect(564, 718, 9, 44, 14, 12, 18, 1);
fillRect(628, 718, 9, 44, 14, 12, 18, 1);

// ---------- AUDIENCE BAND: real people, real hands ----------
// Back row (smaller heads, higher), front row (larger heads, lower). Varied heights/sizes.
type Person = { x: number; hy: number; r: number; lean: number };
const BACK: Person[] = [
  { x: 92, hy: 812, r: 20, lean: 0 }, { x: 210, hy: 800, r: 21, lean: 0 },
  { x: 330, hy: 816, r: 19, lean: 0 }, { x: 452, hy: 804, r: 21, lean: 0 },
  { x: 575, hy: 814, r: 20, lean: 0 }, { x: 700, hy: 802, r: 21, lean: 0 },
  { x: 822, hy: 814, r: 20, lean: 0 }, { x: 936, hy: 806, r: 20, lean: 0 },
];
const FRONT: Person[] = [
  { x: 130, hy: 878, r: 28, lean: 0 }, { x: 262, hy: 892, r: 30, lean: 0 },
  { x: 400, hy: 872, r: 28, lean: 14 }, // leaning forward
  { x: 540, hy: 890, r: 30, lean: 0 }, { x: 680, hy: 876, r: 28, lean: 0 },
  { x: 806, hy: 892, r: 30, lean: 0 }, { x: 928, hy: 880, r: 28, lean: 0 },
];
function drawPerson(p: Person, shoulderW: number): void {
  const hx = p.x + p.lean;
  // Shoulders: wide dark shape below the head.
  fillPoly([[hx - shoulderW, 962], [hx - shoulderW + 14, p.hy + p.r + 6], [hx + shoulderW - 14, p.hy + p.r + 6], [hx + shoulderW, 962]], 13, 15, 24, 1);
  // Head: dark silhouette with a warm gold rim on the upper side.
  fillDisc(hx, p.hy, p.r, 17, 19, 30, 1);
  arcRim(hx, p.hy, p.r, 195, 345, 255, 200, 110, 0.85);
  // Hair sheen.
  fillDisc(hx - p.r * 0.3, p.hy - p.r * 0.35, p.r * 0.45, 30, 33, 48, 0.9);
}
for (const p of BACK) drawPerson(p, 52);
for (const p of FRONT) drawPerson(p, 68);

// Two raised HANDS: palm + four fingers + thumb, gold rim-lit. Never rings, never circles.
function drawHand(cx: number, cy: number, s: number): void {
  // Palm — a touch lighter than the hall so the hand reads as a hand, gold rim-lit.
  fillRect(cx - 15 * s, cy, 30 * s, 34 * s, 44, 40, 58, 1);
  // Four fingers, slightly varied heights, with a thin dark gap between each
  // finger so the hand reads as fingers, not a solid block.
  const fh = [30, 36, 34, 26];
  for (let f = 0; f < 4; f++) {
    const fx = cx - 15 * s + f * 8 * s;
    fillRect(fx, cy - fh[f] * s, 6.5 * s, fh[f] * s + 4, 44, 40, 58, 1);
    // Gold rim on each fingertip.
    fillRect(fx, cy - fh[f] * s, 6.5 * s, 2, 255, 205, 115, 0.9);
    if (f > 0) line(fx - 0.75 * s, cy - fh[f] * s + 4, fx - 0.75 * s, cy + 6, 1, 5, 6, 12, 1);
  }
  // Wrist below the palm so the hand connects to the crowd.
  fillRect(cx - 12 * s, cy + 34 * s, 24 * s, 16 * s, 16, 18, 28, 1);
  line(cx - 12 * s, cy + 34 * s, cx - 12 * s, cy + 50 * s, 2, 255, 205, 115, 0.7);
  line(cx + 12 * s, cy + 34 * s, cx + 12 * s, cy + 50 * s, 2, 255, 205, 115, 0.7);
  // Thumb angled out to the side.
  fillPoly([[cx + 15 * s, cy + 26 * s], [cx + 26 * s, cy + 12 * s], [cx + 30 * s, cy + 18 * s], [cx + 15 * s, cy + 32 * s]], 20, 22, 34, 1);
  // Gold rim around the palm edges.
  line(cx - 15 * s, cy, cx - 15 * s, cy + 34 * s, 2, 255, 205, 115, 0.9);
  line(cx + 15 * s, cy, cx + 15 * s, cy + 34 * s, 2, 255, 205, 115, 0.9);
  line(cx - 15 * s, cy + 34 * s, cx + 15 * s, cy + 34 * s, 2, 255, 205, 115, 0.7);
  line(cx + 26 * s, cy + 12 * s, cx + 30 * s, cy + 18 * s, 2, 255, 205, 115, 0.9);
}
drawHand(158, 778, 1.15);
drawHand(862, 772, 1.15);
// One phone screen glowing faintly, held up in the crowd.
glowDisc(668, 838, 26, 190, 220, 255, 0.30);
fillPoly([[660, 826], [678, 822], [682, 848], [664, 852]], 205, 228, 248, 1);
fillRect(666, 830, 10, 14, 160, 190, 220, 1);

// ---------- FOOTER ----------
drawText("SYMPHONY PRELUDE \u00b7 BNB CHAIN", 512, 984, 2, 240, 230, 200, 1);

// ---------- PNG encoder (deterministic) ----------
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function main(): void {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  fs.mkdirSync(outDir, { recursive: true });
  for (const child of fs.readdirSync(outDir)) {
    fs.rmSync(path.join(outDir, child), { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
}
main();
