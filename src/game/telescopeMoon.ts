/**
 * The telescope's view of the Moon, once the dials are right. Watch it long enough and it does what
 * the Moon in the window does now and then: it goes green in its own shape and an eye or two glances
 * back. Then the cadet says so.
 */
export const WEIRD_AFTER_MS = 10_000;
/** With reduced motion: one steady green frame instead of the flicker. */
export const STILL_FLASH: [number, number][] = [[0, 370]];
export const WEIRD_LINE = "Whoa… that was weird.";
/** The eyepiece canvas, in native pixels; the Moon sits in the middle. */
export const VIEW = 40;
/** Where the window's origin goes so the Moon (x 57..71, y 6..18 in the window) is centred. */
export const MOON_ORIGIN = { x: Math.round(VIEW / 2 - 64), y: Math.round(VIEW / 2 - 12) };

/** What the eyepiece shows `ms` after it opened, given the glitch's flashes. */
export function moonPhase(ms: number, flashes: readonly [number, number][]): "watch" | "glitch" | "after" {
  if (ms < WEIRD_AFTER_MS) return "watch";
  const end = flashes[flashes.length - 1]?.[1] ?? 0;
  return ms < WEIRD_AFTER_MS + end ? "glitch" : "after";
}
