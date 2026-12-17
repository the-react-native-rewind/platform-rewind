import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isNewsletterId, type NewsletterId } from "@/lib/newsletters";

/**
 * Signed tokens for the game, in the same `<base64url claims>.<base64url HMAC-SHA256>` shape as the
 * confirmation token.
 *
 * - `link`: minted by The React Native Rewind or The Agentic Rewind after a confirmed signup and
 *   sent here in `#rw=`. Seven days.
 * - `beam`: minted by the sister sites right after a signup (before the confirmation email is
 *   clicked) for the "beaming you up" hand-off. It only says "this browser just signed up there":
 *   the game marks the cadet as subscribed and skips the intro, but it opens no chat. Fifteen minutes.
 * - `access`: minted here after a signup or a valid link. It lets the browser talk to the
 *   Mothership. Thirty days.
 *
 * No email is ever inside a token.
 */
export type TokenKind = "link" | "access" | "beam";
export type TokenSource = "trnr" | "tar" | "site";

export type RewindClaims = {
  k: TokenKind;
  s: TokenSource;
  l: NewsletterId[];
  x: number;
  i: string;
};

export const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ACCESS_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const BEAM_TTL_MS = 15 * 60 * 1000;

const sources = new Set<string>(["trnr", "tar", "site"]);

function mac(key: Buffer | string, body: string): Buffer {
  return createHmac("sha256", key).update(body).digest();
}

/**
 * One key per token kind, so a key that can sign links can never sign access tokens:
 * key(kind) = HMAC-SHA256(secret, "rw:" + kind). The sister sites derive the "link" key the same
 * way. Access tokens use REWIND_ACCESS_SECRET when it is set (only this site holds it), and
 * otherwise the key derived for "access".
 */
export function deriveKey(secret: string, kind: TokenKind): Buffer {
  return createHmac("sha256", secret).update(`rw:${kind}`).digest();
}

function longEnough(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length >= 16 ? trimmed : null;
}

/** The shared secret. Without it, links are off and access tokens are unsigned previews. */
export function linkSecret(): string | null {
  return longEnough(process.env.REWIND_LINK_SECRET);
}

/** What signs access tokens: the shared secret, or this site's own REWIND_ACCESS_SECRET alone. */
export function accessSecret(): string | null {
  return linkSecret() ?? longEnough(process.env.REWIND_ACCESS_SECRET);
}

export function keyFor(secret: string, kind: TokenKind): Buffer {
  if (kind === "access") {
    const own = longEnough(process.env.REWIND_ACCESS_SECRET);
    if (own) return deriveKey(own, "access");
  }
  return deriveKey(secret, kind);
}

export function signRewindToken(
  secret: string,
  kind: TokenKind,
  source: TokenSource,
  lists: NewsletterId[],
  now: number = Date.now(),
  ttlMs: number = kind === "link" ? LINK_TTL_MS : kind === "beam" ? BEAM_TTL_MS : ACCESS_TTL_MS,
): string {
  const claims: RewindClaims = { k: kind, s: source, l: lists, x: now + ttlMs, i: randomBytes(9).toString("base64url") };
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${body}.${mac(keyFor(secret, kind), body).toString("base64url")}`;
}

export type RewindCheck = { ok: true; claims: RewindClaims } | { ok: false; reason: "invalid" | "expired" };

export function verifyRewindToken(
  secret: string,
  token: unknown,
  kind: TokenKind,
  now: number = Date.now(),
): RewindCheck {
  if (typeof token !== "string" || token.length > 512) return { ok: false, reason: "invalid" };
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return { ok: false, reason: "invalid" };

  const expected = mac(keyFor(secret, kind), body);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { ok: false, reason: "invalid" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (!parsed || typeof parsed !== "object") return { ok: false, reason: "invalid" };
  const { k, s, l, x, i } = parsed as Record<string, unknown>;
  if (
    k !== kind ||
    typeof s !== "string" ||
    !sources.has(s) ||
    !Array.isArray(l) ||
    l.length > 2 ||
    !l.every((id) => typeof id === "string" && isNewsletterId(id)) ||
    typeof x !== "number" ||
    typeof i !== "string" ||
    i.length > 32
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (now > x) return { ok: false, reason: "expired" };
  return { ok: true, claims: { k: kind, s: s as TokenSource, l: l as NewsletterId[], x, i } };
}
