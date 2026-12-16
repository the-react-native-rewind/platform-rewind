import { bayer } from "@/game/sim";
import type { Rect } from "@/game/room";

type Ctx = CanvasRenderingContext2D;

/**
 * Things in the room that make their own light: the screens on the rig, the arcade cabinets and the
 * VCR monitor. With the room light off they stay at full brightness (their pixels are put back over
 * the darkness) and throw a soft pool of their own light around them, like a small lamp: dimmer than
 * the open portal.
 */
export type GlowSource = {
  id: "rig" | "tar" | "trnr" | "partner-a" | "partner-b" | "vcr";
  /** The parts that shine at full brightness in the dark (screen, and the marquee on a cabinet). */
  lit: Rect[];
  /** The screen the halo comes from. */
  screen: Rect;
  colour: string;
  /** A pool of light on the floor in front of it. */
  pool: { cx: number; cy: number; rx: number; ry: number };
  /** 0..1: how strong its light is. The portal is 1. */
  strength: number;
};

const cab = (x: number, y: number, tall: boolean) => ({
  screen: { x: x + 5, y: y + 14, w: 20, h: 14 },
  marquee: tall ? { x, y: y - 6, w: 30, h: 17 } : { x: x + 3, y: y + 3, w: 24, h: 8 },
});

const tar = cab(340, 100, true);
const trnr = cab(12, 146, true);
const pa = cab(56, 140, false);
const pb = cab(94, 140, false);

export const GLOW_SOURCES: readonly GlowSource[] = [
  { id: "rig", lit: [{ x: 138, y: 8, w: 108, h: 30 }], screen: { x: 138, y: 8, w: 108, h: 30 }, colour: "#5dff8a", pool: { cx: 192, cy: 78, rx: 58, ry: 6 }, strength: 0.62 },
  { id: "tar", lit: [tar.screen, tar.marquee], screen: tar.screen, colour: "#c6ff00", pool: { cx: 355, cy: 153, rx: 22, ry: 6 }, strength: 0.55 },
  { id: "trnr", lit: [trnr.screen, trnr.marquee], screen: trnr.screen, colour: "#a68bff", pool: { cx: 27, cy: 199, rx: 22, ry: 6 }, strength: 0.55 },
  { id: "partner-a", lit: [pa.screen, pa.marquee], screen: pa.screen, colour: "#ff5aa0", pool: { cx: 71, cy: 193, rx: 18, ry: 5 }, strength: 0.45 },
  { id: "partner-b", lit: [pb.screen, pb.marquee], screen: pb.screen, colour: "#45c2ff", pool: { cx: 109, cy: 193, rx: 18, ry: 5 }, strength: 0.45 },
  { id: "vcr", lit: [{ x: 9, y: 82, w: 30, h: 18 }], screen: { x: 9, y: 82, w: 30, h: 18 }, colour: "#c6ff00", pool: { cx: 24, cy: 130, rx: 16, ry: 4 }, strength: 0.4 },
];

/** The brightest any machine gets, as a share of the portal's light. Kept under it on purpose. */
export const MACHINE_MAX_STRENGTH = Math.max(...GLOW_SOURCES.map((source) => source.strength));

const inside = (x: number, y: number, rect: Rect) => x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;

/** Dithered pools of light on the floor in front of each machine (drawn under the objects). */
export function drawMachinePools(ctx: Ctx, t: number, still: boolean, sources: readonly GlowSource[] = GLOW_SOURCES) {
  ctx.globalCompositeOperation = "lighter";
  sources.forEach((source, i) => {
    const { cx, cy, rx, ry } = source.pool;
    const flicker = still ? 0 : Math.floor(t * 4 + i * 3) % 23 === 0 ? -0.08 : 0;
    ctx.fillStyle = source.colour;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (d > 1) continue;
        if (bayer(x, y) < (1 - d) * (0.55 + source.strength * 0.5) + flicker) {
          ctx.globalAlpha = (d < 0.45 ? 0.32 : 0.2) * (0.6 + source.strength * 0.6);
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

/** A soft, dithered halo round each screen (drawn over everything, so it lights the bezel too). */
export function drawScreenHalos(ctx: Ctx, t: number, still: boolean, sources: readonly GlowSource[] = GLOW_SOURCES) {
  ctx.globalCompositeOperation = "lighter";
  sources.forEach((source, i) => {
    const s = source.screen;
    const reach = Math.round(5 + source.strength * 8);
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2;
    const hw = s.w / 2 + reach;
    const hh = s.h / 2 + reach;
    const pulse = still ? 0 : (Math.floor(t * 2 + i) % 3) * 0.03;
    ctx.fillStyle = source.colour;
    for (let y = Math.floor(cy - hh); y <= Math.ceil(cy + hh); y++) {
      for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
        if (inside(x, y, s)) continue;
        // Distance from the screen's edge, 0 at the edge and 1 at the halo's rim.
        const ex = Math.max(0, Math.abs(x + 0.5 - cx) - s.w / 2) / reach;
        const ey = Math.max(0, Math.abs(y + 0.5 - cy) - s.h / 2) / reach;
        const d = Math.hypot(ex, ey);
        if (d > 1) continue;
        if (bayer(x, y) < (1 - d) * (0.7 + source.strength * 0.4) + pulse) {
          ctx.globalAlpha = (d < 0.35 ? 0.42 : 0.24) * source.strength;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
