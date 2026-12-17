/**
 * The words the terminal keeps bright once the rest of the screen settles to gray: what this is, and
 * what you get. Everything else on a first visit dims so these read first.
 */
export const TERM_KEYS = ["free email newsletter signup", "free email newsletters", "The React Native Rewind", "The Agentic Rewind"] as const;

export type Segment = { text: string; key: boolean };

/** Splits a line into plain and key segments (case-insensitive, longest phrase first, no overlaps). */
export function splitKeys(text: string, keys: readonly string[] = TERM_KEYS): Segment[] {
  const lower = text.toLowerCase();
  const ordered = [...keys].sort((a, b) => b.length - a.length).map((key) => key.toLowerCase());
  const out: Segment[] = [];
  let plain = "";
  let i = 0;
  while (i < text.length) {
    const hit = ordered.find((key) => lower.startsWith(key, i));
    if (hit) {
      if (plain) out.push({ text: plain, key: false });
      plain = "";
      out.push({ text: text.slice(i, i + hit.length), key: true });
      i += hit.length;
    } else {
      plain += text[i];
      i += 1;
    }
  }
  if (plain) out.push({ text: plain, key: false });
  return out;
}

/** The segments of a line as far as it has been typed out (`shown` characters). */
export function shownSegments(text: string, shown: number, keys: readonly string[] = TERM_KEYS): Segment[] {
  const out: Segment[] = [];
  let left = shown;
  for (const segment of splitKeys(text, keys)) {
    if (left <= 0) break;
    out.push({ text: segment.text.slice(0, left), key: segment.key });
    left -= segment.text.length;
  }
  return out;
}

/** The entrance: all green, a short glitch, then gray with the key words bright. */
export type Entrance = "green" | "glitch" | "settled";
export const GLITCH_MS = 900;
/** How long the screen stays all green after the welcome has finished typing. */
export const GREEN_HOLD_MS = 450;
