import { C, px, r } from "@/game/art";
import { drawText, textWidth } from "@/game/font";

type Ctx = CanvasRenderingContext2D;

/**
 * Neon signs for the two newsletter machines. Each is a small dark panel carrying the full name
 * in the game's 3x5 pixel font, wrapped by neon tubes that poke a few pixels past the panel's
 * frame. The tubes follow the real logos' shapes, simplified to pixels: the React Native Rewind
 * badge is traced from its tilted rounded outline (public/logos/the-react-native-rewind.png,
 * silhouette downsampled to 44 x 30), and The Agentic Rewind keeps its stepped corners and the two
 * bars under the wordmark. The logos' own lettering is never redrawn: the names are set in the
 * game font and the neon only carries the outline.
 */

/** The React Native Rewind badge, 44 x 30: # is a neon tube, o is the dark panel inside it. */
const TRNR_BADGE = [
  "....................................#####...",
  ".............................#######ooooo#..",
  ".....................########oooooooooooo#..",
  "..............#######oooooooooooooooooooo#..",
  ".....#########ooooooooooooooooooooooooooo#..",
  "..###oooooooooooooooooooooooooooooooooooo#..",
  ".#ooooooooooooooooooooooooooooooooooooooo#..",
  "#oooooooooooooooooooooooooooooooooooooooo#..",
  "#oooooooooooooooooooooooooooooooooooooooo#..",
  "#ooooooooooooooooooooooooooooooooooooooooo#.",
  ".#oooooooooooooooooooooooooooooooooooooooo#.",
  ".#oooooooooooooooooooooooooooooooooooooooo#.",
  ".#ooooooooooooooooooooooooooooooooooooooooo#",
  "#oooooooooooooooooooooooooooooooooooooooooo#",
  "#oooooooooooooooooooooooooooooooooooooooooo#",
  "#oooooooooooooooooooooooooooooooooooooooooo#",
  "#oooooooooooooooooooooooooooooooooooooooooo#",
  "#oooooooooooooooooooooooooooooooooooooooooo#",
  "#oooooooooooooooooooooooooooooooooooooooooo#",
  "#ooooooooooooooooooooooooooooooooooooooooo#.",
  "#ooooooooooooooooooooooooooooooooooooooooo#.",
  "#ooooooooooooooooooooooooooooooooooooooooo#.",
  "#oooooooooooooooooooooooooooooooooooooooo#..",
  "#ooooooooooooooooooooooooooooooooooooooo#...",
  "#ooooooooooooooooooooooooooooooooooooo##....",
  "#oooooooooooooooooooooooooooo#########......",
  "#oooooooooooooooooo#oo#######...............",
  "#ooooooooooooo#####.##......................",
  ".#ooo#oo######..............................",
  ".####.##....................................",
];

function glow(ctx: Ctx, x: number, y: number, color: string, alpha: number) {
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.globalAlpha = alpha * 0.5;
  ctx.fillRect(x - 2, y, 5, 1);
  ctx.fillRect(x, y - 2, 1, 5);
  ctx.globalAlpha = 1;
}

function tubes(ctx: Ctx, points: [number, number][], core: string, hot: string, halo: string, t: number, near: boolean) {
  const pulse = near ? 0.34 : 0.2 + Math.sin(t * 2.2) * 0.04;
  for (const [x, y] of points) glow(ctx, x, y, halo, pulse);
  points.forEach(([x, y], i) => px(ctx, x, y, (i + Math.floor(t * 3)) % 11 === 0 ? hot : core));
}

function lines(ctx: Ctx, list: string[], cx: number, y: number, ink: string, gap = 1) {
  list.forEach((line, i) => drawText(ctx, line, cx - Math.floor(textWidth(line) / 2), y + i * (5 + gap), ink));
}

/** Draws text with each letter nudged up as it goes right, so the line tilts like the badge in the logo. */
function tiltedLine(ctx: Ctx, text: string, cx: number, y: number, ink: string, slope: number) {
  const width = textWidth(text);
  let cursor = cx - Math.floor(width / 2);
  for (const ch of text) {
    const dy = -Math.round((cursor + 1 - cx) * slope);
    drawText(ctx, ch, cursor, y + dy, ink);
    cursor += textWidth(ch) + 1;
  }
}

/** The React Native Rewind: cream lettering on navy, inside a tilted cyan neon badge. (x, y) is the cabinet's top-left. */
export function drawTrnrNeon(ctx: Ctx, x: number, y: number, t: number, near: boolean) {
  const cx = x + 15;
  const ox = cx - 22;
  const oy = y - 26;
  const pts: [number, number][] = [];
  TRNR_BADGE.forEach((row, yy) => {
    for (let xx = 0; xx < row.length; xx++) {
      const ch = row[xx];
      if (ch === "o") px(ctx, ox + xx, oy + yy, yy < 2 ? "#2a1860" : "#190c38");
      else if (ch === "#") {
        px(ctx, ox + xx, oy + yy, "#190c38");
        pts.push([ox + xx, oy + yy]);
      }
    }
  });
  const SLOPE = 0.07;
  tiltedLine(ctx, "THE REACT", cx - 1, oy + 8, "#fdfaed", SLOPE);
  tiltedLine(ctx, "NATIVE", cx, oy + 14, "#fdfaed", SLOPE);
  tiltedLine(ctx, "REWIND", cx, oy + 20, "#fdfaed", SLOPE);
  tubes(ctx, pts, C.cyan, "#e4f9ff", "#61dafb", t, near);
}

/** The Agentic Rewind: lime lettering and the logo's two bars, in a lime neon frame with stepped corners. */
export function drawTarNeon(ctx: Ctx, x: number, y: number, t: number, near: boolean) {
  const cx = x + 15;
  const px0 = cx - 19;
  const py0 = y - 27;
  r(ctx, px0, py0, 38, 28, C.ink);
  r(ctx, px0 + 1, py0 + 1, 36, 26, "#0a1004");
  lines(ctx, ["THE", "AGENTIC", "REWIND"], cx, py0 + 3, C.lime);
  // The logo's two bars.
  r(ctx, px0 + 3, py0 + 21, 32, 2, C.lime);
  r(ctx, px0 + 3, py0 + 24, 32, 2, C.limeLo);
  // Neon frame: 3 px outside the panel on every side, corners stepped like the logo's pixel letters.
  const L = px0 - 3;
  const R = px0 + 40;
  const T = py0 - 3;
  const B = py0 + 30;
  const pts: [number, number][] = [];
  for (let k = L + 3; k <= R - 3; k++) {
    pts.push([k, T]);
    pts.push([k, B]);
  }
  for (let k = T + 3; k <= B - 3; k++) {
    pts.push([L, k]);
    pts.push([R, k]);
  }
  for (const [sx, sy, dx, dy] of [
    [L + 2, T + 1, -1, 1],
    [R - 2, T + 1, 1, 1],
    [L + 2, B - 1, -1, -1],
    [R - 2, B - 1, 1, -1],
  ] as const) {
    pts.push([sx, sy], [sx + dx, sy + dy]);
  }
  tubes(ctx, pts, C.lime, "#f2ffb0", "#c1ff0b", t, near);
  // Bars: two short tubes that run beyond the panel's edge, left and right.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const bx = side < 0 ? px0 - 1 - k : px0 + 38 + k;
      px(ctx, bx, py0 + 22, C.lime);
      px(ctx, bx, py0 + 25, C.limeLo);
    }
  }
}
