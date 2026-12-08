import React from "react";
import type { Metadata } from "next";
import { NavigationBar } from "@/components/NavigationBar/NavigationBar";
import { Footer } from "@/components/Footer/Footer";
import { Page, PageFrame } from "@/components/Page/Page";
import { Text } from "@/components/Text/Text";
import { SectionHeading } from "@/components/SectionHeading/SectionHeading";
import { RetroPC } from "@/components/RetroPC/RetroPC";

export const metadata: Metadata = {
  title: "Lab: the Rewind PC",
  robots: { index: false, follow: false },
};

/** Experiment only. Not linked from the nav. */
export default function CassetteLabPage() {
  return (
    <PageFrame typeScale="base">
      <NavigationBar />
      <Page.Wide className="flex flex-col gap-12 pb-16 pt-2">
        <div className="flex max-w-2xl flex-col gap-3">
          <SectionHeading variant="page" level={1}>
            The Rewind PC
          </SectionHeading>
          <Text variant="mono">
            Every interview is a tape on the shelf. Pick one up, drop it in the deck and it rewinds and plays on the
            screen. Sound stays off until you turn it on.
          </Text>
        </div>
        <RetroPC />
      </Page.Wide>
      <Footer />
    </PageFrame>
  );
}
