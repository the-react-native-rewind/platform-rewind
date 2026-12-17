import { drawMachinePools, drawScreenHalos, GLOW_SOURCES, type GlowSource } from "@/game/glow";
import {
  drawBeanbag,
  drawBeanbagFront,
  drawCables,
  drawCadet,
  drawCadetSeated,
  drawCadetReaching,
  drawWallContact,
  drawCat,
  drawCatAwake,
  drawCatEyes,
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
  drawVent,
  drawWindow,
  type Facing,
} from "@/game/art";
import { drawBridgeDeck, drawChamber, drawCleanFloor, drawElevator, drawElevatorBay, drawGarden, drawHatch, drawHole, drawPortalHalo, drawPortalLeak, drawPartnerCabinet, drawPartnerLights, drawPartnerStage } from "@/game/art-extra";
import {
  BEANBAG_HOME,
  BEANBAG_PUSH,
  CAT_HOME,
  CAT_SOLID,
  HOLE_RECT,
  placeCat,
  pushTarget,
  grabHolds,
  pushStarts,
  FLOOR_TOP,
  BAG_WALL_OVERLAP,
  sideOf,
  pullTarget,
  OPPOSITE,
  ventReady,
  WALK_BOUNDS,
  BEANBAG_SOLID,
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
  VOID_PAD,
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
  drawMoonlight,
  type MoonBlocker,
  nextWindowGlitch,
  spawnDrifter,
  type Drifter,
  type Tear,
  type WindowGlitch,
} from "@/game/sim";
import { drawSprite, PROP_SPOTS, type LoadedSprite, type SpriteName } from "@/game/sprites";
import { arriveInChamber, AWAY_S, CAT_RESPAWN_S, catPlace, FOLLOW_UP_S, newCat, pickExit, sendHome, spookCat, stepCat, stepChamberCat, type Cat, type CatExit, type CatPlace } from "@/game/cat";
import { partnerCabinets } from "@/data/partnerCabinets";

export type EngineMode = "intro" | "room" | "frozen";

export type EngineEvents = {
  onNear(id: InteractableId | null): void;
  onInteract(id: InteractableId): void;
  onIntroArrive(): void;
  onZoomDone(direction: "in" | "out"): void;
  /** The cadet sat down or stood up. */
  onSeat?(seated: boolean): void;
  /** A push (or pull) held long enough to speed up. */
  onFastPush?(): void;
  /** The cadet is standing on the beanbag under the vent. */
  onPerched?(): void;
  /** The beanbag was pushed aside, for good. */
  onBeanbagPushed?(offset: BeanbagOffset): void;
  /** The cadet walked into the open elevator. */
  onEnterElevator?(): void;
  /** The cadet walked back out of the car. */
  onLeaveElevator?(): void;
  /** A key on the elevator pad. */
  onElevatorKey?(key: ElevatorKeyId): void;
  /** A footfall while walking (for a very soft step sound). */
  onStep?(): void;
};

type View = { cx: number; cy: number; zoom: number };

const SPEED = 74; // native pixels per second
/** How long the bridge deck holds a keypress before the step lands. The delay is the exhibit. */
const BRIDGE_LAG = 150;
/** How quickly the camera catches the cadet up, per second: lower trails further behind. */
const FOLLOW_RATE = 7;
const ZOOM_MS = 1500;
const HATCH_MS = 650;
const DRIFTERS = 90;
/** How long to lean on the beanbag before it gives. */
const PUSH_SECONDS = 0.32;
/** How far it creeps (native px) while you lean on it, before the slide. */
const CREEP_PX = 3;
const SLIDE_MS = 170;
/** After this long pushing (or pulling) without a break, the beanbag goes twice as fast. */
export const FAST_AFTER_S = 3;
const FAST_PUSH_SECONDS = 0.12;
const FAST_SLIDE_MS = 120;
const CLIMB_MS = 560;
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
  private bagSlide: { to: BeanbagOffset; from: BeanbagOffset; dir: string; start: number; ms: number } | null = null;
  private push = { t: 0, dir: "" };
  /** Hold of the beanbag: which way, and where on it the cadet stands (relative to its artwork). */
  private grab: { dir: keyof typeof BEANBAG_PUSH; ox: number; oy: number; mode: "push" | "pull" } | null = null;
  /** The pull button (Shift or B, or the on-screen one) is held. */
  private pullHeld = false;
  /** Seconds of leaning while pulling, before the beanbag comes along a step. */
  private pullT = 0;
  /** Seconds of unbroken pushing or pulling; past FAST_AFTER_S it goes twice as fast. */
  private pushRun = 0;
  private fast = false;
  /** Standing on top of the beanbag (to reach the vent). */
  private perch: { state: "off" | "climbing" | "up"; from: { x: number; y: number }; start: number } = { state: "off", from: { x: 0, y: 0 }, start: 0 };
  /** The cat while it is down in the chamber (chamber coordinates). */
  private chamberCat: Cat = newCat();
  /** Seconds the cat has been out of the room, for the hard return limit. */
  private catOut = 0;
  /** Pixel the cat: asleep on the rug by day, up and about with the light off. */
  private cat: Cat = newCat();
  private catEyes: { x: number; y: number }[] = [];
  /** The vent cover is off (the cadet has been through). */
  ventOpen = false;
  /** Night drawing: the objects go on their own layer so the darkness can be put over them alone. */
  private objects: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
  private drawCtx: CanvasRenderingContext2D | null = null;
  /** Night: the lit screens as drawn, before anything else covered them. */
  private litCaptures: { rect: Rect; data: ImageData }[] = [];
  private glowCanvas: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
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
      this.pullHeld = false;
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
    this.grab = null;
    this.perch = { state: "off", from: { x: 0, y: 0 }, start: 0 };
    this.lagQueue = [];
    const floorStart = FLOOR_STARTS[id];
    if (id === "chamber") {
      this.player = { x: CHAMBER_START.x, y: CHAMBER_START.y, facing: "down", step: 0, moving: false };
      // The cat ran down the hatch: it is on the ladder when the cadet gets there.
      if (catPlace(this.cat) === "chamber") arriveInChamber(this.chamberCat);
    } else if (id === "elevator") {
      this.player = { x: ELEVATOR_START.x, y: ELEVATOR_START.y, facing: "up", step: 0, moving: false };
      this.elevatorReadout = "";
      this.elevatorFlash = null;
    } else if (floorStart) {
      this.player = { x: floorStart.x, y: floorStart.y, facing: "down", step: 0, moving: false };
    } else if (from === "elevator") {
      this.player = { x: ELEVATOR_RETURN.x, y: ELEVATOR_RETURN.y, facing: "left", step: 0, moving: false };
    } else {
      this.player = { x: HATCH.x + HATCH.w / 2, y: HATCH.y + HATCH.h + 14, facing: "down", step: 0, moving: false };
      // Back up the ladder: the cat follows a moment later.
      if (catPlace(this.cat) === "chamber") this.cat.t = Math.max(this.cat.t, AWAY_S - FOLLOW_UP_S);
    }
  }

  /** Lights a pad key for a moment. The room decides what the key does. */
  noteElevatorKey(id: string) {
    this.elevatorFlash = { id, until: performance.now() + 160 };
  }

  /** The ways out of the room that are open right now. */
  openExits(): CatExit[] {
    const exits: CatExit[] = [];
    const bag = this.bagArt();
    if (this.bag !== null && !this.bagSlide && !this.bagCoversHole(bag)) exits.push("portal");
    if (this.hatch.open >= 1) exits.push("hatch");
    if (this.ventOpen) exits.push("vent");
    return exits;
  }

  get night(): boolean {
    return !this.lampOn;
  }

  /** Petted in the dark: zoomies, then out through an open exit if there is one. Returns where it went. */
  spookCat(): CatExit | null {
    const exit = pickExit(this.openExits(), Math.random);
    spookCat(this.cat, exit, this.reducedMotion);
    return exit;
  }

  /** Where Pixel is: in the room, or in the scene behind the exit he took. */
  get catPlace(): CatPlace {
    return catPlace(this.cat);
  }

  /** The cat in the chamber, for test runs. */
  get chamberCatSpot(): { x: number; y: number; pose: string } {
    return { x: Math.round(this.chamberCat.x), y: Math.round(this.chamberCat.y), pose: this.chamberCat.pose };
  }

  /** Hold or let go of the beanbag to pull it (Shift or B, or the on-screen Pull button). */
  setPull(on: boolean) {
    this.pullHeld = on && this.mode === "room";
    if (!this.pullHeld && this.grab?.mode === "pull") this.grab = null;
  }

  get perched(): boolean {
    return this.perch.state !== "off";
  }

  /** Climbs straight up onto the beanbag and stands on it, looking up (it is under the vent). */
  climbCouch(): boolean {
    if (this.map.id !== "room" || this.seat.state !== "off" || this.perch.state !== "off" || this.bagSlide) return false;
    this.grab = null;
    this.target = null;
    this.keys.clear();
    this.pad = { dx: 0, dy: 0 };
    // From straight in front of it, so the climb is straight up.
    const front = this.standSpot();
    this.player.x = front.x;
    this.player.y = front.y;
    this.player.facing = "up";
    this.perch = { state: "climbing", from: front, start: performance.now() };
    if (this.reducedMotion) this.finishClimb();
    return true;
  }

  /** Where the cadet's feet are when standing on top of the beanbag. */
  private perchSpot(): { x: number; y: number } {
    const o = this.bagArt();
    // Feet on the top of the back cushion: as high as the beanbag lifts the cadet, right under the vent.
    return { x: o.x + 13, y: o.y + 1 };
  }

  private finishClimb() {
    const spot = this.perchSpot();
    this.player.x = spot.x;
    this.player.y = spot.y;
    this.player.facing = "up";
    this.player.moving = false;
    this.perch = { ...this.perch, state: "up" };
    this.events.onPerched?.();
  }

  private climbDown() {
    const spot = this.standSpot();
    this.player.x = spot.x;
    this.player.y = spot.y;
    this.player.facing = "down";
    this.perch = { state: "off", from: { x: 0, y: 0 }, start: 0 };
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
    this.grab = null;
    this.bag = offset;
    placeBeanbag(offset);
  }

  /** The beanbag is up against the wall under the vent: it can be opened. */
  get ventReady(): boolean {
    return !this.bagSlide && ventReady(this.bag);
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
    if (this.bagSlide || this.perch.state !== "off") return;
    this.grab = null;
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
      const k = Math.min(1, (performance.now() - this.bagSlide.start) / this.bagSlide.ms);
      const e = ease(k);
      const { from, to } = this.bagSlide;
      dx = from.dx + (to.dx - from.dx) * e;
      dy = from.dy + (to.dy - from.dy) * e;
    } else {
      const c = this.creep();
      dx += c.dx;
      dy += c.dy;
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
    return this.seat.state === "off" && this.perch.state === "off" && (this.grab !== null || (this.push.dir !== "" && this.push.t > 0.05) || this.bagSlide !== null);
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
    if (k === "shift" || k === "b") {
      this.setPull(true);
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
    if (k === "shift" || k === "b") this.setPull(false);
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

  /**
   * Leaning into the beanbag shoves it one grid step, like a box. It only starts from one end, square
   * on, walking straight into it ("push through"); once the cadet has hold, holding on keeps it going.
   */
  private updatePush(dt: number, now: number, keyDx: number, keyDy: number) {
    const p = this.player;
    let dir: "left" | "right" | "up" | "down" | "" = "";
    if (this.map.id === "room" && !this.bagSlide && this.seat.state === "off" && this.perch.state === "off" && (keyDx || keyDy)) {
      if (this.grab?.mode === "push") {
        const d = this.grab.dir;
        const u = BEANBAG_PUSH[d];
        const probe = feetBox(p.x + Math.sign(u.dx) * 2, p.y + Math.sign(u.dy) * 2);
        if (overlaps(probe, BEANBAG_SOLID) && !overlaps(feetBox(p.x, p.y), BEANBAG_SOLID) && pushTarget(this.bag, d)) dir = d;
      } else if (!this.grab) {
        const d = pushStarts(p.x, p.y, keyDx, keyDy);
        if (d && pushTarget(this.bag, d)) dir = d;
      }
    }
    if (!dir) {
      this.push.t = Math.max(0, this.push.t - dt * 1.5);
      if (this.push.t === 0) this.push.dir = "";
      return;
    }
    if (this.push.dir !== dir) this.push = { t: 0, dir };
    if (!this.grab && this.push.t + dt > 0.05) this.takeHold(dir);
    this.push.t += dt;
    p.facing = dir;
    p.moving = true;
    p.step += dt * (this.fast ? 12 : 6);
    if (this.push.t >= (this.fast ? FAST_PUSH_SECONDS : PUSH_SECONDS)) {
      const c = this.fast ? { dx: 0, dy: 0 } : this.creep();
      const from = { dx: (this.bag?.dx ?? 0) + c.dx, dy: (this.bag?.dy ?? 0) + c.dy };
      const to = pushTarget(this.bag, dir);
      if (to) this.bagSlide = { to, from, dir, start: now, ms: this.fast ? FAST_SLIDE_MS : SLIDE_MS };
    }
  }

  /** Pulling: holding the pull button against the beanbag and backing away drags it along. */
  private updatePull(dt: number, now: number, leaning: boolean) {
    const g = this.grab;
    if (!g || g.mode !== "pull") return;
    const p = this.player;
    p.facing = OPPOSITE[g.dir];
    if (!leaning || this.bagSlide) {
      if (!leaning) this.pullT = 0;
      return;
    }
    this.pullT += dt;
    p.step += dt * (this.fast ? 12 : 6);
    if (this.pullT >= (this.fast ? FAST_PUSH_SECONDS : PUSH_SECONDS)) {
      this.pullT = 0;
      const to = pullTarget(this.bag, g.dir, p);
      const from = { dx: this.bag?.dx ?? 0, dy: this.bag?.dy ?? 0 };
      if (to) this.bagSlide = { to, from, dir: g.dir, start: now, ms: this.fast ? FAST_SLIDE_MS : SLIDE_MS };
    }
  }

  /** Where the beanbag's artwork is, without the lean (creep): mid-slide it is on its way. */
  private bagBase(now: number): { x: number; y: number } {
    let dx = this.bag?.dx ?? 0;
    let dy = this.bag?.dy ?? 0;
    if (this.bagSlide) {
      const e = this.reducedMotion ? 1 : ease(Math.min(1, (now - this.bagSlide.start) / this.bagSlide.ms));
      dx += (this.bagSlide.to.dx - dx) * e;
      dy += (this.bagSlide.to.dy - dy) * e;
    }
    return { x: BEANBAG_HOME.x + dx, y: BEANBAG_HOME.y + dy };
  }

  /**
   * Grab the beanbag: from now on the cadet stays at the same spot on its face, square on to it
   * (the feet slid in so they are fully against the face), and moves with it.
   */
  private takeHold(dir: keyof typeof BEANBAG_PUSH) {
    const p = this.player;
    const s = BEANBAG_SOLID;
    let { x, y } = p;
    if (dir === "up" || dir === "down") x = Math.min(Math.max(x, s.x + 5), s.x + s.w - 5);
    else y = Math.min(Math.max(y, s.y + 4), s.y + s.h);
    if (this.blockedBy(x, y, [BEANBAG_SOLID])) ({ x, y } = p);
    p.x = x;
    p.y = y;
    const base = this.bagBase(performance.now());
    this.grab = { dir, ox: x - base.x, oy: y - base.y, mode: "push" };
  }

  /** Like blocked(), leaving some solids out. */
  private blockedBy(x: number, y: number, ignore: Rect[]): boolean {
    const box = feetBox(x, y);
    const b = this.map.walk;
    if (box.x < b.x || box.y < b.y || box.x + box.w > b.x + b.w || box.y + box.h > b.y + b.h) return true;
    return this.map.solids.some((solid) => !ignore.includes(solid) && overlaps(box, solid));
  }

  /** The cat's footprint can stand here (artwork top-left): on the floor, clear of furniture, the hole and the cadet. */
  private catFits = (x: number, y: number): boolean => {
    const foot = { x: x + 2, y: y + 2, w: 18, h: 6 };
    const w = WALK_BOUNDS;
    if (foot.x < w.x || foot.y < w.y || foot.x + foot.w > w.x + w.w || foot.y + foot.h > w.y + w.h) return false;
    if (overlaps(foot, HATCH) || overlaps(foot, HOLE_RECT)) return false;
    if (maps.room.solids.some((solid) => solid !== CAT_SOLID && overlaps(foot, solid))) return false;
    const me = feetBox(this.player.x, this.player.y);
    return !overlaps(foot, { x: me.x - 4, y: me.y - 5, w: me.w + 8, h: me.h + 10 });
  };

  private tick(dt: number, now: number) {
    this.clock += this.reducedMotion ? dt * 0.25 : dt;
    const p = this.player;

    if (this.bagSlide && (now - this.bagSlide.start >= this.bagSlide.ms || this.reducedMotion)) {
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

      // Standing on the beanbag: climbing up, then looking up at the vent. Any move climbs down.
      if (this.perch.state !== "off") {
        if (this.perch.state === "climbing") {
          const k = Math.min(1, (now - this.perch.start) / CLIMB_MS);
          const spot = this.perchSpot();
          const e = ease(k);
          p.x = this.perch.from.x + (spot.x - this.perch.from.x) * e;
          p.y = this.perch.from.y + (spot.y - this.perch.from.y) * e - Math.round(Math.sin(k * Math.PI) * 6);
          p.facing = "up";
          p.moving = k < 1;
          p.step += dt * 8;
          if (k >= 1) this.finishClimb();
          dx = 0;
          dy = 0;
        } else if (dx || dy || this.target) {
          this.climbDown();
        } else {
          dx = 0;
          dy = 0;
        }
      }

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

      // Holding the beanbag: the cadet stays on its face and moves with it, and the input only
      // pushes. A clearly different direction (or sitting down, or leaving) lets go.
      if (this.grab && (this.map.id !== "room" || this.seat.state !== "off" || this.perch.state !== "off" || this.target?.then === "beanbag" || !grabHolds(this.grab.dir, dx, dy) || (this.grab.mode === "pull" && !this.pullHeld))) this.grab = null;
      // The pull button against the beanbag takes hold of it from that side; backing away pulls.
      if (!this.grab && this.pullHeld && this.map.id === "room" && this.seat.state === "off" && this.perch.state === "off" && !this.bagSlide) {
        const side = sideOf(p.x, p.y);
        if (side && grabHolds(side, dx, dy)) {
          const base = this.bagBase(now);
          this.grab = { dir: side, ox: p.x - base.x, oy: p.y - base.y, mode: "pull" };
          this.pullT = 0;
        }
      }
      if (this.grab) {
        const base = this.bagBase(now);
        const gx = base.x + this.grab.ox;
        const gy = base.y + this.grab.oy;
        if (this.blockedBy(gx, gy, [BEANBAG_SOLID])) this.grab = null;
        else {
          p.x = gx;
          p.y = gy;
        }
      }
      if (this.grab) {
        const u = BEANBAG_PUSH[this.grab.dir];
        const leaning = dx !== 0 || dy !== 0;
        if (this.grab.mode === "pull") this.updatePull(dt, now, leaning);
        else {
          p.facing = this.grab.dir;
          this.updatePush(dt, now, leaning ? Math.sign(u.dx) : 0, leaning ? Math.sign(u.dy) : 0);
        }
        p.moving = this.pushing && (leaning || this.bagSlide !== null);
        if (!leaning) p.step = Math.floor(p.step);
        // Keep at it for a while and it speeds up.
        const working = leaning && (this.bagSlide !== null || this.push.dir !== "" || this.pullT > 0);
        this.pushRun = working ? this.pushRun + dt : 0;
        if (!this.fast && this.pushRun > FAST_AFTER_S) {
          this.fast = true;
          this.events.onFastPush?.();
        }
        if (!working && !this.bagSlide) this.fast = false;
        // A tap past the beanbag pushes until it cannot go further, then stops.
        if (this.target && !this.bagSlide && !this.push.dir) this.target = null;
      } else {
        this.pushRun = 0;
        if (!this.bagSlide) this.fast = false;
      }

      const len = this.grab ? 0 : Math.hypot(dx, dy);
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
        const stepBefore = Math.floor(p.step / 2);
        p.step += dt * 9;
        if (p.moving && Math.floor(p.step / 2) !== stepBefore) this.events.onStep?.();
      } else if (this.seat.state === "off" && this.perch.state === "off" && !this.grab) {
        p.moving = false;
      }

      // Pushing counts any walking into the beanbag: keys, the d-pad, or a tap past it. A tap that
      // is on its way to sit on it does not push.
      const toSit = this.target?.then === "beanbag";
      if (!this.grab) this.updatePush(dt, now, toSit ? keyDx : dx, toSit ? keyDy : dy);
      if (this.map.id === "room") {
        stepCat(this.cat, dt, !this.lampOn, { fits: this.catFits, rand: Math.random, player: this.player, calm: this.reducedMotion });
        // Out of the room, the cat takes up no floor and cannot be petted.
        if (this.cat.pose === "gone") placeCat(-200, -200);
        else placeCat(this.cat.x, this.cat.y);
      } else if (catPlace(this.cat) === "chamber") {
        // Down here with the cadet: it keeps the cadet company and waits.
        stepChamberCat(this.chamberCat, dt, this.player, Math.random);
      } else if (this.cat.pose === "gone") {
        this.cat.t += dt;
      }
      // Whatever happened, it is back within the hard limit.
      this.catOut = this.cat.pose === "gone" ? this.catOut + dt : 0;
      if (this.catOut >= CAT_RESPAWN_S) {
        this.catOut = 0;
        sendHome(this.cat);
      }
      // A tap-walk that runs into something stops, unless it is leaning on the beanbag.
      if (len > 0 && !p.moving && this.target && !this.target.then && !this.push.dir) this.target = null;

      let best: InteractableId | null = null;
      let bestDist = Infinity;
      for (const item of this.map.interactables) {
        let d = Math.hypot(item.anchor.x - p.x, item.anchor.y - p.y);
        if (item.id === "beanbag" && this.map.id === "room" && this.perch.state === "off") {
          // Sitting works from any side: right up against it counts as near.
          const f = feetBox(p.x, p.y);
          const s = BEANBAG_SOLID;
          const gx = Math.max(s.x - (f.x + f.w), f.x - (s.x + s.w), 0);
          const gy = Math.max(s.y - (f.y + f.h), f.y - (s.y + s.h), 0);
          const touch = Math.hypot(gx, gy);
          if (touch <= 6) d = Math.min(d, touch + 6);
        }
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

  baseView(): View {
    const { w, h, dpr } = this.deviceSize();
    const mw = this.map.w;
    const mh = this.map.h;
    // The title strip and the controls hint live in the top and bottom 30 CSS px: the room must not reach them.
    const strip = Math.round(30 * dpr);
    const fitH = (hh: number) => Math.max(1, h - strip * 2) / hh;
    let fit = Math.floor(Math.min(w / (mw + VOID_PAD.x * 2), fitH(mh)));
    if (this.map.id !== "room") {
      // The smaller scenes (chamber, car, era floors) should not be drawn far chunkier than the room.
      const room = maps.room;
      const roomFit = Math.floor(Math.min(w / (room.w + VOID_PAD.x * 2), fitH(room.h)));
      fit = Math.min(fit, roomFit + 1);
    }
    if (fit / dpr >= 2) return { zoom: fit, cx: mw / 2, cy: mh / 2 };
    const tight = Math.floor(Math.min(w / mw, h / mh));
    if (tight / dpr >= 2 && this.map.id !== "room") return { zoom: tight, cx: mw / 2, cy: mh / 2 };
    const zoom = Math.max(1, Math.round(3 * dpr));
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
    if (!drawSprite(this.drawCtx ?? this.layersFor(this.map).ctx, this.sprites, name, spot.x + dx, spot.y + dy, { t })) fallback();
  }

  private objectsLayer() {
    if (!this.objects) {
      const canvas = document.createElement("canvas");
      canvas.width = this.map.w;
      canvas.height = this.map.h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Canvas 2D is not available");
      this.objects = { canvas, ctx };
    }
    return this.objects;
  }

  /** The darkness of a room with the light off: everything but the window, which is the moon's. */
  private dim(g: CanvasRenderingContext2D) {
    const win = WINDOW_RECT;
    g.fillStyle = "rgba(3, 5, 14, 0.42)";
    g.fillRect(0, 0, this.map.w, win.y);
    g.fillRect(0, win.y + win.h, this.map.w, this.map.h - win.y - win.h);
    g.fillRect(0, win.y, win.x, win.h);
    g.fillRect(win.x + win.w, win.y, this.map.w - win.x - win.w, win.h);
  }

  /**
   * The lit screens, at full brightness, on a canvas of their own. A pixel only counts if nothing was
   * drawn over it after its machine (the cadet walking in front keeps the room's darkness).
   */
  private machineLight(sg: CanvasRenderingContext2D): HTMLCanvasElement | null {
    if (!this.litCaptures.length) return null;
    if (!this.glowCanvas) {
      const canvas = document.createElement("canvas");
      canvas.width = this.map.w;
      canvas.height = this.map.h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      this.glowCanvas = { canvas, ctx };
    }
    const { canvas, ctx } = this.glowCanvas;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const { rect, data } of this.litCaptures) {
      const now = sg.getImageData(rect.x, rect.y, rect.w, rect.h).data;
      const keep = data.data;
      for (let i = 0; i < keep.length; i += 4) {
        if (now[i] !== keep[i] || now[i + 1] !== keep[i + 1] || now[i + 2] !== keep[i + 2] || now[i + 3] !== keep[i + 3]) keep[i + 3] = 0;
      }
      ctx.putImageData(data, rect.x, rect.y);
    }
    return canvas;
  }

  /** Does the beanbag sit over the portal (at least half of it)? */
  private bagCoversHole(bag: { x: number; y: number }): boolean {
    const w = Math.min(bag.x + 26, HOLE_RECT.x + HOLE_RECT.w) - Math.max(bag.x, HOLE_RECT.x);
    const h = Math.min(bag.y + 18, HOLE_RECT.y + HOLE_RECT.h) - Math.max(bag.y, HOLE_RECT.y);
    return w > 0 && h > 0 && w * h >= (HOLE_RECT.w * HOLE_RECT.h) / 2;
  }

  private drawRoom(g: CanvasRenderingContext2D, t: number) {
    const near = this.near;
    const night = !this.lampOn;
    // The room itself: walls, window, board, vent, rug, cables, hatch.
    drawShell(g);
    drawWindow(g, t);
    if (!this.reducedMotion) {
      const sec = performance.now() / 1000;
      const glitch = this.windowGlitch;
      if (this.glitchHold !== null) drawWindowGlitch(g, WINDOW_RECT, glitch, this.glitchHold / 1000, this.frameCount);
      else if (sec >= glitch.start && sec < glitch.start + glitch.duration) drawWindowGlitch(g, WINDOW_RECT, glitch, sec - glitch.start, this.frameCount);
    }
    drawCorkboard(g, t);
    drawVent(g, this.ventOpen);
    drawRug(g);
    drawCables(g);
    drawHatch(g, t, this.hatch.open, near === "hatch");

    const p = this.player;
    const bag = this.bagArt();
    // Pushed back against the wall: it stands on the floor in front of the skirting, with a shadow.
    if (bag.y <= FLOOR_TOP - BAG_WALL_OVERLAP + 6) drawWallContact(g, Math.round(bag.x), Math.round(bag.y));
    const cat = this.cat;
    // Leaning on it: the beanbag wobbles side to side as it gives.
    const shake = !this.reducedMotion && this.push.t > 0.08 && !this.bagSlide ? (Math.floor(this.clock * 16) % 2 ? 1 : -1) : 0;
    const holeShown = this.bag !== null || this.bagSlide !== null || (this.push.dir !== "" && this.push.t > 0.3);

    if (night) {
      // Darkness goes on the room first. Then the Moon's light falls on the wall and the floor, and the
      // cadet, the cat and the beanbag stand in it: they block it and throw shadows, never sit under it.
      this.dim(g);
      const feet = feetBox(p.x, p.y);
      const blockers: MoonBlocker[] = [
        { rect: { x: bag.x + 1, y: bag.y + 8, w: 24, h: 10 }, length: 12 },
      ];
      if (cat.pose !== "gone") blockers.push({ rect: { x: Math.round(cat.x) + 2, y: Math.round(cat.y) + 5, w: 18, h: 6 }, length: 8 });
      if (this.seat.state === "off" && this.perch.state === "off") blockers.push({ rect: { x: feet.x, y: feet.y, w: feet.w, h: feet.h }, length: 17 });
      drawMoonlight(g, this.map.w, this.map.h, blockers);
    }
    // The portal, after the darkness: it keeps its own light.
    if (holeShown) {
      drawHole(g, t, this.reducedMotion);
      if (night) {
        // The cadet, the cat and the beanbag stand in the portal's light and throw shadows away from it.
        const feet = feetBox(p.x, p.y);
        const portalBlockers: MoonBlocker[] = [];
        if (this.seat.state === "off" && this.perch.state === "off") portalBlockers.push({ rect: { x: feet.x + 1, y: feet.y - 1, w: feet.w - 2, h: feet.h + 1 }, length: 30 });
        if (cat.pose !== "gone") portalBlockers.push({ rect: { x: Math.round(cat.x) + 3, y: Math.round(cat.y) + 7, w: 16, h: 4 }, length: 9 });
        if (!this.bagCoversHole(bag)) portalBlockers.push({ rect: { x: bag.x + 1, y: bag.y + 10, w: 24, h: 9 }, length: 12 });
        drawPortalHalo(g, t, this.reducedMotion, portalBlockers);
      }
    }
    if (night && this.bagCoversHole(bag)) drawPortalLeak(g, bag.x, bag.y, t, this.reducedMotion);
    // The machines keep their own light: a pool on the floor in front of each one.
    if (night) drawMachinePools(g, t, this.reducedMotion);

    // Objects: in the dark they are drawn on their own layer and dimmed there, so the light on the floor
    // is never laid over them.
    const layer = night ? this.objectsLayer() : null;
    const sg = layer ? layer.ctx : g;
    if (layer) {
      sg.globalCompositeOperation = "source-over";
      sg.clearRect(0, 0, this.map.w, this.map.h);
    }
    this.drawCtx = sg;
    this.catEyes = [];
    this.litCaptures = [];
    // At night, each lit machine's screen is captured right after it is drawn, so it can be put back
    // at full brightness over the darkness (minus anything that was drawn in front of it later).
    const lit = (id: GlowSource["id"] | GlowSource["id"][]) => {
      if (!layer) return;
      for (const one of Array.isArray(id) ? id : [id]) {
        const source = GLOW_SOURCES.find((item) => item.id === one);
        for (const rect of source?.lit ?? []) this.litCaptures.push({ rect, data: sg.getImageData(rect.x, rect.y, rect.w, rect.h) });
      }
    };
    const cabinets = partnerCabinets;
    const catAtRest = cat.pose === "loaf";
    const sprites: { y: number; draw: () => void }[] = [
      {
        y: 74,
        draw: () => {
          drawRig(sg, t, near === "rig" || this.mode !== "room", this.linked);
          lit("rig");
        },
      },
      { y: 74, draw: () => this.prop("telescope", t, () => drawTelescope(sg, t)) },
      { y: 75, draw: () => this.prop("lamp", t, () => drawLamp(sg, !night)) },
      {
        y: 126,
        draw: () => {
          this.prop("vcr", t, () => drawVcrStation(sg, t, near === "vcr"));
          lit("vcr");
        },
      },
      {
        y: bag.y + 20,
        draw: () => {
          this.prop("beanbag", t, () => drawBeanbag(sg, bag.x + shake, bag.y), bag.x - BEANBAG_HOME.x + shake, bag.y - BEANBAG_HOME.y);
          if (this.fast && this.bagSlide) this.drawDust(sg, bag, this.bagSlide.dir, t);
        },
      },
      ...(this.seat.state === "sat" ? [{ y: bag.y + 22, draw: () => drawBeanbagFront(sg, bag.x + shake, bag.y) }] : []),
      {
        y: Math.round(cat.y) + 12,
        draw: () => {
          if (cat.pose === "gone") return;
          if (catAtRest) this.prop("cat", t, () => drawCat(sg, t, near === "cat", Math.round(cat.x), Math.round(cat.y)), Math.round(cat.x) - CAT_HOME.x, Math.round(cat.y) - CAT_HOME.y);
          else this.catEyes = drawCatAwake(sg, cat, t);
        },
      },
      {
        y: 150,
        draw: () => {
          this.prop("tar", t, () => drawTarMachine(sg, t, near === "tar"));
          lit("tar");
        },
      },
      {
        y: 196,
        draw: () => {
          drawPartnerStage(sg, t);
          cabinets.forEach((cab, i) => this.prop(cab.id, t, () => drawPartnerCabinet(sg, t, cab, i, near === cab.id)));
          drawPartnerLights(sg, t, cabinets);
          lit(["partner-a", "partner-b"]);
        },
      },
      {
        y: 196,
        draw: () => {
          this.prop("trnr", t, () => drawTrnrMachine(sg, t, near === "trnr"));
          lit("trnr");
        },
      },
      { y: 196, draw: () => this.prop("crate", t, () => drawCrate(sg, t)) },
      { y: 208, draw: () => this.prop("plant", t, () => drawPlant(sg, t)) },
      { y: 88, draw: () => drawElevatorBay(sg, t, near === "elevator") },
      { y: this.seat.state === "sat" || this.perch.state === "up" || (this.perch.state === "climbing" && p.y < bag.y + 16) ? bag.y + 21 : p.y, draw: () => this.drawPlayer(sg) },
    ];
    sprites.sort((a, b) => a.y - b.y);
    for (const sprite of sprites) sprite.draw();
    this.drawCtx = null;
    if (layer) {
      const glow = this.machineLight(sg);
      // Dim only what is on the layer, then lay it over the lit floor.
      sg.globalCompositeOperation = "source-atop";
      this.dim(sg);
      sg.globalCompositeOperation = "source-over";
      g.drawImage(layer.canvas, 0, 0);
      // The machines' screens shine through the dark, with a soft halo of their own light.
      drawScreenHalos(g, t, this.reducedMotion);
      if (glow) g.drawImage(glow, 0, 0);
      // The cat's eyes catch the little light there is.
      if (this.catEyes.length) drawCatEyes(g, this.catEyes, !this.reducedMotion && Math.floor(this.clock * 1.5) % 9 === 0);
    }
  }

  /** Going fast: little puffs of dust kicked up behind the beanbag, and speed streaks. */
  private drawDust(g: CanvasRenderingContext2D, bag: { x: number; y: number }, dir: string, t: number) {
    const frame = Math.floor(t * 20) % 3;
    const behind: Record<string, { x: number; y: number; vx: number; vy: number }> = {
      left: { x: bag.x + 27, y: bag.y + 16, vx: 1, vy: 0 },
      right: { x: bag.x - 2, y: bag.y + 16, vx: -1, vy: 0 },
      up: { x: bag.x + 4, y: bag.y + 20, vx: 0, vy: 1 },
      down: { x: bag.x + 4, y: bag.y + 2, vx: 0, vy: -1 },
    };
    const b = behind[dir];
    if (!b) return;
    const puff = ["#c9b8a0", "#a8977f", "#7d6e5c"];
    for (let i = 0; i < 4; i++) {
      const k = i + frame;
      const along = 2 + k * 3;
      const off = (i % 2) * 6 + (b.vx ? 0 : i * 4);
      const x = Math.round(b.x + b.vx * along + (b.vx ? 0 : off));
      const y = Math.round(b.y + b.vy * along - (b.vx ? off / 3 : 0));
      g.fillStyle = puff[Math.min(2, Math.floor(k / 2))] ?? "#7d6e5c";
      g.fillRect(x, y, 2 - (k > 3 ? 1 : 0), 1 + (k < 2 ? 1 : 0));
    }
    // Two streaks along the sides.
    g.fillStyle = "rgba(230, 220, 200, 0.5)";
    if (b.vx) {
      g.fillRect(Math.round(b.x + b.vx * (4 + frame * 2)), bag.y + 6, 4, 1);
      g.fillRect(Math.round(b.x + b.vx * (8 + frame * 2)), bag.y + 12, 5, 1);
    } else {
      g.fillRect(bag.x + 2, Math.round(b.y + b.vy * (4 + frame * 2)), 1, 4);
      g.fillRect(bag.x + 23, Math.round(b.y + b.vy * (6 + frame * 2)), 1, 4);
    }
  }

  private drawPlayer(g: CanvasRenderingContext2D) {
    const p = this.player;
    if (this.perch.state === "up") {
      drawCadetReaching(g, p.x, p.y);
      return;
    }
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
      // Pixel ran down here: on the ladder at first, then about the chamber.
      const catHere = catPlace(this.cat) === "chamber";
      const kitty = this.chamberCat;
      const drawKitty = () => {
        if (catHere) drawCatAwake(g, kitty, t);
      };
      if (catHere && kitty.y + 12 > this.player.y) {
        this.drawPlayer(g);
        drawKitty();
      } else {
        drawKitty();
        this.drawPlayer(g);
      }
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
