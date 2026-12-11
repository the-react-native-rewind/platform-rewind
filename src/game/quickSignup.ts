/**
 * The fast way in: a Subscribe button in the HUD that opens a plain signup form, for visitors who
 * will never find the terminal. The terminal stays the explorer's way in; both post to /api/subscribe.
 */

/** The two newsletters, in the same order and with the same lines as the terminal. */
export const NEWSLETTER_OPTIONS = [
  { id: "react-native", name: "The React Native Rewind", line: "Weekly React Native news that doesn't suck." },
  { id: "agentic", name: "The Agentic Rewind", line: "AI tools tested, so you only hear what ships." },
] as const;

export type NewsletterId = (typeof NEWSLETTER_OPTIONS)[number]["id"];

const ALL_IDS: NewsletterId[] = NEWSLETTER_OPTIONS.map((option) => option.id);

/** A light client-side check before the request. The server's normalizeEmail is still the judge. */
export function validateQuickSignup(email: string, lists: string[]): string | null {
  const value = email.trim();
  if (!value) return "Enter your email address.";
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return "That email address does not look right.";
  if (lists.length === 0) return "Pick at least one newsletter.";
  return null;
}

type Known = { lists: string[]; signedUp: boolean; access: string | null };

/**
 * How loud the HUD button is. Nobody known: a bright "Subscribe". Signed up to one of the two, or
 * signed up but not yet confirmed: a quieter "Newsletters", so the other one is still a tap away.
 * On both: a small "Subscribed" pill that still opens the form.
 */
export function hudSignupState(game: Known): "subscribe" | "partial" | "subscribed" {
  const on = ALL_IDS.filter((id) => game.lists.includes(id));
  if (on.length === ALL_IDS.length) return "subscribed";
  if (on.length > 0 || game.signedUp || game.access) return "partial";
  return "subscribe";
}

export function hudSignupLabel(state: ReturnType<typeof hudSignupState>): string {
  return state === "subscribe" ? "Subscribe" : state === "partial" ? "Newsletters" : "Subscribed";
}

/** Which boxes start ticked: both for someone new (as in the terminal), else only the ones still missing. */
export function initialLists(game: Known): NewsletterId[] {
  const missing = ALL_IDS.filter((id) => !game.lists.includes(id));
  return missing.length ? missing : ALL_IDS;
}
