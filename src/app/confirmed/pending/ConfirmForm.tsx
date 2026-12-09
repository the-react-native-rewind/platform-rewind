"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Where the token lives:
 * - `#token=…` (current emails): the fragment is never sent to the server, so the token
 *   stays out of request logs.
 * - `?token=…` (emails sent before the switch): still accepted for a transition period,
 *   then stripped from the address bar with history.replaceState.
 *
 * It is read once and kept, so stripping the URL does not lose it.
 */
let cached: { token: string; fromQuery: boolean } | null = null;

function readOnce() {
  if (!cached) {
    const fromHash = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token");
    const fromQuery = new URLSearchParams(window.location.search).get("token");
    cached = { token: fromHash || fromQuery || "", fromQuery: !fromHash && Boolean(fromQuery) };
  }
  return cached;
}

const noSubscription = () => () => {};
const readToken = () => readOnce().token;
const noTokenOnServer = () => null;

export function ConfirmForm() {
  const token = useSyncExternalStore(noSubscription, readToken, noTokenOnServer);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!readOnce().fromQuery) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  if (token === "") {
    return (
      <p>
        This link is missing its code. Open the newest confirmation email and use its button.
      </p>
    );
  }

  return (
    <form method="post" action="/api/confirm" onSubmit={() => setSending(true)}>
      <input type="hidden" name="token" value={token ?? ""} />
      <button type="submit" className="plain-term-button" disabled={!token || sending}>
        {sending ? "Confirming…" : "Confirm my subscription"}
      </button>
    </form>
  );
}
