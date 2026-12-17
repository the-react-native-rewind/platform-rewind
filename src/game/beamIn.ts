/**
 * The beam-in: arriving from The React Native Rewind or The Agentic Rewind with a signed `#rw=`
 * hand-off. Their "beaming you up" sequence ends on a dark screen with a vertical beam column; this
 * page starts on that same frame (a cover painted before anything else, from an inline script that
 * only looks at the address), holds it while the link is checked, then lifts it as the cadet
 * materialises in the room inside a beam of their own. A direct visit has no `#rw=` and sees none of it.
 */

/** True when the address carries a hand-off (`#rw=...`). */
export function hasHandoff(hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, "")).has("rw");
}

/**
 * Runs in the <head>, before the first paint, so the cover is there from the very first frame.
 * (The CSP allows inline scripts; see next.config.ts.) Kept tiny and free of anything fancy.
 */
export const BEAM_COVER_SCRIPT = `try{if(/(^#|&)rw=/.test(location.hash))document.documentElement.setAttribute("data-beam","1")}catch(e){}`;

/** How long the cover takes to fade away once the room is ready. */
export const COVER_FADE_MS = 700;
/** The cadet's own beam in the room: how long it takes to materialise them. */
export const BEAM_IN_MS = 1500;
/** The cover never stays longer than this, whatever happens to the link check. */
export const COVER_MAX_MS = 9000;

/** Fades the cover out, then takes it away. Safe to call twice, or when there is no cover. */
export function liftBeamCover(root: HTMLElement = document.documentElement, then?: () => void): void {
  if (!root.hasAttribute("data-beam")) {
    then?.();
    return;
  }
  root.setAttribute("data-beam", "lifting");
  window.setTimeout(() => {
    root.removeAttribute("data-beam");
    then?.();
  }, COVER_FADE_MS);
}

/** 0 → 1 across the cadet's beam-in; the cadet is revealed from the head down while the beam is bright. */
export function beamProgress(elapsedMs: number, totalMs: number = BEAM_IN_MS): number {
  return Math.min(1, Math.max(0, elapsedMs / totalMs));
}

/**
 * Where the reveal line is (0 = top of the cadet, 1 = feet) and how bright the beam is, over the beam-in:
 * the beam opens (0-15%), the cadet is revealed top to bottom (15-75%), the beam closes (75-100%).
 */
export function beamPhase(progress: number): { reveal: number; width: number; glow: number } {
  const p = Math.min(1, Math.max(0, progress));
  const open = Math.min(1, p / 0.15);
  const close = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
  const reveal = Math.min(1, Math.max(0, (p - 0.15) / 0.6));
  return { reveal, width: open * close, glow: Math.min(open, close) };
}
