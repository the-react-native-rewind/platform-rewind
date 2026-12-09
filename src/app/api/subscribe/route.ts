import { normalizeEmail } from "@/lib/email";
import { clientKey, createRateLimiter } from "@/lib/subscribe/rateLimit";
import { isCrossSite, readCappedBody } from "@/lib/http/request";
import { getNewsletter, newsletters } from "@/lib/newsletters";
import { decoyAccess, issueAccess } from "@/lib/rewind/access";
import { listNames, parseNewsletterSelection, subscribeToSelected } from "@/lib/subscribe/subscribe";

// Best effort only, per serverless instance. The WAF rule in the README is the real limit.
const limiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 8, maxKeys: 5000 });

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

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object") {
    return Response.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const honeypot = typeof body.hp_field === "string" ? body.hp_field.trim() : "";
  if (honeypot) {
    console.info("[platform-rewind] honeypot rejected a signup");
    const selected = parseNewsletterSelection(body.newsletters);
    const names =
      "ids" in selected
        ? selected.ids.map((id) => getNewsletter(id).name)
        : newsletters.map((newsletter) => newsletter.name);
    return Response.json({
      ok: true,
      partial: false,
      mode: "live",
      preview: false,
      lines: ["Almost in.", `Check your inbox and confirm ${listNames(names)}.`],
      results: [],
      access: decoyAccess(),
    });
  }

  const email = normalizeEmail(body.email);
  if (!email) {
    return Response.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  }

  const selected = parseNewsletterSelection(body.newsletters);
  if ("error" in selected) {
    return Response.json({ ok: false, error: selected.error }, { status: 400 });
  }

  const outcome = await subscribeToSelected(email, selected.ids);
  if (!outcome.body.ok) {
    return Response.json(outcome.body, { status: outcome.status });
  }
  // The signup went through (or is waiting on its confirmation email): open the line to the Mothership.
  const lists = outcome.body.results.filter((result) => result.ok).map((result) => result.id);
  return Response.json({ ...outcome.body, access: issueAccess("site", lists) }, { status: outcome.status });
}
