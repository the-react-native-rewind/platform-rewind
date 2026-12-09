import { describe, expect, it } from "vitest";
import { CONFIRM_TTL_MS, signConfirmToken, verifyConfirmToken } from "@/lib/subscribe/confirm";

const SECRET = "test-secret-with-enough-length";
const T0 = 1_800_000_000_000;

describe("confirm token", () => {
  it("round-trips a valid token", () => {
    const token = signConfirmToken(SECRET, "a@example.com", "agentic", T0);
    expect(verifyConfirmToken(SECRET, token, T0 + 1000)).toEqual({ ok: true, email: "a@example.com", newsletter: "agentic" });
  });

  it("is valid right up to the expiry and expired after it", () => {
    const token = signConfirmToken(SECRET, "a@example.com", "react-native", T0);
    expect(verifyConfirmToken(SECRET, token, T0 + CONFIRM_TTL_MS).ok).toBe(true);
    expect(verifyConfirmToken(SECRET, token, T0 + CONFIRM_TTL_MS + 1)).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects a token signed with another secret", () => {
    const token = signConfirmToken("another-secret-entirely", "a@example.com", "agentic", T0);
    expect(verifyConfirmToken(SECRET, token, T0)).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a tampered payload", () => {
    const token = signConfirmToken(SECRET, "a@example.com", "agentic", T0);
    const [, signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ e: "victim@example.com", n: "agentic", x: T0 + 10 ** 12 })).toString("base64url");
    expect(verifyConfirmToken(SECRET, `${forged}.${signature}`, T0)).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects malformed tokens", () => {
    for (const bad of ["", "abc", "a.b.c", "....", `${"x".repeat(2000)}.y`]) {
      expect(verifyConfirmToken(SECRET, bad, T0)).toEqual({ ok: false, reason: "invalid" });
    }
  });
});
