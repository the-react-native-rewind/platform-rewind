/**
 * Swappable sprites. Drop a PNG sprite sheet in public/sprites/ and list it in
 * public/sprites/manifest.json; the game draws it instead of the code-drawn sprite.
 * Anything missing, malformed or still loading falls back to the code-drawn art.
 * The format is documented in the README under "Drawing your own sprites".
 */

export type Facing = "up" | "down" | "left" | "right";

export type SpriteEntry = {
  /** File name inside public/sprites/. */
  file: string;
  frameWidth: number;
  frameHeight: number;
  /** Row order in the sheet. Characters only; a prop has one row. */
  directions: Facing[];
  /** Columns used for walking (characters) or for the idle loop (props). */
  frames: number;
  /** Idle column for characters standing still. */
  idleFrame: number;
  /** Frames per second for the loop. */
  fps: number;
  /** The pixel in a frame that sits on the floor point: usually the middle of the feet. */
  anchor: { x: number; y: number };
};

export type SpriteManifest = Record<string, SpriteEntry>;

/** Names the game knows how to swap. Anything else in the manifest is ignored. */
export const SPRITE_NAMES = [
  "cadet",
  "cat",
  "vcr",
  "tar",
  "trnr",
  "partner-a",
  "partner-b",
  "plant",
  "crate",
  "telescope",
  "lamp",
  "beanbag",
] as const;

export type SpriteName = (typeof SPRITE_NAMES)[number];

export const DEFAULT_FRAME = 32;
const ALL_FACINGS: Facing[] = ["down", "left", "right", "up"];

function int(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

/** Reads manifest.json defensively: unknown names, bad files and bad numbers are dropped. */
export function parseManifest(input: unknown): SpriteManifest {
  const out: SpriteManifest = {};
  if (!input || typeof input !== "object") return out;
  const root = input as Record<string, unknown>;
  const defaults = (root.defaults ?? {}) as Record<string, unknown>;
  const sprites = (root.sprites ?? {}) as Record<string, unknown>;
  if (!sprites || typeof sprites !== "object") return out;
  const known = new Set<string>(SPRITE_NAMES);
  for (const [name, raw] of Object.entries(sprites)) {
    if (!known.has(name) || !raw || typeof raw !== "object") continue;
    const entry = raw as Record<string, unknown>;
    const file = entry.file;
    if (typeof file !== "string" || !/^[a-z0-9][a-z0-9._-]*\.png$/i.test(file)) continue;
    const frameWidth = int(entry.frameWidth, int(defaults.frameWidth, DEFAULT_FRAME, 4, 256), 4, 256);
    const frameHeight = int(entry.frameHeight, int(defaults.frameHeight, DEFAULT_FRAME, 4, 256), 4, 256);
    const directions = Array.isArray(entry.directions)
      ? entry.directions.filter((d): d is Facing => ALL_FACINGS.includes(d as Facing))
      : name === "cadet"
        ? ALL_FACINGS
        : [];
    const frames = int(entry.frames, name === "cadet" ? 4 : 1, 1, 32);
    const anchorRaw = (entry.anchor ?? {}) as Record<string, unknown>;
    out[name] = {
      file,
      frameWidth,
      frameHeight,
      directions: directions.length ? directions : ["down"],
      frames,
      idleFrame: int(entry.idleFrame, 0, 0, frames - 1),
      fps: int(entry.fps, 8, 1, 30),
      anchor: {
        x: int(anchorRaw.x, Math.floor(frameWidth / 2), 0, frameWidth),
        y: int(anchorRaw.y, frameHeight - 1, 0, frameHeight),
      },
    };
  }
  return out;
}

/** Which frame of the sheet to draw, as a source rectangle. */
export function frameRect(
  entry: SpriteEntry,
  state: { facing?: Facing; moving?: boolean; step?: number; t?: number },
): { sx: number; sy: number; sw: number; sh: number } {
  const row = Math.max(0, entry.directions.indexOf(state.facing ?? "down"));
  let col: number;
  if (entry.directions.length > 1) {
    // A character: walk frames while moving, the idle frame when still.
    col = state.moving ? Math.floor(state.step ?? 0) % entry.frames : entry.idleFrame;
  } else {
    // A prop: loop through its frames over time.
    col = Math.floor((state.t ?? 0) * entry.fps) % entry.frames;
  }
  return { sx: col * entry.frameWidth, sy: row * entry.frameHeight, sw: entry.frameWidth, sh: entry.frameHeight };
}

export type LoadedSprite = { entry: SpriteEntry; image: CanvasImageSource };

/** Loads the manifest and every sheet it names. Never throws: no manifest means no swaps. */
export async function loadSprites(base = "/sprites/"): Promise<Map<SpriteName, LoadedSprite>> {
  const loaded = new Map<SpriteName, LoadedSprite>();
  let manifest: SpriteManifest = {};
  try {
    const response = await fetch(`${base}manifest.json`, { cache: "no-cache" });
    if (!response.ok) return loaded;
    manifest = parseManifest(await response.json());
  } catch {
    return loaded;
  }
  await Promise.all(
    Object.entries(manifest).map(
      ([name, entry]) =>
        new Promise<void>((resolve) => {
          const image = new Image();
          image.onload = () => {
            if (image.naturalWidth >= entry.frameWidth && image.naturalHeight >= entry.frameHeight) loaded.set(name as SpriteName, { entry, image });
            resolve();
          };
          image.onerror = () => resolve();
          image.src = `${base}${entry.file}`;
        }),
    ),
  );
  return loaded;
}

/** Draws a loaded sprite with its anchor on (x, y). Returns false if there is none, so the caller can fall back. */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprites: Map<SpriteName, LoadedSprite>,
  name: SpriteName,
  x: number,
  y: number,
  state: { facing?: Facing; moving?: boolean; step?: number; t?: number } = {},
): boolean {
  const sprite = sprites.get(name);
  if (!sprite) return false;
  const { sx, sy, sw, sh } = frameRect(sprite.entry, state);
  ctx.drawImage(sprite.image, sx, sy, sw, sh, Math.round(x - sprite.entry.anchor.x), Math.round(y - sprite.entry.anchor.y), sw, sh);
  return true;
}

/** Where each swappable prop stands in the room: the floor point its anchor goes on. */
export const PROP_SPOTS: Record<Exclude<SpriteName, "cadet">, { x: number; y: number }> = {
  cat: { x: 188, y: 146 },
  vcr: { x: 38, y: 126 },
  tar: { x: 355, y: 150 },
  trnr: { x: 27, y: 196 },
  "partner-a": { x: 71, y: 190 },
  "partner-b": { x: 109, y: 190 },
  plant: { x: 361, y: 208 },
  crate: { x: 284, y: 196 },
  telescope: { x: 325, y: 74 },
  lamp: { x: 116, y: 75 },
  beanbag: { x: 287, y: 144 },
};
