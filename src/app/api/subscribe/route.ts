import { normalizeEmail } from "@/lib/email";
import { clientKey, createRateLimiter } from "@/lib/subscribe/rateLimit";
import { getNewsletter, newsletters } from "@/lib/newsletters";
import { listNames, parseNewsletterSelection, subscribeToSelected } from "@/lib/subscribe/subscribe";

/** A signup body is an email, a short list of ids and a honeypot. 2 KB is far more than that needs. */
const MAX_BODY_BYTES = 2048;

// Best effort only, per serverless instance. The WAF rule in the README is the real limit.
const limiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 8, maxKeys: 5000 });

async function readCappedBody(request: Request): Promise<string | "too-large"> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return "too-large";
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return "too-large";
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function POST(request: Request) {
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
  return Response.json(outcome.body, { status: outcome.status });
}
