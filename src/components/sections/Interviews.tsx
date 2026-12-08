import React from "react";
import Link from "next/link";
import { Text } from "@/components/Text/Text";
import { SectionHeading } from "@/components/SectionHeading/SectionHeading";
import { FeaturedVideoCard, SubscribeOnYouTube, VideoCard } from "@/components/Videos/VideoCards";
import { featuredVideo, otherVideos } from "@/lib/videos";

/** Homepage block: the spotlight episode, the next three, and the way to the full list. */
export function Interviews() {
  const featured = featuredVideo();
  const next = otherVideos().slice(0, 3);
  if (!featured) {
    return null;
  }

  return (
    <div className="flex flex-col gap-8" id="interviews">
      <div className="flex flex-col gap-3">
        <SectionHeading variant="section" level={2}>
          Interviews and podcasts
        </SectionHeading>
        <Text variant="mono" className="max-w-xl">
          The people building what we write about, on camera. New episodes land on YouTube first.
        </Text>
      </div>
      <FeaturedVideoCard video={featured} />
      {next.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {next.map((video, index) => (
            <VideoCard key={video.videoId} video={video} index={index + 1} />
          ))}
        </div>
      )}
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <SubscribeOnYouTube />
        <Link href="/interviews" className="font-dm-mono text-[14px] uppercase text-mark-light underline underline-offset-4 dark:text-mark-dark">
          All interviews and podcasts →
        </Link>
      </div>
    </div>
  );
}
