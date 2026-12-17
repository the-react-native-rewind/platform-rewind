import "server-only";

/**
 * How many people read us: one number per source, with the day it was last checked.
 * /api/readers adds up the sources whose number is verified (server-only: the notes never reach the browser).
 * A source whose number we could not verify has `count: null` and is left out (never guessed).
 *
 * The email count is read live from Resend by /api/readers (src/lib/readers/live.ts), which the terminal
 * fetches on every visit: subscribed contacts, each address once even when it is on both lists. The
 * email number here is only the fallback. The LinkedIn numbers have no
 * API: update them here by hand (count and asOf).
 */
export type ReaderSource = {
  id: "email" | "trnr-linkedin" | "tar-linkedin" | "medium";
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
    id: "email",
    label: "Email, both newsletters (each address once)",
    count: 848,
    asOf: "2026-12-17",
    source:
      "Resend, stated by Franz on 2026-12-17: every contact in the account that has not unsubscribed, each email address counted once (979 contacts, 131 unsubscribed). Read live by /api/readers when RESEND_API_KEY is set.",
    include: true,
  },
  {
    id: "trnr-linkedin",
    label: "The React Native Rewind, LinkedIn",
    count: 1150,
    asOf: "2026-12-16",
    source: "LinkedIn newsletter subscribers, read by Franz from the page admin. Updated by hand (LinkedIn has no public count).",
    include: true,
  },
  {
    id: "tar-linkedin",
    label: "The Agentic Rewind, LinkedIn",
    count: 622,
    asOf: "2026-12-16",
    source: "LinkedIn newsletter subscribers, read by Franz from the page admin. Updated by hand (LinkedIn has no public count).",
    include: true,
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

// When you change a number here, change FALLBACK_TOTAL in src/data/readers.ts too (a test checks).
