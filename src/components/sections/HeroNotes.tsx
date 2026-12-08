import React from "react";
import Image from "next/image";
import classNames from "classnames";
import { newsletters } from "@/lib/newsletters";

/**
 * The pasted pile beside the form, built the way the TRNR hero tweet pile is:
 * cards in one fixed frame, alternating sides, each one dropped on top of the
 * last at its own angle. Overlaps are planned so a card only ever covers the
 * spare padding at the bottom of the card underneath (or a photo corner),
 * never a logo or a line of copy. z-order rises down the pile.
 */
const PHOTO = {
  src: "/photos/fran-luke-together.webp",
  width: 1000,
  height: 451,
  alt: "Fran Ríos and Luke Farrell recording The Platform Rewind podcast",
} as const;

const AUDIENCE = [
  { value: "2.6k+", label: "combined newsletter subscribers" },
  { value: "8k+", label: "social following" },
] as const;

type CardKind = "agentic" | "react-native" | "photo" | "audience";

/** Desktop pile, in a 540px-wide frame. */
const PILE: { kind: CardKind; rotate: number; className: string }[] = [
  { kind: "agentic", rotate: -5.5, className: "right-0 top-0 z-10 w-[68%]" },
  { kind: "photo", rotate: 4, className: "left-0 top-[178px] z-20 w-[70%]" },
  { kind: "react-native", rotate: -3, className: "right-[1%] top-[322px] z-30 w-[64%]" },
  { kind: "audience", rotate: 2.5, className: "left-[3%] top-[528px] z-40 w-[62%]" },
];

/** Mobile pile under the form: the photo, with the numbers dropped on its corner. */
const MOBILE_PILE: { kind: CardKind; rotate: number; className: string }[] = [
  { kind: "photo", rotate: -3, className: "left-0 top-0 z-10 w-[88%]" },
  { kind: "audience", rotate: 3, className: "right-0 top-[150px] z-20 w-[74%]" },
];

function Paper({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={classNames(
        "rounded-2xl bg-surface-paper-light shadow-[0_14px_30px_rgba(28,25,23,0.28)] ring-1 ring-black/10 dark:bg-surface-paper-dark dark:shadow-[0_16px_34px_rgba(0,0,0,0.55)] dark:ring-white/10",
        className,
      )}
    >
      {children}
    </div>
  );
}

function CardBody({ kind, sizes }: { kind: CardKind; sizes: string }) {
  if (kind === "photo") {
    return (
      <div data-card-content className="rounded-[10px] bg-white p-2 pb-3 shadow-[0_14px_30px_rgba(28,25,23,0.3)] ring-1 ring-black/10 dark:shadow-[0_16px_34px_rgba(0,0,0,0.55)]">
        <div className="relative w-full overflow-hidden rounded-[6px]" style={{ aspectRatio: `${PHOTO.width} / ${PHOTO.height}` }}>
          <Image src={PHOTO.src} alt={PHOTO.alt} fill sizes={sizes} className="object-cover" />
        </div>
      </div>
    );
  }

  if (kind === "audience") {
    return (
      <Paper className="px-5 py-4">
        <dl data-card-content className="flex flex-col gap-2">
          {AUDIENCE.map((item) => (
            <div key={item.label} className="flex items-baseline gap-3">
              <dt className="sr-only">{item.label}</dt>
              <dd className="font-permanent-marker text-[36px] leading-none text-mark-light dark:text-mark-dark">
                {item.value}
              </dd>
              <dd className="font-dm-mono text-[13px] leading-snug text-ink-muted-light dark:text-ink-muted-dark">
                {item.label}
              </dd>
            </div>
          ))}
        </dl>
      </Paper>
    );
  }

  const newsletter = kind === "agentic" ? newsletters[0] : newsletters[1];
  return (
    // Bottom padding is deliberately deep: it is the strip the next card lands on.
    <Paper className="px-5 pb-12 pt-5">
      <div data-card-content>
        <div
          className="relative w-full max-w-[220px]"
          style={{ aspectRatio: `${newsletter.logo.width} / ${newsletter.logo.height}` }}
        >
          <Image
            src={newsletter.logo.src}
            alt={`${newsletter.name} logo`}
            fill
            sizes="220px"
            unoptimized={newsletter.id === "agentic"}
            className="object-contain object-left"
          />
        </div>
        <p className="mt-3 font-dm-mono text-[13px] leading-relaxed text-ink-muted-light dark:text-ink-muted-dark">
          {newsletter.description}
        </p>
      </div>
    </Paper>
  );
}

function Pile({
  cards,
  className,
  sizes,
}: {
  cards: typeof PILE;
  className: string;
  sizes: string;
}) {
  return (
    <div className={classNames("relative w-full", className)}>
      {cards.map((card) => (
        <div
          key={card.kind}
          data-card={card.kind}
          className={classNames("pointer-events-none absolute", card.className)}
          style={{ transform: `rotate(${card.rotate}deg)` }}
        >
          <CardBody kind={card.kind} sizes={sizes} />
        </div>
      ))}
    </div>
  );
}

/** Below lg the side column is hidden, so a two-card pile sits under the form. */
export function HeroPhotosStrip() {
  return <Pile cards={MOBILE_PILE} className="mt-10 h-[300px] max-w-[460px] lg:hidden" sizes="88vw" />;
}

export function HeroNotes() {
  return <Pile cards={PILE} className="mx-auto h-[700px] max-w-[540px]" sizes="380px" />;
}
