/**
 * The goodbye after a terminal signup. The screen glitches, the gray letters fall away, the bright
 * green ones fall after a beat, and from the empty screen the Mothership types one short message.
 * This file is the pure part (the message, the timing, where a falling letter is, how much of the
 * message is typed); Goodbye.tsx draws it.
 */

export const GOODBYE_LINES = ["Transmission received.", "Check your inbox to confirm.", "Talk soon, human."] as const;
export const GOODBYE_TEXT = GOODBYE_LINES.join(" ");
export const MESSAGE_LENGTH = GOODBYE_LINES.reduce((sum, line) => sum + line.length, 0);

/** A small deterministic random, so a glyph always falls the same way for a given seed. */
export function unit(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The glitch before anything falls (matches the CSS). */
export const GLITCH_LEAD_MS = 400;
export const FALL_STAGGER_MS = 480;
export const GRAVITY = 0.0024; // px per ms squared
/** The gray letters go first; the bright green ones stay alone on screen until this moment. */
export const GREEN_FALL_AT_MS = 1900;
/** A pause on the empty screen before the Mothership starts typing. */
export const EMPTY_BEAT_MS = 350;
export const CHAR_MS = 38;
export const HOLD_MS = 1800;
/** With reduced motion nothing falls: the screen clears, the message shows, then it closes. */
export const STILL_MS = 2600;
/** Every position snaps to this grid so the letters move in crisp steps. */
export const SNAP = 2;

export const snap = (value: number) => Math.round(value / SNAP) * SNAP;

/** How long a letter takes to fall `distance` px from rest. */
export const fallMs = (distance: number) => Math.sqrt((2 * Math.max(0, distance)) / GRAVITY);

/** When the last green letter has left the screen of this height. */
export const emptyAtMs = (height: number) => GREEN_FALL_AT_MS + FALL_STAGGER_MS + fallMs(height + 60);
export const typeStartMs = (height: number) => emptyAtMs(height) + EMPTY_BEAT_MS;
/** From the end of the glitch to the close. */
export const totalMs = (height: number) => typeStartMs(height) + MESSAGE_LENGTH * CHAR_MS + HOLD_MS;

export type Fall = { x: number; y: number; delay: number; rest: number };

/** A glyph that starts at (x, y) and falls out of the bottom of the screen after a stagger. */
export function fallOf(x: number, y: number, index: number, rest: number, height = rest): Fall {
  return { x, y, delay: unit(index * 7 + 1) * FALL_STAGGER_MS * (0.35 + 0.65 * Math.min(1, Math.max(0, y / Math.max(1, height)))), rest };
}

/** The position of a falling glyph `t` ms after its group began to fall. */
export function fallAt(fall: Fall, t: number): { x: number; y: number } {
  const dt = Math.max(0, t - fall.delay);
  const y = Math.min(fall.rest, fall.y + 0.5 * GRAVITY * dt * dt);
  const drift = Math.min(1, dt / 500) * (unit(Math.round(fall.x * 3 + fall.y)) - 0.5) * 24;
  return { x: snap(fall.x + drift), y: snap(y) };
}

/** How many letters of the message are typed `t` ms into the goodbye. */
export function typedCount(t: number, startAt: number): number {
  return Math.min(MESSAGE_LENGTH, Math.max(0, Math.floor((t - startAt) / CHAR_MS)));
}

/** The message as lines, each cut to what has been typed so far. */
export function typedLines(count: number): string[] {
  let left = count;
  return GOODBYE_LINES.map((line) => {
    const shown = line.slice(0, Math.max(0, left));
    left -= line.length;
    return shown;
  });
}
