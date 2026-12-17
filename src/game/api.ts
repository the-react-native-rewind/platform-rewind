"use client";

import type { ChatLine } from "@/game/store";

export type SignupResult =
  | { ok: true; lines: string[]; access: string | null; pending: boolean; lists: string[]; preview: boolean }
  | { ok: false; error: string };

export async function signup(email: string, lists: string[], honeypot: string): Promise<SignupResult> {
  try {
    const response = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, newsletters: lists, hp_field: honeypot }),
    });
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || body.ok !== true) {
      return { ok: false, error: typeof body?.error === "string" ? body.error : "The signal did not go through. Try again." };
    }
    const results = Array.isArray(body.results) ? (body.results as { id: string; ok: boolean }[]) : [];
    return {
      ok: true,
      lines: Array.isArray(body.lines) ? (body.lines as string[]) : [],
      access: typeof body.access === "string" ? body.access : null,
      pending: body.pending === true,
      lists: results.filter((result) => result.ok).map((result) => result.id),
      preview: body.preview === true,
    };
  } catch {
    return { ok: false, error: "No signal. Check your connection and try again." };
  }
}

/**
 * A signed hand-off from a sister site. `confirmed` is true for the link after the confirmation email
 * (it brings an access token); false for the beam-up right after a signup (no access yet).
 */
export type LinkResult = { ok: true; access: string | null; confirmed: boolean; lists: string[]; source: "trnr" | "tar" } | { ok: false; error: string };

export async function redeemLink(link: string): Promise<LinkResult> {
  try {
    const response = await fetch("/api/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ link }),
      signal: AbortSignal.timeout(6000),
    });
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    const confirmed = body?.confirmed !== false;
    if (!body || body.ok !== true || (confirmed && typeof body.access !== "string")) {
      return { ok: false, error: typeof body?.error === "string" ? body.error : "That link does not check out." };
    }
    return {
      ok: true,
      confirmed,
      access: typeof body.access === "string" ? body.access : null,
      lists: Array.isArray(body.lists) ? (body.lists as string[]) : [],
      source: body.source === "tar" ? "tar" : "trnr",
    };
  } catch {
    return { ok: false, error: "No signal. Check your connection and try again." };
  }
}

/** Streams the Mothership's reply. Calls onText with the whole reply so far. */
export async function talk(
  access: string | null,
  messages: ChatLine[],
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const response = await fetch("/api/mothership", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ access, messages: messages.slice(-12) }),
      signal,
    });
    if (!response.ok || !response.body) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, error: body?.error ?? "The line went quiet. Try again." };
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      onText(text);
    }
    return { ok: true, text: text.trim() };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: "" };
    return { ok: false, error: "The line went quiet. Try again." };
  }
}
