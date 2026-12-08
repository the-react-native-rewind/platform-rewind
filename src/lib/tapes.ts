import { visibleVideos, formatVideoDate, thumbnailUrl, type Show } from "@/lib/videos";

export type TapeSource =
  | { type: "youtube"; id: string }
  | { type: "file"; src: string }
  | null;

export type Tape = {
  id: string;
  show: Show;
  title: string;
  guest: string;
  /** Spine detail. Omitted when nothing verifiable exists. */
  detail?: string;
  blurb?: string;
  /** Display date, or a kind label for undated tapes. */
  when: string;
  poster?: string;
  source: TapeSource;
};

export const SHOW_COLOURS: Record<Show, { fill: string; ink: string }> = {
  TRNR: { fill: "#2ec5ff", ink: "#0b1d33" },
  TAR: { fill: "#c6ff00", ink: "#0b120a" },
  Platform: { fill: "#e74b3c", ink: "#ffffff" },
};

export const SHOW_LOGOS: Partial<Record<Show, { src: string; width: number; height: number; alt: string }>> = {
  TRNR: { src: "/logos/the-react-native-rewind.png", width: 1024, height: 558, alt: "The React Native Rewind" },
  TAR: { src: "/logos/the-agentic-rewind.png", width: 3616, height: 1448, alt: "The Agentic Rewind" },
};

/** Every tape on the shelf: the visible interviews (hidden ones stay off), the reel, and TAR's blank Side B. */
export function shelfTapes(): Tape[] {
  const interviews: Tape[] = visibleVideos().map((video) => ({
    id: video.videoId,
    show: video.show,
    title: video.title,
    guest: video.guest,
    detail: video.detail,
    blurb: video.blurb,
    when: formatVideoDate(video.date),
    poster: thumbnailUrl(video.videoId),
    source: { type: "youtube", id: video.videoId },
  }));

  return [
    {
      // "01_react-native-is-cooked.mp4", Reels folder on the Rewind Drive. Re-encoded to 540x960.
      id: "react-native-is-cooked",
      show: "TRNR",
      title: "React Native is cooked",
      guest: "Fran & Luke",
      detail: "Reel",
      when: "Reel",
      poster: "/lab/rn-cooked-poster.webp",
      source: { type: "file", src: "/lab/rn-cooked.mp4" },
    },
    ...interviews,
    {
      id: "tar-side-b",
      show: "TAR",
      title: "Side B",
      guest: "Coming soon",
      blurb: "The Agentic Rewind tape is still being recorded.",
      when: "Coming soon",
      source: null,
    },
  ];
}
