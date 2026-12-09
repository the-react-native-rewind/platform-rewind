import { createHmac, timingSafeEqual } from "node:crypto";
import type { NewsletterId } from "@/lib/newsletters";
import { isNewsletterId } from "@/lib/newsletters";

/** How long a confirmation link stays valid. */
export const CONFIRM_TTL_MS = 24 * 60 * 60 * 1000;

type Claims = { e: string; n: NewsletterId; x: number };

export type TokenCheck =
  | { ok: true; email: string; newsletter: NewsletterId }
  | { ok: false; reason: "invalid" | "expired" };

function b64(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function mac(secret: string, body: string): Buffer {
  return createHmac("sha256", secret).update(body).digest();
}

/** `<base64url claims>.<base64url HMAC-SHA256>`. Stateless: nothing is stored until the link is clicked. */
export function signConfirmToken(
  secret: string,
  email: string,
  newsletter: NewsletterId,
  now: number = Date.now(),
  ttlMs: number = CONFIRM_TTL_MS,
): string {
  const claims: Claims = { e: email, n: newsletter, x: now + ttlMs };
  const body = b64(JSON.stringify(claims));
  return `${body}.${b64(mac(secret, body))}`;
}

export function verifyConfirmToken(secret: string, token: string, now: number = Date.now()): TokenCheck {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined || token.length > 1024) {
    return { ok: false, reason: "invalid" };
  }

  const expected = mac(secret, body);
  let given: Buffer;
  try {
    given = Buffer.from(signature, "base64url");
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { ok: false, reason: "invalid" };
  }

  let claims: unknown;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (!claims || typeof claims !== "object") return { ok: false, reason: "invalid" };
  const { e, n, x } = claims as Record<string, unknown>;
  if (typeof e !== "string" || typeof n !== "string" || !isNewsletterId(n) || typeof x !== "number") {
    return { ok: false, reason: "invalid" };
  }
  if (now > x) return { ok: false, reason: "expired" };
  return { ok: true, email: e, newsletter: n };
}
