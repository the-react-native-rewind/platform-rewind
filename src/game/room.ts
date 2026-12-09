/** The Rewind Room: 24 by 14 tiles of 16 px. All coordinates are native pixels. */
export const ROOM_W = 384;
export const ROOM_H = 224;
export const FLOOR_TOP = 48;

export type Rect = { x: number; y: number; w: number; h: number };

export type InteractableId =
  | "rig"
  | "vcr"
  | "tar"
  | "trnr"
  | "corkboard"
  | "cat"
  | "plant"
  | "telescope"
  | "box";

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

export const interactables: Interactable[] = [
  { id: "rig", name: "Quantum rig", verb: "Talk to the Mothership", anchor: { x: 192, y: 82 }, promptAt: { x: 192, y: 4 }, radius: 30, bounds: { x: 128, y: 0, w: 128, h: 74 } },
  { id: "vcr", name: "VCR and tapes", verb: "Play a tape", anchor: { x: 40, y: 134 }, promptAt: { x: 36, y: 52 }, radius: 26, bounds: { x: 6, y: 66, w: 60, h: 60 } },
  { id: "tar", name: "The Agentic Rewind machine", verb: "Use The Agentic Rewind", anchor: { x: 346, y: 158 }, promptAt: { x: 354, y: 94 }, radius: 24, bounds: { x: 338, y: 98, w: 34, h: 52 } },
  { id: "trnr", name: "The React Native Rewind machine", verb: "Use The React Native Rewind", anchor: { x: 36, y: 204 }, promptAt: { x: 26, y: 140 }, radius: 24, bounds: { x: 10, y: 144, w: 34, h: 52 } },
  { id: "corkboard", name: "Corkboard", verb: "Read the corkboard", anchor: { x: 52, y: 58 }, promptAt: { x: 52, y: 4 }, radius: 24, bounds: { x: 20, y: 6, w: 64, h: 36 } },
  { id: "cat", name: "Pixel the cat", verb: "Pet Pixel", anchor: { x: 192, y: 150 }, promptAt: { x: 192, y: 126 }, radius: 22, bounds: { x: 172, y: 128, w: 28, h: 20 } },
  { id: "plant", name: "Plant", verb: "Look at the plant", anchor: { x: 338, y: 204 }, promptAt: { x: 360, y: 168 }, radius: 22, bounds: { x: 348, y: 172, w: 24, h: 36 } },
  { id: "telescope", name: "Telescope", verb: "Look through the telescope", anchor: { x: 318, y: 84 }, promptAt: { x: 326, y: 40 }, radius: 22, bounds: { x: 306, y: 40, w: 30, h: 36 } },
  { id: "box", name: "The sealed crate", verb: "Inspect the crate", anchor: { x: 284, y: 204 }, promptAt: { x: 284, y: 160 }, radius: 24, bounds: { x: 264, y: 160, w: 40, h: 36 } },
];

/** Solid furniture, as boxes at floor level. The cadet's feet cannot enter them. */
export const solids: Rect[] = [
  { x: 128, y: 44, w: 128, h: 30 }, // rig console
  { x: 312, y: 62, w: 26, h: 12 }, // telescope legs
  { x: 6, y: 60, w: 60, h: 66 }, // VCR stand and TV: nobody walks behind it
  { x: 12, y: 152, w: 30, h: 44 }, // TRNR cabinet
  { x: 340, y: 106, w: 34, h: 44 }, // TAR cabinet
  { x: 180, y: 140, w: 18, h: 6 }, // cat
  { x: 266, y: 180, w: 36, h: 16 }, // crate
  { x: 350, y: 196, w: 20, h: 12 }, // plant
  { x: 86, y: 70, w: 12, h: 6 }, // lamp base
  { x: 98, y: 156, w: 26, h: 14 }, // beanbag
];

export const WALK_BOUNDS: Rect = { x: 10, y: 54, w: 364, h: 160 };

/** The rig's big screen, the target of the zoom. */
export const RIG_SCREEN: Rect = { x: 138, y: 8, w: 108, h: 30 };

export const START_IN_ROOM = { x: 192, y: 92 };
export const INTRO_FROM = { x: 192, y: 250 };
export const INTRO_TO = { x: 192, y: 86 };

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
