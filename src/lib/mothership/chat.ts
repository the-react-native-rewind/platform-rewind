export const MAX_TURNS = 12;
export const MAX_CHARS = 400;
export const CHAT_BODY_BYTES = 8 * 1024;

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** Keeps the last turns, trims each one, and makes sure the history ends on the Cadet's message. */
export function cleanHistory(input: unknown): ChatMessage[] | null {
  if (!Array.isArray(input)) return null;
  const messages: ChatMessage[] = [];
  for (const item of input.slice(-MAX_TURNS)) {
    if (!item || typeof item !== "object") return null;
    const { role, content } = item as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim().slice(0, MAX_CHARS);
    if (text) messages.push({ role, content: text });
  }
  while (messages[0]?.role === "assistant") messages.shift();
  if (messages.length === 0 || messages[messages.length - 1]?.role !== "user") return null;
  return messages;
}

export const DEFAULT_MODEL = "google/gemini-2.5-flash-lite";

export function gatewayConfigured(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL === "1");
}
