import React from "react";
import type { Metadata } from "next";
import { NavigationBar } from "@/components/NavigationBar/NavigationBar";
import { Footer } from "@/components/Footer/Footer";
import { Page, PageFrame } from "@/components/Page/Page";
import { Text } from "@/components/Text/Text";
import { SectionHeading } from "@/components/SectionHeading/SectionHeading";
import { ConfirmForm } from "./ConfirmForm";

export const metadata: Metadata = {
  title: "Confirm your subscription",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Where the confirmation email links. Nothing is confirmed until the button is pressed. */
export default function ConfirmPendingPage() {
  return (
    <PageFrame typeScale="base">
      <NavigationBar />
      <Page.Wide className="flex flex-col gap-6 pb-24 pt-2">
        <SectionHeading variant="page" level={1}>
          One last step.
        </SectionHeading>
        <Text variant="mono" className="max-w-xl">
          Press the button to confirm your subscription. If you didn&apos;t sign up, close this page and nothing
          happens.
        </Text>
        <ConfirmForm />
      </Page.Wide>
      <Footer />
    </PageFrame>
  );
}
