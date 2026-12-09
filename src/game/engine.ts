import {
  drawBeanbag,
  drawCables,
  drawCadet,
  drawCat,
  drawCorkboard,
  drawCrate,
  drawLamp,
  drawPlant,
  drawRig,
  drawRug,
  drawShell,
  drawTarMachine,
  drawTelescope,
  drawTrnrMachine,
  drawVcrStation,
  drawWindow,
  type Facing,
} from "@/game/art";
import {
  INTRO_FROM,
  INTRO_TO,
  interactables,
  overlaps,
  RIG_SCREEN,
  ROOM_H,
  ROOM_W,
  solids,
  START_IN_ROOM,
  WALK_BOUNDS,
  type InteractableId,
  type Rect,
} from "@/game/room";

export type EngineMode = "intro" | "room" | "frozen";

export type EngineEvents = {
  onNear(id: InteractableId | null): void;
  onInteract(id: InteractableId): void;
  onIntroArrive(): void;
  onZoomDone(direction: "in" | "out"): void;
};

type View = { cx: number; cy: number; zoom: number };

const SPEED = 74; // native pixels per second
const ZOOM_MS = 1500;

function ease(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class Engine {
  private ctx: CanvasRenderingContext2D;
  private off: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private mode: EngineMode = "frozen";
  private keys = new Set<string>();
  private pad = { dx: 0, dy: 0 };
  private target: { x: number; y: number; then: InteractableId | null } | null = null;
  private near: InteractableId | null = null;
  private zoom: { direction: "in" | "out"; start: number; from: View; to: View } | null = null;
  private zoomedIn = false;
  private view: View = { cx: ROOM_W / 2, cy: ROOM_H / 2, zoom: 1 };
  private arrived = false;
  player = { x: START_IN_ROOM.x, y: START_IN_ROOM.y, facing: "up" as Facing, step: 0, moving: false };
  shards: number[] = [];
  linked = false;
  reducedMotion = false;
  promptEl: HTMLElement | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private events: EngineEvents,
  ) {
    const ctx = canvas.getContext("2d");
    this.off = document.createElement("canvas");
    this.off.width = ROOM_W;
    this.off.height = ROOM_H;
    const offCtx = this.off.getContext("2d");
    if (!ctx || !offCtx) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;
    this.offCtx = offCtx;
  }

  start() {
    const loop = (now: number) => {
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
      this.last = now;
      this.tick(dt, now);
      this.render(now);
    };
    this.frame = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.frame);
  }

  setMode(mode: EngineMode) {
    this.mode = mode;
    if (mode !== "room") {
      this.keys.clear();
      this.pad = { dx: 0, dy: 0 };
      this.target = null;
    }
  }

  beginIntro() {
    this.player = { x: INTRO_FROM.x, y: INTRO_FROM.y, facing: "up", step: 0, moving: true };
    this.arrived = false;
    this.zoomedIn = false;
    this.mode = "intro";
  }

  placeAtRig() {
    this.player = { x: INTRO_TO.x, y: INTRO_TO.y + 6, facing: "up", step: 0, moving: false };
  }

  /** Jumps straight to the zoomed-in state (skip intro, reduced motion). */
  snapIn() {
    this.placeAtRig();
    this.zoom = null;
    this.zoomedIn = true;
    this.mode = "frozen";
  }

  zoomTo(direction: "in" | "out") {
    const base = this.baseView();
    const screen = this.screenView();
    if (this.reducedMotion) {
      this.zoom = null;
      this.zoomedIn = direction === "in";
      this.events.onZoomDone(direction);
      return;
    }
    this.zoom = {
      direction,
      start: performance.now(),
      from: direction === "in" ? { ...this.view } : screen,
      to: direction === "in" ? screen : base,
    };
    this.zoomedIn = false;
  }

  keyDown(key: string): boolean {
    if (this.mode !== "room") return false;
    const k = key.toLowerCase();
    if (["e", "enter", " "].includes(k)) {
      if (this.near) this.events.onInteract(this.near);
      return true;
    }
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) {
      this.keys.add(k);
      this.target = null;
      return true;
    }
    return false;
  }

  keyUp(key: string) {
    this.keys.delete(key.toLowerCase());
  }

  setPad(dx: number, dy: number) {
    this.pad = { dx, dy };
    if (dx || dy) this.target = null;
  }

  interactNear() {
    if (this.mode === "room" && this.near) this.events.onInteract(this.near);
  }

  /** A tap or click on the canvas, in CSS pixels relative to the canvas. */
  tap(cssX: number, cssY: number) {
    if (this.mode !== "room") return;
    const dpr = this.canvas.width / Math.max(1, this.canvas.clientWidth);
    const { ox, oy, zoom } = this.offset(this.view);
    const wx = (cssX * dpr - ox) / zoom;
    const wy = (cssY * dpr - oy) / zoom;
    const hit = interactables.find((item) => wx >= item.bounds.x && wx <= item.bounds.x + item.bounds.w && wy >= item.bounds.y && wy <= item.bounds.y + item.bounds.h);
    if (hit) {
      if (this.near === hit.id) {
        this.events.onInteract(hit.id);
        return;
      }
      this.target = { x: hit.anchor.x, y: hit.anchor.y, then: hit.id };
      return;
    }
    this.target = { x: wx, y: wy, then: null };
  }

  // ------------------------------------------------------------ simulation

  private feet(x: number, y: number): Rect {
    return { x: x - 5, y: y - 4, w: 10, h: 4 };
  }

  private blocked(x: number, y: number): boolean {
    const box = this.feet(x, y);
    const b = WALK_BOUNDS;
    if (box.x < b.x || box.y < b.y || box.x + box.w > b.x + b.w || box.y + box.h > b.y + b.h) return true;
    return solids.some((solid) => overlaps(box, solid));
  }

  private tick(dt: number, now: number) {
    this.clock += this.reducedMotion ? dt * 0.25 : dt;
    const p = this.player;

    if (this.mode === "intro") {
      const remaining = p.y - INTRO_TO.y;
      if (remaining > 0.5) {
        p.y -= Math.min(remaining, SPEED * 0.8 * dt);
        p.moving = true;
        p.facing = "up";
        p.step += dt * 8;
      } else if (!this.arrived) {
        p.moving = false;
        this.arrived = true;
        this.events.onIntroArrive();
      }
    } else if (this.mode === "room") {
      let dx = 0;
      let dy = 0;
      if (this.keys.has("arrowleft") || this.keys.has("a")) dx -= 1;
      if (this.keys.has("arrowright") || this.keys.has("d")) dx += 1;
      if (this.keys.has("arrowup") || this.keys.has("w")) dy -= 1;
      if (this.keys.has("arrowdown") || this.keys.has("s")) dy += 1;
      dx += this.pad.dx;
      dy += this.pad.dy;

      if (!dx && !dy && this.target) {
        const tx = this.target.x - p.x;
        const ty = this.target.y - p.y;
        const dist = Math.hypot(tx, ty);
        if (dist < 2 || (this.target.then && this.near === this.target.then)) {
          const then = this.target.then;
          this.target = null;
          if (then && this.near === then) this.events.onInteract(then);
        } else {
          dx = tx / dist;
          dy = ty / dist;
        }
      }

      const len = Math.hypot(dx, dy);
      if (len > 0) {
        const vx = (dx / len) * SPEED * dt;
        const vy = (dy / len) * SPEED * dt;
        const beforeX = p.x;
        const beforeY = p.y;
        if (!this.blocked(p.x + vx, p.y)) p.x += vx;
        if (!this.blocked(p.x, p.y + vy)) p.y += vy;
        if (Math.abs(dx) > Math.abs(dy)) p.facing = dx < 0 ? "left" : "right";
        else p.facing = dy < 0 ? "up" : "down";
        const moved = Math.hypot(p.x - beforeX, p.y - beforeY);
        p.moving = moved > 0.01;
        p.step += dt * 9;
        if (!p.moving && this.target && !this.target.then) this.target = null;
      } else {
        p.moving = false;
      }

      let best: InteractableId | null = null;
      let bestDist = Infinity;
      for (const item of interactables) {
        const d = Math.hypot(item.anchor.x - p.x, item.anchor.y - p.y);
        if (d < item.radius && d < bestDist) {
          best = item.id;
          bestDist = d;
        }
      }
      if (best !== this.near) {
        this.near = best;
        this.events.onNear(best);
      }
    }

    if (this.mode !== "room" && this.near) {
      this.near = null;
      this.events.onNear(null);
    }

    // Camera.
    if (this.zoom) {
      const k = Math.min(1, (now - this.zoom.start) / ZOOM_MS);
      const e = ease(k);
      const { from, to } = this.zoom;
      const zoom = from.zoom * Math.pow(to.zoom / from.zoom, e);
      // Move the centre in step with the apparent zoom, so the screen grows steadily toward you.
      const span = 1 / from.zoom - 1 / to.zoom;
      const f = Math.abs(span) < 1e-9 ? e : (1 / from.zoom - 1 / zoom) / span;
      this.view = { zoom, cx: from.cx + (to.cx - from.cx) * f, cy: from.cy + (to.cy - from.cy) * f };
      if (k >= 1) {
        const direction = this.zoom.direction;
        this.zoom = null;
        this.zoomedIn = direction === "in";
        this.events.onZoomDone(direction);
      }
    } else if (this.zoomedIn) {
      this.view = this.screenView();
    } else {
      this.view = this.baseView();
    }
  }

  // ------------------------------------------------------------ camera

  private deviceSize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    return { w, h, dpr };
  }

  /** The resting camera: the whole room at an integer scale, or follow the cadet on a small screen. */
  baseView(): View {
    const { w, h, dpr } = this.deviceSize();
    const fit = Math.floor(Math.min(w / ROOM_W, h / ROOM_H));
    if (fit / dpr >= 2) return { zoom: fit, cx: ROOM_W / 2, cy: ROOM_H / 2 };
    const zoom = Math.max(1, Math.round(3 * dpr));
    const clamp = (value: number, half: number, size: number) => (size * zoom <= (half * 2) ? size / 2 : Math.min(size - half / zoom, Math.max(half / zoom, value)));
    return {
      zoom,
      cx: clamp(this.player.x, w / 2, ROOM_W),
      cy: clamp(this.player.y - 10, h / 2, ROOM_H),
    };
  }

  private screenView(): View {
    const { w, h } = this.deviceSize();
    const zoom = Math.max(w / RIG_SCREEN.w, h / RIG_SCREEN.h) * 1.06;
    return { zoom, cx: RIG_SCREEN.x + RIG_SCREEN.w / 2, cy: RIG_SCREEN.y + RIG_SCREEN.h / 2 };
  }

  private offset(view: View) {
    const { w, h } = this.deviceSize();
    return { ox: Math.round(w / 2 - view.cx * view.zoom), oy: Math.round(h / 2 - view.cy * view.zoom), zoom: view.zoom };
  }

  // ------------------------------------------------------------ drawing

  private render(now: number) {
    void now;
    const g = this.offCtx;
    const t = this.reducedMotion ? Math.floor(this.clock) : this.clock;
    const near = this.near;
    drawShell(g);
    drawWindow(g, t);
    drawCorkboard(g, t);
    drawRug(g);
    drawCables(g);

    const p = this.player;
    const sprites: { y: number; draw: () => void }[] = [
      { y: 74, draw: () => drawRig(g, t, near === "rig" || this.mode !== "room", this.linked) },
      { y: 74, draw: () => drawTelescope(g, t) },
      { y: 75, draw: () => drawLamp(g) },
      { y: 126, draw: () => drawVcrStation(g, t, near === "vcr") },
      { y: 146, draw: () => drawCat(g, t, near === "cat") },
      { y: 150, draw: () => drawTarMachine(g, t, near === "tar") },
      { y: 170, draw: () => drawBeanbag(g) },
      { y: 196, draw: () => drawTrnrMachine(g, t, near === "trnr") },
      { y: 196, draw: () => drawCrate(g, t, this.shards) },
      { y: 208, draw: () => drawPlant(g, t) },
      { y: p.y, draw: () => drawCadet(g, p.x, p.y, p.facing, p.step, p.moving) },
    ];
    sprites.sort((a, b) => a.y - b.y);
    for (const sprite of sprites) sprite.draw();

    const ctx = this.ctx;
    const { w, h } = this.deviceSize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#05070a";
    ctx.fillRect(0, 0, w, h);
    const { ox, oy, zoom } = this.offset(this.view);
    const size = (n: number) => Math.round(n * zoom);
    ctx.drawImage(this.off, ox, oy, size(ROOM_W), size(ROOM_H));

    // Float the prompt over the object the cadet is next to.
    if (this.promptEl) {
      const item = near ? interactables.find((entry) => entry.id === near) : null;
      if (item && this.mode === "room") {
        const dpr = w / Math.max(1, this.canvas.clientWidth);
        const sx = (ox + item.promptAt.x * zoom) / dpr;
        const sy = (oy + item.promptAt.y * zoom) / dpr;
        this.promptEl.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, 0)`;
      }
    }
  }
}
