import { drawText } from "@/game/font";
import { FLOOR_TOP, MOON_CRATERS, MOON_DISC, VOID_PAD, WINDOW_RECT, type Rect } from "@/game/room";

/**
 * The simulation around the room. The room is a chunk of a bigger render that was never finished:
 * its edges dither away into a wireframe void, loose pixels drift off, and now and then the frame
 * tears. Everything is drawn at native resolution into small canvases that are built once, so a
 * frame costs a few drawImage calls and a handful of rectangles.
 */

type Ctx = CanvasRenderingContext2D;

const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

/** 0..1, ordered dither threshold for a pixel. */
export function bayer(x: number, y: number): number {
  return ((BAYER[((y % 8) + 8) % 8]?.[((x % 8) + 8) % 8] ?? 0) + 0.5) / 64;
}

/** A stable hash in 0..1 for a pixel, so holes and stars stay put between frames. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, w);
  canvas.height = Math.max(1, h);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available");
  return [canvas, ctx];
}

/**
 * The void around a map: a dim wireframe floor that continues the room's 16 px tile grid and
 * fades out with distance, a few unrendered wireframe blocks, and dead pixels for stars.
 * The canvas covers the map plus a wide margin; `origin` is where map (0,0) sits inside it.
 */
export type VoidKind = "room" | "chamber" | "elevator" | "floor2015" | "floor2018" | "floor2024";

export function buildVoid(mapW: number, mapH: number, kind: VoidKind = "room"): { canvas: HTMLCanvasElement; origin: { x: number; y: number } } {
  const padX = 520;
  const padY = 340;
  const w = mapW + padX * 2;
  const h = mapH + padY * 2;
  const [canvas, ctx] = makeCanvas(w, h);
  ctx.fillStyle = "#04060a";
  ctx.fillRect(0, 0, w, h);

  // The clean floor's render simply ends: no grid, no stubs, no loose pixels. Only the dark.
  if (kind === "floor2024") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(padX + 6, padY + 8, mapW, mapH);
    return { canvas, origin: { x: padX, y: padY } };
  }
  const cx = padX + mapW / 2;
  const cy = padY + mapH / 2;
  const reach = Math.max(mapW, mapH) * 0.42 + 40;

  // How visible the grid is at a point: strong next to the map, gone far away.
  const intensity = (x: number, y: number) => {
    const dx = Math.max(0, Math.abs(x - cx) - mapW / 2);
    const dy = Math.max(0, Math.abs(y - cy) - mapH / 2);
    const d = Math.hypot(dx, dy);
    return Math.max(0, 1 - d / reach);
  };

  const plot = (x: number, y: number, color: string, k: number) => {
    if (bayer(x, y) < k) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  };

  // Grid lines every 16 px, aligned with the map's own tiles.
  const ox = ((padX % 16) + 16) % 16;
  const oy = ((padY % 16) + 16) % 16;
  for (let x = ox; x < w; x += 16) {
    for (let y = 0; y < h; y++) {
      const k = intensity(x, y);
      if (k > 0) plot(x, y, k > 0.7 ? "#0f3a41" : "#0b262c", k * k * 0.8);
    }
  }
  for (let y = oy; y < h; y += 16) {
    for (let x = 0; x < w; x++) {
      const k = intensity(x, y);
      if (k > 0) plot(x, y, k > 0.7 ? "#0f3a41" : "#0b262c", k * k * 0.8);
    }
  }
  // Vertices brighter, like a mesh.
  for (let x = ox; x < w; x += 16) {
    for (let y = oy; y < h; y += 16) {
      const k = intensity(x, y);
      if (k > 0.25 && hash2(x, y, 3) < k * k) {
        ctx.fillStyle = "#1a5f63";
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Unrendered blocks floating out in the void: wireframe boxes in 3/4 view.
  const blocks = [
    { x: -150, y: -70, s: 24 },
    { x: mapW + 110, y: -40, s: 16 },
    { x: -96, y: mapH + 50, s: 16 },
    { x: mapW + 70, y: mapH + 60, s: 32 },
    { x: mapW / 2 - 30, y: -120, s: 12 },
    { x: mapW / 2 + 60, y: mapH + 120, s: 20 },
  ];
  for (const block of blocks) {
    const bx = padX + block.x;
    const by = padY + block.y;
    const s = block.s;
    const top = Math.round(s / 2);
    const k = Math.max(0.3, intensity(bx, by));
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= steps; i++) {
        const x = Math.round(x0 + ((x1 - x0) * i) / Math.max(1, steps));
        const y = Math.round(y0 + ((y1 - y0) * i) / Math.max(1, steps));
        plot(x, y, "#236f66", k);
      }
    };
    line(bx, by + top, bx + s, by + top);
    line(bx, by + top + s, bx + s, by + top + s);
    line(bx, by + top, bx, by + top + s);
    line(bx + s, by + top, bx + s, by + top + s);
    line(bx, by + top, bx + top, by);
    line(bx + s, by + top, bx + s + top, by);
    line(bx + top, by, bx + s + top, by);
    line(bx + s + top, by, bx + s + top, by + s);
    line(bx + s, by + top + s, bx + s + top, by + s);
  }

  // Dead pixels and far stars.
  for (let i = 0; i < 900; i++) {
    const x = Math.floor(hash2(i, 1, 11) * w);
    const y = Math.floor(hash2(i, 2, 11) * h);
    const k = hash2(i, 3, 11);
    ctx.fillStyle = k > 0.97 ? "#ff4fd8" : k > 0.94 ? "#61dafb" : k > 0.6 ? "#1b2a3a" : "#243446";
    ctx.fillRect(x, y, 1, 1);
  }

  // A shadow of the missing world right under the map: the render's footprint.
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fillRect(padX + 6, padY + 8, mapW, mapH);

  // The bridge deck floats free in the void: no building stubs at its edges.
  if (kind !== "floor2015") drawEdgeHints(ctx, padX, padY, mapW, mapH, kind);

  return { canvas, origin: { x: padX, y: padY } };
}

type HintPalette = { wallA: string; wallB: string; wallSeam: string; floorA: string; floorB: string; floorSeam: string; edge: string; wallEnd: number };

const HINTS: Record<VoidKind, HintPalette> = {
  room: { wallA: "#1c2538", wallB: "#161d2d", wallSeam: "#0e1320", floorA: "#47352b", floorB: "#3d2c24", floorSeam: "#251a15", edge: "#2f9a9c", wallEnd: 48 },
  chamber: { wallA: "#2a303b", wallB: "#222731", wallSeam: "#14171d", floorA: "#2b303a", floorB: "#242832", floorSeam: "#14171d", edge: "#2f9a9c", wallEnd: 40 },
  elevator: { wallA: "#2c3344", wallB: "#232a38", wallSeam: "#141820", floorA: "#3a4254", floorB: "#313848", floorSeam: "#1a1e28", edge: "#2f9a9c", wallEnd: 36 },
  floor2015: { wallA: "#1b2130", wallB: "#161b28", wallSeam: "#0d1119", floorA: "#3a2b22", floorB: "#33251d", floorSeam: "#221712", edge: "#2f9a9c", wallEnd: 48 },
  floor2018: { wallA: "#1d3323", wallB: "#16281a", wallSeam: "#0c1710", floorA: "#2c4027", floorB: "#283b23", floorSeam: "#131e10", edge: "#2f9a9c", wallEnd: 44 },
  floor2024: { wallA: "#273041", wallB: "#202939", wallSeam: "#121722", floorA: "#38415a", floorB: "#333c53", floorSeam: "#1e2434", edge: "#2f9a9c", wallEnd: 48 },
};

/**
 * A few pixels of the rest of the building, just past each edge of the map: wall panels above,
 * floorboards at the sides and below, and one doorway frame in the top wall. Each stub is solid
 * where it meets the map, then breaks up in a dither and ends in a thin cyan wireframe line, so
 * it reads as "the next room is being generated" and then turns into the grid.
 * The map's own edge is a finished wall or skirting board, so nothing is drawn under it.
 */
function drawEdgeHints(ctx: CanvasRenderingContext2D, padX: number, padY: number, mapW: number, mapH: number, kind: VoidKind) {
  const pal = HINTS[kind];
  const IN = 0; // the room's own border is finished: hints only start outside it
  const put = (mx: number, my: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(padX + mx, padY + my, 1, 1);
  };
  // A stub is solid up to `reach` px outside, dithered out over the last third of it.
  const draw = (mx: number, my: number, outward: number, reach: number, color: string, seed: number) => {
    if (outward >= reach) return;
    const dither = reach * 0.66;
    const k = outward <= dither ? 1 : 1 - (outward - dither) / (reach - dither);
    if (outward > dither && bayer(mx, my) + (hash2(mx, my, seed) - 0.5) * 0.25 >= k) return;
    put(mx, my, color);
    if (outward >= reach - 2 && hash2(mx, my, seed + 1) < 0.55) put(mx, my, pal.edge);
  };
  const wall = (mx: number, my: number) => {
    const seam = (mx + 8) % 24 === 0;
    return seam ? pal.wallSeam : (Math.floor(mx / 24) + (my < 3 ? 1 : 0)) % 2 === 0 ? pal.wallA : pal.wallB;
  };
  const board = (mx: number, my: number, vertical: boolean) => {
    const a = vertical ? my : mx;
    const b = vertical ? mx : my;
    const row = Math.floor(b / 8);
    if (b % 8 === 0) return pal.floorSeam;
    // Plank ends: a seam at a hashed spot per row.
    if (Math.floor(a / 24 + hash2(row, 7, 4) * 3) !== Math.floor((a - 1) / 24 + hash2(row, 7, 4) * 3)) return pal.floorSeam;
    return row % 2 === 0 ? pal.floorA : pal.floorB;
  };

  // Top: wall panels, in stretches of 24 px.
  for (let seg = 0; seg * 24 < mapW; seg++) {
    if (hash2(seg, 1, 21) > 0.62) continue;
    const reach = 4 + Math.floor(hash2(seg, 2, 21) * 8);
    for (let mx = seg * 24; mx < Math.min(mapW, seg * 24 + 24); mx++) {
      for (let out = -IN; out < reach; out++) draw(mx, -out, Math.max(0, out), reach, wall(mx, out), 31);
    }
  }
  // Bottom: floorboards.
  for (let seg = 0; seg * 32 < mapW; seg++) {
    if (hash2(seg, 3, 22) > 0.6) continue;
    const reach = 5 + Math.floor(hash2(seg, 4, 22) * 8);
    for (let mx = seg * 32; mx < Math.min(mapW, seg * 32 + 32); mx++) {
      for (let out = -IN; out < reach; out++) draw(mx, mapH + out - 1, Math.max(0, out), reach, board(mx, out + mapH, false), 32);
    }
  }
  // Sides: wall panels in the wall's rows, floorboards in the floor's.
  for (const side of [0, 1]) {
    for (let seg = 0; seg * 28 < mapH; seg++) {
      if (hash2(seg, 5 + side, 23) > 0.6) continue;
      const reach = 5 + Math.floor(hash2(seg, 6 + side, 23) * 8);
      for (let my = seg * 28; my < Math.min(mapH, seg * 28 + 28); my++) {
        for (let out = -IN; out < reach; out++) {
          const mx = side === 0 ? -out : mapW + out - 1;
          const color = my < pal.wallEnd ? wall(my, out) : board(mx, my, true);
          draw(mx, my, Math.max(0, out), reach, color, 33 + side);
        }
      }
    }
  }
  // A thin dithered cyan fringe hugging the finished border: where the room stops and the render begins.
  const fringe = (mx: number, my: number, d: number) => {
    if (bayer(mx, my) + (hash2(mx, my, 50) - 0.5) * 0.3 < (1 - d / 4) * 0.7) put(mx, my, d < 2 ? "#2f9a9c" : "#1d6f78");
  };
  for (let d = 1; d <= 3; d++) {
    for (let mx = 0; mx < mapW; mx++) {
      fringe(mx, -d, d);
      fringe(mx, mapH - 1 + d, d);
    }
    for (let my = 0; my < mapH; my++) {
      fringe(-d, my, d);
      fringe(mapW - 1 + d, my, d);
    }
  }
  // A doorway frame in the top wall, half rendered: two posts and a lintel, then nothing.
  if (kind === "room") {
    const left = 104;
    const right = 122;
    const reach = 13;
    for (let out = 0; out < reach; out++) {
      const fadeK = out < 8 ? 1 : 1 - (out - 8) / (reach - 8);
      for (const x of [left, left + 1, right, right + 1]) if (bayer(x, out) < fadeK) put(x, -out - 1, out > reach - 4 ? pal.edge : "#34405c");
    }
    for (let x = left; x <= right + 1; x++) {
      for (const y of [reach - 3, reach - 4]) if (bayer(x, y) < 0.8 && hash2(x, y, 40) < 0.8) put(x, -y - 1, "#34405c");
      if (bayer(x, reach - 2) < 0.5) put(x, -(reach - 2) - 1, pal.edge);
    }
  }
}

/** Dithered fade to the void at the screen's own borders. Built once per screen size. */
export function buildScreenFade(w: number, h: number, cell: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(w, h);
  const band = Math.max(cell * 7, Math.round(Math.min(w, h) * 0.05));
  ctx.fillStyle = "#04060a";
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cell;
      const y = row * cell;
      const d = Math.min(x, y, w - x - cell, h - y - cell);
      if (d >= band) {
        col = Math.max(col, Math.floor((w - band) / cell) - 1);
        continue;
      }
      const k = 1 - Math.max(0, d) / band;
      if (bayer(col, row) + (hash2(col, row, 5) - 0.5) * 0.3 < k * k) ctx.fillRect(x, y, cell, cell);
    }
  }
  return canvas;
}

// ---------------------------------------------------------------- drifting pixels

export type Drifter = { x: number; y: number; vx: number; vy: number; born: number; life: number; color: string; w: number; h: number };

const EDGE_COLOURS = ["#0c1018", "#3d2c24", "#36271f", "#1a2232", "#47352b", "#5dff8a", "#61dafb", "#1f6f73"];

/** A loose pixel breaking off a random point of the map's edge and drifting outward. */
export function spawnDrifter(mapW: number, mapH: number, now: number, random: () => number = Math.random): Drifter {
  const side = Math.floor(random() * 4);
  const along = random();
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  const speed = 2 + random() * 5;
  const drift = (random() - 0.5) * 2;
  if (side === 0) {
    x = along * mapW;
    y = random() * 4;
    vy = -speed;
    vx = drift;
  } else if (side === 1) {
    x = mapW - random() * 4;
    y = along * mapH;
    vx = speed;
    vy = drift;
  } else if (side === 2) {
    x = along * mapW;
    y = mapH - random() * 4;
    vy = speed;
    vx = drift;
  } else {
    x = random() * 4;
    y = along * mapH;
    vx = -speed;
    vy = drift;
  }
  const color = EDGE_COLOURS[Math.floor(random() * EDGE_COLOURS.length)] ?? "#1a2232";
  // One in four is a chunk: bigger, slower, longer-lived, like a piece of floor that came loose.
  const chunk = random() < 0.25;
  if (chunk) {
    vx *= 0.45;
    vy *= 0.45;
  }
  return { x, y, vx, vy, born: now, life: chunk ? 6 + random() * 6 : 3 + random() * 5, color, w: chunk ? 2 + Math.floor(random() * 2) : 1, h: chunk ? 2 : 1 };
}

// ---------------------------------------------------------------- glitches

export type WindowGlitch = {
  kind: "alien" | "tear" | "skip" | "error";
  start: number;
  duration: number;
  /** For "alien": the on-windows in ms from the start, [from, to). Everything else is the normal Moon. */
  flashes?: [number, number][];
  /** For "alien": how many eyes open on the Moon, one or two. */
  eyes?: 1 | 2;
};

const OTHER_KINDS: WindowGlitch["kind"][] = ["tear", "skip", "error"];

/**
 * The Moon flicker: the Moon keeps its exact shape but snaps to green, and one or two small eyes
 * open on it, glance around and shut again. Two or three hard flashes with tiny gaps, all well under
 * a second. Values in ms.
 */
export const ALIEN_FLICKER = {
  first: [55, 75],
  gap: [30, 55],
  main: [85, 115],
  last: [50, 70],
  /** Chance of the third flash. */
  third: 0.65,
  /** Chance the Moon opens two eyes instead of one. */
  twoEyes: 0.6,
  /** Share of window glitches that are the Moon flicker; the rest are a tear, a frame skip or a render error. */
  share: 0.7,
} as const;

const between = (range: readonly [number, number], random: () => number) => Math.round(range[0] + random() * (range[1] - range[0]));

/** Two or three flashes: a short one, the main one (the alien is clearest), and maybe a short last one. */
export function alienFlashes(random: () => number = Math.random): [number, number][] {
  const f = ALIEN_FLICKER;
  const out: [number, number][] = [];
  let at = 0;
  for (const [len, last] of [[f.first, false], [f.main, false], [f.last, true]] as const) {
    if (last && random() >= f.third) break;
    if (out.length) at += between(f.gap, random);
    const d = between(len, random);
    out.push([at, at + d]);
    at += d;
  }
  return out;
}

/** The next window glitch, 10 to 30 seconds after `now` (seconds). Mostly the alien flicker. */
export function nextWindowGlitch(now: number, random: () => number = Math.random): WindowGlitch {
  const start = now + 10 + random() * 20;
  if (random() < ALIEN_FLICKER.share) {
    const flashes = alienFlashes(random);
    const eyes = random() < ALIEN_FLICKER.twoEyes ? 2 : 1;
    return { kind: "alien", start, duration: (flashes[flashes.length - 1]?.[1] ?? 0) / 1000, flashes, eyes };
  }
  return {
    kind: OTHER_KINDS[Math.floor(random() * OTHER_KINDS.length)] ?? "tear",
    start,
    duration: 0.28 + random() * 0.45,
  };
}

/** Which flash is on at `ms`, or -1. */
export function activeFlash(flashes: [number, number][], ms: number): number {
  return flashes.findIndex(([from, to]) => ms >= from && ms < to);
}

/**
 * Where the eyes look on each flash: [pupil dx, pupil dy, open]. First a glance out at the sky, then
 * down into the room (at you), then half shut on the way out.
 */
const GLANCES: [number, number, boolean][] = [
  [1, 0, true],
  [-1, 1, true],
  [0, 1, false],
];

function drawAlienFlicker(g: Ctx, rect: Rect, glitch: WindowGlitch, t: number) {
  const i = activeFlash(glitch.flashes ?? [], t * 1000);
  if (i < 0) return;
  drawMoonAlien(g, rect.x, rect.y, i, glitch.eyes === 1 ? 1 : 2);
}

/**
 * The Moon's alien frame: the Moon goes green in its own exact shape (same disc, same craters,
 * nothing outside it) and one or two small eyes glance. (x, y) is the window's top-left, the origin
 * MOON_DISC is measured from; `flash` picks the glance. Shared by the window and the telescope.
 */
export function drawMoonAlien(g: Ctx, x: number, y: number, flash: number, eyes: 1 | 2) {
  for (const m of MOON_DISC) {
    g.fillStyle = "#7dff9e";
    g.fillRect(x + m.x, y + m.y, m.w, m.h);
  }
  for (const m of MOON_CRATERS) {
    g.fillStyle = "#2fbf68";
    g.fillRect(x + m.x, y + m.y, m.w, m.h);
  }
  // One or two small eyes, 3 x 2 each under a lid line, with a 1 px pupil that moves between flashes.
  const [dx, dy, open] = GLANCES[Math.min(flash, GLANCES.length - 1)] ?? [0, 0, true];
  const spots = eyes === 1 ? [x + 62] : [x + 59, x + 66];
  const ey = y + 11;
  for (const ex of spots) {
    g.fillStyle = "#0b3a1c";
    if (!open) {
      g.fillRect(ex, ey + 1, 3, 1);
      continue;
    }
    // a dark lid line above, the white of the eye, and the pupil
    g.fillRect(ex, ey - 1, 3, 1);
    g.fillStyle = "#f2fff4";
    g.fillRect(ex, ey, 3, 2);
    g.fillStyle = "#061a0d";
    g.fillRect(ex + 1 + dx, ey + Math.max(0, dy), 1, 1);
  }
}

let scratch: [HTMLCanvasElement, Ctx] | null = null;
let held: [HTMLCanvasElement, Ctx] | null = null;
let heldFor = -1;

function scratchFor(w: number, h: number): [HTMLCanvasElement, Ctx] {
  if (!scratch || scratch[0].width !== w || scratch[0].height !== h) scratch = makeCanvas(w, h);
  return scratch;
}

/**
 * Draws a glitch over the window only. `g` is the map canvas with the window already drawn;
 * `t` is seconds since the glitch started. The Moon and the ship are untouched outside a glitch.
 */
export function drawWindowGlitch(g: Ctx, rect: Rect, glitch: WindowGlitch, t: number, frame: number) {
  if (glitch.kind === "alien") {
    drawAlienFlicker(g, rect, glitch, t);
    return;
  }
  const { x, y, w, h } = rect;
  const [buf, b] = scratchFor(w, h);
  b.clearRect(0, 0, w, h);
  b.drawImage(g.canvas, x, y, w, h, 0, 0, w, h);

  if (glitch.kind === "skip") {
    // A frame skip: the window holds an old frame and jumps a pixel.
    if (!held || heldFor !== glitch.start) {
      held = makeCanvas(w, h);
      held[1].drawImage(buf, 0, 0);
      heldFor = glitch.start;
    }
    g.drawImage(held[0], 0, 0, w, h - 1, x, y + 1, w, h - 1);
    g.fillStyle = "#0a1026";
    g.fillRect(x, y, w, 1);
    return;
  }

  if (glitch.kind === "tear") {
    // The Moon tears: horizontal slices slide sideways.
    for (let row = 0; row < h; row += 2) {
      const n = hash2(row, frame >> 1, 21);
      const shift = n > 0.72 ? Math.round((n - 0.72) * 40) * (row % 4 ? 1 : -1) : 0;
      if (shift) g.drawImage(buf, 0, row, w, 2, x + shift, y + row, w, 2);
    }
    g.fillStyle = "rgba(255, 60, 120, 0.35)";
    g.fillRect(x + 50 + ((frame * 3) % 20), y + 4, 16, 1);
    return;
  }

  // "error": the window fails to render for a moment. Missing-texture checks and a label.
  if (frame % 3 === 0) return;
  for (let row = 0; row < h; row += 4) {
    for (let col = 0; col < w; col += 4) {
      if (hash2(col, row, frame >> 2) < 0.55) continue;
      g.fillStyle = ((col + row) / 4) % 2 ? "#ff00d4" : "#0b0b0b";
      g.fillRect(x + col, y + row, 4, 4);
    }
  }
  g.fillStyle = "#0b0b0b";
  g.fillRect(x + 8, y + 12, 66, 9);
  drawText(g, "RENDER ERR", x + 12, y + 14, "#ff4fd8");
}

/** A full-frame RGB-split tear in device pixels. Rare and short. */
export type Tear = { start: number; duration: number; bands: { y: number; h: number; shift: number }[] };

export function nextTear(now: number, viewH: number, random: () => number = Math.random): Tear {
  const count = 1 + Math.floor(random() * 3);
  return {
    start: now + 7 + random() * 9,
    duration: 0.09 + random() * 0.14,
    bands: Array.from({ length: count }, () => ({
      y: random() * viewH,
      h: 2 + random() * 9,
      shift: (random() < 0.5 ? -1 : 1) * (1 + Math.floor(random() * 4)),
    })),
  };
}

let tint: [HTMLCanvasElement, Ctx] | null = null;

/** Draws one tear: each band slides sideways with a red and a cyan ghost. `unit` is one native pixel in device px. */
export function drawTear(ctx: Ctx, tear: Tear, unit: number) {
  const canvas = ctx.canvas;
  const w = canvas.width;
  for (const band of tear.bands) {
    const by = Math.round(band.y);
    const bh = Math.max(1, Math.round(band.h * unit));
    if (!tint || tint[0].width !== w || tint[0].height < bh) tint = makeCanvas(w, Math.max(bh, 64));
    const [buf, t] = tint;
    const shift = Math.round(band.shift * unit);
    t.globalCompositeOperation = "source-over";
    t.clearRect(0, 0, w, buf.height);
    t.drawImage(canvas, 0, by, w, bh, 0, 0, w, bh);
    ctx.drawImage(buf, 0, 0, w, bh, shift, by, w, bh);
    for (const [color, dx] of [["#ff0040", -unit], ["#00e5ff", unit]] as const) {
      t.globalCompositeOperation = "source-over";
      t.clearRect(0, 0, w, buf.height);
      t.drawImage(canvas, 0, by, w, bh, 0, 0, w, bh);
      t.globalCompositeOperation = "multiply";
      t.fillStyle = color;
      t.fillRect(0, 0, w, bh);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.45;
      ctx.drawImage(buf, 0, 0, w, bh, shift + dx, by, w, bh);
      ctx.restore();
    }
  }
}

export { VOID_PAD };

// ---------------------------------------------------------------- moonlight

let moonlight: HTMLCanvasElement | null = null;

/**
 * With the lamp off, moonlight comes in through the window: the wall and frame around it catch a
 * little light, and a patch shaped like the window (four panes, the mullions as shadow) falls on the
 * floor below, slanting off to the left. Built once; drawn with "lighter" so it brightens whatever
 * is underneath. Dithered steps, no blur.
 */
export function moonlightLayer(w: number, h: number): HTMLCanvasElement {
  if (moonlight && moonlight.width === w && moonlight.height === h) return moonlight;
  const [canvas, g] = makeCanvas(w, h);
  const win = WINDOW_RECT;
  // Wall and frame: light falls off with distance from the window, in dithered steps.
  for (let y = 0; y < FLOOR_TOP + 2; y++) {
    for (let x = win.x - 16; x < win.x + win.w + 16; x++) {
      if (x < 0 || x >= w) continue;
      if (x >= win.x && x < win.x + win.w && y >= win.y && y < win.y + win.h) continue;
      const ddx = Math.max(win.x - x, 0, x - (win.x + win.w - 1));
      const ddy = Math.max(win.y - y, 0, y - (win.y + win.h - 1));
      const d = Math.hypot(ddx, ddy * 1.2);
      if (d > 14) continue;
      const k = 1 - d / 14;
      if (bayer(x, y) < k * 0.95) {
        g.fillStyle = k > 0.6 ? "#2a3452" : k > 0.3 ? "#1c2440" : "#121a30";
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  // Floor: the window's shape thrown down and to the left, fading with distance from the wall.
  const depth = 46;
  for (let fy = 0; fy < depth; fy++) {
    const y = FLOOR_TOP + fy;
    const shift = Math.round(fy * 0.55);
    const k = 1 - fy / depth;
    for (let u = 0; u < win.w; u++) {
      // mullion shadows: the vertical bar in the middle, and a horizontal band halfway down
      if (Math.abs(u - win.w / 2) < 1.5) continue;
      if (Math.abs(fy - depth * 0.45) < 1.5) continue;
      const x = win.x + u - shift - 6;
      if (x < 0 || x >= w) continue;
      const edge = Math.min(u, win.w - 1 - u) < 3 ? 0.6 : 1;
      if (bayer(x, y) < k * 0.8 * edge) {
        g.fillStyle = k > 0.55 ? "#26304c" : "#18203a";
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  moonlight = canvas;
  return canvas;
}


let moonScratch: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;
let shadowScratch: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;

/** Something that stands in the moonlight: its footprint on the floor, and how far its shadow reaches. */
export type MoonBlocker = { rect: Rect; length: number };

/**
 * Draws the moonlight onto the room the way light behaves: onto the wall and the floor, before the
 * furniture and the cadet go on top of it. Whatever stands in the beam (the cadet, the cat, the
 * beanbag) blocks it and throws a hard-edged, pixel-stepped shadow away from the window; the shadow
 * is dark only where the beam would have fallen, so it reads as light taken away, not paint.
 */
export function drawMoonlight(g: Ctx, w: number, h: number, blockers: MoonBlocker[]) {
  if (!moonScratch) moonScratch = makeCanvas(w, h);
  if (!shadowScratch) shadowScratch = makeCanvas(w, h);
  const [lightCanvas, lg] = moonScratch;
  const [shadowCanvas, sg] = shadowScratch;
  const beam = moonlightLayer(w, h);
  const win = WINDOW_RECT;
  const sx = win.x + win.w / 2;
  const sy = win.y + win.h;
  lg.globalCompositeOperation = "source-over";
  lg.clearRect(0, 0, w, h);
  lg.drawImage(beam, 0, 0);
  sg.globalCompositeOperation = "source-over";
  sg.clearRect(0, 0, w, h);
  sg.fillStyle = "#000";
  for (const blocker of blockers) {
    const { rect } = blocker;
    const dx = rect.x + rect.w / 2 - sx;
    const dy = rect.y + rect.h / 2 - sy;
    const len = Math.max(1, Math.hypot(dx, dy));
    for (let step = 0; step <= blocker.length; step++) {
      sg.fillRect(Math.round(rect.x + (dx / len) * step), Math.round(rect.y + (dy / len) * step), rect.w, rect.h);
    }
  }
  // The beam, minus everything in its way.
  lg.globalCompositeOperation = "destination-out";
  lg.drawImage(shadowCanvas, 0, 0);
  lg.globalCompositeOperation = "source-over";
  g.globalCompositeOperation = "lighter";
  g.drawImage(lightCanvas, 0, 0);
  g.globalCompositeOperation = "source-over";
  // The shadow itself: dark, but only on the pixels the beam would have lit.
  sg.globalCompositeOperation = "source-in";
  sg.fillStyle = "rgba(2, 3, 10, 0.7)";
  sg.fillRect(0, 0, w, h);
  sg.globalCompositeOperation = "destination-in";
  sg.drawImage(beam, 0, 0);
  sg.globalCompositeOperation = "source-over";
  g.drawImage(shadowCanvas, 0, 0);
}
