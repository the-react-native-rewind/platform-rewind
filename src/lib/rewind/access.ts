import { randomBytes } from "node:crypto";
import type { NewsletterId } from "@/lib/newsletters";
import { linkSecret, signRewindToken, verifyRewindToken, type TokenSource } from "@/lib/rewind/token";

/** Used when REWIND_LINK_SECRET is not set (local dev, previews without secrets). */
export const UNSIGNED_ACCESS = "unsigned-preview";

export function issueAccess(source: TokenSource, lists: NewsletterId[]): string {
  const secret = linkSecret();
  return secret ? signRewindToken(secret, "access", source, lists) : UNSIGNED_ACCESS;
}

/** Looks like a real access token but is signed by nothing. Handed to honeypot hits. */
export function decoyAccess(): string {
  return `${randomBytes(48).toString("base64url")}.${randomBytes(32).toString("base64url")}`;
}

export type AccessCheck = { ok: true; session: string; signed: boolean } | { ok: false };

export function checkAccess(token: unknown): AccessCheck {
  const secret = linkSecret();
  if (!secret) {
    return token === UNSIGNED_ACCESS ? { ok: true, session: "unsigned", signed: false } : { ok: false };
  }
  const check = verifyRewindToken(secret, token, "access");
  return check.ok ? { ok: true, session: check.claims.i, signed: true } : { ok: false };
}
