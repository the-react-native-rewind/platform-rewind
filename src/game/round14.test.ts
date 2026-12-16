import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { READER_SOURCES, formatReaders, readersTotal, showReaders } from "@/data/readers";
import { SUPPORTERS, supporterLogo } from "@/data/supporters";
import { readReaders, resendSegmentCount } from "@/lib/readers/live";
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
    expect(term).toContain('stage !== "chat" && (!typing || sendingOrBye) && <Supporters />');
  });

  it("puts Amazon Developer where Bitrise was, and Bitrise where Amazon Developer was", () => {
    expect(SUPPORTERS.map((s) => s.id).slice(0, 6)).toEqual(["codemagic", "revenuecat", "amazon-developer", "maestro", "bitrise", "reactvision"]);
  });
});

describe("the reader count", () => {
  it("adds email (live or saved) and LinkedIn (by hand); Medium stays out", () => {
    const { total, counted, missing } = readersTotal();
    expect(counted).toEqual(["trnr-email", "tar-email", "trnr-linkedin", "tar-linkedin"]);
    expect(total).toBe(810 + 53 + 1150 + 622);
    expect(missing).toEqual(["medium"]);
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
    expect(readersTotal(off).total).toBe(2635);
    const on = READER_SOURCES.map((s) => (s.id === "medium" ? { ...s, count: 60, include: true } : s));
    expect(readersTotal(on).total).toBe(2695);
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

const page = (rows: { id: string; unsubscribed?: boolean }[], more: boolean) => ({
  ok: true,
  json: async () => ({ data: rows, has_more: more }),
});

describe("live email counts", () => {
  it("counts contacts that are still subscribed, across pages", async () => {
    const calls: string[] = [];
    const fetcher = (async (url: URL) => {
      calls.push(String(url));
      return url.searchParams.get("after") ? page([{ id: "c" }, { id: "d", unsubscribed: true }], false) : page([{ id: "a" }, { id: "b", unsubscribed: true }], true);
    }) as unknown as typeof fetch;
    expect(await resendSegmentCount("key", "seg", fetcher)).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain("after=b");
    expect(calls[0]).toContain("segment_id=seg");
  });

  it("gives null when Resend refuses", async () => {
    const fetcher = (async () => ({ ok: false, json: async () => ({}) })) as unknown as typeof fetch;
    expect(await resendSegmentCount("key", "seg", fetcher)).toBeNull();
  });

  it("uses the saved numbers without keys, or when Resend fails", async () => {
    const failing = (async () => {
      throw new Error("down");
    }) as unknown as typeof fetch;
    expect(await readReaders({} as NodeJS.ProcessEnv, failing)).toMatchObject({ total: 2635, from: "config" });
    const env = { RESEND_API_KEY: "k", RESEND_REACT_NATIVE_SEGMENT_ID: "a", RESEND_AGENTIC_SEGMENT_ID: "b" } as unknown as NodeJS.ProcessEnv;
    expect(await readReaders(env, failing)).toMatchObject({ total: 2635, from: "config" });
  });

  it("uses live counts when both segments answer", async () => {
    const env = { RESEND_API_KEY: "k", RESEND_REACT_NATIVE_SEGMENT_ID: "a", RESEND_AGENTIC_SEGMENT_ID: "b" } as unknown as NodeJS.ProcessEnv;
    const fetcher = (async (url: URL) => page(url.searchParams.get("segment_id") === "a" ? [{ id: "1" }, { id: "2" }, { id: "3" }] : [{ id: "9" }], false)) as unknown as typeof fetch;
    expect(await readReaders(env, fetcher, new Date("2027-01-05T10:00:00Z"))).toEqual({ total: 4 + 1150 + 622, from: "live", asOf: "2027-01-05" });
  });

  it("has a dynamic route that caches for an hour", () => {
    const route = read("src/app/api/readers/route.ts");
    expect(route).toContain("export async function GET(request: Request)");
    expect(route).toContain("60 * 60 * 1000");
  });
});
