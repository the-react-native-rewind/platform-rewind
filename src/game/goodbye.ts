/**
 * The goodbye after a terminal signup: every letter on the screen falls, then the fallen letters
 * gather into a short message. This file is the pure part (the message, the matching of fallen
 * letters to message letters, and where each letter is at a given time); Goodbye.tsx draws it.
 */

export const GOODBYE_TITLE = "TRANSMISSION RECEIVED.";
export const GOODBYE_LINES = ["You'll get our emails.", "Confirm the link in your inbox.", "Come back later to find out more."] as const;
export const GOODBYE_TEXT = [GOODBYE_TITLE, ...GOODBYE_LINES].join(" ");

/** The message as lines, wrapped to `max` pixels by a caller-supplied measure. The title is never split. */
export function wrapLines(lines: readonly string[], max: number, measure: (text: string) => number): string[] {
  const out: string[] = [];
  for (const line of lines) {
    let current = "";
    for (const word of line.split(" ")) {
      const next = current ? `${current} ${word}` : word;
      if (current && measure(next) > max) {
        out.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

export type Pooled = { ch: string; x: number; y: number };
export type Target = { ch: string; x: number; y: number };

/**
 * Matches each message letter to a fallen letter of the same character (nearest first). Letters the
 * pool does not have come back as `fresh` (they fade in); pool letters nobody needs are `spare`.
 */
export function assignGlyphs(pool: readonly Pooled[], targets: readonly Target[]): { pairs: [number, number][]; fresh: number[]; spare: number[] } {
  const free = new Map<string, number[]>();
  pool.forEach((glyph, index) => free.set(glyph.ch, [...(free.get(glyph.ch) ?? []), index]));
  const pairs: [number, number][] = [];
  const fresh: number[] = [];
  targets.forEach((target, t) => {
    const list = free.get(target.ch);
    if (!list || list.length === 0) {
      fresh.push(t);
      return;
    }
    let best = 0;
    let bestD = Infinity;
    list.forEach((index, i) => {
      const glyph = pool[index];
      if (!glyph) return;
      const d = (glyph.x - target.x) ** 2 + (glyph.y - target.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    const [taken] = list.splice(best, 1);
    if (taken !== undefined) pairs.push([taken, t]);
  });
  const spare = [...free.values()].flat().sort((a, b) => a - b);
  return { pairs, fresh, spare };
}

/** A small deterministic random, so a glyph always falls the same way for a given seed. */
export function unit(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const FALL_STAGGER_MS = 520;
export const GRAVITY = 0.0024; // px per ms squared
export const GATHER_AT_MS = 1700;
export const GATHER_STAGGER_MS = 260;
export const GATHER_MS = 640;
export const HOLD_MS = 2800;
/** From the start of the fall to the end of the hold. */
export const TOTAL_MS = GATHER_AT_MS + GATHER_STAGGER_MS + GATHER_MS + HOLD_MS;
/** With reduced motion there is no fall: the message shows, then the screen closes. */
export const STILL_MS = 2600;
/** The glitch before the letters let go (matches the CSS). */
export const GLITCH_LEAD_MS = 400;
/** Every position snaps to this grid so the letters move in crisp steps. */
export const SNAP = 2;

export const snap = (value: number) => Math.round(value / SNAP) * SNAP;
const ease = (p: number) => 1 - (1 - p) ** 3;

export type Fall = { x: number; y: number; delay: number; rest: number };

/**
 * Where each glyph comes to rest: letters pile up on the floor, a few high, instead of all landing on
 * one line. Lower letters land first, so they sit at the bottom of their column.
 */
export function pileRests(glyphs: readonly { x: number; y: number }[], floor: number, step = 12, bin = 12): number[] {
  const order = glyphs.map((_, i) => i).sort((a, b) => (glyphs[b]?.y ?? 0) - (glyphs[a]?.y ?? 0));
  const levels = new Map<number, number>();
  const rest: number[] = glyphs.map(() => floor);
  for (const index of order) {
    const column = Math.round((glyphs[index]?.x ?? 0) / bin);
    const level = levels.get(column) ?? 0;
    levels.set(column, level + 1);
    rest[index] = floor - level * step;
  }
  return rest;
}

/** A glyph that starts at (x, y) and lands at `rest`, after a stagger that is shorter for letters nearer the floor. */
export function fallOf(x: number, y: number, index: number, rest: number, floor = rest): Fall {
  return { x, y, delay: unit(index * 7 + 1) * FALL_STAGGER_MS * (0.35 + 0.65 * Math.min(1, Math.max(0, y / Math.max(1, floor)))), rest };
}

/** The position of a falling glyph `t` ms after the fall began. */
export function fallAt(fall: Fall, t: number): { x: number; y: number } {
  const dt = Math.max(0, t - fall.delay);
  const y = Math.min(fall.rest, fall.y + 0.5 * GRAVITY * dt * dt);
  const drift = Math.min(1, dt / 500) * (unit(Math.round(fall.x * 3 + fall.y)) - 0.5) * 36;
  return { x: snap(fall.x + drift), y: snap(y) };
}

/** How far (0..1) a glyph has travelled from where it fell to its place in the message. */
export function gatherProgress(index: number, t: number): number {
  const start = GATHER_AT_MS + unit(index * 31 + 9) * GATHER_STAGGER_MS;
  return Math.min(1, Math.max(0, (t - start) / GATHER_MS));
}

export function lerpSnap(from: { x: number; y: number }, to: { x: number; y: number }, p: number): { x: number; y: number } {
  const e = ease(p);
  return { x: snap(from.x + (to.x - from.x) * e), y: snap(from.y + (to.y - from.y) * e) };
}
