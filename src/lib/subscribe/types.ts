import type { NewsletterId } from "@/lib/newsletters";

export type SubscribeMode = "live" | "mock";

export type NewsletterResult = {
  id: NewsletterId;
  name: string;
  ok: boolean;
  mode: SubscribeMode;
  error?: string;
  /** The address still has to click a confirmation email. */
  needsConfirmation?: boolean;
};

export type SubscribeSuccess = {
  ok: true;
  partial: boolean;
  mode: SubscribeMode | "mixed";
  preview: boolean;
  lines: string[];
  results: NewsletterResult[];
};

export type SubscribeFailure = {
  ok: false;
  error: string;
  results?: NewsletterResult[];
};

export type AdapterOutcome =
  | { configured: false }
  | { configured: true; ok: true; confirmation?: "email" }
  | { configured: true; ok: false; error: string };
