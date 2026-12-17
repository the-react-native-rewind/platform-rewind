import "server-only";
import { READER_SOURCES, readersTotal, type ReaderSource } from "@/lib/readers/sources";

type Contact = { id?: string; email?: string; unsubscribed?: boolean };
type ContactPage = { data?: Contact[]; has_more?: boolean };

const PAGE = 100;
/** At most 2,000 contacts per list per refresh; more than that and we keep the saved number. */
export const MAX_PAGES = 20;
/** Each Resend call gives up after this. */
export const FETCH_TIMEOUT_MS = 5000;
/** Pause between pages, to stay well under Resend's ~2 requests a second (the key is shared with signups). */
export const PAGE_GAP_MS = 600;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Subscribed readers in Resend, read-only: contacts that have not unsubscribed, each email address
 * counted once (someone on both newsletters is one reader). With no segments, every contact in the
 * account (what the Resend dashboard counts); with segments, the union of those segments.
 * Null if Resend cannot be read.
 */
export async function resendUniqueSubscribers(
  apiKey: string,
  segmentIds: readonly string[] | null = null,
  doFetch: typeof fetch = fetch,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<number | null> {
  const emails = new Set<string>();
  let calls = 0;
  for (const segmentId of segmentIds ?? [null]) {
    let after: string | undefined;
    let done = false;
    for (let page = 0; page < MAX_PAGES && !done; page += 1) {
      if (calls > 0) await wait(PAGE_GAP_MS);
      calls += 1;
      const url = new URL("https://api.resend.com/contacts");
      if (segmentId) url.searchParams.set("segment_id", segmentId);
      url.searchParams.set("limit", String(PAGE));
      if (after) url.searchParams.set("after", after);
      const response = await doFetch(url, { headers: { Authorization: `Bearer ${apiKey}` }, cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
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

/** The two newsletter segments when both are set (their union is counted), else null (the whole account). */
export function readerSegments(env: NodeJS.ProcessEnv): string[] | null {
  const ids = [env.RESEND_REACT_NATIVE_SEGMENT_ID?.trim(), env.RESEND_AGENTIC_SEGMENT_ID?.trim()];
  return ids.every(Boolean) ? (ids as string[]) : null;
}

export type Readers = {
  total: number;
  /** "live" when the email count was just read, "config" when the saved number was used. */
  from: "live" | "config";
  asOf: string;
};

/** The email count live if the key is set and Resend answers; the saved number otherwise. LinkedIn is always the saved number. */
export async function readReaders(
  env: NodeJS.ProcessEnv = process.env,
  doFetch: typeof fetch = fetch,
  now: Date = new Date(),
  wait: (ms: number) => Promise<void> = sleep,
): Promise<Readers> {
  const key = env.RESEND_API_KEY?.trim();
  const saved = readersTotal();
  if (key) {
    try {
      const count = await resendUniqueSubscribers(key, readerSegments(env), doFetch, wait);
      if (count !== null && count > 0) {
        const live: ReaderSource[] = READER_SOURCES.map((s) => (s.id === "email" ? { ...s, count } : s));
        return { total: readersTotal(live).total, from: "live", asOf: now.toISOString().slice(0, 10) };
      }
    } catch {
      // Fall through to the saved numbers (a refusal, a timeout, a network error).
    }
  }
  const dates = READER_SOURCES.filter((s) => s.include && s.asOf).map((s) => s.asOf as string).sort();
  return { total: saved.total, from: "config", asOf: dates[0] ?? "" };
}

/** A live count is kept an hour; the saved fallback (Resend down or no key) only five minutes. */
export const LIVE_TTL_MS = 60 * 60 * 1000;
export const FALLBACK_TTL_MS = 5 * 60 * 1000;

/**
 * One cached count per server instance, whatever the URL (query strings cannot force a new read), and
 * one Resend read at a time: requests that arrive while it runs share it.
 */
export function readersCache(read: () => Promise<Readers> = () => readReaders(), clock: () => number = Date.now) {
  let cached: { at: number; value: Readers } | null = null;
  let inflight: Promise<Readers> | null = null;
  return async function get(): Promise<Readers> {
    const now = clock();
    const ttl = cached?.value.from === "live" ? LIVE_TTL_MS : FALLBACK_TTL_MS;
    if (cached && now - cached.at <= ttl) return cached.value;
    inflight ??= read()
      .then((value) => {
        cached = { at: clock(), value };
        return value;
      })
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };
}
