import { READER_SOURCES, readersTotal, type ReaderSource } from "@/data/readers";

type ContactPage = { data?: { unsubscribed?: boolean }[]; has_more?: boolean };

const PAGE = 100;
const MAX_PAGES = 30;

/** Active (not unsubscribed) contacts in a Resend segment, read-only. Null if it cannot be read. */
export async function resendSegmentCount(apiKey: string, segmentId: string, doFetch: typeof fetch = fetch): Promise<number | null> {
  let count = 0;
  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const url = new URL("https://api.resend.com/contacts");
    url.searchParams.set("segment_id", segmentId);
    url.searchParams.set("limit", String(PAGE));
    if (after) url.searchParams.set("after", after);
    const response = await doFetch(url, { headers: { Authorization: `Bearer ${apiKey}` }, cache: "no-store" });
    if (!response.ok) return null;
    const body = (await response.json()) as ContactPage & { data?: { id?: string }[] };
    const rows = body.data ?? [];
    count += rows.filter((row) => !row.unsubscribed).length;
    const last = rows[rows.length - 1] as { id?: string } | undefined;
    if (!body.has_more || !last?.id) return count;
    after = last.id;
  }
  return null;
}

export type Readers = {
  total: number;
  /** "live" when the email counts were just read, "config" when the saved numbers were used. */
  from: "live" | "config";
  asOf: string;
};

/** The two email counts, live if the keys are set and Resend answers; the saved numbers otherwise. */
export async function readReaders(env: NodeJS.ProcessEnv = process.env, doFetch: typeof fetch = fetch, now: Date = new Date()): Promise<Readers> {
  const key = env.RESEND_API_KEY?.trim();
  const trnr = env.RESEND_REACT_NATIVE_SEGMENT_ID?.trim();
  const tar = env.RESEND_AGENTIC_SEGMENT_ID?.trim();
  const saved = readersTotal();
  if (key && trnr && tar) {
    try {
      const [a, b] = await Promise.all([resendSegmentCount(key, trnr, doFetch), resendSegmentCount(key, tar, doFetch)]);
      if (a !== null && b !== null) {
        const live: ReaderSource[] = READER_SOURCES.map((s) => (s.id === "trnr-email" ? { ...s, count: a } : s.id === "tar-email" ? { ...s, count: b } : s));
        return { total: readersTotal(live).total, from: "live", asOf: now.toISOString().slice(0, 10) };
      }
    } catch {
      // Fall through to the saved numbers.
    }
  }
  const dates = READER_SOURCES.filter((s) => s.include && s.asOf).map((s) => s.asOf as string).sort();
  return { total: saved.total, from: "config", asOf: dates[0] ?? "" };
}
