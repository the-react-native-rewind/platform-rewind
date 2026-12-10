import { C, cabinet, px, r, rand } from "@/game/art";
import { drawText, textWidth } from "@/game/font";
import { CHAMBER_H, CHAMBER_W, HATCH, HOLE_RECT } from "@/game/room";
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

/** The hidden chamber: a ladder up, an old console with LOG 000, and a bulb. */
export function drawChamber(ctx: Ctx, t: number, near: string | null, read: boolean) {
  const base = chamberStatic();
  if (base) ctx.drawImage(base, 0, 0);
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
}

// ---------------------------------------------------------------- the hole under the beanbag


/** Colours that are in no palette of the room. They cycle through the rings of the hole. */
const MAGIC = ["#ff3fb4", "#a33cff", "#3c6bff", "#18d8ff", "#2dffb0", "#c6ff3a", "#ffd23c", "#ff7a3c"];

/**
 * A hole in the floor, glowing with shifting colours: stepped rings whose palette index rolls with
 * time, a few sparks rising out of it and a faint coloured light on the boards around. With reduced
 * motion the colours hold still.
 */
export function drawHole(ctx: Ctx, t: number, still: boolean) {
  const { x, y, w, h } = HOLE_RECT;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const phase = still ? 0 : Math.floor(t * 8);
  // Light on the floor around it, tinted by the colour at the rim, breathing in steps.
  const rim = MAGIC[phase % MAGIC.length] ?? "#ff3fb4";
  const breath = still ? 0 : (Math.floor(t * 4) % 3) * 0.04;
  ctx.fillStyle = rim;
  ctx.globalAlpha = 0.14 + breath;
  ctx.fillRect(x - 5, y - 3, w + 10, h + 6);
  ctx.globalAlpha = 0.1 + breath;
  ctx.fillRect(x - 9, y - 1, w + 18, h + 2);
  ctx.globalAlpha = 0.06 + breath / 2;
  ctx.fillRect(x - 13, y + 1, w + 26, h - 2);
  ctx.globalAlpha = 1;
  // Broken floor edge, then the dark lip.
  r(ctx, x - 1, y, w + 2, h, "#120c09");
  r(ctx, x, y - 1, w, 1, "#120c09");
  r(ctx, x, y + h, w, 1, "#120c09");
  px(ctx, x - 1, y + 2, "#47352b");
  px(ctx, x + w, y + h - 3, "#47352b");
  // Rings: an ellipse drawn as stepped rows, outside in.
  const rows = h;
  for (let ry = 0; ry < rows; ry++) {
    const dy = (ry + 0.5 - rows / 2) / (rows / 2);
    const half = Math.sqrt(Math.max(0, 1 - dy * dy)) * (w / 2);
    for (let rx = -Math.floor(half); rx < Math.ceil(half); rx++) {
      const d = Math.hypot(rx / (w / 2), dy);
      const ring = Math.floor(d * 5);
      const wobble = still ? 0 : Math.floor(Math.sin(t * 2 + rx * 0.4 + ry * 0.5) * 0.8 + 0.8);
      const colour = d > 0.82 ? "#1d1233" : MAGIC[(ring + phase + wobble) % MAGIC.length];
      px(ctx, Math.round(cx + rx), y + ry, colour ?? "#ff3fb4");
    }
  }
  // Bright core.
  px(ctx, Math.round(cx), Math.round(cy), "#ffffff");
  px(ctx, Math.round(cx) + 1, Math.round(cy), MAGIC[(phase + 3) % MAGIC.length] ?? "#fff");
  // Sparks drifting up out of it.
  if (!still) {
    for (let i = 0; i < 10; i++) {
      const life = (t * 0.9 + i * 0.29) % 1;
      const sx = Math.round(cx + Math.sin(i * 2.3 + Math.floor(t * 0.9 + i * 0.29)) * (w / 2 - 3));
      const sy = Math.round(cy - life * 20);
      ctx.globalAlpha = 1 - life;
      px(ctx, sx, sy, MAGIC[(i + phase) % MAGIC.length] ?? "#fff");
    }
    ctx.globalAlpha = 1;
  }
}
