import { C, cabinet, px, r, rand } from "@/game/art";
import { drawText, textWidth } from "@/game/font";
import { BRIDGE_BAND, BRIDGE_GAP, BRIDGE_H, BRIDGE_W, CHAMBER_H, CHAMBER_W, CLEAN_H, CLEAN_W, ELEVATOR_DISPLAY, ELEVATOR_H, ELEVATOR_KEYS, ELEVATOR_PAD, ELEVATOR_W, ELEVATOR_WALL_H, GARDEN_H, GARDEN_STONE, GARDEN_STONE_SMALL, GARDEN_W, HATCH, HOLE_RECT } from "@/game/room";
import { bayer } from "@/game/sim";
import { shade, type PartnerCabinet } from "@/data/partnerCabinets";

type Ctx = CanvasRenderingContext2D;

// ---------------------------------------------------------------- partner stage

export const STAGE = { x: 48, y: 180, w: 82, h: 22 };
export const PARTNER_X = [56, 94] as const;
const CAB_Y = 140;

/** The lit platform under the two partner cabinets: floor, spotlight pools and chaser bulbs. */
export function drawPartnerStage(ctx: Ctx, t: number) {
  const { x, y, w, h } = STAGE;
  // Platform top: dark plates with a checker.
  r(ctx, x, y, w, h - 6, "#1b1e2c");
  for (let k = 0; k < w; k += 8) {
    for (let j = 0; j < h - 6; j += 8) if (((k + j) / 8) % 2 === 0) r(ctx, x + k, y + j, 8, 8, "#202436");
  }
  r(ctx, x, y, w, 1, "#3a4060");
  // Front face.
  r(ctx, x, y + h - 6, w, 6, "#0e1018");
  r(ctx, x, y + h - 6, w, 1, "#2b3048");
  const label = "PARTNERS";
  drawText(ctx, label, x + Math.floor((w - textWidth(label)) / 2), y + h - 5, "#ffd34d");
  // Chaser bulbs along the top edge and down the sides.
  const step = Math.floor(t * 6);
  for (let k = 0; k < w; k += 4) {
    const on = (k / 4 + step) % 3 === 0;
    px(ctx, x + k + 1, y + 1, on ? "#fff3b0" : "#6b5418");
  }
  for (let j = 4; j < h - 6; j += 4) {
    const on = (j / 4 + step) % 3 === 0;
    px(ctx, x + 1, y + j, on ? "#fff3b0" : "#6b5418");
    px(ctx, x + w - 2, y + j, on ? "#fff3b0" : "#6b5418");
  }
}

/** Spotlight cones from the ceiling, drawn after the cabinets so the light falls on them. */
export function drawPartnerLights(ctx: Ctx, t: number, cabinets: readonly PartnerCabinet[]) {
  cabinets.forEach((cab, i) => {
    const cx = (PARTNER_X[i] ?? 56) + 15;
    const flicker = Math.floor(t * 10 + i * 5) % 37 === 0 ? 0.02 : 0.07;
    ctx.fillStyle = hexA(cab.colour, flicker);
    for (let row = 0; row < 56; row += 2) {
      const half = 6 + Math.floor(row / 4);
      ctx.fillRect(cx - half, CAB_Y - 8 + row, half * 2, 2);
    }
    // The pool on the platform.
    ctx.fillStyle = hexA(cab.colour, 0.16);
    ctx.fillRect(cx - 18, STAGE.y + 4, 36, 8);
    ctx.fillRect(cx - 14, STAGE.y + 2, 28, 12);
  });
}

function hexA(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** One partner cabinet, in its partner's colour, with its marquee and a screen that scrolls. */
export function drawPartnerCabinet(ctx: Ctx, t: number, cab: PartnerCabinet, index: number, near: boolean) {
  const x = PARTNER_X[index] ?? 56;
  const y = CAB_Y;
  const body = cab.colour;
  cabinet(ctx, x, y, shade(body, 0.55), shade(body, 0.32), "#05040a", shade(body, 1.25), C.ink, cab.marquee.slice(0, 6));
  // Screen: the partner's name, one word at a time. A placeholder says so.
  const words = (cab.placeholder ? "YOUR LOGO HERE" : cab.name.toUpperCase()).split(/\s+/).filter(Boolean);
  const word = (words[Math.floor(t * (near ? 2.2 : 1.2) + index) % Math.max(1, words.length)] ?? "").slice(0, 5);
  drawText(ctx, word, x + 15 - Math.floor(textWidth(word) / 2), y + 19, shade(body, 1.45));
  for (let row = 0; row < 14; row += 2) {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(x + 5, y + 14 + row, 20, 1);
  }
  // A star on top for whoever takes the slot.
  if (Math.floor(t * 2 + index) % 4 !== 0) px(ctx, x + 15, y - 2, "#fff3b0");
  r(ctx, x + 14, y - 1, 3, 1, "#ffd34d");
}

// ---------------------------------------------------------------- the tilted tile and the hatch

/**
 * One floor plank that does not sit flat: one end a pixel high, a dark gap along two sides.
 * `open` runs from 0 (shut) to 1 (slid aside, the hatch showing).
 */
export function drawHatch(ctx: Ctx, t: number, open: number, near: boolean) {
  const { x, y, w, h } = HATCH;
  if (open > 0) {
    // The hole: black, a ladder going down, a faint grid glow from the unrendered space below.
    r(ctx, x, y, w, h, "#020304");
    for (let k = 0; k < w; k += 4) px(ctx, x + k + 1, y + h - 1, "#0d3b30");
    r(ctx, x + 4, y + 1, 1, h - 1, C.brassLo);
    r(ctx, x + 11, y + 1, 1, h - 1, C.brassLo);
    for (let j = 2; j < h; j += 3) r(ctx, x + 4, y + j, 8, 1, C.brass);
    if (Math.floor(t * 3) % 2 === 0) px(ctx, x + 8, y + h - 2, C.g1);
  }
  // The plank itself, sliding off to the left as it opens.
  const slide = Math.round(open * (w + 2));
  const px0 = x - slide;
  ctx.save();
  ctx.globalAlpha = open > 0 ? 1 : 1;
  r(ctx, px0, y, w, h, C.floorA);
  r(ctx, px0, y, w, 1, C.floorHi);
  // Askew: the right end sits a pixel high, so the top seam steps up.
  r(ctx, px0 + w - 6, y - 1, 6, 1, C.floorHi);
  r(ctx, px0 + w - 6, y, 6, 1, "#5a4436");
  r(ctx, px0, y + h - 1, w, 1, "#120c09");
  r(ctx, px0 + w, y - 1, 1, h + 1, "#120c09");
  r(ctx, px0 + w - 5, y + h, 6, 1, "#1a120d");
  px(ctx, px0 - 1, y + 2, "#120c09");
  r(ctx, px0 + 3, y + 3, 4, 1, C.floorB);
  r(ctx, px0 + 9, y + 5, 3, 1, C.floorSeam);
  ctx.restore();
  if (near && open === 0) {
    // A glint along the raised edge.
    const g = Math.floor(t * 4) % 6;
    px(ctx, px0 + w - 6 + g, y - 1, "#d8b48a");
  }
}

// ---------------------------------------------------------------- the chamber

let chamberBase: HTMLCanvasElement | null = null;

/** The static part of the chamber: concrete walls, tiles, and the corner nobody rendered. */
function chamberStatic(): HTMLCanvasElement | null {
  if (chamberBase) return chamberBase;
  const canvas = document.createElement("canvas");
  canvas.width = CHAMBER_W;
  canvas.height = CHAMBER_H;
  const g = canvas.getContext("2d");
  if (!g) return null;
  const W = CHAMBER_W;
  const H = CHAMBER_H;
  r(g, 0, 0, W, H, "#04060a");
  // Floor tiles.
  for (let ty = 36; ty < H; ty += 16) {
    for (let tx = 0; tx < W; tx += 16) {
      r(g, tx, ty, 16, 16, (tx + ty) % 32 === 0 ? "#171a24" : "#1b1f2b");
      r(g, tx, ty, 16, 1, "#232838");
      r(g, tx, ty, 1, 16, "#11131b");
    }
  }
  // Back wall: concrete with pipes.
  r(g, 0, 0, W, 36, "#232634");
  r(g, 0, 0, W, 2, "#2c3042");
  for (let i = 0; i < 60; i++) px(g, Math.floor(rand(i + 300) * W), Math.floor(rand(i + 360) * 34), "#1c1f2b");
  r(g, 0, 30, W, 6, "#151722");
  r(g, 0, 8, W, 2, "#3b455b");
  r(g, 0, 8, W, 1, "#5a6884");
  r(g, 96, 8, 2, 22, "#3b455b");
  // Side and front walls.
  r(g, 0, 36, 5, H - 36, "#0c1018");
  r(g, W - 5, 36, 5, H - 36, "#0c1018");
  r(g, 0, H - 5, W, 5, "#0c1018");
  // The unfinished corner: on the left the render gives up and the wireframe shows through.
  for (let yy = 0; yy < H; yy++) {
    for (let xx = 0; xx < 46; xx++) {
      const k = 1 - xx / 46;
      if (bayer(xx, yy) < k * k * 1.1) {
        const onGrid = xx % 16 === 0 || (yy >= 36 ? (yy - 36) % 16 === 0 : yy % 12 === 0);
        r(g, xx, yy, 1, 1, onGrid ? "#2b8a7c" : "#04060a");
      }
    }
  }
  chamberBase = canvas;
  return canvas;
}

/**
 * The archive shelf on the chamber's back wall: two planks of Earth software history. Top plank,
 * left to right: the framed punch card, the moth under glass, the left-pad jar. Bottom plank: the
 * desert diorama, the Apollo listings stack, the terminal that only ever said LO.
 */
function drawArchiveShelf(ctx: Ctx, t: number, near: boolean) {
  const x = 45;
  for (const y of [21, 34]) {
    r(ctx, x, y, 24, 2, "#3a3242");
    r(ctx, x, y + 2, 24, 1, "#1d1826");
    px(ctx, x + 1, y + 2, "#120e1a");
    px(ctx, x + 22, y + 2, "#120e1a");
  }
  // The punch card in its frame.
  r(ctx, x + 1, 13, 7, 8, "#6b5a2e");
  r(ctx, x + 2, 14, 5, 6, "#d8cfa8");
  px(ctx, x + 3, 15, "#1d1826");
  px(ctx, x + 5, 17, "#1d1826");
  px(ctx, x + 4, 18, "#1d1826");
  // The moth under glass.
  r(ctx, x + 10, 14, 6, 7, "#2a3442");
  r(ctx, x + 11, 15, 4, 5, "#3e4e62");
  r(ctx, x + 12, 17, 2, 1, "#8a7a5a");
  // The left-pad jar, its eleven threads reduced to a few pale stitches.
  r(ctx, x + 18, 14, 5, 7, "#32505a");
  r(ctx, x + 19, 13, 3, 1, "#1d3038");
  px(ctx, x + 19, 16, "#c8d8da");
  px(ctx, x + 21, 17, "#c8d8da");
  px(ctx, x + 20, 18, "#c8d8da");
  // The desert diorama.
  r(ctx, x + 1, 27, 7, 7, "#4a3828");
  r(ctx, x + 2, 28, 5, 3, "#b89a5e");
  px(ctx, x + 4, 29, "#6e5a3a");
  // The listings, stacked.
  for (let k = 0; k < 7; k++) r(ctx, x + 10, 33 - k, 5, 1, k % 2 ? "#cfc9b4" : "#a39d8a");
  // The LO terminal, its two green letters reduced to two stubborn pixels.
  r(ctx, x + 17, 27, 6, 7, "#1a2130");
  r(ctx, x + 18, 28, 4, 4, "#061208");
  px(ctx, x + 18, 29, C.g1);
  px(ctx, x + 20, 29, Math.floor(t * 2) % 2 === 0 ? C.g1 : C.g4);
  if (near) px(ctx, x + 23, 12, C.amber);
}

/** The hidden chamber: a ladder up, an old console with LOG 000, the archive shelf, and a bulb. */
export function drawChamber(ctx: Ctx, t: number, near: string | null, read: boolean) {
  const base = chamberStatic();
  if (base) ctx.drawImage(base, 0, 0);
  drawArchiveShelf(ctx, t, near === "shelf");
  // The shaft of light from the hatch, and the ladder.
  ctx.fillStyle = "rgba(255, 216, 138, 0.06)";
  ctx.fillRect(68, 0, 24, 60);
  r(ctx, 72, 0, 2, 40, C.brassLo);
  r(ctx, 86, 0, 2, 40, C.brassLo);
  for (let j = 3; j < 40; j += 5) r(ctx, 72, j, 16, 1, near === "ladder" ? C.amber : C.brass);
  // The bulb.
  r(ctx, 112, 0, 1, 10, "#2c3042");
  const flick = Math.floor(t * 8) % 29 === 0;
  r(ctx, 111, 10, 3, 3, flick ? "#7a6a3a" : C.lamp);
  ctx.fillStyle = flick ? "rgba(255, 216, 138, 0.015)" : "rgba(255, 216, 138, 0.035)";
  const rows: [number, number][] = [[12, 0], [20, 2], [24, 4], [26, 6], [26, 10], [24, 12], [20, 14], [12, 16]];
  for (const [half, dy] of rows) ctx.fillRect(112 - half, 80 + dy, half * 2, 2);
  // The console.
  const cx = 114;
  const cy = 50;
  r(ctx, cx, cy, 36, 28, "#151a25");
  r(ctx, cx + 1, cy + 1, 34, 26, "#283042");
  r(ctx, cx + 1, cy + 1, 34, 1, "#5a6884");
  r(ctx, cx + 4, cy + 3, 28, 13, "#020803");
  const blink = Math.floor(t * 2) % 2 === 0;
  drawText(ctx, "LOG", cx + 6, cy + 5, C.g1);
  drawText(ctx, "000", cx + 20, cy + 5, blink || read ? C.g1 : C.g4);
  r(ctx, cx + 6, cy + 12, read ? 24 : 10 + (Math.floor(t * 4) % 14), 1, C.g3);
  for (let k = 0; k < 8; k++) r(ctx, cx + 5 + k * 3, cy + 19, 2, 2, "#5a6884");
  px(ctx, cx + 31, cy + 20, near === "log" ? C.amber : C.g2);
  // A scratched 0 on the floor, where a seventh socket would go.
  drawText(ctx, "0", 60, 92, "#2a2f40");
  // A small cabinet at the bottom of the ladder.
  const ax = 48;
  const ay = 68;
  r(ctx, ax, ay, 22, 24, C.ink);
  r(ctx, ax + 1, ay + 1, 20, 22, "#16324a");
  r(ctx, ax + 1, ay + 1, 2, 22, "#0e2236");
  r(ctx, ax + 3, ay + 3, 16, 6, near === "arcade" ? C.cyan : "#7eb6d4");
  r(ctx, ax + 4, ay + 10, 14, 8, "#071422");
  const hop = Math.floor(t * 2) % 2;
  r(ctx, ax + 7 + hop, ay + 12, 6, 3, C.g1);
  r(ctx, ax + 6, ay + 19, 3, 2, C.red);
  r(ctx, ax + 13, ay + 19, 3, 2, C.amber);
}

// ---------------------------------------------------------------- the hole under the beanbag


/** Colours that are in no palette of the room. They cycle through the rings of the hole. */
/** The portal's neon blues, darkest to brightest. */
const PORTAL = ["#060a1f", "#0b1a4a", "#1238a8", "#1f6bff", "#2fd8ff", "#9ff4ff"];

/**
 * The hole the beanbag was hiding: a portal in the floor. A dark well with neon-blue arms swirling
 * round it, a bright eye at the centre, sparks rising out and a stepped blue glow on the boards.
 * Every pixel is hard-edged; the swirl moves by whole palette steps. Still with reduced motion.
 */
export function drawHole(ctx: Ctx, t: number, still: boolean) {
  const { x, y, w, h } = HOLE_RECT;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const time = still ? 0 : t;
  // Stepped glow on the floor: three dithered rings of blue, densest at the rim.
  for (let ry = -6; ry < h + 6; ry++) {
    for (let rx = -10; rx < w + 10; rx++) {
      const nx = (rx + 0.5 - w / 2) / (w / 2 + 9);
      const ny = (ry + 0.5 - h / 2) / (h / 2 + 5);
      const d = Math.hypot(nx, ny);
      if (d > 1 || d < 0.55) continue;
      const pulse = still ? 0 : (Math.floor(time * 3) % 3) * 0.04;
      if (bayer(x + rx, y + ry) < (1 - d) * 0.9 + pulse) {
        ctx.fillStyle = d < 0.75 ? "#1f6bff" : "#123a8f";
        ctx.globalAlpha = d < 0.75 ? 0.55 : 0.4;
        ctx.fillRect(x + rx, y + ry, 1, 1);
      }
    }
  }
  ctx.globalAlpha = 1;
  // Broken floor edge, then the dark lip.
  r(ctx, x - 1, y, w + 2, h, "#05060f");
  r(ctx, x, y - 1, w, 1, "#05060f");
  r(ctx, x, y + h, w, 1, "#05060f");
  px(ctx, x - 1, y + 2, "#47352b");
  px(ctx, x + w, y + h - 3, "#47352b");
  // The well: a stepped ellipse. Three spiral arms of neon blue turn round the centre.
  const spin = Math.floor(time * 10) / 10;
  for (let ry = 0; ry < h; ry++) {
    const dy = (ry + 0.5 - h / 2) / (h / 2);
    const half = Math.sqrt(Math.max(0, 1 - dy * dy)) * (w / 2);
    for (let rx = -Math.floor(half); rx < Math.ceil(half); rx++) {
      const nx = (rx + 0.5) / (w / 2);
      const d = Math.hypot(nx, dy);
      const angle = Math.atan2(dy, nx);
      if (d > 0.88) {
        px(ctx, Math.round(cx + rx), y + ry, "#0b1a4a");
        continue;
      }
      // Arms: a spiral band, brighter towards the middle; the rest stays a deep dark blue.
      const arm = Math.sin(angle * 3 + d * 9 - spin * 4);
      let level = d < 0.18 ? 5 : arm > 0.55 ? (d < 0.45 ? 4 : 3) : arm > 0.1 ? 2 : d < 0.4 ? 1 : 0;
      if (level === 2 && bayer(x + rx, y + ry) > 0.5) level = 1;
      px(ctx, Math.round(cx + rx), y + ry, PORTAL[level] ?? "#060a1f");
    }
  }
  // The eye of it.
  px(ctx, Math.round(cx), Math.round(cy), "#ffffff");
  px(ctx, Math.round(cx) - 1, Math.round(cy), "#9ff4ff");
  // Sparkles: a few twinkle inside the well, a few rise out of it and fade in steps.
  for (let i = 0; i < 5; i++) {
    const on = still ? i % 2 === 0 : Math.floor(time * 6 + i * 1.7) % 3 === 0;
    if (!on) continue;
    const sx = Math.round(cx + Math.sin(i * 2.1) * (w / 2 - 4));
    const sy = Math.round(cy + Math.cos(i * 1.3) * (h / 2 - 3));
    px(ctx, sx, sy, "#ffffff");
  }
  if (!still) {
    for (let i = 0; i < 8; i++) {
      const life = (time * 0.8 + i * 0.37) % 1;
      const sx = Math.round(cx + Math.sin(i * 2.3 + Math.floor(time * 0.8 + i * 0.37)) * (w / 2 - 3));
      const sy = Math.round(cy - 2 - life * 18);
      ctx.globalAlpha = life < 0.5 ? 1 : life < 0.8 ? 0.6 : 0.3;
      px(ctx, sx, sy, i % 3 === 0 ? "#ffffff" : i % 2 ? "#2fd8ff" : "#1f6bff");
    }
    ctx.globalAlpha = 1;
  }
}

/**
 * Lights off, beanbag over the portal: neon-blue light pours out from under it onto the floor and
 * creeps up its sides. Drawn with "lighter" after the room is darkened, so it stays the brightest
 * thing in the room. Dithered, hard-edged, breathing in steps.
 */
export function drawPortalLeak(ctx: Ctx, bagX: number, bagY: number, t: number, still: boolean) {
  const cx = bagX + 13;
  const base = bagY + 19;
  const pulse = still ? 0.08 : (Math.floor(t * 2.5) % 4) * 0.05;
  ctx.globalCompositeOperation = "lighter";
  for (let ry = -9; ry <= 9; ry++) {
    for (let rx = -29; rx <= 29; rx++) {
      const px0 = cx + rx;
      const py0 = base + ry;
      // Only on the floor around it, never over the beanbag itself.
      if (px0 >= bagX && px0 < bagX + 26 && py0 < bagY + 20) continue;
      const d = Math.hypot(rx / 29, ry / 9);
      if (d > 1) continue;
      if (bayer(px0, py0) < (1 - d) * 1.15 + pulse) {
        ctx.fillStyle = d < 0.45 ? "#9ff4ff" : d < 0.75 ? "#2fd8ff" : "#1f6bff";
        ctx.globalAlpha = d < 0.45 ? 0.95 : d < 0.75 ? 0.8 : 0.6;
        ctx.fillRect(px0, py0, 1, 1);
      }
    }
  }
  // A bright seam where the beanbag meets the floor, and a rim of light up its two sides.
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#9ff4ff";
  for (let i = 1; i < 25; i++) if (still || (i + Math.floor(t * 4)) % 5) ctx.fillRect(bagX + i, bagY + 19, 1, 1);
  ctx.fillStyle = "#2fd8ff";
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(bagX, bagY + 14 + i, 1, 1);
    ctx.fillRect(bagX + 25, bagY + 14 + i, 1, 1);
  }
  ctx.globalCompositeOperation = "source-over";
}

/** A blocker's shadow: its footprint pushed away from the light, spreading a little as it goes. */
function sweep(c: CanvasRenderingContext2D, rect: { x: number; y: number; w: number; h: number }, ux: number, uy: number, length: number) {
  for (let step = 0; step <= length; step++) {
    const grow = Math.floor(step / 4);
    c.fillRect(Math.round(rect.x + ux * step) - grow, Math.round(rect.y + uy * step) - grow, rect.w + grow * 2, rect.h + grow * 2);
  }
}

/** The revealed portal's light on the boards around it, at full strength with the room dark. */
let haloScratch: { light: CanvasRenderingContext2D; shade: CanvasRenderingContext2D } | null = null;

/**
 * The portal's glow on the floor round the hole. Anything standing in it (the cadet, the cat, the
 * beanbag) blocks it: the glow stops at them, and a dithered shadow runs away from the hole, on just
 * the pixels the glow would have lit.
 */
export function drawPortalHalo(ctx: Ctx, t: number, still: boolean, blockers: { rect: { x: number; y: number; w: number; h: number }; length: number }[] = []) {
  const { x, y, w, h } = HOLE_RECT;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pulse = still ? 0.05 : (Math.floor(t * 3) % 3) * 0.04;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  if (!haloScratch || haloScratch.light.canvas.width !== W || haloScratch.light.canvas.height !== H) {
    const make = () => {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      return c.getContext("2d")!;
    };
    haloScratch = { light: make(), shade: make() };
  }
  const { light, shade } = haloScratch;
  light.globalCompositeOperation = "source-over";
  light.clearRect(0, 0, W, H);
  for (let ry = -14; ry <= 14; ry++) {
    for (let rx = -36; rx <= 36; rx++) {
      const px0 = Math.round(cx + rx);
      const py0 = Math.round(cy + ry);
      if (px0 >= x - 1 && px0 < x + w + 1 && py0 >= y - 1 && py0 < y + h + 1) continue;
      const d = Math.hypot(rx / 36, ry / 14);
      if (d > 1) continue;
      if (bayer(px0, py0) < (1 - d) * 1.1 + pulse) {
        light.fillStyle = d < 0.4 ? "#2fd8ff" : "#1f6bff";
        light.globalAlpha = d < 0.4 ? 0.8 : 0.55;
        light.fillRect(px0, py0, 1, 1);
      }
    }
  }
  light.globalAlpha = 1;
  // Shadows: each blocker swept straight away from the hole's centre.
  shade.globalCompositeOperation = "source-over";
  shade.clearRect(0, 0, W, H);
  shade.fillStyle = "#000";
  for (const { rect, length } of blockers) {
    const dx = rect.x + rect.w / 2 - cx;
    const dy = rect.y + rect.h / 2 - cy;
    const len = Math.max(1, Math.hypot(dx, dy));
    sweep(shade, rect, dx / len, dy / len, length);
  }
  // The shadow, only where the glow would have been.
  shade.globalCompositeOperation = "source-in";
  shade.drawImage(light.canvas, 0, 0);
  // The glow minus the shadow, added to the floor.
  light.globalCompositeOperation = "destination-out";
  for (const { rect, length } of blockers) {
    const dx = rect.x + rect.w / 2 - cx;
    const dy = rect.y + rect.h / 2 - cy;
    const len = Math.max(1, Math.hypot(dx, dy));
    light.fillStyle = "#000";
    sweep(light, rect, dx / len, dy / len, length);
  }
  light.globalCompositeOperation = "source-over";
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(light.canvas, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  // Darken the shaded pixels a touch below the room's own darkness, so the shadow reads.
  shade.globalCompositeOperation = "source-in";
  shade.fillStyle = "rgba(1, 2, 8, 0.7)";
  shade.fillRect(0, 0, W, H);
  shade.globalCompositeOperation = "source-over";
  ctx.drawImage(shade.canvas, 0, 0);
}

// ---------------------------------------------------------------- a small lift in the right wall

/** A door cut into the right-hand trim. Nothing sits out on the floor. */
export function drawElevatorBay(ctx: Ctx, t: number, near: boolean) {
  const x = 378;
  const y = 64;
  r(ctx, x, y, 6, 4, C.metal);
  r(ctx, x, y + 22, 6, 4, C.metal);
  r(ctx, x, y + 4, 6, 18, "#07090e");
  r(ctx, x, y, 1, 26, C.metalHi);
  r(ctx, x + 1, y + 4, 2, 3, C.metalLo);
  r(ctx, x + 1, y + 19, 2, 3, C.metalLo);
  const blink = near && Math.floor(t * 3) % 2 === 0;
  px(ctx, x + 4, y + 1, blink ? C.amber : "#6b5418");
  px(ctx, x + 4, y + 24, blink ? C.amber : "#6b5418");
}

// ---------------------------------------------------------------- inside the car

const KEY_GLYPH: Record<string, string> = { clear: "C", call: "GO" };

/** The car: metal walls, a readout, a pad, and the doors the cadet came through. */
export function drawElevator(ctx: Ctx, t: number, near: string | null, readout: string, flashId: string | null) {
  const W = ELEVATOR_W;
  const H = ELEVATOR_H;
  r(ctx, 0, 0, W, H, "#141820");
  // The wall band. The floor starts under it, so anything drawn here is on the wall.
  const wall = ELEVATOR_WALL_H;
  r(ctx, 0, 0, W, wall, "#232a38");
  r(ctx, 0, 0, W, 2, "#343c4e");
  for (let x = 52; x < W; x += 28) {
    r(ctx, x, 8, 22, 28, "#1c2330");
    r(ctx, x, 8, 22, 1, "#121820");
  }
  r(ctx, 0, wall - 2, W, 2, "#0e1218");
  // Plate floor, strictly below the wall.
  for (let y = wall; y < H; y += 8) {
    r(ctx, 0, y, W, 8, (y / 8) % 2 === 0 ? "#3a4254" : "#313848");
    r(ctx, 0, y + 7, W, 1, "#1a1e28");
    for (let x = (y / 8) % 2 === 0 ? 0 : 8; x < W; x += 16) r(ctx, x, y + 2, 1, 4, "#232838");
  }
  r(ctx, 4, wall, 3, H - wall - 16, "#5a6884");
  r(ctx, 4, wall, 1, H - wall - 16, "#8b97ad");
  r(ctx, W - 7, wall, 3, H - wall - 16, "#5a6884");
  r(ctx, W - 5, wall, 1, H - wall - 16, "#2c3344");
  // A ceiling lamp.
  r(ctx, 78, 0, 20, 3, "#2c3344");
  const flick = Math.floor(t * 8) % 31 === 0;
  r(ctx, 80, 3, 16, 3, flick ? "#8a7a48" : C.lamp);
  // The pad housing, screwed to the wall above the floor.
  const pad = ELEVATOR_PAD;
  r(ctx, pad.x, pad.y, pad.w, pad.h, near === "keypad" ? "#2a3348" : "#1a2030");
  r(ctx, pad.x, pad.y, pad.w, 1, C.metalHi);
  r(ctx, pad.x, pad.y + pad.h - 1, pad.w, 1, C.ink);
  const display = ELEVATOR_DISPLAY;
  r(ctx, display.x, display.y, display.w, display.h, C.ink);
  r(ctx, display.x + 1, display.y + 1, display.w - 2, display.h - 2, "#010803");
  const text = readout || "----";
  // Digits show green while a code is being typed; the car's own words come back amber.
  const spoke = /[^0-9]/.test(readout);
  drawText(ctx, text, display.x + Math.floor((display.w - textWidth(text)) / 2), display.y + 2, spoke ? C.amber : readout ? C.g1 : C.g4);
  for (const key of ELEVATOR_KEYS) {
    const hot = flashId === key.id;
    const go = key.id === "call";
    r(ctx, key.bounds.x, key.bounds.y, key.bounds.w, key.bounds.h, hot ? C.g2 : go ? "#0b4a1f" : "#121820");
    r(ctx, key.bounds.x, key.bounds.y, key.bounds.w, 1, hot ? C.g1 : C.metalLo);
    const label = KEY_GLYPH[key.id] ?? key.id;
    const lw = textWidth(label);
    drawText(ctx, label, key.bounds.x + Math.floor((key.bounds.w - lw) / 2), key.bounds.y + Math.max(1, Math.floor((key.bounds.h - 5) / 2)), hot ? "#04140a" : go ? C.g1 : C.cream);
  }
  // The doors behind the cadet, still open.
  r(ctx, 62, H - 18, 52, 18, "#07090e");
  r(ctx, 62, H - 18, 6, 18, C.metalLo);
  r(ctx, 108, H - 18, 6, 18, C.metalLo);
  r(ctx, 62, H - 18, 52, 1, C.metal);
  if (near === "car-door" && Math.floor(t * 2) % 2 === 0) px(ctx, 88, H - 8, C.amber);
}

// ---------------------------------------------------------------- the era floors

/** The elevator door every floor shares, set into the top-left wall, with its call light. */
function drawFloorDoor(ctx: Ctx, t: number, near: boolean, doorY: number, wallH: number) {
  r(ctx, 10, doorY, 24, wallH - doorY, C.metal);
  r(ctx, 13, doorY + 3, 18, wallH - doorY - 3, "#07090e");
  r(ctx, 21, doorY + 3, 2, wallH - doorY - 3, C.metalLo);
  r(ctx, 10, doorY, 24, 1, C.metalHi);
  const blink = near && Math.floor(t * 3) % 2 === 0;
  px(ctx, 32, doorY + 1, blink ? C.amber : "#6b5418");
  // The mat in front of the doors: step on it to ride home.
  r(ctx, 14, wallH, 16, 8, "#20262f");
  r(ctx, 14, wallH, 16, 1, "#2e3640");
}

/** The Bridge deck: two platforms over the open void, joined by rope and plank. */
export function drawBridgeDeck(ctx: Ctx, t: number, near: string | null, read: boolean) {
  const wall = 48;
  const gap = BRIDGE_GAP;
  const band = BRIDGE_BAND;
  const platform = (x: number, w: number) => {
    // The wall band, then plank flooring, then a raw cut edge facing the chasm.
    r(ctx, x, 0, w, wall, "#1b2130");
    r(ctx, x, 0, w, 2, "#2a3144");
    r(ctx, x, wall - 2, w, 2, "#0d1119");
    for (let y = wall; y < BRIDGE_H; y += 8) {
      r(ctx, x, y, w, 8, (y / 8) % 2 === 0 ? "#3a2b22" : "#33251d");
      r(ctx, x, y + 7, w, 1, "#221712");
    }
  };
  platform(0, gap.x);
  platform(gap.x + gap.w, BRIDGE_W - gap.x - gap.w);
  // The cut edges crumble a little into the dark.
  for (let y = wall; y < BRIDGE_H; y += 3) {
    px(ctx, gap.x - 1, y, "#16100c");
    px(ctx, gap.x + gap.w, y + 1, "#16100c");
  }
  // The bridge: planks with gaps, two ropes, posts at both ends.
  const sway = Math.floor(t * 1.5) % 2;
  for (let x = gap.x - 4; x < gap.x + gap.w + 4; x += 6) {
    const dip = Math.round(Math.sin(((x - gap.x) / gap.w) * Math.PI) * 2) + (x % 12 === 0 ? sway : 0);
    r(ctx, x, band.y + 4 + dip, 5, band.h - 8, (x / 6) % 2 === 0 ? "#4a372a" : "#423023");
    r(ctx, x, band.y + 4 + dip, 5, 1, "#5c4634");
  }
  for (const ropeY of [band.y + 1, band.y + band.h - 2]) {
    for (let x = gap.x - 6; x < gap.x + gap.w + 6; x += 2) {
      const dip = Math.round(Math.sin(((x - gap.x) / gap.w) * Math.PI) * 2);
      px(ctx, x, ropeY + dip + (x % 4 === 0 ? sway : 0), "#6e5a40");
    }
  }
  for (const postX of [gap.x - 6, gap.x + gap.w + 4]) {
    r(ctx, postX, band.y - 2, 2, band.h + 4, "#5c4634");
    r(ctx, postX, band.y - 2, 1, band.h + 4, "#6e5a40");
  }
  drawFloorDoor(ctx, t, near === "elevator", 16, wall);
  // The plaque on the right platform's wall.
  r(ctx, 180, 22, 28, 20, near === "plaque" ? "#8a6f33" : "#6e5a28");
  r(ctx, 181, 23, 26, 18, "#2a2213");
  drawText(ctx, "THE", 187, 25, C.brass);
  drawText(ctx, "BRIDGE", 183, 31, C.brass);
  px(ctx, 182, 24, C.brass);
  px(ctx, 206, 40, C.brass);
  // The LOG 002 console.
  const cx = 198;
  const cy = 74;
  r(ctx, cx, cy, 20, 18, "#151a25");
  r(ctx, cx + 1, cy + 1, 18, 16, "#283042");
  r(ctx, cx + 2, cy + 3, 16, 8, "#020803");
  const blink = Math.floor(t * 2) % 2 === 0;
  drawText(ctx, "002", cx + 4, cy + 4, blink || read ? C.g1 : C.g4);
  px(ctx, cx + 16, cy + 14, near === "log2" ? C.amber : C.g2);
}

/** The Breakup garden: grass, a hedge wall, two stones and a tree that minds its business. */
export function drawGarden(ctx: Ctx, t: number, near: string | null) {
  const wall = 44;
  // Hedge wall, trimmed square.
  r(ctx, 0, 0, GARDEN_W, wall, "#16281a");
  r(ctx, 0, 0, GARDEN_W, 2, "#21381f");
  for (let i = 0; i < 160; i++) {
    const hx = Math.floor(rand(i * 3 + 1) * GARDEN_W);
    const hy = 2 + Math.floor(rand(i * 3 + 2) * (wall - 6));
    px(ctx, hx, hy, rand(i * 3 + 3) > 0.5 ? "#1d3323" : "#122114");
  }
  r(ctx, 0, wall - 2, GARDEN_W, 2, "#0c1710");
  // Grass with mottling and a worn path from the door to the stones.
  for (let y = wall; y < GARDEN_H; y += 4) r(ctx, 0, y, GARDEN_W, 4, (y / 4) % 2 === 0 ? "#2c4027" : "#283b23");
  for (let i = 0; i < 220; i++) {
    const gx = Math.floor(rand(i * 7 + 501) * GARDEN_W);
    const gy = wall + Math.floor(rand(i * 7 + 502) * (GARDEN_H - wall));
    px(ctx, gx, gy, rand(i * 7 + 503) > 0.6 ? "#35502c" : "#213520");
  }
  for (let x = 24; x < 110; x += 3) px(ctx, x, 82 + Math.round(Math.sin(x / 14) * 3), "#3d3a26");
  // A tree in the corner, past its best.
  r(ctx, 164, 24, 4, 44, "#4a372a");
  r(ctx, 150, 10, 32, 20, "#1d3323");
  r(ctx, 156, 6, 20, 8, "#21381f");
  px(ctx, 158, 30, "#8a6f33");
  px(ctx, 172, 14, "#8a6f33");
  // The tall stone and the small stone.
  const s = GARDEN_STONE;
  r(ctx, s.x, s.y - 18, s.w, s.h + 18, near === "stones" ? "#6d7587" : "#5a6170");
  r(ctx, s.x + 1, s.y - 17, s.w - 2, 2, "#767e90");
  r(ctx, s.x, s.y + s.h - 2, s.w, 2, "#3a3f4b");
  drawText(ctx, "2016", s.x + 2, s.y - 13, "#2e3340");
  drawText(ctx, "2018", s.x + 2, s.y - 6, "#2e3340");
  const m = GARDEN_STONE_SMALL;
  r(ctx, m.x, m.y - 8, m.w, m.h + 8, "#515764");
  r(ctx, m.x + 1, m.y - 7, m.w - 2, 1, "#6d7587");
  // A flower that grew back anyway.
  const nod = Math.floor(t) % 2;
  px(ctx, 100, 70 - nod, "#f29a93");
  r(ctx, 100, 71, 1, 4, "#35502c");
}

/** The New Architecture floor: the clean one. Straight lines, steady light, nothing dissolves. */
export function drawCleanFloor(ctx: Ctx, t: number, near: string | null, read: boolean) {
  const wall = 48;
  r(ctx, 0, 0, CLEAN_W, wall, "#273041");
  r(ctx, 0, 0, CLEAN_W, 2, "#343f54");
  for (let x = 44; x < CLEAN_W; x += 36) r(ctx, x, 6, 28, 34, "#202939");
  r(ctx, 0, wall - 2, CLEAN_W, 2, "#121722");
  // Tiles in perfect rows. No two of them disagree.
  for (let y = wall; y < CLEAN_H; y += 10) {
    r(ctx, 0, y, CLEAN_W, 10, (y / 10) % 2 === 0 ? "#38415a" : "#333c53");
    r(ctx, 0, y + 9, CLEAN_W, 1, "#1e2434");
    for (let x = (y / 10) % 2 === 0 ? 0 : 10; x < CLEAN_W; x += 20) r(ctx, x, y + 3, 1, 5, "#262e42");
  }
  drawFloorDoor(ctx, t, near === "elevator", 16, wall);
  // The inscription, set in the wall in steady light.
  const ix = 90;
  drawText(ctx, "0.76", ix + 22, 12, near === "inscription" ? C.cream : "#9aa8cc");
  drawText(ctx, "THE BRIDGE IS GONE", ix, 22, "#5f6d8c");
  drawText(ctx, "WE KEPT A PICTURE", ix + 2, 30, "#5f6d8c");
  // The picture: a small framed photograph of a rope bridge, perfectly level, clear of the words.
  r(ctx, ix + 76, 10, 22, 16, "#6e5a28");
  r(ctx, ix + 77, 11, 20, 14, "#101624");
  for (let x = 0; x < 16; x += 2) px(ctx, ix + 79 + x, 18 + Math.round(Math.sin((x / 16) * Math.PI) * 2), "#6e5a40");
  r(ctx, ix + 79, 14, 1, 8, "#5c4634");
  r(ctx, ix + 94, 14, 1, 8, "#5c4634");
  // The LOG 004 console, dusted and square.
  const cx = 192;
  const cy = 68;
  r(ctx, cx, cy, 22, 18, "#1a2130");
  r(ctx, cx + 1, cy + 1, 20, 16, "#2c3549");
  r(ctx, cx + 3, cy + 4, 16, 8, "#020803");
  const blink = Math.floor(t * 2) % 2 === 0;
  drawText(ctx, "004", cx + 5, cy + 5, blink || read ? C.g1 : C.g4);
  px(ctx, cx + 18, cy + 14, near === "log4" ? C.amber : C.g2);
}
