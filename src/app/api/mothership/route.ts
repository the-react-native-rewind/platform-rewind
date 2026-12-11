import { streamText } from "ai";
import { isCrossSite, readCappedBody } from "@/lib/http/request";
import { CHAT_BODY_BYTES, cleanHistory, createDailyCounter, DEFAULT_MODEL, gatewayConfigured } from "@/lib/mothership/chat";
import { scriptedReply } from "@/lib/mothership/fallback";
import { SYSTEM_PROMPT } from "@/lib/mothership/lore";
import { checkAccess } from "@/lib/rewind/access";
import { clientKey, createRateLimiter } from "@/lib/subscribe/rateLimit";

// Best effort, per instance: these slow one client down. The AI Gateway budget is the real cost cap.
const perIp = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 20, maxKeys: 5000 });
const perSession = createRateLimiter({ windowMs: 24 * 60 * 60 * 1000, max: 60, maxKeys: 5000 });
const modelCallsToday = createDailyCounter(Number(process.env.MOTHERSHIP_DAILY_MODEL_CAP) || 2000);

const encoder = new TextEncoder();

function textResponse(stream: ReadableStream<Uint8Array>, source: "model" | "script") {
  return new Response(stream, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-mothership": source },
  });
}

/** Types the scripted reply out in small pieces so it reads like the model's stream. */
function scripted(text: string): ReadableStream<Uint8Array> {
  const words = text.split(/(?<=\s)/);
  return new ReadableStream({
    async pull(controller) {
      const next = words.shift();
      if (next === undefined) {
        controller.close();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 28));
      controller.enqueue(encoder.encode(next));
    },
  });
}

export async function POST(request: Request) {
  if (isCrossSite(request)) {
    return Response.json({ ok: false, error: "Cross-site requests are not allowed." }, { status: 403 });
  }
  if (perIp.hit(clientKey(request.headers))) {
    return Response.json({ ok: false, error: "The line is busy. Wait a few minutes, Cadet." }, { status: 429 });
  }
  const raw = await readCappedBody(request, CHAT_BODY_BYTES);
  if (raw === "too-large") {
    return Response.json({ ok: false, error: "That transmission is too long." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return Response.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
  }

  const messages = cleanHistory(body.messages);
  if (!messages) {
    return Response.json({ ok: false, error: "Send the conversation as messages." }, { status: 400 });
  }
  const last = messages[messages.length - 1]?.content ?? "";

  // No valid access token (a signup still waiting on its confirmation, a forged or unsigned token
  // in production): the scripted Mothership answers, and no model is called.
  const access = checkAccess(body.access);
  if (access.ok && perSession.hit(access.session)) {
    return Response.json({ ok: false, error: "The Mothership is resting. Come back tomorrow." }, { status: 429 });
  }
  const modelAllowed =
    access.ok &&
    gatewayConfigured(request) &&
    (access.signed || process.env.VERCEL_ENV !== "production") &&
    modelCallsToday.take();
  if (!modelAllowed) {
    return textResponse(scripted(scriptedReply(last)), "script");
  }

  const result = streamText({
    model: process.env.AI_GATEWAY_MODEL?.trim() || DEFAULT_MODEL,
    instructions: SYSTEM_PROMPT,
    messages,
    maxOutputTokens: 180,
    temperature: 0.8,
    timeout: { totalMs: 15_000, firstChunkMs: 6_000 },
    abortSignal: request.signal,
    onError: ({ error }) => {
      console.error("[mothership] gateway error", error instanceof Error ? error.message : "unknown");
    },
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wrote = false;
      try {
        for await (const part of result.textStream) {
          if (!part) continue;
          wrote = true;
          controller.enqueue(encoder.encode(part));
        }
      } catch {
        // Already logged by onError.
      }
      // Nothing came back (no credits, an outage, a timeout): the scripted Mothership answers.
      if (!wrote) controller.enqueue(encoder.encode(scriptedReply(last)));
      controller.close();
    },
  });
  return textResponse(stream, "model");
}
