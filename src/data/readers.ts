/**
 * How many people read us: one number per source, with the day it was last checked.
 * The terminal's "Signal reaching N Earthlings" line adds up the sources whose number is verified.
 * A source whose number we could not verify has `count: null` and is left out (never guessed).
 *
 * Email counts can also be read live (see src/lib/readers/live.ts and /api/readers) when a Resend
 * key is set; these numbers are the fallback and are what the page shows first.
 */
export type ReaderSource = {
  id: "trnr-email" | "tar-email" | "trnr-linkedin" | "tar-linkedin" | "medium";
  label: string;
  /** Verified number, or null when we do not have one. */
  count: number | null;
  /** YYYY-MM-DD the number was read, or null. */
  asOf: string | null;
  /** Where it came from, or what is missing. */
  source: string;
  /** Counted in the total: only with a verified number. */
  include: boolean;
};

export const READER_SOURCES: readonly ReaderSource[] = [
  {
    id: "trnr-email",
    label: "The React Native Rewind, email",
    count: 810,
    asOf: "2026-12-16",
    source: "Resend segment 'The React Native Rewind': 825 contacts, 15 unsubscribed (read-only count)",
    include: true,
  },
  {
    id: "tar-email",
    label: "The Agentic Rewind, email",
    count: 53,
    asOf: "2026-12-16",
    source: "Resend segment 'The Agentic Rewind': 54 contacts, 1 unsubscribed (read-only count)",
    include: true,
  },
  {
    id: "trnr-linkedin",
    label: "The React Native Rewind, LinkedIn",
    count: null,
    asOf: null,
    source: "Not public: the LinkedIn newsletter page shows no subscriber count without signing in. Needs the number from the page admin.",
    include: false,
  },
  {
    id: "tar-linkedin",
    label: "The Agentic Rewind, LinkedIn",
    count: null,
    asOf: null,
    source: "Not found: no public page or count. Needs the page URL and the number from the page admin.",
    include: false,
  },
  {
    id: "medium",
    label: "Medium",
    count: null,
    asOf: null,
    source: "About 60, said by Franz, not verified, minor: left out. Set count to 60 and include to true to add it.",
    include: false,
  },
];

export type ReadersTotal = { total: number; counted: string[]; missing: string[] };

/** The sum of the sources that are included and have a number, and which are in or out. */
export function readersTotal(sources: readonly ReaderSource[] = READER_SOURCES): ReadersTotal {
  const counted = sources.filter((s) => s.include && s.count !== null);
  return {
    total: counted.reduce((sum, s) => sum + (s.count ?? 0), 0),
    counted: counted.map((s) => s.id),
    missing: sources.filter((s) => !(s.include && s.count !== null)).map((s) => s.id),
  };
}

/** The counter shows only with a real number to show. */
export const showReaders = (total: number) => Number.isFinite(total) && total > 0;

/** 863 -> "863", 1234 -> "1,234" (fixed format, so the server and the browser agree). */
export function formatReaders(total: number): string {
  return String(Math.round(total)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
