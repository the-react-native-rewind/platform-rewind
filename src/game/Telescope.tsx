"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { drawText, textWidth } from "@/game/font";
import { addConstellation, addShard, readGame, useGame, useReducedMotion } from "@/game/store";
import {
  centreOf,
  CONSTELLATIONS,
  inView,
  MAX_VIEW_W,
  MOON,
  parallaxLayers,
  spottedPictures,
  STAR_SHARD,
  START_VIEW,
  VIEW_H,
  wrapX,
  wrapY,
  WORLD,
  type ParallaxLayer,
  type SkyPoint,
} from "@/game/telescope";

const SKY_BG = "#060a18";
const LAYER_DIM = ["#2c3550", "#3d4a6e", "#4e5c7e"] as const;
const LAYER_BRIGHT = ["#4e5c7e", "#7483a6", "#9aa8cc"] as const;
const PICT_STAR = "#cfe0ff";
const PICT_LIT = "#9fe8ff";
const LINE = "#2f7c8c";
const MOON_FACE = "#8fae6b";
const MOON_CRATER = "#6e8c4f";

/** 1 px dotted line, Bresenham, so nothing anti-aliases. */
function dottedLine(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string) {
  ctx.fillStyle = color;
  let x = Math.round(x0);
  let y = Math.round(y0);
  const ex = Math.round(x1);
  const ey = Math.round(y1);
  const dx = Math.abs(ex - x);
  const sx = x < ex ? 1 : -1;
  const dy = -Math.abs(ey - y);
  const sy = y < ey ? 1 : -1;
  let err = dx + dy;
  let step = 0;
  for (;;) {
    if (step++ % 3 !== 2) ctx.fillRect(x, y, 1, 1);
    if (x === ex && y === ey) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function drawMoon(ctx: CanvasRenderingContext2D, now: number, mx: number, my: number, allLit: boolean, still: boolean) {
  ctx.fillStyle = MOON_FACE;
  for (let y = -MOON.r; y <= MOON.r; y++) {
    const half = Math.floor(Math.sqrt(MOON.r * MOON.r - y * y));
    ctx.fillRect(mx - half, my + y, half * 2 + 1, 1);
  }
  ctx.fillStyle = MOON_CRATER;
  ctx.fillRect(mx - 3, my - 2, 2, 2);
  ctx.fillRect(mx + 2, my + 1, 2, 2);
  ctx.fillRect(mx - 1, my + 4, 1, 1);
  // Once every constellation has lit, something at the Moon's rim blinks green back.
  if (allLit && (still || Math.floor(now / 700) % 5 === 0)) {
    ctx.fillStyle = "#58f9a2";
    ctx.fillRect(mx + MOON.r, my - 3, 1, 1);
  }
}

function drawSky(
  ctx: CanvasRenderingContext2D,
  now: number,
  view: SkyPoint,
  w: number,
  layers: ParallaxLayer[],
  lit: string[],
  litAt: Map<string, number>,
  still: boolean,
) {
  ctx.fillStyle = SKY_BG;
  ctx.fillRect(0, 0, w, VIEW_H);

  // The star sheets, far to near. Each wraps on its own periods, so the torus has no seam.
  layers.forEach((layer, index) => {
    const ox = view.x * layer.factor;
    const oy = view.y * layer.factor;
    for (const star of layer.stars) {
      const wink = still ? true : (Math.floor(now / 400) + star.phase) % 8 !== 0;
      ctx.fillStyle = star.bright && wink ? LAYER_BRIGHT[index] ?? LAYER_BRIGHT[2] : LAYER_DIM[index] ?? LAYER_DIM[2];
      const firstX = ((star.x - ox) % layer.periodX + layer.periodX) % layer.periodX;
      const firstY = ((star.y - oy) % layer.periodY + layer.periodY) % layer.periodY;
      for (let sy = firstY; sy < VIEW_H; sy += layer.periodY) {
        for (let sx = firstX; sx < w; sx += layer.periodX) {
          ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
        }
      }
    }
  });

  // The Moon rides the near layer. Draw its wrapped twins too, for the moments it straddles a seam.
  const allLit = lit.length >= CONSTELLATIONS.length;
  const moonSx = wrapX(MOON.x - view.x);
  const moonSy = wrapY(MOON.y - view.y);
  for (const my of [moonSy, moonSy - WORLD.h]) {
    for (const mx of [moonSx, moonSx - WORLD.w]) {
      if (mx > -MOON.r - 2 && mx < w + MOON.r + 2 && my > -MOON.r - 2 && my < VIEW_H + MOON.r + 2) {
        drawMoon(ctx, now, Math.round(mx), Math.round(my), allLit, still);
      }
    }
  }

  for (const constellation of CONSTELLATIONS) {
    const isLit = lit.includes(constellation.id);
    const litFor = litAt.has(constellation.id) ? now - (litAt.get(constellation.id) ?? 0) : Infinity;
    const flashing = litFor < 500;
    const centre = centreOf(constellation);
    const centreSx = wrapX(centre.x - view.x);
    const centreSy = wrapY(centre.y - view.y);

    for (const candidateY of [centreSy, centreSy - WORLD.h]) {
      if (candidateY < -90 || candidateY > VIEW_H + 90) continue;
      const oy = view.y - (candidateY - (centre.y - view.y));
      for (const candidateX of [centreSx, centreSx - WORLD.w]) {
        if (candidateX < -90 || candidateX > w + 90) continue;
        const ox = view.x - (candidateX - (centre.x - view.x));

        if (isLit) {
          const reveal = still ? 1 : Math.min(1, litFor / 600);
          const shown = Math.ceil(constellation.lines.length * reveal);
          for (const [a, b] of constellation.lines.slice(0, shown)) {
            const from = constellation.stars[a];
            const to = constellation.stars[b];
            if (from && to) dottedLine(ctx, from.x - ox, from.y - oy, to.x - ox, to.y - oy, LINE);
          }
        }

        for (const star of constellation.stars) {
          const x = Math.round(star.x - ox);
          const y = Math.round(star.y - oy);
          if (x < -2 || y < -2 || x >= w + 2 || y >= VIEW_H + 2) continue;
          ctx.fillStyle = flashing ? "#ffffff" : isLit ? PICT_LIT : PICT_STAR;
          ctx.fillRect(x, y, 2, 2);
          if (isLit) {
            ctx.fillStyle = flashing ? "#ffffff" : LINE;
            ctx.fillRect(x - 1, y, 1, 2);
            ctx.fillRect(x + 2, y, 1, 2);
            ctx.fillRect(x, y - 1, 2, 1);
            ctx.fillRect(x, y + 2, 2, 1);
          }
        }

        if (isLit && !flashing) {
          const label = constellation.name.toUpperCase();
          const top = Math.min(...constellation.stars.map((star) => star.y));
          const bottom = Math.max(...constellation.stars.map((star) => star.y));
          const above = bottom - oy + 12 > VIEW_H - 6;
          drawText(ctx, label, centre.x - ox - textWidth(label) / 2, above ? top - oy - 10 : bottom - oy + 7, PICT_LIT);
        }
      }
    }
  }

  // Now and then a shooting star crosses the near sky. Pure decoration.
  if (!still) {
    const cycle = Math.floor(now / 6500);
    const t = (now % 6500) / 700;
    if (cycle % 2 === 0 && t < 1) {
      const sx = ((cycle * 193) % (WORLD.w - 80)) - view.x * 0.9;
      const sy = ((cycle * 71) % WORLD.h) - view.y * 0.9;
      const x = Math.round(((sx % WORLD.w) + WORLD.w) % WORLD.w + t * 90);
      const y = Math.round(((sy % WORLD.h) + WORLD.h) % WORLD.h + t * 28);
      if (x > -8 && x < w + 8 && y > -8 && y < VIEW_H + 8) {
        ctx.fillStyle = "#e8f2ff";
        ctx.fillRect(x, y, 2, 1);
        ctx.fillStyle = "#4e5c7e";
        ctx.fillRect(x - 3, y - 1, 2, 1);
        ctx.fillRect(x - 6, y - 2, 1, 1);
      }
    }
  }
}

const PAN_KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
  A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1],
};

export function TelescopePanel({ onClose, onShard }: { onClose: () => void; onShard: (n: number) => void }) {
  const game = useGame();
  const still = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState(false);
  /** The caption keeps its text while fading, so the words do not vanish mid-read. */
  const [caption, setCaption] = useState<{ name: string; note: string; on: boolean } | null>(null);

  const spotted = spottedPictures(game.constellations);

  const spottedRef = useRef(spotted);
  const stillRef = useRef(still);
  const onShardRef = useRef(onShard);
  useEffect(() => {
    spottedRef.current = spotted;
    stillRef.current = still;
    onShardRef.current = onShard;
  });

  const view = useRef<SkyPoint>({ ...START_VIEW });
  const vel = useRef<SkyPoint>({ x: 0, y: 0 });
  const pad = useRef<SkyPoint>({ x: 0, y: 0 });
  const litAt = useRef(new Map<string, number>());
  const drag = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  const draggingRef = useRef(false);
  /** The Star shard was completed this visit; its toast waits until the cadet lowers the scope. */
  const pendingToast = useRef(false);

  // The quiet part of the shard: the toast appears back in the room, not over the sky.
  useEffect(
    () => () => {
      if (pendingToast.current) onShardRef.current(STAR_SHARD);
    },
    [],
  );

  // A caption lingers a while, then fades and the sky goes quiet again.
  useEffect(() => {
    if (!caption?.on) return;
    const timer = window.setTimeout(() => setCaption((current) => (current ? { ...current, on: false } : current)), 6000);
    return () => window.clearTimeout(timer);
  }, [caption]);

  // Arrow keys and WASD look around while the view is open. Esc still closes it upstream.
  useEffect(() => {
    const held = new Set<string>();
    const recompute = () => {
      let x = 0;
      let y = 0;
      for (const key of held) {
        const dir = PAN_KEYS[key];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      pad.current = { x: Math.sign(x), y: Math.sign(y) };
    };
    const down = (event: KeyboardEvent) => {
      if (!PAN_KEYS[event.key]) return;
      event.preventDefault();
      held.add(event.key);
      recompute();
    };
    const up = (event: KeyboardEvent) => {
      if (!held.delete(event.key)) return;
      recompute();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      pad.current = { x: 0, y: 0 };
    };
  }, []);

  // The draw loop and the low-res buffer that follows the screen's shape.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const aspect = rect.height > 0 ? rect.width / rect.height : 16 / 9;
      canvas.width = Math.min(MAX_VIEW_W, Math.max(160, Math.round(VIEW_H * aspect)));
      canvas.height = VIEW_H;
    };
    fit();
    window.addEventListener("resize", fit);

    const layers = parallaxLayers();
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      const w = canvas.width;

      if (pad.current.x || pad.current.y) {
        const speed = 0.1 * dt;
        view.current.x = wrapX(view.current.x + pad.current.x * speed);
        view.current.y = wrapY(view.current.y + pad.current.y * speed);
        vel.current = { x: 0, y: 0 };
      } else if (!draggingRef.current && !stillRef.current) {
        // Glide out the last drag, then fall back to a slow sidereal drift.
        const decay = Math.exp(-dt / 260);
        vel.current = { x: vel.current.x * decay, y: vel.current.y * decay };
        const idle = Math.abs(vel.current.x) < 0.002 && Math.abs(vel.current.y) < 0.002;
        const dx = idle ? 0.0022 * dt : vel.current.x * dt;
        const dy = idle ? 0 : vel.current.y * dt;
        view.current.x = wrapX(view.current.x + dx);
        view.current.y = wrapY(view.current.y + dy);
      }

      // Pictures light as the gaze drifts across them. No holding, no target.
      const lit = Array.from(new Set([...spottedRef.current, ...litAt.current.keys()]));
      for (const constellation of CONSTELLATIONS) {
        if (lit.includes(constellation.id)) continue;
        if (!inView(constellation, view.current.x, view.current.y, w)) continue;
        litAt.current.set(constellation.id, now);
        lit.push(constellation.id);
        addConstellation(constellation.id);
        setCaption({ name: constellation.name, note: constellation.note, on: true });
        if (spottedPictures(lit).length === CONSTELLATIONS.length && !readGame().shards.includes(STAR_SHARD)) {
          addShard(STAR_SHARD);
          pendingToast.current = true;
        }
      }

      drawSky(ctx, now, view.current, w, layers, lit, litAt.current, stillRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
    };
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
    draggingRef.current = true;
    vel.current = { x: 0, y: 0 };
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // a pointer that is already gone cannot be captured; the sky still pans
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    const canvas = event.currentTarget;
    const scale = canvas.width / canvas.getBoundingClientRect().width;
    const dx = (event.clientX - drag.current.x) * scale;
    const dy = (event.clientY - drag.current.y) * scale;
    view.current.x = wrapX(view.current.x - dx);
    view.current.y = wrapY(view.current.y - dy);
    const elapsed = Math.max(event.timeStamp - drag.current.at, 1);
    vel.current = { x: -dx / elapsed, y: -dy / elapsed };
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
  };

  const endDrag = () => {
    drag.current = null;
    draggingRef.current = false;
    if (stillRef.current) vel.current = { x: 0, y: 0 };
    setDragging(false);
  };

  return (
    <div className="scope-full" role="dialog" aria-modal="true" aria-label="The telescope">
      <canvas
        ref={canvasRef}
        className={`scope-sky${dragging ? " is-dragging" : ""}`}
        aria-label="The night sky. Drag, or use the arrow keys, to look around."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      />
      <button type="button" className="scope-close" onClick={onClose} autoFocus>
        Lower the scope <kbd>Esc</kbd>
      </button>
      <p className={`scope-caption${caption?.on ? " is-on" : ""}`} role="status">
        {caption ? `${caption.name} — ${caption.note}` : ""}
      </p>
      <p className="scope-hint" aria-hidden="true">
        Drag to look around · arrows or WASD
      </p>
    </div>
  );
}
