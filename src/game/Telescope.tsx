"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { drawText, textWidth } from "@/game/font";
import { Frame } from "@/game/Panels";
import { addConstellation, addShard, readGame, useGame, useReducedMotion } from "@/game/store";
import {
  backgroundStars,
  centreOf,
  clampView,
  CONSTELLATIONS,
  DWELL_MS,
  MOON,
  pictureAt,
  SPOT_RADIUS,
  spottedPictures,
  STAR_SHARD,
  START_VIEW,
  VIEW,
  type BackgroundStar,
  type SkyPoint,
} from "@/game/telescope";

const SKY_BG = "#060a18";
const STAR_DIM = "#4e5c7e";
const STAR_BRIGHT = "#9aa8cc";
const PICT_STAR = "#cfe0ff";
const PICT_LIT = "#9fe8ff";
const LINE = "#2f7c8c";
const FOCUS = "#ffd34d";
const CROSS = "#3a4a6a";
const RIM = "#26334e";
const MASK = "#02030a";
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

/** The round lens: half-width of the opening per canvas row, computed once. */
function lensRows(): number[] {
  const r = 76;
  const rows: number[] = [];
  for (let y = 0; y < VIEW.h; y++) {
    const dy = y + 0.5 - VIEW.h / 2;
    rows.push(Math.abs(dy) >= r ? 0 : Math.floor(Math.sqrt(r * r - dy * dy)));
  }
  return rows;
}

type Dwell = { id: string; ms: number } | null;

function drawSky(
  ctx: CanvasRenderingContext2D,
  now: number,
  view: SkyPoint,
  stars: BackgroundStar[],
  rows: number[],
  spotted: string[],
  dwell: Dwell,
  litAt: Map<string, number>,
  still: boolean,
) {
  const ox = Math.round(view.x);
  const oy = Math.round(view.y);
  ctx.fillStyle = SKY_BG;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Loose stars, with a slow shared twinkle.
  for (const star of stars) {
    const x = star.x - ox;
    const y = star.y - oy;
    if (x < 0 || y < 0 || x >= VIEW.w || y >= VIEW.h) continue;
    const wink = still ? true : (Math.floor(now / 400) + star.phase) % 8 !== 0;
    ctx.fillStyle = star.bright && wink ? STAR_BRIGHT : STAR_DIM;
    ctx.fillRect(x, y, 1, 1);
  }

  // The green Moon.
  const mx = MOON.x - ox;
  const my = MOON.y - oy;
  if (mx > -MOON.r - 2 && my > -MOON.r - 2 && mx < VIEW.w + MOON.r && my < VIEW.h + MOON.r) {
    ctx.fillStyle = MOON_FACE;
    for (let y = -MOON.r; y <= MOON.r; y++) {
      const half = Math.floor(Math.sqrt(MOON.r * MOON.r - y * y));
      ctx.fillRect(mx - half, my + y, half * 2 + 1, 1);
    }
    ctx.fillStyle = MOON_CRATER;
    ctx.fillRect(mx - 3, my - 2, 2, 2);
    ctx.fillRect(mx + 2, my + 1, 2, 2);
    ctx.fillRect(mx - 1, my + 4, 1, 1);
    // Once the Mothership picture is lit, something at the Moon's rim blinks green back.
    if (spotted.includes("mothership") && (still || Math.floor(now / 700) % 5 === 0)) {
      ctx.fillStyle = "#58f9a2";
      ctx.fillRect(mx + MOON.r, my - 3, 1, 1);
    }
  }

  // The pictures.
  for (const constellation of CONSTELLATIONS) {
    const lit = spotted.includes(constellation.id);
    const dwellMs = dwell?.id === constellation.id ? dwell.ms : 0;
    const litFor = litAt.has(constellation.id) ? now - (litAt.get(constellation.id) ?? 0) : Infinity;
    const flashing = litFor < 600;

    if (lit) {
      const reveal = still ? 1 : Math.min(1, litFor / 500);
      const shown = Math.ceil(constellation.lines.length * reveal);
      for (const [a, b] of constellation.lines.slice(0, shown)) {
        const from = constellation.stars[a];
        const to = constellation.stars[b];
        if (from && to) dottedLine(ctx, from.x - ox, from.y - oy, to.x - ox, to.y - oy, LINE);
      }
    }

    const pulse = still ? false : (Math.floor(now / 500) + 1) % 3 === 0;
    for (const star of constellation.stars) {
      const x = star.x - ox;
      const y = star.y - oy;
      if (x < -2 || y < -2 || x >= VIEW.w + 2 || y >= VIEW.h + 2) continue;
      const hot = lit || dwellMs > 0 || pulse;
      ctx.fillStyle = flashing ? "#ffffff" : lit ? PICT_LIT : hot ? PICT_STAR : STAR_BRIGHT;
      ctx.fillRect(x, y, 2, 2);
      if (lit || dwellMs > 0) {
        ctx.fillStyle = flashing ? "#ffffff" : lit ? LINE : FOCUS;
        ctx.fillRect(x - 1, y, 1, 2);
        ctx.fillRect(x + 2, y, 1, 2);
        ctx.fillRect(x, y - 1, 2, 1);
        ctx.fillRect(x, y + 2, 2, 1);
      }
    }

    const centre = centreOf(constellation);

    // A focusing ring that tightens while the lens holds an unlit picture.
    if (!lit && dwellMs > 0) {
      const progress = still ? 1 : Math.min(1, dwellMs / DWELL_MS);
      const radius = SPOT_RADIUS - 6 - progress * 18;
      ctx.fillStyle = FOCUS;
      for (let k = 0; k < 8; k++) {
        const angle = (k / 8) * Math.PI * 2 + (still ? 0 : now / 900);
        ctx.fillRect(Math.round(centre.x - ox + Math.cos(angle) * radius), Math.round(centre.y - oy + Math.sin(angle) * radius), 1, 1);
      }
    }

    if (lit && !flashing) {
      const label = constellation.name.toUpperCase();
      const top = Math.min(...constellation.stars.map((star) => star.y));
      const bottom = Math.max(...constellation.stars.map((star) => star.y));
      const above = bottom - oy + 12 > VIEW.h - 10;
      drawText(ctx, label, centre.x - ox - textWidth(label) / 2, above ? top - oy - 10 : bottom - oy + 7, PICT_LIT);
    }
  }

  // The crosshair, under the mask so the rim trims it.
  const cx = VIEW.w / 2;
  const cy = VIEW.h / 2;
  ctx.fillStyle = CROSS;
  ctx.fillRect(cx - 8, cy, 4, 1);
  ctx.fillRect(cx + 5, cy, 4, 1);
  ctx.fillRect(cx, cy - 8, 1, 4);
  ctx.fillRect(cx, cy + 5, 1, 4);

  // The round lens mask.
  ctx.fillStyle = MASK;
  for (let y = 0; y < VIEW.h; y++) {
    const half = rows[y] ?? 0;
    if (half <= 0) {
      ctx.fillRect(0, y, VIEW.w, 1);
      continue;
    }
    ctx.fillRect(0, y, cx - half, 1);
    ctx.fillRect(cx + half, y, VIEW.w - cx - half, 1);
    ctx.fillStyle = RIM;
    ctx.fillRect(cx - half, y, 1, 1);
    ctx.fillRect(cx + half - 1, y, 1, 1);
    ctx.fillStyle = MASK;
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
  const [lastLit, setLastLit] = useState<{ name: string; note: string } | null>(null);

  const spotted = spottedPictures(game.constellations);
  const total = CONSTELLATIONS.length;
  const done = spotted.length === total;

  const spottedRef = useRef(spotted);
  const stillRef = useRef(still);
  const onShardRef = useRef(onShard);
  useEffect(() => {
    spottedRef.current = spotted;
    stillRef.current = still;
    onShardRef.current = onShard;
  });

  const view = useRef<SkyPoint>({ ...START_VIEW });
  const pad = useRef<SkyPoint>({ x: 0, y: 0 });
  const dwell = useRef<Dwell>(null);
  const litAt = useRef(new Map<string, number>());
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  // Arrow keys and WASD sweep the sky while the panel is open. Esc still closes it upstream.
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

  // The draw loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = VIEW.w;
    canvas.height = VIEW.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const stars = backgroundStars();
    const rows = lensRows();
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      if (pad.current.x || pad.current.y) {
        const speed = 0.09 * dt;
        view.current = clampView(view.current.x + pad.current.x * speed, view.current.y + pad.current.y * speed);
      }
      const cx = view.current.x + VIEW.w / 2;
      const cy = view.current.y + VIEW.h / 2;
      const target = pictureAt(cx, cy);
      // litAt knows this session's catches at once; the saved list catches up a render later.
      const lit = Array.from(new Set([...spottedRef.current, ...litAt.current.keys()]));
      if (target && !lit.includes(target.id)) {
        const ms = (dwell.current?.id === target.id ? dwell.current.ms : 0) + dt;
        dwell.current = { id: target.id, ms };
        if (ms >= (stillRef.current ? 0 : DWELL_MS)) {
          dwell.current = null;
          litAt.current.set(target.id, now);
          lit.push(target.id);
          addConstellation(target.id);
          setLastLit({ name: target.name, note: target.note });
          if (spottedPictures(lit).length === CONSTELLATIONS.length && !readGame().shards.includes(STAR_SHARD)) {
            addShard(STAR_SHARD);
            onShardRef.current(STAR_SHARD);
          }
        }
      } else {
        dwell.current = null;
      }
      drawSky(ctx, now, view.current, stars, rows, lit, dwell.current, litAt.current, stillRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // a pointer that is already gone cannot be captured; the sky still pans
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    const scale = VIEW.w / event.currentTarget.getBoundingClientRect().width;
    view.current = clampView(
      view.current.x - (event.clientX - drag.current.x) * scale,
      view.current.y - (event.clientY - drag.current.y) * scale,
    );
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  return (
    <Frame title="The telescope" tone="scope" onClose={onClose} wide>
      <p className="panel-text">
        The brass tube swings loose on its mount. There is far more night up there than the window admits, and old star pictures hide
        in it. Hold one in the lens until it lights.
      </p>
      <canvas
        ref={canvasRef}
        className={`scope-view${dragging ? " is-dragging" : ""}`}
        aria-label="The night sky. Drag, or pan with the arrow keys, to search for star pictures."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      />
      <p className="scope-status" role="status">
        {done
          ? "All five pictures are lit. Behind the Moon, something blinks green, three times."
          : lastLit
            ? `${lastLit.name} lights up. ${lastLit.note}`
            : "The chart is quiet. Sweep slowly."}
      </p>
      <ul className="scope-list" aria-label={`${spotted.length} of ${total} star pictures lit`}>
        {CONSTELLATIONS.map((constellation) => {
          const lit = spotted.includes(constellation.id);
          return (
            <li key={constellation.id} className={lit ? "is-lit" : ""}>
              {lit ? constellation.name : "???"}
            </li>
          );
        })}
      </ul>
      <p className="scope-foot">
        <span className="scope-count">
          {spotted.length} / {total} star pictures
        </span>
        <span>Drag the sky · arrows or WASD · hold to focus</span>
      </p>
    </Frame>
  );
}
