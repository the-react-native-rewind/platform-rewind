import React from "react";
import classNames from "classnames";
import { Text } from "@/components/Text/Text";
import { GraffitiTape } from "@/components/Graffiti/GraffitiTape";
import { VideoFacade } from "@/components/Videos/VideoFacade";
import { SHOW_LABELS, YOUTUBE_SUBSCRIBE_URL, formatVideoDate, type Video } from "@/lib/videos";

function Meta({ video }: { video: Video }) {
  return (
    <Text variant="meta" as="span" tone="mark" className="block uppercase">
      {SHOW_LABELS[video.show]} · {video.kind === "podcast" ? "Podcast" : "Interview"} ·{" "}
      <time dateTime={video.date}>{formatVideoDate(video.date)}</time>
    </Text>
  );
}

/** The spotlight: one big pasted card with tape, the newest episode by default. */
export function FeaturedVideoCard({ video, headingLevel = "h3" }: { video: Video; headingLevel?: "h2" | "h3" }) {
  return (
    <div className="relative mx-auto w-full max-w-4xl" style={{ transform: "rotate(-0.8deg)" }}>
      <GraffitiTape rotate={-10} className="-top-3 left-[12%] z-10" />
      <GraffitiTape rotate={14} className="-top-3 right-[10%] z-10" />
      <div className="rounded-[10px] bg-white p-3 pb-5 shadow-[0_18px_40px_rgba(28,25,23,0.28)] ring-1 ring-black/10 sm:p-4 sm:pb-6 dark:bg-surface-paper-dark dark:ring-white/10">
        <VideoFacade videoId={video.videoId} title={video.title} sizes="(max-width: 896px) 100vw, 896px" priority />
        <div className="mt-4 flex flex-col gap-2 px-1">
          <span className="inline-flex w-fit -rotate-2 items-center rounded-[4px] bg-primary px-2.5 py-1 font-permanent-marker text-[14px] uppercase tracking-wide text-white">
            Latest episode
          </span>
          <Meta video={video} />
          <Text variant="card-title" as={headingLevel} className="text-pretty text-[20px] sm:text-[24px]">
            {video.title}
          </Text>
          <Text variant="card-description" as="p" tone="muted">
            With {video.guest}
          </Text>
        </div>
      </div>
    </div>
  );
}

const TILTS = [-1.6, 1.2, -0.8, 1.8, -1.2, 0.9];

/** A grid tile: smaller pasted card, alternating tilt. */
export function VideoCard({ video, index }: { video: Video; index: number }) {
  return (
    <article
      className="relative h-full"
      style={{ transform: `rotate(${TILTS[index % TILTS.length]}deg)` }}
    >
      {index % 2 === 0 && <GraffitiTape rotate={-12} className="-top-3 left-[30%] z-10 !w-16" />}
      <div className="flex h-full flex-col rounded-[8px] bg-white p-2.5 pb-4 shadow-[0_12px_26px_rgba(28,25,23,0.22)] ring-1 ring-black/10 dark:bg-surface-paper-dark dark:ring-white/10">
        <VideoFacade videoId={video.videoId} title={video.title} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 360px" />
        <div className="mt-3 flex flex-col gap-1.5 px-1">
          <Meta video={video} />
          <Text variant="card-title" as="h3" className="text-pretty">
            {video.title}
          </Text>
          <Text variant="card-description" as="p" tone="muted">
            With {video.guest}
          </Text>
        </div>
      </div>
    </article>
  );
}

export function SubscribeOnYouTube({ className }: { className?: string }) {
  return (
    <a
      href={YOUTUBE_SUBSCRIBE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={classNames(
        "cta-matrix press-sticker inline-flex w-full max-w-sm items-center justify-center gap-3 rounded-[10px] bg-primary px-5 py-[15px] text-white shadow-[0_2px_0_rgba(150,55,35,0.5),0_1px_2px_rgba(28,25,23,0.2)] transition-[background-color,transform,box-shadow,color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 fill-current">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
      </svg>
      <Text variant="cta" as="span" tone="inherit">
        Subscribe on YouTube
      </Text>
    </a>
  );
}
