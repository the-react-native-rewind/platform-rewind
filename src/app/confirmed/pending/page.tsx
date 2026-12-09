import type { Metadata } from "next";
import { TerminalPage } from "@/components/TerminalPage";
import { ConfirmForm } from "./ConfirmForm";

export const metadata: Metadata = {
  title: "Confirm your subscription",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Where the confirmation email links. Nothing is confirmed until the button is pressed. */
export default function ConfirmPendingPage() {
  return (
    <TerminalPage title="One last step." back={false}>
      <p>Press the button to confirm your subscription. If you didn&apos;t sign up, close this page and nothing happens.</p>
      <ConfirmForm />
    </TerminalPage>
  );
}
