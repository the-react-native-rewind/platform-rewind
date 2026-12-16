import {
  drawBeanbag,
  drawBeanbagFront,
  drawCables,
  drawCadet,
  drawCadetSeated,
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
import { drawBridgeDeck, drawChamber, drawCleanFloor, drawElevator, drawElevatorBay, drawGarden, drawHatch, drawHole, drawPortalLeak, drawPartnerCabinet, drawPartnerLights, drawPartnerStage } from "@/game/art-extra";
import {
  BEANBAG_HOME,
  BEANBAG_PUSH,
  BEANBAG_SOLID,
  canPlaceBeanbag,
  CHAMBER_START,
  ELEVATOR_EXIT_SILL,
  ELEVATOR_RETURN,
  ELEVATOR_SILL,
  ELEVATOR_START,
  HATCH,
  INTRO_FROM,
  INTRO_TO,
  elevatorKeyAt,
  feetAllowed,
  FLOOR_DOOR_SILLS,
  FLOOR_STARTS,
  maps,
  overlaps,
  feetBox,
  placeBeanbag,
  type BeanbagOffset,
  RIG_SCREEN,
  START_IN_ROOM,
  WINDOW_RECT,
  type GameMap,
  type ElevatorKeyId,
  type InteractableId,
  type MapId,
  type Rect,
} from "@/game/room";
import {
  buildScreenFade,
  buildVoid,
  drawTear,
  drawWindowGlitch,
  nextTear,
  alienFlashes,
  moonlightLayer,
  nextWindowGlitch,
  spawnDrifter,
  type Drifter,
  type Tear,
  type WindowGlitch,
} from "@/game/sim";
import { drawSprite, PROP_SPOTS, type LoadedSprite, type SpriteName } from "@/game/sprites";
import { partnerCabinets } from "@/data/partnerCabinets";

export type EngineMode = "intro" | "room" | "frozen";

export type EngineEvents = {
  onNear(id: InteractableId | null): void;
  onInteract(id: InteractableId): void;
  onIntroArrive(): void;
  onZoomDone(direction: "in" | "out"): void;
  /** The cadet sat down or stood up. */
  onSeat?(seated: boolean): void;
  /** The beanbag was pushed aside, for good. */
  onBeanbagPushed?(offset: BeanbagOffset): void;
  /** The cadet walked into the open elevator. */
  onEnterElevator?(): void;
  /** The cadet walked back out of the car. */
  onLeaveElevator?(): void;
  /** A key on the elevator pad. */
  onElevatorKey?(key: ElevatorKeyId): void;
};

type View = { cx: number; cy: number; zoom: number };

const SPEED = 74; // native pixels per second
/** How far the walk camera zooms past the whole-room fit: higher shows less of the room at once. */
const FOLLOW_ZOOM = 1.7;
/** How long the bridge deck holds a keypress before the step lands. The delay is the exhibit. */
const BRIDGE_LAG = 150;
/** How quickly the camera catches the cadet up, per second: lower trails further behind. */
const FOLLOW_RATE = 7;
const ZOOM_MS = 1500;
const HATCH_MS = 650;
const DRIFTERS = 90;
/** How long to lean on the beanbag before it gives. */
const PUSH_SECONDS = 1;
/** How far it creeps (native px) while you lean on it, before the slide. */
const CREEP_PX = 6;
const SLIDE_MS = 520;
const SIT_MS = 320;

function ease(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

type MapLayers = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; void: { canvas: HTMLCanvasElement; origin: { x: number; y: number } } };

export class Engine {
  private ctx: CanvasRenderingContext2D;
  private layers = new Map<MapId, MapLayers>();
  private frame = 0;
  private last = 0;
  private clock = 0;
  private frameCount = 0;
  private mode: EngineMode = "frozen";
  private keys = new Set<string>();
  private pad = { dx: 0, dy: 0 };
  private target: { x: number; y: number; then: InteractableId | null } | null = null;
  private near: InteractableId | null = null;
  private zoom: { direction: "in" | "out"; start: number; from: View; to: View } | null = null;
  private zoomTarget: Rect = RIG_SCREEN;
  private zoomedIn = false;
  /** The floor lamp. Off dims the whole room a little. */
  lampOn = true;
  private view: View = { cx: 192, cy: 112, zoom: 1 };
  /** Jump the follow camera to its target on the next frame (a new map, the first frame). */
  private camSnap = true;
  private arrived = false;
  private map: GameMap = maps.room;
  private drifters: Drifter[] = [];
  private windowGlitch: WindowGlitch = nextWindowGlitch(0);
  /** Dev hook: freeze the window glitch at this many ms in (for screenshots), or null to run live. */
  private glitchHold: number | null = null;
  private tear: Tear | null = null;
  private fade: { canvas: HTMLCanvasElement; key: string } | null = null;
  private hatch = { open: 0, opening: false, start: 0 };
  /** The beanbag: sat on, shoved, and finally moved off the hole it was hiding. */
  private bag: BeanbagOffset | null = null;
  private bagSlide: { to: BeanbagOffset; from: BeanbagOffset; dir: string; start: number } | null = null;
  private push = { t: 0, dir: "" };
  private seat: { state: "off" | "sitting" | "sat"; from: { x: number; y: number }; start: number } = { state: "off", from: { x: 0, y: 0 }, start: 0 };
  /** Armed once the cadet has let go of the controls, so a held key cannot immediately leave the new map. */
  private portalArmed = false;
  /** What the car's readout shows. Empty draws a blank row. "STAY" means the last code went nowhere. */
  elevatorReadout = "";
  private elevatorFlash: { id: string; until: number } | null = null;
  /** Movement keys held back for the bridge deck's deliberate input lag. */
  private lagQueue: { key: string; down: boolean; at: number }[] = [];
  /** Which numbered logs the cadet kept; floor consoles dim once read. */
  keptLogs: number[] = [];
  player = { x: START_IN_ROOM.x, y: START_IN_ROOM.y, facing: "up" as Facing, step: 0, moving: false };
  linked = false;
  logRead = false;
  reducedMotion = false;
  promptEl: HTMLElement | null = null;
  sprites = new Map<SpriteName, LoadedSprite>();

  constructor(
    private canvas: HTMLCanvasElement,
    private events: EngineEvents,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;
  }

  private layersFor(map: GameMap): MapLayers {
    let layers = this.layers.get(map.id);
    if (!layers) {
      const canvas = document.createElement("canvas");
      canvas.width = map.w;
      canvas.height = map.h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D is not available");
      layers = { canvas, ctx, void: buildVoid(map.w, map.h, map.id) };
      this.layers.set(map.id, layers);
    }
    return layers;
  }

  start() {
    const loop = (now: number) => {
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
      this.last = now;
      this.tick(dt, now);
      this.render();
    };
    this.frame = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.frame);
  }

  get mapId(): MapId {
    return this.map.id;
  }

  get hatchOpen(): boolean {
    return this.hatch.open >= 1 || this.hatch.opening;
  }

  setMode(mode: EngineMode) {
    this.mode = mode;
    if (mode !== "room") {
      this.keys.clear();
      this.pad = { dx: 0, dy: 0 };
      this.target = null;
    }
  }

  /** Lets go of every held key, the d-pad and any tap-walk (a form opened on top of the room). */
  releaseInput() {
    this.keys.clear();
    this.pad = { dx: 0, dy: 0 };
    this.target = null;
  }

  /** Moves the cadet to another map: the hatch, the ladder, or the elevator. */
  setMap(id: MapId) {
    const from = this.map.id;
    this.map = maps[id];
    this.camSnap = true;
    this.drifters = [];
    this.near = null;
    this.target = null;
    this.portalArmed = false;
    this.events.onNear(null);
    const still = { step: 0, moving: false as const };
    this.lagQueue = [];
    const floorStart = FLOOR_STARTS[id];
    if (id === "chamber") {
      this.player = { x: CHAMBER_START.x, y: CHAMBER_START.y, facing: "down", ...still };
    } else if (id === "elevator") {
      this.player = { x: ELEVATOR_START.x, y: ELEVATOR_START.y, facing: "up", ...still };
      this.elevatorReadout = "";
      this.elevatorFlash = null;
    } else if (floorStart) {
      this.player = { x: floorStart.x, y: floorStart.y, facing: "down", ...still };
    } else if (from === "elevator") {
      this.player = { x: ELEVATOR_RETURN.x, y: ELEVATOR_RETURN.y, facing: "left", ...still };
    } else {
      this.player = { x: HATCH.x + HATCH.w / 2, y: HATCH.y + HATCH.h + 14, facing: "down", ...still };
    }
  }

  /** Lights a pad key for a moment. The room decides what the key does. */
  noteElevatorKey(id: string) {
    this.elevatorFlash = { id, until: performance.now() + 160 };
  }

  /** Slides the tilted tile aside. */
  toggleLamp() {
    this.lampOn = !this.lampOn;
  }

  openHatch() {
    if (this.hatch.open >= 1 || this.hatch.opening) return;
    if (this.reducedMotion) {
      this.hatch = { open: 1, opening: false, start: 0 };
      return;
    }
    this.hatch = { open: 0, opening: true, start: performance.now() };
  }

  /** Restores a saved beanbag position (the hole stays revealed). */
  restoreBeanbag(offset: BeanbagOffset | null) {
    this.bag = offset;
    placeBeanbag(offset);
  }

  get seated(): boolean {
    return this.seat.state !== "off";
  }

  /** Walks onto the beanbag and sits, or stands up again if already sitting. */
  toggleSeat() {
    if (this.seat.state !== "off") {
      this.standUp();
      return;
    }
    if (this.bagSlide) return;
    this.target = null;
    this.keys.clear();
    this.seat = { state: "sitting", from: { x: this.player.x, y: this.player.y }, start: performance.now() };
    this.player.moving = false;
    this.player.facing = "down";
    if (this.reducedMotion) this.finishSit();
  }

  private seatSpot(): { x: number; y: number } {
    const o = this.bagArt();
    return { x: o.x + 13, y: o.y + 16 };
  }

  private finishSit() {
    const spot = this.seatSpot();
    this.player.x = spot.x;
    this.player.y = spot.y;
    this.seat = { ...this.seat, state: "sat" };
    this.events.onSeat?.(true);
  }

  private standUp() {
    if (this.seat.state === "off") return;
    const was = this.seat.state;
    const spot = this.standSpot();
    this.player.x = spot.x;
    this.player.y = spot.y;
    this.seat = { state: "off", from: { x: 0, y: 0 }, start: 0 };
    this.player.moving = false;
    if (was === "sat") this.events.onSeat?.(false);
  }

  private standSpot(): { x: number; y: number } {
    const item = this.map.interactables.find((entry) => entry.id === "beanbag");
    return item ? { x: item.anchor.x, y: item.anchor.y } : { x: this.player.x, y: this.player.y + 12 };
  }

  /** Top-left of the beanbag's artwork right now: home, pushed, or part-way through a slide. */
  private bagArt(): { x: number; y: number } {
    let dx = this.bag?.dx ?? 0;
    let dy = this.bag?.dy ?? 0;
    if (this.bagSlide) {
      const k = Math.min(1, (performance.now() - this.bagSlide.start) / SLIDE_MS);
      const e = ease(k);
      const { from, to } = this.bagSlide;
      dx = from.dx + (to.dx - from.dx) * e;
      dy = from.dy + (to.dy - from.dy) * e;
    } else if (!this.bag) {
      const c = this.creep();
      dx = c.dx;
      dy = c.dy;
    }
    return { x: BEANBAG_HOME.x + dx, y: BEANBAG_HOME.y + dy };
  }

  /** While someone leans on it, the beanbag gives a pixel at a time, up to CREEP_PX. */
  private creep(): BeanbagOffset {
    const dir = this.push.dir as keyof typeof BEANBAG_PUSH | "";
    if (!dir || this.reducedMotion) return { dx: 0, dy: 0 };
    const n = Math.min(CREEP_PX, Math.floor((this.push.t / PUSH_SECONDS) * (CREEP_PX + 1)));
    const to = BEANBAG_PUSH[dir];
    return { dx: Math.sign(to.dx) * n, dy: Math.sign(to.dy) * n };
  }

  /** Dev and test hook: run the Moon flicker now, or freeze it `holdMs` in. */
  forceMoonGlitch(holdMs?: number | null) {
    const sec = performance.now() / 1000;
    // Frozen frames use the middle of every range, so screenshots are repeatable.
    const flashes = alienFlashes(typeof holdMs === "number" ? () => 0.5 : Math.random);
    const eyes = typeof holdMs === "number" || Math.random() < 0.6 ? 2 : 1;
    this.windowGlitch = { kind: "alien", start: sec, duration: (flashes[flashes.length - 1]?.[1] ?? 0) / 1000, flashes, eyes };
    this.glitchHold = typeof holdMs === "number" ? holdMs : null;
  }

  /** Leaning into the beanbag right now: the cadet switches to the push pose. */
  private get pushing(): boolean {
    return this.seat.state === "off" && ((this.push.dir !== "" && this.push.t > 0.05) || this.bagSlide !== null);
  }

  /** Whether the hole under the beanbag has been revealed. */
  get holeOpen(): boolean {
    return this.bag !== null;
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
    this.zoomTarget = RIG_SCREEN;
    this.zoomedIn = true;
    this.mode = "frozen";
  }

  /** Zooms into a rectangle of the room (the rig's screen, the corkboard) or back out of it. */
  zoomTo(direction: "in" | "out", target?: Rect) {
    if (direction === "in") this.zoomTarget = target ?? RIG_SCREEN;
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
      this.target = null;
      // On the bridge deck the steps land a beat after the keys: the input delay is the exhibit.
      if (this.map.id === "floor2015") this.lagQueue.push({ key: k, down: true, at: performance.now() });
      else this.keys.add(k);
      return true;
    }
    return false;
  }

  keyUp(key: string) {
    const k = key.toLowerCase();
    if (this.map.id === "floor2015") {
      this.lagQueue.push({ key: k, down: false, at: performance.now() });
      return;
    }
    this.keys.delete(k);
  }

  /** Applies bridge-lagged key events once their beat has passed. */
  private pumpLag(now: number) {
    while (this.lagQueue.length && now - (this.lagQueue[0]?.at ?? now) >= BRIDGE_LAG) {
      const entry = this.lagQueue.shift();
      if (!entry) break;
      if (entry.down) this.keys.add(entry.key);
      else this.keys.delete(entry.key);
    }
  }

  setPad(dx: number, dy: number) {
    this.pad = { dx, dy };
    if (dx || dy) this.target = null;
  }

  interactNear() {
    if (this.mode === "room" && this.near) this.events.onInteract(this.near);
  }

  /** A map point in CSS pixels relative to the canvas (the inverse of tap), for test runs. */
  worldToCss(wx: number, wy: number): { x: number; y: number } {
    const dpr = this.canvas.width / Math.max(1, this.canvas.clientWidth);
    const { ox, oy, zoom } = this.offset(this.view);
    return { x: (wx * zoom + ox) / dpr, y: (wy * zoom + oy) / dpr };
  }

  /** A tap or click on the canvas, in CSS pixels relative to the canvas. */
  tap(cssX: number, cssY: number) {
    if (this.mode !== "room") return;
    const dpr = this.canvas.width / Math.max(1, this.canvas.clientWidth);
    const { ox, oy, zoom } = this.offset(this.view);
    const wx = (cssX * dpr - ox) / zoom;
    const wy = (cssY * dpr - oy) / zoom;
    if (this.map.id === "elevator") {
      const key = elevatorKeyAt(wx, wy);
      if (key) {
        if (this.near === "keypad") {
          this.noteElevatorKey(key);
          this.events.onElevatorKey?.(key);
        } else {
          const pad = this.map.interactables.find((item) => item.id === "keypad");
          if (pad) this.target = { x: pad.anchor.x, y: pad.anchor.y, then: null };
        }
        return;
      }
    }
    const hit = this.map.interactables.find((item) => wx >= item.bounds.x && wx <= item.bounds.x + item.bounds.w && wy >= item.bounds.y && wy <= item.bounds.y + item.bounds.h);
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

  private blocked(x: number, y: number): boolean {
    return !feetAllowed(this.map, x, y);
  }

  /** Walks into the elevator, or back out through its doors. */
  private checkDoors() {
    if (this.seat.state !== "off") return;
    if (!this.portalArmed) {
      const held = this.keys.size > 0 || this.pad.dx !== 0 || this.pad.dy !== 0 || this.target !== null;
      if (!held) this.portalArmed = true;
      return;
    }
    const feet = feetBox(this.player.x, this.player.y);
    if (this.map.id === "room" && overlaps(feet, ELEVATOR_SILL)) {
      this.portalArmed = false;
      this.events.onEnterElevator?.();
      return;
    }
    if (this.map.id === "elevator" && overlaps(feet, ELEVATOR_EXIT_SILL)) {
      this.portalArmed = false;
      this.events.onLeaveElevator?.();
      return;
    }
    // On an era floor, the mat in front of the elevator door rides back to the car.
    const floorSill = FLOOR_DOOR_SILLS[this.map.id];
    if (floorSill && overlaps(feet, floorSill)) {
      this.portalArmed = false;
      this.events.onEnterElevator?.();
    }
  }

  /** Holding a direction into the beanbag for a couple of seconds shoves it aside. */
  private updatePush(dt: number, now: number, keyDx: number, keyDy: number) {
    const p = this.player;
    let dir: "left" | "right" | "up" | "down" | "" = "";
    if (this.map.id === "room" && !this.bag && !this.bagSlide && this.seat.state === "off" && (keyDx || keyDy)) {
      const horizontal = Math.abs(keyDx) >= Math.abs(keyDy);
      const d = horizontal ? (keyDx < 0 ? "left" : "right") : keyDy < 0 ? "up" : "down";
      const probe = feetBox(p.x + (horizontal ? Math.sign(keyDx) * 2 : 0), p.y + (horizontal ? 0 : Math.sign(keyDy) * 2));
      if (overlaps(probe, BEANBAG_SOLID) && !overlaps(feetBox(p.x, p.y), BEANBAG_SOLID) && canPlaceBeanbag(BEANBAG_PUSH[d])) dir = d;
    }
    if (!dir) {
      this.push.t = Math.max(0, this.push.t - dt * 1.5);
      if (this.push.t === 0) this.push.dir = "";
      return;
    }
    if (this.push.dir !== dir) this.push = { t: 0, dir };
    this.push.t += dt;
    p.facing = dir;
    p.moving = true;
    p.step += dt * 6;
    if (this.push.t >= PUSH_SECONDS) {
      this.bagSlide = { to: BEANBAG_PUSH[dir], from: this.creep(), dir, start: now };
    }
  }

  private tick(dt: number, now: number) {
    this.clock += this.reducedMotion ? dt * 0.25 : dt;
    const p = this.player;

    if (this.bagSlide && (now - this.bagSlide.start >= SLIDE_MS || this.reducedMotion)) {
      const to = this.bagSlide.to;
      placeBeanbag(to);
      this.bag = to;
      this.bagSlide = null;
      this.push = { t: 0, dir: "" };
      this.events.onBeanbagPushed?.(to);
    }

    if (this.hatch.opening) {
      const k = Math.min(1, (now - this.hatch.start) / HATCH_MS);
      this.hatch.open = ease(k);
      if (k >= 1) this.hatch = { open: 1, opening: false, start: 0 };
    }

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
      this.pumpLag(performance.now());
      let dx = 0;
      let dy = 0;
      if (this.keys.has("arrowleft") || this.keys.has("a")) dx -= 1;
      if (this.keys.has("arrowright") || this.keys.has("d")) dx += 1;
      if (this.keys.has("arrowup") || this.keys.has("w")) dy -= 1;
      if (this.keys.has("arrowdown") || this.keys.has("s")) dy += 1;
      dx += this.pad.dx;
      dy += this.pad.dy;
      const keyDx = dx;
      const keyDy = dy;

      if (this.seat.state !== "off") {
        if (this.seat.state === "sitting") {
          const k = Math.min(1, (now - this.seat.start) / SIT_MS);
          const spot = this.seatSpot();
          const e = ease(k);
          p.x = this.seat.from.x + (spot.x - this.seat.from.x) * e;
          p.y = this.seat.from.y + (spot.y - this.seat.from.y) * e - Math.sin(k * Math.PI) * 4;
          p.moving = k < 1;
          p.step += dt * 8;
          if (k >= 1) this.finishSit();
        }
        // Any move (a key, the d-pad, or a tap somewhere else) stands the cadet up.
        if (dx || dy || this.target) this.standUp();
        else {
          dx = 0;
          dy = 0;
        }
      }

      if (!dx && !dy && this.target && this.seat.state === "off") {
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
      } else if (this.seat.state === "off") {
        p.moving = false;
      }

      // Pushing counts any walking into the beanbag: keys, the d-pad, or a tap past it. A tap that
      // is on its way to sit on it does not push.
      const toSit = this.target?.then === "beanbag";
      this.updatePush(dt, now, toSit ? keyDx : dx, toSit ? keyDy : dy);
      // A tap-walk that runs into something stops, unless it is leaning on the beanbag.
      if (len > 0 && !p.moving && this.target && !this.target.then && !this.push.dir) this.target = null;

      let best: InteractableId | null = null;
      let bestDist = Infinity;
      for (const item of this.map.interactables) {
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
      this.checkDoors();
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
      // The follow camera eases after the cadet rather than riding locked to them.
      const target = this.baseView();
      const prev = this.view;
      if (this.camSnap || this.reducedMotion || prev.zoom !== target.zoom) this.view = target;
      else {
        const k = 1 - Math.exp(-dt * FOLLOW_RATE);
        this.view = { zoom: target.zoom, cx: prev.cx + (target.cx - prev.cx) * k, cy: prev.cy + (target.cy - prev.cy) * k };
      }
      this.camSnap = false;
    }

    // The simulation: loose pixels drift off the edges; now and then the frame tears.
    // Except on the clean floor, which renders clean. That is the whole point of it.
    const sec = now / 1000;
    if (this.map.id === "floor2024") {
      this.drifters = [];
      this.tear = null;
    } else if (!this.reducedMotion) {
      this.drifters = this.drifters.filter((d) => sec - d.born < d.life);
      while (this.drifters.length < DRIFTERS) {
        const d = spawnDrifter(this.map.w, this.map.h, sec);
        // Stagger the first batch so they do not all fade together.
        if (this.drifters.length < DRIFTERS && this.frameCount < 2) d.born -= Math.random() * d.life;
        this.drifters.push(d);
      }
      for (const d of this.drifters) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
      }
      if (!this.tear) this.tear = nextTear(sec, this.canvas.height || 600);
      if (this.tear && sec > this.tear.start + this.tear.duration) this.tear = nextTear(sec, this.canvas.height || 600);
      if (this.glitchHold === null && sec > this.windowGlitch.start + this.windowGlitch.duration) this.windowGlitch = nextWindowGlitch(sec);
    } else if (this.drifters.length === 0) {
      // Still frames: a fixed scatter of loose pixels, no motion.
      let seed = 1;
      const random = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (let i = 0; i < 40; i++) {
        const d = spawnDrifter(this.map.w, this.map.h, 0, random);
        d.x += d.vx * 1.5;
        d.y += d.vy * 1.5;
        d.vx = 0;
        d.vy = 0;
        d.life = Infinity;
        this.drifters.push(d);
      }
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

  /**
   * The walking camera: it rides with the cadet, zoomed in far enough that only part of the room
   * shows at once, clamped so the view never leaves the map by more than a strip of the void.
   */
  baseView(): View {
    const { w, h, dpr } = this.deviceSize();
    const mw = this.map.w;
    const mh = this.map.h;
    // The title strip and the controls hint live in the top and bottom 30 CSS px.
    const strip = Math.round(30 * dpr);
    // Both maps share one scale, set by the room, so the chunkiness never pops down the hatch.
    const room = maps.room;
    const fit = Math.min(w / room.w, Math.max(1, h - strip * 2) / room.h);
    // An integer scale keeps the pixel art crisp; small screens keep their 3 CSS px per native px.
    const zoom = Math.max(Math.round(3 * dpr), Math.round(fit * FOLLOW_ZOOM));
    // The car is one small scene with its pad high on the wall: show all of it instead of following.
    if (this.map.id === "elevator") {
      const whole = Math.max(1, Math.floor(Math.min(w / mw, Math.max(1, h - strip * 2) / mh)));
      return { zoom: Math.min(zoom, whole), cx: mw / 2, cy: mh / 2 };
    }
    // Follow, but let a strip of the void show past the walls.
    const pad = 20;
    const clamp = (value: number, half: number, size: number) => {
      const span = half / zoom;
      if (size + pad * 2 <= span * 2) return size / 2;
      return Math.min(size + pad - span, Math.max(span - pad, value));
    };
    return {
      zoom,
      cx: clamp(this.player.x, w / 2, mw),
      cy: clamp(this.player.y - 10, h / 2, mh),
    };
  }

  private screenView(): View {
    const { w, h } = this.deviceSize();
    const t = this.zoomTarget;
    const zoom = Math.max(w / t.w, h / t.h) * 1.06;
    return { zoom, cx: t.x + t.w / 2, cy: t.y + t.h / 2 };
  }

  private offset(view: View) {
    const { w, h } = this.deviceSize();
    return { ox: Math.round(w / 2 - view.cx * view.zoom), oy: Math.round(h / 2 - view.cy * view.zoom), zoom: view.zoom };
  }

  // ------------------------------------------------------------ drawing

  /** A swapped-in PNG sprite if there is one, else the code-drawn art. */
  private prop(name: Exclude<SpriteName, "cadet">, t: number, fallback: () => void, dx = 0, dy = 0) {
    const spot = PROP_SPOTS[name];
    if (!drawSprite(this.layersFor(this.map).ctx, this.sprites, name, spot.x + dx, spot.y + dy, { t })) fallback();
  }

  private drawRoom(g: CanvasRenderingContext2D, t: number) {
    const near = this.near;
    drawShell(g);
    drawWindow(g, t);
    if (!this.reducedMotion) {
      const sec = performance.now() / 1000;
      const glitch = this.windowGlitch;
      if (this.glitchHold !== null) drawWindowGlitch(g, WINDOW_RECT, glitch, this.glitchHold / 1000, this.frameCount);
      else if (sec >= glitch.start && sec < glitch.start + glitch.duration) drawWindowGlitch(g, WINDOW_RECT, glitch, sec - glitch.start, this.frameCount);
    }
    drawCorkboard(g, t);
    drawRug(g);
    drawCables(g);
    drawHatch(g, t, this.hatch.open, near === "hatch");

    const p = this.player;
    const bag = this.bagArt();
    // Leaning on it: the beanbag wobbles side to side as it gives.
    const shake = !this.reducedMotion && this.push.t > 0.08 && !this.bag && !this.bagSlide ? (Math.floor(this.clock * 16) % 2 ? 1 : -1) : 0;
    // The hole shows as soon as the beanbag starts to move off it.
    if (this.bag || this.bagSlide || (this.push.dir && this.push.t > 0.3)) drawHole(g, t, this.reducedMotion);
    const cabinets = partnerCabinets;
    const sprites: { y: number; draw: () => void }[] = [
      { y: 74, draw: () => drawRig(g, t, near === "rig" || this.mode !== "room", this.linked) },
      { y: 74, draw: () => this.prop("telescope", t, () => drawTelescope(g, t)) },
      { y: 75, draw: () => this.prop("lamp", t, () => drawLamp(g)) },
      { y: 126, draw: () => this.prop("vcr", t, () => drawVcrStation(g, t, near === "vcr")) },
      { y: bag.y + 20, draw: () => this.prop("beanbag", t, () => drawBeanbag(g, bag.x + shake, bag.y), bag.x - BEANBAG_HOME.x + shake, bag.y - BEANBAG_HOME.y) },
      ...(this.seat.state === "sat" ? [{ y: bag.y + 22, draw: () => drawBeanbagFront(g, bag.x + shake, bag.y) }] : []),
      { y: 146, draw: () => this.prop("cat", t, () => drawCat(g, t, near === "cat")) },
      { y: 150, draw: () => this.prop("tar", t, () => drawTarMachine(g, t, near === "tar")) },
      {
        y: 196,
        draw: () => {
          drawPartnerStage(g, t);
          cabinets.forEach((cab, i) => this.prop(cab.id, t, () => drawPartnerCabinet(g, t, cab, i, near === cab.id)));
          drawPartnerLights(g, t, cabinets);
        },
      },
      { y: 196, draw: () => this.prop("trnr", t, () => drawTrnrMachine(g, t, near === "trnr")) },
      { y: 196, draw: () => this.prop("crate", t, () => drawCrate(g, t)) },
      { y: 208, draw: () => this.prop("plant", t, () => drawPlant(g, t)) },
      { y: 88, draw: () => drawElevatorBay(g, t, near === "elevator") },
      { y: this.seat.state === "sat" ? bag.y + 21 : p.y, draw: () => this.drawPlayer(g) },
    ];
    sprites.sort((a, b) => a.y - b.y);
    for (const sprite of sprites) sprite.draw();
    if (!this.lampOn) {
      // The room dims, but not the window: the Moon is the light now.
      const win = WINDOW_RECT;
      g.fillStyle = "rgba(3, 5, 14, 0.42)";
      g.fillRect(0, 0, this.map.w, win.y);
      g.fillRect(0, win.y + win.h, this.map.w, this.map.h - win.y - win.h);
      g.fillRect(0, win.y, win.x, win.h);
      g.fillRect(win.x + win.w, win.y, this.map.w - win.x - win.w, win.h);
      g.globalCompositeOperation = "lighter";
      g.drawImage(moonlightLayer(this.map.w, this.map.h), 0, 0);
      g.globalCompositeOperation = "source-over";
      // A hint of the portal: blue light leaking from under the beanbag before it is moved.
      if (!this.bag && !this.bagSlide) {
        const bag = this.bagArt();
        drawPortalLeak(g, bag.x, bag.y, t, this.reducedMotion);
      }
    }
  }

  private drawPlayer(g: CanvasRenderingContext2D) {
    const p = this.player;
    const sat = this.seat.state === "sat";
    const lower = sat ? 2 : 0;
    if (!drawSprite(g, this.sprites, "cadet", p.x, p.y + lower, { facing: sat ? "down" : p.facing, moving: p.moving, step: p.step })) {
      if (sat) drawCadetSeated(g, p.x, p.y);
      else drawCadet(g, p.x, p.y, p.facing, p.step, p.moving, this.pushing);
    }
  }

  private render() {
    this.frameCount++;
    const layers = this.layersFor(this.map);
    const g = layers.ctx;
    const t = this.reducedMotion ? Math.floor(this.clock) : this.clock;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, this.map.w, this.map.h);
    if (this.map.id === "room") {
      this.drawRoom(g, t);
    } else if (this.map.id === "chamber") {
      drawChamber(g, t, this.near, this.logRead);
      this.drawPlayer(g);
    } else if (this.map.id === "floor2015") {
      drawBridgeDeck(g, t, this.near, this.keptLogs.includes(2));
      this.drawPlayer(g);
    } else if (this.map.id === "floor2018") {
      drawGarden(g, t, this.near);
      this.drawPlayer(g);
    } else if (this.map.id === "floor2024") {
      drawCleanFloor(g, t, this.near, this.keptLogs.includes(4));
      this.drawPlayer(g);
    } else {
      const flash = this.elevatorFlash && performance.now() < this.elevatorFlash.until ? this.elevatorFlash.id : null;
      drawElevator(g, t, this.near, this.elevatorReadout, flash);
      this.drawPlayer(g);
    }

    const ctx = this.ctx;
    const { w, h, dpr } = this.deviceSize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#04060a";
    ctx.fillRect(0, 0, w, h);
    const { ox, oy, zoom } = this.offset(this.view);
    const size = (n: number) => Math.round(n * zoom);

    // The void first, aligned to the map so its grid continues the room's tiles.
    const v = layers.void;
    ctx.drawImage(v.canvas, ox - Math.round(v.origin.x * zoom), oy - Math.round(v.origin.y * zoom), size(v.canvas.width), size(v.canvas.height));
    ctx.drawImage(layers.canvas, ox, oy, size(this.map.w), size(this.map.h));

    // Loose pixels drifting away from the edges.
    const sec = performance.now() / 1000;
    const unit = Math.max(1, Math.round(zoom));
    for (const d of this.drifters) {
      const age = this.reducedMotion ? 0.3 : (sec - d.born) / d.life;
      const alpha = age < 0.15 ? age / 0.15 : 1 - (age - 0.15) / 0.85;
      if (alpha <= 0) continue;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = d.color;
      ctx.fillRect(Math.round(ox + Math.floor(d.x) * zoom), Math.round(oy + Math.floor(d.y) * zoom), unit * d.w, unit * d.h);
    }
    ctx.globalAlpha = 1;

    // The screen's own borders fade out in dithered steps.
    if (!this.zoom && !this.zoomedIn) {
      const cell = Math.max(2, Math.round(2 * dpr));
      const key = `${w}x${h}x${cell}`;
      if (!this.fade || this.fade.key !== key) this.fade = { canvas: buildScreenFade(w, h, cell), key };
      ctx.drawImage(this.fade.canvas, 0, 0);
    }

    // A rare RGB tear across the frame.
    if (this.tear && !this.reducedMotion && !this.zoomedIn && sec >= this.tear.start && sec < this.tear.start + this.tear.duration) {
      drawTear(ctx, this.tear, unit);
    }

    // Float the prompt over the object the cadet is next to.
    if (this.promptEl) {
      const near = this.near;
      const item = near ? this.map.interactables.find((entry) => entry.id === near) : null;
      if (item && this.mode === "room") {
        const cssScale = w / Math.max(1, this.canvas.clientWidth);
        // The follow camera can leave the prompt's spot just off screen: pin it inside the view.
        const cw = this.canvas.clientWidth;
        const ch = this.canvas.clientHeight;
        const sx = Math.min(cw - 70, Math.max(70, (ox + item.promptAt.x * zoom) / cssScale));
        const sy = Math.min(ch - 64, Math.max(36, (oy + item.promptAt.y * zoom) / cssScale));
        this.promptEl.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, 0)`;
      }
    }
  }
}
