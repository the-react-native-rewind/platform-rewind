import { CAT_HOME } from "@/game/room";

/**
 * Pixel the cat. By day it sleeps in a loaf on the rug. With the room light off it wakes: it walks,
 * zooms between spots, hops, spins after its tail and sits to stare at the cadet. When the light is
 * back on it pads home and curls up again. Pure state and steps, so it can be tested without a canvas.
 */
export type CatPose = "loaf" | "walk" | "zoom" | "hop" | "sit" | "stare" | "spin" | "gone";

/** The ways out of the room a spooked cat can take, when they are open. */
export type CatExit = "portal" | "hatch" | "vent";

/** Where the cat dives out (artwork top-left), and where it comes back in from. */
export const CAT_EXITS: Record<CatExit, { out: { x: number; y: number }; back: { x: number; y: number } }> = {
  portal: { out: { x: 276, y: 129 }, back: { x: 276, y: 146 } },
  hatch: { out: { x: 219, y: 190 }, back: { x: 219, y: 176 } },
  vent: { out: { x: 85, y: 22 }, back: { x: 85, y: 64 } },
};

/** Seconds of zoomies after being petted in the dark. */
export const FRENZY_S = 2.6;
/** Seconds the cat stays out before slinking back in (it also comes back when the light goes on). */
export const AWAY_S = 16;

/** Picks the way out: one of the open exits at random, or none (it just goes wild in the room). */
export function pickExit(open: readonly CatExit[], rand: () => number): CatExit | null {
  if (open.length === 0) return null;
  return open[Math.min(open.length - 1, Math.floor(rand() * open.length))] ?? null;
}

export type Cat = {
  /** Top-left of the cat's artwork, like CAT_HOME. */
  x: number;
  y: number;
  face: 1 | -1;
  pose: CatPose;
  /** Seconds spent in this pose, and how long it lasts. */
  t: number;
  dur: number;
  target: { x: number; y: number } | null;
  /** How far it is off the floor right now (hops). */
  lift: number;
  /** Seconds it has been stuck against something. */
  stuck: number;
  /** Seconds of zoomies left after a pet in the dark. */
  frenzy: number;
  /** Where it is bolting to (or came back in from). */
  exit: CatExit | null;
  /** Moves straight through things (diving out, or slinking back in). */
  noclip: boolean;
};

export type CatWorld = {
  /** Can the cat's footprint stand with its artwork top-left here? */
  fits(x: number, y: number): boolean;
  rand(): number;
  player: { x: number; y: number };
  /** Reduced motion: slower, no zoomies, hops or spins. */
  calm: boolean;
};

export function newCat(): Cat {
  return { x: CAT_HOME.x, y: CAT_HOME.y, face: -1, pose: "loaf", t: 0, dur: 0, target: null, lift: 0, stuck: 0, frenzy: 0, exit: null, noclip: false };
}

export const WALK_SPEED = 26;
export const ZOOM_SPEED = 118;
const HOME_SPEED = 44;
/** Artwork top-left bounds the cat wanders in, so it stays on the floor. */
export const CAT_ROAM = { x0: 12, x1: 350, y0: 58, y1: 192 };

export function atHome(cat: Cat): boolean {
  return Math.abs(cat.x - CAT_HOME.x) < 0.6 && Math.abs(cat.y - CAT_HOME.y) < 0.6;
}

function clearLine(cat: Cat, to: { x: number; y: number }, world: CatWorld): boolean {
  const dist = Math.hypot(to.x - cat.x, to.y - cat.y);
  const n = Math.max(1, Math.ceil(dist / 3));
  for (let i = 1; i <= n; i++) {
    if (!world.fits(cat.x + ((to.x - cat.x) * i) / n, cat.y + ((to.y - cat.y) * i) / n)) return false;
  }
  return true;
}

function pickSpot(cat: Cat, world: CatWorld, minDist: number): { x: number; y: number } | null {
  for (let i = 0; i < 14; i++) {
    const spot = {
      x: Math.round(CAT_ROAM.x0 + world.rand() * (CAT_ROAM.x1 - CAT_ROAM.x0)),
      y: Math.round(CAT_ROAM.y0 + world.rand() * (CAT_ROAM.y1 - CAT_ROAM.y0)),
    };
    if (Math.hypot(spot.x - cat.x, spot.y - cat.y) < minDist) continue;
    if (world.fits(spot.x, spot.y) && clearLine(cat, spot, world)) return spot;
  }
  return null;
}

function begin(cat: Cat, pose: CatPose, dur: number) {
  cat.pose = pose;
  cat.t = 0;
  cat.dur = dur;
  cat.lift = 0;
}

/** Chooses what the awake cat does next. */
function nextAction(cat: Cat, world: CatWorld) {
  const roll = world.rand();
  const toPlayer = world.player.x < cat.x + 11 ? -1 : 1;
  if (roll < 0.34 || (world.calm && roll < 0.7)) {
    const spot = pickSpot(cat, world, 24);
    if (spot) {
      cat.target = spot;
      cat.face = spot.x < cat.x ? -1 : 1;
      begin(cat, "walk", 12);
      return;
    }
  }
  if (!world.calm && roll < 0.58) {
    const spot = pickSpot(cat, world, 70);
    if (spot) {
      cat.target = spot;
      cat.face = spot.x < cat.x ? -1 : 1;
      begin(cat, "zoom", 6);
      return;
    }
  }
  if (!world.calm && roll < 0.7) {
    begin(cat, "hop", 0.5 * (2 + Math.floor(world.rand() * 3)));
    return;
  }
  if (!world.calm && roll < 0.78) {
    begin(cat, "spin", 1.1);
    return;
  }
  if (roll < 0.9) {
    cat.face = toPlayer;
    begin(cat, "stare", 1.6 + world.rand() * 2.2);
    return;
  }
  begin(cat, "sit", 1.2 + world.rand() * 1.8);
}

function moveToward(cat: Cat, speed: number, dt: number, world: CatWorld): boolean {
  const goal = cat.target;
  if (!goal) return true;
  const dx = goal.x - cat.x;
  const dy = goal.y - cat.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.8) {
    cat.x = goal.x;
    cat.y = goal.y;
    return true;
  }
  const step = Math.min(dist, speed * dt);
  const nx = cat.x + (dx / dist) * step;
  const ny = cat.y + (dy / dist) * step;
  if (cat.noclip || world.fits(nx, ny)) {
    cat.x = nx;
    cat.y = ny;
    cat.stuck = 0;
  } else if (world.fits(nx, cat.y)) {
    cat.x = nx;
    cat.stuck += dt;
  } else if (world.fits(cat.x, ny)) {
    cat.y = ny;
    cat.stuck += dt;
  } else {
    cat.stuck += dt;
  }
  if (dx) cat.face = dx < 0 ? -1 : 1;
  return false;
}

/**
 * Petted in the dark: the cat goes wild, then bolts out through `exit` if there is one open. Without
 * one it tears round the room and settles down again.
 */
export function spookCat(cat: Cat, exit: CatExit | null, calm: boolean) {
  if (cat.pose === "gone" || cat.frenzy > 0 || cat.noclip) return;
  cat.exit = exit;
  cat.frenzy = calm ? 0.01 : FRENZY_S;
  cat.target = null;
  cat.stuck = 0;
  begin(cat, "spin", 0.4);
}

/** Back in from wherever it went: it appears at the exit and walks clear of it. */
function comeBack(cat: Cat) {
  const exit = cat.exit ? CAT_EXITS[cat.exit] : null;
  if (exit) {
    cat.x = exit.out.x;
    cat.y = exit.out.y;
    cat.target = { ...exit.back };
    cat.face = exit.back.x < cat.x ? -1 : 1;
  }
  cat.noclip = true;
  cat.exit = null;
  begin(cat, "walk", 8);
}

/** Advances the cat by dt seconds. `night` is the light being off. */
export function stepCat(cat: Cat, dt: number, night: boolean, world: CatWorld) {
  cat.t += dt;
  if (cat.pose === "gone") {
    // Out of the room. It slinks back in after a while, or as soon as the light goes on; and never
    // later than the hard limit, whatever happened.
    if (!night || cat.t >= AWAY_S || cat.t >= CAT_RESPAWN_S) comeBack(cat);
    return;
  }
  if (cat.noclip && cat.target) {
    // Diving out, or walking in clear of the exit: straight there, through whatever is in the way.
    const arrived = moveToward(cat, cat.exit && !world.calm ? ZOOM_SPEED * 1.15 : WALK_SPEED * 1.4, dt, world);
    if (cat.exit && !world.calm && arrived === false) cat.lift = Math.floor(cat.t * 10) % 2 ? 2 : 0;
    if (arrived) {
      cat.target = null;
      cat.noclip = false;
      cat.lift = 0;
      if (cat.exit) {
        begin(cat, "gone", AWAY_S);
        return;
      }
      begin(cat, "sit", 1);
    }
    return;
  }
  if (cat.frenzy > 0) {
    cat.frenzy -= dt;
    if (cat.frenzy <= 0) {
      cat.frenzy = 0;
      if (cat.exit) {
        // Bolts for the open way out.
        cat.target = { ...CAT_EXITS[cat.exit].out };
        cat.face = cat.target.x < cat.x ? -1 : 1;
        cat.noclip = true;
        begin(cat, "zoom", 10);
        return;
      }
      begin(cat, "sit", 1.4);
      return;
    }
    // Zoomies: short dashes, hops and spins, quickly one after another.
    const done = cat.pose === "zoom" ? moveToward(cat, ZOOM_SPEED * 1.25, dt, world) || cat.stuck > 0.25 : cat.t >= cat.dur;
    if (cat.pose === "hop") cat.lift = Math.round(Math.sin(((cat.t / 0.3) % 1) * Math.PI) * 6);
    if (cat.pose === "spin") cat.face = Math.floor(cat.t / 0.08) % 2 ? 1 : -1;
    if (done) {
      cat.stuck = 0;
      const roll = world.rand();
      const spot = roll < 0.6 ? pickSpot(cat, world, 30) : null;
      if (spot) {
        cat.target = spot;
        cat.face = spot.x < cat.x ? -1 : 1;
        begin(cat, "zoom", 1.2);
      } else {
        begin(cat, roll < 0.8 ? "hop" : "spin", 0.3 + world.rand() * 0.3);
      }
    }
    return;
  }
  if (!night) {
    // Back to the rug, then the loaf.
    if (cat.pose === "loaf" && atHome(cat)) return;
    if (cat.pose !== "walk" || !cat.target || cat.target.x !== CAT_HOME.x || cat.target.y !== CAT_HOME.y) {
      cat.target = { x: CAT_HOME.x, y: CAT_HOME.y };
      begin(cat, "walk", 60);
      cat.t = 0;
    }
    const arrived = moveToward(cat, HOME_SPEED, dt, world);
    if (arrived || cat.stuck > 3) {
      // Stuck behind something for good: curl up where it is, and try again next time round.
      if (arrived) {
        cat.x = CAT_HOME.x;
        cat.y = CAT_HOME.y;
      }
      cat.face = -1;
      cat.target = null;
      cat.stuck = 0;
      begin(cat, "loaf", 0);
    }
    return;
  }
  if (cat.pose === "loaf") {
    // Wakes up with a stretch and a stare.
    cat.face = world.player.x < cat.x + 11 ? -1 : 1;
    begin(cat, "stare", 1.2);
    return;
  }
  switch (cat.pose) {
    case "walk":
    case "zoom": {
      const speed = cat.pose === "zoom" ? ZOOM_SPEED : world.calm ? WALK_SPEED * 0.6 : WALK_SPEED;
      const done = moveToward(cat, speed, dt, world);
      if (done || cat.stuck > 0.5 || cat.t > cat.dur) {
        cat.target = null;
        cat.stuck = 0;
        nextAction(cat, world);
      }
      break;
    }
    case "hop": {
      const phase = (cat.t / 0.5) % 1;
      cat.lift = Math.round(Math.sin(phase * Math.PI) * 7);
      if (cat.t >= cat.dur) nextAction(cat, world);
      break;
    }
    case "spin": {
      cat.face = Math.floor(cat.t / 0.12) % 2 ? 1 : -1;
      if (cat.t >= cat.dur) nextAction(cat, world);
      break;
    }
    default: {
      if (cat.pose === "stare") cat.face = world.player.x < cat.x + 11 ? -1 : 1;
      if (cat.t >= cat.dur) nextAction(cat, world);
    }
  }
}

// ---------------------------------------------------------------- where it goes, and coming back

/** The scene each way out leads to: the hatch's ladder goes down to the chamber, the vent into the duct, the portal down the hole. */
export type CatPlace = "room" | "chamber" | "duct" | "portal";
export const EXIT_LEADS_TO: Record<CatExit, Exclude<CatPlace, "room">> = { hatch: "chamber", vent: "duct", portal: "portal" };

/** Where the cat is right now. */
export function catPlace(cat: Cat): CatPlace {
  return cat.pose === "gone" && cat.exit ? EXIT_LEADS_TO[cat.exit] : "room";
}

/** A hard limit: however it went, the cat is back in the room within an hour of game time. */
export const CAT_RESPAWN_S = 3600;
/** Once the cadet climbs back up from the chamber, the cat follows a moment later. */
export const FOLLOW_UP_S = 2.5;

/** The chamber (its own map): the cat sits on the ladder rungs, then pads between a few clear spots. Artwork top-left. */
export const CHAMBER_LADDER_SPOT = { x: 70, y: 8 };
export const CHAMBER_SPOTS: readonly { x: number; y: number }[] = [
  { x: 72, y: 44 },
  { x: 18, y: 54 },
  { x: 30, y: 82 },
  { x: 60, y: 70 },
  { x: 90, y: 86 },
];

/** Down the ladder after it: the cat starts on the rungs, as the cadet arrives at the bottom. */
export function arriveInChamber(cat: Cat) {
  cat.x = CHAMBER_LADDER_SPOT.x;
  cat.y = CHAMBER_LADDER_SPOT.y;
  cat.face = 1;
  cat.target = null;
  cat.noclip = false;
  cat.frenzy = 0;
  cat.lift = 0;
  begin(cat, "sit", 2.6);
}

/** The cat in the chamber, in the chamber's own coordinates: a sit on the ladder, then a slow wander and a stare at the cadet. */
export function stepChamberCat(cat: Cat, dt: number, player: { x: number; y: number }, rand: () => number) {
  cat.t += dt;
  const facePlayer = () => {
    cat.face = player.x < cat.x + 11 ? -1 : 1;
  };
  if (cat.pose === "walk" && cat.target) {
    const dx = cat.target.x - cat.x;
    const dy = cat.target.y - cat.y;
    const dist = Math.hypot(dx, dy);
    const step = WALK_SPEED * dt;
    if (dx) cat.face = dx < 0 ? -1 : 1;
    if (dist <= step) {
      cat.x = cat.target.x;
      cat.y = cat.target.y;
      cat.target = null;
      facePlayer();
      begin(cat, rand() < 0.5 ? "stare" : "sit", 2 + rand() * 2.5);
    } else {
      cat.x += (dx / dist) * step;
      cat.y += (dy / dist) * step;
    }
    return;
  }
  if (cat.pose === "stare") facePlayer();
  if (cat.t < cat.dur) return;
  const here = CHAMBER_SPOTS.findIndex((spot) => Math.abs(spot.x - cat.x) < 1 && Math.abs(spot.y - cat.y) < 1);
  const onLadder = Math.abs(cat.x - CHAMBER_LADDER_SPOT.x) < 1 && Math.abs(cat.y - CHAMBER_LADDER_SPOT.y) < 1;
  // Off the ladder first (straight down to its foot), then anywhere but where it is.
  let next = onLadder ? 0 : Math.floor(rand() * CHAMBER_SPOTS.length);
  if (next === here) next = (next + 1) % CHAMBER_SPOTS.length;
  cat.target = { ...CHAMBER_SPOTS[next]! };
  begin(cat, "walk", 30);
}

/** It has been away long enough, or the light is on: back into the room through the way it left. */
export function sendHome(cat: Cat) {
  if (cat.pose === "gone") comeBack(cat);
}
