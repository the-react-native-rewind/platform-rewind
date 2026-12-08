/**
 * Interviews and podcasts on The Platform Rewind YouTube channel.
 *
 * Source of truth: the channel's public RSS feed
 * (https://www.youtube.com/feeds/videos.xml?channel_id=UC0zRY459oOhRE6UoHjIwTvQ).
 * Shorts are left out on purpose; this list is long-form only.
 *
 * Spotlight rules (see README, "Interviews and podcasts"):
 * - The newest visible video that is not `demote`d gets the big slot.
 * - `featured: true` overrides that and pins a video to the big slot.
 * - `demote: true` keeps a video in the grid but never auto-spotlights it
 *   (use it for an older catch-up upload).
 * - `hidden: true` removes a video from the site entirely (private, unlisted,
 *   or not live yet).
 */

export type Show = "TRNR" | "TAR" | "Platform";

export type Video = {
  videoId: string;
  title: string;
  /** Who is on the other side of the mic. For a Rewind-only episode, the hosts. */
  guest: string;
  /** Publish date on YouTube, YYYY-MM-DD (UTC). */
  date: string;
  show: Show;
  kind: "interview" | "podcast";
  featured?: boolean;
  demote?: boolean;
  hidden?: boolean;
  /** Small spine detail (role, company, conference). Only facts from the video's own title or description. */
  detail?: string;
  /** One line for the tape front, paraphrased from the video description. */
  blurb?: string;
};

export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@ThePlatformRewind";
export const YOUTUBE_SUBSCRIBE_URL = `${YOUTUBE_CHANNEL_URL}?sub_confirmation=1`;

export const SHOW_LABELS: Record<Show, string> = {
  TRNR: "The React Native Rewind",
  TAR: "The Agentic Rewind",
  Platform: "The Platform Rewind",
};

export const videos: Video[] = [
  {
    // Private on YouTube as of 8 Dec 2026. Remove `hidden` once it is public.
    videoId: "NcTRaCSG8Xs",
    title: "Petr Chalupa interview",
    guest: "Petr Chalupa",
    date: "2026-12-08",
    show: "TRNR",
    kind: "interview",
    hidden: true,
  },
  {
    videoId: "-1qpRBu2VyQ",
    detail: "Docker Captain · JSNation Amsterdam 2026",
    blurb: "When Docker actually helps React Native and frontend devs, from Compose stacks to pinning Node versions.",
    title: "Kristiyan Velkov: Why React Native Devs Should Care About Docker | JSNation Amsterdam 2026",
    guest: "Kristiyan Velkov",
    date: "2026-12-02",
    show: "TRNR",
    kind: "interview",
  },
  {
    videoId: "fCsaaDPuJgE",
    detail: "Platform Rewind Rant",
    blurb: "Do developers go to heaven? And what is left when AI can write the code.",
    title: "Do Developers Go to Heaven? | Platform Rewind Rant",
    guest: "Fran Ríos & Luke Farrell",
    date: "2026-11-30",
    show: "Platform",
    kind: "podcast",
  },
  {
    videoId: "UGrQBv93Eto",
    detail: "Clarify · React Summit 2026",
    blurb: "From copy-pasting into ChatGPT to running ten parallel Claude Code agents.",
    title: "\"99% of My Code Is Written by AI\" — How Igor Luchenkov Runs 10 Claude Code Agents at Once",
    guest: "Igor Luchenkov",
    date: "2026-07-23",
    show: "TAR",
    kind: "interview",
  },
  {
    videoId: "wckW-mpL63g",
    detail: "React Native Storybook maintainer",
    blurb: "Five years of keeping React Native Storybook in step with core Storybook.",
    title: "Daniel Williams Has Been Quietly Keeping React Native Storybook Alive for 5 Years",
    guest: "Daniel Williams",
    date: "2026-06-25",
    show: "TRNR",
    kind: "interview",
  },
  {
    videoId: "dopqzFiV7rg",
    detail: "Legend List 3.0",
    blurb: "Life as a digital nomad, Legend List 3.0 and a swarm of AI agents.",
    title: "Legend List 3.0, Fourteen Years a Nomad, and a Swarm of Agents Doing the Real Work",
    guest: "Jay Meistrich",
    date: "2026-05-31",
    show: "TRNR",
    kind: "interview",
  },
];

/** Visible videos, newest first. */
export function visibleVideos(list: Video[] = videos): Video[] {
  return list.filter((video) => !video.hidden).sort((a, b) => b.date.localeCompare(a.date));
}

/** The spotlight video: an explicit `featured`, else the newest non-demoted one. */
export function featuredVideo(list: Video[] = videos): Video | undefined {
  const visible = visibleVideos(list);
  return visible.find((video) => video.featured) ?? visible.find((video) => !video.demote) ?? visible[0];
}

/** Everything except the spotlight, newest first. */
export function otherVideos(list: Video[] = videos): Video[] {
  const featured = featuredVideo(list);
  return visibleVideos(list).filter((video) => video.videoId !== featured?.videoId);
}

export function thumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function formatVideoDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
