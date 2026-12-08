import React from "react";
import Image from "next/image";
import classNames from "classnames";
import { GraffitiTape } from "@/components/Graffiti/GraffitiTape";
import { newsletters } from "@/lib/newsletters";

/**
 * The pasted stack beside the form. Same geometry as the TRNR tweet pile:
 * three rotated cards, tape on two of them. Here the cards are the two
 * newsletters Platform Rewind publishes, each with its own logo file served
 * unchanged, and one card with the combined audience figures.
 */
type Card =
  | {
      kind: "newsletter";
      newsletter: (typeof newsletters)[number];
      tape: { rotate: number; className: string } | null;
    }
  | {
      kind: "audience";
      tape: { rotate: number; className: string } | null;
    };

const CARDS: Card[] = [
  {
    kind: "newsletter",
    newsletter: newsletters[0],
    tape: { rotate: -18, className: "-top-3 left-[18%] z-10" },
  },
  {
    kind: "newsletter",
    newsletter: newsletters[1],
    tape: null,
  },
  {
    kind: "audience",
    tape: { rotate: 16, className: "-top-2.5 right-[12%] z-10" },
  },
];

const CLUSTER = [
  { rotate: -5, className: "right-0 top-0 z-10 w-[80%]" },
  { rotate: 3, className: "left-0 top-[222px] z-20 w-[80%]" },
  { rotate: -2, className: "right-[1%] top-[452px] z-30 w-[80%]" },
] as const;

const AUDIENCE = [
  { value: "2.6k+", label: "combined newsletter subscribers" },
  { value: "8k+", label: "social following" },
] as const;

function PastedCard({ card, rotate, className }: { card: Card; rotate: number; className: string }) {
  return (
    <div
      className={classNames("pointer-events-none absolute", className)}
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      {card.tape && <GraffitiTape rotate={card.tape.rotate} className={card.tape.className} />}
      <div className="flex min-h-[150px] flex-col justify-center rounded-2xl bg-surface-paper-light px-6 py-6 shadow-[0_14px_30px_rgba(28,25,23,0.28)] ring-1 ring-black/10 dark:bg-surface-paper-dark dark:shadow-[0_16px_34px_rgba(0,0,0,0.55)] dark:ring-white/10">
        {card.kind === "newsletter" ? (
          <>
            <div
              className="relative w-full max-w-[250px]"
              style={{ aspectRatio: `${card.newsletter.logo.width} / ${card.newsletter.logo.height}` }}
            >
              <Image
                src={card.newsletter.logo.src}
                alt={`${card.newsletter.name} logo`}
                fill
                sizes="250px"
                unoptimized={card.newsletter.id === "agentic"}
                className="object-contain object-left"
              />
            </div>
            <p className="mt-4 font-dm-mono text-[14px] leading-relaxed text-ink-muted-light dark:text-ink-muted-dark">
              {card.newsletter.description}
            </p>
          </>
        ) : (
          <dl className="flex flex-col gap-4">
            {AUDIENCE.map((item) => (
              <div key={item.label} className="flex items-baseline gap-3">
                <dt className="sr-only">{item.label}</dt>
                <dd className="font-permanent-marker text-[44px] leading-none text-mark-light dark:text-mark-dark">
                  {item.value}
                </dd>
                <dd className="font-dm-mono text-[14px] leading-snug text-ink-muted-light dark:text-ink-muted-dark">
                  {item.label}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

export function HeroNotes() {
  return (
    <div className="relative mx-auto h-[640px] w-full max-w-[540px]">
      {CARDS.map((card, index) => (
        <PastedCard
          key={card.kind === "newsletter" ? card.newsletter.id : "audience"}
          card={card}
          rotate={CLUSTER[index].rotate}
          className={CLUSTER[index].className}
        />
      ))}
    </div>
  );
}
