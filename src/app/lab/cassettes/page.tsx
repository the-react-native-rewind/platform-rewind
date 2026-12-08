import React from "react";
import type { Metadata } from "next";
import { NavigationBar } from "@/components/NavigationBar/NavigationBar";
import { Footer } from "@/components/Footer/Footer";
import { Page, PageFrame } from "@/components/Page/Page";
import { Text } from "@/components/Text/Text";
import { SectionHeading } from "@/components/SectionHeading/SectionHeading";
import { CassetteDeck } from "@/components/Cassette/CassetteDeck";
import { Newsletters } from "@/components/sections/Newsletters";

export const metadata: Metadata = {
  title: "Lab: cassette deck",
  robots: { index: false, follow: false },
};

/** Experiment only. Not linked from the nav; the homepage keeps the plain cards. */
export default function CassetteLabPage() {
  return (
    <PageFrame typeScale="base">
      <NavigationBar />
      <Page.Wide className="flex flex-col gap-16 pb-16 pt-2">
        <div className="flex flex-col gap-3">
          <Text variant="meta" as="p" tone="mark" className="uppercase">
            Lab · experiment
          </Text>
          <SectionHeading variant="page" level={1}>
            The tape deck
          </SectionHeading>
          <Text variant="mono" className="max-w-2xl">
            The newsletters as cassettes, The Platform Rewind as the deck. Load a tape to rewind it and play a clip.
            Sound stays off until you turn it on.
          </Text>
        </div>
        <CassetteDeck />
        <div className="flex flex-col gap-4 border-t border-dashed border-border-strong-light pt-10 dark:border-border-strong-dark">
          <Text variant="meta" as="p" className="uppercase">
            For comparison: the current cards
          </Text>
          <Newsletters />
        </div>
      </Page.Wide>
      <Footer />
    </PageFrame>
  );
}
