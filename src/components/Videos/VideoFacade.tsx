"use client";

import React, { useState } from "react";
import Image from "next/image";
import classNames from "classnames";
import { thumbnailUrl } from "@/lib/videos";

/**
 * A YouTube embed that costs nothing until someone presses play: a thumbnail
 * and a button, swapped for a youtube-nocookie iframe on click.
 */
export function VideoFacade({
  videoId,
  title,
  sizes,
  priority = false,
  className,
}: {
  videoId: string;
  title: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className={classNames("relative aspect-video w-full overflow-hidden rounded-[4px] bg-black", className)}>
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play: ${title}`}
          className="group/play absolute inset-0 h-full w-full cursor-pointer"
        >
          <Image
            src={thumbnailUrl(videoId)}
            alt=""
            fill
            sizes={sizes}
            priority={priority}
            // YouTube already serves a sized JPEG; skip the optimizer round-trip.
            unoptimized
            className="object-cover transition-transform duration-300 group-hover/play:scale-[1.03]"
          />
          <span className="absolute inset-0 bg-black/10 transition-colors group-hover/play:bg-black/0" />
          <span className="absolute left-1/2 top-1/2 flex h-14 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[14px] bg-primary shadow-[0_3px_0_rgba(150,55,35,0.6)] transition-transform group-hover/play:scale-110">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1 h-7 w-7 fill-white">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
