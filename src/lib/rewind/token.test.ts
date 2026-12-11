import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { deriveKey, signRewindToken, verifyRewindToken } from "@/lib/rewind/token";

const secret = "test-secret-that-is-long-enough";

describe("rewind tokens", () => {
  it("round-trips a link token", () => {
    const token = signRewindToken(secret, "link", "trnr", ["react-native"], 1_000);
    const check = verifyRewindToken(secret, token, "link", 2_000);
    expect(check.ok).toBe(true);
    if (check.ok) {
      expect(check.claims.s).toBe("trnr");
      expect(check.claims.l).toEqual(["react-native"]);
    }
  });

  it("never carries an email", () => {
    const token = signRewindToken(secret, "access", "site", ["agentic"]);
    const claims = Buffer.from(token.split(".")[0] ?? "", "base64url").toString("utf8");
    expect(claims).not.toContain("@");
  });

  it("rejects a token of the other kind", () => {
    const token = signRewindToken(secret, "access", "site", ["agentic"]);
    expect(verifyRewindToken(secret, token, "link")).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a tampered body", () => {
    const token = signRewindToken(secret, "link", "tar", ["agentic"]);
    const [, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ k: "link", s: "tar", l: ["agentic"], x: 9e15, i: "x" })).toString("base64url");
    expect(verifyRewindToken(secret, `${forged}.${sig}`, "link").ok).toBe(false);
  });

  it("rejects the wrong secret, expiry, junk and an unsigned flag", () => {
    const token = signRewindToken(secret, "link", "tar", ["agentic"], 0, 10);
    expect(verifyRewindToken("another-secret-long-enough", token, "link", 1).ok).toBe(false);
    expect(verifyRewindToken(secret, token, "link", 11)).toEqual({ ok: false, reason: "expired" });
    expect(verifyRewindToken(secret, "subscribed=1", "link").ok).toBe(false);
    expect(verifyRewindToken(secret, 42, "link").ok).toBe(false);
    expect(verifyRewindToken(secret, "a.b.c", "link").ok).toBe(false);
  });

  it("verifies a link signed the way the TRNR and TAR patches sign it", () => {
    // Mirrors lib/platform-rewind-link.ts on the sister sites.
    const linkKey = createHmac("sha256", secret).update("rw:link").digest();
    const body = Buffer.from(JSON.stringify({ k: "link", s: "tar", l: ["agentic"], x: Date.now() + 60_000, i: "abc" })).toString("base64url");
    const token = `${body}.${createHmac("sha256", linkKey).update(body).digest("base64url")}`;
    expect(verifyRewindToken(secret, token, "link").ok).toBe(true);
    // The raw secret is never the signing key.
    const raw = `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
    expect(verifyRewindToken(secret, raw, "link").ok).toBe(false);
  });

  it("uses a different key per kind", () => {
    expect(deriveKey(secret, "link").equals(deriveKey(secret, "access"))).toBe(false);
  });

  it("signs access tokens with REWIND_ACCESS_SECRET when it is set", () => {
    vi.stubEnv("REWIND_ACCESS_SECRET", "only-this-site-holds-this-one");
    const token = signRewindToken(secret, "access", "site", ["agentic"]);
    expect(verifyRewindToken(secret, token, "access").ok).toBe(true);
    vi.stubEnv("REWIND_ACCESS_SECRET", "");
    // Without the site's own secret, the shared one alone cannot verify (or forge) it.
    expect(verifyRewindToken(secret, token, "access").ok).toBe(false);
  });
});
