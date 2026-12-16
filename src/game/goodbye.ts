/**
 * The goodbye after a terminal signup. The screen glitches, then every letter slides down the screen
 * as digital rain, column by column, each dragging a fading trail of flickering characters: the gray
 * letters first, the bright green ones right after at the same speed. From the empty screen the
 * Mothership types one short message.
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

/** The CSS glitch on the terminal before the canvas takes over (matches the CSS). */
export const GLITCH_LEAD_MS = 400;
/** Then the letters themselves glitch where they stand, sliced and shifted, before the rain begins. */
export const RAIN_GLITCH_MS = 360;
/** Digital rain: every letter slides straight down at this one speed (px per ms), gray and green alike. */
export const RAIN_SPEED = 0.42;
/** Letters in the same column of the screen start together; columns start at different times. */
export const COLUMN_W = 12;
export const COLUMN_STAGGER_MS = 520;
/** The bright green letters start this long after the gray ones, at the same speed. No pause, no burst. */
export const GREEN_LAG_MS = 420;
/** Each sliding letter drags a fading trail of flickering characters behind it. */
export const TRAIL = 7;
export const TRAIL_GAP = 13;
export const TRAIL_LEN = TRAIL * TRAIL_GAP;
/** A short ease into the slide, so it starts like something let go, not dropped. */
export const EASE_IN_MS = 160;
/** A pause on the empty screen before the Mothership starts typing. */
export const EMPTY_BEAT_MS = 350;
export const CHAR_MS = 38;
export const HOLD_MS = 1800;
/** With reduced motion nothing falls: the screen clears, the message shows, then it closes. */
export const STILL_MS = 2600;
/** Every position snaps to this grid so the letters move in crisp steps. */
export const SNAP = 2;
/** What the trails and the flickering letters are made of. */
export const RAIN_CHARS = "01<>/\\|=+*:;#%$@[]{}?!~^";

export const snap = (value: number) => Math.round(value / SNAP) * SNAP;

/** How far a letter has slid `dt` ms after it let go: an ease in, then one constant speed. */
export function slid(dt: number): number {
  if (dt <= 0) return 0;
  if (dt < EASE_IN_MS) return (RAIN_SPEED * dt * dt) / (2 * EASE_IN_MS);
  return RAIN_SPEED * (dt - EASE_IN_MS / 2);
}

/** The latest a letter can let go, counted from the start of the canvas: glitch, column stagger, green lag. */
export const LAST_START_MS = RAIN_GLITCH_MS + COLUMN_STAGGER_MS + 60 + GREEN_LAG_MS;

/** When the last letter (and its trail) has slid off the bottom of a screen this high. */
export const emptyAtMs = (height: number) => LAST_START_MS + EASE_IN_MS / 2 + (height + TRAIL_LEN + 40) / RAIN_SPEED;
export const typeStartMs = (height: number) => emptyAtMs(height) + EMPTY_BEAT_MS;
/** From the end of the CSS glitch to the close. */
export const totalMs = (height: number) => typeStartMs(height) + MESSAGE_LENGTH * CHAR_MS + HOLD_MS;

export type Rain = { x: number; y: number; delay: number; seed: number };

/** A letter at (x, y) on screen: which column it is in decides when it lets go. */
export function rainOf(x: number, y: number, index: number): Rain {
  const column = Math.floor(x / COLUMN_W);
  return { x, y, delay: RAIN_GLITCH_MS + unit(column * 13 + 5) * COLUMN_STAGGER_MS + unit(index * 7 + 1) * 60, seed: index };
}

/** Where a letter is `t` ms into the canvas, its group starting `lag` ms late (the green ones). */
export function rainAt(rain: Rain, t: number, lag = 0): { x: number; y: number; moving: boolean } {
  const dt = t - rain.delay - lag;
  return { x: snap(rain.x), y: snap(rain.y + slid(dt)), moving: dt > 0 };
}

/** A flickering character for a trail cell or a head that has started to lose its shape. */
export function rainChar(seed: number, k: number, t: number): string {
  const i = Math.floor(unit(seed * 31 + k * 7 + Math.floor(t / 110) * 17) * RAIN_CHARS.length);
  return RAIN_CHARS[i] ?? "0";
}

/** How bright trail cell k (1 = right behind the letter) is. */
export const trailAlpha = (k: number) => Math.max(0, 0.75 * (1 - k / (TRAIL + 1)));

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
