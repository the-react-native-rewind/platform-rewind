import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BEAM_COVER_SCRIPT, BEAM_IN_MS, beamPhase, beamProgress, COVER_FADE_MS, COVER_MAX_MS, hasHandoff, liftBeamCover } from "@/game/beamIn";
import { skipsIntro } from "@/game/arrival";
import { BEAM_TTL_MS, signRewindToken, verifyRewindToken } from "@/lib/rewind/token";
import { POST } from "@/app/api/access/route";

const read = (path: string) => readFileSync(path, "utf8");
const secret = "round-18-shared-secret-long-enough";

describe("round 18: the beam token", () => {
  it("is its own kind, signed with its own key, and lasts fifteen minutes", () => {
    const token = signRewindToken(secret, "beam", "tar", ["agentic"], 1_000);
    expect(verifyRewindToken(secret, token, "beam", 2_000).ok).toBe(true);
    expect(verifyRewindToken(secret, token, "link", 2_000)).toEqual({ ok: false, reason: "invalid" });
    expect(verifyRewindToken(secret, token, "access", 2_000)).toEqual({ ok: false, reason: "invalid" });
    expect(verifyRewindToken(secret, token, "beam", 1_000 + BEAM_TTL_MS + 1)).toEqual({ ok: false, reason: "expired" });
    expect(BEAM_TTL_MS).toBe(15 * 60 * 1000);
  });

  it("is a link a sister site can mint with just the shared secret (key = HMAC(secret, 'rw:beam'))", async () => {
    const { createHmac } = await import("node:crypto");
    const body = Buffer.from(JSON.stringify({ k: "beam", s: "trnr", l: ["react-native"], x: Date.now() + 60_000, i: "abc" })).toString("base64url");
    const key = createHmac("sha256", secret).update("rw:beam").digest();
    const token = `${body}.${createHmac("sha256", key).update(body).digest("base64url")}`;
    expect(verifyRewindToken(secret, token, "beam").ok).toBe(true);
  });
});

describe("round 18: /api/access takes a beam token without opening the chat", () => {
  const call = (link: string) =>
    POST(new Request("http://localhost/api/access", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `9.9.9.${Math.floor(Math.random() * 250)}` }, body: JSON.stringify({ link }) }));

  it("answers a beam with subscribed lists and no access token", async () => {
    vi.stubEnv("REWIND_LINK_SECRET", secret);
    const response = await call(signRewindToken(secret, "beam", "tar", ["agentic"]));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, confirmed: false, source: "tar", lists: ["agentic"], access: null });
  });

  it("still answers a confirmed link with an access token", async () => {
    vi.stubEnv("REWIND_LINK_SECRET", secret);
    const body = (await (await call(signRewindToken(secret, "link", "trnr", ["react-native"]))).json()) as { ok: boolean; confirmed: boolean; access: string };
    expect(body).toMatchObject({ ok: true, confirmed: true });
    expect(typeof body.access).toBe("string");
  });

  it("refuses forged, expired and access tokens", async () => {
    vi.stubEnv("REWIND_LINK_SECRET", secret);
    expect((await call(signRewindToken(secret, "beam", "tar", ["agentic"], 0, 10))).status).toBe(400);
    expect((await call(signRewindToken(secret, "access", "tar", ["agentic"]))).status).toBe(400);
    expect((await call("subscribed=1")).status).toBe(400);
  });
});

describe("round 18: arriving from a beam-up", () => {
  it("shows the cover only for an address with #rw=, and never for a direct visit", () => {
    expect(hasHandoff("#rw=abc.def")).toBe(true);
    expect(hasHandoff("#x=1&rw=abc")).toBe(true);
    expect(hasHandoff("")).toBe(false);
    expect(hasHandoff("#intro")).toBe(false);
    const run = (hash: string) => {
      const attrs: Record<string, string> = {};
      const fakeDoc = { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } };
      new Function("location", "document", BEAM_COVER_SCRIPT)({ hash }, fakeDoc);
      return attrs;
    };
    expect(run("#rw=abc.def")).toEqual({ "data-beam": "1" });
    expect(run("#x=1&rw=abc.def")).toEqual({ "data-beam": "1" });
    expect(run("")).toEqual({});
    expect(run("#intro")).toEqual({});
    expect(run("#frw=1")).toEqual({});
  });

  it("paints the cover from the head before anything else, in the page's own dark with a beam column", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toContain("<script dangerouslySetInnerHTML={{ __html: BEAM_COVER_SCRIPT }} />");
    expect(layout).toContain('className="beam-cover"');
    const css = read("src/app/globals.css");
    expect(css).toMatch(/\.beam-cover \{\s*display: none;/);
    expect(css).toMatch(/html\[data-beam\] \.beam-cover \{\s*display: block;/);
    expect(css).toMatch(/\.beam-cover-column \{[^}]*width: clamp\(56px, 22vw, 112px\);[^}]*border-inline: 4px solid var\(--g1\)/);
  });

  it("lifts the cover (fade, then gone) and is safe with none", () => {
    vi.useFakeTimers();
    const attrs = new Map<string, string>([["data-beam", "1"]]);
    const root = { hasAttribute: (k: string) => attrs.has(k), setAttribute: (k: string, v: string) => attrs.set(k, v), removeAttribute: (k: string) => attrs.delete(k) } as unknown as HTMLElement;
    vi.stubGlobal("window", { setTimeout: globalThis.setTimeout });
    const done = vi.fn();
    liftBeamCover(root, done);
    expect(attrs.get("data-beam")).toBe("lifting");
    vi.advanceTimersByTime(COVER_FADE_MS);
    expect(attrs.has("data-beam")).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
    const again = vi.fn();
    liftBeamCover(root, again);
    expect(again).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
    vi.useRealTimers();
    expect(COVER_MAX_MS).toBeGreaterThan(BEAM_IN_MS);
  });

  it("materialises the cadet head first inside a beam that opens and then closes", () => {
    expect(beamProgress(-5)).toBe(0);
    expect(beamProgress(BEAM_IN_MS * 2)).toBe(1);
    expect(beamPhase(0)).toEqual({ reveal: 0, width: 0, glow: 0 });
    expect(beamPhase(0.15).width).toBe(1);
    expect(beamPhase(0.45).reveal).toBeCloseTo(0.5, 5);
    expect(beamPhase(0.75).reveal).toBe(1);
    expect(beamPhase(1).width).toBe(0);
  });

  it("marks the cadet as subscribed and skips the intro for a beam, but a direct visit still gets it", () => {
    expect(skipsIntro({ seenIntro: false, signedUp: false, access: null })).toBe(false);
    expect(skipsIntro({ seenIntro: false, signedUp: true, access: null })).toBe(true);
    const game = read("src/game/Game.tsx");
    expect(game).toContain("signedUp: current.signedUp || !result.confirmed");
    expect(game).toContain("access: result.access ?? current.access");
    expect(game).toMatch(/if \(beamed && !engine\.reducedMotion\) \{\s*engine\.setMode\("frozen"\);\s*engine\.beamIn\(\);/);
    expect(game).toContain("onBeamDone");
    // No hand-off, no waiting: the first visit goes straight to the intro.
    expect(game).toMatch(/\} else \{\s*frame = requestAnimationFrame\(start\);\s*\}/);
  });

  it("keeps the engine's beam out of reduced motion and leaves input frozen until it is done", () => {
    const engine = read("src/game/engine.ts");
    expect(engine).toMatch(/beamIn\(\) \{\s*if \(this\.reducedMotion\) \{\s*this\.events\.onBeamDone\?\.\(\);\s*return;/);
    expect(engine).toMatch(/if \(this\.beam && beamProgress\(now - this\.beam\.start\) >= 1\) \{\s*this\.beam = null;\s*this\.events\.onBeamDone\?\.\(\);/);
  });

  it("does not restart the room's setup after hydration, which would lose the #rw it already took (reduced motion)", () => {
    const game = read("src/game/Game.tsx");
    // goTo depends on the reduced-motion preference, which flips once after hydration: the setup effect
    // must read interact through a ref instead of depending on it.
    expect(game).toContain("onInteract: (id) => interactRef.current(id)");
    expect(game).toMatch(/engineRef\.current = null;\s*\};\s*\}, \[\]\);/);
  });
});
