import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { READER_SOURCES, formatReaders, readersTotal, showReaders } from "@/data/readers";
import { SUPPORTERS, supporterLogo } from "@/data/supporters";
import { readReaders, resendUniqueSubscribers } from "@/lib/readers/live";
import { WELCOME } from "@/lib/mothership/welcome";

const read = (path: string) => readFileSync(path, "utf8");

// The width and height written in a PNG's header.
function pngSize(path: string) {
  const file = readFileSync(path);
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
}

describe("the Mothership's opening transmission", () => {
  it("has no confirmation-email paragraph any more (the form says it)", () => {
    expect(WELCOME).toHaveLength(2);
    expect(WELCOME.join(" ")).not.toMatch(/confirmation email/i);
  });

  it("just greets: the newsletters are named by the form, not repeated by the Mothership", () => {
    expect(WELCOME.join(" ")).not.toMatch(/two newsletters|React Native Rewind|Agentic Rewind/i);
  });
});

describe("Earthling supporters", () => {
  it("lists Codemagic and RevenueCat, each once, with a real https link", () => {
    const ids = SUPPORTERS.map((s) => s.id);
    expect(ids).toContain("codemagic");
    expect(ids).toContain("revenuecat");
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SUPPORTERS) {
      expect(s.href).toMatch(/^https:\/\/[a-z0-9.-]+\.[a-z]+\//);
      expect(s.source.length).toBeGreaterThan(10);
    }
  });

  it("has a crisp pixel logo for each, drawn at its own size", () => {
    for (const s of SUPPORTERS) {
      const file = `public${supporterLogo(s)}`;
      expect(existsSync(file), file).toBe(true);
      expect(pngSize(file), s.id).toEqual({ width: s.width, height: s.height });
    }
  });

  it("opens each link in a new tab, safely, and draws logos unsmoothed", () => {
    const view = read("src/game/Supporters.tsx");
    expect(view).toContain('target="_blank"');
    expect(view).toContain("noopener");
    expect(read("src/app/globals.css")).toMatch(/\.term-supporter-logo\s*\{[^}]*image-rendering:\s*pixelated/);
  });

  it("is shown in the terminal before the room (and taken apart with it by the goodbye), never in the chat", () => {
    const term = read("src/game/Terminal.tsx");
    expect(term).toContain('stage !== "chat" && <Supporters shown={formShown} at={at} />');
  });

  it("puts Amazon Developer where Bitrise was, and Bitrise where Amazon Developer was", () => {
    expect(SUPPORTERS.map((s) => s.id).slice(0, 6)).toEqual(["codemagic", "revenuecat", "amazon-developer", "maestro", "bitrise", "reactvision"]);
  });
});

describe("the reader count", () => {
  it("adds email (each address once, live or saved) and LinkedIn (by hand); Medium stays out", () => {
    const { total, counted, missing } = readersTotal();
    expect(counted).toEqual(["email", "trnr-linkedin", "tar-linkedin"]);
    expect(total).toBe(848 + 1150 + 622);
    expect(total).toBe(2620);
    expect(missing).toEqual(["medium"]);
    const email = READER_SOURCES.find((s) => s.id === "email");
    expect([email?.count, email?.asOf, email?.include]).toEqual([848, "2026-12-17", true]);
    const linkedin = READER_SOURCES.filter((s) => s.id.endsWith("linkedin"));
    expect(linkedin.map((s) => [s.count, s.asOf, s.include])).toEqual([
      [1150, "2026-12-16", true],
      [622, "2026-12-16", true],
    ]);
  });

  it("never counts a source without a number, or one switched off", () => {
    for (const s of READER_SOURCES) {
      if (s.count === null) expect(s.include, s.id).toBe(false);
      if (s.count !== null) expect(s.asOf, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const off = READER_SOURCES.map((s) => (s.id === "medium" ? { ...s, count: 60, include: false } : s));
    expect(readersTotal(off).total).toBe(2620);
    const on = READER_SOURCES.map((s) => (s.id === "medium" ? { ...s, count: 60, include: true } : s));
    expect(readersTotal(on).total).toBe(2680);
  });

  it("hides the counter without a real total, and formats the rest", () => {
    expect(showReaders(0)).toBe(false);
    expect(showReaders(Number.NaN)).toBe(false);
    expect(showReaders(863)).toBe(true);
    expect(formatReaders(863)).toBe("863");
    expect(formatReaders(2635)).toBe("2,635");
  });

  it("is a small number under the title, fetched live from /api/readers, with no 'Signal reaching' line", () => {
    const view = read("src/game/Supporters.tsx");
    const term = read("src/game/Terminal.tsx");
    expect(view).toMatch(/fetch\("\/api\/readers"/);
    expect(view).not.toMatch(/Signal reaching/);
    expect(term).not.toMatch(/SignalCount|term-signal/);
    expect(term).toMatch(/<p className="term-title">[^<]*<\/p>\s*<ReaderCount \/>/);
    expect(read("src/app/globals.css")).not.toContain(".term-signal");
  });

  it("keeps the key names whole on one line", () => {
    expect(read("src/app/globals.css")).toMatch(/\.term-line \.term-key,\s*\.term-lists \.term-key:not\(\.term-headline\) \{\s*white-space: nowrap;/);
  });
});

describe("live email counts", () => {
  type Row = { id: string; email: string; unsubscribed?: boolean };
  const page = (rows: Row[], more: boolean) => ({ ok: true, json: async () => ({ data: rows, has_more: more }) });

  it("counts subscribed contacts across the whole account, each email once, across pages", async () => {
    const calls: string[] = [];
    const fetcher = (async (url: URL) => {
      calls.push(String(url));
      return url.searchParams.get("after")
        ? page([{ id: "c", email: "B@x.dev" }, { id: "d", email: "d@x.dev", unsubscribed: true }], false)
        : page([{ id: "a", email: "a@x.dev" }, { id: "b", email: "b@x.dev" }], true);
    }) as unknown as typeof fetch;
    expect(await resendUniqueSubscribers("key", null, fetcher)).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[0]).not.toContain("segment_id");
    expect(calls[1]).toContain("after=b");
  });

  it("with segments, counts someone on both lists once", async () => {
    const lists: Record<string, Row[]> = {
      rn: [{ id: "1", email: "both@x.dev" }, { id: "2", email: "rn@x.dev" }, { id: "3", email: "gone@x.dev", unsubscribed: true }],
      ag: [{ id: "1", email: "both@x.dev" }, { id: "4", email: "ag@x.dev" }],
    };
    const fetcher = (async (url: URL) => page(lists[url.searchParams.get("segment_id") ?? ""] ?? [], false)) as unknown as typeof fetch;
    expect(await resendUniqueSubscribers("key", ["rn", "ag"], fetcher)).toBe(3);
  });

  it("gives null when Resend refuses", async () => {
    const fetcher = (async () => ({ ok: false, json: async () => ({}) })) as unknown as typeof fetch;
    expect(await resendUniqueSubscribers("key", null, fetcher)).toBeNull();
  });

  it("uses the saved 848 without a key, or when Resend fails", async () => {
    const failing = (async () => {
      throw new Error("down");
    }) as unknown as typeof fetch;
    expect(await readReaders({} as NodeJS.ProcessEnv, failing)).toMatchObject({ total: 2620, from: "config" });
    expect(await readReaders({ RESEND_API_KEY: "k" } as unknown as NodeJS.ProcessEnv, failing)).toMatchObject({ total: 2620, from: "config" });
  });

  it("uses the live email count, plus LinkedIn, when Resend answers", async () => {
    const fetcher = (async () => page([{ id: "1", email: "a@x.dev" }, { id: "2", email: "b@x.dev" }, { id: "3", email: "A@x.dev" }], false)) as unknown as typeof fetch;
    expect(await readReaders({ RESEND_API_KEY: "k" } as unknown as NodeJS.ProcessEnv, fetcher, new Date("2027-01-05T10:00:00Z"))).toEqual({ total: 2 + 1150 + 622, from: "live", asOf: "2027-01-05" });
  });

  it("has a dynamic route that caches for an hour", () => {
    const route = read("src/app/api/readers/route.ts");
    expect(route).toContain("export async function GET(request: Request)");
    expect(route).toContain("60 * 60 * 1000");
  });
});
