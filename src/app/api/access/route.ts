import { isCrossSite, readCappedBody } from "@/lib/http/request";
import { issueAccess } from "@/lib/rewind/access";
import { linkSecret, verifyRewindToken } from "@/lib/rewind/token";
import { clientKey, createRateLimiter } from "@/lib/subscribe/rateLimit";

// Swaps a signed link from The React Native Rewind or The Agentic Rewind for an access token.
// Every beam-up lands here too, so an office or a conference behind one address must not be turned away.
const limiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 60, maxKeys: 5000 });

export async function POST(request: Request) {
  if (isCrossSite(request)) {
    return Response.json({ ok: false, error: "Cross-site requests are not allowed." }, { status: 403 });
  }
  if (limiter.hit(clientKey(request.headers))) {
    return Response.json({ ok: false, error: "Slow down a moment and try again." }, { status: 429 });
  }
  const raw = await readCappedBody(request);
  if (raw === "too-large") {
    return Response.json({ ok: false, error: "That request is too large." }, { status: 413 });
  }

  let link: unknown;
  try {
    link = (JSON.parse(raw) as { link?: unknown })?.link;
  } catch {
    return Response.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
  }

  const secret = linkSecret();
  if (!secret) {
    return Response.json({ ok: false, error: "Links are not switched on here yet." }, { status: 503 });
  }
  const check = verifyRewindToken(secret, link, "link");
  if (!check.ok) {
    // A "beam" token (the hand-off right after a signup, before the confirmation email is clicked)
    // marks the browser as subscribed but opens no chat: no access token comes back.
    const beam = check.reason === "invalid" ? verifyRewindToken(secret, link, "beam") : null;
    if (beam?.ok) {
      return Response.json({ ok: true, confirmed: false, source: beam.claims.s, lists: beam.claims.l, access: null });
    }
    const expired = check.reason === "expired" || (beam && !beam.ok && beam.reason === "expired");
    return Response.json({ ok: false, error: expired ? "That link expired." : "That link does not check out." }, { status: 400 });
  }
  return Response.json({
    ok: true,
    confirmed: true,
    source: check.claims.s,
    lists: check.claims.l,
    access: issueAccess(check.claims.s, check.claims.l),
  });
}
