"use client";

import React, { useMemo, useState } from "react";
import classNames from "classnames";
import { VideoCard } from "@/components/Videos/VideoCards";
import { SHOW_LABELS, type Show, type Video } from "@/lib/videos";

type Filter = "all" | Show;

/** The rest of the episodes, filterable by show. Filters only appear for shows that have episodes. */
export function VideoGrid({ videos }: { videos: Video[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shows = useMemo(
    () => (Object.keys(SHOW_LABELS) as Show[]).filter((show) => videos.some((video) => video.show === show)),
    [videos],
  );
  const shown = filter === "all" ? videos : videos.filter((video) => video.show === filter);
  const options: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    ...shows.map((show) => ({ id: show, label: SHOW_LABELS[show] })),
  ];

  return (
    <div className="flex flex-col gap-8">
      <div role="group" aria-label="Filter by show" className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = filter === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(option.id)}
              className={classNames(
                "rounded-full border px-4 py-1.5 font-dm-mono text-[13px] transition-colors",
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border-strong-light bg-surface-paper-light text-ink-light hover:border-primary dark:border-border-strong-dark dark:bg-surface-paper-dark dark:text-ink-dark",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((video, index) => (
          <VideoCard key={video.videoId} video={video} index={index} />
        ))}
      </div>
    </div>
  );
}
