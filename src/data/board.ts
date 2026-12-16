/**
 * The corkboard. Edit this file to change what is pinned: events, photos, notes, the centrepiece
 * and the partners. The latest video is not listed here; it is read from src/lib/videos.ts
 * (the `featured` tape, else the newest one), so a new upload shows up on the board by itself.
 *
 * Rules: only facts we can stand behind. An event without a confirmed date keeps `date: null`
 * and a `todo`, and the board shows "date to be pinned" instead of guessing.
 */

export type BoardEvent = {
  id: string;
  name: string;
  city: string;
  /** YYYY-MM-DD, or null while the date is not confirmed. */
  date: string | null;
  /** Shown when there is no exact date, e.g. "2026". */
  when?: string;
  /** Used when `date` is null: is it still ahead of us? */
  upcoming?: boolean;
  note?: string;
  href?: string;
  /** Anything still missing. Shown on the board as a small amber tag. */
  todo?: string;
};

export type BoardPhoto = {
  id: string;
  src: string;
  alt: string;
  caption: string;
};

export type BoardNote = {
  id: string;
  text: string;
  /** A small doodle drawn under the text. */
  doodle?: "ufo" | "cat" | "cassette" | "moon";
  colour: "amber" | "pink" | "lime" | "paper";
};

export type Centrepiece =
  | { kind: "photo"; photo: BoardPhoto; headline: string }
  | { kind: "note"; text: string; headline: string }
  | { kind: "link"; headline: string; text: string; href: string; cta: string };

export type BoardPartner = {
  id: string;
  name: string;
  /** Path under public/, or null for a placeholder slot. */
  logo: string | null;
  href?: string;
  blurb?: string;
  placeholder?: boolean;
};

export const PARTNER_MAILTO = "mailto:sponsors@platformrewind.com?subject=Partnering%20with%20The%20Platform%20Rewind";

export const boardEvents: BoardEvent[] = [
  {
    id: "ai-coding-summit-berlin",
    name: "AI Coding Summit",
    city: "Berlin",
    date: null,
    upcoming: true,
    note: "Partner event. Promoted in The React Native Rewind and The Agentic Rewind.",
    todo: "Confirm the date and link",
  },
  {
    id: "react-day-berlin-2026",
    name: "React Day Berlin",
    city: "Berlin",
    date: "2026-12-04",
    note: "Partner event, promoted in The React Native Rewind.",
    todo: "Add the link",
  },
  {
    id: "jsnation-amsterdam-2026",
    name: "JSNation",
    city: "Amsterdam",
    date: null,
    when: "2026",
    upcoming: false,
    note: "Interview with Kristiyan Velkov, on tape in the deck.",
    todo: "Confirm the date",
  },
  {
    id: "react-summit-2026",
    name: "React Summit",
    city: "Amsterdam",
    date: null,
    when: "2026",
    upcoming: false,
    note: "Interview with Igor Luchenkov of Clarify, on tape in the deck.",
    todo: "Confirm the date and city",
  },
];

export const boardPhotos: BoardPhoto[] = [
  {
    id: "jsnation",
    src: "/photos/jsnation-amsterdam-2026.webp",
    alt: "Luke and Kristiyan Velkov talking at a bar counter in a big hall full of plants",
    caption: "Luke and Kristiyan Velkov, JSNation Amsterdam 2026",
  },
  {
    id: "summit",
    src: "/photos/react-summit-2026.webp",
    alt: "Luke and Igor Luchenkov sitting in front of a wall of conference posters",
    caption: "Luke and Igor Luchenkov, React Summit 2026",
  },
  {
    id: "studio",
    src: "/photos/studio-interview.webp",
    alt: "Laughing in front of a bookshelf, mid-interview, with a clip-on microphone",
    caption: "Mid-interview, somebody said something funny",
  },
  {
    id: "cooked",
    src: "/photos/rn-is-cooked.webp",
    alt: "Luke holding a microphone, caption reading Ramsay cooks a fish",
    caption: "From the React Native is cooked reel",
  },
];

export const boardNotes: BoardNote[] = [
  { id: "ship", text: "SHIP IT", colour: "amber", doodle: "ufo" },
  { id: "four", text: "4", colour: "paper" },
  { id: "cat", text: "Pixel unplugged the rig again", colour: "pink", doodle: "cat" },
  { id: "heaven", text: "Do developers go to heaven? Ask the Rant tape.", colour: "lime", doodle: "cassette" },
  { id: "moon", text: "Why does the moon flicker?", colour: "paper", doodle: "moon" },
  { id: "tribes", text: "The Liaisons gather the tribes: a WhatsApp group, meetups. Signal travels faster in person.", colour: "lime", doodle: "ufo" },
  { id: "write", text: "WRITE FOR US — get featured in the Rewind. Pin your name here.", colour: "amber" },
  { id: "directory", text: "BUILDING DIRECTORY — the car takes years. 2015 the bridge. 2018 the garden. 2024 the clean floor. 2013 rides home.", colour: "paper" },
];

export const centrepiece: Centrepiece = {
  kind: "photo",
  headline: "The Platform Rewind",
  photo: {
    id: "together",
    src: "/photos/fran-luke-together.webp",
    alt: "Fran playing a guitar on a sofa while Luke talks into a microphone",
    caption: "Fran and Luke, the two Liaisons",
  },
};

/** Real partners go here with a logo in public/partners/. Until then, open slots. */
export const boardPartners: BoardPartner[] = [
  { id: "partner-1", name: "Partner slot", logo: null, placeholder: true, href: PARTNER_MAILTO },
  { id: "partner-2", name: "Partner slot", logo: null, placeholder: true, href: PARTNER_MAILTO },
  { id: "partner-3", name: "Partner slot", logo: null, placeholder: true, href: PARTNER_MAILTO },
];

/** Splits events into what is ahead and what is behind, relative to `today` (YYYY-MM-DD). */
export function splitEvents(events: BoardEvent[], today: string): { upcoming: BoardEvent[]; past: BoardEvent[] } {
  const ahead = (event: BoardEvent) => (event.date ? event.date >= today : event.upcoming === true);
  const upcoming = events.filter(ahead).sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const past = events.filter((event) => !ahead(event)).sort((a, b) => (b.date ?? b.when ?? "").localeCompare(a.date ?? a.when ?? ""));
  return { upcoming, past };
}

export function eventWhen(event: BoardEvent): string {
  if (event.date) {
    return new Date(`${event.date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }
  return event.when ? `${event.when} · date to be pinned` : "Date to be pinned";
}
