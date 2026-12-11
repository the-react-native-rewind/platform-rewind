import type { NewsletterId } from "@/lib/newsletters";
import { accessSecret, signRewindToken, verifyRewindToken, type TokenSource } from "@/lib/rewind/token";

/** Used when no secret is set (local dev, previews without secrets). Never reaches a model in production. */
export const UNSIGNED_ACCESS = "unsigned-preview";

export function issueAccess(source: TokenSource, lists: NewsletterId[]): string {
  const secret = accessSecret();
  return secret ? signRewindToken(secret, "access", source, lists) : UNSIGNED_ACCESS;
}

export type AccessCheck = { ok: true; session: string; signed: boolean } | { ok: false };

export function checkAccess(token: unknown): AccessCheck {
  const secret = accessSecret();
  if (!secret) {
    return token === UNSIGNED_ACCESS ? { ok: true, session: "unsigned", signed: false } : { ok: false };
  }
  const check = verifyRewindToken(secret, token, "access");
  return check.ok ? { ok: true, session: check.claims.i, signed: true } : { ok: false };
}
