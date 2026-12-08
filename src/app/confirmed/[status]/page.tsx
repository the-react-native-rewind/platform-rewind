import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NavigationBar } from "@/components/NavigationBar/NavigationBar";
import { Footer } from "@/components/Footer/Footer";
import { Page, PageFrame } from "@/components/Page/Page";
import { Text } from "@/components/Text/Text";
import { SectionHeading } from "@/components/SectionHeading/SectionHeading";

const copy = {
  ok: {
    heading: "You're confirmed.",
    body: "Thanks. Your address is on the list and the next issue will land in your inbox.",
  },
  expired: {
    heading: "That link expired.",
    body: "Confirmation links work for 24 hours. Sign up again and we will send a fresh one.",
  },
  invalid: {
    heading: "That link doesn't work.",
    body: "It may be cut off or already changed. Sign up again and use the newest email.",
  },
  error: {
    heading: "Something went wrong on our side.",
    body: "Your link was fine, but we could not add you just now. Try the link again in a few minutes.",
  },
} as const;

type Status = keyof typeof copy;

export const metadata: Metadata = {
  title: "Subscription",
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  return (Object.keys(copy) as Status[]).map((status) => ({ status }));
}

export default async function ConfirmedPage({ params }: { params: Promise<{ status: string }> }) {
  const { status } = await params;
  if (!(status in copy)) notFound();
  const { heading, body } = copy[status as Status];

  return (
    <PageFrame typeScale="base">
      <NavigationBar />
      <Page.Wide className="flex flex-col gap-5 pb-24 pt-2">
        <SectionHeading variant="page" level={1}>
          {heading}
        </SectionHeading>
        <Text variant="mono" className="max-w-xl">
          {body}
        </Text>
        <Link href="/" className="font-permanent-marker text-xl underline underline-offset-4">
          Back to the home page
        </Link>
      </Page.Wide>
      <Footer />
    </PageFrame>
  );
}
