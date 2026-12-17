/** The Rewind Room: 24 by 14 tiles of 16 px. All coordinates are native pixels. */
export const ROOM_W = 384;
export const ROOM_H = 224;
export const FLOOR_TOP = 48;

/** The hidden chamber under the floor: 10 by 7 tiles. */
export const CHAMBER_W = 160;
export const CHAMBER_H = 112;

/** How much of the simulation shows around a map when the whole map fits on screen. */
export const VOID_PAD = { x: 12, y: 12 };

export type Rect = { x: number; y: number; w: number; h: number };

export type MapId = "room" | "chamber" | "elevator" | "floor2015" | "floor2018" | "floor2024";

export type InteractableId =
  | "rig"
  | "vcr"
  | "tar"
  | "trnr"
  | "corkboard"
  | "cat"
  | "plant"
  | "telescope"
  | "box"
  | "beanbag"
  | "hole"
  | "lamp"
  | "vent"
  | "window"
  | "partner-a"
  | "partner-b"
  | "hatch"
  | "ladder"
  | "log"
  | "seam"
  | "shelf"
  | "elevator"
  | "keypad"
  | "car-door"
  | "arcade"
  | "plaque"
  | "stones"
  | "inscription"
  | "log2"
  | "log4";

export type Interactable = {
  id: InteractableId;
  /** What the prompt says after the key, e.g. "E  Talk to the Mothership". */
  verb: string;
  /** Short name for the screen-reader list. */
  name: string;
  /** Where the cadet has to stand near, and where the prompt floats. */
  anchor: { x: number; y: number };
  promptAt: { x: number; y: number };
  radius: number;
  /** What a tap or click on the object itself hits. */
  bounds: Rect;
};

// ---------------------------------------------------------------- the beanbag and the hole under it

/** Where the beanbag's artwork starts (top-left), before anyone pushes it. */
export const BEANBAG_HOME = { x: 274, y: 124 };
export type BeanbagOffset = { dx: number; dy: number };
/** The beanbag moves like a box: one grid step (native px) per shove, in any of the four directions. */
export const BEANBAG_STEP = 8;
export const BEANBAG_PUSH: Record<"left" | "right" | "up" | "down", BeanbagOffset> = {
  left: { dx: -BEANBAG_STEP, dy: 0 },
  right: { dx: BEANBAG_STEP, dy: 0 },
  up: { dx: 0, dy: -BEANBAG_STEP },
  down: { dx: 0, dy: BEANBAG_STEP },
};
/** The offset one shove further on, from where the beanbag is now (null means at home). */
export function pushedFrom(current: BeanbagOffset | null, dir: keyof typeof BEANBAG_PUSH): BeanbagOffset {
  const step = BEANBAG_PUSH[dir];
  return { dx: (current?.dx ?? 0) + step.dx, dy: (current?.dy ?? 0) + step.dy };
}
/** The axis and sign of each push direction, one pixel long. */
const PUSH_UNIT: Record<keyof typeof BEANBAG_PUSH, { x: number; y: number }> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

/**
 * Where a shove in this direction leaves the beanbag: a full grid step if there is room, otherwise
 * as far as it goes, so it ends up flush against a wall or a piece of furniture instead of stopping
 * a few pixels short. Null when it cannot move at all, or when only the cat is in the way.
 */
export function pushTarget(current: BeanbagOffset | null, dir: keyof typeof BEANBAG_PUSH): BeanbagOffset | null {
  const full = pushedFrom(current, dir);
  if (canPlaceBeanbag(full)) return full;
  if (canPlaceBeanbag(full, true)) return null; // the cat is in the way: it moves, the beanbag waits
  const u = PUSH_UNIT[dir];
  for (let s = BEANBAG_STEP - 1; s >= 1; s--) {
    const next = { dx: (current?.dx ?? 0) + u.x * s, dy: (current?.dy ?? 0) + u.y * s };
    if (canPlaceBeanbag(next)) return next;
  }
  return null;
}

/** Up against something on at least one side: a wall, the vent wall, a cabinet. */
export function beanbagFlush(offset: BeanbagOffset): boolean {
  if (!canPlaceBeanbag(offset, true)) return false;
  return (Object.keys(PUSH_UNIT) as (keyof typeof PUSH_UNIT)[]).some((dir) => {
    const u = PUSH_UNIT[dir];
    return !canPlaceBeanbag({ dx: offset.dx + u.x, dy: offset.dy + u.y }, true);
  });
}

/**
 * While the cadet has hold of the beanbag, the grip holds as long as the input still leans the
 * same way (a diagonal that keeps some of the push direction counts). Only a clearly different
 * direction lets go: the opposite one, or one straight across. Letting go of the keys keeps hold.
 */
export function grabHolds(dir: keyof typeof BEANBAG_PUSH, dx: number, dy: number): boolean {
  if (!dx && !dy) return true;
  const u = PUSH_UNIT[dir];
  return u.x * dx + u.y * dy > 0;
}

export type PushDir = keyof typeof BEANBAG_PUSH;
export const OPPOSITE: Record<PushDir, PushDir> = { left: "right", right: "left", up: "down", down: "up" };

/**
 * "Push through": a shove only starts when the cadet stands square on one end of the beanbag (feet
 * fully within that face, not at a corner) and walks straight into it. A glancing bump while walking
 * past, or a diagonal, does not push.
 */
export function pushStarts(px: number, py: number, dx: number, dy: number, solid: Rect = BEANBAG_SOLID): PushDir | null {
  if (!dx && !dy) return null;
  const horizontal = Math.abs(dx) > Math.abs(dy);
  const along = horizontal ? Math.abs(dx) : Math.abs(dy);
  const across = horizontal ? Math.abs(dy) : Math.abs(dx);
  if (across * 2 > along) return null; // walking diagonally past
  const dir: PushDir = horizontal ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
  const feet = feetBox(px, py);
  if (overlaps(feet, solid)) return null;
  const u = PUSH_UNIT[dir];
  if (!overlaps(feetBox(px + u.x * 2, py + u.y * 2), solid)) return null; // not touching it
  // Square on: the feet within that face, give or take a couple of pixels (the grab then slides them in).
  const slack = 3;
  const square = horizontal
    ? feet.y >= solid.y - slack && feet.y + feet.h <= solid.y + solid.h + slack
    : feet.x >= solid.x - slack && feet.x + feet.w <= solid.x + solid.w + slack;
  return square ? dir : null;
}

/** Which side of the beanbag the cadet is right up against (within a few pixels), if any: the way a pull goes. */
export function sideOf(px: number, py: number, solid: Rect = BEANBAG_SOLID): PushDir | null {
  const f = feetBox(px, py);
  const gap = 4;
  const overlapX = f.x < solid.x + solid.w && f.x + f.w > solid.x;
  const overlapY = f.y < solid.y + solid.h && f.y + f.h > solid.y;
  if (overlapY && f.x >= solid.x + solid.w - 1 && f.x - (solid.x + solid.w) <= gap) return "right";
  if (overlapY && f.x + f.w <= solid.x + 1 && solid.x - (f.x + f.w) <= gap) return "left";
  if (overlapX && f.y + f.h <= solid.y + 1 && solid.y - (f.y + f.h) <= gap) return "up";
  if (overlapX && f.y >= solid.y + solid.h - 1 && f.y - (solid.y + solid.h) <= gap) return "down";
  return null;
}

/**
 * Pulling: the cadet backs away from the beanbag (in `dir`, away from it) and drags it along. As far
 * as both the beanbag and the cadet's back have room, up to a grid step. Null if neither can move.
 */
export function pullTarget(current: BeanbagOffset | null, dir: PushDir, player: { x: number; y: number }): BeanbagOffset | null {
  const u = PUSH_UNIT[dir];
  for (let s = BEANBAG_STEP; s >= 1; s--) {
    const next = { dx: (current?.dx ?? 0) + u.x * s, dy: (current?.dy ?? 0) + u.y * s };
    if (!canPlaceBeanbag(next, true)) continue;
    if (!feetFree(player.x + u.x * s, player.y + u.y * s, [BEANBAG_SOLID, HOLE_SOLID])) continue;
    return next;
  }
  return null;
}

/** Spots on each face of the beanbag at `offset` where the cadet's feet fit, square on to that face. */
export function faceSpots(offset: BeanbagOffset, side: PushDir): { x: number; y: number }[] {
  const s = { x: BEANBAG_SOLID_HOME.x + offset.dx, y: BEANBAG_SOLID_HOME.y + offset.dy, w: BEANBAG_SOLID.w, h: BEANBAG_SOLID.h };
  const spots: { x: number; y: number }[] = [];
  if (side === "left" || side === "right") {
    const x = side === "left" ? s.x - 6 : s.x + s.w + 6;
    for (let y = s.y + 4; y <= s.y + s.h; y += 2) spots.push({ x, y });
  } else {
    const y = side === "up" ? s.y - 1 : s.y + s.h + 5;
    for (let x = s.x + 5; x <= s.x + s.w - 5; x += 2) spots.push({ x, y });
  }
  return spots;
}

/**
 * Every way the beanbag at `offset` can be moved by someone standing next to it: pushed from a free
 * face, or pulled from a face with room to back away. Used to prove it can never get stuck.
 */
export function couchMoves(offset: BeanbagOffset): BeanbagOffset[] {
  const saved = { x: BEANBAG_SOLID.x, y: BEANBAG_SOLID.y };
  BEANBAG_SOLID.x = BEANBAG_SOLID_HOME.x + offset.dx;
  BEANBAG_SOLID.y = BEANBAG_SOLID_HOME.y + offset.dy;
  const moves: BeanbagOffset[] = [];
  try {
    for (const dir of Object.keys(PUSH_UNIT) as PushDir[]) {
      // Push in dir: stand on the opposite face.
      const pushFrom = faceSpots(offset, OPPOSITE[dir]).find((spot) => feetFree(spot.x, spot.y, [HOLE_SOLID]));
      const pushed = pushFrom ? pushTarget(offset, dir) : null;
      if (pushed) moves.push(pushed);
      // Pull in dir: stand on that face and back away.
      for (const spot of faceSpots(offset, dir)) {
        if (!feetFree(spot.x, spot.y, [HOLE_SOLID])) continue;
        const pulled = pullTarget(offset, dir, spot);
        if (pulled) {
          moves.push(pulled);
          break;
        }
      }
    }
  } finally {
    BEANBAG_SOLID.x = saved.x;
    BEANBAG_SOLID.y = saved.y;
  }
  return moves;
}

/** The hole the beanbag was hiding. The cadet can step over it (a solid one would block the way for pushing the beanbag along that row). */
export const HOLE_RECT: Rect = { x: 276, y: 129, w: 22, h: 12 };

/**
 * The beanbag's footprint. It covers most of the artwork's height so that walking into its side
 * from anywhere level with it makes contact (a thin strip let the cadet slip past behind it).
 */
export const BEANBAG_SOLID: Rect = { x: 274, y: 124, w: 26, h: 18 };
const BEANBAG_SOLID_HOME = { x: 274, y: 124 };
export const BEANBAG_ITEM: Interactable = {
  id: "beanbag",
  name: "The purple beanbag",
  verb: "Sit down",
  anchor: { x: 287, y: 152 },
  promptAt: { x: 287, y: 112 },
  radius: 24,
  bounds: { x: 272, y: 124, w: 30, h: 24 },
};
export const HOLE_SOLID: Rect = { ...HOLE_RECT };
export const HOLE_ITEM: Interactable = {
  id: "hole",
  name: "A hole in the floor",
  verb: "Look into the hole",
  anchor: { x: 287, y: 152 },
  promptAt: { x: 287, y: 116 },
  radius: 24,
  bounds: { x: 274, y: 126, w: 26, h: 18 },
};

// ---------------------------------------------------------------- the lamp, the vent, the cat

/** The floor lamp stands this far right of where it first stood, to leave a path to the corner. */
export const LAMP_DX = 24;
export const LAMP_BASE: Rect = { x: 86 + LAMP_DX, y: 70, w: 12, h: 6 };

/** The ventilation panel on the back wall, above the top-left corner of the floor. */
/** High on the back wall, out of reach from the floor: only standing on the beanbag gets the cadet up to it. */
export const VENT: Rect = { x: 88, y: 12, w: 16, h: 12 };
/** The beanbag has to be this far up the floor (artwork top, native px) to reach it. */
const VENT_BAG_TOP = 62;
/** Is the beanbag, at this offset, up against the wall under the vent? */
export function ventReady(offset: BeanbagOffset | null): boolean {
  if (!offset) return false;
  const top = BEANBAG_SOLID_HOME.y + offset.dy;
  const centre = BEANBAG_SOLID_HOME.x + offset.dx + 13;
  return top <= VENT_BAG_TOP && centre >= VENT.x - 10 && centre <= VENT.x + VENT.w + 10;
}
export const VENT_ITEM: Interactable = {
  id: "vent",
  name: "Ventilation panel",
  verb: "Look at the vent",
  anchor: { x: 96, y: 60 },
  promptAt: { x: 96, y: 0 },
  radius: 14,
  bounds: { x: VENT.x - 2, y: VENT.y - 2, w: VENT.w + 4, h: VENT.h + 4 },
};

/**
 * Where the cat sleeps by day (top-left of its artwork), and its footprint there. On the rug, a little
 * left of centre: beside the cadet's walk up to the screen (INTRO_FROM -> INTRO_TO, x 192), never on it.
 */
export const CAT_HOME = { x: 152, y: 134 };
export const CAT_SOLID: Rect = { x: CAT_HOME.x + 2, y: CAT_HOME.y + 2, w: 18, h: 6 };
const CAT_ITEM_HOME = {
  anchor: { x: CAT_HOME.x + 14, y: CAT_HOME.y + 16 },
  promptAt: { x: CAT_HOME.x + 14, y: CAT_HOME.y - 16 },
  bounds: { x: CAT_HOME.x - 6, y: CAT_HOME.y - 10, w: 28, h: 20 },
};

/** Moves the cat's footprint and its interactable to where the cat is (artwork top-left). */
export function placeCat(x: number, y: number) {
  const dx = Math.round(x) - CAT_HOME.x;
  const dy = Math.round(y) - CAT_HOME.y;
  CAT_SOLID.x = CAT_HOME.x + 2 + dx;
  CAT_SOLID.y = CAT_HOME.y + 2 + dy;
  const item = interactables.find((entry) => entry.id === "cat");
  if (!item) return;
  item.anchor = { x: CAT_ITEM_HOME.anchor.x + dx, y: CAT_ITEM_HOME.anchor.y + dy };
  item.promptAt = { x: CAT_ITEM_HOME.promptAt.x + dx, y: CAT_ITEM_HOME.promptAt.y + dy };
  item.bounds = { x: CAT_ITEM_HOME.bounds.x + dx, y: CAT_ITEM_HOME.bounds.y + dy, w: 28, h: 20 };
}

export const interactables: Interactable[] = [
  { id: "rig", name: "Quantum rig", verb: "Talk to the Mothership", anchor: { x: 192, y: 82 }, promptAt: { x: 192, y: 4 }, radius: 30, bounds: { x: 128, y: 0, w: 128, h: 74 } },
  { id: "vcr", name: "Tape deck and shelf", verb: "Play a tape", anchor: { x: 36, y: 134 }, promptAt: { x: 34, y: 64 }, radius: 26, bounds: { x: 6, y: 62, w: 58, h: 64 } },
  { id: "tar", name: "The Agentic Rewind machine", verb: "Use The Agentic Rewind", anchor: { x: 346, y: 158 }, promptAt: { x: 354, y: 80 }, radius: 24, bounds: { x: 338, y: 86, w: 34, h: 64 } },
  { id: "trnr", name: "The React Native Rewind machine", verb: "Use The React Native Rewind", anchor: { x: 30, y: 206 }, promptAt: { x: 26, y: 120 }, radius: 22, bounds: { x: 10, y: 126, w: 34, h: 70 } },
  { id: "corkboard", name: "Corkboard", verb: "Read the corkboard", anchor: { x: 52, y: 58 }, promptAt: { x: 52, y: 4 }, radius: 24, bounds: { x: 20, y: 6, w: 64, h: 36 } },
  { id: "cat", name: "Pixel the cat", verb: "Pet Pixel", anchor: { ...CAT_ITEM_HOME.anchor }, promptAt: { ...CAT_ITEM_HOME.promptAt }, radius: 20, bounds: { ...CAT_ITEM_HOME.bounds } },
  { id: "plant", name: "Plant", verb: "Look at the plant", anchor: { x: 338, y: 204 }, promptAt: { x: 360, y: 168 }, radius: 22, bounds: { x: 348, y: 172, w: 24, h: 36 } },
  { id: "telescope", name: "Telescope", verb: "Look through the telescope", anchor: { x: 318, y: 84 }, promptAt: { x: 326, y: 40 }, radius: 22, bounds: { x: 306, y: 40, w: 30, h: 36 } },
  { id: "box", name: "The sealed crate", verb: "Inspect the crate", anchor: { x: 284, y: 204 }, promptAt: { x: 284, y: 160 }, radius: 22, bounds: { x: 264, y: 160, w: 40, h: 36 } },
  { id: "partner-a", name: "Partner cabinet one", verb: "Use the partner cabinet", anchor: { x: 70, y: 212 }, promptAt: { x: 70, y: 128 }, radius: 18, bounds: { x: 54, y: 134, w: 32, h: 60 } },
  { id: "partner-b", name: "Partner cabinet two", verb: "Use the partner cabinet", anchor: { x: 108, y: 212 }, promptAt: { x: 108, y: 128 }, radius: 18, bounds: { x: 92, y: 134, w: 32, h: 60 } },
  VENT_ITEM,
  BEANBAG_ITEM,
  { id: "lamp", name: "Floor lamp", verb: "Flip the lamp switch", anchor: { x: 92 + LAMP_DX, y: 84 }, promptAt: { x: 92 + LAMP_DX, y: 18 }, radius: 18, bounds: { x: 82 + LAMP_DX, y: 24, w: 20, h: 52 } },
  { id: "window", name: "The window", verb: "Look out of the window", anchor: { x: 292, y: 62 }, promptAt: { x: 321, y: 2 }, radius: 20, bounds: { x: 280, y: 6, w: 82, h: 32 } },
  { id: "hatch", name: "A tilted floor tile", verb: "Look at the tilted tile", anchor: { x: 230, y: 206 }, promptAt: { x: 230, y: 176 }, radius: 14, bounds: { x: 220, y: 190, w: 20, h: 12 } },
  { id: "elevator", name: "The elevator", verb: "Enter the elevator", anchor: { x: 346, y: 76 }, promptAt: { x: 328, y: 58 }, radius: 16, bounds: { x: 374, y: 64, w: 10, h: 28 } },
];

/** Solid furniture, as boxes at floor level. The cadet's feet cannot enter them. */
export const solids: Rect[] = [
  { x: 128, y: 44, w: 128, h: 30 }, // rig console
  { x: 312, y: 62, w: 26, h: 12 }, // telescope legs
  { x: 6, y: 62, w: 58, h: 64 }, // tape deck stand and shelf: nobody walks behind it
  { x: 12, y: 140, w: 30, h: 56 }, // TRNR cabinet, its name marquee on top
  { x: 340, y: 96, w: 34, h: 54 }, // TAR cabinet, its name marquee on top
  CAT_SOLID, // the cat
  { x: 266, y: 180, w: 36, h: 16 }, // crate
  { x: 350, y: 196, w: 20, h: 12 }, // plant
  LAMP_BASE, // lamp base
  BEANBAG_SOLID,
  { x: 48, y: 150, w: 82, h: 56 }, // partner stage and its two cabinets
];

export const WALK_BOUNDS: Rect = { x: 10, y: 54, w: 364, h: 160 };
/**
 * The only way in to the corkboard: up the lane between the tape deck and the rest of the room, then
 * along the strip of floor above the deck. The beanbag is kept out of the lane, so it can never wall
 * the board off.
 */
/**
 * Pushed back against the wall, the beanbag's back overlaps the skirting board by this many pixels,
 * the way furniture standing against a wall does in this view: no floor strip, no gap behind it.
 */
export const BAG_WALL_OVERLAP = 4;
export const BOARD_PATH: Rect = { x: 64, y: FLOOR_TOP, w: 12, h: 78 };

/** The hatch under the tilted tile, where the cadet climbs down. */
export const HATCH: Rect = { x: 222, y: 192, w: 16, h: 8 };

/** The rig's big screen, the target of the zoom. */
export const RIG_SCREEN: Rect = { x: 138, y: 8, w: 108, h: 30 };
/** The corkboard, the target of the board zoom. */
export const BOARD_RECT: Rect = { x: 20, y: 6, w: 64, h: 36 };
/** The window with the Moon. Only this rectangle glitches. */
export const WINDOW_RECT: Rect = { x: 280, y: 6, w: 82, h: 32 };
/** The Moon in the window, relative to WINDOW_RECT: a 12 x 12 disc squared off by two side columns. */
export const MOON_DISC: Rect[] = [
  { x: 58, y: 6, w: 12, h: 12 },
  { x: 57, y: 8, w: 1, h: 8 },
  { x: 70, y: 8, w: 1, h: 8 },
];
/** Its two craters, same frame. */
export const MOON_CRATERS: Rect[] = [
  { x: 60, y: 9, w: 3, h: 2 },
  { x: 65, y: 13, w: 2, h: 2 },
];

export const START_IN_ROOM = { x: 192, y: 92 };
export const INTRO_FROM = { x: 192, y: 250 };
export const INTRO_TO = { x: 192, y: 86 };

// ---------------------------------------------------------------- the chamber

export const chamberInteractables: Interactable[] = [
  { id: "ladder", name: "Ladder up to the room", verb: "Climb back up", anchor: { x: 80, y: 50 }, promptAt: { x: 80, y: 2 }, radius: 18, bounds: { x: 70, y: 0, w: 20, h: 44 } },
  { id: "log", name: "An old console", verb: "Read the console", anchor: { x: 128, y: 82 }, promptAt: { x: 132, y: 44 }, radius: 18, bounds: { x: 114, y: 48, w: 34, h: 30 } },
  { id: "seam", name: "The unfinished wall", verb: "Touch the unfinished wall", anchor: { x: 28, y: 82 }, promptAt: { x: 24, y: 44 }, radius: 18, bounds: { x: 4, y: 40, w: 30, h: 50 } },
  { id: "shelf", name: "The archive shelf", verb: "Study the archive shelf", anchor: { x: 57, y: 46 }, promptAt: { x: 57, y: 2 }, radius: 16, bounds: { x: 44, y: 8, w: 25, h: 28 } },
  { id: "arcade", name: "Arcade cabinet", verb: "Play the invaders", anchor: { x: 74, y: 96 }, promptAt: { x: 58, y: 58 }, radius: 16, bounds: { x: 46, y: 66, w: 24, h: 28 } },
];

export const chamberSolids: Rect[] = [
  { x: 114, y: 64, w: 36, h: 14 }, // console
  { x: 70, y: 32, w: 20, h: 8 }, // ladder foot
  { x: 48, y: 80, w: 20, h: 12 }, // arcade cabinet
];

export const CHAMBER_WALK: Rect = { x: 10, y: 40, w: 140, h: 62 };
export const CHAMBER_START = { x: 80, y: 56 };

// ---------------------------------------------------------------- the elevator

/** The car, seen from inside. Wide enough for a pad and a door behind the cadet. */
export const ELEVATOR_W = 176;
export const ELEVATOR_H = 160;
export const ELEVATOR_WALK: Rect = { x: 12, y: 100, w: 152, h: 44 };
/** The open doors. Feet may cross the south edge of the car here. */
export const ELEVATOR_EXIT_NOTCH: Rect = { x: 70, y: 128, w: 36, h: 30 };
/** Stepping on this mat leaves the car. */
export const ELEVATOR_EXIT_SILL: Rect = { x: 78, y: 146, w: 20, h: 12 };
export const ELEVATOR_START = { x: 88, y: 116 };

/** A narrow door in the right wall. Feet may cross the east edge of the floor here. The sill rides the car. */
export const ELEVATOR_NOTCH: Rect = { x: 354, y: 66, w: 34, h: 20 };
export const ELEVATOR_SILL: Rect = { x: 366, y: 68, w: 16, h: 14 };
/** Where the cadet stands after stepping back out, clear of the sill. */
export const ELEVATOR_RETURN = { x: 346, y: 76 };

/**
 * A little pad mounted on the left wall, above the floor. The cadet stands on the
 * planks in front of it and never on the keys.
 */
/** The wall band ends here. Floor planks start on the next row, so the pad must stay above it. */
export const ELEVATOR_WALL_H = 48;
export const ELEVATOR_PAD: Rect = { x: 8, y: 6, w: 32, h: 40 };
export const ELEVATOR_DISPLAY: Rect = { x: 10, y: 8, w: 28, h: 8 };
export const ELEVATOR_KEY_SIZE = { w: 8, h: 6 };

export type ElevatorKeyId = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "clear" | "call" | "backspace";

const ELEVATOR_KEY_COLS = [10, 19, 28];
const ELEVATOR_KEY_ROWS = [18, 25, 32, 39];
const ELEVATOR_KEY_LABELS: ElevatorKeyId[][] = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["clear", "0", "call"],
];

export const ELEVATOR_KEYS: { id: ElevatorKeyId; bounds: Rect }[] = ELEVATOR_KEY_ROWS.flatMap((y, row) =>
  ELEVATOR_KEY_COLS.map((x, col) => ({
    id: ELEVATOR_KEY_LABELS[row]![col]!,
    bounds: { x, y, ...ELEVATOR_KEY_SIZE },
  })),
);

export function elevatorKeyAt(x: number, y: number): ElevatorKeyId | null {
  const hit = ELEVATOR_KEYS.find((key) => x >= key.bounds.x && x < key.bounds.x + key.bounds.w && y >= key.bounds.y && y < key.bounds.y + key.bounds.h);
  return hit?.id ?? null;
}

/**
 * The wired floors. Years are codes: the archive stacks its eras. 0076 honours the version
 * number that removed the bridge, and 2013, the year it was born, always rides home.
 */
export const FLOOR_CODES: Readonly<Record<string, MapId>> = {
  "2013": "room",
  "2015": "floor2015",
  "2018": "floor2018",
  "2024": "floor2024",
  "0076": "floor2024",
};

/** What the Archivist calls each floor, for the car's toast. */
export const FLOOR_TAGS: Readonly<Partial<Record<MapId, string>>> = {
  room: "the Rewind Room",
  floor2015: "the bridge deck",
  floor2018: "the memorial garden",
  floor2024: "the clean floor",
};

export function destinationForCode(code: string): MapId | null {
  return FLOOR_CODES[code] ?? null;
}

/** What the car says about a code that goes nowhere. The readout is at most four glyphs. */
export function stayNoteForCode(code: string): { readout: string; line: string } {
  if (code === "10" || code === "100" || code === "0100") {
    return { readout: "SOON", line: "A polite chime: 1.0 is on the horizon. The car stops one floor short." };
  }
  if (code === "0256") {
    return { readout: "2?!6", line: "Render error. We have logged it." };
  }
  const year = Number(code);
  if (code.length === 4 && year >= 1300 && year < 2013) {
    return { readout: "OLD", line: "No floor. Earth signal too old. Try the chamber." };
  }
  return { readout: "STAY", line: "The car stays put." };
}

export const MAX_FLOOR_DIGITS = 4;

const elevatorInteractables: Interactable[] = [
  { id: "keypad", name: "Number pad", verb: "Use the number pad", anchor: { x: 24, y: 112 }, promptAt: { x: 24, y: 86 }, radius: 18, bounds: ELEVATOR_PAD },
  { id: "car-door", name: "Elevator doors", verb: "Step out", anchor: { x: 88, y: 136 }, promptAt: { x: 88, y: 116 }, radius: 14, bounds: { x: 64, y: 142, w: 48, h: 18 } },
];

// ---------------------------------------------------------------- the era floors

/**
 * Each floor is one small screen, reached by its year on the car's pad. A door back to the car
 * sits in the top-left wall; stepping on the mat in front of it rides home, and so does pressing E.
 */

export const FLOOR_STARTS: Readonly<Partial<Record<MapId, { x: number; y: number }>>> = {
  floor2015: { x: 22, y: 68 },
  floor2018: { x: 22, y: 64 },
  floor2024: { x: 22, y: 68 },
};

/** The mat in front of each floor's elevator door. Walking onto it returns to the car. */
export const FLOOR_DOOR_SILLS: Readonly<Partial<Record<MapId, Rect>>> = {
  floor2015: { x: 14, y: 48, w: 16, h: 8 },
  floor2018: { x: 14, y: 44, w: 16, h: 8 },
  floor2024: { x: 14, y: 48, w: 16, h: 8 },
};

// The Bridge deck (2015): two platforms over the void, joined by the exhibit itself.
export const BRIDGE_W = 224;
export const BRIDGE_H = 120;
/** The chasm between the platforms. The bridge band is the only way across. */
export const BRIDGE_GAP: Rect = { x: 64, y: 0, w: 96, h: BRIDGE_H };
export const BRIDGE_BAND: Rect = { x: 56, y: 64, w: 112, h: 20 };
const bridgeInteractables: Interactable[] = [
  { id: "elevator", name: "The elevator", verb: "Ride back down", anchor: { x: 22, y: 54 }, promptAt: { x: 22, y: 8 }, radius: 16, bounds: { x: 10, y: 16, w: 24, h: 30 } },
  { id: "plaque", name: "A brass plaque", verb: "Read the plaque", anchor: { x: 192, y: 54 }, promptAt: { x: 192, y: 12 }, radius: 18, bounds: { x: 178, y: 20, w: 30, h: 24 } },
  { id: "log2", name: "An old console", verb: "Read the console", anchor: { x: 190, y: 96 }, promptAt: { x: 198, y: 66 }, radius: 16, bounds: { x: 196, y: 72, w: 24, h: 22 } },
];
const bridgeSolids: Rect[] = [
  // The void above and below the bridge band: only the planks cross the gap.
  { x: BRIDGE_GAP.x - 8, y: 40, w: BRIDGE_GAP.w + 16, h: BRIDGE_BAND.y - 40 },
  { x: BRIDGE_GAP.x - 8, y: BRIDGE_BAND.y + BRIDGE_BAND.h, w: BRIDGE_GAP.w + 16, h: BRIDGE_H - BRIDGE_BAND.y - BRIDGE_BAND.h },
  // The LOG 002 console on the right platform.
  { x: 198, y: 74, w: 20, h: 18 },
];

// The Breakup garden (2018): grass, a hedge, and two stones.
export const GARDEN_W = 192;
export const GARDEN_H = 112;
export const GARDEN_STONE: Rect = { x: 108, y: 56, w: 18, h: 14 };
export const GARDEN_STONE_SMALL: Rect = { x: 138, y: 66, w: 10, h: 8 };
const gardenInteractables: Interactable[] = [
  { id: "elevator", name: "The elevator", verb: "Ride back down", anchor: { x: 22, y: 50 }, promptAt: { x: 22, y: 8 }, radius: 16, bounds: { x: 10, y: 14, w: 24, h: 28 } },
  { id: "stones", name: "Two stones in the garden", verb: "Read the stones", anchor: { x: 123, y: 84 }, promptAt: { x: 126, y: 36 }, radius: 18, bounds: { x: 104, y: 44, w: 48, h: 32 } },
];
const gardenSolids: Rect[] = [GARDEN_STONE, GARDEN_STONE_SMALL];

// The New Architecture floor (2024): the clean one. Nothing dissolves here.
export const CLEAN_W = 224;
export const CLEAN_H = 128;
const cleanInteractables: Interactable[] = [
  { id: "elevator", name: "The elevator", verb: "Ride back down", anchor: { x: 22, y: 54 }, promptAt: { x: 22, y: 8 }, radius: 16, bounds: { x: 10, y: 16, w: 24, h: 30 } },
  { id: "inscription", name: "A wall inscription", verb: "Read the wall", anchor: { x: 124, y: 54 }, promptAt: { x: 124, y: 4 }, radius: 20, bounds: { x: 86, y: 8, w: 76, h: 34 } },
  { id: "log4", name: "An old console", verb: "Read the console", anchor: { x: 184, y: 96 }, promptAt: { x: 196, y: 60 }, radius: 16, bounds: { x: 190, y: 66, w: 26, h: 24 } },
];
const cleanSolids: Rect[] = [{ x: 192, y: 68, w: 22, h: 18 }];

export type GameMap = {
  id: MapId;
  w: number;
  h: number;
  interactables: Interactable[];
  solids: Rect[];
  walk: Rect;
};

export const maps: Record<MapId, GameMap> = {
  room: { id: "room", w: ROOM_W, h: ROOM_H, interactables, solids, walk: WALK_BOUNDS },
  chamber: { id: "chamber", w: CHAMBER_W, h: CHAMBER_H, interactables: chamberInteractables, solids: chamberSolids, walk: CHAMBER_WALK },
  elevator: { id: "elevator", w: ELEVATOR_W, h: ELEVATOR_H, interactables: elevatorInteractables, solids: [], walk: ELEVATOR_WALK },
  floor2015: { id: "floor2015", w: BRIDGE_W, h: BRIDGE_H, interactables: bridgeInteractables, solids: bridgeSolids, walk: { x: 8, y: 48, w: BRIDGE_W - 16, h: 56 } },
  floor2018: { id: "floor2018", w: GARDEN_W, h: GARDEN_H, interactables: gardenInteractables, solids: gardenSolids, walk: { x: 10, y: 44, w: GARDEN_W - 20, h: 58 } },
  floor2024: { id: "floor2024", w: CLEAN_W, h: CLEAN_H, interactables: cleanInteractables, solids: cleanSolids, walk: { x: 10, y: 48, w: CLEAN_W - 20, h: 70 } },
};

export function containsRect(outer: Rect, inner: Rect): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
}

/** Whether the cadet's feet may stand here, including the notches through the elevator doors. */
export function feetAllowed(map: GameMap, x: number, y: number): boolean {
  const box = feetBox(x, y);
  const notch = map.id === "room" ? ELEVATOR_NOTCH : map.id === "elevator" ? ELEVATOR_EXIT_NOTCH : null;
  if (!(notch && containsRect(notch, box))) {
    const b = map.walk;
    if (box.x < b.x || box.y < b.y || box.x + box.w > b.x + b.w || box.y + box.h > b.y + b.h) return false;
  }
  return !map.solids.some((solid) => overlaps(box, solid));
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** The cadet's feet box, shared by the engine and the layout tests. */
export function feetBox(x: number, y: number): Rect {
  return { x: x - 5, y: y - 4, w: 10, h: 4 };
}

// ---------------------------------------------------------------- moving the beanbag

function feetFree(x: number, y: number, ignore: Rect[] = []): boolean {
  const feet = feetBox(x, y);
  const w = WALK_BOUNDS;
  if (feet.x < w.x || feet.y < w.y || feet.x + feet.w > w.x + w.w || feet.y + feet.h > w.y + w.h) return false;
  return !solids.some((solid) => !ignore.includes(solid) && overlaps(feet, solid));
}

/** A spot beside a solid where the cadet can stand: below first, then above, left, right. */
function standingSpot(rect: Rect, ignore: Rect[]): { x: number; y: number } {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const candidates = [
    { x: cx, y: rect.y + rect.h + 14 },
    { x: cx, y: rect.y - 3 },
    { x: rect.x - 8, y: cy + 3 },
    { x: rect.x + rect.w + 8, y: cy + 3 },
  ];
  return candidates.find((c) => feetFree(c.x, c.y, ignore)) ?? candidates[0]!;
}

/** Can the beanbag sit at this offset (from home): inside the walkable floor, clear of everything else (the hole it floats over aside), off the hatch? */
export function canPlaceBeanbag(offset: BeanbagOffset, ignoreCat = false): boolean {
  const rect: Rect = { x: BEANBAG_SOLID.x, y: BEANBAG_SOLID.y, w: BEANBAG_SOLID.w, h: BEANBAG_SOLID.h };
  rect.x = BEANBAG_SOLID_HOME.x + offset.dx;
  rect.y = BEANBAG_SOLID_HOME.y + offset.dy;
  const w = WALK_BOUNDS;
  // Its back may go right up to the wall and overlap the skirting (BAG_WALL_OVERLAP), a little
  // further than feet can reach.
  if (rect.x < w.x || rect.y < FLOOR_TOP - BAG_WALL_OVERLAP || rect.x + rect.w > w.x + w.w || rect.y + rect.h > w.y + w.h) return false;
  if (overlaps(rect, HATCH)) return false;
  // Never in the way of the only path to the corkboard (the gap above the tape deck).
  if (overlaps(rect, BOARD_PATH)) return false;
  return !solids.some((solid) => solid !== BEANBAG_SOLID && solid !== HOLE_SOLID && !(ignoreCat && solid === CAT_SOLID) && overlaps(rect, solid));
}

/**
 * Puts the beanbag back at home (offset null) or at a pushed offset. A pushed beanbag leaves its
 * old footprint as a hole: solid, and something to look at.
 */
export function placeBeanbag(offset: BeanbagOffset | null) {
  const dx = offset?.dx ?? 0;
  const dy = offset?.dy ?? 0;
  BEANBAG_SOLID.x = BEANBAG_SOLID_HOME.x + dx;
  BEANBAG_SOLID.y = BEANBAG_SOLID_HOME.y + dy;
  BEANBAG_ITEM.bounds = { x: 272 + dx, y: 124 + dy, w: 30, h: 24 };
  BEANBAG_ITEM.promptAt = { x: 287 + dx, y: 112 + dy };
  const spot = standingSpot(BEANBAG_SOLID, [BEANBAG_SOLID, HOLE_SOLID]);
  BEANBAG_ITEM.anchor = spot;
  if (ventReady(offset)) {
    VENT_ITEM.verb = "Climb up and open the vent";
    // Straight in front of the beanbag, so the climb up is straight up.
    VENT_ITEM.anchor = { x: spot.x, y: spot.y };
    VENT_ITEM.promptAt = { x: 96, y: 0 };
    VENT_ITEM.radius = 10;
  } else {
    VENT_ITEM.verb = "Look at the vent";
    VENT_ITEM.anchor = { x: 96, y: 60 };
    VENT_ITEM.radius = 14;
  }
  const itemAt = interactables.indexOf(HOLE_ITEM);
  if (!offset) {
    if (itemAt >= 0) interactables.splice(itemAt, 1);
    return;
  }
  if (itemAt < 0) interactables.push(HOLE_ITEM);
  HOLE_ITEM.anchor = standingSpot(HOLE_SOLID, [BEANBAG_SOLID, HOLE_SOLID]);
}
