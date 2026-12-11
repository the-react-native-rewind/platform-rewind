import { drawText, textWidth } from "@/game/font";
import { FLOOR_TOP, MOON_CRATERS, MOON_DISC, ROOM_H, ROOM_W } from "@/game/room";

/**
 * Every sprite in the room, drawn in code from rectangles at native resolution.
 * Nothing here is downloaded or generated: change a number, change the pixel.
 */
export const C = {
  void: "#05070a",
  wallTop: "#121826",
  wall: "#1a2232",
  wallPanel: "#1f2940",
  wallDark: "#141b29",
  trim: "#0c1018",
  floorA: "#3d2c24",
  floorB: "#36271f",
  floorSeam: "#271c17",
  floorHi: "#47352b",
  rugA: "#173b3a",
  rugB: "#1f4c48",
  rugEdge: "#0f2a29",
  metal: "#3b455b",
  metalHi: "#5a6884",
  metalLo: "#283042",
  metalDark: "#151a25",
  g1: "#5dff8a",
  g2: "#2fdc5e",
  g3: "#16903a",
  g4: "#0b4a1f",
  g5: "#05200e",
  lime: "#c1ff0b",
  limeLo: "#7fa806",
  cream: "#fdfaed",
  violet: "#1f0e3f",
  violet2: "#3b2273",
  cyan: "#61dafb",
  skin: "#f6cfae",
  skinLo: "#e0a684",
  blush: "#f29a93",
  hair: "#3b2419",
  hairHi: "#5a3a28",
  hoodie: "#ff7a33",
  hoodieLo: "#d4561c",
  pants: "#2e3654",
  shoe: "#121419",
  ink: "#16111c",
  white: "#f4f1e8",
  wood: "#7a4f33",
  woodHi: "#966540",
  woodLo: "#553620",
  card: "#b98a52",
  cardHi: "#d3a66d",
  cardLo: "#8b6438",
  leaf: "#3f9150",
  leafHi: "#68be6c",
  leafLo: "#2a6a38",
  pot: "#c4643c",
  potLo: "#8e4427",
  cat: "#a0a6b4",
  catLo: "#717787",
  catHi: "#cfd4de",
  catPink: "#f4a3b6",
  cork: "#a97746",
  corkLo: "#87592f",
  paper: "#eee6d0",
  paperLo: "#cfc4a8",
  red: "#ff4f4f",
  amber: "#ffc23d",
  sky: "#0a1026",
  star: "#e3ebff",
  moon: "#dcd6c1",
  moonLo: "#b8b19a",
  brass: "#c9973c",
  brassLo: "#8f6722",
  lamp: "#ffd88a",
};

type Ctx = CanvasRenderingContext2D;

export function r(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

export function px(ctx: Ctx, x: number, y: number, color: string) {
  r(ctx, x, y, 1, 1, color);
}

/** A fixed pseudo-random sequence, so the stars and the glyphs stay put between frames. */
export function rand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ---------------------------------------------------------------- room shell

export function drawShell(ctx: Ctx) {
  r(ctx, 0, 0, ROOM_W, ROOM_H, C.void);

  // Floor planks: 8 px rows, staggered joints.
  for (let row = 0; row * 8 + FLOOR_TOP < ROOM_H; row++) {
    const y = FLOOR_TOP + row * 8;
    r(ctx, 0, y, ROOM_W, 8, row % 2 ? C.floorA : C.floorB);
    r(ctx, 0, y, ROOM_W, 1, C.floorHi);
    r(ctx, 0, y + 7, ROOM_W, 1, C.floorSeam);
    const offset = (row * 37) % 48;
    for (let x = offset; x < ROOM_W; x += 48) r(ctx, x, y + 1, 1, 6, C.floorSeam);
    for (let i = 0; i < 6; i++) {
      const gx = Math.floor(rand(row * 13 + i) * ROOM_W);
      r(ctx, gx, y + 3 + (i % 3), 3, 1, row % 2 ? C.floorB : C.floorA);
    }
  }

  // Back wall with panels and a skirting board.
  r(ctx, 0, 0, ROOM_W, FLOOR_TOP, C.wall);
  r(ctx, 0, 0, ROOM_W, 3, C.wallTop);
  for (let x = 4; x < ROOM_W; x += 32) {
    r(ctx, x, 6, 28, 34, C.wallPanel);
    r(ctx, x, 6, 28, 1, C.wallDark);
    r(ctx, x, 6, 1, 34, C.wallDark);
  }
  r(ctx, 0, 42, ROOM_W, 6, C.trim);
  r(ctx, 0, 42, ROOM_W, 1, C.metalLo);

  // Side walls and the front edge, with the doorway in the middle. The border is a finished frame
  // on all four sides: wall posts at the sides, a skirting board along the front, a crisp outline.
  r(ctx, 0, 0, 6, ROOM_H, C.trim);
  r(ctx, ROOM_W - 6, 0, 6, ROOM_H, C.trim);
  r(ctx, 6, 0, 1, ROOM_H, C.wallDark);
  r(ctx, ROOM_W - 7, 0, 1, ROOM_H, C.wallDark);
  r(ctx, 1, 0, 1, ROOM_H, C.metalLo);
  r(ctx, ROOM_W - 6, 0, 1, ROOM_H, C.metalLo);
  // Front skirting: 7 px board with a lit top edge, a groove and a shadow line.
  const DOOR_L = 172;
  const DOOR_R = 212;
  for (const [x0, x1] of [[0, DOOR_L], [DOOR_R, ROOM_W]] as const) {
    r(ctx, x0, ROOM_H - 7, x1 - x0, 7, C.trim);
    r(ctx, x0, ROOM_H - 7, x1 - x0, 1, C.metalHi);
    r(ctx, x0, ROOM_H - 6, x1 - x0, 1, C.metalLo);
    r(ctx, x0, ROOM_H - 3, x1 - x0, 1, C.wallDark);
  }
  // The doorway: a threshold with a mat, framed by two posts.
  r(ctx, DOOR_L, ROOM_H - 7, DOOR_R - DOOR_L, 7, C.floorSeam);
  r(ctx, DOOR_L + 3, ROOM_H - 6, DOOR_R - DOOR_L - 6, 4, "#2b3f3c");
  for (let k = DOOR_L + 3; k < DOOR_R - 3; k += 2) px(ctx, k, ROOM_H - 5, "#3a5652");
  r(ctx, DOOR_L - 2, ROOM_H - 9, 3, 9, C.metal);
  r(ctx, DOOR_R - 1, ROOM_H - 9, 3, 9, C.metal);
  r(ctx, DOOR_L - 2, ROOM_H - 9, 3, 1, C.metalHi);
  r(ctx, DOOR_R - 1, ROOM_H - 9, 3, 1, C.metalHi);
  // Wall posts meet the skirting with a bolt in each corner.
  for (const [bx, by] of [[3, 3], [ROOM_W - 4, 3], [3, ROOM_H - 4], [ROOM_W - 4, ROOM_H - 4]] as const) px(ctx, bx, by, C.metalHi);
  // Crisp outline all the way round.
  r(ctx, 0, 0, ROOM_W, 1, C.ink);
  r(ctx, 0, ROOM_H - 1, ROOM_W, 1, C.ink);
  r(ctx, 0, 0, 1, ROOM_H, C.ink);
  r(ctx, ROOM_W - 1, 0, 1, ROOM_H, C.ink);
}

/** Where the rug lies. The cat sleeps on its top half; the name is crocheted into the bottom half. */
export const RUG = { x: 134, y: 114, w: 116, h: 72 };

/**
 * One crochet stitch per font pixel: a small V of yarn, lit on the left and shaded on the right,
 * so the lettering reads as worked into the rug rather than printed on it.
 */
function stitchText(ctx: Ctx, text: string, x: number, y: number, size: number, yarn: string, yarnHi: string, yarnLo: string) {
  const glyph = document.createElement("canvas");
  const w = textWidth(text);
  glyph.width = w;
  glyph.height = 5;
  const gctx = glyph.getContext("2d");
  if (!gctx) return;
  drawText(gctx, text, 0, 0, "#fff");
  const data = gctx.getImageData(0, 0, w, 5).data;
  for (let gy = 0; gy < 5; gy++) {
    for (let gx = 0; gx < w; gx++) {
      if ((data[(gy * w + gx) * 4 + 3] ?? 0) < 128) continue;
      const sx = x + gx * size;
      const sy = y + gy * size;
      r(ctx, sx, sy, size, size, yarn);
      // The V: a lit left leg, a shaded right leg, a dark eye at the bottom.
      px(ctx, sx, sy, yarnHi);
      if (size > 2) px(ctx, sx + 1, sy + 1, yarnHi);
      px(ctx, sx + size - 1, sy, yarnLo);
      if (size > 2) px(ctx, sx + size - 2, sy + 1, yarnLo);
      if ((gx + gy) % 2 === 0) px(ctx, sx + Math.floor(size / 2), sy + size - 1, yarnLo);
    }
  }
}

let rugCache: HTMLCanvasElement | null = null;

/** A crocheted rug: rows of yarn, a scalloped border, a woven cassette and THE PLATFORM REWIND. */
export function drawRug(ctx: Ctx) {
  const { x, y, w, h } = RUG;
  if (!rugCache) {
    const canvas = document.createElement("canvas");
    canvas.width = w + 4;
    canvas.height = h + 4;
    const g = canvas.getContext("2d");
    if (!g) return;
    const o = 2;
    // Base and rows of yarn: every other row a shade darker, with a stitch texture.
    r(g, o, o, w, h, C.rugEdge);
    for (let row = 0; row < h - 4; row++) {
      const yy = o + 2 + row;
      r(g, o + 2, yy, w - 4, 1, row % 3 === 0 ? C.rugA : C.rugB);
      for (let k = (row % 2) * 2; k < w - 4; k += 4) px(g, o + 2 + k, yy, row % 3 === 0 ? "#123432" : "#1a423f");
    }
    // A cream band around the field, worked by hand: every stitch sits a pixel up or down from its
    // neighbour, with the odd knot and dropped stitch, so the line wobbles like real crochet.
    const wob = (k: number, side: number) => Math.round(Math.sin(k * 0.37 + side * 1.7) * 0.8 + (rand(k * 7 + side * 131) - 0.5) * 1.5);
    const stitch = (sx: number, sy: number, k: number, horizontal: boolean) => {
      const lit = k % 3 === 0 ? "#fffaf0" : k % 2 ? C.paper : C.paperLo;
      const shade = k % 3 === 2 ? "#b9ad8e" : C.paperLo;
      if (horizontal) {
        px(g, sx, sy, lit);
        px(g, sx, sy + 1, shade);
      } else {
        px(g, sx, sy, lit);
        px(g, sx + 1, sy, shade);
      }
    };
    for (let k = 2; k < w - 14; k++) {
      if (rand(k * 3 + 1) > 0.97) continue; // a dropped stitch
      const knot = rand(k * 5 + 2) > 0.955 ? -1 : 0;
      stitch(o + 6 + k, o + 6 + wob(k, 0) + knot, k, true);
      stitch(o + 6 + k, o + h - 8 + wob(k, 1), k + 1, true);
    }
    for (let k = 2; k < h - 14; k++) {
      if (rand(k * 3 + 9) > 0.97) continue;
      const knot = rand(k * 5 + 4) > 0.955 ? -1 : 0;
      stitch(o + 6 + wob(k, 2) + knot, o + 6 + k, k, false);
      stitch(o + w - 8 + wob(k, 3), o + 6 + k, k + 1, false);
    }
    // Rounded corners, each a little different.
    for (const [cx, cy, sx, sy, n] of [
      [o + 6, o + 6, 1, 1, 0],
      [o + w - 7, o + 6, -1, 1, 1],
      [o + 6, o + h - 7, 1, -1, 2],
      [o + w - 7, o + h - 7, -1, -1, 3],
    ] as const) {
      px(g, cx + sx, cy + sy * (1 + (n % 2)), C.paper);
      px(g, cx + sx * 2, cy + sy, C.paperLo);
      px(g, cx, cy + sy * 2, "#fffaf0");
    }
    // Scalloped edge: little yarn loops all round.
    for (let k = 0; k < w; k += 4) {
      r(g, o + k + 1, o - 2, 2, 2, C.rugEdge);
      r(g, o + k + 1, o + h, 2, 2, C.rugEdge);
      px(g, o + k + 1, o - 2, C.rugB);
      px(g, o + k + 2, o + h + 1, C.rugB);
    }
    for (let k = 0; k < h; k += 4) {
      r(g, o - 2, o + k + 1, 2, 2, C.rugEdge);
      r(g, o + w, o + k + 1, 2, 2, C.rugEdge);
    }
    // A small alien, crocheted in the rug's own yarns so it sits in the weave and does not steal the show.
    const ALIEN = [
      "...o........o...",
      "....#......#....",
      "....#......#....",
      "...##########...",
      "..############..",
      ".##############.",
      ".##eee####eee##.",
      ".###eee##eee###.",
      "..############..",
      "...##########...",
      "....###mm###....",
      ".....######.....",
    ];
    const ax = o + 77;
    const ay = o + 10;
    ALIEN.forEach((row, yy) => {
      for (let xx = 0; xx < row.length; xx++) {
        const ch = row[xx];
        if (ch === ".") continue;
        // Outline pass first: a one-pixel shadow of the yarn so the head lifts a little off the weave.
        px(g, ax + xx + 1, ay + yy + 1, C.rugEdge);
      }
    });
    ALIEN.forEach((row, yy) => {
      for (let xx = 0; xx < row.length; xx++) {
        const ch = row[xx];
        if (ch === ".") continue;
        const col = ch === "e" ? C.rugEdge : ch === "m" ? "#2a5c56" : ch === "o" ? "#7fb3a7" : (xx + yy) % 2 ? "#3e7f76" : yy % 3 === 0 ? "#4a8d83" : "#37716a";
        px(g, ax + xx, ay + yy, col);
      }
    });
    // A little highlight on the dome, like a loop catching the light.
    px(g, ax + 5, ay + 4, "#6aa89c");
    px(g, ax + 6, ay + 4, "#6aa89c");

    // The name, in crochet stitches.
    const line1 = "THE PLATFORM";
    const line2 = "REWIND";
    const w1 = textWidth(line1) * 2;
    const w2 = textWidth(line2) * 3;
    stitchText(g, line1, o + Math.floor((w - w1) / 2), o + 34, 2, "#e9e0c6", "#fffaf0", "#b9ad8e");
    stitchText(g, line2, o + Math.floor((w - w2) / 2), o + 47, 3, C.hoodie, "#ffb07a", C.hoodieLo);
    rugCache = canvas;
  }
  ctx.drawImage(rugCache, x - 2, y - 2);
}

/** A cable laid across the floor from the rig to a machine. */
export function drawCables(ctx: Ctx) {
  const path = (points: [number, number][], color: string) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i] ?? [0, 0];
      const [bx, by] = points[i + 1] ?? [0, 0];
      if (ax === bx) r(ctx, ax, Math.min(ay, by), 2, Math.abs(by - ay) + 2, color);
      else r(ctx, Math.min(ax, bx), ay, Math.abs(bx - ax) + 2, 2, color);
    }
  };
  path([[250, 72], [250, 96], [356, 96], [356, 128]], "#101521");
  path([[134, 72], [134, 108], [72, 108], [72, 102]], "#101521");
  path([[72, 108], [72, 136], [32, 136], [32, 146]], "#101521");
}

// ---------------------------------------------------------------- wall pieces

export function drawWindow(ctx: Ctx, t: number) {
  const x = 280;
  const y = 6;
  const w = 82;
  const h = 32;
  r(ctx, x - 3, y - 3, w + 6, h + 7, C.metalDark);
  r(ctx, x, y, w, h, C.sky);
  for (let i = 0; i < 26; i++) {
    const sx = x + 1 + Math.floor(rand(i) * (w - 2));
    const sy = y + 1 + Math.floor(rand(i + 40) * (h - 3));
    const on = rand(i + Math.floor(t * 1.5 + i)) > 0.2;
    if (on) px(ctx, sx, sy, i % 5 === 0 ? C.star : "#7f8bb3");
  }
  // The Moon, and the ship parked behind it.
  for (const m of MOON_DISC) r(ctx, x + m.x, y + m.y, m.w, m.h, C.moon);
  for (const m of MOON_CRATERS) r(ctx, x + m.x, y + m.y, m.w, m.h, C.moonLo);
  const bob = Math.round(Math.sin(t * 1.2));
  r(ctx, x + 66, y + 4 + bob, 12, 2, "#2a3550");
  r(ctx, x + 69, y + 2 + bob, 6, 2, "#3a4870");
  if (Math.floor(t * 2) % 2 === 0) px(ctx, x + 71, y + 6 + bob, C.g1);
  // Mullions and the sill.
  r(ctx, x + w / 2 - 1, y, 2, h, C.metalDark);
  r(ctx, x, y + h / 2 - 1, w, 2, C.metalDark);
  r(ctx, x - 4, y + h + 2, w + 8, 3, C.metalLo);
  r(ctx, x - 4, y + h + 2, w + 8, 1, C.metalHi);
}

export function drawCorkboard(ctx: Ctx, t: number) {
  const x = 22;
  const y = 8;
  r(ctx, x - 2, y - 2, 64, 36, C.woodLo);
  r(ctx, x, y, 60, 32, C.cork);
  for (let i = 0; i < 40; i++) px(ctx, x + Math.floor(rand(i + 90) * 60), y + Math.floor(rand(i + 140) * 32), C.corkLo);
  // A photo of the two Liaisons, as two tiny figures.
  r(ctx, x + 4, y + 4, 16, 14, C.white);
  r(ctx, x + 5, y + 5, 14, 10, "#2d3b5a");
  r(ctx, x + 7, y + 8, 3, 3, C.skin);
  r(ctx, x + 7, y + 7, 3, 1, C.hair);
  r(ctx, x + 6, y + 11, 5, 4, C.lime);
  r(ctx, x + 13, y + 8, 3, 3, C.skin);
  r(ctx, x + 13, y + 7, 3, 1, "#c9a26b");
  r(ctx, x + 12, y + 11, 5, 4, C.cyan);
  // The pinned note with the board's digit.
  r(ctx, x + 26, y + 3, 14, 12, C.paper);
  r(ctx, x + 26, y + 14, 14, 1, C.paperLo);
  drawText(ctx, "4", x + 32, y + 6, C.ink);
  px(ctx, x + 33, y + 3, C.red);
  // A star map with a circled spot.
  r(ctx, x + 44, y + 6, 13, 16, "#13203f");
  for (let i = 0; i < 6; i++) px(ctx, x + 45 + Math.floor(rand(i + 7) * 11), y + 7 + Math.floor(rand(i + 3) * 14), C.star);
  r(ctx, x + 49, y + 12, 4, 1, C.red);
  r(ctx, x + 49, y + 15, 4, 1, C.red);
  r(ctx, x + 48, y + 13, 1, 2, C.red);
  r(ctx, x + 53, y + 13, 1, 2, C.red);
  // Red string from the photo to the note to the map.
  for (let i = 0; i < 10; i++) px(ctx, x + 18 + i, y + 10 - Math.floor(i / 3), C.red);
  for (let i = 0; i < 8; i++) px(ctx, x + 38 + i, y + 8 + Math.floor(i / 2), C.red);
  // A sticky note that flutters when the fan is on.
  const flap = Math.floor(t * 3) % 6 === 0 ? 1 : 0;
  r(ctx, x + 6, y + 21 + flap, 10, 8 - flap, C.amber);
  r(ctx, x + 8, y + 24, 6, 1, C.brassLo);
  r(ctx, x + 22, y + 20, 18, 9, C.paper);
  drawText(ctx, "SHIP", x + 24, y + 22, C.ink);
}

// ---------------------------------------------------------------- the rig

export function drawRig(ctx: Ctx, t: number, near: boolean, linked: boolean) {
  const x = 128;
  // Bezel on the wall.
  r(ctx, x, 1, 128, 44, C.metalDark);
  r(ctx, x + 2, 3, 124, 40, C.metal);
  r(ctx, x + 2, 3, 124, 1, C.metalHi);
  r(ctx, x + 6, 6, 116, 34, C.metalDark);
  drawRigScreen(ctx, t, near, linked);
  for (const sx of [x + 4, x + 122]) {
    px(ctx, sx, 5, C.metalHi);
    px(ctx, sx, 40, C.metalHi);
  }
  // Console on the floor.
  r(ctx, x + 4, 44, 120, 30, C.metalLo);
  r(ctx, x + 4, 44, 120, 8, C.metal);
  r(ctx, x + 4, 44, 120, 1, C.metalHi);
  r(ctx, x + 4, 72, 120, 2, C.metalDark);
  // Keyboard.
  for (let k = 0; k < 14; k++) {
    r(ctx, x + 36 + k * 4, 46, 3, 2, C.metalHi);
    r(ctx, x + 38 + k * 4, 49, 3, 2, C.metalHi);
  }
  // Panel lights.
  for (let i = 0; i < 8; i++) {
    const on = rand(i + Math.floor(t * 3)) > 0.45;
    px(ctx, x + 40 + i * 6, 56, on ? C.g1 : C.g4);
    px(ctx, x + 40 + i * 6, 60, on ? C.g4 : C.amber);
  }
  drawText(ctx, "Q-01", x + 52, 64, C.g3);
  // Qubit tubes, two on each side, the liquid breathing.
  const tubes = [x + 10, x + 22, x + 100, x + 112];
  tubes.forEach((tx, i) => {
    r(ctx, tx - 1, 34, 8, 40, C.metalDark);
    r(ctx, tx, 36, 6, 34, "#0b1a12");
    const level = 14 + Math.round((Math.sin(t * 1.6 + i * 1.3) + 1) * 6);
    r(ctx, tx, 70 - level, 6, level, C.g3);
    r(ctx, tx, 70 - level, 6, 1, C.g1);
    r(ctx, tx + 1, 37, 1, 30, "#8af7ae55");
    const bubbleY = 68 - ((t * 18 + i * 9) % level);
    px(ctx, tx + 3, bubbleY, C.g1);
    r(ctx, tx - 1, 32, 8, 3, C.metalHi);
    r(ctx, tx - 1, 72, 8, 2, C.metalHi);
  });
}

function drawRigScreen(ctx: Ctx, t: number, near: boolean, linked: boolean) {
  const x = 138;
  const y = 8;
  const w = 108;
  const h = 30;
  r(ctx, x, y, w, h, C.g5);
  // Glyph rain inside the big screen.
  for (let col = 0; col < 26; col++) {
    const speed = 10 + rand(col) * 16;
    const head = ((t * speed + rand(col + 9) * 60) % (h + 18)) - 6;
    for (let k = 0; k < 6; k++) {
      const gy = Math.floor(head - k * 3);
      if (gy < 0 || gy > h - 3) continue;
      const shade = k === 0 ? C.g1 : k < 3 ? C.g3 : C.g4;
      const gx = x + 2 + col * 4;
      const bits = Math.floor(rand(col * 7 + Math.floor(gy / 3) + Math.floor(t * 2)) * 8);
      if (bits & 1) px(ctx, gx, y + gy, shade);
      if (bits & 2) px(ctx, gx + 1, y + gy + 1, shade);
      if (bits & 4) px(ctx, gx, y + gy + 2, shade);
      px(ctx, gx + 1, y + gy, shade);
    }
  }
  // The message panel in the middle.
  const label = linked ? "LINE OPEN" : "INCOMING";
  const lw = textWidth(label) + 8;
  const lx = x + Math.floor((w - lw) / 2);
  r(ctx, lx, y + 9, lw, 12, C.g5);
  r(ctx, lx, y + 9, lw, 1, C.g3);
  r(ctx, lx, y + 20, lw, 1, C.g3);
  const blink = Math.floor(t * (near ? 4 : 1.5)) % 2 === 0;
  drawText(ctx, label, lx + 4, y + 12, blink || linked ? C.g1 : C.g3);
  for (let row = 0; row < h; row += 2) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(x, y + row, w, 1);
  }
}

// ---------------------------------------------------------------- floor furniture

export function drawLamp(ctx: Ctx) {
  // A warm pool of light, then the lamp.
  // Stepped ellipse, so the light reads as a pool and not a box.
  ctx.fillStyle = "rgba(255, 216, 138, 0.05)";
  const rows: [number, number][] = [[10, 0], [18, 2], [22, 4], [24, 6], [24, 10], [22, 12], [18, 14], [10, 16]];
  for (const [half, dy] of rows) ctx.fillRect(92 - half, 64 + dy, half * 2, 2);
  r(ctx, 86, 72, 12, 3, C.metalDark);
  r(ctx, 91, 34, 2, 39, C.metalLo);
  r(ctx, 84, 26, 16, 9, C.lamp);
  r(ctx, 84, 26, 16, 1, C.white);
  r(ctx, 85, 34, 14, 1, C.brassLo);
}

/** Spine colours on the shelf, by show: TRNR cyan, TAR lime, The Platform Rewind red. */
const SPINES: { cap: string; lean: number }[] = [
  { cap: "#29b6f6", lean: 0 },
  { cap: "#29b6f6", lean: 0 },
  { cap: "#e74b3c", lean: 0 },
  { cap: "#c6ff00", lean: 0 },
  { cap: "#29b6f6", lean: 0 },
  { cap: "#29b6f6", lean: 1 },
];

/**
 * The tape deck from the old site, in pixels: a cream monitor with a black screen and a lime HUD,
 * a front-loading deck under it, a Platform Rewind sticker, and a wooden shelf of tape spines.
 */
export function drawVcrStation(ctx: Ctx, t: number, near: boolean) {
  const x = 6;
  // The low cabinet.
  r(ctx, x, 100, 42, 26, C.woodLo);
  r(ctx, x, 100, 42, 3, C.woodHi);
  r(ctx, x + 2, 105, 38, 19, C.wood);
  r(ctx, x + 2, 105, 38, 1, C.woodHi);
  r(ctx, x + 19, 108, 4, 1, C.woodLo);

  // The cream monitor.
  const mx = x + 2;
  const my = 66;
  r(ctx, mx, my, 38, 35, "#8f8873");
  r(ctx, mx + 1, my, 36, 34, "#d9d1bb");
  r(ctx, mx + 1, my, 36, 1, "#f2ecdc");
  r(ctx, mx + 3, my + 3, 32, 20, "#b9b29c");
  // Screen: black, with the lime HUD.
  const sx = mx + 4;
  const sy = my + 4;
  r(ctx, sx, sy, 30, 18, "#030403");
  const lime = "#c6ff00";
  const limeLo = "#4d6300";
  // Status dot, top left; the timecode only shows while a tape plays.
  px(ctx, sx + 2, sy + 2, near ? lime : limeLo);
  px(ctx, sx + 3, sy + 2, near ? lime : limeLo);
  if (near) {
    drawText(ctx, "0:04", sx + 14, sy + 2, lime);
    // Playing: two spinning reels and the tape between them.
    const a = Math.floor(t * 6) % 2;
    for (const cx of [sx + 9, sx + 20]) {
      r(ctx, cx - 2, sy + 8, 5, 5, limeLo);
      r(ctx, cx - 1, sy + 9, 3, 3, "#030403");
      px(ctx, cx + (a ? 1 : -1), sy + 10, lime);
      px(ctx, cx, sy + 9 + a * 2, lime);
    }
    r(ctx, sx + 12, sy + 12, 6, 1, lime);
  } else {
    // A lime ring with a play triangle, like the old deck's idle screen.
    const ring = limeLo;
    r(ctx, sx + 12, sy + 4, 6, 1, ring);
    r(ctx, sx + 12, sy + 13, 6, 1, ring);
    r(ctx, sx + 10, sy + 6, 1, 6, ring);
    r(ctx, sx + 19, sy + 6, 1, 6, ring);
    px(ctx, sx + 11, sy + 5, ring);
    px(ctx, sx + 18, sy + 5, ring);
    px(ctx, sx + 11, sy + 12, ring);
    px(ctx, sx + 18, sy + 12, ring);
    const blink = Math.floor(t * 1.2) % 2 === 0;
    const tri = blink ? lime : "#8fb800";
    r(ctx, sx + 14, sy + 6, 1, 6, tri);
    r(ctx, sx + 15, sy + 7, 1, 4, tri);
    r(ctx, sx + 16, sy + 8, 1, 2, tri);
  }
  // Control bar along the bottom of the screen.
  r(ctx, sx, sy + 15, 30, 3, "#071006");
  r(ctx, sx + 2, sy + 16, 26, 1, "#1b2a07");
  r(ctx, sx + 2, sy + 16, near ? 4 + (Math.floor(t * 2) % 20) : 1, 1, lime);
  // The deck under the screen: a dark panel with a front-loading slot.
  r(ctx, mx + 9, my + 25, 20, 8, "#161616");
  r(ctx, mx + 9, my + 25, 20, 1, "#2c2c2c");
  r(ctx, mx + 11, my + 27, 16, 1, "#3d3d3d");
  r(ctx, mx + 11, my + 28, 16, 1, "#050505");
  r(ctx, mx + 11, my + 30, 9, 2, "#0b1d05");
  px(ctx, mx + 12, my + 30, lime);
  for (let k = 0; k < 4; k++) r(ctx, mx + 21 + k * 2, my + 30, 1, 2, "#d9d1bb");
  if (near) {
    // A cassette sliding in, flat, into the slot.
    const inset = Math.floor(t * 4) % 4;
    r(ctx, mx + 12, my + 24 - (3 - inset), 14, 3, "#1c1712");
    r(ctx, mx + 13, my + 24 - (3 - inset), 12, 1, C.cream);
    r(ctx, mx + 13, my + 24 - (3 - inset), 3, 1, "#29b6f6");
  }
  // Vents and the power light.
  for (let k = 0; k < 3; k++) r(ctx, mx + 3, my + 26 + k * 2, 4, 1, "#a39c86");
  px(ctx, mx + 33, my + 29, C.g1);
  px(ctx, mx + 31, my + 29, near ? C.amber : "#6b4b10");
  // The sticker on the top corner, a little crooked.
  r(ctx, mx + 24, my - 3, 13, 6, "#e9dcc0");
  r(ctx, mx + 25, my - 2, 11, 1, "#6a5a40");
  r(ctx, mx + 25, my, 11, 2, "#d9483b");
  px(ctx, mx + 36, my - 3, "#c9b995");

  // The wooden shelf of tapes.
  const bx = x + 44;
  const by = 72;
  r(ctx, bx, by, 20, 54, C.woodLo);
  r(ctx, bx, by, 20, 3, C.woodHi);
  r(ctx, bx + 2, by + 3, 16, 49, "#2a1a0e");
  r(ctx, bx, by + 27, 20, 2, C.wood);
  r(ctx, bx, by + 52, 20, 2, C.woodHi);
  const pulled = near ? Math.floor(t * 0.8) % 5 : -1;
  for (let shelf = 0; shelf < 2; shelf++) {
    const count = shelf === 0 ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const spine = SPINES[(i + shelf * 2) % SPINES.length] ?? { cap: "#29b6f6", lean: 0 };
      const top = by + 6 + shelf * 25;
      const lift = shelf === 0 && i === pulled ? 3 : 0;
      const lean = shelf === 0 && i === 4 ? 1 : 0;
      const lx = bx + 3 + i * 3;
      const body = i % 2 ? "#e9e1cc" : C.cream;
      r(ctx, lx + lean, top - lift, 2, 20, body);
      r(ctx, lx + lean, top - lift, 2, 3, spine.cap);
      px(ctx, lx + lean, top - lift + 6, "#6a5a40");
      px(ctx, lx + lean + 1, top - lift + 9, "#6a5a40");
      px(ctx, lx + lean, top - lift + 12, "#6a5a40");
      if (lift) r(ctx, lx - 1, top + 17, 4, 1, "#140c06");
    }
  }
  // The empty slot on the bottom shelf: one tape is out, being watched.
  r(ctx, bx + 12, by + 31, 4, 20, "#1c120a");
  r(ctx, bx + 13, by + 50, 2, 1, C.lime);
}

export function cabinet(
  ctx: Ctx,
  x: number,
  y: number,
  body: string,
  bodyLo: string,
  screen: string,
  marquee: string,
  marqueeInk: string,
  label: string | string[],
) {
  // A one-word label fits the small marquee; a full name gets a taller marquee, one word per line,
  // and the cabinet's head grows upward to hold it. Nothing pokes past the cabinet.
  const lines = typeof label === "string" ? [label] : label;
  const tall = lines.length > 1;
  const mh = tall ? lines.length * 6 + 3 : 8;
  const lift = mh - 8;
  // Back and sides.
  r(ctx, x, y - lift, 30, 50 + lift, C.ink);
  r(ctx, x + 1, y + 1 - lift, 28, 48 + lift, body);
  r(ctx, x + 1, y + 1 - lift, 3, 48 + lift, bodyLo);
  r(ctx, x + 26, y + 1 - lift, 3, 48 + lift, bodyLo);
  if (tall) {
    // The head that carries the name is a touch wider than the body, like a real cabinet's topper.
    r(ctx, x - 2, y - lift, 34, mh + 5, C.ink);
    r(ctx, x - 1, y + 1 - lift, 32, mh + 3, bodyLo);
  }
  // Marquee.
  const mx = tall ? x : x + 3;
  const mw = tall ? 30 : 24;
  r(ctx, mx, y + 3 - lift, mw, mh, marquee);
  lines.forEach((line, i) => drawText(ctx, line, x + 15 - Math.floor(textWidth(line) / 2), y + 5 - lift + i * 6, marqueeInk));
  // Screen recess.
  r(ctx, x + 4, y + 13, 22, 16, C.ink);
  r(ctx, x + 5, y + 14, 20, 14, screen);
  // Control deck sticks out.
  r(ctx, x - 1, y + 31, 32, 6, bodyLo);
  r(ctx, x - 1, y + 31, 32, 1, body);
  r(ctx, x + 6, y + 31, 2, 3, C.ink);
  r(ctx, x + 5, y + 29, 4, 3, C.red);
  r(ctx, x + 16, y + 33, 3, 2, C.amber);
  r(ctx, x + 21, y + 33, 3, 2, C.cyan);
  // Kick plate and coin door.
  r(ctx, x + 1, y + 38, 28, 11, bodyLo);
  r(ctx, x + 11, y + 40, 8, 6, C.ink);
  px(ctx, x + 13, y + 42, C.amber);
  px(ctx, x + 16, y + 42, C.amber);
}

export function drawTarMachine(ctx: Ctx, t: number, near: boolean) {
  const x = 340;
  const y = 100;
  cabinet(ctx, x, y, "#1d2410", "#11160a", "#070a03", C.lime, C.ink, ["THE", "AGENTIC", "REWIND"]);
  // A small agent face that looks at you when you are near.
  const look = near ? 1 : Math.round(Math.sin(t * 0.8));
  r(ctx, x + 9, y + 16, 12, 9, C.limeLo);
  r(ctx, x + 10, y + 17, 10, 7, "#0d1205");
  r(ctx, x + 12 + look, y + 19, 2, 2, C.lime);
  r(ctx, x + 16 + look, y + 19, 2, 2, C.lime);
  if (Math.floor(t * 2) % 2 === 0) r(ctx, x + 13, y + 22, 4, 1, C.lime);
  r(ctx, x + 14, y + 14, 2, 2, C.lime);
}

export function drawTrnrMachine(ctx: Ctx, t: number, near: boolean) {
  const x = 12;
  const y = 146;
  cabinet(ctx, x, y, C.violet2, C.violet, C.violet, C.cream, C.violet, ["THE", "REACT", "NATIVE", "REWIND"]);
  // An atom: a nucleus and three orbiting electrons.
  const cx = x + 15;
  const cy = y + 21;
  r(ctx, cx - 1, cy - 1, 2, 2, C.cream);
  const speed = near ? 3 : 1.4;
  for (let k = 0; k < 3; k++) {
    const angle = t * speed + (k * Math.PI * 2) / 3;
    const ex = Math.round(cx + Math.cos(angle) * 7);
    const ey = Math.round(cy + Math.sin(angle) * 4 * (k === 1 ? -1 : 1));
    px(ctx, ex, ey, C.cyan);
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    px(ctx, Math.round(cx + Math.cos(a) * 7), Math.round(cy + Math.sin(a) * 4), "#5a3fa0");
  }
}

export function drawTelescope(ctx: Ctx, t: number) {
  const x = 312;
  const y = 50;
  // Tripod.
  for (let i = 0; i < 14; i++) {
    px(ctx, x + 12 - Math.floor(i / 2), y + 10 + i, C.brassLo);
    px(ctx, x + 13 + Math.floor(i / 2), y + 10 + i, C.brassLo);
  }
  r(ctx, x + 12, y + 10, 2, 14, C.brassLo);
  // Tube, aimed at the window.
  for (let i = 0; i < 16; i++) r(ctx, x + 4 + i, y + 14 - Math.floor(i / 2), 3, 3, i > 13 ? C.metalDark : C.brass);
  r(ctx, x + 9, y + 9, 2, 3, C.brassLo);
  const glint = Math.floor(t) % 4 === 0;
  px(ctx, x + 20, y + 7, glint ? C.white : C.brass);
}

/** The purple beanbag. (x, y) is the top-left of its 26 x 20 artwork. */
export function drawBeanbag(ctx: Ctx, x = 274, y = 124) {
  r(ctx, x, y + 4, 26, 16, "#2a1f3d");
  r(ctx, x + 2, y, 22, 8, "#3a2b55");
  r(ctx, x + 4, y + 1, 10, 2, "#4c3a6e");
  r(ctx, x, y + 18, 26, 2, "#1b1428");
}

/** The beanbag's front lip, drawn over a seated cadet so the cadet sits in it, not on it. */
export function drawBeanbagFront(ctx: Ctx, x = 274, y = 124) {
  r(ctx, x, y + 13, 26, 7, "#2a1f3d");
  r(ctx, x + 2, y + 13, 22, 1, "#4c3a6e");
  r(ctx, x, y + 18, 26, 2, "#1b1428");
  px(ctx, x + 6, y + 15, "#3a2b55");
  px(ctx, x + 19, y + 16, "#3a2b55");
}

/** The cadet sitting: knees up, hands on them, a little lower than standing. (fx, fy) is the seat. */
/**
 * The push pose, side on: the body leans into the push, both arms straight out in front, the back
 * leg braced far behind and the front leg bent. The legs shuffle slowly, two frames, as if straining.
 */
export function drawCadetPushing(ctx: Ctx, fx: number, fy: number, dir: 1 | -1, step: number) {
  const x = Math.round(fx);
  const y = Math.round(fy);
  const shuffle = Math.floor(step / 2) % 2;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(x - 7, y - 1, 14, 2);
  const lean = dir; // body one pixel forward, head two
  const parts: Part[] = [
    // back leg, braced behind; front leg under the body
    [x - 1 - dir * (4 + shuffle), y - 4, 3, 3, C.pants],
    [x - 1 + dir * (1 + (1 - shuffle)), y - 5, 3, 4, C.pants],
    // body, leaning
    [x - 5 + lean, y - 11, 10, 7, C.hoodie],
    // both arms out in front, one above the other
    [dir === 1 ? x + 4 : x - 9, y - 10, 6, 2, C.hoodieLo],
    [dir === 1 ? x + 4 : x - 9, y - 7, 6, 2, C.hoodie],
    // head, further forward and a little lower
    [x - 6 + lean * 2, y - 20, 12, 10, C.skin],
  ];
  ctx.fillStyle = C.ink;
  for (const [px0, py0, w, h] of parts) ctx.fillRect(px0 - 1, py0 - 1, w + 2, h + 2);
  for (const [px0, py0, w, h, color] of parts) r(ctx, px0, py0, w, h, color);
  // Shoes: the back one flat on its toe, the front one planted.
  r(ctx, x - 1 - dir * (4 + shuffle), y - 2, 3, 1, C.shoe);
  r(ctx, x - 1 + dir * (1 + (1 - shuffle)) + (dir === 1 ? 0 : -1), y - 2, 4, 1, C.shoe);
  // Hands: two skin pixels at the end of the arms.
  const hx = dir === 1 ? x + 10 : x - 10;
  px(ctx, hx, y - 10, C.skin);
  px(ctx, hx, y - 7, C.skin);
  r(ctx, x - 5 + lean, y - 5, 10, 1, C.hoodieLo);
  // Hair and a squinting, effortful face.
  const hx0 = x + lean * 2;
  const hy = y - 20;
  const back = dir === 1 ? hx0 - 6 : hx0 + 2;
  r(ctx, hx0 - 6, hy, 12, 4, C.hair);
  r(ctx, back, hy + 4, 4, 5, C.hair);
  r(ctx, back + (dir === 1 ? 1 : 0), hy + 1, 4, 1, C.hairHi);
  const eyeX = hx0 + dir * 2 - (dir === 1 ? 0 : 1);
  r(ctx, eyeX, hy + 6, 2, 1, C.ink);
  r(ctx, eyeX + dir * -1, hy + 8, 2, 1, C.blush);
}

export function drawCadetSeated(ctx: Ctx, fx: number, fy: number) {
  const x = Math.round(fx);
  const y = Math.round(fy) + 2;
  drawCadet(ctx, x, y, "down", 0, false);
  // Knees, drawn in front of the torso, and hands resting on them.
  for (const kx of [x - 5, x + 1]) {
    r(ctx, kx - 1, y - 8, 6, 5, C.ink);
    r(ctx, kx, y - 7, 4, 3, C.pants);
    px(ctx, kx, y - 7, "#3d4768");
  }
  r(ctx, x - 6, y - 8, 2, 2, C.skin);
  r(ctx, x + 4, y - 8, 2, 2, C.skin);
}

export function drawCrate(ctx: Ctx, t: number, shards: number[]) {
  const x = 266;
  const y = 168;
  r(ctx, x, y, 36, 28, C.ink);
  r(ctx, x + 1, y + 1, 34, 26, C.woodLo);
  r(ctx, x + 1, y + 1, 34, 6, C.wood);
  r(ctx, x + 1, y + 1, 34, 1, C.woodHi);
  r(ctx, x + 1, y + 7, 34, 1, C.ink);
  // Metal straps.
  r(ctx, x + 6, y + 1, 3, 26, C.metal);
  r(ctx, x + 27, y + 1, 3, 26, C.metal);
  // Six sockets: green when that shard is held.
  for (let i = 0; i < 6; i++) {
    const sx = x + 11 + (i % 3) * 5;
    const sy = y + 11 + Math.floor(i / 3) * 6;
    r(ctx, sx - 1, sy - 1, 5, 5, C.ink);
    const held = shards.includes(i + 1);
    const pulse = held && Math.floor(t * 2 + i) % 3 === 0;
    r(ctx, sx, sy, 3, 3, held ? (pulse ? C.g1 : C.g2) : "#2b2018");
  }
  drawText(ctx, "?", x + 32, y - 7, Math.floor(t * 1.5) % 2 ? C.amber : C.brassLo);
}

export function drawPlant(ctx: Ctx, t: number) {
  const x = 352;
  const y = 176;
  const sway = Math.round(Math.sin(t * 1.3));
  const leaves: [number, number, number, number, string][] = [
    [x + 6, y + 2, 6, 3, C.leafHi],
    [x + 2, y + 6, 6, 3, C.leaf],
    [x + 9, y + 7, 7, 3, C.leaf],
    [x + 4, y + 11, 6, 3, C.leafLo],
    [x + 10, y + 13, 5, 3, C.leafLo],
    [x + 12, y, 5, 3, C.leafHi],
  ];
  r(ctx, x + 8, y + 4, 2, 16, C.leafLo);
  for (const [lx, ly, w, h, color] of leaves) r(ctx, lx + (ly < y + 8 ? sway : 0), ly, w, h, color);
  r(ctx, x + 1, y + 19, 16, 3, C.potLo);
  r(ctx, x + 2, y + 22, 14, 10, C.pot);
  r(ctx, x + 2, y + 22, 14, 1, "#e08156");
  drawText(ctx, "2", x + 8, y + 24, C.cream);
}

export function drawCat(ctx: Ctx, t: number, near: boolean) {
  const x = 178;
  const y = 134;
  // Body loaf.
  r(ctx, x + 1, y + 4, 18, 8, C.ink);
  r(ctx, x + 2, y + 5, 16, 6, C.cat);
  r(ctx, x + 2, y + 5, 16, 1, C.catHi);
  r(ctx, x + 6, y + 7, 3, 1, C.catLo);
  r(ctx, x + 11, y + 7, 3, 1, C.catLo);
  // Tail, which swishes.
  const swish = Math.floor(t * 2) % 4;
  r(ctx, x + 18, y + 8 - (swish === 1 ? 1 : 0), 3, 2, C.catLo);
  r(ctx, x + 20, y + 6 - swish % 2, 2, 3, C.catLo);
  // Head.
  const lift = near ? -2 : 0;
  r(ctx, x - 2, y + 2 + lift, 9, 8, C.ink);
  r(ctx, x - 1, y + 3 + lift, 7, 6, C.cat);
  px(ctx, x - 1, y + 1 + lift, C.ink);
  px(ctx, x, y + 2 + lift, C.cat);
  px(ctx, x + 5, y + 1 + lift, C.ink);
  px(ctx, x + 4, y + 2 + lift, C.cat);
  px(ctx, x, y + 3 + lift, C.catPink);
  px(ctx, x + 4, y + 3 + lift, C.catPink);
  if (near) {
    r(ctx, x, y + 5 + lift, 2, 2, C.g1);
    r(ctx, x + 3, y + 5 + lift, 2, 2, C.g1);
  } else {
    r(ctx, x, y + 6, 2, 1, C.ink);
    r(ctx, x + 3, y + 6, 2, 1, C.ink);
  }
  px(ctx, x + 2, y + 7 + lift, C.catPink);
  // The collar and its tag.
  r(ctx, x - 1, y + 9 + lift, 7, 1, C.red);
  r(ctx, x + 1, y + 10 + lift, 3, 2, C.amber);
  // Sleep marks.
  if (!near) {
    const z = (t * 0.8) % 3;
    const zy = Math.round(y - 2 - z * 4);
    if (z < 2.4) drawText(ctx, "Z", x - 6 + Math.round(z * 2), zy, z < 1.2 ? C.catHi : C.catLo);
  }
}

// ---------------------------------------------------------------- the cadet

export type Facing = "up" | "down" | "left" | "right";

type Part = [number, number, number, number, string];

/** The cadet: big head, orange hoodie. Drawn with a 1 px ink outline so it reads on any floor. */
export function drawCadet(ctx: Ctx, fx: number, fy: number, facing: Facing, step: number, moving: boolean, pushing = false) {
  if (pushing && (facing === "left" || facing === "right")) {
    drawCadetPushing(ctx, fx, fy, facing === "left" ? -1 : 1, step);
    return;
  }
  const x = Math.round(fx);
  const y = Math.round(fy);
  const phase = moving ? Math.floor(step) % 4 : 0;
  const bob = phase === 1 || phase === 3 ? -1 : 0;
  const legA = phase === 1 ? -1 : 0;
  const legB = phase === 3 ? -1 : 0;
  const armA = moving ? (phase === 1 ? 1 : phase === 3 ? -1 : 0) : 0;

  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(x - 6, y - 1, 12, 2);

  const parts: Part[] = [];
  const side = facing === "left" || facing === "right";
  const dir = facing === "left" ? -1 : 1;

  // Legs and shoes.
  if (side) {
    parts.push([x - 2 + (moving ? (phase === 1 ? -2 : phase === 3 ? 2 : 0) : 0), y - 5, 3, 4, C.pants]);
    parts.push([x - 1 + (moving ? (phase === 1 ? 2 : phase === 3 ? -2 : 0) : 0), y - 5, 3, 4, C.pants]);
  } else {
    parts.push([x - 4, y - 5 + legA, 3, 4, C.pants]);
    parts.push([x + 1, y - 5 + legB, 3, 4, C.pants]);
  }
  // Body.
  parts.push([x - 5, y - 11 + bob, 10, 7, C.hoodie]);
  // Arms.
  if (side) {
    parts.push([x - 1 + armA * dir, y - 10 + bob, 3, 5, C.hoodieLo]);
  } else {
    parts.push([x - 7, y - 10 + bob + armA, 2, 5, C.hoodie]);
    parts.push([x + 5, y - 10 + bob - armA, 2, 5, C.hoodie]);
  }
  // Head.
  parts.push([x - 6, y - 21 + bob, 12, 10, C.skin]);

  // Outline pass, then fill pass.
  ctx.fillStyle = C.ink;
  for (const [px0, py0, w, h] of parts) ctx.fillRect(px0 - 1, py0 - 1, w + 2, h + 2);
  for (const [px0, py0, w, h, color] of parts) r(ctx, px0, py0, w, h, color);

  // Shoes.
  if (!side) {
    r(ctx, x - 4, y - 2 + legA, 3, 1, C.shoe);
    r(ctx, x + 1, y - 2 + legB, 3, 1, C.shoe);
  } else {
    r(ctx, x - 2, y - 2, 6, 1, C.shoe);
  }
  // Hoodie shading and strings.
  r(ctx, x - 5, y - 5 + bob, 10, 1, C.hoodieLo);
  if (facing === "down") {
    px(ctx, x - 2, y - 10 + bob, C.white);
    px(ctx, x + 1, y - 10 + bob, C.white);
    px(ctx, x - 2, y - 9 + bob, C.white);
    px(ctx, x + 1, y - 9 + bob, C.white);
    r(ctx, x - 3, y - 7 + bob, 6, 1, C.hoodieLo);
  }
  if (facing === "up") r(ctx, x - 4, y - 11 + bob, 8, 3, C.hoodieLo);

  // Hair and face.
  const hy = y - 21 + bob;
  if (facing === "up") {
    r(ctx, x - 6, hy, 12, 10, C.hair);
    r(ctx, x - 4, hy + 1, 5, 2, C.hairHi);
    px(ctx, x + 1, hy - 1, C.hair);
    px(ctx, x + 2, hy - 2, C.hair);
  } else if (facing === "down") {
    r(ctx, x - 6, hy, 12, 4, C.hair);
    r(ctx, x - 6, hy + 4, 2, 3, C.hair);
    r(ctx, x + 4, hy + 4, 2, 3, C.hair);
    r(ctx, x - 3, hy + 4, 3, 1, C.hair);
    r(ctx, x - 4, hy + 1, 4, 1, C.hairHi);
    px(ctx, x + 1, hy - 1, C.hair);
    px(ctx, x + 2, hy - 2, C.hair);
    r(ctx, x - 4, hy + 5, 2, 3, C.ink);
    r(ctx, x + 2, hy + 5, 2, 3, C.ink);
    px(ctx, x - 4, hy + 5, C.white);
    px(ctx, x + 2, hy + 5, C.white);
    r(ctx, x - 5, hy + 8, 2, 1, C.blush);
    r(ctx, x + 3, hy + 8, 2, 1, C.blush);
    px(ctx, x, hy + 8, C.skinLo);
  } else {
    const back = dir === 1 ? x - 6 : x + 2;
    r(ctx, x - 6, hy, 12, 4, C.hair);
    r(ctx, back, hy + 4, 4, 5, C.hair);
    r(ctx, back + (dir === 1 ? 1 : 0), hy + 1, 4, 1, C.hairHi);
    px(ctx, x - dir, hy - 1, C.hair);
    const eyeX = x + dir * 2 - (dir === 1 ? 0 : 1);
    r(ctx, eyeX, hy + 5, 2, 3, C.ink);
    px(ctx, eyeX + (dir === 1 ? 1 : 0), hy + 5, C.white);
    r(ctx, eyeX + dir * -1, hy + 8, 2, 1, C.blush);
  }
}
