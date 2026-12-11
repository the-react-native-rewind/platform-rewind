import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TerminalPage } from "@/components/TerminalPage";
import { StoreAccess } from "../StoreAccess";

const copy = {
  ok: {
    heading: "You're confirmed.",
    body: "Signal locked. Your address is on the list, the next issue will land in your inbox, and the Mothership will talk to you properly now.",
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
    <TerminalPage title={heading}>
      <p>{body}</p>
      {status === "ok" ? <StoreAccess /> : null}
    </TerminalPage>
  );
}
