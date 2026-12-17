/**
 * The goodbye after a terminal signup: every letter on the terminal disappears, one by one in a random
 * order, fast, over a few seconds; the screen sits empty for a second; then the Mothership types a short
 * message telling the reader to confirm by email, with a button that opens their inbox (searched for
 * "rewind") when we know their provider. It holds on that, then closes into the room.
 * This file is the pure part (the message, the timing, the clearing order and the inbox links);
 * Goodbye.tsx and the CSS play it.
 */

export const GOODBYE_LINES = ["Transmission received.", "Check your inbox and click the confirmation link to lock in your signal.", "Talk soon, human."] as const;
export const GOODBYE_TEXT = GOODBYE_LINES.join(" ");
export const MESSAGE_LENGTH = GOODBYE_LINES.reduce((sum, line) => sum + line.length, 0);

/** All the letters on the screen are gone within this. */
export const CLEAR_MS = 3400;
/** The empty screen, before the Mothership types. */
export const PAUSE_MS = 1000;
export const CHAR_MS = 30;
/**
 * How long the finished message (and its buttons) stays before the room if nobody does anything.
 * Once the reader points at a button or tabs to one, it no longer closes on its own.
 */
export const HOLD_MS = 12000;
/** With reduced motion nothing clears letter by letter: the screen fades, the message shows, it holds. */
export const STILL_FADE_MS = 400;
export const STILL_MS = STILL_FADE_MS + HOLD_MS;

/** When the Mothership starts typing, counted from the Subscribe press. */
export const TYPE_START_MS = CLEAR_MS + PAUSE_MS;
/** When the whole message is on screen (and the buttons show). */
export const TYPED_MS = TYPE_START_MS + MESSAGE_LENGTH * CHAR_MS;
/** From the Subscribe press to the close, if nobody does anything. */
export const TOTAL_MS = TYPED_MS + HOLD_MS;

/** How many letters of the message are typed `t` ms into the goodbye. */
export function typedCount(t: number, startAt: number): number {
  return Math.min(MESSAGE_LENGTH, Math.max(0, Math.floor((t - startAt) / CHAR_MS)));
}

/** The message as lines, each cut to what has been typed so far. */
export function typedLines(count: number): string[] {
  let left = count;
  return GOODBYE_LINES.map((line) => {
    const shown = line.slice(0, Math.max(0, left));
    left -= line.length;
    return shown;
  });
}

/**
 * When each piece of the screen disappears (ms from the start of the clearing), in a random order.
 * `letters` pieces are spread evenly over the whole clearing (so it is a steady, fast patter, never a
 * burst); the `boxes` (borders, buttons, logos, the input) go in the second half, once their letters
 * have started to thin out. Every time is inside [0, clearMs].
 */
export function clearSchedule(letters: number, boxes: number, rand: () => number = Math.random, clearMs = CLEAR_MS): { letters: number[]; boxes: number[] } {
  const order = Array.from({ length: letters }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const slot = letters > 0 ? clearMs / letters : 0;
  const letterTimes: number[] = new Array(letters);
  order.forEach((piece, rank) => {
    letterTimes[piece] = Math.min(clearMs, (rank + rand()) * slot);
  });
  const boxTimes = Array.from({ length: boxes }, () => clearMs * (0.45 + 0.55 * rand()));
  return { letters: letterTimes, boxes: boxTimes };
}

export type Inbox = { provider: string; url: string };

const SEARCH = "rewind";

/**
 * Where "Open my inbox" goes, from the domain of the email they signed up with: the provider's web
 * mail, searched for "rewind" where the provider has a search link. Null for any other domain (the
 * button is not shown).
 */
export function inboxFor(email: string): Inbox | null {
  const at = email.trim().toLowerCase().lastIndexOf("@");
  if (at < 0) return null;
  const domain = email.trim().toLowerCase().slice(at + 1);
  if (!domain) return null;
  // A provider's own domain or one of its country domains: hotmail.co.uk, outlook.es, yahoo.com.ar...
  const family = (...names: string[]) => new RegExp(`^(${names.join("|")})\\.(com|[a-z]{2}|co\\.[a-z]{2}|com\\.[a-z]{2})$`).test(domain);
  const is = (...names: string[]) => names.includes(domain);
  if (is("gmail.com", "googlemail.com")) return { provider: "Gmail", url: `https://mail.google.com/mail/u/0/#search/${SEARCH}` };
  // outlook.com, hotmail.com, live.com, msn.com and their country domains (hotmail.co.uk, outlook.es, live.fr...)
  if (family("outlook", "hotmail", "live", "msn", "windowslive")) return { provider: "Outlook", url: `https://outlook.live.com/mail/0/search?q=${SEARCH}` };
  // yahoo.com, yahoo.co.uk, yahoo.es..., ymail.com, rocketmail.com
  if (family("yahoo") || is("ymail.com", "rocketmail.com")) return { provider: "Yahoo Mail", url: `https://mail.yahoo.com/d/search/keyword=${SEARCH}` };
  if (is("icloud.com", "me.com", "mac.com")) return { provider: "iCloud Mail", url: "https://www.icloud.com/mail" };
  if (is("proton.me", "protonmail.com", "protonmail.ch", "pm.me")) return { provider: "Proton Mail", url: `https://mail.proton.me/u/0/all-mail#keyword=${SEARCH}` };
  return null;
}
