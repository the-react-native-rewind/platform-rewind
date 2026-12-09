import { describe, expect, it } from "vitest";
import { signRewindToken, verifyRewindToken } from "@/lib/rewind/token";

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
});
