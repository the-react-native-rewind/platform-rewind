"use client";

import React, { useState, useSyncExternalStore } from "react";

const noSubscription = () => () => {};
const readToken = () => new URLSearchParams(window.location.search).get("token") ?? "";
const noTokenOnServer = () => null;

/**
 * The token arrives in the query string. The page is static, so it is read here, after
 * load, and posted to /api/confirm only when the reader presses the button.
 */
export function ConfirmForm() {
  const token = useSyncExternalStore(noSubscription, readToken, noTokenOnServer);
  const [sending, setSending] = useState(false);

  if (token === "") {
    return (
      <p className="font-dm-mono text-base text-[#5c5346]">
        This link is missing its code. Open the newest confirmation email and use its button.
      </p>
    );
  }

  return (
    <form method="post" action="/api/confirm" onSubmit={() => setSending(true)} className="flex flex-col items-start gap-3">
      <input type="hidden" name="token" value={token ?? ""} />
      <button
        type="submit"
        disabled={!token || sending}
        className="rounded-full bg-[#1c1917] px-7 py-3 font-permanent-marker text-xl text-[#c6ff00] shadow-[0_4px_0_#000] transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#e74b3c] disabled:opacity-50"
      >
        {sending ? "Confirming…" : "Confirm my subscription"}
      </button>
    </form>
  );
}
