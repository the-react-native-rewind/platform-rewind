import React from "react";
import type { Metadata } from "next";
import { NavigationBar } from "@/components/NavigationBar/NavigationBar";
import { Footer } from "@/components/Footer/Footer";
import { Page, PageFrame } from "@/components/Page/Page";
import { Text } from "@/components/Text/Text";
import { SectionHeading } from "@/components/SectionHeading/SectionHeading";
import { FeaturedVideoCard, SubscribeOnYouTube } from "@/components/Videos/VideoCards";
import { VideoGrid } from "@/components/Videos/VideoGrid";
import { featuredVideo, otherVideos } from "@/lib/videos";

const description =
  "Interviews and podcasts from The Platform Rewind: the people behind React Native and AI tooling, on camera.";

export const metadata: Metadata = {
  title: "Interviews and podcasts",
  description,
  openGraph: { title: "Interviews and podcasts · The Platform Rewind", description },
  twitter: { title: "Interviews and podcasts · The Platform Rewind", description },
};

export default function InterviewsPage() {
  const featured = featuredVideo();
  const rest = otherVideos();

  return (
    <PageFrame typeScale="base">
      <NavigationBar />
      <Page.Wide className="flex flex-col gap-14 pb-16 pt-2">
        <div className="flex flex-col gap-4">
          <SectionHeading variant="page" level={1}>
            Interviews and podcasts
          </SectionHeading>
          <Text variant="mono" className="max-w-2xl">
            Conversations from The React Native Rewind, The Agentic Rewind and The Platform Rewind. Press play here or
            watch them on YouTube.
          </Text>
          <SubscribeOnYouTube className="mt-2" />
        </div>
        {featured && <FeaturedVideoCard video={featured} headingLevel="h2" />}
        {rest.length > 0 && (
          <div className="flex flex-col gap-6">
            <SectionHeading variant="section" level={2}>
              More episodes
            </SectionHeading>
            <VideoGrid videos={rest} />
          </div>
        )}
      </Page.Wide>
      <Footer />
    </PageFrame>
  );
}
