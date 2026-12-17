/**
 * The signup form types itself in after the Mothership's greeting, at the same quick pace, so nothing
 * on the screen pops in all at once. Every piece of text has a place in one long run of characters
 * (`at`); a box (a tick box, the email field, a logo) shows when the typing reaches it. What is not
 * typed yet still takes its space (hidden), so nothing moves while it types.
 */

export const FORM_CHARS_PER_TICK = 3;
export const FORM_TICK_MS = 16;
/** Everything shown (reduced motion, a linked reader, or a skip). */
export const ALL = Number.MAX_SAFE_INTEGER;
/** How many characters a box (tick box, logo) counts for. */
export const BOX = 3;

export type RevealPiece = { key: string; length: number };

/** Where each piece starts in the run, and how long the whole run is. */
export function revealPlan(pieces: readonly RevealPiece[]): { at: Record<string, number>; total: number } {
  const at: Record<string, number> = {};
  let total = 0;
  for (const piece of pieces) {
    at[piece.key] = total;
    total += piece.length;
  }
  return { at, total };
}

/** How many characters of a piece that starts at `at` are showing once `shown` characters are typed. */
export function revealedOf(length: number, at: number, shown: number): number {
  return Math.max(0, Math.min(length, shown - at));
}

/** Text that types in: the typed part, then the rest hidden so it keeps its space. */
export function Typed({ text, at, shown }: { text: string; at: number; shown: number }) {
  const n = revealedOf(text.length, at, shown);
  if (n >= text.length) return <>{text}</>;
  return (
    <>
      {text.slice(0, n)}
      <span className="term-unrevealed">{text.slice(n)}</span>
    </>
  );
}

/** "" once the typing has reached `at`, else the class that hides a box until then. */
export const boxClass = (at: number, shown: number) => (shown > at ? "" : " is-unrevealed");
