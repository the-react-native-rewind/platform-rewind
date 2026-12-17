import { READER_SOURCES, readersTotal, type ReaderSource } from "@/data/readers";

type Contact = { id?: string; email?: string; unsubscribed?: boolean };
type ContactPage = { data?: Contact[]; has_more?: boolean };

const PAGE = 100;
const MAX_PAGES = 50;

/**
 * Subscribed readers in Resend, read-only: contacts that have not unsubscribed, each email address
 * counted once (someone on both newsletters is one reader). With no segments, every contact in the
 * account (what the Resend dashboard counts); with segments, the union of those segments.
 * Null if Resend cannot be read.
 */
export async function resendUniqueSubscribers(apiKey: string, segmentIds: readonly string[] | null = null, doFetch: typeof fetch = fetch): Promise<number | null> {
  const emails = new Set<string>();
  for (const segmentId of segmentIds ?? [null]) {
    let after: string | undefined;
    let done = false;
    for (let page = 0; page < MAX_PAGES && !done; page += 1) {
      const url = new URL("https://api.resend.com/contacts");
      if (segmentId) url.searchParams.set("segment_id", segmentId);
      url.searchParams.set("limit", String(PAGE));
      if (after) url.searchParams.set("after", after);
      const response = await doFetch(url, { headers: { Authorization: `Bearer ${apiKey}` }, cache: "no-store" });
      if (!response.ok) return null;
      const body = (await response.json()) as ContactPage;
      const rows = body.data ?? [];
      for (const row of rows) {
        const email = row.email?.trim().toLowerCase();
        if (email && !row.unsubscribed) emails.add(email);
      }
      const last = rows[rows.length - 1];
      if (!body.has_more || !last?.id) done = true;
      else after = last.id;
    }
    if (!done) return null;
  }
  return emails.size;
}

export type Readers = {
  total: number;
  /** "live" when the email count was just read, "config" when the saved number was used. */
  from: "live" | "config";
  asOf: string;
};

/** The email count live if the key is set and Resend answers; the saved number otherwise. LinkedIn is always the saved number. */
export async function readReaders(env: NodeJS.ProcessEnv = process.env, doFetch: typeof fetch = fetch, now: Date = new Date()): Promise<Readers> {
  const key = env.RESEND_API_KEY?.trim();
  const saved = readersTotal();
  if (key) {
    try {
      const count = await resendUniqueSubscribers(key, null, doFetch);
      if (count !== null && count > 0) {
        const live: ReaderSource[] = READER_SOURCES.map((s) => (s.id === "email" ? { ...s, count } : s));
        return { total: readersTotal(live).total, from: "live", asOf: now.toISOString().slice(0, 10) };
      }
    } catch {
      // Fall through to the saved numbers.
    }
  }
  const dates = READER_SOURCES.filter((s) => s.include && s.asOf).map((s) => s.asOf as string).sort();
  return { total: saved.total, from: "config", asOf: dates[0] ?? "" };
}
