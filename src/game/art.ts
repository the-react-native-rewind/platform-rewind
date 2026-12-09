import { drawText, textWidth } from "@/game/font";
import { FLOOR_TOP, ROOM_H, ROOM_W } from "@/game/room";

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
  sky2: "#0f1838",
  star: "#e3ebff",
  moon: "#dcd6c1",
  moonLo: "#b8b19a",
  brass: "#c9973c",
  brassLo: "#8f6722",
  lamp: "#ffd88a",
};

type Ctx = CanvasRenderingContext2D;

function r(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function px(ctx: Ctx, x: number, y: number, color: string) {
  r(ctx, x, y, 1, 1, color);
}

/** A fixed pseudo-random sequence, so the stars and the glyphs stay put between frames. */
function rand(seed: number): number {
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

  // Side walls and the front edge, with the doorway in the middle.
  r(ctx, 0, FLOOR_TOP, 6, ROOM_H - FLOOR_TOP, C.trim);
  r(ctx, ROOM_W - 6, FLOOR_TOP, 6, ROOM_H - FLOOR_TOP, C.trim);
  r(ctx, 6, FLOOR_TOP, 1, ROOM_H - FLOOR_TOP, C.wallDark);
  r(ctx, ROOM_W - 7, FLOOR_TOP, 1, ROOM_H - FLOOR_TOP, C.wallDark);
  r(ctx, 0, ROOM_H - 6, 172, 6, C.trim);
  r(ctx, 212, ROOM_H - 6, ROOM_W - 212, 6, C.trim);
  r(ctx, 172, ROOM_H - 6, 40, 6, C.floorSeam);
  r(ctx, 174, ROOM_H - 2, 36, 2, "#1a130f");
}

export function drawRug(ctx: Ctx) {
  const x = 140;
  const y = 120;
  const w = 104;
  const h = 56;
  r(ctx, x, y, w, h, C.rugEdge);
  r(ctx, x + 2, y + 2, w - 4, h - 4, C.rugA);
  for (let i = 0; i < 5; i++) r(ctx, x + 6 + i * 2, y + 6 + i * 2, w - 12 - i * 4, h - 12 - i * 4, i % 2 ? C.rugA : C.rugB);
  // A cassette, woven in the middle.
  r(ctx, x + 38, y + 20, 28, 16, C.rugEdge);
  r(ctx, x + 40, y + 22, 24, 12, C.rugB);
  r(ctx, x + 44, y + 26, 4, 4, C.rugEdge);
  r(ctx, x + 56, y + 26, 4, 4, C.rugEdge);
  for (let i = 0; i < w; i += 4) {
    r(ctx, x + i + 1, y - 2, 2, 2, C.rugEdge);
    r(ctx, x + i + 1, y + h, 2, 2, C.rugEdge);
  }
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
  path([[134, 72], [134, 110], [28, 110], [28, 102]], "#101521");
  path([[134, 110], [134, 168], [44, 168], [44, 178]], "#101521");
}

// ---------------------------------------------------------------- wall pieces

export function drawWindow(ctx: Ctx, t: number) {
  const x = 280;
  const y = 6;
  const w = 82;
  const h = 32;
  r(ctx, x - 3, y - 3, w + 6, h + 7, C.metalDark);
  r(ctx, x, y, w, h, C.sky);
  r(ctx, x, y + h - 10, w, 10, C.sky2);
  for (let i = 0; i < 26; i++) {
    const sx = x + 1 + Math.floor(rand(i) * (w - 2));
    const sy = y + 1 + Math.floor(rand(i + 40) * (h - 3));
    const on = rand(i + Math.floor(t * 1.5 + i)) > 0.2;
    if (on) px(ctx, sx, sy, i % 5 === 0 ? C.star : "#7f8bb3");
  }
  // The Moon, and the ship parked behind it.
  r(ctx, x + 58, y + 6, 12, 12, C.moon);
  r(ctx, x + 57, y + 8, 1, 8, C.moon);
  r(ctx, x + 70, y + 8, 1, 8, C.moon);
  r(ctx, x + 60, y + 9, 3, 2, C.moonLo);
  r(ctx, x + 65, y + 13, 2, 2, C.moonLo);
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

export function drawVcrStation(ctx: Ctx, t: number, near: boolean) {
  const x = 6;
  // The stand.
  r(ctx, x, 100, 60, 26, C.woodLo);
  r(ctx, x, 100, 60, 4, C.woodHi);
  r(ctx, x + 2, 106, 56, 18, C.wood);
  r(ctx, x + 2, 106, 56, 1, C.woodHi);
  // The VCR on the shelf.
  r(ctx, x + 5, 110, 36, 10, C.metalDark);
  r(ctx, x + 5, 110, 36, 1, C.metal);
  r(ctx, x + 9, 113, 16, 3, "#05070a");
  const clockOn = Math.floor(t * 1.2) % 2 === 0;
  drawText(ctx, clockOn ? "12:00" : "12 00", x + 26, 112, C.g2);
  // A tape half in the slot when someone is near.
  if (near) r(ctx, x + 10, 111, 14, 2, C.lime);
  // The CRT.
  r(ctx, x + 6, 74, 36, 27, "#c9c2ad");
  r(ctx, x + 6, 74, 36, 1, C.white);
  r(ctx, x + 6, 99, 36, 2, "#8e8774");
  r(ctx, x + 9, 77, 26, 19, "#1b1f2a");
  r(ctx, x + 10, 78, 24, 17, near ? C.g4 : "#13324a");
  for (let i = 0; i < 18; i++) {
    const on = rand(i * 3 + Math.floor(t * 12)) > 0.5;
    if (on) px(ctx, x + 10 + Math.floor(rand(i + Math.floor(t * 10)) * 24), 78 + Math.floor(rand(i * 5) * 17), near ? C.g2 : "#3f6f94");
  }
  if (near) drawText(ctx, "PLAY", x + 15, 84, C.g1);
  r(ctx, x + 37, 80, 3, 3, "#8e8774");
  r(ctx, x + 37, 86, 3, 3, "#8e8774");
  // Rabbit ears.
  for (let i = 0; i < 8; i++) {
    px(ctx, x + 20 - i, 73 - i, C.metalHi);
    px(ctx, x + 26 + i, 73 - i, C.metalHi);
  }
  // A stack of tapes next to the TV.
  const tapes = [C.cream, C.lime, C.hoodie, C.violet2];
  tapes.forEach((color, i) => {
    r(ctx, x + 44, 97 - i * 4, 14, 3, C.ink);
    r(ctx, x + 45, 97 - i * 4, 12, 2, color);
    r(ctx, x + 47, 97 - i * 4, 8, 1, C.white);
  });
}

function cabinet(
  ctx: Ctx,
  x: number,
  y: number,
  body: string,
  bodyLo: string,
  screen: string,
  marquee: string,
  marqueeInk: string,
  label: string,
) {
  // Back and sides.
  r(ctx, x, y, 30, 50, C.ink);
  r(ctx, x + 1, y + 1, 28, 48, body);
  r(ctx, x + 1, y + 1, 3, 48, bodyLo);
  r(ctx, x + 26, y + 1, 3, 48, bodyLo);
  // Marquee.
  r(ctx, x + 3, y + 3, 24, 8, marquee);
  drawText(ctx, label, x + 15 - Math.floor(textWidth(label) / 2), y + 5, marqueeInk);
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
  cabinet(ctx, x, y, "#1d2410", "#11160a", "#070a03", C.lime, C.ink, "TAR");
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
  cabinet(ctx, x, y, C.violet2, C.violet, C.violet, C.cream, C.violet, "RN");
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

export function drawBeanbag(ctx: Ctx) {
  r(ctx, 98, 154, 26, 16, "#2a1f3d");
  r(ctx, 100, 150, 22, 8, "#3a2b55");
  r(ctx, 102, 151, 10, 2, "#4c3a6e");
  r(ctx, 98, 168, 26, 2, "#1b1428");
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
export function drawCadet(ctx: Ctx, fx: number, fy: number, facing: Facing, step: number, moving: boolean) {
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
