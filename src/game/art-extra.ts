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

// ---------------------------------------------------------------- the beam-in

/**
 * The beam the cadet arrives in: a pixel column from the top of the room to their feet, bright edges,
 * stripes climbing the column, a ring on the floor and a few sparks. `width` and `glow` (0-1) open and
 * close it (see beamPhase); `t` is seconds.
 */
export function drawBeamIn(g: Ctx, fx: number, fy: number, width: number, glow: number, t: number) {
  if (width <= 0.02) return;
  const x = Math.round(fx);
  const y = Math.round(fy);
  const half = Math.max(1, Math.round(9 * width));
  const tick = Math.floor(t * 14);
  // Body of the column: stripes that climb.
  for (let row = 0; row < y; row += 1) {
    const lit = (row + tick) % 4 < 2;
    g.fillStyle = lit ? `rgba(93,255,138,${0.34 * glow})` : `rgba(22,144,58,${0.26 * glow})`;
    g.fillRect(x - half, row, half * 2, 1);
  }
  // Bright edges and a brighter core near the feet.
  g.fillStyle = `rgba(93,255,138,${0.95 * glow})`;
  g.fillRect(x - half - 1, 0, 1, y);
  g.fillRect(x + half, 0, 1, y);
  const core = Math.max(1, Math.round(3 * width));
  for (let row = Math.max(0, y - 40); row < y; row += 1) {
    g.fillStyle = `rgba(253,250,237,${0.28 * glow * ((row - (y - 40)) / 40)})`;
    g.fillRect(x - core, row, core * 2, 1);
  }
  // The ring on the floor.
  for (let i = 0; i < 3; i += 1) {
    const rw = half + 4 - i * 2;
    g.fillStyle = i === 0 ? `rgba(93,255,138,${0.9 * glow})` : `rgba(47,220,94,${0.5 * glow})`;
    g.fillRect(x - rw, y - 1 + i, rw * 2, 1);
  }
  // Sparks rising inside the column.
  for (let i = 0; i < 9; i += 1) {
    const phase = (t * (0.9 + (i % 3) * 0.35) + i * 0.37) % 1;
    const sx = x - half + 1 + ((i * 7) % Math.max(1, half * 2 - 1));
    const sy = Math.round(y - phase * Math.min(y, 70));
    g.fillStyle = i % 2 ? `rgba(253,250,237,${glow})` : `rgba(93,255,138,${glow})`;
    g.fillRect(sx, sy, 1, 1);
  }
}
