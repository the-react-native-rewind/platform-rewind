/**
 * The goodbye after a terminal signup: a short clean glitch, the screen shuts down like an old CRT
 * (the picture collapses to a line, then a dot, then black), a beat of black, the screen powers back
 * on with a flicker of static, and the Mothership types one short message. No letters are drawn
 * anywhere but in the page itself, so nothing stray can appear.
 * This file is the pure part (the message and the timing); Goodbye.tsx and the CSS play it.
 */

export const GOODBYE_LINES = ["Transmission received.", "Check your inbox to confirm.", "Talk soon, human."] as const;
export const GOODBYE_TEXT = GOODBYE_LINES.join(" ");
export const MESSAGE_LENGTH = GOODBYE_LINES.reduce((sum, line) => sum + line.length, 0);

/** A short, clean glitch: the screen jitters sideways a few times. Nothing is added to it. */
export const GLITCH_MS = 360;
/** The shutdown: the picture collapses to a line, then a dot, then it is gone (matches the CSS). */
export const COLLAPSE_MS = 760;
/** Black screen. */
export const BLACK_MS = 520;
/** Power-on: a line of light opens into the screen with a flicker of static. */
export const POWER_ON_MS = 520;
export const CHAR_MS = 38;
export const HOLD_MS = 1800;
/** With reduced motion nothing collapses: the screen fades, the message shows, then it closes. */
export const STILL_MS = 2600;

/** When the Mothership starts typing, counted from the Subscribe press. */
export const POWER_ON_AT_MS = GLITCH_MS + COLLAPSE_MS + BLACK_MS;
export const TYPE_START_MS = POWER_ON_AT_MS + POWER_ON_MS;
/** From the Subscribe press to the close. */
export const TOTAL_MS = TYPE_START_MS + MESSAGE_LENGTH * CHAR_MS + HOLD_MS;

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
