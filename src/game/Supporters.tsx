"use client";

import { useEffect, useState } from "react";
import { formatReaders, readersTotal, showReaders } from "@/data/readers";
import { SUPPORTERS, supporterLogo } from "@/data/supporters";

/** "Signal reaching N Earthlings": the saved total first, the live one if the server can read it. Hidden without a real number. */
export function SignalCount() {
  const [total, setTotal] = useState(() => readersTotal().total);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/readers", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { total?: number } | null) => {
        if (body && typeof body.total === "number" && showReaders(body.total)) setTotal(body.total);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  if (!showReaders(total)) return null;
  return (
    <p className="term-signal">
      Signal reaching <strong className="term-signal-n">{formatReaders(total)}</strong> Earthlings
    </p>
  );
}

/** The sponsors and partners, as small green pixel logos. Each opens its own site in a new tab. */
export function Supporters() {
  return (
    <section className="term-supporters" aria-labelledby="term-supporters-title">
      <h2 id="term-supporters-title" className="term-supporters-title">
        Earthling supporters
      </h2>
      <ul className="term-supporters-list">
        {SUPPORTERS.map((supporter) => (
          <li key={supporter.id} className={supporter.partner ? "is-partner" : undefined}>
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
