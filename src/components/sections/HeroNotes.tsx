import React from "react";
import Image from "next/image";
import classNames from "classnames";
import { GraffitiTape } from "@/components/Graffiti/GraffitiTape";
import { newsletters } from "@/lib/newsletters";

/**
 * The pasted stack beside the form. Same geometry as the TRNR tweet pile:
 * three rotated cards, tape on two of them. Here the cards are the two
 * newsletters The Platform Rewind publishes, each with its own logo file served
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
    }
  | {
      kind: "photo";
      photo: (typeof PHOTOS)[number];
      tape: { rotate: number; className: string } | null;
    };

/**
 * Fran and Luke speaking on the Rewind podcast. The same stills as the
 * The Platform Rewind partnership deck (slide 15), re-encoded to webp.
 */
export const PHOTOS = [
  {
    id: "fran",
    src: "/photos/fran-talking.webp",
    width: 900,
    height: 537,
    alt: "Fran Ríos speaking on the Rewind podcast",
  },
  {
    id: "luke",
    src: "/photos/luke-talking.webp",
    width: 900,
    height: 522,
    alt: "Luke Farrell speaking on the Rewind podcast",
  },
] as const;

const CARDS: Card[] = [
  {
    kind: "newsletter",
    newsletter: newsletters[0],
    tape: { rotate: -18, className: "-top-3 left-[18%] z-10" },
  },
  {
    kind: "photo",
    photo: PHOTOS[0],
    tape: { rotate: 12, className: "-top-3 right-[22%] z-10" },
  },
  {
    kind: "newsletter",
    newsletter: newsletters[1],
    tape: null,
  },
  {
    kind: "photo",
    photo: PHOTOS[1],
    tape: { rotate: -14, className: "-top-3 left-[24%] z-10" },
  },
  {
    kind: "audience",
    tape: { rotate: 16, className: "-top-2.5 right-[12%] z-10" },
  },
];

// Two columns that swap sides, so no card sits on another card's copy.
const CLUSTER = [
  { rotate: -4, className: "left-0 top-[10px] z-10 w-[56%]" },
  { rotate: 5, className: "right-0 top-[18px] z-20 w-[40%]" },
  { rotate: 3, className: "right-0 top-[262px] z-10 w-[56%]" },
  { rotate: -5, className: "left-0 top-[300px] z-20 w-[40%]" },
  { rotate: -2, className: "left-[14%] top-[560px] z-30 w-[72%]" },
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
      {card.kind === "photo" ? (
        <PhotoFrame photo={card.photo} sizes="240px" />
      ) : (
      <div className="flex min-h-[150px] flex-col justify-center rounded-2xl bg-surface-paper-light px-5 py-5 shadow-[0_14px_30px_rgba(28,25,23,0.28)] ring-1 ring-black/10 dark:bg-surface-paper-dark dark:shadow-[0_16px_34px_rgba(0,0,0,0.55)] dark:ring-white/10">
        {card.kind === "newsletter" ? (
          <>
            <div
              className="relative w-full max-w-[230px]"
              style={{ aspectRatio: `${card.newsletter.logo.width} / ${card.newsletter.logo.height}` }}
            >
              <Image
                src={card.newsletter.logo.src}
                alt={`${card.newsletter.name} logo`}
                fill
                sizes="230px"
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
      )}
    </div>
  );
}

function PhotoFrame({ photo, sizes }: { photo: (typeof PHOTOS)[number]; sizes: string }) {
  return (
    <figure className="rounded-[6px] bg-white p-2 pb-2.5 shadow-[0_14px_30px_rgba(28,25,23,0.28)] ring-1 ring-black/10 dark:shadow-[0_16px_34px_rgba(0,0,0,0.55)]">
      <div className="relative w-full overflow-hidden rounded-[3px]" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
        <Image src={photo.src} alt={photo.alt} fill sizes={sizes} className="object-cover" />
      </div>
    </figure>
  );
}

/** Below lg the stack is hidden, so the two photos sit under the form instead. */
export function HeroPhotosStrip() {
  return (
    <div className="mt-10 grid grid-cols-2 gap-4 px-1 lg:hidden">
      {PHOTOS.map((photo, index) => (
        <div
          key={photo.id}
          className="relative"
          style={{ transform: `rotate(${index === 0 ? -3 : 3}deg)` }}
        >
          <GraffitiTape rotate={index === 0 ? -14 : 12} className="-top-3 left-[28%] z-10" />
          <PhotoFrame photo={photo} sizes="(max-width: 1024px) 45vw, 240px" />
        </div>
      ))}
    </div>
  );
}

export function HeroNotes() {
  return (
    <div className="relative mx-auto h-[700px] w-full max-w-[540px]">
      {CARDS.map((card, index) => (
        <PastedCard
          key={card.kind === "newsletter" ? card.newsletter.id : card.kind === "photo" ? card.photo.id : "audience"}
          card={card}
          rotate={CLUSTER[index].rotate}
          className={CLUSTER[index].className}
        />
      ))}
    </div>
  );
}
