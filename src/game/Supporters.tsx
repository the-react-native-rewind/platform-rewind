"use client";

import { useEffect, useState } from "react";
import { formatReaders, readersTotal, showReaders } from "@/data/readers";
import { SUPPORTERS, supporterLogo } from "@/data/supporters";
import { ALL, boxClass, Typed } from "@/game/reveal";

/**
 * A small reader count under the terminal's title: "2,635 Earthlings" with a little antenna. The saved
 * total shows first; the live one (email counts read from Resend by /api/readers) replaces it as soon as
 * the server answers. Hidden without a real number.
 */
export function ReaderCount() {
  const [total, setTotal] = useState(() => readersTotal().total);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/readers", { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { total?: number } | null) => {
        if (body && typeof body.total === "number" && showReaders(body.total)) setTotal(body.total);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  if (!showReaders(total)) return null;
  return (
    <p className="term-readers" title="Readers of The React Native Rewind and The Agentic Rewind, by email and on LinkedIn">
      <svg className="term-readers-icon" viewBox="0 0 7 7" width="14" height="14" aria-hidden="true" shapeRendering="crispEdges">
        <path d="M3 3h1v4H3zM2 6h3v1H2zM1 1h1v3H1zM5 1h1v3H5zM0 0h1v5H0zM6 0h1v5H6zM3 1h1v1H3z" fill="currentColor" />
      </svg>
      <span className="term-readers-n">{formatReaders(total)}</span> Earthlings
    </p>
  );
}

/** The sponsors and partners, as small green pixel logos. Each opens its own site in a new tab. */
export function Supporters({ shown = ALL, at = {} }: { shown?: number; at?: Record<string, number> }) {
  return (
    <section className={`term-supporters${shown > (at.supporters ?? 0) ? "" : " is-waiting"}`} aria-labelledby="term-supporters-title">
      <h2 id="term-supporters-title" className="term-supporters-title">
        <Typed text="Earthling supporters" at={at.supporters ?? 0} shown={shown} />
      </h2>
      <ul className="term-supporters-list">
        {SUPPORTERS.map((supporter) => (
          <li key={supporter.id} className={`${supporter.partner ? "is-partner" : ""}${boxClass(at[`logo-${supporter.id}`] ?? 0, shown)}`.trim() || undefined}>
            <a href={supporter.href} target="_blank" rel="noopener noreferrer sponsored" aria-label={`${supporter.name} (opens in a new tab)`} title={supporter.name}>
              {/* eslint-disable-next-line @next/next/no-img-element -- tiny pixel logos drawn at their own size */}
              <img src={supporterLogo(supporter)} alt="" width={supporter.width} height={supporter.height} className="term-supporter-logo" draggable={false} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
